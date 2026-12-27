// Haqiqiy prompt va ovoz bilan kichik sinov: atamalar saqlanadimi, gaplar
// vaqtiga sig'adimi, tezlik bir xilmi. Kalitlar muhitdan olinadi.
//   npx esbuild scripts/dub-sinov.ts --bundle --platform=node --format=esm \
//     --packages=external --alias:@=./src --outfile=<fayl>.mjs
//   node --env-file=.env.local <fayl>.mjs <natija papkasi>
import fs from "node:fs";
import path from "node:path";
import { translateSegmentsToUzbek } from "@/lib/dubbing/translate";
import { synthesizeUzbekSpeech } from "@/lib/dubbing/tts";

const CLIPS: Array<{ name: string; title: string; audio?: boolean; lines: Array<[number, string]> }> = [
  {
    name: "treyding",
    title: "ICT Market Maker Model - MMXM (Proof the market is coded)",
    audio: true,
    lines: [
      [6.2, "So the first thing we want to see is price sweeping the sell side liquidity below these equal lows."],
      [5.4, "After that sweep we need displacement, a strong move that leaves a fair value gap behind."],
      [6.8, "and once we get the market structure shift on the five minute time frame, that's our confirmation that the bias is bullish"],
      [5.0, "I'm going to place my entry at the order block with my stop loss below the swing low."],
      [4.6, "Our target is the buy side liquidity resting above the previous day high."],
      [6.5, "If price trades into premium, above equilibrium, I'm not interested in buying, I want to be a seller there."],
      [4.4, "Don't worry if you don't understand all of this yet, we'll go step by step."],
      [5.8, "the fair valley gap and the breaker block line up inside the kill zone so that's a high probability setup"],
    ],
  },
  {
    name: "fan",
    title: "How nuclear energy actually works",
    lines: [
      [5.5, "Nuclear energy is released when the nucleus of an atom splits into two smaller parts."],
      [5.0, "Gravity pulls the gas together until the pressure and temperature become extremely high."],
      [5.2, "High blood pressure can damage the heart and the kidneys over many years."],
      [5.0, "The value of this discovery was not understood in order to avoid panic."],
    ],
  },
  {
    name: "marketing",
    title: "Facebook Ads for beginners",
    lines: [
      [5.0, "Your conversion rate depends on the landing page much more than on the ad itself."],
      [5.4, "Start with a small budget, check the click-through rate, and only then scale the campaign."],
      [4.8, "People don't buy a product, they buy a solution to their problem."],
    ],
  },
  {
    name: "it",
    title: "React hooks tutorial",
    lines: [
      [5.0, "We call the useState hook inside the component and pass the initial value."],
      [5.2, "Then we deploy the Docker container and check the logs in the terminal."],
    ],
  },
];

const out = process.argv[2] ?? "sinov";
fs.mkdirSync(out, { recursive: true });

function seconds(dataUrl: string): number {
  const bytes = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
  return dataUrl.startsWith("data:audio/wav") ? (bytes.length - 44) / 48_000 : (bytes.length * 8) / 48_000;
}

for (const clip of CLIPS) {
  let at = 0;
  const segments = clip.lines.map(([len, text]) => {
    const seg = { start: at, end: at + len, text };
    at += len + 0.3;
    return seg;
  });
  const t0 = Date.now();
  const result = await translateSegmentsToUzbek(segments, clip.title);
  console.log(`\n## ${clip.name} (${Date.now() - t0} ms, ${result.length}/${segments.length})`);
  for (const [i, seg] of result.entries()) {
    const extra = (seg as { readings?: Record<string, string> }).readings;
    let pace = "";
    if (clip.audio) {
      const { audioDataUrl } = await synthesizeUzbekSpeech(seg.textUz, "edge-male", seg.end - seg.start, extra);
      const spoken = seconds(audioDataUrl);
      pace = ` | slot ${(seg.end - seg.start).toFixed(1)}s ovoz ${spoken.toFixed(1)}s ${(seg.textUz.length / spoken).toFixed(1)} b/s`;
      fs.writeFileSync(path.join(out, `${clip.name}-${i + 1}.mp3`), Buffer.from(audioDataUrl.split(",")[1], "base64"));
    }
    console.log(`${i + 1}. ${seg.textUz}${pace}${extra && Object.keys(extra).length ? ` | read ${JSON.stringify(extra)}` : ""}`);
  }
}
