import { ChevronDown } from "lucide-react";
import { H2, WRAP } from "@/components/site/styles";

export interface FaqItem {
  q: string;
  /** JSON-LD uchun ham ishlatiladi, shuning uchun oddiy matn. */
  a: string;
  link?: { href: string; label: string };
  /** Telefonda ro'yxat boshida turadi. */
  firstOnMobile?: boolean;
}

export function Faq({ items }: { items: FaqItem[] }) {
  return (
    <section
      id="faq"
      className={`${WRAP} flex scroll-mt-4 flex-col gap-6 py-16 md:py-[clamp(56px,7vw,104px)] lg:flex-row lg:gap-[72px]`}
    >
      <h2 className={`${H2} lg:flex-[1_1_280px]`}>Savollar</h2>
      <div className="flex min-w-0 flex-col border-t border-line lg:flex-[2.2_1_480px]">
        {items.map((item, i) => (
          <details
            key={item.q}
            open={i === 0}
            className={`group border-b border-line ${item.firstOnMobile ? "max-md:order-first" : ""}`}
          >
            <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-5 py-3 text-[17px] leading-[1.3] font-semibold md:min-h-[72px] md:text-xl [&::-webkit-details-marker]:hidden">
              {item.q}
              <ChevronDown
                aria-hidden="true"
                className="size-5 shrink-0 text-leaf transition-transform group-open:rotate-180 motion-reduce:transition-none"
              />
            </summary>
            <p className="max-w-[62ch] pr-9 pb-6 text-body">
              {item.a}
              {item.link && (
                <>
                  {" "}
                  <a
                    href={item.link.href}
                    className="font-medium text-leaf underline underline-offset-4"
                  >
                    {item.link.label}
                  </a>
                </>
              )}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
