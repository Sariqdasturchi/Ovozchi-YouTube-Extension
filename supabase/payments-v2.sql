-- Ovozchi 1.2.0: YATT/MCHJsiz to'lovlar (o'zini o'zi band qilgan shaxs).
--   * multicard: Multicard to'lov sahifasi (Click, Payme, Uzum, Humo, Uzcard, Visa)
--   * manual:    qo'lda to'lov (karta yoki Click/Xolis havolasi) + admin tasdig'i
-- payments.sql dan KEYIN Supabase -> SQL Editor'da bir marta ishga tushiring.
-- Qayta ishga tushirish xavfsiz.

-- Yangi provayderlarga ruxsat (payments.sql dagi funksiyani almashtiradi).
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

-- ------------------------------------------------------------ Multicard ---
-- Invoice yaratilgach uning uuid'ini buyurtmaga yozamiz.
create or replace function public.ovozchi_multicard_attach(p_order bigint, p_uuid text)
returns void language sql security definer set search_path = public as $$
  update public.payments
     set provider_txn_id = p_uuid
   where id = p_order and provider = 'multicard' and status = 'pending'
     and provider_txn_id is null
$$;

-- Muvaffaqiyatli to'lov. Natija: {"ok": bool, "message": text}.
-- Bir xil xabar qayta kelsa ham Premium bir marta beriladi.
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
  if p.provider_txn_id is not null and p_uuid is not null
     and p.provider_txn_id <> p_uuid then
    return jsonb_build_object('ok', false, 'message', 'Tranzaksiya mos kelmadi');
  end if;
  if p.status = 'paid' then
    return jsonb_build_object('ok', true, 'message', 'Allaqachon to''langan');
  end if;
  if p.status <> 'pending' then
    return jsonb_build_object('ok', false, 'message', 'Buyurtma bekor qilingan');
  end if;
  if p_amount_uzs is distinct from p.amount_uzs::numeric then
    return jsonb_build_object('ok', false, 'message', 'Summa noto''g''ri');
  end if;

  update public.payments
     set provider_txn_id = coalesce(p_uuid, provider_txn_id),
         raw = p_raw, state = 2, perform_time = public.ovozchi_now_ms()
   where id = p.id
  returning * into p;
  perform public.ovozchi_payment_mark_paid(p);
  return jsonb_build_object('ok', true, 'message', 'Premium faollashtirildi');
end $$;

-- Xato / bekor qilingan to'lov (faqat hali to'lanmagan buyurtma uchun).
create or replace function public.ovozchi_multicard_failed(
  p_order bigint, p_uuid text, p_raw jsonb
) returns void language sql security definer set search_path = public as $$
  update public.payments
     set status = 'failed', raw = p_raw, state = -1,
         cancel_time = public.ovozchi_now_ms()
   where id = p_order and provider = 'multicard' and status = 'pending'
     and (provider_txn_id is null or provider_txn_id = p_uuid)
$$;

-- --------------------------------------------------------------- Manual ---
-- Kartaga o'tkazmada har bir buyurtmaga noyob summa beriladi (masalan 59 017),
-- shunda kartaga tushgan summaning o'zi qaysi buyurtma ekanini ko'rsatadi.
alter table public.payments add column if not exists pay_amount_uzs int;
alter table public.payments add column if not exists claimed_at timestamptz;
create index if not exists payments_manual_pending_idx
  on public.payments (pay_amount_uzs) where provider = 'manual' and status = 'pending';

create or replace function public.ovozchi_manual_assign(p_order bigint)
returns int language plpgsql security definer set search_path = public as $$
declare
  p public.payments;
  v_amount int;
  v_try int := 0;
begin
  select * into p from public.payments
   where id = p_order and provider = 'manual' for update;
  if not found then raise exception 'order not found'; end if;
  if p.pay_amount_uzs is not null then return p.pay_amount_uzs; end if;
  -- Bir vaqtda ikki xil buyurtma bir xil summani olmasligi uchun.
  perform pg_advisory_xact_lock(hashtext('ovozchi_manual_assign'));
  loop
    v_try := v_try + 1;
    v_amount := p.amount_uzs + (case when v_try <= 60
                                     then 1 + floor(random() * 99)::int
                                     else 100 + floor(random() * 900)::int end);
    exit when not exists (
      select 1 from public.payments
       where provider = 'manual' and status = 'pending'
         and pay_amount_uzs = v_amount
         and created_at > now() - interval '7 days');
    if v_try > 200 then raise exception 'no free amount'; end if;
  end loop;
  update public.payments set pay_amount_uzs = v_amount where id = p.id;
  return v_amount;
