// VoiceLab ba'zan so'zlar orasida uzoq to'xtaydi va bu ovozni sun'iy
// ko'rsatadi. Bu funksiya WAV ichidagi uzun to'xtashlarni qisqartiradi;
// so'zlarning o'zi (balandlik, tezlik, ohang) o'zgarmaydi.
//
// Plain ESM JavaScript so the scripts in marketing/ and scripts/ can use it too.

const FRAME_SEC = 0.01;
/** Gap ichidagi eng uzun to'xtash. */
const MAX_PAUSE_SEC = 0.22;
const LEAD_SEC = 0.04;
const TAIL_SEC = 0.12;
const FADE_SEC = 0.008;
/** Eng baland kadrga nisbatan jimlik chegarasi (taxminan -26 dB). */
const SILENCE_RATIO = 0.05;

/** @param {Buffer} wav */
export function readPcm16Mono(wav) {
  if (wav.length < 44 || wav.toString("latin1", 0, 4) !== "RIFF" || wav.toString("latin1", 8, 12) !== "WAVE") return null;
  let rate = 0;
  for (let at = 12; at + 8 <= wav.length; ) {
    const id = wav.toString("latin1", at, at + 4);
    const size = wav.readUInt32LE(at + 4);
    const body = at + 8;
    if (id === "fmt ") {
      if (body + 16 > wav.length) return null;
      const pcm16Mono = wav.readUInt16LE(body) === 1 && wav.readUInt16LE(body + 2) === 1 && wav.readUInt16LE(body + 14) === 16;
      if (!pcm16Mono) return null;
      rate = wav.readUInt32LE(body + 4);
    } else if (id === "data") {
      if (!rate) return null;
      // Oqim bilan yozilgan fayllarda hajm noto'g'ri (0 yoki 0xFFFFFFFF) bo'ladi.
      const end = size && body + size <= wav.length ? body + size : wav.length;
      const samples = new Int16Array(Math.floor((end - body) / 2));
      for (let i = 0; i < samples.length; i++) samples[i] = wav.readInt16LE(body + i * 2);
      return { rate, samples };
    }
    at = body + size + (size % 2);
  }
  return null;
}

/** @param {Int16Array} samples @param {number} rate */
function writePcm16Mono(samples, rate) {
  const out = Buffer.alloc(44 + samples.length * 2);
  out.write("RIFF", 0, "latin1");
  out.writeUInt32LE(36 + samples.length * 2, 4);
  out.write("WAVEfmt ", 8, "latin1");
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(rate, 24);
  out.writeUInt32LE(rate * 2, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write("data", 36, "latin1");
  out.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) out.writeInt16LE(samples[i], 44 + i * 2);
  return out;
}

/**
 * Uzun to'xtashlarni qisqartiradi. Fayl 16-bitli mono WAV bo'lmasa yoki
 * unda ovoz topilmasa, o'zgarishsiz qaytaradi.
 * @param {Buffer} wav
 * @returns {Buffer}
 */
export function tightenPauses(wav) {
  const pcm = readPcm16Mono(wav);
  if (!pcm) return wav;
  const { rate, samples } = pcm;
  const frame = Math.round(rate * FRAME_SEC);
  const count = Math.floor(samples.length / frame);
  const levels = new Float64Array(count);
  let loudest = 0;
  for (let f = 0; f < count; f++) {
    let sum = 0;
    for (let i = f * frame; i < (f + 1) * frame; i++) sum += samples[i] * samples[i];
    levels[f] = Math.sqrt(sum / frame);
    loudest = Math.max(loudest, levels[f]);
  }
  if (!loudest) return wav;
  const isQuiet = (/** @type {number} */ f) => levels[f] < loudest * SILENCE_RATIO;

  /** @type {Array<[number, number]>} qoldiriladigan bo'laklar */
  const keep = [];
  let from = 0;
  for (let f = 0; f < count; ) {
    if (!isQuiet(f)) {
      f++;
      continue;
    }
    let end = f;
    while (end < count && isQuiet(end)) end++;
    const start = f * frame;
    const stop = end === count ? samples.length : end * frame;
    const atStart = f === 0;
    const atEnd = end === count;
    const allowed = Math.round(rate * (atStart ? LEAD_SEC : atEnd ? TAIL_SEC : MAX_PAUSE_SEC));
    if (stop - start > allowed) {
      // O'rtadan kesamiz: so'z oxiri va keyingi so'z boshi tegilmay qoladi.
      const head = atStart ? 0 : atEnd ? allowed : Math.floor(allowed / 2);
      if (!atStart) keep.push([from, start + head]);
      from = stop - (allowed - head);
    }
    f = end;
  }
  if (from < samples.length) keep.push([from, samples.length]);

  const total = keep.reduce((sum, [a, b]) => sum + b - a, 0);
  if (total === samples.length) return wav;
  const out = new Int16Array(total);
  const fade = Math.round(rate * FADE_SEC);
  let at = 0;
  for (const [a, b] of keep) {
    const n = Math.min(fade, Math.floor((b - a) / 2));
    for (let i = a; i < b; i++) {
      const gain = Math.min(1, (i - a + 1) / n, (b - i) / n);
      out[at++] = Math.round(samples[i] * gain);
    }
  }
  return writePcm16Mono(out, rate);
}
