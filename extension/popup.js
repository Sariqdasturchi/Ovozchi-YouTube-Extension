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
