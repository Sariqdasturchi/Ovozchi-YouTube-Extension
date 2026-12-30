-- Ovozchi: Pro tarifi (2026-12-31).
-- oylik-chegara.sql dan KEYIN, yangi kod saytga chiqishidan OLDIN Supabase ->
-- SQL Editor'da ishga tushiring. Hozirgi saytga ta'sir qilmaydi, qayta ishga
-- tushirish xavfsiz. premium-79.sql, tabiiy-bonus.sql yoki oylik-chegara.sql
-- qayta ishga tushirilsa, bu faylni ham qayta ishga tushiring.
--
-- Pro ham Premium hisoblanadi (premium_until), ustiga pro_until qo'yiladi.
-- Daqiqalari src/lib/billing/plans.ts da.

alter table public.profiles add column if not exists pro_until timestamptz;

-- Pro darhol boshlanadi, oylik hisob noldan. Premium'ning qolgan kunlari (va
-- eski shart muddatlari) Pro muddatiga keyinga suriladi: hech narsa kuymaydi.
create or replace function public.ovozchi_grant_pro(p_user uuid, p_months int)
returns public.profiles language plpgsql security definer set search_path = public as $$
declare
  v public.profiles;
  v_add interval := make_interval(months => greatest(1, coalesce(p_months, 1)));
  v_was_premium boolean;
  v_was_pro boolean;
begin
  v := public.ovozchi_profile(p_user);
  v_was_premium := coalesce(v.premium_until > now(), false);
  v_was_pro := coalesce(v.pro_until > now(), false);
  update public.profiles
     set premium_until = (case when v_was_premium then premium_until else now() end) + v_add,
         pro_until = (case when v_was_pro then pro_until else now() end) + v_add,
         legacy_until = case when legacy_until > now() then legacy_until + v_add else legacy_until end,
         after_cap_until = case when after_cap_until > now() then after_cap_until + v_add else after_cap_until end,
         natural_period_start = case when v_was_pro then natural_period_start else public.ovozchi_today() end,
         natural_used_seconds = case when v_was_pro then natural_used_seconds else 0 end,
         month_used_seconds = case when v_was_pro then month_used_seconds else 0 end,
         updated_at = now()
   where user_id = p_user
  returning * into v;
  return v;
end $$;

-- Pro paytida sarf har doim oylik hisobga yoziladi, eski shartdagilarda ham.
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
                       and (legacy_until is null or legacy_until <= now()
                            or pro_until > now())
                  then v_edge + v_from_month else 0 end,
           updated_at = now()
     where user_id = p_user;
  end if;
end $$;

create or replace function public.ovozchi_payment_mark_paid(p public.payments)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.payments
     set status = 'paid', paid_at = now()
   where id = p.id;
  if p.product = 'pro_month' then
    perform public.ovozchi_grant_pro(p.user_id, p.grant_months);
  else
    perform public.ovozchi_grant(p.user_id, p.grant_months, p.grant_seconds);
  end if;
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
    'pro_until',            v.pro_until,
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

-- Funksiyani faqat server (service role) chaqira oladi.
revoke all on function public.ovozchi_grant_pro(uuid, int) from public, anon, authenticated;
grant execute on function public.ovozchi_grant_pro(uuid, int) to service_role;

notify pgrst, 'reload schema';
