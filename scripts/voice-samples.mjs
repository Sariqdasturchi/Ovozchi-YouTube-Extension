// Generates the same Uzbek sentences with every configured TTS provider,
// so voices can be compared by ear.
//
//   node --env-file=.env.local scripts/voice-samples.mjs
//
// Output: voice-samples/<provider>-<n>.(mp3|wav)
// VoiceLab files are made in three spellings (ascii o', modifier oʻ, cyrillic);
// set VOICELAB_TEXT_STYLE in .env.local to the one that sounds best.

import { mkdir, writeFile } from "node:fs/promises";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { prepareUzbekSpeechText } from "../src/lib/dubbing/speech-text.mjs";

const SENTENCES = [
  "Assalomu alaykum! Bugun biz React kutubxonasi bilan tanishamiz.",
  "Komponent — bu interfeysning qayta ishlatiladigan kichik bo'lagi.",
  "useState hook yordamida komponent ichida holatni saqlashimiz mumkin.",
  "To'g'ri ma'lumot olish uchun o'zgaruvchini e'tibor bilan yozing: const firstName = user.firstName.",
];
const OUT = "voice-samples";
await mkdir(OUT, { recursive: true });

async function save(name, bytes) {
  await writeFile(`${OUT}/${name}`, bytes);
  console.log("  ✓", `${OUT}/${name}`, `${Math.round(bytes.length / 1024)} KB`);
}

async function edge(voice, text) {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const { audioStream } = tts.toStream(text);
  const chunks = [];
  await new Promise((resolve, reject) => {
    audioStream.on("data", (c) => chunks.push(Buffer.from(c)));
    audioStream.on("end", resolve);
    audioStream.on("error", reject);
  });
  tts.close();
  return Buffer.concat(chunks);
}

const VL_KEY = process.env.VOICELAB_API_KEY || process.env.AISHA_API_KEY;

async function voicelabVoices() {
  const res = await fetch("https://api.voicelab.uz/v1/voices?language=uz", {
    headers: { Authorization: `Bearer ${VL_KEY}` },
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`VoiceLab voices ${res.status}: ${body.slice(0, 200)}`);
  const data = JSON.parse(body);
  return Array.isArray(data) ? data : data.voices || data.data || data.items || [];
}

async function voicelab(voiceId, text) {
  const res = await fetch("https://api.voicelab.uz/v1/tts", {
    method: "POST",
    headers: { Authorization: `Bearer ${VL_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ text, voice_id: voiceId, language: "uz", speed: 1 }),
  });
  if (res.status !== 200) throw new Error(`VoiceLab ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return Buffer.from(await res.arrayBuffer());
}

async function run(label, fn) {
  console.log(`\n${label}`);
  for (let i = 0; i < SENTENCES.length; i++) {
    try {
      await fn(SENTENCES[i], i + 1);
    } catch (err) {
      console.log("  ✗", err.message);
      return;
    }
  }
}

await run("Edge TTS (Sardor)", async (t, n) =>
  save(`edge-sardor-${n}.mp3`, await edge("uz-UZ-SardorNeural", prepareUzbekSpeechText(t)))
);
await run("Edge TTS (Madina)", async (t, n) =>
  save(`edge-madina-${n}.mp3`, await edge("uz-UZ-MadinaNeural", prepareUzbekSpeechText(t)))
);

if (VL_KEY) {
  try {
    const voices = await voicelabVoices();
    console.log("\nVoiceLab o'zbekcha ovozlari (voice_id — nomi):");
    for (const v of voices) {
      console.log(`  ${v.voice_id || v.id} — ${v.name} (${v.gender || v.labels?.gender || "?"})`);
    }
    // One male and one female voice (from .env.local or the first of each),
    // each read in three spellings, to hear which one VoiceLab reads best.
    const pick = (gender, envId) =>
      voices.find((v) => (v.voice_id || v.id) === envId) ||
      voices.find((v) => (v.gender || v.labels?.gender) === gender);
    const chosen = [
      pick("male", process.env.VOICELAB_VOICE_MALE),
      pick("female", process.env.VOICELAB_VOICE_FEMALE),
    ].filter(Boolean);
    for (const v of chosen) {
      const id = v.voice_id || v.id;
      const name = String(v.name || id).replace(/\W+/g, "_");
      for (const style of ["ascii", "modifier", "cyrillic"]) {
        await run(`VoiceLab ${v.name} / ${style}`, async (t, n) =>
          save(
            `voicelab-${name}-${style}-${n}.wav`,
            await voicelab(id, prepareUzbekSpeechText(t, style))
          )
        );
      }
    }
  } catch (err) {
    console.log("\nVoiceLab ✗", err.message);
  }
} else {
  console.log("\nVoiceLab: VOICELAB_API_KEY yo'q, o'tkazib yuborildi");
}

console.log("\nTayyor. voice-samples/ papkasidagi fayllarni tinglab solishtiring.");
