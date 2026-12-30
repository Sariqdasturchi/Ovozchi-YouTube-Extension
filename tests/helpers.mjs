// Soxta Gemini, Supabase va Edge TTS bilan haqiqiy server kodini yuritadi:
// tarmoq ham, kalit ham kerak emas.
import http from "node:http";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { build } from "esbuild";

const root = path.resolve(import.meta.dirname, "..");

export function listen(handler) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const chunks = [];
      req.on("data", (c) => chunks.push(c));
      req.on("end", () => handler(req, res, Buffer.concat(chunks).toString()));
    });
    server.listen(0, "127.0.0.1", () =>
      resolve({
        url: `http://127.0.0.1:${server.address().port}`,
        close: () => {
          server.closeAllConnections();
          server.close();
        },
      })
    );
  });
}

export function json(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

const STUBS = {
  // `after` needs a running Next server; here it just runs the callback.
  "next/server": `
    export { NextRequest } from "next/dist/server/web/spec-extension/request.js";
    export { NextResponse } from "next/dist/server/web/spec-extension/response.js";
    export const after = (cb) => { globalThis.__after.push(Promise.resolve().then(cb)); };`,
  // globalThis.__edge(text) decides what the voice service does.
  "msedge-tts": `
    import { Readable } from "node:stream";
    export const OUTPUT_FORMAT = {};
    export class MsEdgeTTS {
      async setMetadata() {}
      toStream(text) {
        const s = new Readable({ read() {} });
        Promise.resolve().then(() => globalThis.__edge(text)).then(
          (b) => { if (b !== "hang") { if (b) s.push(b); s.push(null); } },
          (e) => s.destroy(e)
        );
        return { audioStream: s };
      }
      close() {}
    }`,
};

/** Bundles a file of the server and imports it as a fresh module. */
export async function load(entry) {
  const outfile = path.join(mkdtempSync(path.join(tmpdir(), "ovz-")), "m.mjs");
  await build({
    entryPoints: [path.join(root, entry)],
    outfile,
    bundle: true,
    platform: "node",
    format: "esm",
    logLevel: "error",
    alias: { "@": path.join(root, "src") },
    banner: {
      js: `import{createRequire as __cr}from"node:module";import{fileURLToPath as __fp}from"node:url";const require=__cr(import.meta.url);const __filename=__fp(import.meta.url);const __dirname=__filename;`,
    },
    plugins: [
      {
        name: "stubs",
        setup(b) {
          for (const name of Object.keys(STUBS)) {
            const filter = new RegExp(`^${name}$`);
            b.onResolve({ filter }, () => ({ path: name, namespace: "stub" }));
          }
          b.onLoad({ filter: /.*/, namespace: "stub" }, ({ path: p }) => ({
            contents: STUBS[p],
            resolveDir: root,
          }));
        },
      },
    ],
  });
  return import(outfile);
}

/** The sentences Gemini was asked to translate in this request. */
export function askedSegments(body) {
  const prompt = JSON.parse(body).contents[0].parts[0].text;
  return JSON.parse(prompt.slice(prompt.lastIndexOf("\n[{") + 1));
}

export const geminiAnswer = (items) => ({
  candidates: [
    { content: { role: "model", parts: [{ text: JSON.stringify(items) }] }, finishReason: "STOP" },
  ],
});
