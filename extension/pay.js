const productsEl = document.getElementById("products");
const payEl = document.getElementById("pay");
const selectedEl = document.getElementById("selected");
const messageEl = document.getElementById("message");
const accountText = document.getElementById("account-text");
const signInButton = document.getElementById("sign-in");
const providerButtons = [...document.querySelectorAll(".provider")];
const manualEl = document.getElementById("manual");

const NOTES = {
  premium_month: "Har oy 60 daqiqa tabiiy ovoz",
  premium_year: "12 oy, 2 oyi sovg'a",
  pack_30: "Muddatsiz: oy oxirida kuymaydi. Faqat Premium uchun",
  pack_100: "Muddatsiz: oy oxirida kuymaydi. Faqat Premium uchun",
};

let me = null;
let options = null;
let selected = null;
let pollTimer = null;

function send(message) {
  return new Promise((resolve) => chrome.runtime.sendMessage(message, resolve));
}

function say(text, kind = "") {
  messageEl.textContent = text;
  messageEl.className = `message ${kind}`;
}

function formatUzs(amount) {
  return `${Number(amount).toLocaleString("en-US").replace(/,/g, " ")} so'm`;
}

function renderAccount() {
  const signedIn = Boolean(me && me.signedIn);
  const premium = Boolean(me && me.plan === "premium");
  if (!me) {
    accountText.textContent = "Tarif ma'lumotini olib bo'lmadi.";
  } else if (!signedIn) {
    accountText.textContent = "Sotib olish uchun Google orqali kiring.";
  } else {
    const until = me.premiumUntil
      ? ` (${new Date(me.premiumUntil).toLocaleDateString("uz-UZ")} gacha)`
      : "";
    accountText.textContent = `${me.email || "Hisob"} · ${premium ? "Premium" + until : "Bepul"}`;
  }
  signInButton.hidden = signedIn;
}

function renderProducts() {
  productsEl.textContent = "";
  if (!options) return;
  const premium = Boolean(me && me.plan === "premium");
  for (const p of options.products) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "product" + (selected === p.id ? " selected" : "");
    button.disabled = p.requiresPremium && !premium;
    const title = document.createElement("span");
    title.className = "title";
    title.textContent = p.title;
    const price = document.createElement("span");
    price.className = "price";
    price.textContent = formatUzs(p.priceUzs);
    const note = document.createElement("span");
    note.className = "note";
    note.textContent = NOTES[p.id] || "";
    button.append(title, price, note);
    button.addEventListener("click", () => {
      selected = p.id;
      selectedEl.textContent = `${p.title} · ${formatUzs(p.priceUzs)}`;
      renderProducts();
      renderProviders();
    });
    productsEl.append(button);
  }
}

function renderProviders() {
  const enabled = new Set((options && options.providers) || []);
  const signedIn = Boolean(me && me.signedIn);
  payEl.hidden = !selected;
  for (const b of providerButtons) {
    if (b.dataset.provider === "manual") {
      b.textContent =
        options && options.manualVia === "telegram"
          ? "Telegram bot orqali to'lash"
          : "Karta orqali o'tkazma";
    }
    b.hidden = !enabled.has(b.dataset.provider);
    b.disabled = !signedIn || !selected || !enabled.has(b.dataset.provider);
  }
}

async function load() {
  const [meRes, optRes] = await Promise.all([
    send({ type: "OVOZCHI_ME" }),
    send({ type: "OVOZCHI_PAY_OPTIONS" }),
  ]);
  me = meRes && meRes.ok ? meRes.data : null;
  options = optRes && optRes.ok ? optRes.data : null;
  if (!options) say("Serverga ulanib bo'lmadi. Keyinroq urinib ko'ring.", "err");
  else if (!options.providers.length) say("To'lov tez orada ulanadi.");
  renderAccount();
  renderProducts();
  renderProviders();
}

signInButton.addEventListener("click", async () => {
  signInButton.disabled = true;
  const res = await send({ type: "OVOZCHI_SIGN_IN" });
  signInButton.disabled = false;
  if (res && res.ok === false && res.error) say(res.error, "err");
  await load();
});

function showField(id, value) {
  const el = document.getElementById(id);
  const label = document.getElementById(`${id}-label`);
  el.textContent = value || "";
  el.hidden = !value;
  if (label) label.hidden = !value;
}

let manualOrder = null;
let receiptData = null;

function showManual(m) {
  manualOrder = m;
  receiptData = null;
  document.getElementById("receipt").value = "";
  document.getElementById("receipt-name").textContent = "Chek skrinshoti (ixtiyoriy)";
  const claimBtn = document.getElementById("claim");
  claimBtn.disabled = false;
  claimBtn.textContent = "To'ladim";
  showField("m-order", `#${m.orderId}`);
  showField("m-amount", formatUzs(m.amountUzs));
  showField("m-card", m.card);
  document.getElementById("m-card-row").hidden = !m.card;
  showField("m-holder", m.cardHolder);
  showField("m-note", m.note);
  const link = document.getElementById("m-link");
  if (m.payUrl && /^https:\/\//.test(m.payUrl)) {
    link.href = m.payUrl;
    link.hidden = false;
  } else {
    link.hidden = true;
  }
  document.getElementById("m-contact").textContent = m.contact
    ? `Savol bo'lsa: ${m.contact}`
    : "";
  manualEl.hidden = false;
  manualEl.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function copyText(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    const old = button.textContent;
    button.textContent = "Nusxalandi";
    setTimeout(() => (button.textContent = old), 1500);
  } catch {
    say("Nusxalab bo'lmadi, qo'lda belgilang.", "err");
  }
}

