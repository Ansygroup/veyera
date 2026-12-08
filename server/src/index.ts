// Minimal Veyra backend (Bun + SQLite). Run with: bun run server/src/index.ts
// Provides REST endpoints for cars, saved, compare, drives, orders.
// Auth, payments and production hardening (beyond basic validation) are
// NOT implemented here — see README.

import { Database } from "bun:sqlite";

const db = new Database("veyra.db", { create: true });

db.run(`CREATE TABLE IF NOT EXISTS cars (
  slug TEXT PRIMARY KEY, brand TEXT, model TEXT, year INTEGER, price INTEGER,
  body TEXT, fuel TEXT, seats INTEGER, power INTEGER, torque INTEGER,
  zeroTo100 REAL, topSpeed INTEGER, range INTEGER, condition TEXT,
  tagline TEXT, paint TEXT, ink TEXT, dealer TEXT, city TEXT
)`);
db.run(`CREATE TABLE IF NOT EXISTS saved (slug TEXT PRIMARY KEY)`);
db.run(`CREATE TABLE IF NOT EXISTS compare (slug TEXT PRIMARY KEY)`);
db.run(`CREATE TABLE IF NOT EXISTS drives (id TEXT PRIMARY KEY, slug TEXT, date TEXT, slot TEXT)`);
db.run(`CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, slug TEXT, status TEXT, placed TEXT, deposit INTEGER, monthly INTEGER, months INTEGER, apr REAL, down INTEGER)`);

const MAX_COMPARE = 3;
const MAX_BODY = 4096;
const CORS_ORIGIN = process.env.CORS_ORIGIN || "*";

// --- helpers ---
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": CORS_ORIGIN,
  "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Request-Id",
};

function cors(res: Response): Response {
  const h = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS)) h.set(k, v);
  return new Response(res.body, { status: res.status, headers: h });
}

