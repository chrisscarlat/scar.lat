// scar.lat vote collector.
// The site sends a navigator.sendBeacon() with a JSON array of votes (text/plain,
// no auth header possible), so this function is deployed with --no-verify-jwt
// and only accepts requests from the site's own origins.
//
// Location rules:
//  - the visitor's IP comes from cf-connecting-ip, else the FIRST entry of
//    x-forwarded-for, else x-real-ip (never the proxy / edge function's own IP)
//  - the place comes from our own copy of the DB-IP Lite list (geo.ts); the IP goes to no other service
//  - networks of cloud / hosting / relay providers (AWS, Google Cloud, Azure,
//    Cloudflare, Akamai, Apple Private Relay, …) → "Unknown (VPN/proxy)"
//  - no city → country only, city left empty; never the ISP / provider name
//  - the IP itself is never stored or logged
import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { type Index, lookup } from "./geo.ts";

const sb = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

const ORIGINS = new Set(["https://scar.lat", "https://www.scar.lat", "http://localhost:8765"]);

// the city list: private storage bucket "geo", read in small pieces
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
async function geoRead(file: string, from?: number, to?: number): Promise<Uint8Array> {
  const headers: Record<string, string> = { Authorization: `Bearer ${KEY}`, apikey: KEY };
  if (from !== undefined) headers.Range = `bytes=${from}-${to}`;
  const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/storage/v1/object/authenticated/geo/${file}`, { headers, signal: AbortSignal.timeout(4000) });
  if (from === undefined ? !r.ok : r.status !== 206) { await r.body?.cancel(); throw new Error(`geo ${file} ${r.status}`); }
  return new Uint8Array(await r.arrayBuffer());
}
let geoIndex: Promise<Index> | null = null;
const loadIndex = () => geoIndex ??= geoRead("index.json").then((b) => JSON.parse(new TextDecoder().decode(b)) as Index).catch((e) => { geoIndex = null; throw e; });
const DEBUG = Deno.env.get("SCARLAT_VOTE_DEBUG") === "1"; // only while testing

function pickIp(h: Headers): { ip: string | null; source: string } {
  const cf = h.get("cf-connecting-ip")?.trim();
  if (cf) return { ip: cf, source: "cf-connecting-ip" };
  const xff = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (xff) return { ip: xff, source: "x-forwarded-for[0]" };
  const xr = h.get("x-real-ip")?.trim();
  if (xr) return { ip: xr, source: "x-real-ip" };
  return { ip: null, source: "none" };
}

function isPrivate(ip: string) {
  return /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|f[cd][0-9a-f]{2}:|fe80:)/i.test(ip);
}

function mask(ip: string | null) {
  if (!ip) return null;
  return ip.includes(":") ? ip.split(":").slice(0, 3).join(":") + ":…" : ip.split(".").slice(0, 2).join(".") + ".x.x";
}

type Geo = { country: string | null; country_code: string | null; city: string | null; location: string; via_proxy: boolean; why?: string };

async function locate(ip: string | null): Promise<Geo> {
  const unknown: Geo = { country: null, country_code: null, city: null, location: "Unknown", via_proxy: false };
  if (!ip || isPrivate(ip)) return { ...unknown, why: "no public ip" };
  try {
    const p = await lookup(ip, await loadIndex(), geoRead);
    if (!p) return { ...unknown, why: "not in the list" };
    if (p.proxy) return { ...unknown, location: "Unknown (VPN/proxy)", via_proxy: true, why: "cloud/proxy network" };
    return {
      country: p.country, country_code: p.cc || null, city: p.city || null,
      location: p.city ? `${p.city}, ${p.country}` : p.country,
      via_proxy: false, why: p.city ? "ok" : "no city → country only",
    };
  } catch (e) {
    console.error("place lookup failed", e instanceof Error ? e.message : ""); // never the address
    return { ...unknown, why: "lookup error" };
  }
}

const clip = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : null);

// Comments: at most COMMENTS_MAX per visitor session (the random "sid" the page makes for one visit) in COMMENTS_WINDOW_MS.
// Kept in this instance's memory only, nothing is stored; a restart simply resets it.
const COMMENTS_MAX = 6, COMMENTS_WINDOW_MS = 10 * 60 * 1000;
const commentLog = new Map<string, number[]>();
function commentAllowed(sid: unknown): boolean {
  const key = typeof sid === "string" && sid ? sid.slice(0, 40) : "no-sid";
  const now = Date.now();
  const recent = (commentLog.get(key) ?? []).filter((t) => now - t < COMMENTS_WINDOW_MS);
  if (recent.length >= COMMENTS_MAX) { commentLog.set(key, recent); return false; }
  recent.push(now);
  commentLog.set(key, recent);
  if (commentLog.size > 5000) for (const k of commentLog.keys()) { commentLog.delete(k); if (commentLog.size < 2500) break; }
  return true;
}
// contact details people type into a comment are taken out before it is saved
const noContacts = (s: string) => s
  .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[removed]")             // email
  .replace(/(?:https?:\/\/|www\.)\S+/gi, "[removed]")            // links
  .replace(/(^|\s)@[\w.]{2,}/g, "$1[removed]")                    // @names
  .replace(/\+?\d(?:[\s().\/-]{0,2}\d){6,}/g, "[removed]");       // phone numbers
// one line of plain text, at most 280 characters, no control characters
const cleanReason = (v: unknown) => (typeof v === "string" ? noContacts(v.slice(0, 600)).replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 280) || null : null);

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") || "";
  const cors = { "Access-Control-Allow-Origin": ORIGINS.has(origin) ? origin : "https://scar.lat", "Vary": "Origin" };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "content-type" } });
  if (req.method !== "POST") return new Response("method", { status: 405, headers: cors });
  if (origin && !ORIGINS.has(origin)) return new Response("origin", { status: 403, headers: cors });

  const { ip, source } = pickIp(req.headers);

  if (DEBUG && req.headers.get("x-scarlat-debug") === "1") {
    // test only: which header was used (IPs masked) and what the lookup decides.
    // x-scarlat-test-ip lets a test check the cloud/proxy rule with a known IP.
    const testIp = req.headers.get("x-scarlat-test-ip");
    const geo = await locate(testIp || ip);
    const ipHeaders: Record<string, string | null> = {};
    for (const k of ["cf-connecting-ip", "x-forwarded-for", "x-real-ip", "forwarded"]) {
      const v = req.headers.get(k);
      ipHeaders[k] = v ? v.split(",").map((s) => mask(s.trim())).join(", ") : null;
    }
    return Response.json({ picked: source, pickedIp: mask(ip), ipHeaders, headerNames: [...req.headers.keys()].sort(), testIp: mask(testIp), geo }, { headers: cors });
  }

  let body: unknown;
  try { body = JSON.parse(await req.text()); } catch (_) { return new Response("json", { status: 400, headers: cors }); }
  const list = (Array.isArray(body) ? body : [body]).slice(0, 50);
  const geo = await locate(ip);
  const { why: _why, ...place } = geo;
  const rows = list
    .filter((v: any) => v && typeof v.image === "string" && ["like", "dislike", "none"].includes(v.vote))
    // honeypot: the page has a hidden field that people never fill; a bot that does is dropped without a word
    .filter((v: any) => !(typeof v.hp === "string" && v.hp.trim() !== ""))
    // a comment-only row (vote "none") is dropped when it is empty or this session sent too many; a vote that carries a reason keeps the vote
    .map((v: any) => {
      const reason = cleanReason(v.reason);
      if (!reason) return { ...v, reason: null };
      return commentAllowed(v.sid) ? { ...v, reason } : { ...v, reason: null, dropComment: true };
    })
    .filter((v: any) => !(v.vote === "none" && !v.reason))
    .map((v: any) => ({
      image: clip(v.image, 500)!,
      project: clip(v.project, 120),
      vote: v.vote,
      lang: clip(v.lang, 10),
      device: v.device === "mobile" ? "mobile" : "desktop",
      reason: v.reason,
      reason_vote: v.reason_vote === "like" || v.reason_vote === "dislike" ? v.reason_vote : null,
      client_ts: typeof v.ts === "string" && !isNaN(Date.parse(v.ts)) ? v.ts : null,
      // seconds the case was open when the vote was cast (0 to 1800); null from the logo page
      time_open_s: Number.isFinite(Number(v.secs)) && v.secs !== null && v.secs !== "" ? Math.max(0, Math.min(1800, Math.round(Number(v.secs)))) : null,
      ...place,
    }));
  if (!rows.length) return new Response(JSON.stringify({ ok: 0 }), { headers: { ...cors, "content-type": "application/json" } }); // nothing to keep (empty or filtered comment): not an error
  // A column whose migration has not run yet (reason, reason_vote, time_open_s)
  // must never cost the vote: drop that one field and try again.
  const OPTIONAL = new Set(["reason", "reason_vote", "time_open_s"]);
  let data: Record<string, unknown>[] = rows;
  const dropped: string[] = [];
  let { error } = await sb.from("scarlat_votes").insert(data);
  for (let i = 0; error && i < OPTIONAL.size; i++) {
    const col = /'([a-z_]+)' column/.exec(error.message)?.[1];
    if (!col || !OPTIONAL.has(col)) break;
    dropped.push(col);
    data = data.map(({ [col]: _x, ...r }) => r);
    ({ error } = await sb.from("scarlat_votes").insert(data));
  }
  if (dropped.length) console.warn("missing columns, run the migrations:", dropped.join(", "));
  if (error) { console.error("insert failed", error.message); return new Response("db", { status: 500, headers: cors }); }
  return new Response(JSON.stringify({ ok: rows.length, ...(dropped.length ? { missing: dropped } : {}) }), { headers: { ...cors, "content-type": "application/json" } });
});
