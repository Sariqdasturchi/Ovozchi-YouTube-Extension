import type { MetadataRoute } from "next";
import { SITE_NAME } from "@/lib/constants";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_NAME} — YouTube O'zbekcha Dublyaj`,
    short_name: SITE_NAME,
    description:
      "YouTube videolarini real vaqtda tabiiy o'zbek ovozida dublyaj qiluvchi Chrome kengaytmasi.",
    start_url: "/",
    display: "standalone",
    background_color: "#09090B",
    theme_color: "#309B42",
    lang: "uz",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
