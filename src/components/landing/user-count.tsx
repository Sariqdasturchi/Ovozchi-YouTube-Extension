import { Puzzle, Smartphone, UsersRound, type LucideIcon } from "lucide-react";
import { LIGHT, WRAP } from "@/components/site/styles";
import { userCountsCached } from "@/lib/user-count";

const format = (n: number) => n.toLocaleString("en-US").replace(/,/g, " ");

function CountCard({
  Icon,
  title,
  count,
  note,
  className,
}: {
  Icon: LucideIcon;
  title: string;
  count: number;
  note: string;
  className: string;
}) {
  return (
    <li
      className={`flex flex-col rounded-[30px] p-5 md:rounded-[40px] md:p-[clamp(24px,2.5vw,36px)] ${className}`}
    >
      <p className="flex items-center gap-2.5 text-[17px] leading-tight font-extrabold md:text-[22px]">
        <Icon aria-hidden="true" className="size-6 shrink-0 max-[359px]:hidden md:size-7" />
        {title}
      </p>
      <p className="mt-7 text-[56px] leading-[0.9] font-black tracking-[-0.035em] md:mt-12 md:text-[clamp(64px,7vw,100px)]">
        {format(count)}
      </p>
      <p className="mt-3 text-base leading-snug opacity-80">{note}</p>
    </li>
  );
}

/** Foydalanuvchilar soni, bazadagi haqiqiy hisob. O'qilmasa, blok chiqmaydi. */
export async function UserCount() {
  const counts = await userCountsCached();
  if (!counts?.total) return null;
  const { total, bySource, installed, downloads } = counts;

  return (
    <section aria-label="Foydalanuvçilar soni" className={`${WRAP} pt-10 md:pt-14`}>
      {bySource ? (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5">
          <CountCard
            Icon={Puzzle}
            title="Kengaytma"
            count={installed ?? bySource.extension}
            note={installed ? "kişi Chrome’ga örnatgan" : "kişi kompyuterda tinglagan"}
            className="bg-panel"
          />
          <CountCard
            Icon={Smartphone}
            title="Ilova"
            count={downloads || bySource.app}
            note={downloads ? "marta telefonga yuklab olingan" : "kişi telefonda tinglagan"}
            className="bg-panel"
          />
          <CountCard
            Icon={UsersRound}
            title="Foydalanuvçilar"
            count={total}
            note="kişi botga kirgan va röyxatdan ötgan"
            className={`${LIGHT} bg-lime max-md:col-span-2`}
          />
        </ul>
      ) : (
        <p className="flex flex-col gap-2 border-y border-line py-8 font-black tracking-[-0.03em] md:flex-row md:items-baseline md:gap-5 md:py-10">
          <span className="text-[72px] leading-[0.9] text-lime md:text-[clamp(72px,7vw,100px)]">
            {format(total)}
          </span>
          <span className="text-[26px] leading-[1.15] md:text-[clamp(32px,3.4vw,48px)]">
            kişi Ovozchidan foydalanmoqda
          </span>
        </p>
      )}
    </section>
  );
}