end $$;

-- Xaridor "To'ladim" tugmasini bosdi. Faqat buyurtma egasi uchun.
create or replace function public.ovozchi_manual_claim(p_user uuid, p_order bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.payments; v_email text;
begin
  select * into p from public.payments
   where id = p_order and user_id = p_user and provider = 'manual' for update;
  if not found then return null; end if;
  if p.status = 'pending' and p.claimed_at is null then
    update public.payments set claimed_at = now() where id = p.id returning * into p;
  end if;
  select email into v_email from auth.users where id = p.user_id;
  return jsonb_build_object('id', p.id, 'product', p.product, 'status', p.status,
                            'amountUzs', p.amount_uzs, 'payAmountUzs', p.pay_amount_uzs,
                            'email', v_email);
end $$;

-- ------------------------------------------------------------- Telegram ---
-- Xaridor kengaytmadan botga o'tadi (t.me/<bot>?start=o<id>_<imzo>), bot
-- buyurtmani uning chatiga bog'laydi, chekni o'sha chatdan qabul qiladi.
alter table public.payments add column if not exists tg_chat_id bigint;
create index if not exists payments_tg_chat_idx
  on public.payments (tg_chat_id, id desc) where provider = 'manual';

create or replace function public.ovozchi_tg_info(p public.payments)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', p.id, 'product', p.product, 'status', p.status,
                            'amountUzs', p.amount_uzs, 'payAmountUzs', p.pay_amount_uzs,
                            'claimedAt', p.claimed_at, 'chatId', p.tg_chat_id,
                            'email', (select email from auth.users where id = p.user_id))
$$;