function json(data: unknown, status = 200): Response {
  return cors(
    new Response(JSON.stringify(data), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

function bad(msg: string, status = 400): Response {
  return json({ error: msg }, status);
}

async function readJson(req: Request): Promise<any> {
  const text = await req.text();
  if (text.length > MAX_BODY) throw new Error("body too large");
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("invalid json");
  }
}

function isSlug(v: unknown): v is string {
  return typeof v === "string" && /^[a-z0-9-]{1,64}$/.test(v);
}

// --- simple per-IP rate limit ---
const hits = new Map<string, { count: number; reset: number }>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const w = hits.get(ip);
  if (!w || now > w.reset) {
    hits.set(ip, { count: 1, reset: now + 60_000 });
    return false;
  }
  w.count++;
  return w.count > 120;
}

Bun.serve({
  port: 8787,
  async fetch(req) {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (rateLimited(ip)) return cors(new Response("Too many requests", { status: 429 }));

    const url = new URL(req.url);
    if (req.method === "OPTIONS") return cors(new Response(null, { status: 204 }));

    try {
      // health
      if (url.pathname === "/api/health" && req.method === "GET") {
        return json({ ok: true, time: new Date().toISOString() });
      }

      // cars
      if (url.pathname === "/api/cars" && req.method === "GET") {
        return json(db.query("SELECT * FROM cars").all());
      }
      const carMatch = url.pathname.match(/^\/api\/cars\/([^/]+)$/);
      if (carMatch && req.method === "GET") {
        const slug = decodeURIComponent(carMatch[1]);
        if (!isSlug(slug)) return bad("invalid slug");
        const row = db.query("SELECT * FROM cars WHERE slug = ?").get(slug);
        if (!row) return bad("not found", 404);
        return json(row);
      }

      // saved
      if (url.pathname === "/api/saved" && req.method === "GET") {
        return json(db.query("SELECT slug FROM saved").all().map((r: any) => r.slug));
      }
      if (url.pathname === "/api/saved" && req.method === "POST") {
        const b = await readJson(req);
        if (!isSlug(b.slug)) return bad("invalid slug");
        db.run("INSERT OR IGNORE INTO saved (slug) VALUES (?)", [b.slug]);
        return json({ ok: true });
      }
      const savedDel = url.pathname.match(/^\/api\/saved\/(.+)$/);
      if (savedDel && req.method === "DELETE") {
        const slug = decodeURIComponent(savedDel[1]);
        if (!isSlug(slug)) return bad("invalid slug");
        db.run("DELETE FROM saved WHERE slug = ?", [slug]);
        return json({ ok: true });
      }

      // compare
      if (url.pathname === "/api/compare" && req.method === "GET") {
        return json(db.query("SELECT slug FROM compare").all().map((r: any) => r.slug));
      }
      if (url.pathname === "/api/compare" && req.method === "POST") {
        const b = await readJson(req);
        if (!isSlug(b.slug)) return bad("invalid slug");
        const count = (db.query("SELECT COUNT(*) as c FROM compare").get() as any).c;
        if (count >= MAX_COMPARE) return bad("compare full", 409);
        db.run("INSERT OR IGNORE INTO compare (slug) VALUES (?)", [b.slug]);
        return json({ ok: true });
      }
      const compareDel = url.pathname.match(/^\/api\/compare\/(.+)$/);
      if (compareDel && req.method === "DELETE") {
        const slug = decodeURIComponent(compareDel[1]);
        if (!isSlug(slug)) return bad("invalid slug");
        db.run("DELETE FROM compare WHERE slug = ?", [slug]);
        return json({ ok: true });
      }

      // drives
      if (url.pathname === "/api/drives" && req.method === "GET") {
        return json(db.query("SELECT * FROM drives ORDER BY date").all());
      }
      if (url.pathname === "/api/drives" && req.method === "POST") {
        const b = await readJson(req);
        if (!isSlug(b.slug)) return bad("invalid slug");
        if (typeof b.date !== "string" || !b.date) return bad("invalid date");
        if (typeof b.slot !== "string" || !b.slot) return bad("invalid slot");
        const id =
          typeof b.id === "string" && /^[a-z0-9]{1,32}$/.test(b.id)
            ? b.id
            : Math.random().toString(36).slice(2, 9);
        db.run("INSERT OR REPLACE INTO drives (id, slug, date, slot) VALUES (?,?,?,?)", [
          id,
          b.slug,
          b.date.slice(0, 64),
          b.slot.slice(0, 64),
        ]);
        return json({ id, slug: b.slug, date: b.date, slot: b.slot });
      }
      const driveDel = url.pathname.match(/^\/api\/drives\/([^/]+)$/);
      if (driveDel && req.method === "DELETE") {
        const id = decodeURIComponent(driveDel[1]);
        if (!/^[a-z0-9]{1,32}$/.test(id)) return bad("invalid id");
        db.run("DELETE FROM drives WHERE id = ?", [id]);
        return json({ ok: true });
      }

      // orders
      if (url.pathname === "/api/orders" && req.method === "GET") {
        return json(db.query("SELECT * FROM orders ORDER BY placed DESC").all());
      }
      if (url.pathname === "/api/orders" && req.method === "POST") {
        const b = await readJson(req);
        if (!isSlug(b.slug)) return bad("invalid slug");
        const id =
          typeof b.id === "string" && /^DR-\d{6}$/.test(b.id)
            ? b.id
            : "DR-" + Math.floor(100000 + Math.random() * 899999);
        const months = Number.isFinite(b.months) ? Math.max(1, Math.min(120, b.months)) : 60;
        const apr = Number.isFinite(b.apr) ? Math.max(0, Math.min(1, b.apr)) : 0.059;
        const down = Number.isFinite(b.down) ? Math.max(0, b.down) : 0;
        const monthly = Number.isFinite(b.monthly) ? Math.max(0, b.monthly) : 0;
        const deposit = Number.isFinite(b.deposit) ? Math.max(0, b.deposit) : 500;
        // Idempotent on retry: a repeated request with the same client id
        // must not create a duplicate order or fail on the primary key.
        db.run(
          "INSERT OR REPLACE INTO orders (id, slug, status, placed, deposit, monthly, months, apr, down) VALUES (?,?,?,?,?,?,?,?,?)",
          [id, b.slug, "Reserved", new Date().toISOString(), deposit, monthly, months, apr, down],
        );
        return json({ id, status: "Reserved", slug: b.slug, deposit, monthly, months, apr, down });
      }
      const orderAdvance = url.pathname.match(/^\/api\/orders\/([^/]+)\/advance$/);
      if (orderAdvance && req.method === "POST") {
        const id = decodeURIComponent(orderAdvance[1]);
        if (!/^DR-\d{6}$/.test(id)) return bad("invalid id");
        const row = db.query("SELECT status FROM orders WHERE id = ?").get(id) as any;
        if (!row) return bad("not found", 404);
        const next = row.status === "Reserved" ? "Paperwork" : "Delivery";
        db.run("UPDATE orders SET status = ? WHERE id = ?", [next, id]);
        return json({ id, status: next });
      }
      const orderDel = url.pathname.match(/^\/api\/orders\/([^/]+)$/);
      if (orderDel && req.method === "DELETE") {
        const id = decodeURIComponent(orderDel[1]);
        if (!/^DR-\d{6}$/.test(id)) return bad("invalid id");
        db.run("DELETE FROM orders WHERE id = ?", [id]);
        return json({ ok: true });
      }

      // LLM proxy (optional). Requires OPENAI_API_KEY in the server env.
      if (url.pathname === "/api/chat" && req.method === "POST") {
        const b = await readJson(req);
        const message = typeof b.message === "string" ? b.message.slice(0, 4000).trim() : "";
        if (!message) return bad("missing message");
        const apiKey = process.env.OPENAI_API_KEY;
        if (!apiKey) return json({ error: "llm not configured" }, 503);
        const baseUrl = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
        const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
        const system =
          "You are Veyra's car showroom concierge. Be concise, warm and honest. " +
          "Never invent inventory or prices; if you do not know, say so and point to the showroom. " +
          "The showroom has 12 inspected cars, finance from 4.9% APR, $500 refundable deposits, 7-day returns.";
        const upstream = await fetch(`${baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: system },
              { role: "user", content: message },
            ],
            temperature: 0.4,
            max_tokens: 400,
          }),
        });
        if (!upstream.ok) return bad(`upstream ${upstream.status}`, 502);
        const data = (await upstream.json()) as any;
        const reply = String(data?.choices?.[0]?.message?.content ?? "").trim();
        if (!reply) return bad("empty reply", 502);
        return json({ reply, model });
      }

      return bad("not found", 404);
    } catch (e: any) {
      const msg = e?.message || "server error";
      const status = msg === "body too large" ? 413 : msg === "invalid json" ? 400 : 500;
      return bad(msg, status);
    }
  },
});

console.log("Veyra backend listening on http://127.0.0.1:8787");
