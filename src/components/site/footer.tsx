import Link from "next/link";
import { InstallButton } from "@/components/site/install-button";
import { BUTTON_DARK, LIGHT, WRAP } from "@/components/site/styles";
import { CONTACT } from "@/lib/constants";

const LINK =
  "inline-flex min-h-11 items-center font-bold break-all underline-offset-4 hover:underline";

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
      <h2 className="sr-only">{title}</h2>
      {children}
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer
      className={`${LIGHT} rounded-t-[34px] bg-lime md:rounded-t-[56px]`}
    >
      <div className={`${WRAP} pt-14 pb-10 md:pt-[clamp(64px,7vw,100px)]`}>
        <p className="mb-7 text-[clamp(52px,16.4vw,96px)] leading-[0.94] font-black tracking-[-0.035em] md:mb-11 md:text-[clamp(88px,10.2vw,148px)]">
          Dunyo özbekça gapiradi
        </p>
        <InstallButton className={BUTTON_DARK}>
          Chrome’ga bepul qöşiş
        </InstallButton>

        <div className="mt-[60px] flex flex-wrap justify-between gap-x-14 gap-y-7 border-t-2 border-ground pt-7 xl:grid xl:grid-cols-4 xl:gap-x-8 md:mt-[clamp(64px,7.6vw,110px)]">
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
          <Column title="Mahsulot">
            <Link href="/#qanday-ishlaydi" className={LINK}>
              Qanday işlaydi
            </Link>
            <Link href="/ilova" className={LINK}>
              Android ilova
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
          <p className="pt-2.5 text-base max-xl:w-full xl:text-right">
            © 2026 Ovozchi. Özbekistonda yaratilgan.
          </p>
        </div>
      </div>
    </footer>
  );
}
