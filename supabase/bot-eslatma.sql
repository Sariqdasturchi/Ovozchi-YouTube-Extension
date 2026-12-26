-- Ovozchi: havolani olib, kompyuterda ochmaganlarga bir martalik eslatma.
-- bot-hisobi.sql dan keyin Supabase -> SQL Editor'da ishga tushiring.
-- Faqat yangi ustun va funksiya qo'shadi, mavjud ma'lumotga tegmaydi.
-- Qayta ishga tushirish xavfsiz: eslatma olganlar qayta olmaydi.

alter table public.bot_users add column if not exists reminded_at timestamptz;
alter table public.bot_users add column if not exists remind_ok   boolean not null default false;
alter table public.bot_users add column if not exists no_pc_at    timestamptz; -- "Kompyuterim yo'q"

-- Navbatdagi odamlarni band qiladi. Belgi yuborishdan OLDIN qo'yiladi:
-- xato bo'lsa eslatma bormay qolishi mumkin, lekin ikki marta bormaydi.
create or replace function public.ovozchi_remind_claim(p_admin bigint, p_limit int)
returns table (chat_id bigint, token uuid)
language sql security definer set search_path = public as $$
  update public.bot_users u
     set reminded_at = now()
   where u.chat_id in (
     select b.chat_id from public.bot_users b
      where b.link_at < now() - interval '3 hours'
        and b.computer_at is null
        and b.reminded_at is null
        and b.chat_id <> p_admin
      order by b.link_at
      limit greatest(1, least(p_limit, 50))
      for update skip locked
   )
  returning u.chat_id, u.token;
$$;

create or replace function public.ovozchi_remind_done(p_chats bigint[])
returns boolean language sql security definer set search_path = public as $$
  update public.bot_users set remind_ok = true where chat_id = any (p_chats);
  select true;
$$;

create or replace function public.ovozchi_no_pc(p_chat bigint)
returns boolean language sql security definer set search_path = public as $$
  update public.bot_users set no_pc_at = coalesce(no_pc_at, now()) where chat_id = p_chat;
  select true;
$$;

-- opened: eslatmadan keyin havolani kompyuterda ochganlar.
create or replace function public.ovozchi_remind_stats()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'tried',  count(reminded_at),
    'sent',   count(*) filter (where remind_ok),
    'opened', count(*) filter (where computer_at > reminded_at),
    'noPc',   count(no_pc_at)
  ) from public.bot_users;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'ovozchi_remind_claim(bigint,int)',
    'ovozchi_remind_done(bigint[])',
    'ovozchi_no_pc(bigint)',
    'ovozchi_remind_stats()'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
