import json
import unittest

import duckdb

from src.build import ROOT, check, transform
from src.evaluate import bootstrap


class TripRules(unittest.TestCase):
    def setUp(self):
        self.db = duckdb.connect()
        self.addCleanup(self.db.close)
        self.db.execute("""
          CREATE TABLE source_rows(ride_id VARCHAR,rideable_type VARCHAR,member_casual VARCHAR,
          start_station_id VARCHAR,end_station_id VARCHAR,start_station_name VARCHAR,
          started_at VARCHAR,ended_at VARCHAR)
        """)

    def ride(self, key, day, start, end, dest='HB001'):
        self.db.execute("INSERT INTO source_rows VALUES (?, 'electric_bike','member','JC001',?,'Park',?,?)",
                        [key, dest, day+' '+start, day+' '+end])

    def test_boundaries_and_duplicates(self):
        for k in ['a', 'a']:
            self.ride(k,'2025-01-02','07:00','07:01')
        self.ride('b','2025-01-02','08:00','10:00')
        self.ride('c','2025-01-02','07:00','07:00:59')
        self.ride('d','2025-01-02','07:00','09:00:01')
        self.ride('e','2025-01-02','07:00','07:12',None)
        transform(self.db)
        counts = dict(self.db.sql('SELECT outcome,count(*) FROM audit GROUP BY 1').fetchall())
        self.assertEqual(counts,{'accepted':2,'duplicate ride ID':1,
                                 'duration outside 1–120 minutes':2,
                                 'outside network or missing station':1})
        self.assertEqual(self.db.sql('SELECT sum(outs),sum(ins) FROM rush').fetchone(),(2,1))

    def test_returns_enter_window_and_weekends_drop_out(self):
        self.ride('a','2025-10-01','06:59','07:07')
        self.ride('b','2025-10-04','08:00','08:05')
        transform(self.db)
        self.assertEqual(self.db.sql('SELECT id, ins FROM rush').fetchall(),[('HB001',1)])
        self.assertEqual(self.db.sql('SELECT count(*) FROM rankings').fetchone(),(0,))
        self.assertEqual(self.db.sql('SELECT count(*), sum(total) FROM holdout').fetchone(),(66,0))

    def test_holdout_has_no_influence_on_training(self):
        self.ride('a','2025-09-30','07:10','07:15')
        self.ride('b','2025-10-01','09:55','10:02')
        transform(self.db)
        self.assertEqual(self.db.sql("SELECT volume FROM rankings WHERE id='JC001'").fetchone(),(1,))
        self.assertEqual(self.db.sql('SELECT sum(selected),sum(baseline) FROM holdout').fetchone(),(1,1))


class DashboardData(unittest.TestCase):
    def test_snapshot(self):
        data = json.loads((ROOT/'web/data/network.js').read_text().removeprefix('window.NETWORK=').rstrip(';\n'))
        check(data)
        self.assertEqual(sum(r['rides'] for r in data['months']),2029304)
        self.assertEqual(sum(r['n'] for r in data['audit']),2055155)
        self.assertEqual([sum(r[k] for r in data['test']) for k in ('total','selected','baseline')],
                         [15423,2454,2255])
        for r in data['months']:
            self.assertTrue(0 <= r['members'] <= r['rides'] and 0 <= r['ebikes'] <= r['rides'])
        self.assertEqual(len({r['day'] for r in data['test']}),66)

    def test_paired_resampling(self):
        self.assertEqual(bootstrap([(2,1),(4,2)],100),(1,1))


if __name__ == '__main__':
    unittest.main()
