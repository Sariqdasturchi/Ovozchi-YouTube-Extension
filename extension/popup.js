const byId = (id) => document.getElementById(id);

const nowEl = byId("now");
const nowText = byId("now-text");
const nowButton = byId("now-button");
const voiceInputs = [...document.querySelectorAll('input[name="voice"]')];
const duckingInput = byId("ducking");
const duckingValueEl = byId("ducking-value");
const planBadge = byId("plan-badge");
const quotaText = byId("quota-text");
const quotaBar = byId("quota-bar");
const quotaFill = byId("quota-fill");
const messageEl = byId("message");
const accountEmail = byId("account-email");
const authButton = byId("auth-button");
const upgradeLink = byId("upgrade-link");

const DEFAULT_VOICE = "edge-male";

/** Fon skriptiga xabar yuboradi; javob bo'lmasa null qaytadi. */
function send(message) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(message, (response) => {
      resolve(chrome.runtime.lastError ? null : response || null);
    });
  });
}

function showMessage(text) {
  messageEl.textContent = text || "";
  messageEl.hidden = !text;
}

// --- Ochiq varaq: foydalanuvchi keyin nima qilishini ko'rsatadi ---

function renderNow(text, { button = "", onClick = null, active = false } = {}) {
  nowText.textContent = text;
  nowEl.classList.toggle("active", active);
  nowButton.hidden = !button;
  nowButton.textContent = button;
  nowButton.onclick = onClick;
}

const SITE_NAMES = {
  "coursera.org": "Coursera",
  "udemy.com": "Udemy",
  "ted.com": "TED",
  "vimeo.com": "Vimeo",
};

/** Ixtiyoriy saytlardan biri bo'lsa: { origin, name }. */
function optionalSite(url) {
  let host;
  try {
    host = new URL(url).hostname;
  } catch {
    return null;
  }
  for (const origin of chrome.runtime.getManifest().optional_host_permissions || []) {
    const pattern = origin.slice("https://".length).split("/")[0];
    const base = pattern.replace(/^\*\./, "");
    if (host !== base && !(pattern !== base && host.endsWith(`.${base}`))) continue;
    const key = Object.keys(SITE_NAMES).find((k) => base.endsWith(k));
    return { origin, name: SITE_NAMES[key] || base };
  }
  return null;
}

async function loadNow() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  // Manzil popup ochilgan varaq uchun ko'rinadi (activeTab).
  const url = (tab && tab.url) || "";
  const site = optionalSite(url);
  if (site && !(await chrome.permissions.contains({ origins: [site.origin] }))) {
    renderNow(`Ovozchi ${site.name} videolarini ham özbekça gapirtiradi.`, {
      button: `${site.name}'da yoqiş`,
      // Ruxsat berilgach sahifani fon skripti yangilaydi.
      onClick: () => chrome.permissions.request({ origins: [site.origin] }).then(
        (ok) => ok && window.close()
      ),
    });
    return;
  }
  if (!site && !url.startsWith("https://www.youtube.com/")) {
    renderNow("YouTube, Coursera, Udemy, TED yoki Vimeo'da video oçing, Ovozchi uni özbekça gapirtiradi.", {
      button: "YouTube'ni oçiş",
      onClick: () => {
        chrome.tabs.create({ url: "https://www.youtube.com/" });
        window.close();
      },
    });
    return;
  }

  const state = await new Promise((resolve) => {
    chrome.tabs.sendMessage(tab.id, { type: "OVOZCHI_TAB_STATE" }, (response) => {
      resolve(chrome.runtime.lastError ? null : response || null);
    });
  });
  if (!state) {
    // Varaq kengaytma o'rnatilishidan yoki yangilanishidan oldin ochilgan.
    renderNow("Ovozchi bu sahifada işlaşi uçun uni bir marta yangilang.", {
      button: "Sahifani yangilaş",
      onClick: () => {
        chrome.tabs.reload(tab.id);
        window.close();
      },
    });
  } else if (!state.hasVideo) {
    renderNow("Endi istalgan videoni oçing.");
  } else if (state.state === "active") {
    renderNow("Video özbekça gapiryapti", { active: true });
  } else if (state.state === "loading") {
    renderNow("Dublyaj tayyorlanmoqda...");
  } else {
    renderNow("Videoning yuqori öng burçagidagi Ovozchi tugmasini bosing.");
  }
}

