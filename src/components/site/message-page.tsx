import { SiteShell } from "@/components/site/shell";
import { WRAP } from "@/components/site/styles";

/** Qisqa xabarli sahifalar: 404 va to'lovdan keyingi sahifa. */
export function MessagePage({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <SiteShell>
      <div
        className={`${WRAP} flex flex-col items-start gap-5 pt-12 pb-24 text-body md:pt-24 md:pb-40`}
      >
        <h1 className="max-w-[14ch] text-[clamp(38px,11vw,56px)] leading-none font-bold tracking-[-0.05em] text-ink md:text-[clamp(56px,6vw,80px)]">
          {title}
        </h1>
        {children}
      </div>
    </SiteShell>
  );
}
