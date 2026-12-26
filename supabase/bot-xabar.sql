-- Ovozchi: botdagi hamma foydalanuvchiga xabar yuborish (admin: /xabar).
-- bot-hisobi.sql dan keyin Supabase -> SQL Editor'da ishga tushiring.
-- Faqat yangi jadval, ustun va funksiya qo'shadi. Hech kimga xabar yubormaydi.
-- Qayta ishga tushirish xavfsiz.

-- Botni bloklagan payt. Keyin qayta yozsa (last_seen yangilansa), yana ro'yxatga kiradi.
alter table public.bot_users add column if not exists blocked_at timestamptz;

create table if not exists public.bot_broadcasts (
  id          bigint generated always as identity primary key,
  status      text not null default 'waiting'
              check (status in ('waiting','draft','button','sending','stopped','done','cancelled')),
  message_id  bigint, -- admin chatidagi namuna: hammaga aynan shu nusxalanadi
  buttons     jsonb not null default '[]'::jsonb, -- [{text, url}]
  created_at  timestamptz not null default now(),
  beat_at     timestamptz -- yuborayotgan jarayonning oxirgi belgisi
);
alter table public.bot_broadcasts enable row level security;

create table if not exists public.bot_broadcast_sends (
  broadcast_id bigint not null references public.bot_broadcasts (id) on delete cascade,
  chat_id      bigint not null,
  claimed_at   timestamptz,
  result       text check (result in ('ok','blocked','failed')),
  primary key (broadcast_id, chat_id)
);
alter table public.bot_broadcast_sends enable row level security;
create index if not exists bot_broadcast_sends_queue
  on public.bot_broadcast_sends (broadcast_id) where claimed_at is null;

-- Yangi qoralama. Yuborilmagan eskilari bekor bo'ladi.
create or replace function public.ovozchi_xabar_new()
returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  update public.bot_broadcasts set status = 'cancelled'
   where status in ('waiting','draft','button');
  insert into public.bot_broadcasts default values returning id into v_id;
  return v_id;
end $$;

-- Admindan matn yoki tugma kutilayotgan qoralama (1 soat amal qiladi).
create or replace function public.ovozchi_xabar_open()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', id, 'status', status, 'messageId', message_id, 'buttons', buttons)
    from public.bot_broadcasts
   where status in ('waiting','button') and created_at > now() - interval '1 hour'
   order by id desc limit 1;
$$;

-- Qoralamani o'zgartiradi. Yuborish boshlangan bo'lsa tegmaydi (false).
create or replace function public.ovozchi_xabar_edit(
  p_id bigint, p_status text, p_message bigint default null, p_buttons jsonb default null)
returns boolean language sql security definer set search_path = public as $$
  with hit as (
    update public.bot_broadcasts
       set status = p_status, created_at = now(),
           message_id = coalesce(p_message, message_id),
           buttons = coalesce(p_buttons, buttons)
     where id = p_id and status in ('waiting','draft','button')
       and p_status in ('draft','button','cancelled')
    returning 1
  )
  select exists (select 1 from hit);
$$;

create or replace function public.ovozchi_xabar_audience(p_admin bigint)
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from public.bot_users
   where chat_id > 0 and chat_id <> p_admin
     and (blocked_at is null or blocked_at < last_seen);
$$;

-- Ro'yxatni shu payt muzlatadi. Ikkinchi bosish hech narsa qilmaydi (null).
create or replace function public.ovozchi_xabar_start(p_id bigint, p_admin bigint)
returns int language plpgsql security definer set search_path = public as $$
declare v_total int;
begin
  update public.bot_broadcasts set status = 'sending'
   where id = p_id and status = 'draft' and message_id is not null;
  if not found then return null; end if;
  insert into public.bot_broadcast_sends (broadcast_id, chat_id)
  select p_id, chat_id from public.bot_users
   where chat_id > 0 and chat_id <> p_admin
     and (blocked_at is null or blocked_at < last_seen);
  get diagnostics v_total = row_count;
  return v_total;
