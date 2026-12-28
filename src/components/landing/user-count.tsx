import { WRAP } from "@/components/site/styles";
import { botUsersCached } from "@/lib/telegram/bot-stats";

/** Botdan foydalanganlar soni, bazadagi haqiqiy hisob. O'qilmasa, blok chiqmaydi. */
export async function UserCount() {
  const users = await botUsersCached();
  if (!users) return null;

  return (
    <section aria-label="Foydalanuvçilar soni" className={`${WRAP} pt-9 md:pt-14`}>
      <p className="border-y border-line py-7 text-[clamp(26px,7.4vw,34px)] leading-[1.15] font-black tracking-[-0.03em] text-balance md:py-10 md:text-[clamp(34px,3.6vw,52px)]">
        <span className="text-lime">
          {users.toLocaleString("en-US").replace(/,/g, " ")} kişi
        </span>{" "}
        Telegram botimizdan foydalangan
      </p>
    </section>
  );
}
