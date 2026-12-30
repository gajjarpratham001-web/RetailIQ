-- Returns belong to their actual end timestamp, even across window boundaries.
CREATE OR REPLACE VIEW events AS
SELECT src AS id, t0 AS ts, 1 AS departure FROM trips
UNION ALL
SELECT dst, t1, 0 FROM trips;

CREATE OR REPLACE TABLE rush AS
SELECT ts::DATE AS day, id, CASE WHEN hour(ts)<12 THEN 'AM' ELSE 'PM' END AS period,
       sum(departure) AS outs, sum(1-departure) AS ins, outs-ins AS draw
FROM events
WHERE year(ts)=2025 AND isodow(ts)<=5 AND hour(ts) IN (7,8,9,16,17,18)
GROUP BY ALL;

CREATE OR REPLACE VIEW flow AS
SELECT month(day) AS mo, period, id, sum(outs) AS departures,
       sum(ins) AS arrivals, countif(draw>0) AS loss_days
FROM rush GROUP BY ALL;

-- Fixed top-five lists from Jan–Sep. Evaluate on every Oct–Dec weekday, including zero days.
CREATE OR REPLACE VIEW rankings AS
WITH training AS (
  SELECT id, sum(outs) AS volume, sum(draw) AS loss FROM rush
  WHERE day<'2025-10-01' AND period='AM' GROUP BY id
)
SELECT *, row_number() OVER(ORDER BY volume DESC,id) AS volume_rank,
          row_number() OVER(ORDER BY loss DESC,id) AS loss_rank
FROM training;

CREATE OR REPLACE VIEW holdout AS
WITH calendar AS (
 SELECT d::DATE AS day FROM generate_series(DATE '2025-10-01', DATE '2025-12-31',
 INTERVAL 1 DAY) t(d) WHERE isodow(d)<=5
)
SELECT c.day, sum(greatest(r.draw,0)) AS total,
 sum(IF(k.loss_rank<=5,greatest(r.draw,0),0)) AS selected,
 sum(IF(k.volume_rank<=5,greatest(r.draw,0),0)) AS baseline
FROM calendar c LEFT JOIN rush r ON c.day=r.day AND r.period='AM'
LEFT JOIN rankings k USING(id) GROUP BY c.day;

-- Sensitivity check. Keep the same dates and rankings across list sizes.
CREATE OR REPLACE VIEW sensitivity AS
WITH sizes(k) AS (VALUES (3),(5),(10),(15)),
outcomes AS (
  SELECT k, sum(greatest(draw,0)) AS network_loss,
     sum(if(loss_rank<=k,greatest(draw,0),0)) AS selected,
     sum(if(volume_rank<=k,greatest(draw,0),0)) AS baseline
  FROM rush LEFT JOIN rankings USING(id) CROSS JOIN sizes
  WHERE period='AM' AND day>='2025-10-01'
  GROUP BY k
)
SELECT *,round(100*(selected/baseline-1),2) AS lift_pct FROM outcomes ORDER BY k;
