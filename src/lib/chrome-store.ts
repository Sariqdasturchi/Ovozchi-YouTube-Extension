import { cacheLife } from "next/cache";
import { CHROME_WEB_STORE_URL } from "@/lib/constants";

const TIMEOUT_MS = 8000;
/** Do'kon sahifasidagi ma'lumotlar ro'yxatida foydalanuvchilar soni turgan o'rin. */
const USERS_INDEX = 14;

/**
 * Do'konning ochiq API'si yo'q, son sahifa ichidagi ma'lumotdan olinadi.
 * Sahifa tuzilishi o'zgarsa: null.
 */
export function parseStoreUsers(html: string, extensionId: string): number | null {
  const block = /key: 'ds:0'[\s\S]*?data:(\[[\s\S]*?\]), sideChannel:/.exec(html)?.[1];
  if (!block) return null;
  try {
    const item = (JSON.parse(block) as unknown[][])[0];
    const users = item?.[0] === extensionId ? item[USERS_INDEX] : null;
    return Number.isInteger(users) && (users as number) > 0 ? (users as number) : null;
  } catch {
    return null;
  }
}

/** Soatda bir yangilanadi. Xatoda otadi: xato javob keshda qolib ketmaydi. */
async function fetchStoreUsers(): Promise<number> {
  "use cache";
  cacheLife("hours");
  const id = /[a-p]{32}/.exec(CHROME_WEB_STORE_URL)?.[0];
  if (!id) throw new Error("no extension id");
  const res = await fetch(`https://chromewebstore.google.com/detail/${id}?hl=en`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const users = res.ok ? parseStoreUsers(await res.text(), id) : null;
  if (users === null) throw new Error(`store page not readable (${res.status})`);
  return users;
}

/** Kengaytmani o'rnatganlar soni, Chrome do'konidagidek. O'qilmasa: null. */
export async function storeUsers(): Promise<number | null> {
  try {
    return await fetchStoreUsers();
  } catch (err) {
    console.warn("[chrome-store] users:", err);
    return null;
  }
}
