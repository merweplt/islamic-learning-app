BEGIN READ ONLY;
WITH settings AS (
  SELECT (now() AT TIME ZONE 'Europe/Istanbul')::date AS today, __DAYS__ AS days
), active AS (
  SELECT DISTINCT event_day, installation_id
  FROM analytics_private.usage_events WHERE event_name = 'app_active'
), trend AS (
  SELECT d::date AS day, count(a.installation_id)::int AS total
  FROM settings s, generate_series(s.today - (s.days - 1), s.today, interval '1 day') d
  LEFT JOIN active a ON a.event_day = d::date GROUP BY d
), screen_totals AS (
  SELECT dimension AS name, count(*)::int AS total
  FROM analytics_private.usage_events u CROSS JOIN settings s
  WHERE event_name = 'screen_view' AND event_day BETWEEN s.today - (s.days - 1) AND s.today
  GROUP BY dimension ORDER BY total DESC, name LIMIT 8
), contents AS (
  SELECT event_name, content_key AS name, sum(event_count)::int AS total
  FROM analytics_private.content_daily c CROSS JOIN settings s
  WHERE event_day BETWEEN s.today - (s.days - 1) AND s.today GROUP BY event_name, content_key
), cohorts AS (
  SELECT installation_id, min(event_day) AS first_day FROM active GROUP BY installation_id
), retention AS (
  SELECT n, count(*)::int AS eligible, count(a.installation_id)::int AS returned
  FROM cohorts c CROSS JOIN settings s CROSS JOIN (VALUES (1), (7), (30)) periods(n)
  LEFT JOIN active a ON a.installation_id = c.installation_id AND a.event_day = c.first_day + n
  WHERE c.first_day + n BETWEEN s.today - (s.days - 1) AND s.today - 1
  GROUP BY n HAVING count(*) >= 10 ORDER BY n
)
SELECT json_build_object(
  'today', s.today,
  'active', (SELECT json_build_array(
    count(DISTINCT installation_id) FILTER (WHERE event_day = s.today),
    count(DISTINCT installation_id) FILTER (WHERE event_day BETWEEN s.today - 6 AND s.today),
    count(DISTINCT installation_id) FILTER (WHERE event_day BETWEEN s.today - 29 AND s.today)
  ) FROM active),
  'trend', (SELECT json_agg(trend ORDER BY day) FROM trend),
  'screens', (SELECT coalesce(json_agg(screen_totals ORDER BY total DESC, name), '[]') FROM screen_totals),
  'content', (SELECT coalesce(json_agg(item ORDER BY total DESC, name), '[]') FROM (
    SELECT event_name, name, total FROM (
      SELECT contents.*, row_number() OVER (PARTITION BY event_name ORDER BY total DESC, name) AS rank
      FROM contents
    ) ranked WHERE rank <= 8 AND event_name IN ('surah_opened', 'course_viewed', 'lesson_viewed')
  ) item),
  'lessons', (SELECT json_build_array(
    coalesce(sum(total) FILTER (WHERE event_name = 'lesson_started'), 0),
    coalesce(sum(total) FILTER (WHERE event_name = 'lesson_completed'), 0)
  ) FROM contents),
  'retention', (SELECT coalesce(json_agg(retention ORDER BY n), '[]') FROM retention)
) AS report FROM settings s;
COMMIT;
