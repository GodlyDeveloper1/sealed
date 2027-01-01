'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { FACTORY } from '@/lib/chain';
import { cleanName, H, N, pack, size as dot, W } from '@/lib/forge';

const S = 40, MSG = 'open the vault';
let kept: any;
export default function Forge() {
  const cv = useRef<HTMLCanvasElement>(null), g = useRef<any>(null), out = useRef<HTMLElement>(null);
  const [bytes, setBytes] = useState(0), [pen, setPen] = useState(1.7), [name, setName] = useState(''), [busy, setBusy] = useState(false), [stamp, setStamp] = useState(''), [err, setErr] = useState(''), [res, setRes] = useState<{ id: string; hit: number; ms: number }>();
  useEffect(() => {
    const c = cv.current!, x = c.getContext('2d')!, on = new Float32Array(N).fill(0.1), val = new Uint8Array(N), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0, wave = -1, last: number[] | null = null, size = 1.7, locked = false, dead = false;
    const draw = () => {
      raf = 0; let move = wave >= 0; x.fillStyle = '#ffc91f'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#050505';
      for (let i = 0; i < N; i++) {
        const gx = i % W, gy = (i / W) | 0, t = val[i] ? dot(i) : 0.1; on[i] += (t - on[i]) * 0.3; if (Math.abs(t - on[i]) > 0.01) move = true; else on[i] = t;
        let r = on[i], dx = 0, dy = 0;
        if (wave >= 0) { const e = Math.hypot(gx - 15.5, gy - 9.5) - wave, k = Math.exp(-e * e * 0.5), a = Math.atan2(gy - 9.5, gx - 15.5); r *= 1 + k * 0.6; dx = Math.cos(a) * k * 16; dy = Math.sin(a) * k * 16; }
        x.beginPath(); x.roundRect(gx * S + 20 - r * 18 + dx, gy * S + 20 - r * 18 + dy, r * 36, r * 36, r * 11); x.fill();
      }
      if (wave >= 0) { wave += 0.75; if (wave > 24) wave = -1; }
      if (move && !dead) raf ||= requestAnimationFrame(draw);
    };
    const kick = () => { raf ||= requestAnimationFrame(draw); }, count = () => val.reduce((a, v) => a + v, 0), upd = () => { setBytes(Math.round((count() * 3309) / N)); kick(); };
    const line = (a: number[], b: number[]) => { const n = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) * 3) || 1; for (let s = 0; s <= n; s++) { const px = a[0] + ((b[0] - a[0]) * s) / n, py = a[1] + ((b[1] - a[1]) * s) / n; for (let gy = Math.max(0, Math.floor(py - size)); gy <= Math.min(H - 1, py + size); gy++) for (let gx = Math.max(0, Math.floor(px - size)); gx <= Math.min(W - 1, px + size); gx++) if (Math.hypot(gx + 0.5 - px, gy + 0.5 - py) < size * 0.78) val[gy * W + gx] = 1; } upd(); };
    const at = (e: PointerEvent) => { const r = c.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
    c.onpointerdown = (e) => { if (locked) return; c.setPointerCapture(e.pointerId); setStamp(''); last = at(e); line(last, last); };
    c.onpointermove = (e) => { if (!last) return; for (const q of e.getCoalescedEvents?.() || [e]) { const p = at(q); line(last, p); last = p; } };
    c.onpointerup = c.onpointercancel = () => { last = null; };
    const clear = () => { val.fill(0); setStamp(''); upd(); };
    g.current = {
      val, still, clear, size: (v: number) => (size = v), lock: (v: boolean) => (locked = v), hit: () => { if (!still) wave = 0; kick(); },
      scribble: () => { clear(); const a = Math.random() * 6.28, b = Math.random() * 6.28; let p: number[] | null = null, i = 0; const step = () => { for (let k = 0; k < (still ? 99 : 4) && i <= 90; k++, i++) { const u = i / 90, n = [2.5 + u * 27, 10 + Math.sin(u * 15 + a) * 5 * Math.sin(u * 3.1) + Math.sin(u * 31 + b) * 2.4]; if (p) line(p, n); p = n; } if (i <= 90 && !dead) requestAnimationFrame(step); }; step(); },
    };
    draw();
    return () => { dead = true; cancelAnimationFrame(raf); };
  }, []);
  async function go() {
    const G = g.current; setBusy(true); G.lock(true); setErr(''); await new Promise((r) => setTimeout(r, 40));
    try {
      const lib = await import('xlayer-pqc/ml-dsa'), m = new TextEncoder().encode(MSG);
      if (!kept) { const k = lib.generate(); kept = { pk: k.publicKey, real: lib.sign(k.secretKey, m) }; }
      const f = new Uint8Array(3309); let hit = 0;
      crypto.getRandomValues(f); for (let i = 0; i < 3309; i++) { if (!G.val[Math.floor((i * N) / 3309)]) f[i] = 0; else if (f[i] === kept.real[i]) hit++; }
      const t = performance.now(), ok = lib.verify(kept.pk, m, f), ms = performance.now() - t;
      setStamp(ok ? 'Opened' : 'Rejected'); G.hit(); setRes({ id: pack({ name: cleanName(name), hit: Math.min(hit, 99), dots: Array.from(G.val as Uint8Array, Boolean) }), hit, ms });
      setTimeout(() => out.current?.scrollIntoView({ behavior: G.still ? 'auto' : 'smooth', block: 'center' }), 1500);
    } catch { setErr('The checker could not run. Reload the page and try again.'); }
    setBusy(false); G.lock(false);
  }
  const share = () => { const text = `I tried to forge a post-quantum signature by hand. ${res!.hit} of 3,309 bytes matched, by luck.\n\nRejected.\n\nYour turn:`; return `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(`${location.origin}/forge/${res!.id}`)}`; };
  const tool = (v: number, t: string) => <button type="button" aria-pressed={pen === v} onClick={() => { setPen(v); g.current.size(v); }}>{t}</button>;
  return <div className="wrap body fg"><div className="fgHd"><h1>Draw a signature. Fool the maths.</h1><p>The vault only opens for a valid signature, 3,309 bytes long. Draw yours on the board. Real ML-DSA-65 maths decides. Free, no wallet.</p></div>
    <div className="fgGame"><div className={`fgBoard ${stamp ? 'hit' : ''}`}><canvas ref={cv} width={W * S} height={H * S} role="img" aria-label="Signature board. Draw with your finger or mouse, or use the Scribble button." />{stamp && <div className="fgStamp" role="status"><b>{stamp}</b></div>}</div>
      <div className="fgSide"><div className="fgTools">{tool(0.9, 'Thin')}{tool(1.7, 'Thick')}<button type="button" disabled={busy} onClick={() => g.current.clear()}>Clear</button></div>
        <div className="card"><div className="fgN">{bytes.toLocaleString('en')}</div><p style={{ marginTop: -14, fontSize: 15 }}>bytes forged of 3,309</p></div>
        <div className="card fld"><label htmlFor="fn">Your X name, for the card</label><input id="fn" className="in" maxLength={16} placeholder="@you" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <button className="btn sunny pad" type="button" disabled={busy || !bytes} onClick={go}>{busy ? 'Checking…' : 'Present my forgery'}</button><button className="btn q" type="button" disabled={busy} onClick={() => g.current.scribble()}>Scribble for me</button>{err && <p className="bad" role="alert">{err}</p>}</div></div>
    {res && <section className="fgOut" ref={out} key={res.id} style={{ marginTop: 96 }}><img src={`/api/forge/${res.id}`} alt="Your forgery card" width={1200} height={630} /><div><h2>{res.hit ? `${res.hit} byte${res.hit > 1 ? 's' : ''} matched by luck. Still rejected.` : 'Not one byte matched.'}</h2><p>The check took {res.ms.toFixed(1)} ms. Getting closer does not help: a signature is either valid or it is nothing.</p><div className="row"><a className="btn pad" href={share()} target="_blank" rel="noreferrer">Share on X</a><button className="btn q" type="button" onClick={() => { g.current.clear(); scrollTo({ top: 0, behavior: g.current.still ? 'auto' : 'smooth' }); }}>Forge again</button></div>{FACTORY && <p>Ready for the real thing? <Link className="lnk" href="/explore">Attack a live vault on X Layer</Link>.</p>}</div></section>}
  </div>;
}
