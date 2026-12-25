"use client";

import { useState } from "react";
import type { AdminVideo } from "@/lib/popular";

const STATUS = { pending: "Kutilmoqda", approved: "Ilovada", hidden: "Yaşirilgan" };

export function AdminVideos() {
  const [token, setToken] = useState("");
  const [videos, setVideos] = useState<AdminVideo[] | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");

  async function load() {
    if (!token) return;
    setMessage("");
    setBusy("list");
    try {
      const res = await fetch("/api/mashhur/admin", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) setVideos(json.videos || []);
      else setMessage(json.error || `Xato: ${res.status}`);
    } catch {
      setMessage("Serverga ulanib bölmadi.");
    } finally {
      setBusy("");
    }
  }

  const edit = (id: string, change: Partial<AdminVideo>) =>
    setVideos((list) => list && list.map((v) => (v.id === id ? { ...v, ...change } : v)));

  async function act(video: AdminVideo, action: "approve" | "hide") {
    setMessage("");
    setBusy(video.id);
    try {
      const res = await fetch("/api/mashhur/admin", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ id: video.id, action, titleUz: video.titleUz ?? "" }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) edit(video.id, { status: action === "approve" ? "approved" : "hidden" });
      else setMessage(json.error || `Xato: ${res.status}`);
    } catch {
      setMessage("Serverga ulanib bölmadi.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="mt-6 space-y-4">
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void load();
        }}
      >
        <input type="text" name="username" value="admin" autoComplete="username" readOnly hidden />
        <input
          type="password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="ADMIN_TOKEN"
          autoComplete="current-password"
          className="h-10 min-w-0 flex-1 rounded-full border border-white/10 bg-white/[0.03] px-3 text-sm"
        />
        <button
          type="submit"
          disabled={busy === "list"}
          className="h-10 rounded-full bg-lime text-ground px-4 text-sm font-semibold hover:bg-lime-hover disabled:opacity-50"
        >
          {busy === "list" ? "Yuklanmoqda" : "Yangilaş"}
        </button>
      </form>

      {message && (
        <p role="status" className="text-sm text-body">
          {message}
        </p>
      )}
      {videos?.length === 0 && <p className="text-sm text-soft">Bu hafta hali video yöq.</p>}

      {videos && videos.length > 0 && (
        <ul className="divide-y divide-white/5 rounded-xl border border-white/10">
          {videos.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center gap-3 p-4 text-sm">
              <a
                href={`https://www.youtube.com/watch?v=${v.id}`}
                target="_blank"
                rel="noreferrer"
                className="shrink-0"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`}
                  alt="Videoni YouTube’da oçiş"
                  width={128}
                  height={72}
                  className="rounded-lg"
                />
              </a>
              <div className="min-w-0 flex-1 basis-60">
                <input
                  value={v.titleUz ?? ""}
                  onChange={(e) => edit(v.id, { titleUz: e.target.value })}
                  maxLength={80}
                  placeholder="Özbekça nomi"
                  aria-label="Özbekça nomi"
                  className="h-10 w-full rounded-full border border-white/10 bg-white/[0.03] px-3 font-semibold"
                />
                <div className="mt-1 truncate px-3 text-xs text-soft">{v.title || "Nomi topilmadi"}</div>
                <div className="px-3 text-xs text-soft">
                  {v.listeners} kişi · {v.channel || "—"} · {STATUS[v.status]}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy !== ""}
                  onClick={() => void act(v, "approve")}
                  className="h-9 rounded-full bg-lime text-ground px-3 font-semibold hover:bg-lime-hover disabled:opacity-50"
                >
                  {v.status === "approved" ? "Saqlaş" : "Tasdiqlaş"}
                </button>
                {v.status !== "hidden" && (
                  <button
                    type="button"
                    disabled={busy !== ""}
                    onClick={() => void act(v, "hide")}
                    className="h-9 rounded-full border border-white/15 px-3 hover:bg-white/5 disabled:opacity-50"
                  >
                    Yaşiriş
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
