-- Ovozchi: birinchi 20 Premium xaridorga tabiiy ovoz bonusi (2026-12-27).
-- premium-79.sql dan KEYIN Supabase -> SQL Editor'da ishga tushiring. Qayta
-- ishga tushirish xavfsiz. premium-79.sql qayta ishga tushirilsa, bu faylni
-- ham qayta ishga tushiring.
--
-- Bu yerda kimga va necha oyga berilishi turadi (20 xaridor, 3 oy); oyiga necha
-- daqiqa ekani src/lib/billing/plans.ts da (NATURAL_BONUS). Ikkalasi bir xil bo'lsin.
-- Fayl ishga tushmaguncha sayt bonusni ko'rsatmaydi.

alter table public.payments add column if not exists bonus_offered boolean not null default false;

-- Bonus sharti: ro'yxatdagi soni va muddati.
create or replace function public.ovozchi_bonus_buyers() returns int
language sql immutable as $$ select 20 $$;
create or replace function public.ovozchi_bonus_term() returns interval
language sql immutable as $$ select interval '3 months' $$;

-- Premium'ni avval sotib olganlar ham birinchi 20 talikka kiradi. Ustun faqat
-- birinchi marta qo'shilganda to'ldiriladi.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'profiles'
       and column_name = 'bonus_until') then
    alter table public.profiles add column bonus_until timestamptz;
    update public.profiles pr
       set bonus_until = f.first_paid + public.ovozchi_bonus_term()
      from (select user_id, min(paid_at) as first_paid
              from public.payments
             where status = 'paid' and grant_months > 0
             group by user_id
             order by min(paid_at)
             limit public.ovozchi_bonus_buyers()) f
     where pr.user_id = f.user_id;
  end if;
end $$;

-- Shu xaridorga bonus hali ochiqmi. Joyni bonus olganlar va cheki
-- tekshirilayotgan (bonus va'da qilingan) buyurtmalar egallaydi.
create or replace function public.ovozchi_bonus_open(
  p_user uuid default null, p_chat bigint default null
) returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  v_user uuid := p_user;
  v_taken int;
begin
  if v_user is null and p_chat is not null then
    select user_id into v_user from public.tg_links where chat_id = p_chat;
  end if;
  if exists (select 1 from public.profiles
              where user_id = v_user and bonus_until is not null) then
    return false;
  end if;
  select count(*) into v_taken from (
    select user_id from public.profiles where bonus_until is not null
    union
    select user_id from public.payments
     where bonus_offered and status = 'pending'
       and claimed_at > now() - interval '7 days'
  ) t;
  return v_taken < public.ovozchi_bonus_buyers();
end $$;

-- Buyurtma ochilganda bonus ko'rsatilgan bo'lsa, shu yozib qo'yiladi.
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
    (user_id, product, amount_uzs, provider, grant_months, grant_seconds, terms, bonus_offered)
  values
    (p_user, p_product, p_amount_uzs, p_provider, p_grant_months, p_grant_seconds, p_terms,
     p_grant_months > 0 and public.ovozchi_bonus_open(p_user))
  returning id into v_id;
  return v_id;
end $$;

-- To'lov tasdiqlanganda bonus beriladi: buyurtmada va'da qilingan va chek 7 kun
-- ichida kelgan bo'lsa, yoki hali joy bo'lsa. Har kimga bir marta.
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
  if p.grant_months > 0 then
    -- Bir vaqtda ikki to'lov tasdiqlansa ham oxirgi joy bir kishiga tegadi.
    perform pg_advisory_xact_lock(hashtext('ovozchi_bonus'));
    if (p.bonus_offered and coalesce(p.claimed_at, now()) < p.created_at + interval '7 days')
       or (select count(*) from public.profiles where bonus_until is not null)
          < public.ovozchi_bonus_buyers() then
      update public.profiles
         set bonus_until = now() + public.ovozchi_bonus_term()
       where user_id = p.user_id and bonus_until is null;
    end if;
  end if;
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
    -- Butun oylik davr bonusda: davr aksiya muddati ichida boshlangan bo'lsa.
    'bonus_active',         coalesce(v.natural_period_start
                              < (v.bonus_until at time zone 'Asia/Tashkent')::date, false),
    'extra_seconds',        coalesce(v.extra_seconds, 0),
    'edge_today',           coalesce(v_edge, 0),
    'natural_today',        coalesce(v_natural, 0),
    'ip_today',             coalesce(v_ip, 0)
  );
end $$;

-- Funksiyalarni faqat server (service role) chaqira oladi.
revoke all on function public.ovozchi_bonus_open(uuid, bigint) from public, anon, authenticated;
grant execute on function public.ovozchi_bonus_open(uuid, bigint) to service_role;

notify pgrst, 'reload schema';
