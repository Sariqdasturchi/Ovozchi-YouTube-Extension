-- Ovozchi: Telegram bot foydalanuvchilari va "Telegram'imga yuborish" hisobi.
-- payments-v2.sql dan keyin Supabase -> SQL Editor'da ishga tushiring.
-- Qayta ishga tushirish xavfsiz. Natija: botda admin /stat yozadi.

create table if not exists public.bot_users (
  chat_id     bigint primary key,
  token       uuid not null unique default gen_random_uuid(), -- ovozchi.uz/k/<token>
  imported    boolean not null default false, -- hisoblagichdan oldin kelgan
  first_seen  timestamptz not null default now(),
  last_seen   timestamptz not null default now(),
  link_at     timestamptz, -- kompyuter uchun havolani birinchi so'ragan payt
  phone_at    timestamptz, -- havola telefonda birinchi ochilgan payt
  computer_at timestamptz  -- havola kompyuterda birinchi ochilgan payt
);
alter table public.bot_users enable row level security;

create table if not exists public.site_counts (
  day  date not null,
  name text not null,
  n    int  not null default 0,
  primary key (day, name)
);
alter table public.site_counts enable row level security;

-- Oldin to'lov uchun yozganlar bazada bor: ularni ham foydalanuvchi deb sanaymiz.
insert into public.bot_users (chat_id, imported)
select chat_id, true from public.tg_links where chat_id > 0
union
select tg_chat_id, true from public.payments where tg_chat_id > 0
on conflict (chat_id) do nothing;

create or replace function public.ovozchi_bot_seen(p_chat bigint, p_link boolean)
returns uuid language sql security definer set search_path = public as $$
  insert into public.bot_users as u (chat_id, link_at)
  values (p_chat, case when p_link then now() end)
  on conflict (chat_id) do update
    set last_seen = now(), link_at = coalesce(u.link_at, excluded.link_at)
  returning token;
$$;

create or replace function public.ovozchi_bot_open(p_token uuid, p_computer boolean)
returns boolean language sql security definer set search_path = public as $$
  with hit as (
    update public.bot_users
       set computer_at = case when p_computer then coalesce(computer_at, now()) else computer_at end,
           phone_at    = case when p_computer then phone_at else coalesce(phone_at, now()) end
     where token = p_token
    returning 1
  )
  select exists (select 1 from hit);
$$;

create or replace function public.ovozchi_count(p_name text)
returns int language sql security definer set search_path = public as $$
  insert into public.site_counts as c (day, name, n)
  values ((now() at time zone 'Asia/Tashkent')::date, p_name, 1)
  on conflict (day, name) do update set n = c.n + 1
  returning n;
$$;

-- p_admin: egasining chati, o'z sinovlari hisobga kirmaydi.
create or replace function public.ovozchi_bot_stats(p_admin bigint)
returns jsonb language sql stable security definer set search_path = public as $$
  with t as (
    select date_trunc('day', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent' as start
  ), u as (
    select b.*, t.start from public.bot_users b, t where b.chat_id <> p_admin
  )
  select jsonb_build_object(
    'users',         (select count(*) from u),
    'imported',      (select count(*) from u where imported),
    'usersToday',    (select count(*) from u where not imported and first_seen >= start),
    'links',         (select count(link_at) from u),
    'linksToday',    (select count(*) from u where link_at >= start),
    'phone',         (select count(phone_at) from u),
    'computer',      (select count(computer_at) from u),
    'computerToday', (select count(*) from u where computer_at >= start),
    'clicks',        (select coalesce(sum(n), 0) from public.site_counts where name = 'telegram-tugma'),
    'clicksToday',   (select coalesce(sum(n), 0) from public.site_counts
                       where name = 'telegram-tugma' and day = (now() at time zone 'Asia/Tashkent')::date)
  );
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'ovozchi_bot_seen(bigint,boolean)',
    'ovozchi_bot_open(uuid,boolean)',
    'ovozchi_count(text)',
    'ovozchi_bot_stats(bigint)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
