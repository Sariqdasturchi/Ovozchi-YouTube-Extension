-- Hisob o'chganda to'langan buyurtmalar ismsiz qoladi.
-- premium-79.sql dan KEYIN, yangi kod saytga chiqishidan OLDIN Supabase ->
-- SQL Editor'da ishga tushiring. Qayta ishga tushirish xavfsiz, mavjud
-- qatorlar o'zgarmaydi. payments-v2.sql qayta ishga tushirilsa, bu faylni ham
-- qayta ishga tushiring.
--
-- Qoladi: buyurtma raqami, tarif, summa, holati, to'lov turi va sanalari.
-- Tozalanadi: hisob ID si, Telegram chat raqami, chek/izoh, provayder javobi.
-- To'lanmagan buyurtmalar hisob bilan birga o'chadi. Cheki yuborilgan, lekin
-- hali tasdiqlanmagan buyurtma bo'lsa, hisob o'chmaydi.

begin;

-- 1) Hisob o'chsa buyurtma qatori o'chmaydi, faqat hisobdan uziladi.
alter table public.payments alter column user_id drop not null;

do $$
declare c record;
begin
  for c in
    select con.conname
      from pg_constraint con
      join pg_attribute a on a.attrelid = con.conrelid and a.attnum = any (con.conkey)
     where con.conrelid = 'public.payments'::regclass
       and con.confrelid = 'auth.users'::regclass
       and con.contype = 'f' and a.attname = 'user_id' and con.confdeltype <> 'n'
  loop
    execute format('alter table public.payments drop constraint %I', c.conname);
  end loop;
  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.payments'::regclass
       and confrelid = 'auth.users'::regclass and contype = 'f'
  ) then
    alter table public.payments
      add constraint payments_user_id_fkey
      foreign key (user_id) references auth.users (id) on delete set null;
  end if;
end $$;

-- 2) O'chirish bilan bitta tranzaksiyada: biri xato bersa, hech narsa o'chmaydi.
create or replace function public.ovozchi_before_user_delete()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Qatorlar qulflanadi: shu payt chek yuborilsa ham to'lov yo'qolmaydi.
  perform 1 from public.payments where user_id = old.id for update;
  if exists (
    select 1 from public.payments
     where user_id = old.id and provider = 'manual'
       and status = 'pending' and claimed_at is not null
  ) then
    raise exception 'ovozchi: payment is being checked';
  end if;
  delete from public.payments
   where user_id = old.id and status <> 'paid' and paid_at is null;
  update public.payments
     set user_id = null, tg_chat_id = null, provider_txn_id = null, raw = null
   where user_id = old.id;
  delete from public.usage_daily where subject = 'u:' || old.id;
  return old;
end $$;

drop trigger if exists ovozchi_on_auth_user_deleted on auth.users;
create trigger ovozchi_on_auth_user_deleted
  before delete on auth.users
  for each row execute function public.ovozchi_before_user_delete();

-- 3) Eski bot havolasi ismsiz buyurtmaga chatni qayta bog'lamasin.
create or replace function public.ovozchi_tg_bind(p_order bigint, p_chat bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.payments;
begin
  select * into p from public.payments
   where id = p_order and provider = 'manual' and user_id is not null for update;
  if not found then return null; end if;
  if p.tg_chat_id is not null and p.tg_chat_id <> p_chat then return null; end if;
  if p.tg_chat_id is null then
    update public.payments set tg_chat_id = p_chat where id = p.id returning * into p;
  end if;
  return public.ovozchi_tg_info(p);
end $$;

-- 4) Server hisobni o'chirishdan oldin so'raydi:
-- 'ok' | 'payment_pending' (cheki tekshirilmoqda) | 'not_ready' (fayl to'liq
-- ishga tushmagan).
drop function if exists public.ovozchi_account_delete_ready();
create or replace function public.ovozchi_account_delete_check(p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select case
    when not exists (
      select 1 from pg_trigger
       where tgrelid = 'auth.users'::regclass
         and tgname = 'ovozchi_on_auth_user_deleted' and tgenabled <> 'D'
    ) or not exists (
      select 1 from pg_constraint
       where conrelid = 'public.payments'::regclass
         and confrelid = 'auth.users'::regclass and contype = 'f' and confdeltype = 'n'
    ) then 'not_ready'
    when exists (
      select 1 from public.payments
       where user_id = p_user and provider = 'manual'
         and status = 'pending' and claimed_at is not null
    ) then 'payment_pending'
    else 'ok'
  end
$$;

-- Funksiyalarni faqat server (service role) chaqira oladi.
do $$
declare f text;
begin
  foreach f in array array[
    'ovozchi_before_user_delete()',
    'ovozchi_tg_bind(bigint,bigint)',
    'ovozchi_account_delete_check(uuid)'
  ] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
    execute 'grant execute on function public.' || f || ' to service_role';
  end loop;
end $$;

commit;
