'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { mountSeal } from '@/lib/seal.js';
import tests from '@/lib/tests.json';
import { live, now, okb, quiet, readAll, span, type Seal } from '@/lib/read';
import BreakIt from './BreakIt';
import { Arrow, Avatar, Badge, Gauge, Go, Pill, Up, usePoll } from './ui';

const lab = tests.suites.find((s) => s.name === 'AttackLabTest')!.tests, all = tests.suites.flatMap((s) => s.tests);
const W = ({ t }: { t: string }) => <>{t.split(' ').map((w, n) => <span key={n}><span className="w" aria-hidden="true"><span style={{ ['--n' as any]: n }}>{w}</span></span>{' '}</span>)}</>;
const clamp = (x: number) => Math.min(1, Math.max(0, x));

function Story() {
  const story = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), [b, setB] = useState(0), [h, setH] = useState(48);
  useEffect(() => {
    let p = 0;
    const read = () => { const r = story.current!.getBoundingClientRect(); p = clamp(-r.top / (r.height - innerHeight)); setB(p < 0.13 ? 0 : p < 0.42 ? 1 : p < 0.74 ? 2 : 3); setH(Math.round(48 * (1 - clamp((p - 0.48) / 0.22)))); };
    addEventListener('scroll', read, { passive: true }); addEventListener('resize', read); read();
    const off = mountSeal(stage.current, () => p, { story: true });
    return () => { removeEventListener('scroll', read); removeEventListener('resize', read); off(); };
  }, []);
  const c = (i: number) => `b ${b === i ? 'on' : ''}`;
  return <section id="story" ref={story}><div id="stage" ref={stage}>
    <div className={c(0)} id="b0"><h1 aria-label="Money only moves when a post-quantum key says so."><W t="Money only moves when a post-quantum key says so." /></h1><p>Launch a token on X Layer with its liquidity, dev allocation and fees sealed. Buyers can sell at any time.</p><div className="row"><Go href="/launch">Launch a token</Go><a className="btn q" href="#try">Try to break it</a></div></div>
    <div className={c(1)} id="b1"><h2 aria-label="Stolen wallet keys get nothing."><W t="Stolen wallet keys get nothing." /></h2><p>An ordinary key has no power over the vault, even the creator’s own. X Layer checks every signature itself.</p><span className="res"><svg className="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="m6 6 12 12" /></svg>Blocked: bad signature</span></div>
    <div className={c(2)} id="b2"><div id="clock"><span>{h}</span><small>hours</small></div><h2 aria-label="Everyone sees it coming."><W t="Everyone sees it coming." /></h2><p>Every sealed action waits in public first. Buyers can leave before it runs.</p></div>
    <div className={c(3)} id="b3"><h2 aria-label="The right key opens it."><W t="The right key opens it." /></h2><p>The creator signs again with a key that never left their browser. Only that one action runs.</p></div>
  </div></section>;
}

