-- Ovozchi: ilovada tarjima boshlanmasa keladigan ismsiz xato hisobotlari (2026-12-30).
-- Supabase -> SQL Editor'da ishga tushiring. Qayta ishga tushirish xavfsiz.
-- Saqlanmaydi: ism, email, hisob, o'rnatish ID, IP manzil.
-- 30 kundan eski qatorlar yangi qator yozilganda o'zi o'chadi.

create table if not exists public.app_errors (
  id           bigint generated always as identity primary key,
  created_at   timestamptz not null default now(),
  code         text not null,
  video_id     text,
  detail       text,
  app_version  text,
  version_code int,
  store        text,
  os           text,
  os_version   text,
  model        text
);
create index if not exists app_errors_created_idx on public.app_errors (created_at desc);
alter table public.app_errors enable row level security;
-- Siyosat yo'q: faqat server (service role) o'qiy va yoza oladi.

create or replace function public.ovozchi_app_error_purge()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if random() < 0.02 then
    delete from public.app_errors where created_at < now() - interval '30 days';
  end if;
  return null;
end $$;

drop trigger if exists ovozchi_app_errors_purge on public.app_errors;
create trigger ovozchi_app_errors_purge
  after insert on public.app_errors
  for each statement execute function public.ovozchi_app_error_purge();

revoke all on function public.ovozchi_app_error_purge() from public, anon, authenticated;
