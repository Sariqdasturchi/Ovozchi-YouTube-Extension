import { timingSafeEqual } from "node:crypto";
import { PRODUCTS, isProductId } from "@/lib/billing/plans";
import { supabaseRpc } from "@/lib/supabase/rest";
import type { PaymentProvider, WebhookResult } from "@/lib/billing/payments";

/**
 * Payme Merchant API (JSON-RPC). Payme bizning
 * /api/billing/webhook/payme manzilimizni chaqiradi.
 *
 * Kassa sozlamasi: hisob maydoni (account) nomi "order_id".
 * Env: PAYME_MERCHANT_ID, PAYME_KEY (sandbox uchun test kaliti),
 *      PAYME_TEST=1 (checkout.test.paycom.uz), ixtiyoriy PAYME_IKPU va
 *      PAYME_PACKAGE_CODE (soliq cheki uchun MXIK va o'lchov birligi kodi).
 */

type RpcError = { code: number; data?: string | null };

const MESSAGES: Record<number, { uz: string; ru: string; en: string }> = {
  [-32504]: {
    uz: "Ruxsat yo'q",
    ru: "Недостаточно привилегий",
    en: "Insufficient privileges",
  },
  [-32700]: { uz: "JSON xato", ru: "Ошибка парсинга JSON", en: "Parse error" },
  [-32600]: {
    uz: "So'rov noto'g'ri",
    ru: "Неверный запрос",
    en: "Invalid request",
  },
  [-32601]: {
    uz: "Metod topilmadi",
    ru: "Метод не найден",
    en: "Method not found",
  },
  [-31001]: {
    uz: "Summa noto'g'ri",
    ru: "Неверная сумма",
    en: "Incorrect amount",
  },
  [-31003]: {
    uz: "Tranzaksiya topilmadi",
    ru: "Транзакция не найдена",
    en: "Transaction not found",
  },
  [-31007]: {
    uz: "Xizmat ko'rsatilgan, bekor qilib bo'lmaydi",
    ru: "Услуга оказана, отмена невозможна",
    en: "Service delivered, cannot cancel",
  },
  [-31008]: {
    uz: "Amalni bajarib bo'lmaydi",
    ru: "Невозможно выполнить операцию",
    en: "Unable to perform operation",
  },
  [-31050]: {
    uz: "Buyurtma topilmadi",
    ru: "Заказ не найден",
    en: "Order not found",
  },
  [-31051]: {
    uz: "Buyurtma boshqa to'lovni kutmoqda",
    ru: "Заказ ожидает другую оплату",
    en: "Order is awaiting another payment",
  },
  [-32400]: {
    uz: "Ichki xato",
    ru: "Внутренняя ошибка",
    en: "Internal error",
  },
};

function rpcError(id: unknown, code: number, data?: string | null): WebhookResult {
  return {
    status: 200,
    body: {
      jsonrpc: "2.0",
      id: id ?? null,
      error: { code, message: MESSAGES[code] ?? MESSAGES[-32400], data: data ?? null },
    },
  };
}

