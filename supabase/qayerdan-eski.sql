-- Ovozchi: 26-dekabrdan keyin hisobiga kirib tinglaganlarni kengaytma va
-- ilovaga ajratadi (2026-12-28). qayerdan.sql dan keyin bir marta ishga
-- tushiring. Qayta ishga tushirish xavfsiz, hech narsa o'chirilmaydi.
--
-- Belgi: Supabase har kirishda dastur nomini saqlaydi. Android ilova "okhttp",
-- kengaytma esa brauzer nomi ("Mozilla/...") bilan kiradi. Hisobiga kirmasdan
-- tinglaganlarda bunday belgi yo'q, ular keyingi tinglashda sanaladi.
insert into public.user_sources (subject, source, user_id, first_day)
select 'u:' || s.user_id,
       case when s.user_agent ilike '%okhttp%' then 'ilova' else 'kengaytma' end,
       s.user_id,
       min((s.created_at at time zone 'Asia/Tashkent')::date)
  from auth.sessions s
 where (s.user_agent ilike '%okhttp%' or s.user_agent like 'Mozilla/%')
   and exists (select 1 from public.usage_daily d where d.subject = 'u:' || s.user_id)
 group by 1, 2, 3
on conflict do nothing;

-- Natija.
select 'kartada: ' || source as nima, count(*) as odam
  from public.user_sources group by source
union all
select 'hali ajratilmagan: ' || case when d.subject like 'u:%' then 'hisobi bor' else 'kirmasdan tinglagan' end,
       count(distinct d.subject)
  from public.usage_daily d
 where d.subject not like 'ip:%'
   and not exists (select 1 from public.user_sources us where us.subject = d.subject)
 group by 1
union all
select 'kirish belgisi: ' || coalesce(split_part(user_agent, '/', 1), 'yoq'), count(distinct user_id)
  from auth.sessions group by 1
order by 1;
