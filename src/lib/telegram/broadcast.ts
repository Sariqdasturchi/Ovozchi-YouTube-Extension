import { supabaseRpc } from "@/lib/supabase/rest";
import { tg } from "@/lib/telegram/admin-bot";

/**
 * Admin /xabar: botdagi hammaga xabar (supabase/bot-xabar.sql).
 *
 * /xabar -> admin xabarni yozadi (matn, rasm, video) -> bot namunani ko'rsatadi
 * -> xohlasa havola tugmasi qo'shadi -> "N kişiga yuboriş" bosilgandagina ketadi.
 * Hammaga namunaning o'zi nusxalanadi, shuning uchun ko'rilgan narsa aynan boradi.
 */

/** Telegram sekundiga 30 tagacha xabarga ruxsat beradi, to'lov javoblariga ham joy qolsin. */
const BATCH = 20;
const BATCH_MS = 1100;
/** Webhook maxDuration (120 s) dan oldin to'xtaydi: taxminan 1600 kishi. */
const RUN_MS = 90_000;
const MAX_BUTTONS = 3;

type LinkButton = { text: string; url: string };
type Draft = { id: number; status: "waiting" | "button"; messageId: number | null; buttons: LinkButton[] };
type Status = {
  status: "waiting" | "draft" | "button" | "sending" | "stopped" | "done" | "cancelled";
  messageId: number;
  buttons: LinkButton[];
  total: number;
  ok: number;
  blocked: number;
  left: number;
};
type Outcome = "ok" | "blocked" | "failed" | "retry" | "gone";

export type AdminMessage = { message_id: number; text?: string; media_group_id?: string };
export type BroadcastCallback = { id: string; data?: string; message?: { message_id: number } };

const CALLBACK = /^xb:(send|link|again|drop|state|stop):(\d{1,12})$/;
export const isBroadcastCallback = (data: string | undefined) => CALLBACK.test(data || "");

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const key = (text: string, action: string, id: number) => ({ text, callback_data: `xb:${action}:${id}` });
const linkRows = (buttons: LinkButton[]) =>
  buttons.length ? { inline_keyboard: buttons.map((b) => [b]) } : undefined;

