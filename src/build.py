"""Rebuild the dashboard and audit outputs from the 24 published archives."""
import csv
import hashlib
import json
import os
from pathlib import Path
import shutil
from urllib.request import urlopen
from zipfile import ZipFile

import duckdb

ROOT = Path(__file__).resolve().parents[1]
BUCKET = 'https://s3.amazonaws.com/tripdata/'


def inputs():
    raw = ROOT / 'raw'
    raw.mkdir(exist_ok=True)
    paths = []
    for line in (ROOT / 'sources.sha256').read_text().splitlines():
        digest, name = line.split()
        archive = raw / name
        if not archive.exists():
            print('Fetching', name, flush=True)
            with urlopen(BUCKET + name, timeout=90) as src:
                payload = src.read()
            if hashlib.sha256(payload).hexdigest() != digest:
                raise ValueError(f'Unexpected download for {name}')
            archive.write_bytes(payload)
        if hashlib.sha256(archive.read_bytes()).hexdigest() != digest:
            raise ValueError(f'Checksum mismatch for {name}')
        with ZipFile(archive) as z:
            member, = [m for m in z.namelist() if m.endswith('.csv') and '/' not in m]
            dest = raw / Path(member).name
            with z.open(member) as src, dest.open('wb') as out:
                shutil.copyfileobj(src, out)
            paths.append(str(dest))
    if len(set(paths)) != 24:
        raise ValueError('Expected 24 distinct input files')
    return paths


def transform(db):
    for path in sorted((ROOT / 'sql').glob('*.sql')):
        db.execute(path.read_text())


def publish(db):
    def rows(query):
        result = db.execute(query)
        fields = [f[0] for f in result.description]
        return [dict(zip(fields, record)) for record in result.fetchall()]

    data = {
        'months': rows('SELECT * FROM activity ORDER BY yr,mo,city'),
        'heat': rows('SELECT * FROM heat ORDER BY mo,city,dow,hr'),
        'stations': rows('SELECT * FROM stations WHERE id IN (SELECT id FROM starts UNION SELECT id FROM flow) ORDER BY id'),
        'starts': rows('SELECT * FROM starts ORDER BY mo,id'),
        'flow': rows('SELECT * FROM flow ORDER BY mo,period,id'),
        'audit': rows('SELECT year(t0) AS yr,outcome,count(*) AS n FROM audit GROUP BY ALL ORDER BY 1,2'),
        'sizes': rows('SELECT * FROM sensitivity ORDER BY k'),
        'test': rows('SELECT * FROM holdout ORDER BY day'),
        'picks': rows("""SELECT k.*, s.name FROM rankings k JOIN stations s USING(id)
                         WHERE loss_rank<=5 OR volume_rank<=5 ORDER BY loss_rank"""),
    }
    check(data)
    for key in ('months', 'audit', 'test', 'picks', 'sizes'):
        with (ROOT / 'reports' / ('sensitivity.csv' if key == 'sizes' else f'{key}.csv')).open('w', encoding='utf-8', newline='') as out:
            writer = csv.DictWriter(out, data[key][0].keys(), lineterminator='\n')
            writer.writeheader()
            writer.writerows(data[key])
    payload = json.dumps(data, default=str, separators=(',', ':'), allow_nan=False)
    (ROOT / 'web/data/network.js').write_text('window.NETWORK=' + payload + ';\n')


def check(data):
    if len(data['months']) != 48 or len(data['test']) != 66:
        raise ValueError('Incomplete calendar')
    ids = {r['id'] for r in data['stations']}
    for row in data['months']:
        if row['yr'] != 2025:
            continue
        for key in ('starts', 'heat'):
            n = sum(x['rides'] for x in data[key] if x['mo'] == row['mo']
                    and x.get('city', x.get('id', '')[:2]) == row['city'])
            if n != row['rides']:
                raise ValueError(f'{key} does not reconcile to {row}')
    if any(r['id'] not in ids for r in data['flow']):
        raise ValueError('Unmapped station')


if __name__ == '__main__':
    os.chdir(ROOT)
    paths = inputs()
    with duckdb.connect('raw/analysis.duckdb') as db:
        db.execute('SET threads=4')
        db.read_csv(paths, all_varchar=True, union_by_name=True).create_view('source_rows', replace=True)
        transform(db)
        publish(db)
        print('Verified aggregates and wrote dashboard data.')
