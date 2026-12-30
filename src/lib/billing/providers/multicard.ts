import { createHash, timingSafeEqual } from "node:crypto";
import { ApiError } from "@/lib/api/guard";
import { supabaseRpc } from "@/lib/supabase/rest";
import {
  siteUrl,
  type PaymentProvider,
  type WebhookResult,
} from "@/lib/billing/payments";

/**
 * Multicard to'lov shlyuzi (https://docs.multicard.uz). O'zini o'zi band
 * qilgan shaxs ham ulanishi mumkin, YATT/MCHJ shart emas. Xaridor Multicard
 * sahifasida Click, Payme, Uzum, Humo, Uzcard yoki Visa bilan to'laydi.
 *
 * Oqim:
 *   1. POST /auth -> token (keshda saqlanadi)
 *   2. POST /payment/invoice -> checkout_url; invoice_id = bizning order id
 *   3. Multicard callback_url ga POST yuboradi:
 *      /api/billing/webhook/multicard
 *      - "Callback (success)": sign = md5(store_id + invoice_id + amount + secret)
 *        Javob {"success": true}. Boshqa javob -> to'lov bekor qilinib, pul qaytadi.
 *      - "Webhooks" (status o'zgarishi, kabinetda yoqilsa):
 *        sign = md5|sha1(uuid + amount + secret), javob HTTP 200.
 *
 * Env: MULTICARD_APPLICATION_ID, MULTICARD_SECRET, MULTICARD_STORE_ID,
 *      MULTICARD_TEST=1 (dev-mesh sandbox), ixtiyoriy MULTICARD_API_URL,
 *      MULTICARD_AMOUNT_UNIT=tiyin|sum (standart tiyin),
 *      MULTICARD_IKPU + MULTICARD_PACKAGE_CODE (soliq cheki qatori uchun).
 */

const TIMEOUT_MS = 10_000;

type MulticardResponse<T> = {
  success?: boolean;
  data?: T;
  error?: { code?: string; details?: string };
  token?: string;
  expiry?: string;
};

type InvoiceData = { uuid?: string; checkout_url?: string };

type PaidOutcome = { ok: boolean; message: string };

function md5(value: string): string {
  return createHash("md5").update(value).digest("hex");
}

function sha1(value: string): string {
  return createHash("sha1").update(value).digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  const x = Buffer.from(String(a).toLowerCase());
  const y = Buffer.from(String(b).toLowerCase());
  return x.length === y.length && timingSafeEqual(x, y);
}

