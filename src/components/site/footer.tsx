import Link from "next/link";
import { OvozchiLogo } from "@/components/brand/ovozchi-logo";
import { WRAP } from "@/components/site/styles";
import { CONTACT } from "@/lib/constants";

const LINK =
  "inline-flex min-h-11 items-center break-all text-[#C9DBCD] hover:text-white";

function Column({
  title,
  id,
  children,
}: {
  title: string;
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <div id={id} className="flex scroll-mt-8 flex-col items-start">
      <h2 className="font-semibold text-white">{title}</h2>
      {children}
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-forest text-[#C9DBCD]">
      <div className={`${WRAP} pt-14 pb-9`}>
        <div className="flex flex-wrap justify-between gap-x-[72px] gap-y-9">
          <div className="flex flex-[1_1_260px] flex-col gap-3">
            <span className="inline-flex min-h-11 items-center gap-2.5 text-white">
              <OvozchiLogo size={36} />
              <span className="font-display text-lg font-semibold tracking-[-0.02em]">
                Ovozchi
              </span>
            </span>
            <p className="max-w-[300px]">
              YouTube videolarini özbek tilida tinglaş uçun brauzer
              kengaytmasi.
            </p>
          </div>
          <Column title="Mahsulot">
            <Link href="/#qanday-ishlaydi" className={LINK}>
              Qanday işlaydi
            </Link>
            <Link href="/narxlar" className={LINK}>
              Narxlar
            </Link>
            <Link href="/#faq" className={LINK}>
              Savollar
            </Link>
          </Column>
          <Column title="Qoidalar">
            <Link href="/privacy" className={LINK}>
              Maxfiylik
            </Link>
            <Link href="/oferta" className={LINK}>
              Ommaviy oferta
            </Link>
            <Link href="/oferta#qaytarish" className={LINK}>
              Pulni qaytariş
            </Link>
          </Column>
          <Column title="Aloqa" id="aloqa">
            <a
              href={CONTACT.telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={LINK}
            >
              Telegram: {CONTACT.telegramLabel}
            </a>
            <a href={CONTACT.phoneHref} className={LINK}>
              {CONTACT.phoneLabel}
            </a>
            <a href={`mailto:${CONTACT.email}`} className={LINK}>
              {CONTACT.email}
            </a>
          </Column>
        </div>
        <p className="mt-10 border-t border-[#2A4733] pt-5 text-[15px] text-[#A9BFAF]">
          © 2026 Ovozchi. Özbekistonda yaratilgan.
        </p>
      </div>
    </footer>
  );
}
