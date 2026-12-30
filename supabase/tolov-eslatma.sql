-- Ovozchi: buyurtma ochib, chek yubormagan xaridorga eslatma.
-- 2026-12-28 dan eslatmani admin botda o'zi yuboradi (/tolovlar), payments.reminded_at
-- shu uchun kerak. ovozchi_order_remind_claim (avtomatik yuborish) endi chaqirilmaydi.
-- bot-xabar.sql dan keyin Supabase -> SQL Editor'da ishga tushiring.
-- Faqat yangi ustun va funksiya qo'shadi. O'zi hech kimga xabar yubormaydi.
-- Qayta ishga tushirish xavfsiz: eslatma olganlar qayta olmaydi.

alter table public.payments add column if not exists reminded_at timestamptz;

-- Navbatdagi buyurtmalarni band qiladi. Belgi yuborishdan OLDIN qo'yiladi:
-- xato bo'lsa eslatma bormay qolishi mumkin, lekin ikki marta bormaydi.
create or replace function public.ovozchi_order_remind_claim(p_admin bigint, p_limit int)
returns jsonb language sql security definer set search_path = public as $$
  with hit as (
    update public.payments u set reminded_at = now()
     where u.id in (
       select p.id from public.payments p
        where p.provider = 'manual' and p.status = 'pending'
          and p.claimed_at is null and p.reminded_at is null
          and p.tg_chat_id > 0 and p.tg_chat_id <> p_admin
          -- Bugungi buyurtma ertaga eslatiladi, eskilari bezovta qilinmaydi.
          and (p.created_at at time zone 'Asia/Tashkent')::date < public.ovozchi_today()
          and p.created_at > now() - interval '2 days'
          and not exists (
            select 1 from public.payments o
             where o.id <> p.id
               and (o.tg_chat_id = p.tg_chat_id or o.user_id = p.user_id)
               and (o.id > p.id                 -- keyin boshqa buyurtma ochgan
                    or o.reminded_at is not null -- eslatmani avval olgan
                    or o.paid_at > p.created_at  -- to'lab bo'lgan
                    or (o.status = 'pending' and o.claimed_at is not null))) -- cheki tekshirilyapti
          and not exists (
            select 1 from public.bot_users b
             where b.chat_id = p.tg_chat_id and b.blocked_at >= b.last_seen)
        order by p.id
        limit greatest(1, least(p_limit, 50))
        for update skip locked)
    returning u.id, u.product, u.amount_uzs, u.pay_amount_uzs, u.tg_chat_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', id, 'product', product, 'amountUzs', amount_uzs,
           'payAmountUzs', pay_amount_uzs, 'chatId', tg_chat_id)), '[]'::jsonb)
    from hit;
$$;

revoke all on function public.ovozchi_order_remind_claim(bigint, int) from public, anon, authenticated;
grant execute on function public.ovozchi_order_remind_claim(bigint, int) to service_role;

notify pgrst, 'reload schema';
