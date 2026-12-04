begin;

create schema analytics_private;
revoke all on schema analytics_private from public, anon, authenticated, service_role;

create table analytics_private.event_receipts (
  event_id uuid primary key,
  event_day date not null
);
create index analytics_receipts_day on analytics_private.event_receipts (event_day);

create table analytics_private.usage_events (
  event_id uuid primary key,
  event_day date not null,
  installation_id uuid not null,
  event_name text not null check (event_name in ('app_active', 'screen_view', 'feature_used')),
  dimension text not null check (length(dimension) <= 100),
  check ((event_name = 'app_active') = (dimension = ''))
);
create index analytics_usage_day on analytics_private.usage_events (event_day, event_name, installation_id);
create index analytics_active_by_installation on analytics_private.usage_events (installation_id, event_day)
  where event_name = 'app_active';

create table analytics_private.content_daily (
  event_day date not null,
  event_name text not null check (event_name in (
    'surah_opened', 'course_viewed', 'lesson_viewed', 'lesson_started', 'lesson_completed'
  )),
  content_key text not null check (length(content_key) between 1 and 100),
  event_count bigint not null check (event_count > 0),
  primary key (event_day, event_name, content_key)
);

create table analytics_private.diagnostics_daily (
  event_day date not null,
  error_code text not null check (error_code in ('quran_load_failed', 'audio_playback_failed', 'progress_write_failed')),
  event_count bigint not null check (event_count > 0),
  primary key (event_day, error_code)
);

-- A fixed-size project-wide budget. Invalid unauthenticated traffic is handled before this RPC.
create table analytics_private.pilot_quota (
  singleton boolean primary key default true check (singleton),
  minute_bucket bigint not null default 0,
  minute_requests integer not null default 0,
  event_day date not null default '-infinity',
  daily_entries integer not null default 0
);
insert into analytics_private.pilot_quota default values;

alter table analytics_private.event_receipts enable row level security;
alter table analytics_private.usage_events enable row level security;
alter table analytics_private.content_daily enable row level security;
alter table analytics_private.diagnostics_daily enable row level security;
alter table analytics_private.pilot_quota enable row level security;
revoke all on all tables in schema analytics_private from public, anon, authenticated, service_role;

create function public.analytics_ingest_pilot(p_stream text, p_installation uuid, p_entries jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  entry_count integer;
  quota analytics_private.pilot_quota%rowtype;
  current_timepoint timestamptz;
  current_minute bigint;
  today date;
begin
  if p_stream is null or p_stream not in ('usage', 'content', 'diagnostics')
      or (p_stream = 'usage') <> (p_installation is not null)
      or jsonb_typeof(p_entries) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'Invalid analytics batch';
  end if;
  entry_count := jsonb_array_length(p_entries);
  if entry_count not between 1 and 25 or octet_length(p_entries::text) > 8192 then
    raise exception using errcode = '22023', message = 'Invalid analytics batch';
  end if;

  select * into strict quota from analytics_private.pilot_quota where singleton for update;
  current_timepoint := clock_timestamp();
  current_minute := floor(extract(epoch from current_timepoint) / 60)::bigint;
  today := timezone('Europe/Istanbul', current_timepoint)::date;

  if exists (
    select 1
    from jsonb_to_recordset(p_entries) as e(event_id uuid, event_day date, event_name text, dimension text)
    where e.event_id is null or e.event_id = p_installation or
      e.event_day is null or e.event_day not between today - 8 and today or
      e.event_name is null or e.dimension is null or length(e.dimension) > 100 or
      not case p_stream
        when 'usage' then
          (e.event_name = 'app_active' and e.dimension = '') or
          (e.event_name in ('screen_view', 'feature_used') and e.dimension <> '')
        when 'content' then
          e.event_name in ('surah_opened', 'course_viewed', 'lesson_viewed', 'lesson_started', 'lesson_completed')
          and e.dimension <> ''
        when 'diagnostics' then
          e.event_name = 'app_error' and e.dimension in ('quran_load_failed', 'audio_playback_failed', 'progress_write_failed')
      end
  ) or (
    select count(distinct e.event_id) <> entry_count
    from jsonb_to_recordset(p_entries) as e(event_id uuid)
  ) then
    raise exception using errcode = '22023', message = 'Invalid analytics batch';
  end if;

  if quota.minute_bucket <> current_minute then quota.minute_requests := 0; end if;
  if quota.event_day <> today then quota.daily_entries := 0; end if;
  if quota.daily_entries + entry_count > 10000 then
    return greatest(1, ceil(extract(epoch from (
      ((today + 1)::timestamp at time zone 'Europe/Istanbul') - current_timepoint
    )))::integer);
  end if;
  if quota.minute_requests >= 60 then
    return 60 - (floor(extract(epoch from current_timepoint))::bigint % 60)::integer;
  end if;
  update analytics_private.pilot_quota
    set minute_bucket = current_minute, minute_requests = quota.minute_requests + 1,
        event_day = today, daily_entries = quota.daily_entries + entry_count
    where singleton;

  with incoming as materialized (
    select * from jsonb_to_recordset(p_entries) as e(event_id uuid, event_day date, event_name text, dimension text)
  ), accepted as (
    insert into analytics_private.event_receipts (event_id, event_day)
    select event_id, event_day from incoming
    on conflict (event_id) do nothing
    returning event_id
  ), fresh as materialized (
    select incoming.* from incoming join accepted using (event_id)
  ), usage_write as (
    insert into analytics_private.usage_events (event_id, event_day, installation_id, event_name, dimension)
    select event_id, event_day, p_installation, event_name, dimension from fresh where p_stream = 'usage'
  ), content_write as (
    insert into analytics_private.content_daily as totals (event_day, event_name, content_key, event_count)
    select event_day, event_name, dimension, count(*) from fresh where p_stream = 'content'
    group by event_day, event_name, dimension
    on conflict (event_day, event_name, content_key)
      do update set event_count = totals.event_count + excluded.event_count
  )
  insert into analytics_private.diagnostics_daily as totals (event_day, error_code, event_count)
  select event_day, dimension, count(*) from fresh where p_stream = 'diagnostics'
  group by event_day, dimension
  on conflict (event_day, error_code)
    do update set event_count = totals.event_count + excluded.event_count;

  return 0;
end;
$$;

revoke all on function public.analytics_ingest_pilot(text, uuid, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.analytics_ingest_pilot(text, uuid, jsonb) to service_role;

commit;