-- /start o<id>: buyurtmani chatga bog'laydi (boshqa chatga bog'langan bo'lsa null).
create or replace function public.ovozchi_tg_bind(p_order bigint, p_chat bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.payments;
begin
  select * into p from public.payments
   where id = p_order and provider = 'manual' for update;
  if not found then return null; end if;
  if p.tg_chat_id is not null and p.tg_chat_id <> p_chat then return null; end if;
  if p.tg_chat_id is null then
    update public.payments set tg_chat_id = p_chat where id = p.id returning * into p;
  end if;
  return public.ovozchi_tg_info(p);
end $$;

-- Chek kelganda: shu chatning eng oxirgi kutilayotgan buyurtmasini belgilaydi.
create or replace function public.ovozchi_tg_claim(p_chat bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.payments;
begin
  select * into p from public.payments
   where provider = 'manual' and tg_chat_id = p_chat and status = 'pending'
   order by id desc limit 1 for update;
  if not found then return null; end if;
  update public.payments set claimed_at = now() where id = p.id returning * into p;
  return public.ovozchi_tg_info(p);
end $$;

-- Telegram chat <-> Ovozchi hisobi. Kengaytmadagi "Premium" imzolangan havola
-- (t.me/<bot>?start=u<uuid>_<imzo>) bilan botni ochadi va chat shu hisobga bog'lanadi.
create table if not exists public.tg_links (
  chat_id    bigint primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  updated_at timestamptz not null default now()
);
alter table public.tg_links enable row level security;

create or replace function public.ovozchi_tg_link(p_chat bigint, p_user uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  insert into public.tg_links (chat_id, user_id) values (p_chat, p_user)
  on conflict (chat_id) do update set user_id = excluded.user_id, updated_at = now();
  return jsonb_build_object('email', (select email from auth.users where id = p_user));
end $$;

-- Ichki: hisob uchun buyurtma (noyob summa bilan) yoki ochiq buyurtmani qaytaradi.
create or replace function public.ovozchi_tg_order_for_user(
  p_user uuid, p_product text, p_amount_uzs int, p_grant_months int,
  p_grant_seconds int, p_requires_premium boolean, p_chat bigint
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
  select * into p from public.payments
   where provider = 'manual' and status = 'pending' and tg_chat_id = p_chat
     and user_id = p_user and product = p_product
     and created_at > now() - interval '2 days'
   order by id desc limit 1;
  if found then return public.ovozchi_tg_info(p); end if;

  v_id := public.ovozchi_payment_create(p_user, p_product, p_amount_uzs, 'manual',
                                        p_grant_months, p_grant_seconds);
  perform public.ovozchi_manual_assign(v_id);
  update public.payments set tg_chat_id = p_chat where id = v_id returning * into p;
  return public.ovozchi_tg_info(p);
end $$;

-- Bot ichida tarif tanlandi: chat bog'langan hisob uchun buyurtma.
create or replace function public.ovozchi_tg_order_for_chat(
  p_chat bigint, p_product text, p_amount_uzs int, p_grant_months int,
  p_grant_seconds int, p_requires_premium boolean
) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_user uuid;
begin
  select user_id into v_user from public.tg_links where chat_id = p_chat;
  if v_user is null then return jsonb_build_object('error', 'not_linked'); end if;
  return public.ovozchi_tg_order_for_user(v_user, p_product, p_amount_uzs,
           p_grant_months, p_grant_seconds, p_requires_premium, p_chat);
end $$;

-- Saytdan botga kelgan (bog'lanmagan) xaridor Gmail manzilini yozadi.
create or replace function public.ovozchi_tg_order_by_email(
  p_email text, p_product text, p_amount_uzs int, p_grant_months int,
  p_grant_seconds int, p_requires_premium boolean, p_chat bigint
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
           p_grant_months, p_grant_seconds, p_requires_premium, p_chat);
end $$;

-- Admin tasdiqlashini kutayotgan qo'lda to'lovlar (eng yangisi birinchi).
create or replace function public.ovozchi_manual_list(p_status text default 'pending')
returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  from (
    select p.id, p.product, p.amount_uzs as "amountUzs",
           p.pay_amount_uzs as "payAmountUzs", p.claimed_at as "claimedAt", p.status,
           p.created_at as "createdAt", p.paid_at as "paidAt",
           p.provider_txn_id as "note", u.email
      from public.payments p
      left join auth.users u on u.id = p.user_id
     where p.provider = 'manual'
       and (p_status is null or p.status = p_status)
     order by p.claimed_at is null, p.id desc
     limit 100
  ) t
$$;

-- Admin to'lovni tasdiqlaydi yoki bekor qiladi. p_note: chek/izoh.
create or replace function public.ovozchi_manual_set(
  p_order bigint, p_action text, p_note text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.payments;
begin
  select * into p from public.payments
   where id = p_order and provider = 'manual' for update;
  if not found then
    return jsonb_build_object('ok', false, 'message', 'Buyurtma topilmadi');
  end if;
  if p.status <> 'pending' then
    return jsonb_build_object('ok', p.status = 'paid' and p_action = 'confirm',
                              'message', 'Buyurtma holati: ' || p.status);
  end if;
  if p_action = 'confirm' then
    update public.payments
       set provider_txn_id = coalesce(nullif(p_note, ''), 'manual-' || p.id),
           state = 2, perform_time = public.ovozchi_now_ms()
     where id = p.id
    returning * into p;
    perform public.ovozchi_payment_mark_paid(p);
    return jsonb_build_object('ok', true, 'message', 'Premium berildi',
                              'chatId', p.tg_chat_id, 'product', p.product);
  elsif p_action = 'cancel' then
    update public.payments
       set status = 'cancelled', state = -1, cancel_time = public.ovozchi_now_ms()
     where id = p.id;
    return jsonb_build_object('ok', true, 'message', 'Bekor qilindi',
                              'chatId', p.tg_chat_id, 'product', p.product);
  end if;
  return jsonb_build_object('ok', false, 'message', 'Noma''lum amal');
end $$;

-- Funksiyalarni faqat server (service role) chaqira oladi.
do $$
declare f text;
begin
  foreach f in array array[
    'ovozchi_payment_create(uuid,text,int,text,int,int)',
    'ovozchi_multicard_attach(bigint,text)',
    'ovozchi_multicard_paid(bigint,text,numeric,jsonb)',
    'ovozchi_multicard_failed(bigint,text,jsonb)',
    'ovozchi_manual_assign(bigint)',
    'ovozchi_manual_claim(uuid,bigint)',
    'ovozchi_tg_info(public.payments)',
    'ovozchi_tg_bind(bigint,bigint)',
    'ovozchi_tg_claim(bigint)',
    'ovozchi_tg_link(bigint,uuid)',
    'ovozchi_tg_order_for_user(uuid,text,int,int,int,boolean,bigint)',
    'ovozchi_tg_order_for_chat(bigint,text,int,int,int,boolean)',
    'ovozchi_tg_order_by_email(text,text,int,int,int,boolean,bigint)',
    'ovozchi_manual_list(text)',
    'ovozchi_manual_set(bigint,text,text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
