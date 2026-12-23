import { SiteShell } from "@/components/site/shell";
import { H1, WRAP } from "@/components/site/styles";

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
        <h1 className={`${H1} max-w-[14ch] text-ink`}>
          {title}
        </h1>
        {children}
      </div>
    </SiteShell>
  );
}