document.getElementById("copy-amount").addEventListener("click", (e) => {
  if (manualOrder) copyText(String(manualOrder.amountUzs), e.currentTarget);
});
document.getElementById("copy-card").addEventListener("click", (e) => {
  if (manualOrder && manualOrder.card) copyText(manualOrder.card.replace(/\s+/g, ""), e.currentTarget);
});

/** Rasmni 1280px gacha kichraytirib JPEG data URL qiladi (serverga yengil). */
function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("bad image"));
    };
    img.src = url;
  });
}

document.getElementById("receipt").addEventListener("change", async (e) => {
  const file = e.target.files && e.target.files[0];
  const nameEl = document.getElementById("receipt-name");
  receiptData = null;
  if (!file) {
    nameEl.textContent = "Chek skrinshoti (ixtiyoriy)";
    return;
  }
  try {
    receiptData = await shrinkImage(file);
    nameEl.textContent = `📎 ${file.name}`;
  } catch {
    nameEl.textContent = "Rasmni o'qib bo'lmadi";
  }
});

document.getElementById("claim").addEventListener("click", async () => {
  if (!manualOrder) return;
  const button = document.getElementById("claim");
  button.disabled = true;
  button.textContent = "Yuborilmoqda...";
  const res = await send({
    type: "OVOZCHI_MANUAL_CLAIM",
    orderId: manualOrder.orderId,
    receipt: receiptData,
  });
  if (!res || !res.ok) {
    button.disabled = false;
    button.textContent = "To'ladim";
    say((res && res.error) || "Yuborib bo'lmadi. Qayta urinib ko'ring.", "err");
    return;
  }
  button.textContent = "Yuborildi ✓";
  say(
    "Rahmat! To'lovingiz tekshirilmoqda. Tasdiqlangach Premium o'zi yoqiladi, bu sahifani yopsangiz ham bo'ladi.",
    "ok"
  );
});

function pollOrder(orderId, startedAt = Date.now(), maxMs = 30 * 60 * 1000) {
  clearTimeout(pollTimer);
  pollTimer = setTimeout(async () => {
    const res = await send({ type: "OVOZCHI_ORDER", orderId });
    const status = res && res.ok && res.data ? res.data.status : null;
    if (status === "paid") {
      manualEl.hidden = true;
      say("To'lov qabul qilindi! Premium hisobingizga qo'shildi.", "ok");
      await load();
      return;
    }
    if (status === "cancelled" || status === "failed") {
      say("To'lov bekor qilindi. Qaytadan urinib ko'rishingiz mumkin.", "err");
      return;
    }
    // Karta to'lovida 30 daqiqagacha, qo'lda to'lovda sahifa ochiq turguncha kutamiz.
    if (Date.now() - startedAt < maxMs) pollOrder(orderId, startedAt, maxMs);
  }, maxMs > 60 * 60 * 1000 ? 15000 : 4000);
}

for (const button of providerButtons) {
  button.addEventListener("click", async () => {
    if (!selected) return;
    providerButtons.forEach((b) => (b.disabled = true));
    say("To'lov sahifasi tayyorlanmoqda...");
    const res = await send({
      type: "OVOZCHI_CHECKOUT",
      productId: selected,
      provider: button.dataset.provider,
    });
    renderProviders();
    if (res && res.ok && res.data && res.data.manual) {
      showManual(res.data.manual);
      say(`Buyurtma #${res.data.orderId} yaratildi. To'lovni o'tkazing.`);
      pollOrder(res.data.orderId, Date.now(), 48 * 60 * 60 * 1000);
      return;
    }
    if (!res || !res.ok || !res.data || !res.data.redirectUrl) {
      say((res && res.error) || "To'lovni boshlab bo'lmadi.", "err");
      return;
    }
    manualEl.hidden = true;
    chrome.tabs.create({ url: res.data.redirectUrl });
    if (res.data.via === "telegram") {
      say(
        `Buyurtma #${res.data.orderId}: Telegram bot ochildi. "Start"ni bosing, kartaga to'lang va chekni botga yuboring. Tasdiqlangach Premium o'zi yoqiladi.`
      );
      pollOrder(res.data.orderId, Date.now(), 48 * 60 * 60 * 1000);
      return;
    }
    say(`Buyurtma #${res.data.orderId}: to'lov oynasi ochildi. To'lovdan keyin shu sahifa avtomatik yangilanadi.`);
    pollOrder(res.data.orderId);
  });
}

load();
