"use client";

const FLAG = "ovozchi-telegram-bosildi";

/** Bitta brauzer bir marta sanaladi. Sanash havolaning ochilishini to'xtatmaydi. */
function countOnce() {
  try {
    if (localStorage.getItem(FLAG)) return;
    localStorage.setItem(FLAG, "1");
  } catch {
    /* xotira yopiq: baribir sanaymiz */
  }
  navigator.sendBeacon?.("/api/hisob");
}

export function TelegramLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <a href={href} onClick={countOnce} className={className}>
      {children}
    </a>
  );
}