function rpcResult(id: unknown, result: unknown): WebhookResult {
  return { status: 200, body: { jsonrpc: "2.0", id: id ?? null, result } };
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function isPaymeAuthorized(header: string | null, key: string): boolean {
  if (!header || !header.startsWith("Basic ")) return false;
  let decoded = "";
  try {
    decoded = Buffer.from(header.slice(6).trim(), "base64").toString("utf8");
  } catch {
    return false;
  }
  return safeEqual(decoded, `Paycom:${key}`);
}

function toOrderId(value: unknown): number | null {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** Fiscal receipt detail (Payme requires it for receipts when IKPU is set). */
function receiptDetail(productId: unknown, amountTiyin: number) {
  const ikpu = process.env.PAYME_IKPU?.trim();
  const packageCode = process.env.PAYME_PACKAGE_CODE?.trim();
  if (!ikpu || !packageCode || !isProductId(productId)) return undefined;
  return {
    receipt_type: 0,
    items: [
      {
        title: PRODUCTS[productId].title,
        price: amountTiyin,
        count: 1,
        code: ikpu,
        package_code: packageCode,
        vat_percent: Number(process.env.PAYME_VAT_PERCENT || 0),
      },
    ],
  };
}

type RpcOutcome = { result?: unknown; error?: RpcError; product?: string };

export function createPaymeProvider(): PaymentProvider | null {
  const merchantId = process.env.PAYME_MERCHANT_ID?.trim();
  const key = process.env.PAYME_KEY?.trim();
  if (!merchantId || !key) return null;
  const test = ["1", "true", "yes"].includes(
    (process.env.PAYME_TEST || "").trim().toLowerCase()
  );
  const checkoutBase = test
    ? "https://checkout.test.paycom.uz"
    : "https://checkout.paycom.uz";

  return {
    id: "payme",

    async createCheckout({ orderId, amountUzs, returnUrl }) {
      const params = [
        `m=${merchantId}`,
        `ac.order_id=${orderId}`,
        `a=${amountUzs * 100}`,
        `l=uz`,
        `c=${returnUrl}`,
      ].join(";");
      return {
        redirectUrl: `${checkoutBase}/${Buffer.from(params).toString("base64")}`,
      };
    },

    async handleWebhook(request) {
      let body: { id?: unknown; method?: unknown; params?: Record<string, unknown> };
      // Auth first: unauthenticated callers learn nothing.
      if (!isPaymeAuthorized(request.headers.get("authorization"), key)) {
        let id: unknown = null;
        try {
          id = ((await request.json()) as { id?: unknown }).id;
        } catch {}
        return rpcError(id, -32504);
      }
      try {
        body = (await request.json()) as typeof body;
      } catch {
        return rpcError(null, -32700);
      }
      if (!body || typeof body !== "object" || typeof body.method !== "string") {
        return rpcError(body?.id, -32600);
      }
      const id = body.id;
      const p = (body.params && typeof body.params === "object" ? body.params : {}) as Record<
        string,
        unknown
      >;
      const account = (p.account && typeof p.account === "object" ? p.account : {}) as Record<
        string,
        unknown
      >;

      try {
        let out: RpcOutcome;
        switch (body.method) {
          case "CheckPerformTransaction": {
            const orderId = toOrderId(account.order_id);
            if (!orderId) return rpcError(id, -31050, "order_id");
            out = await supabaseRpc<RpcOutcome>("ovozchi_payme_check_perform", {
              p_order: orderId,
              p_amount: Number(p.amount),
            });
            if (out.result) {
              const detail = receiptDetail(out.product, Number(p.amount));
              out = { result: detail ? { allow: true, detail } : { allow: true } };
            }
            break;
          }
          case "CreateTransaction": {
            const orderId = toOrderId(account.order_id);
            if (typeof p.id !== "string" || !p.id) return rpcError(id, -32600);
            if (!orderId) return rpcError(id, -31050, "order_id");
            out = await supabaseRpc<RpcOutcome>("ovozchi_payme_create", {
              p_txn: p.id,
              p_time: Number(p.time) || 0,
              p_order: orderId,
              p_amount: Number(p.amount),
            });
            break;
          }
          case "PerformTransaction":
          case "CheckTransaction": {
            if (typeof p.id !== "string" || !p.id) return rpcError(id, -32600);
            out = await supabaseRpc<RpcOutcome>(
              body.method === "PerformTransaction"
                ? "ovozchi_payme_perform"
                : "ovozchi_payme_check",
              { p_txn: p.id }
            );
            break;
          }
          case "CancelTransaction": {
            if (typeof p.id !== "string" || !p.id) return rpcError(id, -32600);
            out = await supabaseRpc<RpcOutcome>("ovozchi_payme_cancel", {
              p_txn: p.id,
              p_reason: Number.isInteger(Number(p.reason)) ? Number(p.reason) : null,
            });
            break;
          }
          case "GetStatement": {
            out = await supabaseRpc<RpcOutcome>("ovozchi_payme_statement", {
              p_from: Number(p.from) || 0,
              p_to: Number(p.to) || 0,
            });
            break;
          }
          case "SetFiscalData":
            return rpcResult(id, { success: true });
          default:
            return rpcError(id, -32601, String(body.method));
        }
        if (out.error) return rpcError(id, out.error.code, out.error.data);
        return rpcResult(id, out.result);
      } catch (err) {
        console.error("[payme] webhook failed:", err);
        return rpcError(id, -32400);
      }
    },
  };
}
