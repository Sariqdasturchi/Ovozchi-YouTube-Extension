-- Ovozchi 1.2.0: Payme (Merchant API) va Click (SHOP-API) to'lovlari.
-- billing.sql dan KEYIN Supabase Dashboard -> SQL Editor'da bir marta ishga
-- tushiring. Qayta ishga tushirish xavfsiz.
--
-- Bitta payments qatori = bitta buyurtma = bitta provayder tranzaksiyasi.
-- Holat o'zgarishlari shu yerdagi funksiyalarda, qator qulflangan holda
-- bajariladi: bir xil xabar ikki marta kelsa ham Premium ikki marta berilmaydi.

alter table public.payments add column if not exists grant_months  int    not null default 0;
alter table public.payments add column if not exists grant_seconds int    not null default 0;
alter table public.payments add column if not exists state         int;    -- Payme: 1, 2, -1, -2
alter table public.payments add column if not exists provider_time bigint; -- Payme "time" (ms)
alter table public.payments add column if not exists create_time   bigint; -- ms
alter table public.payments add column if not exists perform_time  bigint; -- ms
alter table public.payments add column if not exists cancel_time   bigint; -- ms
alter table public.payments add column if not exists reason        int;

create index if not exists payments_user_idx on public.payments (user_id, created_at desc);
create index if not exists payments_payme_time_idx
  on public.payments (create_time) where provider = 'payme';

create or replace function public.ovozchi_now_ms() returns bigint
language sql volatile as $$
  select (extract(epoch from clock_timestamp()) * 1000)::bigint
$$;

-- Buyurtma yaratish (server /api/billing/checkout dan chaqiradi).
create or replace function public.ovozchi_payment_create(
  p_user uuid, p_product text, p_amount_uzs int, p_provider text,
  p_grant_months int, p_grant_seconds int
) returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if p_provider not in ('payme', 'click', 'multicard', 'manual') then
    raise exception 'bad provider';
  end if;
  insert into public.payments
    (user_id, product, amount_uzs, provider, grant_months, grant_seconds)
  values
    (p_user, p_product, p_amount_uzs, p_provider, p_grant_months, p_grant_seconds)
  returning id into v_id;
  return v_id;
end $$;

-- To'langan buyurtmani yopish va foydalanuvchiga berish (ichki).
create or replace function public.ovozchi_payment_mark_paid(p public.payments)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.payments
     set status = 'paid', paid_at = now()
   where id = p.id;
  perform public.ovozchi_grant(p.user_id, p.grant_months, p.grant_seconds);
end $$;

-- ---------------------------------------------------------------- Payme ---
-- Xato kodlari: -31001 summa noto'g'ri, -31003 tranzaksiya topilmadi,
-- -31007 bekor qilib bo'lmaydi, -31008 bajarib bo'lmaydi,
-- -31050 buyurtma topilmadi, -31051 buyurtma boshqa tranzaksiyani kutmoqda.
-- Natija: {"result": {...}} yoki {"error": {"code": n, "data": "..."}}.

create or replace function public.ovozchi_payme_err(p_code int, p_data text default null)
returns jsonb language sql immutable as $$
  select jsonb_build_object('error', jsonb_build_object('code', p_code, 'data', p_data))
$$;

-- Buyurtmani tekshiradi; xato bo'lsa jsonb, aks holda null.
create or replace function public.ovozchi_payme_order_error(p public.payments, p_amount bigint)
returns jsonb language plpgsql stable as $$
begin
  if p.id is null or p.provider <> 'payme' then
    return public.ovozchi_payme_err(-31050, 'order_id');
  end if;
  if p.status <> 'pending' then
    return public.ovozchi_payme_err(-31050, 'order_id');
  end if;
  if p_amount is distinct from p.amount_uzs::bigint * 100 then
    return public.ovozchi_payme_err(-31001, 'amount');
  end if;
  if p.provider_txn_id is not null then
    return public.ovozchi_payme_err(-31051, 'order_id');
  end if;
  return null;
end $$;

