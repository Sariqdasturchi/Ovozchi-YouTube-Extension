import type { NextRequest } from "next/server";
import { isQuotaEnforced, type Identity } from "@/lib/billing/quota";
import { supabaseRpc } from "@/lib/supabase/rest";

/** Odam qaysi dasturdan foydalanadi (supabase/qayerdan.sql). */
export type UserSource = "kengaytma" | "ilova";

/**
 * Faqat POST sörovlar uçun: brauzer ularga doim Origin qöşadi, ilova esa
 * Origin yubormaydi. Şuning uçun eski APK ham yangilanmasdan ajraladi.
 */
function sourceOf(request: NextRequest): UserSource | null {
  const origin = request.headers.get("origin");
  if (!origin) return "ilova";
  return origin.startsWith("chrome-extension://") ? "kengaytma" : null;
}

/** Şu server nusxasi yozib bölganlar: har dublyajda bazaga borilmaydi. */
const written = new Set<string>();

/** Javob yuborilgandan keyin işlaydi. Xato bermaydi. */
export async function recordUserSource(
  request: NextRequest,
  identity: Identity
): Promise<void> {
  const source = sourceOf(request);
  // Faqat IP bilan kelganlar (eski kengaytma, skriptlar) sanalmaydi.
  if (!source || !isQuotaEnforced() || identity.subject === identity.ipSubject) return;
  const key = `${source}|${identity.subject}|${identity.installId}`;
  if (written.has(key)) return;
  if (written.size > 5000) written.clear();
  written.add(key);
  try {
    await supabaseRpc("ovozchi_source_seen", {
      p_subject: identity.subject,
      p_source: source,
      p_user: identity.userId,
      p_install: identity.installId,
    });
  } catch (err) {
    written.delete(key); // keyingi dublyajda yana urinadi
    console.warn("[user-source] write failed:", err);
  }
}
