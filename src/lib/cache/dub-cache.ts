import { createHash, createHmac } from "node:crypto";
import { elevenLabsCacheTag, isElevenLabsConfigured } from "@/lib/dubbing/elevenlabs";
import type { TtsProvider } from "@/lib/dubbing/tts";

/**
 * Content-addressed cache of dubbed segments.
 *
 * Everything a client sends can steer the translation: the title, the
 * neighbouring sentences, the timing. So a result is shared only with requests
 * where all of that is the same (dubWindowKeys): a client that sends a fake
 * title or fake captions fills entries that nobody else will ever ask for.
 *
 * After a seek the neighbours differ. For that a person also finds the
 * sentences they heard before by text alone (dubPersonKey); nobody else can
 * read or fill those entries.
 *
 * Two tiers: a small in-memory cache per server instance, and Supabase
 * (Postgres table + private Storage bucket) when SUPABASE_URL and
 * SUPABASE_SERVICE_ROLE_KEY are set. See supabase/schema.sql.
 */

export interface CachedDub {
  textUz: string;
  audioDataUrl: string;
  provider: TtsProvider;
  /** Only used when writing, for debugging in the database. */
  voice?: string;
  originalText?: string;
  /** Where the audio already is in Storage: it is not uploaded again. */
  audioPath?: string;
}

export interface DubCacheStore {
  getMany(keys: string[]): Promise<Map<string, CachedDub>>;
  setMany(entries: Map<string, CachedDub>): Promise<void>;
}

// Bump a version when the translation prompt or that voice changes, to
// invalidate old entries: two speakers must not mix in one video.
const EDGE_CACHE_VERSION = "v4";
const NATURAL_CACHE_VERSION = "v4";

function versionOf(voice: string): string {
  if (voice.startsWith("edge")) return EDGE_CACHE_VERSION;
  return isElevenLabsConfigured()
    ? `${NATURAL_CACHE_VERSION}|${elevenLabsCacheTag(voice.endsWith("female") ? "female" : "male")}`
    : NATURAL_CACHE_VERSION;
}

/** Everything from the request that reaches the translation or the voice. */
export interface DubWindow {
  voice: string;
  title: string;
  before: string;
  after: string;
  /**
   * `domain` separates sentences translated with extra term rules (trading),
   * so those rules can change without touching the cache of other videos.
   */
  segments: Array<{ text: string; slotSeconds: number; domain?: string }>;
}

/** Shared keys, one per sentence of the window. */
export function dubWindowKeys(w: DubWindow): string[] {
  const all = JSON.stringify([
    versionOf(w.voice),
    w.voice,
    w.title,
    w.before,
    w.after,
    w.segments.map((s) => [s.text, s.slotSeconds.toFixed(1), s.domain ?? ""]),
  ]);
  return w.segments.map((_, i) =>
    createHash("sha256").update(`${i}|${all}`).digest("hex").slice(0, 40)
  );
}

/** One person's own copy of a sentence they heard in this video. */
export function dubPersonKey(
  subject: string,
  videoId: string,
  voice: string,
  originalText: string,
  domain = ""
): string {
  const secret =
    process.env.IP_HASH_SALT?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    "ovozchi";
  const text = originalText.replace(/\s+/g, " ").trim().toLowerCase();
  return createHmac("sha256", secret)
    .update(JSON.stringify(["person", versionOf(voice), subject, videoId, voice, text, domain]))
    .digest("hex")
    .slice(0, 40);
}

/**
 * A natural voice reading of one exact Uzbek text. The audio depends on nothing
 * else, so it is safe to share with everyone: a fake title or fake captions can
 * change which text is read, never how a text sounds. Only our own server
 * writes these entries, after making the audio itself.
 */
export function dubSpeechKey(
  voice: string,
  textUz: string,
  readings: Record<string, string> = {}
): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        "speech",
        versionOf(voice),
        voice,
        textUz.trim(),
        Object.entries(readings).sort(([a], [b]) => (a < b ? -1 : 1)),
      ])
    )
    .digest("hex")
    .slice(0, 40);
}

