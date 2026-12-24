import { createHash } from "node:crypto";
import type { TtsProvider } from "@/lib/dubbing/tts";

/**
 * Content-addressed cache of dubbed segments.
 *
 * The key is a hash of (voice + original text), not of the video id, so a
 * client that sends fake captions can only ever fill entries for its own
 * fake text: it cannot change what other users hear for a real video.
 * The same sentence in any video is translated and voiced only once.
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
}

export interface DubCacheStore {
  getMany(keys: string[]): Promise<Map<string, CachedDub>>;
  setMany(entries: Map<string, CachedDub>): Promise<void>;
}

/** Bump when the translation prompt or voices change, to invalidate old entries. */
const CACHE_VERSION = "v2";
// Edge audio made before 2026-12-24 may mispronounce "buni", "chunki" and
// similar words. Remaking it is free, unlike the natural (VoiceLab) voices.
const EDGE_CACHE_VERSION = "v3";
// The natural male voice changed on 2026-12-24. Old entries would mix two
// different speakers in one video.
const NATURAL_MALE_CACHE_VERSION = "v3";

export function dubCacheKey(voice: string, originalText: string): string {
  const normalized = originalText.replace(/\s+/g, " ").trim().toLowerCase();
  const version = voice.startsWith("edge")
    ? EDGE_CACHE_VERSION
    : voice === "voicelab-male"
      ? NATURAL_MALE_CACHE_VERSION
      : CACHE_VERSION;
  return createHash("sha256")
    .update(`${version}|${voice}|${normalized}`)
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
        rows.push({
          key,
          voice: value.voice ?? "",
          text_original: value.originalText ?? "",
          text_uz: value.textUz,
          provider: value.provider,
          audio_path: path,
        });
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
