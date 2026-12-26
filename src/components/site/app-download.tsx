import { Download } from "lucide-react";
import { AppDownloadLink } from "@/components/site/app-download-link";
import { TelegramButton } from "@/components/site/install-button";
import { BUTTON_PRIMARY, BUTTON_SOFT } from "@/components/site/styles";
import { ANDROID_APP } from "@/lib/android-app";

/**
 * Android telefonda yuklab olish tugmasi, iPhone'da Telegram tugmasi,
 * kompyuterda telefon bilan o'qiladigan QR kod.
 */
export function AppDownload() {
  return (
    <>
      <div className="not-android:hidden md:max-w-[420px]">
        <AppDownloadLink className={`${BUTTON_PRIMARY} w-full gap-3`}>
          <Download className="size-[22px] shrink-0" aria-hidden="true" />
          Ilovani yuklab oliş
        </AppDownloadLink>
        <p className="mt-3.5 text-center text-[15px] leading-[21px] text-soft">
          Bepul, {ANDROID_APP.size}. Android {ANDROID_APP.minAndroid} va undan
          yuqori.
        </p>
      </div>

      <div className="android:hidden md:hidden">
        <p className="mb-5 text-body">
          iPhone uçun ilova hali yöq. Hozirça Ovozchini kompyuterda
          işlatasiz, havolasini bot yuboradi.
        </p>
        <TelegramButton className={`${BUTTON_SOFT} w-full`} />
      </div>

      <div className="flex items-center gap-7 android:hidden max-md:hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/ilova-qr.svg"
          alt="ovozchi.uz/ilova sahifasining QR kodi"
          width={180}
          height={180}
          loading="lazy"
          className="shrink-0 rounded-[20px]"
        />
        <p className="max-w-[300px] text-body">
          Android telefoningiz kamerasini QR kodga tuting yoki telefonda{" "}
          <strong className="font-extrabold text-ink">ovozchi.uz/ilova</strong>{" "}
          manzilini oçing.
        </p>
      </div>
    </>
  );
}
