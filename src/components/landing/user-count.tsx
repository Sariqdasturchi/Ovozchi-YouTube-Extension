import { WRAP } from "@/components/site/styles";
import { totalUsersCached } from "@/lib/user-count";

/** Ovozchi foydalanuvchilari soni, bazadagi haqiqiy hisob. O'qilmasa, blok chiqmaydi. */
export async function UserCount() {
  const users = await totalUsersCached();
  if (!users) return null;

  return (
    <section aria-label="Foydalanuvçilar soni" className={`${WRAP} pt-10 md:pt-14`}>
      <p className="flex flex-col gap-2 border-y border-line py-8 font-black tracking-[-0.03em] md:flex-row md:items-baseline md:gap-5 md:py-10">
        <span className="text-[72px] leading-[0.9] text-lime md:text-[clamp(72px,7vw,100px)]">
          {users.toLocaleString("en-US").replace(/,/g, " ")}
        </span>
        <span className="text-[26px] leading-[1.15] md:text-[clamp(32px,3.4vw,48px)]">
          kişi Ovozchidan foydalanmoqda
        </span>
      </p>
    </section>
  );
}
