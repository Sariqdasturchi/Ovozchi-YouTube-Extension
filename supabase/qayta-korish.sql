-- Ovozchi: eshitilgan gap qayta ko'rilganda daqiqa yechilmaydi (2026-12-27).
-- billing.sql dan keyin Supabase -> SQL Editor'da ishga tushiring.
-- Qayta ishga tushirish xavfsiz. Mavjud jadvallarga tegmaydi.
-- Ishga tushmaguncha server avvalgidek hamma gapni hisoblaydi.

-- Bir odam bir videoda bitta qator. listener: video ID va tinglovchidan olingan
-- maxfiy kalitli xesh, shuning uchun bir odamning turli videolarini bog'lab
-- bo'lmaydi. lines: eshitilgan gaplarning (ovoz + matn) qisqa xeshlari.
create table if not exists public.heard_lines (
  listener text primary key,
  lines    bigint[] not null default '{}',
  last_day date not null
);
create index if not exists heard_lines_day_idx on public.heard_lines (last_day);
alter table public.heard_lines enable row level security;

-- So'ralganlardan qaysilari avval eshitilgan.
create or replace function public.ovozchi_heard(p_listener text, p_lines bigint[])
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(q.line), '[]'::jsonb)
  from unnest(p_lines) as q(line)
  where q.line = any (
    coalesce((select h.lines from public.heard_lines h where h.listener = p_listener),
             '{}'::bigint[]));
$$;

-- Eshitilganlarni qo'shadi. Bitta videoga ko'pi bilan 20 000 gap yoziladi.
create or replace function public.ovozchi_heard_add(p_listener text, p_lines bigint[])
returns int language plpgsql security definer set search_path = public as $$
declare
  v_today date := public.ovozchi_today();
begin
  insert into public.heard_lines as h (listener, lines, last_day)
  values (p_listener, p_lines, v_today)
  on conflict (listener) do update
    set lines = case when cardinality(h.lines) >= 20000 then h.lines
                     else h.lines || array(select unnest(excluded.lines)
                                           except select unnest(h.lines)) end,
        last_day = excluded.last_day;
  -- Bir yil ochilmagan videolar o'chiriladi.
  if random() < 0.01 then
    delete from public.heard_lines where last_day < v_today - 365;
  end if;
  return cardinality(p_lines);
end $$;

-- Funksiyalarni faqat server (service role) chaqira oladi.
revoke all on function public.ovozchi_heard(text, bigint[]) from public, anon, authenticated;
revoke all on function public.ovozchi_heard_add(text, bigint[]) from public, anon, authenticated;
grant execute on function public.ovozchi_heard(text, bigint[]) to service_role;
grant execute on function public.ovozchi_heard_add(text, bigint[]) to service_role;

notify pgrst, 'reload schema';
