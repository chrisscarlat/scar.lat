// City and country of an IP address, from our own copy of the DB-IP Lite list (private bucket "geo").
// The address never leaves our server. Built by tools/geo/build.mjs. IP geolocation by DB-IP (CC BY 4.0).
export type Place = { cc: string; country: string; city: string; proxy: boolean };
export type Read = (file: string, from: number, to: number) => Promise<Uint8Array>; // bytes from..to, both included
type Table = { n: number; ix: number[] };
export type Index = { proxy: number; block: number; part: number; v4: Table; v6: Table };

const v4num = (s: string): number | null => {
  const p = s.split(".");
  if (p.length !== 4 || p.some((x) => !/^\d{1,3}$/.test(x) || +x > 255)) return null;
  return p.reduce((a, x) => a * 256 + +x, 0);
};

// the address as a number: 32 bits for IPv4, the first 48 bits for IPv6
export function parseIp(raw: string): { v: 4 | 6; n: number } | null {
  let ip = raw.trim().toLowerCase().replace(/^\[|\]$/g, "").replace(/%.*$/, "");
  const mapped = /^(?:0*:)*:?ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(ip);
  if (mapped) ip = mapped[1];
  if (!ip.includes(":")) { const n = v4num(ip); return n === null ? null : { v: 4, n }; }
  const halves = ip.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const miss = 8 - head.length - tail.length;
  if (halves.length === 1 ? miss !== 0 : miss < 0) return null;
  const all = [...head, ...Array(halves.length === 2 ? miss : 0).fill("0"), ...tail];
  if (all.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;
  return { v: 6, n: all.slice(0, 3).reduce((a, g) => a * 65536 + parseInt(g, 16), 0) };
}

const be = (b: Uint8Array, o: number, w: number) => { let n = 0; for (let i = 0; i < w; i++) n = n * 256 + b[o + i]; return n; };

export async function lookup(ip: string, index: Index, read: Read): Promise<Place | null> {
  const a = parseIp(ip);
  if (!a) return null;
  const t = a.v === 4 ? index.v4 : index.v6, w = a.v === 4 ? 4 : 6, step = w + 4;
  if (a.n < t.ix[0]) return null;
  let lo = 0, hi = t.ix.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (t.ix[m] <= a.n) lo = m; else hi = m - 1; }
  const first = lo * index.block, last = Math.min(first + index.block, t.n) - 1;
  const p = Math.floor(lo / index.part), skip = p * index.part * index.block; // the list is cut into parts
  const b = await read(`v${a.v}-${p}.bin`, (first - skip) * step, (last + 1 - skip) * step - 1);
  let l = 0, h = b.length / step - 1;
  while (l < h) { const m = (l + h + 1) >> 1; if (be(b, m * step, w) <= a.n) l = m; else h = m - 1; }
  const id = be(b, l * step + w, 4);
  if (id === index.proxy) return { cc: "", country: "", city: "", proxy: true };
  const line = new TextDecoder().decode(await read("places.txt", id, id + 299)).split("\n")[0];
  const [cc, country, city] = line.split("\t");
  return country ? { cc, country, city: city || "", proxy: false } : null;
}
