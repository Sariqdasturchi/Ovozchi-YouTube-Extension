-- Ovozchi: kim kengaytmadan, kim Android ilovadan foydalanishi (2026-12-28).
-- billing.sql dan keyin Supabase -> SQL Editor'da ishga tushiring.
-- Qayta ishga tushirish xavfsiz. Mavjud jadvallarni o'zgartirmaydi.
-- Ishga tushmaguncha saytda faqat umumiy son turadi.

-- Bir odam har dasturda bitta qator. subject: usage_daily dagidek,
-- u:<hisob> yoki i:<o'rnatish ID>.
create table if not exists public.user_sources (
  subject   text not null,
  source    text not null check (source in ('kengaytma', 'ilova')),
  user_id   uuid references auth.users (id) on delete cascade, -- hisob o'chsa, qator ham o'chadi
  first_day date not null,
  primary key (subject, source)
);
create index if not exists user_sources_source_idx on public.user_sources (source);
create index if not exists user_sources_user_idx on public.user_sources (user_id);
alter table public.user_sources enable row level security;

-- Ilova saytga 2026-12-26 da chiqqan: undan oldin tinglaganlar kengaytmadan.
-- Keyingi kunlarni ajratib bo'lmaydi, ular qayta tinglaganda yoziladi.
insert into public.user_sources (subject, source, user_id, first_day)
select d.subject, 'kengaytma', u.id, min(d.day)
  from public.usage_daily d
  left join auth.users u on d.subject = 'u:' || u.id
 where d.day < date '2026-12-26'
   and (d.subject like 'i:%' or u.id is not null)
 group by d.subject, u.id
on conflict do nothing;

create or replace function public.ovozchi_source_seen(
  p_subject text, p_source text, p_user uuid, p_install text
) returns boolean language plpgsql security definer set search_path = public as $$
begin
  insert into public.user_sources (subject, source, user_id, first_day)
  values (p_subject, p_source, p_user, public.ovozchi_today())
  on conflict do nothing;
  -- Avval kirmasdan tinglagan odam hisobiga kirdi: ikki marta sanalmasin.
  if p_user is not null and p_install is not null then
    delete from public.user_sources
     where subject = 'i:' || p_install and source = p_source;
  end if;
  return true;
end $$;

revoke all on function public.ovozchi_source_seen(text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.ovozchi_source_seen(text, text, uuid, text) to service_role;

notify pgrst, 'reload schema';

-- Natija: har dasturda nechta odam bor.
select source, count(*) from public.user_sources group by source;