/**
 * Key used before 2026-12-30. It did not cover the title and the neighbours,
 * so anyone could have filled the entry: read it only for a sentence this
 * person has already heard, never for a first hearing, and never write it.
 */
export function legacyDubKey(voice: string, originalText: string, domain = ""): string {
  const text = originalText.replace(/\s+/g, " ").trim().toLowerCase();
  return createHash("sha256")
    .update(`v3|${voice}|${text}${domain ? `|${domain}` : ""}`)
    .digest("hex")
    .slice(0, 40);
}

class MemoryDubCacheStore implements DubCacheStore {
  private readonly entries = new Map<string, CachedDub>();

  constructor(private readonly maxEntries = 3000) {}

  async getMany(keys: string[]): Promise<Map<string, CachedDub>> {
    const found = new Map<string, CachedDub>();
    for (const key of keys) {
      const entry = this.entries.get(key);
      if (entry) {
        // refresh LRU position
        this.entries.delete(key);
        this.entries.set(key, entry);
        found.set(key, entry);
      }
    }
    return found;
  }

  async setMany(entries: Map<string, CachedDub>): Promise<void> {
    for (const [key, value] of entries) {
      this.entries.delete(key);
      this.entries.set(key, value);
    }
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (!oldest) break;
      this.entries.delete(oldest);
    }
  }
}

function extensionFromMime(mime: string): string {
  if (mime.includes("wav")) return "wav";
  if (mime.includes("ogg")) return "ogg";
  return "mp3";
}

function mimeFromPath(path: string): string {
  if (path.endsWith(".wav")) return "audio/wav";
  if (path.endsWith(".ogg")) return "audio/ogg";
  return "audio/mpeg";
}

// --- Supabase backend (plain REST, no extra dependency) ---

const SUPABASE_TABLE = "dub_segments";
const SUPABASE_BUCKET = "dub-audio";
const SUPABASE_READ_TIMEOUT_MS = 4000;
const SUPABASE_WRITE_TIMEOUT_MS = 15000;

class SupabaseDubCacheStore implements DubCacheStore {
  constructor(
    private readonly url: string,
    private readonly serviceKey: string
  ) {}

  private headers(extra: Record<string, string> = {}): Record<string, string> {
    // New-style secret keys (sb_secret_...) go only in the apikey header;
    // legacy service_role JWTs are also sent as a Bearer token.
    const isNewSecretKey = this.serviceKey.startsWith("sb_");
    return {
      apikey: this.serviceKey,
      ...(isNewSecretKey ? {} : { Authorization: `Bearer ${this.serviceKey}` }),
      ...extra,
    };
  }

  async getMany(keys: string[]): Promise<Map<string, CachedDub>> {
    const found = new Map<string, CachedDub>();
    if (!keys.length) return found;

    // Keys are hex hashes, safe to put in the filter as is.
    const query = new URLSearchParams({
      select: "key,text_uz,provider,audio_path",
      key: `in.(${keys.join(",")})`,
    });
    const res = await fetch(`${this.url}/rest/v1/${SUPABASE_TABLE}?${query}`, {
      headers: this.headers(),
      cache: "no-store",
      signal: AbortSignal.timeout(SUPABASE_READ_TIMEOUT_MS),
    });
    if (!res.ok) {
      throw new Error(`Supabase select failed (${res.status})`);
    }
    const rows = (await res.json()) as Array<{
      key: string;
      text_uz: string;
      provider: TtsProvider;
      audio_path: string;
    }>;

    await Promise.all(
      rows.map(async (row) => {
        try {
          const audioRes = await fetch(
            `${this.url}/storage/v1/object/authenticated/${SUPABASE_BUCKET}/${row.audio_path}`,
            {
              headers: this.headers(),
              cache: "no-store",
              signal: AbortSignal.timeout(SUPABASE_READ_TIMEOUT_MS),
            }
          );
          if (!audioRes.ok) return;
          const bytes = Buffer.from(await audioRes.arrayBuffer());
          if (!bytes.byteLength) return;
          found.set(row.key, {
            textUz: row.text_uz,
            provider: row.provider,
            audioPath: row.audio_path,
            audioDataUrl: `data:${mimeFromPath(row.audio_path)};base64,${bytes.toString("base64")}`,
          });
        } catch {
          // treat as a cache miss
        }
      })
    );
    return found;
  }

