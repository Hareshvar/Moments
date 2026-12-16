-- Send speed (Implementation 6.2, Phase 6 check "median tap to sent under 8 seconds").
--
-- `send_ms` is the time from the camera opening to the photo being saved, recorded by
-- the app on every photo. Run after a week of use:
--
--   npx supabase db query --remote -f supabase/queries/send-speed.sql
--
-- Read-only. Retries are included as they happened, so a send that waited offline
-- shows up as slow; the median ignores those few.

with recent as (
  select send_ms
  from public.messages
  where kind = 'photo'
    and send_ms is not null
    and created_at > now() - interval '7 days'
)
select
  count(*) as photos,
  round((percentile_cont(0.5) within group (order by send_ms) / 1000)::numeric, 1) as median_seconds,
  round((percentile_cont(0.9) within group (order by send_ms) / 1000)::numeric, 1) as p90_seconds,
  round((min(send_ms) / 1000.0)::numeric, 1) as fastest_seconds,
  round(100.0 * count(*) filter (where send_ms < 8000) / nullif(count(*), 0), 0) as percent_under_8s
from recent;
