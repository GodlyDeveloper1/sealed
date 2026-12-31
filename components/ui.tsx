'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { status, STATUS, type Seal } from '@/lib/read';

export const Mark = ({ size = 26, ink = '#fff', dot = '#ffc91f' }) => (
  <svg width={size} height={size} viewBox="0 0 26 26" aria-hidden="true">
    {[[1, 1], [14, 1], [1, 14]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width="11" height="11" rx="3" fill={ink} />)}<circle cx="19.5" cy="19.5" r="5.5" fill={dot} />
  </svg>
);
export const Arrow = () => <i><svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg></i>;
export const Go = ({ href, children }: { href: string; children: ReactNode }) => <Link className="btn" href={href}>{children}<Arrow /></Link>;

export function Up({ children, className = '', as: As = 'div', ...p }: any) {
  const r = useRef<HTMLElement>(null);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { e.target.classList.add('on'); io.disconnect(); } }, { threshold: 0.12 });
    io.observe(r.current!);
    return () => io.disconnect();
  }, []);
  return <As ref={r} className={`up ${className}`} {...p}>{children}</As>;
}

/** The 3D seal. q: 0 sealed, .5-.72 waiting, 1 opened. It eases to each new value. */
export function Seal3D({ q = 0, className = '', head = false }: { q?: number; className?: string; head?: boolean }) {
  const el = useRef<HTMLDivElement>(null), v = useRef(q);
  v.current = q;
  useEffect(() => {
    let off: any, gone = false;
    import('@/lib/scene.js').then((m) => { if (!gone && el.current) try { off = m.mountScene(el.current, () => v.current, false, head); } catch { /* no WebGL: the page works without it */ } });
    return () => { gone = true; off?.(); };
  }, [head]);
  return <div ref={el} className={`seal3d ${className}`} aria-hidden="true" />;
}

export function Head({ title, children, q = 0 }: { title: string; children?: ReactNode; q?: number }) {
  return <header className="ph"><Seal3D q={q} head /><div className="wrap"><h1>{title}</h1>{children}</div></header>;
}

/** Lattice avatar drawn from the token address, or the creator's picture. */
export function Avatar({ token, image, size = 56 }: { token: string; image?: string; size?: number }) {
  const [bad, setBad] = useState(false);
  if (image && !bad) return <img className="av" src={image} alt="" width={size} height={size} referrerPolicy="no-referrer" loading="lazy" onError={() => setBad(true)} />;
  const n = [...token.slice(2)].map((c) => parseInt(c, 16) || 0);
  return <svg className="av" width={size} height={size} viewBox="0 0 60 60" aria-hidden="true"><rect width="60" height="60" fill={n[0] % 3 ? '#ffc91f' : '#fff'} />
    {Array.from({ length: 16 }, (_, i) => <circle key={i} cx={12 + (i % 4) * 12} cy={12 + (i >> 2) * 12} r={1 + (n[i + 4] / 15) * 5} fill="#050505" />)}</svg>;
}
export const Pill = ({ seal }: { seal: Seal }) => { const s = status(seal); return <span className={`pill ${s}`}>{STATUS[s]}</span>; };

export function Gauge({ on, total = 6 }: { on: number; total?: number }) {
  const [w, setW] = useState(0);
  useEffect(() => { const t = setTimeout(() => setW((590.6 * on) / total), 150); return () => clearTimeout(t); }, [on, total]);
  return <svg className="gaugeSvg" viewBox="0 0 220 220" role="img" aria-label={`${on} of ${total} creator powers are quiet`}><circle cx="110" cy="110" r="94" fill="none" stroke="#2a2a27" strokeWidth="16" /><circle className="arc" cx="110" cy="110" r="94" fill="none" stroke="#ffc91f" strokeWidth="16" strokeLinecap={on === total ? 'butt' : 'round'} strokeDasharray={`${w} 1000`} transform="rotate(-90 110 110)" /><text x="110" y="122" textAnchor="middle" fill="#fff" fontSize="62" fontWeight="200" letterSpacing="-4">{on}/{total}</text><text x="110" y="148" textAnchor="middle" fill="#a9a9a2" fontSize="13">quiet</text></svg>;
}
export function Badge({ moved = false }) {
  const r = useRef<HTMLDivElement>(null);
  return <div className="t4" onPointerMove={(e) => { const b = e.currentTarget.getBoundingClientRect(), s = r.current!.style; s.animation = 'none'; s.transform = `rotateY(${((e.clientX - b.left) / b.width - 0.5) * 50}deg) rotateX(${(0.5 - (e.clientY - b.top) / b.height) * 36}deg)`; }} onPointerLeave={() => { r.current!.style.animation = ''; r.current!.style.transform = ''; }}>
    <div className={`badge ${moved ? 'moved' : ''}`} ref={r}><Mark size={54} ink={moved ? '#fff' : '#050505'} dot={moved ? '#050505' : '#fff'} /><b>{moved ? 'Liquidity moved' : 'Sealed badge'}<br />Cannot be sold or moved</b></div></div>;
}
export function useTick(ms = 1000) { const [, f] = useState(0); useEffect(() => { const t = setInterval(() => f((n) => n + 1), ms); return () => clearInterval(t); }, [ms]); }
export function usePoll<T>(fn: () => Promise<T>, deps: any[], ms = 10000) {
  const [data, set] = useState<T>(), [error, setError] = useState(false), f = useRef(fn);
  f.current = fn;
  const load = useRef(async () => { try { set(await f.current()); setError(false); } catch { setError(true); } });
  useEffect(() => { load.current(); const t = setInterval(() => !document.hidden && load.current(), ms); return () => clearInterval(t); }, deps); // eslint-disable-line
  return { data, error, reload: load.current };
}
