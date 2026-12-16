-- Ovozchi: aralash obuna (Bepul + Premium + qo'shimcha paketlar).
-- Supabase Dashboard -> SQL Editor'da bir marta ishga tushiring.
-- Limit raqamlari src/lib/billing/plans.ts da; bu yerda faqat hisob-kitob.

-- 1) Foydalanuvchi profili va tarifi (Google orqali kirganlar uchun).
create table if not exists public.profiles (
  user_id              uuid primary key references auth.users (id) on delete cascade,
  email                text,
  premium_until        timestamptz,          -- null yoki o'tgan sana = Bepul
  natural_period_start date,                 -- joriy oylik tabiiy ovoz davri boshi
  natural_used_seconds int  not null default 0,
  extra_seconds        int  not null default 0, -- paketlar (yonib ketmaydi)
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

alter table public.profiles enable row level security;
drop policy if exists "profiles: own row" on public.profiles;
create policy "profiles: own row" on public.profiles
  for select to authenticated using (user_id = auth.uid());

-- Yangi Google foydalanuvchisi uchun profil avtomatik yaratiladi.
create or replace function public.ovozchi_handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id, email)
  values (new.id, new.email)
  on conflict (user_id) do nothing;
  return new;
end $$;

drop trigger if exists ovozchi_on_auth_user_created on auth.users;
create trigger ovozchi_on_auth_user_created
  after insert on auth.users
  for each row execute function public.ovozchi_handle_new_user();

-- 2) Kunlik sarf. subject: 'u:<user_id>' | 'i:<install_id>' | 'ip:<sha256>'.
-- IP ochiq holda saqlanmaydi, faqat tuzli xesh.
create table if not exists public.usage_daily (
  subject         text not null,
  day             date not null,
  edge_seconds    int  not null default 0,
  natural_seconds int  not null default 0,
  primary key (subject, day)
);
create index if not exists usage_daily_day_idx on public.usage_daily (day);
alter table public.usage_daily enable row level security;
-- Eski yozuvlarni tozalash (ixtiyoriy, masalan oyda bir marta):
--   delete from public.usage_daily where day < current_date - 60;

-- 3) To'lovlar (Payme/Click ulanganda to'ldiriladi).
create table if not exists public.payments (
  id              bigint generated always as identity primary key,
  user_id         uuid not null references auth.users (id) on delete cascade,
  product         text not null,       -- premium_month | premium_year | pack_30 | pack_100
  amount_uzs      int  not null,
  provider        text not null,       -- payme | click | manual
  provider_txn_id text,
  status          text not null default 'pending', -- pending | paid | cancelled | failed
  raw             jsonb,
  created_at      timestamptz not null default now(),
  paid_at         timestamptz,
  unique (provider, provider_txn_id)
);
alter table public.payments enable row level security;
drop policy if exists "payments: own rows" on public.payments;
create policy "payments: own rows" on public.payments
  for select to authenticated using (user_id = auth.uid());

-- Toshkent bo'yicha bugungi sana.
create or replace function public.ovozchi_today()
returns date language sql stable as $$
  select (now() at time zone 'Asia/Tashkent')::date
$$;

-- Profilni qaytaradi (yo'q bo'lsa yaratadi) va oylik davrni yangilaydi.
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
           updated_at = now()
     where user_id = p_user
     returning * into v;
  end if;
  return v;
end $$;

-- Hozirgi holat: tarif, oylik va kunlik sarf. Limitlarni server hisoblaydi.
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
    'natural_period_start', v.natural_period_start,
    'natural_used_seconds', coalesce(v.natural_used_seconds, 0),
    'extra_seconds',        coalesce(v.extra_seconds, 0),
    'edge_today',           coalesce(v_edge, 0),
    'natural_today',        coalesce(v_natural, 0),
    'ip_today',             coalesce(v_ip, 0)
  );
end $$;

-- Sarfni yozadi. Tabiiy ovoz avval oylik limitdan, keyin paketdan yechiladi.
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

  if p_user is not null and v_nat > 0 then
    v := public.ovozchi_profile(p_user);
    v_from_month := least(v_nat, greatest(0, p_monthly_natural - v.natural_used_seconds));
    update public.profiles
       set natural_used_seconds = natural_used_seconds + v_from_month,
           extra_seconds = greatest(0, extra_seconds - (v_nat - v_from_month)),
           updated_at = now()
     where user_id = p_user;
  end if;
end $$;

-- To'lov tasdiqlanganda chaqiriladi (Payme/Click webhook yoki qo'lda).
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

-- Funksiyalarni faqat server (service role) chaqira oladi.
revoke all on function public.ovozchi_profile(uuid) from public, anon, authenticated;
revoke all on function public.ovozchi_status(uuid, text, text) from public, anon, authenticated;
revoke all on function public.ovozchi_consume(uuid, text, text, int, int, int) from public, anon, authenticated;
revoke all on function public.ovozchi_grant(uuid, int, int) from public, anon, authenticated;
grant execute on function public.ovozchi_profile(uuid) to service_role;
grant execute on function public.ovozchi_status(uuid, text, text) to service_role;
grant execute on function public.ovozchi_consume(uuid, text, text, int, int, int) to service_role;
grant execute on function public.ovozchi_grant(uuid, int, int) to service_role;

-- Qo'lda Premium berish (to'lov ulanmaguncha sinov uchun):
--   select public.ovozchi_grant((select id from auth.users where email = 'siz@gmail.com'), 1, 0);