/** "Yuklab oliş - ovozchi.uz/ilova": har qatorda bitta tugma. Xato bo'lsa null. */
export function parseButtons(input: string): LinkButton[] | null {
  const lines = input.split("\n").map((l) => l.trim()).filter(Boolean);
  if (!lines.length || lines.length > MAX_BUTTONS) return null;
  const out: LinkButton[] = [];
  for (const line of lines) {
    const m = line.match(/^(.+?)\s*[-–—:|]?\s+(\S+)$/);
    if (!m) return null;
    const text = m[1].trim();
    let url: URL;
    try {
      url = new URL(/^[a-z]+:\/\//i.test(m[2]) ? m[2] : `https://${m[2]}`);
    } catch {
      return null;
    }
    if (!/^https?:$/.test(url.protocol) || !/\.[a-z]{2,}$/i.test(url.hostname)) return null;
    if (text.length > 60) return null;
    out.push({ text, url: url.href });
  }
  return out;
}

async function ask(chatId: number, id: number, text: string) {
  await tg("sendMessage", {
    chat_id: chatId,
    text,
    link_preview_options: { is_disabled: true },
    reply_markup: { inline_keyboard: [[key("Bekor qiliş", "drop", id)]] },
  });
}

/** /xabar */
export async function startBroadcast(chatId: number): Promise<void> {
  let id: number;
  try {
    id = await supabaseRpc<number>("ovozchi_xabar_new", {});
  } catch (err) {
    console.error("[xabar] new:", err);
    await tg("sendMessage", {
      chat_id: chatId,
      text: "Boşlab bölmadi. Supabase’da bot-xabar.sql işga tuşirilganmi?",
    });
    return;
  }
  await ask(
    chatId,
    id,
    "Hammaga boradigan xabarni yozing. Rasm yoki video ham böladi, matnini ostiga yozasiz.\n\n" +
      "Avval sizga namunasini körsataman. Siz tasdiqlamaguningizça heç kimga bormaydi."
  );
}

/** Admin xabari /xabar uchun bo'lsa ishlatadi va true qaytaradi. */
export async function takeBroadcastInput(chatId: number, msg: AdminMessage): Promise<boolean> {
  let draft: Draft | null;
  try {
    draft = await supabaseRpc<Draft | null>("ovozchi_xabar_open", {});
  } catch (err) {
    // SQL hali ishga tushmagan bo'lsa botning qolgan qismi ishlayversin.
    console.warn("[xabar] open:", err);
    return false;
  }
  if (!draft) return false;

  if (draft.status === "button") {
    const buttons = parseButtons(msg.text || "");
    if (!buttons) {
      await ask(
        chatId,
        draft.id,
        `Tuşunmadim. Avval tugma nomini, keyin havolani yozing (köpi bilan ${MAX_BUTTONS} qator):\n\n` +
          "Ilovani yuklaş - ovozchi.uz/ilova"
      );
      return true;
    }
    await preview(chatId, draft.id, draft.messageId!, buttons);
    return true;
  }

  if (msg.media_group_id) {
    await ask(chatId, draft.id, "Bir neçta rasm birga ketmaydi. Bitta rasm yoki video yuboring.");
    return true;
  }
  await preview(chatId, draft.id, msg.message_id, []);
  return true;
}

/** Namuna va boshqaruv tugmalari. Hammaga aynan shu namuna nusxalanadi. */
async function preview(chatId: number, id: number, source: number, buttons: LinkButton[]) {
  const copy = await tg<{ message_id: number }>("copyMessage", {
    chat_id: chatId,
    from_chat_id: chatId,
    message_id: source,
    reply_markup: linkRows(buttons),
  });
  if (!copy.ok || !copy.result) {
    await ask(chatId, id, `Bu xabarni nusxalab bölmadi (${copy.description || "xato"}). Boşqaçasini yuboring.`);
    return;
  }
  const saved = await supabaseRpc<boolean>("ovozchi_xabar_edit", {
    p_id: id,
    p_status: "draft",
    p_message: copy.result.message_id,
    p_buttons: buttons,
  });
  if (!saved) return;
  const n = await supabaseRpc<number>("ovozchi_xabar_audience", { p_admin: chatId });
  const rows = [
    [key(buttons.length ? "Tugmani özgartiriş" : "Havola tugmasi qöşiş", "link", id)],
    [key("Qayta yoziş", "again", id), key("Bekor qiliş", "drop", id)],
  ];
  if (n > 0) rows.unshift([key(`✅ ${n} kişiga yuboriş`, "send", id)]);
  await tg("sendMessage", {
    chat_id: chatId,
    text: n > 0
      ? `Tepadagi xabar ${n} kişiga aynan şunday boradi. Yuborilgaç qaytarib bölmaydi.`
      : "Tepada namuna. Hozirça yuboradigan foydalanuvçi yöq.",
    reply_markup: { inline_keyboard: rows },
  });
}

function stateText(s: Status): string {
  const failed = s.total - s.left - s.ok - s.blocked;
  const head =
    s.status === "done" ? "📣 Xabar yuborib bölindi." : s.status === "stopped" ? "⏸ Yuboriş töxtatildi." : "📣 Yuborilmoqda…";
  return (
    `${head}\n\nYetib bordi: ${s.ok} / ${s.total}` +
    (s.blocked ? `\nBotni bloklagan: ${s.blocked}` : "") +
    (failed > 0 && s.status !== "sending" ? `\nBormadi: ${failed}` : "") +
    (s.left ? `\nNavbatda: ${s.left}` : "")
  );
}

/** Boshqaruv xabarini joriy holatga keltiradi. */
async function showState(chatId: number, controlId: number, id: number): Promise<void> {
  const s = await supabaseRpc<Status>("ovozchi_xabar_status", { p_id: id });
  const rows =
    s.status === "sending"
      ? [[key("Holatni yangilaş", "state", id), key("Töxtatiş", "stop", id)]]
      : s.status === "stopped"
        ? [[key("Davom ettiriş", "state", id)]]
        : [];
  await tg("editMessageText", {
    chat_id: chatId,
    message_id: controlId,
    text: stateText(s),
    reply_markup: { inline_keyboard: rows },
  });
}

/**
 * Tugmalar. Yuborish uzoq davom etadi, shuning uchun u `later` ga beriladi:
 * Telegram webhook javobini kutib qolmasin.
 */
export async function handleBroadcastCallback(
  q: BroadcastCallback,
  chatId: number,
  later: (job: () => Promise<void>) => void
): Promise<void> {
  const m = (q.data || "").match(CALLBACK);
  const controlId = q.message?.message_id;
  const answer = (text?: string) => tg("answerCallbackQuery", { callback_query_id: q.id, text });
  if (!m || controlId == null) {
    await answer();
    return;
  }
  const action = m[1];
  const id = Number(m[2]);
  const close = (text: string) =>
    tg("editMessageText", { chat_id: chatId, message_id: controlId, text, reply_markup: { inline_keyboard: [] } });
  const edit = (status: string) => supabaseRpc<boolean>("ovozchi_xabar_edit", { p_id: id, p_status: status });

  if (action === "send") {
    const total = await supabaseRpc<number | null>("ovozchi_xabar_start", { p_id: id, p_admin: chatId });
    await answer(total == null ? "Bu xabar allaqaçon yuborilgan yoki bekor qilingan." : "Yuboriş boşlandi.");
    if (total != null) later(() => run(chatId, controlId, id));
    return;
  }
  if (action === "state") {
    const s = await supabaseRpc<Status>("ovozchi_xabar_status", { p_id: id });
    await answer();
    if (s.status === "sending" || s.status === "stopped") {
      // Jarayon uzilib qolgan bo'lsa shu bosish davom ettiradi.
      later(() => run(chatId, controlId, id));
    } else {
      await showState(chatId, controlId, id);
    }
    return;
  }
  if (action === "stop") {
    await supabaseRpc("ovozchi_xabar_release", { p_id: id, p_stop: true });
    await answer("Töxtatildi.");
    await showState(chatId, controlId, id);
    return;
  }

  const changed = await edit(action === "link" ? "button" : "cancelled");
  await answer(changed ? undefined : "Bu xabar allaqaçon yuborilgan yoki bekor qilingan.");
  if (!changed) return;
  if (action === "link") {
    await close("Tugma nomi va havolasini yozing. Masalan:\n\nIlovani yuklaş - ovozchi.uz/ilova");
  } else {
    await close("Bekor qilindi, heç kimga yuborilmadi.");
    if (action === "again") await startBroadcast(chatId);
  }
}

async function sendOne(chatId: number, from: number, s: Status): Promise<{ outcome: Outcome; waitS: number }> {
  const out = await tg("copyMessage", {
    chat_id: chatId,
    from_chat_id: from,
    message_id: s.messageId,
    reply_markup: linkRows(s.buttons),
  });
  if (out.ok) return { outcome: "ok", waitS: 0 };
  const why = out.description || "";
  const wait = /retry after (\d+)/i.exec(why);
  if (wait) return { outcome: "retry", waitS: Number(wait[1]) };
  if (/message to copy not found|message can't be copied|unauthorized/i.test(why)) {
    return { outcome: "gone", waitS: 0 };
  }
  console.warn("[xabar]", why);
  const blocked = /^forbidden|chat not found|user is deactivated/i.test(why);
  return { outcome: blocked ? "blocked" : "failed", waitS: 0 };
}

/** Navbat, vaqt yoki "Töxtatiş"gacha yuboradi. Boshqa jarayon yuborayotgan bo'lsa faqat holatni ko'rsatadi. */
async function run(chatId: number, controlId: number, id: number): Promise<void> {
  try {
    const mine = await supabaseRpc<boolean>("ovozchi_xabar_lease", { p_id: id });
    await showState(chatId, controlId, id);
    if (!mine) return;
    const s = await supabaseRpc<Status>("ovozchi_xabar_status", { p_id: id });
    const until = Date.now() + RUN_MS;
    let gone = false;
    while (Date.now() < until && !gone) {
      const started = Date.now();
      const chats = (
        await supabaseRpc<{ chat_id: number }[]>("ovozchi_xabar_claim", { p_id: id, p_limit: BATCH })
      ).map((r) => r.chat_id);
      if (!chats.length) break;
      const results = await Promise.all(chats.map((c) => sendOne(c, chatId, s)));
      const pick = (...o: Outcome[]) => chats.filter((_, i) => o.includes(results[i].outcome));
      await supabaseRpc("ovozchi_xabar_result", {
        p_id: id,
        p_ok: pick("ok"),
        p_blocked: pick("blocked"),
        p_failed: pick("failed"),
        p_retry: pick("retry", "gone"),
      });
      gone = results.some((r) => r.outcome === "gone");
      const waitMs = Math.max(...results.map((r) => r.waitS)) * 1000;
      if (Date.now() + waitMs > until) break;
      await sleep(Math.max(waitMs, BATCH_MS - (Date.now() - started)));
    }
    await finish(chatId, controlId, id, gone);
  } catch (err) {
    console.error("[xabar] run:", err);
    await tg("sendMessage", {
      chat_id: chatId,
      text: "⚠️ Yuboriş uzilib qoldi. Bir daqiqadan keyin şu tugmani bosing, qolganlarga davom etadi.",
      reply_markup: { inline_keyboard: [[key("Davom ettiriş", "state", id)]] },
    });
  }
}

async function finish(chatId: number, controlId: number, id: number, gone: boolean) {
  await supabaseRpc("ovozchi_xabar_release", { p_id: id, p_stop: false });
  await showState(chatId, controlId, id);
  const s = await supabaseRpc<Status>("ovozchi_xabar_status", { p_id: id });
  if (s.status === "stopped") return; // admin o'zi to'xtatgan
  await tg("sendMessage", {
    chat_id: chatId,
    text: gone
      ? "⚠️ Namuna xabar öçirilgan, şuning uçun yuboriş töxtadi. /xabar bilan qaytadan boşlang."
      : s.status === "done"
        ? stateText(s)
        : `${s.ok} kişiga yetib bordi, yana ${s.left} kişi navbatda. Davom ettiriş uçun bosing.`,
    reply_markup:
      !gone && s.status === "sending"
        ? { inline_keyboard: [[key("Davom ettiriş", "state", id)]] }
        : undefined,
  });
}
