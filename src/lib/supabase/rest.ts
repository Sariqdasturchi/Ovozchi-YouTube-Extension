/**
 * Minimal Supabase REST helpers (server only, service role key).
 * Used by the billing/quota code; the dub cache has its own client.
 */

const REQUEST_TIMEOUT_MS = 5000;

export function getSupabaseServerConfig(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return { url, key };
}

function serviceHeaders(key: string): Record<string, string> {
  // New "sb_secret_..." keys go only in apikey; legacy JWT keys also as Bearer.
  return {
    apikey: key,
    ...(key.startsWith("sb_") ? {} : { Authorization: `Bearer ${key}` }),
    "Content-Type": "application/json",
  };
}

/** Calls a Postgres function through PostgREST (/rest/v1/rpc/<name>). */
export async function supabaseRpc<T>(
  name: string,
  args: Record<string, unknown>
): Promise<T> {
  const config = getSupabaseServerConfig();
  if (!config) throw new Error("Supabase is not configured");

  const res = await fetch(`${config.url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: serviceHeaders(config.key),
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`rpc ${name} failed (${res.status}): ${text.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

/** Inserts one row; returns nothing. */
export async function supabaseInsert(
  table: string,
  row: Record<string, unknown>
): Promise<void> {
  const config = getSupabaseServerConfig();
  if (!config) throw new Error("Supabase is not configured");
  const res = await fetch(`${config.url}/rest/v1/${table}`, {
    method: "POST",
    headers: { ...serviceHeaders(config.key), Prefer: "return=minimal" },
    body: JSON.stringify(row),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`insert ${table} failed (${res.status}): ${text.slice(0, 200)}`);
  }
}

export interface SupabaseUser {
  id: string;
  email: string | null;
}

/**
 * Checks a user's access token with Supabase Auth (GET /auth/v1/user).
 * Results are cached briefly so each dub batch does not hit Auth.
 */
const userCache = new Map<string, { user: SupabaseUser | null; until: number }>();
const USER_CACHE_MS = 60_000;

export async function getUserFromAccessToken(
  accessToken: string
): Promise<SupabaseUser | null> {
  const config = getSupabaseServerConfig();
  if (!config || !accessToken) return null;

  const now = Date.now();
  const cached = userCache.get(accessToken);
  if (cached && cached.until > now) return cached.user;
  if (userCache.size > 2000) {
    for (const [k, v] of userCache) if (v.until <= now) userCache.delete(k);
  }

  let user: SupabaseUser | null = null;
  try {
    const res = await fetch(`${config.url}/auth/v1/user`, {
      headers: { apikey: config.key, Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as { id?: string; email?: string };
      if (data.id) user = { id: data.id, email: data.email ?? null };
    } else if (res.status >= 500) {
      // Auth is down: do not cache, treat as signed out for this request.
      return null;
    }
  } catch {
    return null;
  }
  userCache.set(accessToken, { user, until: now + USER_CACHE_MS });
  return user;
}

/**
 * Deletes the account for good. Rows in profiles, payments and tg_links go
 * with it (on delete cascade); usage_daily has no foreign key, so it is
 * cleaned separately and a failure there does not undo the deletion.
 */
export async function deleteUserAccount(userId: string, accessToken: string): Promise<void> {
  const config = getSupabaseServerConfig();
  if (!config) throw new Error("Supabase is not configured");
  const id = encodeURIComponent(userId);
  const res = await fetch(`${config.url}/auth/v1/admin/users/${id}`, {
    method: "DELETE",
    headers: serviceHeaders(config.key),
    body: JSON.stringify({ should_soft_delete: false }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS * 2),
    cache: "no-store",
  });
  // 404: already deleted, e.g. the first answer was lost on the way.
  if (!res.ok && res.status !== 404) {
    const text = await res.text().catch(() => "");
    throw new Error(`user delete failed (${res.status}): ${text.slice(0, 200)}`);
  }
  userCache.delete(accessToken);

  try {
    const usage = await fetch(`${config.url}/rest/v1/usage_daily?subject=eq.u:${id}`, {
      method: "DELETE",
      headers: { ...serviceHeaders(config.key), Prefer: "return=minimal" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!usage.ok) throw new Error(`HTTP ${usage.status}`);
  } catch (err) {
    console.warn("[ovozchi-account] usage cleanup failed:", err);
  }
}
