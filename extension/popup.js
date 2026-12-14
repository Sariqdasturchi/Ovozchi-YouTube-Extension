const statusEl = document.getElementById("status");
const voiceSelect = document.getElementById("voice-select");
const duckingInput = document.getElementById("ducking");
const duckingValueEl = document.getElementById("ducking-value");

chrome.storage.sync.get(
  { duckingVolume: 0.15, selectedVoice: "elevenlabs-male" },
  ({ duckingVolume, selectedVoice }) => {
    const pct = Math.round(Number(duckingVolume) * 100);
    duckingInput.value = String(pct);
    duckingValueEl.textContent = `${pct}%`;
    voiceSelect.value = selectedVoice || "elevenlabs-male";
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
  if (res && res.ok) {
    statusEl.textContent = "Server faol";
    statusEl.classList.add("online");
  } else {
    statusEl.textContent = "Server oflayn";
  }
});
