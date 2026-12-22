import type { MetadataRoute } from "next";
import { SITE_NAME } from "@/lib/constants";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_NAME} — YouTube özbekça dublyaj`,
    short_name: SITE_NAME,
    description:
      "YouTube videolarini real vaqtda tabiiy özbek ovozida dublyaj qiluvçi Chrome kengaytmasi.",
    start_url: "/",
    display: "standalone",
    background_color: "#F4F7F1",
    theme_color: "#309B42",
    lang: "uz",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/ovozchi-logo-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
