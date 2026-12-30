-- Ovozchi: oylik chegaralar (2026-12-30).
-- tabiiy-bonus.sql va xavfsizlik.sql dan KEYIN, yangi kod saytga chiqishidan
-- OLDIN Supabase -> SQL Editor'da ishga tushiring. Qayta ishga tushirish
-- xavfsiz. tabiiy-bonus.sql qayta ishga tushirilsa, bu faylni ham qayta ishga
-- tushiring.
--
-- Bepul: kuniga 15 daqiqadan tashqari kalendar oyiga jami 150 daqiqa.
-- Premium: oyiga 500 daqiqadan keyin to'xtaydi (payments.terms = 3). Avvalgi
-- shartda (terms = 2) olganlar to'langan muddat tugaguncha kuniga 30 daqiqadan
-- davom etadi: profiles.after_cap_until. Raqamlar src/lib/billing/plans.ts da.

-- Ustun faqat birinchi marta qo'shilganda to'ldiriladi.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'profiles'
       and column_name = 'after_cap_until') then
    alter table public.profiles add column after_cap_until timestamptz;
    update public.profiles set after_cap_until = premium_until where premium_until > now();
  end if;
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
  if p.terms = 2 and p.grant_months > 0 then
    update public.profiles set after_cap_until = premium_until where user_id = p.user_id;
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
  v_free int := 0;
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

  -- Bepul oylik hisob: kalendar oy, Premium faol bo'lgan kunlar kirmaydi.
  select coalesce(sum(edge_seconds + natural_seconds), 0) into v_free
    from public.usage_daily
   where subject = p_subject
     and day >= date_trunc('month', v_today)::date
     and (v.premium_until is null
          or day > (v.premium_until at time zone 'Asia/Tashkent')::date);

  return jsonb_build_object(
    'premium_until',        v.premium_until,
    'legacy_until',         v.legacy_until,
    'after_cap_until',      v.after_cap_until,
    'natural_period_start', v.natural_period_start,
    'natural_used_seconds', coalesce(v.natural_used_seconds, 0),
    'month_used_seconds',   coalesce(v.month_used_seconds, 0),
    -- Butun oylik davr bonusda: davr aksiya muddati ichida boshlangan bo'lsa.
    'bonus_active',         coalesce(v.natural_period_start
                              < (v.bonus_until at time zone 'Asia/Tashkent')::date, false),
    'extra_seconds',        coalesce(v.extra_seconds, 0),
    'edge_today',           coalesce(v_edge, 0),
    'natural_today',        coalesce(v_natural, 0),
    'ip_today',             coalesce(v_ip, 0),
    'free_month_seconds',   v_free
  );
end $$;

notify pgrst, 'reload schema';