create or replace function public.ovozchi_payme_check_perform(p_order bigint, p_amount bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.payments; e jsonb;
begin
  select * into p from public.payments where id = p_order;
  e := public.ovozchi_payme_order_error(p, p_amount);
  if e is not null then return e; end if;
  return jsonb_build_object('result', jsonb_build_object('allow', true),
                            'product', p.product);
end $$;

create or replace function public.ovozchi_payme_txn_json(p public.payments)
returns jsonb language sql immutable as $$
  select jsonb_build_object(
    'create_time', coalesce(p.create_time, 0),
    'perform_time', coalesce(p.perform_time, 0),
    'cancel_time', coalesce(p.cancel_time, 0),
    'transaction', p.id::text,
    'state', p.state,
    'reason', p.reason)
$$;

-- 12 soatdan eski, bajarilmagan tranzaksiyani bekor qiladi (reason 4).
create or replace function public.ovozchi_payme_expire_if_old(p public.payments)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if p.state = 1 and public.ovozchi_now_ms() - p.create_time > 43200000 then
    update public.payments
       set state = -1, reason = 4, cancel_time = public.ovozchi_now_ms(),
           status = 'cancelled'
     where id = p.id;
    return true;
  end if;
  return false;
end $$;

create or replace function public.ovozchi_payme_create(
  p_txn text, p_time bigint, p_order bigint, p_amount bigint
) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.payments; e jsonb;
begin
  select * into p from public.payments
   where provider = 'payme' and provider_txn_id = p_txn for update;
  if found then
    if p.state <> 1 then return public.ovozchi_payme_err(-31008); end if;
    if public.ovozchi_payme_expire_if_old(p) then
      return public.ovozchi_payme_err(-31008);
    end if;
    return jsonb_build_object('result', jsonb_build_object(
      'create_time', p.create_time, 'transaction', p.id::text, 'state', p.state));
  end if;

  select * into p from public.payments where id = p_order for update;
  e := public.ovozchi_payme_order_error(p, p_amount);
  if e is not null then return e; end if;

  update public.payments
     set provider_txn_id = p_txn, provider_time = p_time,
         create_time = public.ovozchi_now_ms(), state = 1
   where id = p.id
  returning * into p;
  return jsonb_build_object('result', jsonb_build_object(
    'create_time', p.create_time, 'transaction', p.id::text, 'state', p.state));
end $$;

create or replace function public.ovozchi_payme_perform(p_txn text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.payments;
begin
  select * into p from public.payments
   where provider = 'payme' and provider_txn_id = p_txn for update;
  if not found then return public.ovozchi_payme_err(-31003); end if;

  if p.state = 1 then
    if public.ovozchi_payme_expire_if_old(p) then
      return public.ovozchi_payme_err(-31008);
    end if;
    update public.payments
       set state = 2, perform_time = public.ovozchi_now_ms()
     where id = p.id
    returning * into p;
    perform public.ovozchi_payment_mark_paid(p);
  elsif p.state <> 2 then
    return public.ovozchi_payme_err(-31008);
  end if;

  return jsonb_build_object('result', jsonb_build_object(
    'transaction', p.id::text, 'perform_time', p.perform_time, 'state', p.state));
end $$;

create or replace function public.ovozchi_payme_cancel(p_txn text, p_reason int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.payments;
begin
  select * into p from public.payments
   where provider = 'payme' and provider_txn_id = p_txn for update;
  if not found then return public.ovozchi_payme_err(-31003); end if;

  if p.state = 1 then
    update public.payments
       set state = -1, reason = p_reason, cancel_time = public.ovozchi_now_ms(),
           status = 'cancelled'
     where id = p.id
    returning * into p;
  elsif p.state = 2 then
    -- Premium/daqiqalar allaqachon berilgan: avtomatik qaytarib bo'lmaydi.
    return public.ovozchi_payme_err(-31007);
  end if;

  return jsonb_build_object('result', jsonb_build_object(
    'transaction', p.id::text, 'cancel_time', p.cancel_time, 'state', p.state));
end $$;

create or replace function public.ovozchi_payme_check(p_txn text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.payments;
begin
  select * into p from public.payments
   where provider = 'payme' and provider_txn_id = p_txn;
  if not found then return public.ovozchi_payme_err(-31003); end if;
  return jsonb_build_object('result', public.ovozchi_payme_txn_json(p));
end $$;

create or replace function public.ovozchi_payme_statement(p_from bigint, p_to bigint)
returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object('result', jsonb_build_object('transactions',
    coalesce(jsonb_agg(
      jsonb_build_object(
        'id', p.provider_txn_id,
        'time', p.provider_time,
        'amount', p.amount_uzs::bigint * 100,
        'account', jsonb_build_object('order_id', p.id::text)
      ) || public.ovozchi_payme_txn_json(p)
      order by p.create_time), '[]'::jsonb)))
  from public.payments p
  where p.provider = 'payme' and p.provider_txn_id is not null
    and p.create_time between p_from and p_to
$$;

-- ---------------------------------------------------------------- Click ---
-- Xato kodlari: 0 muvaffaqiyat, -2 summa noto'g'ri, -4 allaqachon to'langan,
-- -5 buyurtma topilmadi, -6 tranzaksiya topilmadi, -9 bekor qilingan.
-- Natija: {"error": n, "error_note": "...", "id": payments.id}.

create or replace function public.ovozchi_click_res(p_error int, p_note text, p_id bigint default null)
returns jsonb language sql immutable as $$
  select jsonb_build_object('error', p_error, 'error_note', p_note, 'id', p_id)
$$;

create or replace function public.ovozchi_click_prepare(
  p_click_trans text, p_order bigint, p_amount numeric
) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.payments;
begin
  select * into p from public.payments
   where id = p_order and provider = 'click' for update;
  if not found then return public.ovozchi_click_res(-5, 'Order not found'); end if;
  if p.status = 'paid' then return public.ovozchi_click_res(-4, 'Already paid'); end if;
  if p.status <> 'pending' then
    return public.ovozchi_click_res(-9, 'Transaction cancelled');
  end if;
  if p_amount is distinct from p.amount_uzs::numeric then
    return public.ovozchi_click_res(-2, 'Incorrect parameter amount');
  end if;

  update public.payments
     set provider_txn_id = p_click_trans, state = 1,
         create_time = coalesce(create_time, public.ovozchi_now_ms())
   where id = p.id;
  return public.ovozchi_click_res(0, 'Success', p.id);
end $$;

create or replace function public.ovozchi_click_complete(
  p_click_trans text, p_order bigint, p_prepare_id bigint, p_amount numeric, p_click_error int
) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.payments;
begin
  select * into p from public.payments
   where id = p_order and provider = 'click' for update;
  if not found then return public.ovozchi_click_res(-5, 'Order not found'); end if;
  if p_prepare_id is distinct from p.id or p.provider_txn_id is distinct from p_click_trans then
    return public.ovozchi_click_res(-6, 'Transaction does not exist');
  end if;
  if p.status = 'paid' then return public.ovozchi_click_res(-4, 'Already paid', p.id); end if;
  if p.status <> 'pending' then
    return public.ovozchi_click_res(-9, 'Transaction cancelled');
  end if;
  if p_amount is distinct from p.amount_uzs::numeric then
    return public.ovozchi_click_res(-2, 'Incorrect parameter amount');
  end if;

  if coalesce(p_click_error, 0) < 0 then
    update public.payments
       set status = 'cancelled', state = -1, cancel_time = public.ovozchi_now_ms()
     where id = p.id;
    return public.ovozchi_click_res(-9, 'Transaction cancelled');
  end if;

  update public.payments
     set state = 2, perform_time = public.ovozchi_now_ms()
   where id = p.id
  returning * into p;
  perform public.ovozchi_payment_mark_paid(p);
  return public.ovozchi_click_res(0, 'Success', p.id);
end $$;

-- Buyurtma holati (to'lovdan keyingi sahifa uchun, faqat egasiga).
create or replace function public.ovozchi_payment_status(p_user uuid, p_order bigint)
returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object('id', id, 'product', product, 'status', status,
                            'provider', provider, 'amountUzs', amount_uzs)
  from public.payments where id = p_order and user_id = p_user
$$;

-- Funksiyalarni faqat server (service role) chaqira oladi.
do $$
declare f text;
begin
  foreach f in array array[
    'ovozchi_payment_create(uuid,text,int,text,int,int)',
    'ovozchi_payment_mark_paid(public.payments)',
    'ovozchi_payme_expire_if_old(public.payments)',
    'ovozchi_payme_check_perform(bigint,bigint)',
    'ovozchi_payme_create(text,bigint,bigint,bigint)',
    'ovozchi_payme_perform(text)',
    'ovozchi_payme_cancel(text,int)',
    'ovozchi_payme_check(text)',
    'ovozchi_payme_statement(bigint,bigint)',
    'ovozchi_click_prepare(text,bigint,numeric)',
    'ovozchi_click_complete(text,bigint,bigint,numeric,int)',
    'ovozchi_payment_status(uuid,bigint)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
