import { createHash, timingSafeEqual } from "node:crypto";
import { supabaseRpc } from "@/lib/supabase/rest";
import type { PaymentProvider, WebhookResult } from "@/lib/billing/payments";

/**
 * Click SHOP-API. Click kabinetida Prepare va Complete URL ikkalasi ham
 * https://ovozchi.uz/api/billing/webhook/click bo'ladi ("action" 0/1).
 *
 * Env: CLICK_SERVICE_ID, CLICK_MERCHANT_ID, CLICK_SECRET_KEY,
 *      ixtiyoriy CLICK_MERCHANT_USER_ID.
 */

function md5(value: string): string {
  return createHash("md5").update(value).digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  const x = Buffer.from(a.toLowerCase());
  const y = Buffer.from(b.toLowerCase());
  return x.length === y.length && timingSafeEqual(x, y);
}

type ClickOutcome = { error: number; error_note: string; id: number | null };

export function createClickProvider(): PaymentProvider | null {
  const serviceId = process.env.CLICK_SERVICE_ID?.trim();
  const merchantId = process.env.CLICK_MERCHANT_ID?.trim();
  const secret = process.env.CLICK_SECRET_KEY?.trim();
  if (!serviceId || !merchantId || !secret) return null;
  const merchantUserId = process.env.CLICK_MERCHANT_USER_ID?.trim();

  return {
    id: "click",

    async createCheckout({ orderId, amountUzs, returnUrl }) {
      const q = new URLSearchParams({
        service_id: serviceId,
        merchant_id: merchantId,
        amount: amountUzs.toFixed(2),
        transaction_param: String(orderId),
        return_url: returnUrl,
      });
      if (merchantUserId) q.set("merchant_user_id", merchantUserId);
      return { redirectUrl: `https://my.click.uz/services/pay?${q}` };
    },

    async handleWebhook(request): Promise<WebhookResult> {
      let form: Record<string, string> = {};
      try {
        const text = await request.text();
        const type = request.headers.get("content-type") || "";
        form = type.includes("application/json")
          ? Object.fromEntries(
              Object.entries(JSON.parse(text) as Record<string, unknown>).map(
                ([k, v]) => [k, v == null ? "" : String(v)]
              )
            )
          : Object.fromEntries(new URLSearchParams(text));
      } catch {
        form = {};
      }

      const clickTransId = form.click_trans_id || "";
      const orderParam = form.merchant_trans_id || "";
      const action = form.action ?? "";
      const reply = (error: number, note: string, id: number | null = null) => {
        const body: Record<string, unknown> = {
          click_trans_id: Number(clickTransId) || clickTransId || null,
          merchant_trans_id: orderParam,
          error,
          error_note: note,
        };
        if (action === "1") body.merchant_confirm_id = id;
        else body.merchant_prepare_id = id;
        return { status: 200, body };
      };

      const required = [
        "click_trans_id",
        "service_id",
        "merchant_trans_id",
        "amount",
        "action",
        "sign_time",
        "sign_string",
      ];
      if (action === "1") required.push("merchant_prepare_id");
      if (required.some((k) => !form[k])) {
        return reply(-8, "Error in request from click");
      }

      const signBase =
        action === "1"
          ? clickTransId + form.service_id + secret + orderParam +
            form.merchant_prepare_id + form.amount + action + form.sign_time
          : clickTransId + form.service_id + secret + orderParam +
            form.amount + action + form.sign_time;
      if (!safeEqualHex(md5(signBase), form.sign_string)) {
        return reply(-1, "SIGN CHECK FAILED!");
      }
      if (form.service_id !== serviceId) {
        return reply(-1, "SIGN CHECK FAILED!");
      }
      if (action !== "0" && action !== "1") {
        return reply(-3, "Action not found");
      }

      const orderId = Number(orderParam);
      if (!Number.isSafeInteger(orderId) || orderId <= 0) {
        return reply(-5, "Order not found");
      }
      const amount = Number(form.amount);
      if (!Number.isFinite(amount)) return reply(-2, "Incorrect parameter amount");

      try {
        const out =
          action === "0"
            ? await supabaseRpc<ClickOutcome>("ovozchi_click_prepare", {
                p_click_trans: clickTransId,
                p_order: orderId,
                p_amount: amount,
              })
            : await supabaseRpc<ClickOutcome>("ovozchi_click_complete", {
                p_click_trans: clickTransId,
                p_order: orderId,
                p_prepare_id: Number(form.merchant_prepare_id) || 0,
                p_amount: amount,
                p_click_error: Number(form.error) || 0,
              });
        return reply(out.error, out.error_note, out.id);
      } catch (err) {
        console.error("[click] webhook failed:", err);
        return reply(-7, "Failed to update order");
      }
    },
  };
}
