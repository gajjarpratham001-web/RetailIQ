-- Assign one mutually exclusive outcome to every input row. Preserve station IDs as text.
CREATE OR REPLACE TABLE audit AS
WITH parsed AS (
  SELECT ride_id, rideable_type, member_casual, start_station_id AS src,
    end_station_id AS dst, start_station_name AS label,
    try_cast(started_at AS timestamp) AS t0, try_cast(ended_at AS timestamp) AS t1,
    row_number() OVER (
      PARTITION BY ride_id ORDER BY started_at, ended_at, start_station_id,
      end_station_id, member_casual, rideable_type, start_station_name
    ) AS occurrence
  FROM source_rows
)
SELECT *, epoch(t1-t0) AS seconds,
  CASE
    WHEN ride_id IS NULL OR t0 IS NULL OR t1 IS NULL THEN 'missing key or timestamp'
    WHEN occurrence > 1 THEN 'duplicate ride ID'
    WHEN NOT coalesce(regexp_matches(src,'^(HB|JC)'),false)
      OR NOT coalesce(regexp_matches(dst,'^(HB|JC)'),false) THEN 'outside network or missing station'
    WHEN seconds < 60 OR seconds > 7200 THEN 'duration outside 1–120 minutes'
    ELSE 'accepted'
  END AS outcome
FROM parsed;

CREATE OR REPLACE VIEW trips AS
SELECT *, left(src,2) AS city, year(t0) AS yr, month(t0) AS mo,
  (rideable_type='electric_bike')::INT AS electric,
  (member_casual='member')::INT AS is_member
FROM audit WHERE outcome='accepted';

CREATE OR REPLACE VIEW stations AS
SELECT src AS id, arg_max(label,t0) AS name FROM trips GROUP BY src;
