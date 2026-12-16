import { OvozchiLogo } from "@/components/brand/ovozchi-logo";

export function Footer() {
  return (
    <footer className="border-t border-white/[0.07] bg-[#09090B] py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <OvozchiLogo size={32} animated={false} />
            <span className="font-display text-base font-semibold tracking-tight text-white">
              Ovozchi
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm text-zinc-400">
            <a href="#imkoniyatlar" className="transition-colors hover:text-white">
              Imkoniyatlar
            </a>
            <a href="#qanday-ishlaydi" className="transition-colors hover:text-white">
              Qanday ishlaydi
            </a>
            <a href="#yuklab-olish" className="transition-colors hover:text-white">
              Qo‘shish
            </a>
            <a href="#faq" className="transition-colors hover:text-white">
              Savollar
            </a>
            <a href="/narxlar" className="transition-colors hover:text-white">
              Narxlar
            </a>
            <a href="/privacy" className="transition-colors hover:text-white">
              Maxfiylik
            </a>
          </div>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-2 border-t border-white/[0.06] pt-6 text-xs text-zinc-500 sm:flex-row">
          <span>© 2026 Ovozchi. Barcha huquqlar himoyalangan.</span>
          <span>O‘zbekistonda yaratilgan</span>
        </div>
      </div>
    </footer>
  );
}