// --- Ovoz va asl ovoz balandligi ---

let savedVoice = DEFAULT_VOICE;
let account = null; // /api/me javobi

function isNatural(voice) {
  return voice.startsWith("voicelab");
}

function canUseNatural() {
  return !account || !account.enforced || account.plan === "premium";
}

/** Tanlangan ovoz hozir ishlamasa, amalda eshitiladigani ko'rsatiladi. */
function renderVoice() {
  const input = voiceInputs.find((el) => el.value === savedVoice);
  const usable =
    input && !input.disabled && (!isNatural(savedVoice) || canUseNatural());
  const shown = usable
    ? savedVoice
    : savedVoice.endsWith("female")
      ? "edge-female"
      : DEFAULT_VOICE;
  for (const el of voiceInputs) el.checked = el.value === shown;
}

for (const input of voiceInputs) {
  input.addEventListener("change", () => {
    if (isNatural(input.value) && !canUseNatural()) {
      renderVoice();
      showMessage("Tabiiy ovozlar Premium tarifida işlaydi.");
      return;
    }
    showMessage("");
    savedVoice = input.value;
    chrome.storage.sync.set({ selectedVoice: savedVoice });
  });
}

function renderDucking(pct) {
  duckingValueEl.textContent = `${pct}%`;
  duckingInput.style.setProperty(
    "--fill",
    `${(pct / Number(duckingInput.max)) * 100}%`
  );
}

duckingInput.addEventListener("input", () => {
  renderDucking(Number(duckingInput.value));
});
// Faqat qo'yib yuborilganda saqlanadi: chrome.storage.sync yozishni cheklaydi.
duckingInput.addEventListener("change", () => {
  chrome.storage.sync.set({ duckingVolume: Number(duckingInput.value) / 100 });
});

async function loadSettings() {
  const stored = await chrome.storage.sync.get({
    duckingVolume: 0.15,
    selectedVoice: DEFAULT_VOICE,
  });
  const pct = Math.round(Number(stored.duckingVolume) * 100);
  duckingInput.value = String(pct);
  renderDucking(pct);
  savedVoice = String(stored.selectedVoice || DEFAULT_VOICE);
  renderVoice();
}

async function loadHealth() {
  const res = await send({ type: "OVOZCHI_HEALTH" });
  const voices = (res && res.ok && res.data && res.data.voices) || {};
  for (const input of voiceInputs) {
    if (voices[input.value] !== false) continue;
    input.disabled = true;
    input.closest(".voice").querySelector(".voice-note").textContent =
      "Vaqtinça işlamayapti";
  }
  renderVoice();
}

// --- Tarif va kirish ---

let signedIn = false;

function minutes(seconds) {
  return Math.max(0, Math.floor(Number(seconds || 0) / 60));
}

function formatDate(value) {
  const date = new Date(value);
  const two = (n) => String(n).padStart(2, "0");
  return `${two(date.getDate())}.${two(date.getMonth() + 1)}.${date.getFullYear()}`;
}

function renderBar(left, total) {
  quotaBar.hidden = !(total > 0);
  if (total > 0) {
    quotaFill.style.width = `${Math.min(100, Math.max(0, (left / total) * 100))}%`;
  }
}

