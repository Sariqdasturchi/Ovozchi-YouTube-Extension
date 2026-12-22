import { SiteShell } from "@/components/site/shell";
import { WRAP } from "@/components/site/styles";
import { CONTACT } from "@/lib/constants";

const PROSE =
  "[&_a]:text-leaf [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-12 [&_h2]:mb-3 [&_h2]:scroll-mt-8 [&_h2]:text-2xl [&_h2]:text-ink [&_h2]:leading-tight [&_h2]:font-semibold [&_h2]:tracking-[-0.02em] [&_li]:mt-2 [&_p]:mt-3 [&_strong]:font-semibold [&_strong]:text-ink [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5";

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
        <h1 className="text-[clamp(36px,10vw,52px)] leading-[1.02] font-bold tracking-[-0.05em] md:text-[clamp(48px,5vw,68px)]">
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
