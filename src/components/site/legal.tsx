import { SiteShell } from "@/components/site/shell";
import { WRAP } from "@/components/site/styles";
import { CONTACT } from "@/lib/constants";

const PROSE =
  "[&_a]:text-lime [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-12 [&_h2]:mb-3 [&_h2]:scroll-mt-8 [&_h2]:text-[26px] [&_h2]:text-ink [&_h2]:leading-tight [&_h2]:font-black [&_h2]:tracking-[-0.02em] [&_li]:mt-2 [&_p]:mt-3 [&_strong]:font-extrabold [&_strong]:text-ink [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5";

/** Matnli sahifalar (maxfiylik, oferta) uchun umumiy qolip. */
export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <SiteShell>
      <article className={`${WRAP} pt-5 pb-20 md:pt-14 md:pb-28`}>
        <h1 className="text-[clamp(38px,11.5vw,56px)] leading-[1.02] font-black tracking-[-0.035em] md:text-[clamp(56px,6.4vw,92px)]">
          {title}
        </h1>
        <p className="mt-4 text-soft">Oxirgi yangilaniş: {updated}</p>
        <div className={`max-w-[68ch] text-body ${PROSE}`}>{children}</div>
      </article>
    </SiteShell>
  );
}

export function ContactList() {
  return (
    <ul>
      <li>
        Telegram:{" "}
        <a href={CONTACT.telegramUrl} target="_blank" rel="noopener noreferrer">
          {CONTACT.telegramLabel}
        </a>
      </li>
      <li>
        Telefon: <a href={CONTACT.phoneHref}>{CONTACT.phoneLabel}</a>
      </li>
      <li>
        E-poçta: <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
      </li>
    </ul>
  );
}