function str(v: unknown): string {
  return v == null ? "" : String(v);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** No sign, no leading zero, no fraction: the signed text has one reading. */
const WHOLE_NUMBER_RE = /^[1-9]\d{0,14}$/;

export function createMulticardProvider(): PaymentProvider | null {
  const applicationId = process.env.MULTICARD_APPLICATION_ID?.trim();
  const secret = process.env.MULTICARD_SECRET?.trim();
  const storeId = process.env.MULTICARD_STORE_ID?.trim();
  if (!applicationId || !secret || !storeId) return null;

  const base = (
    process.env.MULTICARD_API_URL ||
    (process.env.MULTICARD_TEST === "1"
      ? "https://dev-mesh.multicard.uz"
      : "https://mesh.multicard.uz")
  )
    .trim()
    .replace(/\/$/, "");
  const multiplier = process.env.MULTICARD_AMOUNT_UNIT?.trim() === "sum" ? 1 : 100;
  const ikpu = process.env.MULTICARD_IKPU?.trim();
  const packageCode = process.env.MULTICARD_PACKAGE_CODE?.trim();

  let token: { value: string; expiresAt: number } | null = null;

  async function call<T>(
    path: string,
    body: unknown,
    auth: boolean
  ): Promise<{ status: number; json: MulticardResponse<T> }> {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (auth) headers.Authorization = `Bearer ${await getToken()}`;
    const res = await fetch(`${base}${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    const json = (await res.json().catch(() => ({}))) as MulticardResponse<T>;
    return { status: res.status, json };
  }

  async function getToken(force = false): Promise<string> {
    if (!force && token && token.expiresAt > Date.now()) return token.value;
    const { status, json } = await call<never>(
      "/auth",
      { application_id: applicationId, secret },
      false
    );
    if (status !== 200 || !json.token) {
      throw new Error(`multicard auth failed: HTTP ${status}`);
    }
    // expiry Toshkent vaqtida keladi; aniq parse qilmasdan 1 soatdan keyin yangilaymiz.
    token = { value: json.token, expiresAt: Date.now() + 60 * 60 * 1000 };
    return token.value;
  }

  async function markPaid(
    orderId: number,
    uuid: string,
    amountRaw: string,
    raw: unknown
  ): Promise<PaidOutcome> {
    return supabaseRpc<PaidOutcome>("ovozchi_multicard_paid", {
      p_order: orderId,
      p_uuid: uuid,
      p_amount_uzs: Number(amountRaw) / multiplier,
      p_raw: raw,
    });
  }

  return {
    id: "multicard",

    async createCheckout({ orderId, amountUzs, returnUrl, title }) {
      const amount = amountUzs * multiplier;
      const body: Record<string, unknown> = {
        store_id: Number(storeId) || storeId,
        amount,
        invoice_id: String(orderId),
        lang: "uz",
        return_url: returnUrl,
        callback_url: `${siteUrl()}/api/billing/webhook/multicard`,
      };
      if (ikpu && packageCode) {
        body.ofd = [
          {
            qty: 1,
            price: amount,
            total: amount,
            vat: 0,
            mxik: ikpu,
            package_code: packageCode,
            name: `Ovozchi: ${title}`,
          },
        ];
      }

      let out;
      try {
        out = await call<InvoiceData>("/payment/invoice", body, true);
        if (out.status === 401) {
          await getToken(true);
          out = await call<InvoiceData>("/payment/invoice", body, true);
        }
      } catch (err) {
        console.error("[multicard] invoice request failed:", err);
        throw new ApiError("UPSTREAM_ERROR", "Tölov tizimiga ulanib bölmadi.", 502);
      }

      const data = out.json.data;
      if (!out.json.success || !data?.checkout_url) {
        console.error("[multicard] invoice rejected:", out.status, out.json.error);
        throw new ApiError("UPSTREAM_ERROR", "Tölov sahifasini oçib bölmadi.", 502);
      }
      // A payment is accepted only with this uuid: without it on the order the
      // buyer must not get to the payment page.
      try {
        if (!UUID_RE.test(str(data.uuid))) throw new Error("no uuid in the invoice");
        await supabaseRpc("ovozchi_multicard_attach", {
          p_order: orderId,
          p_uuid: data.uuid,
        });
      } catch (err) {
        console.error("[multicard] attach failed:", err);
        throw new ApiError("UPSTREAM_ERROR", "Tölov sahifasini oçib bölmadi.", 502);
      }
      return { redirectUrl: data.checkout_url };
    },

    async handleWebhook(request): Promise<WebhookResult> {
      let body: Record<string, unknown> = {};
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        body = {};
      }
      const uuid = str(body.uuid);
      const raw = { ...body };
      delete raw.sign; // never stored: the buyer can read their own order
      const invoiceId = str(body.invoice_id);
      const amount = str(body.amount);
      const sign = str(body.sign);
      const orderId = Number(invoiceId);
      const isStatusWebhook = typeof body.status === "string";
      // The signature covers the fields glued together. With strict shapes one
      // signature cannot be split into other fields or used as the other kind.
      const wellFormed =
        UUID_RE.test(uuid) && WHOLE_NUMBER_RE.test(amount) && WHOLE_NUMBER_RE.test(invoiceId);

      // ---- Webhooks: har bir status o'zgarishi.
      if (isStatusWebhook) {
        const signBase = uuid + amount + secret;
        if (!wellFormed || !sign || !(safeEqualHex(md5(signBase), sign) || safeEqualHex(sha1(signBase), sign))) {
          return { status: 403, body: { error: "bad sign" } };
        }
        try {
          if (body.status === "success") {
            const out = await markPaid(orderId, uuid, amount, raw);
            if (!out.ok) console.warn("[multicard] webhook not applied:", orderId, out.message);
          } else if (body.status === "error") {
            await supabaseRpc("ovozchi_multicard_failed", {
              p_order: orderId,
              p_uuid: uuid,
              p_raw: raw,
            });
          } else if (body.status === "revert") {
            // Pul qaytarildi. Premium avtomatik olinmaydi: admin ko'rib chiqadi.
            console.warn("[multicard] payment reverted:", orderId, uuid);
          }
          return { status: 200, body: {} };
        } catch (err) {
          console.error("[multicard] webhook failed:", err);
          return { status: 500, body: {} };
        }
      }

      // ---- Callback (success): to'lovni tasdiqlash.
      if (str(body.store_id) !== storeId) {
        return { status: 200, body: { success: false, message: "Store mos kelmadi" } };
      }
      if (!sign || !safeEqualHex(md5(str(body.store_id) + invoiceId + amount + secret), sign)) {
        return { status: 200, body: { success: false, message: "Imzo notöğri" } };
      }
      if (!wellFormed) {
        return { status: 200, body: { success: false, message: "Maʼlumot notöğri" } };
      }
      try {
        const out = await markPaid(orderId, uuid, amount, raw);
        return { status: 200, body: { success: out.ok, message: out.message } };
      } catch (err) {
        // 500 -> Multicard pulni ushlab turadi va qayta yuboradi (bekor qilmaydi).
        console.error("[multicard] callback failed:", err);
        return { status: 500, body: { success: false, message: "Vaqtinçalik xato" } };
      }
    },
  };
}
