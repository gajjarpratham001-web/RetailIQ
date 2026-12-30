-- Aggregate by trip start. Durations are summed before computing weighted averages.
CREATE OR REPLACE VIEW activity AS
SELECT yr, mo, city, count(*) AS rides, sum(electric) AS ebikes,
       sum(is_member) AS members, round(sum(seconds),3) AS seconds
FROM trips GROUP BY ALL;

CREATE OR REPLACE VIEW heat AS
SELECT mo, city, isodow(t0) AS dow, hour(t0) AS hr, count(*) AS rides
FROM trips WHERE yr=2025 GROUP BY ALL;

CREATE OR REPLACE VIEW starts AS
SELECT mo, src AS id, count(*) AS rides, sum(electric) AS ebikes,
       sum(is_member) AS members, round(sum(seconds),3) AS seconds
FROM trips WHERE yr=2025 GROUP BY ALL;