export default function Home() {
  const { data } = usePoll(() => readAll(), [], 20000), seals = data?.seals || [], s: Seal | undefined = seals[0], next = s && live(s)[0];
  const value = seals.reduce((a, x) => a + BigInt(x.reserveOkb), 0n), blocked = seals.reduce((a, x) => a + x.blocked, 0);
  return <>
    <Story />
    <section className="s" id="try"><div className="wrap"><Up as="h2">Go on, try to take the money.</Up><Up as="p" style={{ marginTop: 20, fontSize: 19, maxWidth: '36em' }}>Pick an attack. This page makes a real ML-DSA-65 signature in your browser and checks it, the same maths X Layer runs.</Up><BreakIt /><Up style={{ marginTop: 28 }}><Link className="btn" style={{ background: '#050505', color: '#fff', padding: '0 26px' }} href="/forge">Or draw a fake signature yourself</Link></Up></div></section>
    <section className="s" id="token"><div className="wrap">
      <Up className="stats" style={{ marginBottom: 'clamp(80px,10vw,150px)' }}><div><b>{data ? data.total : '–'}</b><span>tokens launched</span></div><div><b>{data ? okb(value, 2) : '–'}</b><span>OKB sealed right now</span></div><div><b>{data ? blocked : '–'}</b><span>attacks blocked onchain</span></div></Up>
      <Up as="h2">See what a creator can do before you buy.</Up><Up as="p" style={{ marginTop: 20, maxWidth: '36em' }}>{s ? 'The newest launch, read live from X Layer.' : 'Sample token with made-up numbers. Real launches show here once they are onchain.'}</Up>
      <div className="bento"><Up className="t t1">{s ? <div className="id"><Avatar token={s.token} image={s.image} /><div><h3>{s.name}</h3><p>{s.symbol} on X Layer</p></div></div> : <div><h3>Paper Tiger</h3><p>PAPR, a sample</p></div>}
        <div className="gauge"><Gauge on={s ? quiet(s) : 5} /><ul><li>Liquidity<b>{s && BigInt(s.liquidityWithdrawn) > 0n ? 'Moved' : 'Sealed'}</b></li><li className={!s || next ? 'y' : ''}>Next action<b>{s ? (next ? (next.readyAt > now() ? `${span(next.readyAt - now())} left` : 'Ready') : 'None') : '17h left'}</b></li><li>Notice period<b>{s ? span(s.delay) : '48h'}</b></li><li>Minting<b>Impossible</b></li></ul></div></Up>
        <Up className="t t2"><h3>Launch in one transaction.</h3><p style={{ color: '#050505', marginTop: 14 }}>Token, sale, vault and badge together. Your key is made in your browser and saved to your computer.</p><div className="num">1</div><Link className="btn" href="/launch">Launch a token</Link></Up>
        <Up className="t t3"><h3>Attack tests passed</h3><div className="num">{lab.filter((t) => t.ok).length}</div><p>{all.length} contract tests in total, {all.every((t) => t.ok) ? 'all passing' : 'some failing'}. <Link className="lnk" style={{ color: '#050505' }} href="/security">See the list</Link></p></Up>
        <Up className="t"  style={{ gridColumn: 'span 4' }}><Badge /></Up>
        <Up className="t t5"><h3>Selling stays open</h3><Bars /><p>Even while a sealed action waits. Yellow marks the wait.</p></Up></div>
      {seals.length > 1 && <><Up as="h2" style={{ marginTop: 130 }}>Just launched.</Up><div className="grid" style={{ marginTop: 40 }}>{seals.slice(0, 6).map((x) => <TokenCard key={x.token} s={x} />)}</div></>}
    </div></section>
    <section className="s" id="agents"><div className="wrap"><Up><h2>Agents can check too.</h2><p style={{ margin: '22px 0 30px', fontSize: 19, maxWidth: '30em' }}>One call tells an agent which powers are sealed, what is waiting, and when it can run.</p><Link className="btn q" href="/agents">Read the agent guide</Link></Up><Up as="pre">{'GET /api/seal/'}<b>{'{token}'}</b>{'\n\n{\n  "status": '}<b>"waiting"</b>{',\n  "noticeSeconds": '}<b>172800</b>{',\n  "liquidityMoved": '}<b>false</b>{',\n  "waiting": [\n    { "action": '}<b>"unlockDev"</b>{',\n      "readyInSeconds": '}<b>62640</b>{' }\n  ]\n}'}</Up></div></section>
    <footer><div className="wrap" style={{ paddingBottom: 'clamp(70px,9vw,130px)' }}><h2>Launch something people can check.</h2><Link className="btn" href="/launch">Launch a token<Arrow /></Link></div></footer>
  </>;
}
const Bars = () => { const [on, set] = useState(false); useEffect(() => { const t = setTimeout(() => set(true), 600); return () => clearTimeout(t); }, []); return <div className="bars" aria-hidden="true">{Array.from({ length: 26 }, (_, i) => <i key={i} className={i > 16 ? 's' : ''} style={{ height: on ? `${Math.round(28 + 34 * Math.abs(Math.sin(i * 1.7)) + 34 * Math.abs(Math.cos(i * 0.6)))}%` : '8%', transitionDelay: `${i * 35}ms` }} />)}</div>; };
export const TokenCard = ({ s }: { s: Seal }) => <Link className="card" href={`/token/${s.token}`}><div className="id"><Avatar token={s.token} image={s.image} /><div><h3>{s.name}</h3><p>{s.symbol}</p></div></div><Pill seal={s} /><div className="kvs"><div><span>OKB in the sale</span><b>{okb(s.reserveOkb)}</b></div><div><span>Notice period</span><b>{span(s.delay)}</b></div><div><span>Attacks blocked</span><b>{s.blocked}</b></div></div></Link>;
