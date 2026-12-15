-- Ovozchi: anonymous /api/dub usage counter.
-- Run once in Supabase Dashboard -> SQL Editor.
-- No personal data is stored: no IP, no user agent, no caption text.

create table if not exists public.dub_usage (
  id              bigint generated always as identity primary key,
  created_at      timestamptz not null default now(),
  video_id        text not null,      -- public YouTube video id
  voice           text not null,
  source          text not null,      -- 'client-captions' | 'captions' | 'groq-whisper'
  segments        int  not null,      -- sentences returned in this request
  cached_segments int  not null,      -- of those, served from the cache
  failed_segments int  not null default 0
);

create index if not exists dub_usage_created_at_idx on public.dub_usage (created_at);

-- Only the server (service role key) may read or write.
alter table public.dub_usage enable row level security;

-- Daily summary (Tashkent time). Open it in Table Editor, or run:
--   select * from public.dub_usage_daily limit 30;
create or replace view public.dub_usage_daily
with (security_invoker = true) as
select
  (created_at at time zone 'Asia/Tashkent')::date            as day,
  count(*)                                                   as requests,
  count(distinct video_id)                                   as videos,
  sum(segments)                                              as segments,
  sum(cached_segments)                                       as cached_segments,
  round(100.0 * sum(cached_segments) / nullif(sum(segments), 0), 1) as cache_hit_pct,
  sum(failed_segments)                                       as failed_segments
from public.dub_usage
group by 1
order by 1 desc;

-- Most dubbed videos in the last 7 days:
--   select video_id, count(*) as requests
--   from public.dub_usage
--   where created_at > now() - interval '7 days'
--   group by 1 order by 2 desc limit 20;
