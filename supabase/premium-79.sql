-- Ovozchi: Premium 79 000 so'm va oylik umumiy chegara (2026-12-24).
-- payments-v2.sql dan KEYIN, yangi kod saytga chiqishidan OLDIN Supabase ->
-- SQL Editor'da ishga tushiring. Eski kod ham shu bilan ishlayveradi.
-- Qayta ishga tushirish xavfsiz. billing.sql, payments.sql yoki
-- payments-v2.sql qayta ishga tushirilsa, bu faylni ham qayta ishga tushiring.
--
-- Shartlar (payments.terms):
--   1 = eski shart: kuniga 300 daqiqagacha (2026-12-24 gacha sotilgan)
--   2 = yangi shart: oyiga jami chegara (raqami plans.ts da)
-- Eski xaridorlar to'lagan muddati tugaguncha eski shartda qoladi
-- (profiles.legacy_until).

alter table public.payments add column if not exists terms smallint not null default 1;
alter table public.profiles add column if not exists month_used_seconds int not null default 0;

-- legacy_until faqat ustun birinchi marta qo'shilganda to'ldiriladi: fayl qayta
-- ishga tushsa, yangi shartdagi xaridorlar eski shartga o'tib qolmaydi.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'profiles'
       and column_name = 'legacy_until') then
    alter table public.profiles add column legacy_until timestamptz;
    update public.profiles set legacy_until = premium_until where premium_until > now();
  end if;
end $$;

-- ---------------------------------------------------------- Oylik hisob ---
-- Oylik davr yangilanganda umumiy sarf ham nolga tushadi.
create or replace function public.ovozchi_profile(p_user uuid)
returns public.profiles language plpgsql security definer set search_path = public as $$
declare
  v public.profiles;
  v_today date := public.ovozchi_today();
begin
  insert into public.profiles (user_id) values (p_user) on conflict (user_id) do nothing;
  select * into v from public.profiles where user_id = p_user for update;

  if v.premium_until is not null and v.premium_until > now()
     and (v.natural_period_start is null
          or v.natural_period_start + interval '1 month' <= v_today) then
    -- Davr boshini oyma-oy oldinga suramiz, shunda sana siljib ketmaydi.
    if v.natural_period_start is null then
      v.natural_period_start := v_today;
    else
      while v.natural_period_start + interval '1 month' <= v_today loop
        v.natural_period_start := (v.natural_period_start + interval '1 month')::date;
      end loop;
    end if;
    update public.profiles
       set natural_period_start = v.natural_period_start,
           natural_used_seconds = 0,
           month_used_seconds = 0,
           updated_at = now()
     where user_id = p_user
     returning * into v;
  end if;
  return v;
end $$;

