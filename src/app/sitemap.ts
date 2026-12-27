import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/constants";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE_URL,
      lastModified: "2026-12-22",
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/ilova`,
      lastModified: "2026-12-26",
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/narxlar`,
      lastModified: "2026-12-22",
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/privacy`,
      lastModified: "2026-12-25",
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: `${SITE_URL}/oferta`,
      lastModified: "2026-12-22",
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: `${SITE_URL}/hisobni-ochirish`,
      lastModified: "2026-12-25",
      changeFrequency: "yearly",
      priority: 0.2,
    },
  ];
}
