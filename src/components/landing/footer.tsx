import { OvozchiLogo } from "@/components/brand/ovozchi-logo";

const LINKS: { href: string; label: string; desktopOnly?: boolean }[] = [
  { href: "/#imkoniyatlar", label: "Imkoniyatlar" },
  { href: "/#qanday-ishlaydi", label: "Qanday ishlaydi" },
  { href: "/#yuklab-olish", label: "Qo‘shish", desktopOnly: true },
  { href: "/#faq", label: "Savollar" },
  { href: "/narxlar", label: "Narxlar" },
  { href: "/privacy", label: "Maxfiylik" },
];

export function Footer() {
  return (
    <footer className="border-t border-white/[0.07] bg-[#09090B] pt-8 pb-28 md:py-12">
      <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <OvozchiLogo size={32} animated={false} />
            <span className="font-display text-base font-semibold tracking-tight text-white">
              Ovozchi
            </span>
          </div>

          <nav className="grid w-full grid-cols-2 gap-x-4 text-sm text-zinc-300 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-6 sm:text-zinc-400">
            {LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className={`${l.desktopOnly ? "hidden md:flex" : "flex"} min-h-11 items-center transition-colors hover:text-white sm:min-h-0`}
              >
                {l.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-2 border-t border-white/[0.06] pt-6 text-xs text-[#8B8B93] sm:flex-row">
          <span>© 2026 Ovozchi. Barcha huquqlar himoyalangan.</span>
          <span>O‘zbekistonda yaratilgan</span>
        </div>
      </div>
    </footer>
  );
}
