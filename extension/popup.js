const statusEl = document.getElementById("status");
const voiceSelect = document.getElementById("voice-select");
const duckingInput = document.getElementById("ducking");
const duckingValueEl = document.getElementById("ducking-value");

const DEFAULT_VOICE = "edge-male";

function fallbackVoice(voice) {
  return String(voice || "").endsWith("female") ? "edge-female" : "edge-male";
}

chrome.storage.sync.get(
  { duckingVolume: 0.15, selectedVoice: DEFAULT_VOICE },
  ({ duckingVolume, selectedVoice }) => {
    const pct = Math.round(Number(duckingVolume) * 100);
    duckingInput.value = String(pct);
    duckingValueEl.textContent = `${pct}%`;
    voiceSelect.value = selectedVoice || DEFAULT_VOICE;
    if (!voiceSelect.value) voiceSelect.value = DEFAULT_VOICE;
  }
);

voiceSelect.addEventListener("change", () => {
  chrome.storage.sync.set({ selectedVoice: voiceSelect.value });
});

duckingInput.addEventListener("input", () => {
  const pct = Number(duckingInput.value);
  duckingValueEl.textContent = `${pct}%`;
  chrome.storage.sync.set({ duckingVolume: pct / 100 });
});

chrome.runtime.sendMessage({ type: "OVOZCHI_HEALTH" }, (res) => {
  if (!res || !res.ok) {
    statusEl.textContent = "Server oflayn";
    return;
  }

  statusEl.textContent = "Server faol";
  statusEl.classList.add("online");

  // Disable voices the server cannot provide, and move the user off them.
  const voices = (res.data && res.data.voices) || {};
  for (const option of voiceSelect.options) {
    if (voices[option.value] === false) {
      option.disabled = true;
      option.textContent = `${option.textContent} — tez kunda`;
    }
  }
  const selected = voiceSelect.options[voiceSelect.selectedIndex];
  if (selected && selected.disabled) {
    voiceSelect.value = fallbackVoice(selected.value);
    chrome.storage.sync.set({ selectedVoice: voiceSelect.value });
  }
});

// --- Tarif va kirish ---

const planBadge = document.getElementById("plan-badge");
const quotaText = document.getElementById("quota-text");
const accountEmail = document.getElementById("account-email");
const authButton = document.getElementById("auth-button");
const upgradeLink = document.getElementById("upgrade-link");
let signedIn = false;

function minutes(seconds) {
  return Math.max(0, Math.floor(Number(seconds || 0) / 60));
}

function renderAccount(res) {
  if (!res || !res.ok || !res.data) {
    quotaText.textContent = "Tarif ma'lumotini olib bo'lmadi.";
    authButton.hidden = true;
    return;
  }
  const me = res.data;
  signedIn = Boolean(me.signedIn);
  const premium = me.plan === "premium";

  planBadge.textContent = premium ? "Premium" : "Bepul";
  planBadge.classList.toggle("premium", premium);

  if (!me.enforced) {
    quotaText.textContent = "Beta: hozircha limit yo'q.";
  } else if (premium) {
    const until = me.premiumUntil
      ? new Date(me.premiumUntil).toLocaleDateString("uz-UZ")
      : "";
    quotaText.textContent =
      `Tabiiy ovoz: ${minutes(me.naturalRemainingSec)} daqiqa qoldi` +
      (me.extraSec ? ` (paket: ${minutes(me.extraSec)})` : "") +
      `. Edge bugun: ${minutes(me.edgeRemainingTodaySec)} daqiqa.` +
      (until ? ` ${until} gacha.` : "");
  } else {
    quotaText.textContent =
      `Bugun ${minutes(me.edgeRemainingTodaySec)} / ` +
      `${minutes(me.edgeDailyLimitSec)} daqiqa qoldi (Edge ovozi).`;
  }

  accountEmail.textContent = signedIn ? me.email || res.localEmail || "" : "";
  authButton.hidden = false;
  authButton.disabled = false;
  authButton.textContent = signedIn ? "Chiqish" : "Google bilan kirish";
  upgradeLink.hidden = false;
  upgradeLink.textContent = premium
    ? "Daqiqangiz tugadimi? Daqiqa olish →"
    : "Premium: tabiiy ovoz →";
  upgradeLink.dataset.mode = premium ? "minutes" : "";
}

upgradeLink.addEventListener("click", (event) => {
  event.preventDefault();
  if (upgradeLink.dataset.busy) return;
  upgradeLink.dataset.busy = "1";
  const label = upgradeLink.textContent;
  upgradeLink.textContent = signedIn ? "Telegram bot ochilmoqda..." : "Google orqali kirish...";
  // Kirish oynasi ochilsa popup yopilishi mumkin: ish fonda davom etadi.
  chrome.runtime.sendMessage({ type: "OVOZCHI_OPEN_BOT", mode: upgradeLink.dataset.mode || "" }, (res) => {
    delete upgradeLink.dataset.busy;
    upgradeLink.textContent = label;
    if (res && res.ok) {
      window.close();
      return;
    }
    quotaText.textContent = (res && res.error) || "To'lov botini ochib bo'lmadi.";
    loadAccount();
  });
});

function loadAccount() {
  chrome.runtime.sendMessage({ type: "OVOZCHI_ME" }, renderAccount);
}

authButton.addEventListener("click", () => {
  authButton.disabled = true;
  const type = signedIn ? "OVOZCHI_SIGN_OUT" : "OVOZCHI_SIGN_IN";
  chrome.runtime.sendMessage({ type }, (res) => {
    if (res && res.ok === false && res.error) {
      quotaText.textContent = res.error;
    }
    loadAccount();
  });
});

loadAccount();

// Versiya manifestdan olinadi, qo'lda yangilash shart emas.
const versionEl = document.getElementById("version");
if (versionEl) versionEl.textContent = `v${chrome.runtime.getManifest().version}`;
