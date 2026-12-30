-- Ovozchi: xavfsizlik tuzatishlari (2026-12-30).
-- premium-79.sql, tabiiy-bonus.sql va hisob-ochirish.sql dan KEYIN Supabase ->
-- SQL Editor'da ishga tushiring. Eski kod ham, yangi kod ham shu bilan ishlaydi.
-- Qayta ishga tushirish xavfsiz. payments-v2.sql qayta ishga tushirilsa, bu
-- faylni ham qayta ishga tushiring.

-- ------------------------------------------------ Daqiqani oldindan olish ---
-- Bir vaqtda kelgan so'rovlar navbat bilan o'tadi: har biri oldingilar olgan
-- daqiqani ko'radi. "status" olishdan OLDINGI holat, "taken" qaytarish uchun.
create or replace function public.ovozchi_take(
  p_user uuid, p_subject text, p_ip_subject text, p_count_ip boolean,
  p_edge_seconds int, p_natural_seconds int, p_monthly_natural int
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_status jsonb;
  a public.profiles;
  b public.profiles;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_subject, 0));
  if p_ip_subject is distinct from p_subject then
    perform pg_advisory_xact_lock(hashtextextended(p_ip_subject, 0));
  end if;
  if p_user is not null then a := public.ovozchi_profile(p_user); end if;
  v_status := public.ovozchi_status(p_user, p_subject, p_ip_subject);
  perform public.ovozchi_consume(p_user, p_subject,
    case when p_count_ip then p_ip_subject end,
    p_edge_seconds, p_natural_seconds, p_monthly_natural);
  if p_user is not null then
    select * into b from public.profiles where user_id = p_user;
  end if;
  return jsonb_build_object('status', v_status, 'taken', jsonb_build_object(
    'day', public.ovozchi_today(),
    'period', a.natural_period_start,
    'natural', coalesce(b.natural_used_seconds - a.natural_used_seconds, 0),
    'month', coalesce(b.month_used_seconds - a.month_used_seconds, 0),
    'extra', coalesce(a.extra_seconds - b.extra_seconds, 0)));
end $$;

-- Ishlatilmagan daqiqani qaytaradi. p_taken: ovozchi_take bergan "taken".
create or replace function public.ovozchi_give_back(
  p_user uuid, p_subject text, p_ip_subject text,
  p_edge_seconds int, p_natural_seconds int, p_taken jsonb
) returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.usage_daily
     set edge_seconds = greatest(0, edge_seconds - p_edge_seconds),
         natural_seconds = greatest(0, natural_seconds - p_natural_seconds)
   where day = (p_taken->>'day')::date and subject = p_subject;
  if p_ip_subject is not null then
    update public.usage_daily
       set edge_seconds = greatest(0, edge_seconds - p_edge_seconds),
           natural_seconds = greatest(0, natural_seconds - p_natural_seconds)
     where day = (p_taken->>'day')::date and subject = p_ip_subject;
  end if;
  if p_user is not null then
    -- Oylik davr o'rtada yangilangan bo'lsa, oylik hisob allaqachon nolga tushgan.
    update public.profiles
       set natural_used_seconds = case
             when natural_period_start is not distinct from (p_taken->>'period')::date
             then greatest(0, natural_used_seconds - (p_taken->>'natural')::int)
             else natural_used_seconds end,
           month_used_seconds = case
             when natural_period_start is not distinct from (p_taken->>'period')::date
             then greatest(0, month_used_seconds - (p_taken->>'month')::int)
             else month_used_seconds end,
           extra_seconds = extra_seconds + (p_taken->>'extra')::int,
           updated_at = now()
     where user_id = p_user;
  end if;
  return true;
end $$;

-- ------------------------------------------------------- Whisper chegarasi ---
-- Subtitrsiz videoni matnga aylantirish pullik: har odam va IP uchun kunlik son.
create table if not exists public.whisper_daily (
  subject text not null,
  day     date not null,
  n       int  not null default 0,
  primary key (subject, day)
);
alter table public.whisper_daily enable row level security;

create or replace function public.ovozchi_whisper_take(
  p_subject text, p_ip_subject text, p_limit int, p_ip_limit int
) returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_today date := public.ovozchi_today();
  v_n int;
  v_ip int;
begin
  delete from public.whisper_daily where day < v_today - 2;
  insert into public.whisper_daily as w (subject, day, n) values (p_subject, v_today, 1)
  on conflict (subject, day) do update set n = w.n + 1
  returning n into v_n;
  if v_n > p_limit and p_subject <> p_ip_subject then return false; end if;
  if p_ip_subject <> p_subject then
    insert into public.whisper_daily as w (subject, day, n) values (p_ip_subject, v_today, 1)
    on conflict (subject, day) do update set n = w.n + 1
    returning n into v_ip;
  else
    v_ip := v_n;
  end if;
  return v_ip <= p_ip_limit;
end $$;

-- -------------------------------------------------------------- Multicard ---
-- To'lov xabarida imzo bor: xaridor uni o'z qatoridan o'qiy olmasin.
update public.payments set raw = raw - 'sign'
 where provider = 'multicard' and raw ? 'sign';

revoke select on public.payments from anon, authenticated;
grant select (id, user_id, product, amount_uzs, provider, status, created_at, paid_at)
  on public.payments to authenticated;

-- Xabardagi uuid invoice ochilganda yozilgan uuid bilan aynan bir xil bo'lsin.
create or replace function public.ovozchi_multicard_paid(
  p_order bigint, p_uuid text, p_amount_uzs numeric, p_raw jsonb
) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.payments;
begin
  select * into p from public.payments
   where id = p_order and provider = 'multicard' for update;
  if not found then
    return jsonb_build_object('ok', false, 'message', 'Buyurtma topilmadi');
  end if;
  if p_uuid is null or p.provider_txn_id is distinct from p_uuid then
    return jsonb_build_object('ok', false, 'message', 'Tranzaksiya mos kelmadi');
  end if;
  if p_amount_uzs is distinct from p.amount_uzs::numeric then
    return jsonb_build_object('ok', false, 'message', 'Summa noto''g''ri');
  end if;
  if p.status = 'paid' then
    return jsonb_build_object('ok', true, 'message', 'Allaqachon to''langan');
  end if;
  if p.status <> 'pending' then
    return jsonb_build_object('ok', false, 'message', 'Buyurtma bekor qilingan');
  end if;

  update public.payments
     set raw = p_raw - 'sign', state = 2, perform_time = public.ovozchi_now_ms()
   where id = p.id
  returning * into p;
  perform public.ovozchi_payment_mark_paid(p);
  return jsonb_build_object('ok', true, 'message', 'Premium faollashtirildi');
end $$;

create or replace function public.ovozchi_multicard_failed(
  p_order bigint, p_uuid text, p_raw jsonb
) returns void language sql security definer set search_path = public as $$
  update public.payments
     set status = 'failed', raw = p_raw - 'sign', state = -1,
         cancel_time = public.ovozchi_now_ms()
   where id = p_order and provider = 'multicard' and status = 'pending'
     and provider_txn_id = p_uuid
$$;

-- Funksiyalarni faqat server (service role) chaqira oladi.
do $$
declare f text;
begin
  foreach f in array array[
    'ovozchi_take(uuid,text,text,boolean,int,int,int)',
    'ovozchi_give_back(uuid,text,text,int,int,jsonb)',
    'ovozchi_whisper_take(text,text,int,int)',
    'ovozchi_multicard_paid(bigint,text,numeric,jsonb)',
    'ovozchi_multicard_failed(bigint,text,jsonb)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
