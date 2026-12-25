-- Ovozchi: "Shu hafta ko'p tinglangan" videolar.
-- billing.sql dan keyin Supabase -> SQL Editor'da ishga tushiring.
-- Qayta ishga tushirish xavfsiz. Mavjud jadvallarga tegmaydi.

-- Bir odam bir videoda bitta qator. listener: video ID va tinglovchidan
-- olingan maxfiy kalitli xesh. Video ID xesh ichida bo'lgani uchun bir
-- odamning turli videolardagi qatorlarini bir-biriga bog'lab bo'lmaydi.
create table if not exists public.video_listeners (
  video_id text not null,
  listener text not null,
  last_day date not null,
  primary key (video_id, listener)
);
create index if not exists video_listeners_day_idx on public.video_listeners (last_day);
alter table public.video_listeners enable row level security;

-- Admin ko'rib chiqqan videolar. Faqat 'approved' ilovada chiqadi.
create table if not exists public.popular_videos (
  video_id   text primary key,
  title      text,
  channel    text,
  title_uz   text,
  status     text not null default 'pending'
             check (status in ('pending', 'approved', 'hidden')),
  updated_at timestamptz not null default now()
);
alter table public.popular_videos enable row level security;

create or replace function public.ovozchi_listen(p_video text, p_listener text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_today date := public.ovozchi_today();
begin
  insert into public.video_listeners as l (video_id, listener, last_day)
  values (p_video, p_listener, v_today)
  on conflict (video_id, listener) do update
    set last_day = excluded.last_day
    where l.last_day < excluded.last_day;
  -- Eskisi kerak emas: vaqti-vaqti bilan o'chirib turamiz.
  if random() < 0.01 then
    delete from public.video_listeners where last_day < v_today - 7;
  end if;
end $$;

-- Ilova uchun: tasdiqlanganlar, oxirgi 7 kunda tinglagan odamlar soni bo'yicha.
create or replace function public.ovozchi_popular(p_limit int)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', t.video_id, 'title', t.title_uz, 'channel', t.channel
         ) order by t.n desc, t.video_id), '[]'::jsonb)
  from (
    select p.video_id, p.title_uz, p.channel, count(*) as n
    from public.popular_videos p
    join public.video_listeners l using (video_id)
    where p.status = 'approved' and p.title_uz is not null
      and l.last_day > public.ovozchi_today() - 7
    group by p.video_id
    order by n desc, p.video_id
    limit greatest(1, least(coalesce(p_limit, 10), 30))
  ) t
$$;

-- Admin uchun: haftaning eng ko'p tinglangan 40 ta videosi, holati bilan.
create or replace function public.ovozchi_popular_admin()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', t.video_id, 'listeners', t.n, 'title', p.title,
           'channel', p.channel, 'titleUz', p.title_uz,
           'status', coalesce(p.status, 'pending')
         ) order by t.n desc, t.video_id), '[]'::jsonb)
  from (
    select video_id, count(*) as n
    from public.video_listeners
    where last_day > public.ovozchi_today() - 7
    group by video_id
    order by n desc, video_id
    limit 40
  ) t
  left join public.popular_videos p using (video_id)
$$;

-- Bo'sh (null) berilgan maydon o'zgarmaydi.
create or replace function public.ovozchi_popular_set(
  p_video text, p_title text, p_channel text, p_title_uz text, p_status text
) returns void language sql security definer set search_path = public as $$
  insert into public.popular_videos as v (video_id, title, channel, title_uz, status)
  values (p_video, p_title, p_channel, p_title_uz, coalesce(p_status, 'pending'))
  on conflict (video_id) do update
    set title = coalesce(p_title, v.title),
        channel = coalesce(p_channel, v.channel),
        title_uz = coalesce(p_title_uz, v.title_uz),
        status = coalesce(p_status, v.status),
        updated_at = now()
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'ovozchi_listen(text,text)',
    'ovozchi_popular(int)',
    'ovozchi_popular_admin()',
    'ovozchi_popular_set(text,text,text,text,text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
