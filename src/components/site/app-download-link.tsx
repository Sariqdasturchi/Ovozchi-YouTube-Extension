"use client";

import { APP_DOWNLOAD } from "@/lib/android-app";

/**
 * Instagram kabi ilovalarning ichki brauzeri fayl yuklamasligi mumkin.
 * U yerda havola telefonning asosiy brauzerida ochiladi.
 */
function openOutside(e: React.MouseEvent<HTMLAnchorElement>) {
  if (!("inapp" in document.documentElement.dataset)) return;
  e.preventDefault();
  const { host, protocol, href } = new URL(APP_DOWNLOAD, window.location.origin);
  window.location.href =
    `intent://${host}${APP_DOWNLOAD}#Intent;scheme=${protocol.slice(0, -1)};` +
    "action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;" +
    `S.browser_fallback_url=${encodeURIComponent(href)};end`;
}

export function AppDownloadLink({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <a href={APP_DOWNLOAD} onClick={openOutside} rel="nofollow" className={className}>
      {children}
    </a>
  );
}