function renderAccount(res) {
  if (!res || !res.ok || !res.data) {
    quotaText.textContent =
      "Serverga ulanib bölmadi. Internetni tekşirib, oynani qayta oçing.";
    renderBar(0, 0);
    return;
  }
  const me = res.data;
  account = me;
  signedIn = Boolean(me.signedIn);
  const premium = me.plan === "premium";

  planBadge.hidden = false;
  planBadge.textContent = me.tier === "pro" ? "Pro" : premium ? "Premium" : "Bepul";
  planBadge.classList.toggle("premium", premium);

  if (!me.enforced) {
    quotaText.textContent = "Hozirça daqiqalar çeklanmagan.";
    renderBar(0, 0);
  } else if (premium) {
    const until = me.premiumUntil ? ` Premium ${formatDate(me.premiumUntil)} gaça.` : "";
    quotaText.textContent =
      `Tabiiy ovoz: ${minutes(me.naturalRemainingSec)} daqiqa qoldi. ` +
      `Sardor va Madina: ${me.edgePeriod === "month" ? "bu oyga" : "bugun"} ${minutes(me.edgeRemainingTodaySec)} daqiqa.${until}`;
    renderBar(
      me.naturalRemainingSec,
      Number(me.naturalMonthlyLimitSec || 0) + Number(me.extraSec || 0)
    );
  } else {
    const left = minutes(me.edgeRemainingTodaySec);
    const month = me.freeMonthlyLeftSec === undefined ? null : minutes(me.freeMonthlyLeftSec);
    quotaText.textContent = left
      ? `Bugun ${left} daqiqa bepul dublyaj qoldi` + (month === null ? "" : `, bu oyga ${month} daqiqa`)
      : month === 0
      ? "Bu oygi bepul daqiqalar tugadi. Keyingi oyning 1-kunida yangilanadi."
      : "Bugungi bepul daqiqalar tugadi. Ertaga yangilanadi.";
    renderBar(me.edgeRemainingTodaySec, me.edgeDailyLimitSec);
  }

  accountEmail.textContent = signedIn ? me.email || res.localEmail || "" : "";
  authButton.hidden = false;
  authButton.disabled = false;
  authButton.textContent = signedIn ? "Çiqiş" : "Google bilan kiriş";
  upgradeLink.hidden = false;
  upgradeLink.textContent = premium ? "Qöşimça daqiqa oliş" : "Premium oliş";
  upgradeLink.dataset.mode = premium ? "minutes" : "";
  renderVoice();
}

async function loadAccount() {
  renderAccount(await send({ type: "OVOZCHI_ME" }));
}

upgradeLink.addEventListener("click", async (event) => {
  event.preventDefault();
  if (upgradeLink.dataset.busy) return;
  upgradeLink.dataset.busy = "1";
  showMessage("");
  upgradeLink.textContent = signedIn
    ? "Telegram bot oçilmoqda..."
    : "Google orqali kiriş...";
  // Kirish oynasi ochilsa popup yopilishi mumkin: ish fonda davom etadi.
  const res = await send({
    type: "OVOZCHI_OPEN_BOT",
    mode: upgradeLink.dataset.mode || "",
  });
  delete upgradeLink.dataset.busy;
  if (res && res.ok) {
    window.close();
    return;
  }
  await loadAccount();
  showMessage((res && res.error) || "Tölov botini oçib bölmadi.");
});

authButton.addEventListener("click", async () => {
  authButton.disabled = true;
  showMessage("");
  const res = await send({
    type: signedIn ? "OVOZCHI_SIGN_OUT" : "OVOZCHI_SIGN_IN",
  });
  await loadAccount();
  authButton.disabled = false;
  if (!res || res.ok === false) {
    showMessage((res && res.error) || "Kiriş yakunlanmadi.");
  }
});

// Versiya manifestdan olinadi, qo'lda yangilash shart emas.
byId("version").textContent = `v${chrome.runtime.getManifest().version}`;

loadNow().catch(() => {
  renderNow("YouTube'da istalgan videoni oçib, Ovozchi tugmasini bosing.");
});
loadSettings().then(loadHealth);
loadAccount();
