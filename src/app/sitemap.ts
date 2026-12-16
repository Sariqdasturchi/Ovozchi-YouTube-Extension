import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/constants";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE_URL,
      lastModified: "2026-12-14",
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/narxlar`,
      lastModified: "2026-12-16",
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/privacy`,
      lastModified: "2026-12-14",
      changeFrequency: "monthly",
      priority: 0.4,
    },
  ];
}
