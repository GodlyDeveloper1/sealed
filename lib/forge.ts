// A forgery fits in its own link: name, lucky bytes and which of the 640 dots were drawn.
export const W = 32, H = 20, N = W * H;
export const size = (i: number) => { const h = Math.sin(i * 127.1 + 311.7) * 43758.5; return 0.42 + (h - Math.floor(h)) * 0.56; };
export const cleanName = (s: string) => s.replace(/[^A-Za-z0-9_]/g, '').slice(0, 15) || 'nobody';
export type Forgery = { name: string; hit: number; dots: boolean[] };
export function pack(f: Forgery) {
  let s = '';
  for (let b = 0; b < N / 8; b++) { let v = 0; for (let k = 0; k < 8; k++) if (f.dots[b * 8 + k]) v |= 1 << k; s += String.fromCharCode(v); }
  return `${cleanName(f.name)}.${f.hit}.${btoa(s).replace(/\+/g, '-').replace(/\//g, '~').replace(/=/g, '')}`;
}
export function unpack(id: string): Forgery | null {
  const m = /^([A-Za-z0-9_]{1,15})\.(\d{1,2})\.([A-Za-z0-9~-]{107})$/.exec(decodeURIComponent(id));
  if (!m) return null;
  try { const s = atob(m[3].replace(/-/g, '+').replace(/~/g, '/')); return { name: m[1], hit: +m[2], dots: Array.from({ length: N }, (_, i) => !!(s.charCodeAt(i >> 3) & (1 << (i & 7)))) }; } catch { return null; }
}
