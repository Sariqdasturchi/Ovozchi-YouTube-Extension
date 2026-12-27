// VoiceLab siqilmagan WAV qaytaradi: 48 KB/soniya. MP3 olti baravar yengil,
// bir gap esa keshdan qayta-qayta yuborilgani uchun trafik xarajati shunga teng
// kamayadi. Nutq uchun 64 kbit/s mono yetarli.

import { Mp3Encoder } from "@breezystack/lamejs";
import { readPcm16Mono } from "./tighten-pauses.mjs";

const KBPS = 64;
/** MP3 kadri; lamejs shu bo'lakda tez ishlaydi. */
const BLOCK = 1152;

/**
 * @param {Buffer} wav
 * @returns {Buffer | null} 16 bitli mono WAV bo'lmasa null
 */
export function wavToMp3(wav) {
  const pcm = readPcm16Mono(wav);
  if (!pcm?.samples.length) return null;
  const encoder = new Mp3Encoder(1, pcm.rate, KBPS);
  const chunks = [];
  for (let at = 0; at < pcm.samples.length; at += BLOCK) {
    chunks.push(Buffer.from(encoder.encodeBuffer(pcm.samples.subarray(at, at + BLOCK))));
  }
  chunks.push(Buffer.from(encoder.flush()));
  return Buffer.concat(chunks);
}
