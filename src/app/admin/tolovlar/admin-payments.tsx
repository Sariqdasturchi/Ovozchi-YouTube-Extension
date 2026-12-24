"use client";

import { useState } from "react";

type Order = {
  id: number;
  product: string;
  amountUzs: number;
  payAmountUzs: number | null;
  claimedAt: string | null;
  status: string;
  createdAt: string;
  paidAt: string | null;
  note: string | null;
  email: string | null;
};

const formatUzs = (n: number) => `${n.toLocaleString("en-US").replace(/,/g, " ")} söm`;

export function AdminPayments() {
  const [token, setToken] = useState("");
  const [status, setStatus] = useState("pending");
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<number | null>(null);

  async function load(which = status) {
    if (!token) return;
    setMessage("");
    const res = await fetch(`/api/billing/admin?status=${which}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setOrders(null);
      setMessage(json.error || `Xato: ${res.status}`);
      return;
    }
    setOrders(json.orders || []);
  }

  async function act(id: number, action: "confirm" | "cancel") {
    const verb = action === "confirm" ? "tasdiqlaysizmi" : "bekor qilasizmi";
    if (!window.confirm(`#${id} buyurtmani ${verb}?`)) return;
    setBusy(id);
    const res = await fetch("/api/billing/admin", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: id, action }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    setMessage(json.message || json.error || `Xato: ${res.status}`);
    await load();
  }

  async function setupBot(action: "setup-telegram" | "setup-profile") {
    if (!token) return setMessage("Avval ADMIN_TOKEN kiriting.");
    const res = await fetch("/api/billing/admin", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const json = await res.json().catch(() => ({}));
    setMessage(json.message || json.error || `Xato: ${res.status}`);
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
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            void load(e.target.value);
          }}
          className="h-10 rounded-full border border-white/10 bg-panel px-3 text-sm"
        >
          <option value="pending">Kutilmoqda</option>
          <option value="paid">Tölangan</option>
          <option value="cancelled">Bekor qilingan</option>
          <option value="all">Hammasi</option>
        </select>
        <button
          type="submit"
          className="h-10 rounded-full bg-lime text-ground px-4 text-sm font-semibold hover:bg-lime-hover"
        >
          Yangilaş
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void setupBot("setup-telegram")}
          className="h-9 rounded-full border border-white/15 px-3 text-sm hover:bg-white/5"
        >
          Telegram botni ulaş
        </button>
        <button
          type="button"
          onClick={() => void setupBot("setup-profile")}
          className="h-9 rounded-full border border-white/15 px-3 text-sm hover:bg-white/5"
        >
          Bot nomi va rasmini yangilaş
        </button>
      </div>

      {message && <p className="text-sm text-body">{message}</p>}

      {orders && orders.length === 0 && (
        <p className="text-sm text-soft">Buyurtma yöq.</p>
      )}

      {orders && orders.length > 0 && (
        <ul className="divide-y divide-white/5 rounded-xl border border-white/10">
          {orders.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-3 p-4 text-sm">
              <div className="min-w-0 flex-1">
                <div className="font-semibold">
                  #{o.id} · {formatUzs(o.amountUzs)} · {o.product}
                  {o.claimedAt && o.status === "pending" && (
                    <span className="ml-2 rounded-full bg-lime/15 px-2 py-0.5 text-xs text-lime">
                      Töladim deb belgiladi
                    </span>
                  )}
                </div>
                <div className="text-xs text-soft">
                  {o.email || "—"} · {new Date(o.createdAt).toLocaleString("uz-UZ")} · {o.status}
                </div>
              </div>
              {o.status === "pending" && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy === o.id}
                    onClick={() => void act(o.id, "confirm")}
                    className="h-9 rounded-full bg-lime text-ground px-3 font-semibold hover:bg-lime-hover disabled:opacity-50"
                  >
                    Tasdiqlaş
                  </button>
                  <button
                    type="button"
                    disabled={busy === o.id}
                    onClick={() => void act(o.id, "cancel")}
                    className="h-9 rounded-full border border-white/15 px-3 hover:bg-white/5 disabled:opacity-50"
                  >
                    Bekor
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
