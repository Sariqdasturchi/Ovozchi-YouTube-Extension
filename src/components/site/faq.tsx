import { Plus } from "lucide-react";
import { H2, SECTION } from "@/components/site/styles";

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
      className={`${SECTION} pb-[84px] md:pb-[clamp(88px,9.7vw,140px)]`}
    >
      <h2 className={`${H2} mb-6 md:mb-10`}>Savollar</h2>
      <div className="flex flex-col border-b border-line">
        {items.map((item) => (
          <details
            key={item.q}
            className={`group border-t border-line ${item.firstOnMobile ? "max-md:order-first" : ""}`}
          >
            <summary className="flex min-h-[72px] cursor-pointer list-none items-center justify-between gap-5 py-3 text-[19px] leading-[1.3] font-extrabold tracking-[-0.02em] md:min-h-[88px] md:text-[26px] [&::-webkit-details-marker]:hidden">
              {item.q}
              <Plus
                aria-hidden="true"
                className="size-7 shrink-0 text-lime transition-transform group-open:rotate-45 motion-reduce:transition-none"
              />
            </summary>
            <p className="max-w-[720px] pb-7 text-body">
              {item.a}
              {item.link && (
                <>
                  {" "}
                  <a
                    href={item.link.href}
                    className="font-medium text-lime underline underline-offset-4"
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