  async setMany(entries: Map<string, CachedDub>): Promise<void> {
    const rows: Array<Record<string, string>> = [];

    await Promise.all(
      [...entries].map(async ([key, value]) => {
        const row = (path: string) => ({
          key,
          voice: value.voice ?? "",
          text_original: value.originalText ?? "",
          text_uz: value.textUz,
          provider: value.provider,
          audio_path: path,
        });
        if (value.audioPath) {
          rows.push(row(value.audioPath));
          return;
        }
        const [header, base64 = ""] = value.audioDataUrl.split(",");
        if (!base64) return;
        const mime = /^data:([^;]+)/.exec(header)?.[1] || "audio/mpeg";
        const path = `${key.slice(0, 2)}/${key}.${extensionFromMime(mime)}`;
        const upload = await fetch(
          `${this.url}/storage/v1/object/${SUPABASE_BUCKET}/${path}`,
          {
            method: "POST",
            headers: this.headers({
              "Content-Type": mime === "audio/mp3" ? "audio/mpeg" : mime,
              "x-upsert": "true",
            }),
            body: Buffer.from(base64, "base64"),
            signal: AbortSignal.timeout(SUPABASE_WRITE_TIMEOUT_MS),
          }
        );
        if (!upload.ok) {
          console.warn(`[ovozchi-cache] audio upload failed (${upload.status})`);
          return;
        }
        value.audioPath = path;
        rows.push(row(path));
      })
    );

    if (!rows.length) return;
    const res = await fetch(`${this.url}/rest/v1/${SUPABASE_TABLE}`, {
      method: "POST",
      headers: this.headers({
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      }),
      body: JSON.stringify(rows),
      signal: AbortSignal.timeout(SUPABASE_WRITE_TIMEOUT_MS),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Supabase upsert failed (${res.status}): ${text.slice(0, 200)}`);
    }
  }
}

/** Memory first, then Supabase; Supabase hits are copied into memory. */
class TieredDubCacheStore implements DubCacheStore {
  constructor(
    private readonly memory: DubCacheStore,
    private readonly remote: DubCacheStore
  ) {}

  async getMany(keys: string[]): Promise<Map<string, CachedDub>> {
    const found = await this.memory.getMany(keys);
    const missing = keys.filter((k) => !found.has(k));
    if (!missing.length) return found;

    try {
      const remoteHits = await this.remote.getMany(missing);
      if (remoteHits.size) {
        await this.memory.setMany(remoteHits);
        for (const [k, v] of remoteHits) found.set(k, v);
      }
    } catch (err) {
      console.warn("[ovozchi-cache] Supabase read failed:", err);
    }
    return found;
  }

  async setMany(entries: Map<string, CachedDub>): Promise<void> {
    await this.memory.setMany(entries);
    await this.remote.setMany(entries);
  }
}

let store: DubCacheStore | null = null;

export function getDubCacheStore(): DubCacheStore {
  if (store) return store;

  const memory = new MemoryDubCacheStore();
  const url = process.env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  store =
    url && key
      ? new TieredDubCacheStore(memory, new SupabaseDubCacheStore(url, key))
      : memory;
  return store;
}

/** Whether results are kept in a persistent store (for the health check). */
export function isPersistentCacheEnabled(): boolean {
  return Boolean(
    process.env.SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}
