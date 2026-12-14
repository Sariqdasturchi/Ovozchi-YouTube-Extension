-- Ovozchi: dubbed sentence cache.
-- Run once in Supabase Dashboard -> SQL Editor.

create table if not exists public.dub_segments (
  key           text primary key,          -- sha256(version|voice|normalized original text)
  voice         text not null,
  text_original text,
  text_uz       text not null,
  provider      text not null,             -- 'edge' | 'elevenlabs'
  audio_path    text not null,             -- object path inside the dub-audio bucket
  created_at    timestamptz not null default now()
);

-- Only the server (service role key) may read or write. No policies = no
-- access for anon/authenticated keys.
alter table public.dub_segments enable row level security;

-- Private bucket for the MP3 files.
insert into storage.buckets (id, name, public)
values ('dub-audio', 'dub-audio', false)
on conflict (id) do nothing;