create or replace function public.ovozchi_status(
  p_user uuid, p_subject text, p_ip_subject text
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v public.profiles;
  v_today date := public.ovozchi_today();
  v_edge int := 0;
  v_natural int := 0;
  v_ip int := 0;
begin
  if p_user is not null then
    v := public.ovozchi_profile(p_user);
  end if;

  select coalesce(edge_seconds, 0), coalesce(natural_seconds, 0)
    into v_edge, v_natural
    from public.usage_daily where subject = p_subject and day = v_today;

  if p_ip_subject is not null then
    select coalesce(edge_seconds, 0) + coalesce(natural_seconds, 0) into v_ip
      from public.usage_daily where subject = p_ip_subject and day = v_today;
  end if;

  return jsonb_build_object(
    'premium_until',        v.premium_until,
    'legacy_until',         v.legacy_until,
    'natural_period_start', v.natural_period_start,
    'natural_used_seconds', coalesce(v.natural_used_seconds, 0),
    'month_used_seconds',   coalesce(v.month_used_seconds, 0),
    'extra_seconds',        coalesce(v.extra_seconds, 0),
    'edge_today',           coalesce(v_edge, 0),
    'natural_today',        coalesce(v_natural, 0),
    'ip_today',             coalesce(v_ip, 0)
  );
end $$;

-- Oylik umumiy sarfga Edge va oylik tabiiy ovoz kiradi. Paketdan yechilgan
-- daqiqalar kirmaydi: ular alohida sotib olingan. Eski shart davrida sanalmaydi.
create or replace function public.ovozchi_consume(
  p_user uuid, p_subject text, p_ip_subject text,
  p_edge_seconds int, p_natural_seconds int, p_monthly_natural int
) returns void language plpgsql security definer set search_path = public as $$
declare
  v public.profiles;
  v_today date := public.ovozchi_today();
  v_edge int := greatest(0, coalesce(p_edge_seconds, 0));
  v_nat int := greatest(0, coalesce(p_natural_seconds, 0));
  v_from_month int;
begin
  if v_edge = 0 and v_nat = 0 then return; end if;

  insert into public.usage_daily as u (subject, day, edge_seconds, natural_seconds)
  values (p_subject, v_today, v_edge, v_nat)
  on conflict (subject, day) do update
    set edge_seconds = u.edge_seconds + excluded.edge_seconds,
        natural_seconds = u.natural_seconds + excluded.natural_seconds;

  if p_ip_subject is not null then
    insert into public.usage_daily as u (subject, day, edge_seconds, natural_seconds)
    values (p_ip_subject, v_today, v_edge, v_nat)
    on conflict (subject, day) do update
      set edge_seconds = u.edge_seconds + excluded.edge_seconds,
          natural_seconds = u.natural_seconds + excluded.natural_seconds;
  end if;

  if p_user is not null then
    v := public.ovozchi_profile(p_user);
    v_from_month := least(v_nat, greatest(0, p_monthly_natural - v.natural_used_seconds));
    update public.profiles
       set natural_used_seconds = natural_used_seconds + v_from_month,
           extra_seconds = greatest(0, extra_seconds - (v_nat - v_from_month)),
           month_used_seconds = month_used_seconds +
             case when premium_until > now()
                       and (legacy_until is null or legacy_until <= now())
                  then v_edge + v_from_month else 0 end,
           updated_at = now()
     where user_id = p_user;
  end if;
end $$;

create or replace function public.ovozchi_grant(
  p_user uuid, p_premium_months int, p_extra_seconds int
) returns public.profiles language plpgsql security definer set search_path = public as $$
declare
  v public.profiles;
  v_was_premium boolean;
begin
  v := public.ovozchi_profile(p_user);
  v_was_premium := v.premium_until is not null and v.premium_until > now();

  if coalesce(p_premium_months, 0) > 0 then
    update public.profiles
       set premium_until = (case when v_was_premium then premium_until else now() end)
                           + make_interval(months => p_premium_months),
           natural_period_start = case when v_was_premium then natural_period_start
                                       else public.ovozchi_today() end,
           natural_used_seconds = case when v_was_premium then natural_used_seconds else 0 end,
           month_used_seconds = case when v_was_premium then month_used_seconds else 0 end,
           updated_at = now()
     where user_id = p_user;
  end if;

  if coalesce(p_extra_seconds, 0) > 0 then
    update public.profiles
       set extra_seconds = extra_seconds + p_extra_seconds, updated_at = now()
     where user_id = p_user;
  end if;

  select * into v from public.profiles where user_id = p_user;
  return v;
end $$;

-- Eski shartda ochilgan buyurtma keyin tasdiqlansa ham, eski shart beriladi.
create or replace function public.ovozchi_payment_mark_paid(p public.payments)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.payments
     set status = 'paid', paid_at = now()
   where id = p.id;
  perform public.ovozchi_grant(p.user_id, p.grant_months, p.grant_seconds);
  if p.terms = 1 and p.grant_months > 0 then
    update public.profiles set legacy_until = premium_until where user_id = p.user_id;
  end if;
end $$;

-- ------------------------------------------------------------- Aksiya ---
-- taken: tarifni sotib olgan odamlar soni (to'langan yoki cheki tekshirilayotgan).
-- used:  shu xaridor ulardan biri. Xaridor hisob, chat yoki email orqali topiladi.
create or replace function public.ovozchi_promo(
  p_product text, p_user uuid default null, p_chat bigint default null,
  p_email text default null
) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_user uuid := p_user;
  v_taken int;
  v_used boolean;
begin
  if v_user is null and p_email is not null then
    select id into v_user from auth.users
     where lower(email) = lower(trim(p_email)) limit 1;
  end if;
  if v_user is null and p_chat is not null then
    select user_id into v_user from public.tg_links where chat_id = p_chat;
  end if;
  select count(distinct user_id), coalesce(bool_or(user_id = v_user), false)
    into v_taken, v_used
    from public.payments
   where product = p_product
     and (status = 'paid'
          or (status = 'pending' and claimed_at > now() - interval '7 days'));
  return jsonb_build_object('taken', v_taken, 'used', v_used);
end $$;

-- ---------------------------------------------------------- Buyurtmalar ---
-- p_terms qo'shildi. Eski imzolar o'chiriladi, aks holda chaqiruv ikki xil
-- funksiyaga mos kelib qoladi; default 1 tufayli eski kod ham ishlayveradi.
drop function if exists public.ovozchi_payment_create(uuid,text,int,text,int,int);
drop function if exists public.ovozchi_tg_order_for_user(uuid,text,int,int,int,boolean,bigint);
drop function if exists public.ovozchi_tg_order_for_chat(bigint,text,int,int,int,boolean);
drop function if exists public.ovozchi_tg_order_by_email(text,text,int,int,int,boolean,bigint);

create or replace function public.ovozchi_payment_create(
  p_user uuid, p_product text, p_amount_uzs int, p_provider text,
  p_grant_months int, p_grant_seconds int, p_terms int default 1
) returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if p_provider not in ('payme', 'click', 'multicard', 'manual') then
    raise exception 'bad provider';
  end if;
  insert into public.payments
    (user_id, product, amount_uzs, provider, grant_months, grant_seconds, terms)
  values
    (p_user, p_product, p_amount_uzs, p_provider, p_grant_months, p_grant_seconds, p_terms)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.ovozchi_tg_order_for_user(
  p_user uuid, p_product text, p_amount_uzs int, p_grant_months int,
  p_grant_seconds int, p_requires_premium boolean, p_chat bigint, p_terms int default 1
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_id bigint;
  p public.payments;
begin
  if p_requires_premium and not exists (
    select 1 from public.profiles
     where user_id = p_user and premium_until > now()) then
    return jsonb_build_object('error', 'needs_premium');
  end if;
  -- Bir chatda bir xil tarif uchun ochiq buyurtma bo'lsa, o'shani qaytaramiz.
  -- Narx o'zgargan bo'lsa yangisi ochiladi, lekin cheki yuborilgani qoladi.
  select * into p from public.payments
   where provider = 'manual' and status = 'pending' and tg_chat_id = p_chat
     and user_id = p_user and product = p_product
     and created_at > now() - interval '2 days'
     and (claimed_at is not null or (amount_uzs = p_amount_uzs and terms = p_terms))
   order by id desc limit 1;
  if found then return public.ovozchi_tg_info(p); end if;

  v_id := public.ovozchi_payment_create(p_user, p_product, p_amount_uzs, 'manual',
                                        p_grant_months, p_grant_seconds, p_terms);
  perform public.ovozchi_manual_assign(v_id);
  update public.payments set tg_chat_id = p_chat where id = v_id returning * into p;
  return public.ovozchi_tg_info(p);
end $$;

create or replace function public.ovozchi_tg_order_for_chat(
  p_chat bigint, p_product text, p_amount_uzs int, p_grant_months int,
  p_grant_seconds int, p_requires_premium boolean, p_terms int default 1
) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_user uuid;
begin
  select user_id into v_user from public.tg_links where chat_id = p_chat;
  if v_user is null then return jsonb_build_object('error', 'not_linked'); end if;
  return public.ovozchi_tg_order_for_user(v_user, p_product, p_amount_uzs,
           p_grant_months, p_grant_seconds, p_requires_premium, p_chat, p_terms);
end $$;

create or replace function public.ovozchi_tg_order_by_email(
  p_email text, p_product text, p_amount_uzs int, p_grant_months int,
  p_grant_seconds int, p_requires_premium boolean, p_chat bigint, p_terms int default 1
) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_user uuid;
begin
  select id into v_user from auth.users
   where lower(email) = lower(trim(p_email))
   limit 1;
  if v_user is null then
    return jsonb_build_object('error', 'no_user');
  end if;
  perform public.ovozchi_tg_link(p_chat, v_user);
  return public.ovozchi_tg_order_for_user(v_user, p_product, p_amount_uzs,
           p_grant_months, p_grant_seconds, p_requires_premium, p_chat, p_terms);
end $$;

-- Funksiyalarni faqat server (service role) chaqira oladi.
do $$
declare f text;
begin
  foreach f in array array[
    'ovozchi_promo(text,uuid,bigint,text)',
    'ovozchi_payment_create(uuid,text,int,text,int,int,int)',
    'ovozchi_tg_order_for_user(uuid,text,int,int,int,boolean,bigint,int)',
    'ovozchi_tg_order_for_chat(bigint,text,int,int,int,boolean,int)',
    'ovozchi_tg_order_by_email(text,text,int,int,int,boolean,bigint,int)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

-- Yangi funksiya imzolarini API darhol ko'rsin.
notify pgrst, 'reload schema';