end $$;

-- Bir vaqtda bitta jarayon yuborsin. To'xtatilgan bo'lsa davom ettiradi.
create or replace function public.ovozchi_xabar_lease(p_id bigint)
returns boolean language sql security definer set search_path = public as $$
  with hit as (
    update public.bot_broadcasts set status = 'sending', beat_at = now()
     where id = p_id and status in ('sending','stopped')
       and (beat_at is null or beat_at < now() - interval '45 seconds')
    returning 1
  )
  select exists (select 1 from hit);
$$;

-- Belgi yuborishdan OLDIN qo'yiladi: xato bo'lsa xabar bormay qolishi mumkin,
-- lekin bir odamga ikki marta bormaydi.
create or replace function public.ovozchi_xabar_claim(p_id bigint, p_limit int)
returns table (chat_id bigint)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  update public.bot_broadcasts set beat_at = now() where id = p_id and status = 'sending';
  if not found then return; end if;
  return query
  update public.bot_broadcast_sends s set claimed_at = now()
   where s.broadcast_id = p_id and s.chat_id in (
     select q.chat_id from public.bot_broadcast_sends q
      where q.broadcast_id = p_id and q.claimed_at is null
      limit greatest(1, least(p_limit, 50))
      for update skip locked)
  returning s.chat_id;
end $$;

-- p_retry: Telegram aniq qabul qilmagan (429), navbatga qaytadi.
create or replace function public.ovozchi_xabar_result(
  p_id bigint, p_ok bigint[], p_blocked bigint[], p_failed bigint[], p_retry bigint[])
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.bot_broadcast_sends
     set result = case when chat_id = any (p_ok) then 'ok'
                       when chat_id = any (p_blocked) then 'blocked'
                       when chat_id = any (p_failed) then 'failed' end,
         claimed_at = case when chat_id = any (p_retry) then null else claimed_at end
   where broadcast_id = p_id and chat_id = any (p_ok || p_blocked || p_failed || p_retry);
  update public.bot_users set blocked_at = now() where chat_id = any (p_blocked);
  return true;
end $$;

-- Jarayon tugadi: bandlikni bo'shatadi, navbat bo'sh bo'lsa "done".
create or replace function public.ovozchi_xabar_release(p_id bigint, p_stop boolean)
returns boolean language sql security definer set search_path = public as $$
  update public.bot_broadcasts b
     set beat_at = case when p_stop then beat_at end,
         status = case
           when b.status not in ('sending','stopped') then b.status
           when not exists (select 1 from public.bot_broadcast_sends s
                             where s.broadcast_id = b.id and s.claimed_at is null) then 'done'
           when p_stop then 'stopped' else b.status end
   where b.id = p_id;
  select true;
$$;

create or replace function public.ovozchi_xabar_status(p_id bigint)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'status', b.status, 'messageId', b.message_id, 'buttons', b.buttons,
    'total',   count(s.chat_id),
    'ok',      count(*) filter (where s.result = 'ok'),
    'blocked', count(*) filter (where s.result = 'blocked'),
    'left',    count(s.chat_id) filter (where s.claimed_at is null)
  )
  from public.bot_broadcasts b
  left join public.bot_broadcast_sends s on s.broadcast_id = b.id
  where b.id = p_id group by b.id;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'ovozchi_xabar_new()',
    'ovozchi_xabar_open()',
    'ovozchi_xabar_edit(bigint,text,bigint,jsonb)',
    'ovozchi_xabar_audience(bigint)',
    'ovozchi_xabar_start(bigint,bigint)',
    'ovozchi_xabar_lease(bigint)',
    'ovozchi_xabar_claim(bigint,int)',
    'ovozchi_xabar_result(bigint,bigint[],bigint[],bigint[],bigint[])',
    'ovozchi_xabar_release(bigint,boolean)',
    'ovozchi_xabar_status(bigint)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
