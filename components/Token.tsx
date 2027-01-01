'use client';
import { useEffect, useState } from 'react';
import { formatEther, keccak256, parseEther, zeroAddress, isAddress, type Hex } from 'viem';
import { tokenAbi, vaultAbi } from '@/lib/abi';
import { addrUrl, client, FACTORY, SITE, txUrl } from '@/lib/chain';
import { acceptDigest, cancelDigest, download, executeDigest, lockKey, makeKey, openKey, queueDigest, sign, type Key } from '@/lib/keys';
import { amount, describe, GRACE, KINDS, live, now, okb, priceOf, quiet, readSeal, short, span, status, type Action, type Seal } from '@/lib/read';
import { Avatar, Badge, Gauge, Go, Pill, Seal3D, usePoll, useTick } from './ui';
import { nice, useWallet } from './Wallet';

export default function Token({ address }: { address: string }) {
  const { data: s, error, reload } = usePoll(() => readSeal(address), [address], 8000);
  if (s === undefined || s === null) return <div className="wrap body" style={{ paddingTop: 200, minHeight: '70vh' }}><h1 style={{ fontSize: 'clamp(36px,5vw,64px)' }}>{s === null ? 'Not a Sealed token.' : error ? 'Could not reach X Layer.' : 'Reading X Layer…'}</h1>{s === null && <><p style={{ margin: '18px 0 28px', maxWidth: '34em' }}>{FACTORY ? 'This address was not launched here, so its liquidity and dev tokens are not protected by Sealed.' : 'The contracts are not on mainnet yet.'}</p><Go href="/explore">See sealed tokens</Go></>}</div>;
  const st = status(s), wait = live(s)[0], q = st === 'moved' ? 1 : wait ? 0.505 + 0.205 * Math.min(1, Math.max(0, 1 - (wait.readyAt - now()) / s.delay)) : 0.02;
  const text = `${s.name} (${s.symbol}) is sealed on X Layer. Its liquidity only moves with a post-quantum key, after ${span(s.delay)} of public notice.`;
  return <div className="wrap body" style={{ paddingTop: 104 }}><div className="tok"><div>
    <div className="stagebox"><Seal3D q={q} /><div><div className="id"><Avatar token={s.token} image={s.image} size={64} /><div><h1>{s.name}</h1><p>{s.symbol}{s.about && `. ${s.about}`}</p></div></div><Pill seal={s} /></div></div>
    <div className="card"><h3>What the creator can do</h3><div className="gz"><Gauge on={quiet(s)} /><div className="kvs">
      <div><span>Liquidity</span><b>{BigInt(s.liquidityWithdrawn) > 0n ? `${okb(s.liquidityWithdrawn)} OKB moved` : `${okb(s.reserveOkb)} OKB, sealed`}</b></div>
      <div><span>Dev tokens still sealed</span><b>{amount(s.devAllocation)}</b></div><div><span>Creator fee</span><b>{s.creatorFeeBps / 100}% (1% at most)</b></div><div><span>Mint, pause or block wallets</span><b>Impossible</b></div><div><span>Notice period</span><b>{span(s.delay)}</b></div><div><span>Attacks blocked</span><b>{s.blocked}</b></div></div></div></div>
    <Queue s={s} />
    <Curve s={s} />
    <Creator s={s} reload={reload} />
  </div><div><Trade s={s} reload={reload} />
    <div className="card"><Badge moved={st === 'moved'} /><div className="kvs"><div><span>Token</span><b><a className="lnk" href={addrUrl(s.token)} target="_blank" rel="noreferrer">{short(s.token)}</a></b></div><div><span>Vault</span><b><a className="lnk" href={addrUrl(s.vault)} target="_blank" rel="noreferrer">{short(s.vault)}</a></b></div><div><span>Creator</span><b><a className="lnk" href={addrUrl(s.creator)} target="_blank" rel="noreferrer">{short(s.creator)}</a></b></div><div><span>Key type</span><b>ML-DSA-65{s.hasRecovery ? ' + SLH-DSA' : ''}</b></div><div><span>Key hash</span><b>{short(s.keyHash)}</b></div>{s.link && <div><span>Link</span><b><a className="lnk" href={s.link} target="_blank" rel="noreferrer nofollow">{new URL(s.link).hostname}</a></b></div>}</div>
      <a className="btn pad" target="_blank" rel="noreferrer" href={`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(`${typeof window === 'undefined' ? SITE : location.origin}/token/${s.token}`)}`}>Share on X</a><a className="btn q" href={`/api/card/${s.token}`} target="_blank" rel="noreferrer">Open share card</a></div>
    <Attack s={s} reload={reload} />
  </div></div></div>;
}

function Queue({ s }: { s: Seal }) {
  useTick();
  const L = (a: Action) => (a.state === 2 ? 'Done' : a.state === 3 ? 'Cancelled' : now() < a.readyAt ? 'Waiting' : now() <= a.readyAt + GRACE ? 'Ready to run' : 'Expired');
  return <div className="card"><h3>Announced actions</h3>{!s.actions.length && <p>Nothing is waiting. If the creator starts something, it shows here at least {span(s.delay)} before it can run.</p>}
    <div>{s.actions.map((a) => { const on = a.state === 1 && now() <= a.readyAt + GRACE, left = a.readyAt - now(); return <div className="act" key={a.id}><b>{describe(a, s.symbol)}</b><span className={on ? 'cdn' : ''}>{on && left > 0 ? span(left) : L(a)}</span><p>{a.to !== zeroAddress && `To ${short(a.to)}. `}{on ? (left > 0 ? 'You can sell before it runs.' : `Can run for another ${span(a.readyAt + GRACE - now())}.`) : ''}</p>{on && <div className="prog" style={{ marginTop: 8 }}><i style={{ width: `${Math.min(100, (1 - left / s.delay) * 100)}%` }} /></div>}</div>; })}</div></div>;
}

function Curve({ s }: { s: Seal }) {
  const v = Number(formatEther(BigInt(s.virtualOkb))), r = Number(formatEther(BigInt(s.reserveOkb))), t = Number(formatEther(BigInt(s.reserveToken))), k = (v + r) * t, max = Math.max(v, r * 1.6);
  const p = (x: number) => (v + x) ** 2 / k, top = p(max), X = (x: number) => (x / max) * 640, Y = (x: number) => 220 - (p(x) / top) * 190, pts = Array.from({ length: 41 }, (_, i) => (i / 40) * max);
  return <div className="card"><h3>Price</h3><div className="id" style={{ alignItems: 'baseline' }}><b style={{ fontWeight: 200, fontSize: 'clamp(34px,5vw,60px)', letterSpacing: '-.06em' }}>{(priceOf(s) * 1e6).toLocaleString('en', { maximumFractionDigits: 5 })}</b><p>OKB per million</p></div>
    <svg viewBox="0 0 640 250" role="img" aria-label={`Bonding curve. ${okb(s.reserveOkb)} OKB is in the sale.`} style={{ width: '100%' }}><path d={`M${pts.map((x) => `${X(x)} ${Y(x)}`).join('L')}`} fill="none" stroke="#4a4a45" strokeWidth="3" /><path d={`M${pts.filter((x) => x <= r).concat(r).map((x) => `${X(x)} ${Y(x)}`).join('L')}`} fill="none" stroke="#ffc91f" strokeWidth="6" strokeLinecap="round" /><circle cx={X(r)} cy={Y(r)} r="9" fill="#fff" /><text x={Math.min(X(r) + 16, 500)} y={Y(r) + 30} fill="#fff" fontSize="15">{okb(s.reserveOkb)} OKB in the sale</text></svg><p>Buys move the dot up the line, sells move it down.</p></div>;
}

function Trade({ s, reload }: { s: Seal; reload: () => void }) {
  const { address, open, send } = useWallet(), [buy, setBuy] = useState(true), [v, setV] = useState('0.01'), [out, setOut] = useState<bigint | null>(), [bal, setBal] = useState<bigint>(), [msg, setMsg] = useState<any>(''), [busy, setBusy] = useState(false);
  let wei = 0n; try { wei = parseEther(v || '0'); } catch { /* not a number yet */ }
  useEffect(() => { if (address) (buy ? client.getBalance({ address }) : client.readContract({ address: s.token, abi: tokenAbi, functionName: 'balanceOf', args: [address] })).then(setBal).catch(() => {}); else setBal(undefined); }, [address, buy, s]);
  useEffect(() => { let on = true; if (wei <= 0n) { setOut(undefined); return; } const t = setTimeout(() => client.readContract({ address: s.vault, abi: vaultAbi, functionName: buy ? 'quoteBuy' : 'quoteSell', args: [wei] }).then((x) => on && setOut(x), () => on && setOut(null)), 200); return () => { on = false; clearTimeout(t); }; }, [v, buy, s]); // eslint-disable-line
  async function go() {
    if (!address) return open();
    if (!out) return;
    setBusy(true); setMsg('');
    try {
      const min = (out * 97n) / 100n, end = BigInt(now() + 600);
      const h = await send(buy ? { address: s.vault, abi: vaultAbi, functionName: 'buy', args: [min, end], value: wei } : { address: s.vault, abi: vaultAbi, functionName: 'sell', args: [wei, min, end] });
      setMsg(<>Done. <a href={txUrl(h)} target="_blank" rel="noreferrer">See the transaction</a></>); reload();
    } catch (e) { setMsg(nice(e)); }
    setBusy(false);
  }
  const moved = BigInt(s.liquidityWithdrawn) > 0n;
  return <div className="card sun trade"><div className="tabs"><button type="button" aria-pressed={buy} onClick={() => { setBuy(true); setV('0.01'); }}>Buy</button><button type="button" aria-pressed={!buy} onClick={() => { setBuy(false); setV(''); }}>Sell</button></div>
    {buy && (moved || live(s).length > 0) && <p className="msg">{moved ? 'The creator has moved liquidity out of this token.' : `The creator announced an action: ${describe(live(s)[0], s.symbol)}.`} Check it before buying.</p>}
    <div><label htmlFor="amt">{buy ? 'You pay, in OKB' : `You sell, in ${s.symbol}`}</label><input id="amt" className="amt" inputMode="decimal" value={v} placeholder="0" onChange={(e) => setV(e.target.value.replace(/[^0-9.]/g, ''))} /></div>
    <div className="kvs"><div><span>You get about</span><b>{out ? (buy ? `${amount(out)} ${s.symbol}` : `${okb(out, 6)} OKB`) : out === null ? 'Not enough in the sale' : '–'}</b></div><div><span>Total fee</span><b>{(50 + s.creatorFeeBps) / 100}%</b></div>{bal !== undefined && <div><span>Your balance</span><b>{buy ? `${okb(bal)} OKB` : <button type="button" className="lnk" style={{ color: '#050505', cursor: 'pointer', fontWeight: 600 }} onClick={() => setV(formatEther(bal))}>{amount(bal)}, sell all</button>}</b></div>}</div>
    <button className="btn" type="button" disabled={busy || (!!address && !out)} onClick={go}>{busy ? 'Confirm in your wallet…' : address ? `${buy ? 'Buy' : 'Sell'} ${s.symbol}` : 'Connect wallet'}</button>{msg && <p className="msg" role="status">{msg}</p>}</div>;
}

function Attack({ s, reload }: { s: Seal; reload: () => void }) {
  const { address, open, send } = useWallet(), [msg, setMsg] = useState<any>(''), [busy, setBusy] = useState(false);
  async function go() {
    if (!address) return open();
    setBusy(true); setMsg('Signing with a fake key…'); await new Promise((r) => setTimeout(r, 40));
    try {
      const a = live(s)[0] || { id: 0, kind: 0, to: zeroAddress, value: '0' }, k = makeKey('ML-DSA-65');
      const h = await send({ address: s.vault, abi: vaultAbi, functionName: 'tryExecute', args: [BigInt(a.id), 0, k.publicKey, sign(k, executeDigest(s.vault, BigInt(s.nonce), a))] });
      setMsg(<>Blocked, and recorded onchain. <a href={txUrl(h)} target="_blank" rel="noreferrer">See the proof</a></>); reload();
    } catch (e) { setMsg(nice(e)); }
    setBusy(false);
  }
  return <div className="card white"><h3>Attack this vault</h3><p>Sign with a fake key and try to run a sealed action for real. It fails, and the failure is counted onchain. You pay a tiny network fee.</p><button className="btn pad" style={{ background: '#050505', color: '#fff' }} type="button" disabled={busy} onClick={go}>{busy ? 'Attacking…' : 'Try to break in'}</button>{msg && <p role="status">{msg}</p>}</div>;
}

function Creator({ s, reload }: { s: Seal; reload: () => void }) {
  useTick(5000);
  const { address, open, send } = useWallet(), [key, setKey] = useState<Key>(), [file, setFile] = useState<File>(), [pw, setPw] = useState(''), [kind, setKind] = useState(1), [to, setTo] = useState(''), [val, setVal] = useState(''), [npw, setNpw] = useState(''), [busy, setBusy] = useState(''), [msg, setMsg] = useState<any>('');
  const isMain = key?.scheme === 'ML-DSA-65', hash = key && keccak256(key.publicKey), pending = !/^0x0+$/.test(s.pendingKeyHash), isNext = pending && hash === s.pendingKeyHash, scheme = isMain ? 0 : 1;
  useEffect(() => { if (address && !to) setTo(address); }, [address]); // eslint-disable-line
  const run = async (label: string, fn: () => Promise<Hex | void>) => { if (!address) return open(); setBusy(label); setMsg(''); await new Promise((r) => setTimeout(r, 50)); try { const h = await fn(); if (h) setMsg(<>Done. <a href={txUrl(h)} target="_blank" rel="noreferrer">See the transaction</a></>); reload(); } catch (e) { setMsg(nice(e)); } setBusy(''); };
  const call = (functionName: string, args: any[]) => send({ address: s.vault, abi: vaultAbi, functionName, args });
  const nonce = () => client.readContract({ address: s.vault, abi: vaultAbi, functionName: 'nonce' });
  async function unlock() {
    if (!file) return;
    setBusy('Opening…'); setMsg('');
    try {
      const k = await openKey(await file.text(), pw), h = keccak256(k.publicKey), rec = k.scheme === 'ML-DSA-65' ? '' : await client.readContract({ address: s.vault, abi: vaultAbi, functionName: 'recoveryHash' });
      if (k.scheme === 'ML-DSA-65' ? h !== s.keyHash && h !== s.pendingKeyHash : h !== rec) throw new Error('This key does not control this token.');
      setKey(k); setPw(''); setKind(k.scheme === 'ML-DSA-65' ? 1 : 4);
    } catch (e) { setMsg(nice(e)); }
    setBusy('');
  }
  const queue = () => run('Signing…', async () => {
    let value = 0n, dest = to.trim();
    if (kind === 4) {
      if (npw.length < 10) throw new Error('Use a password of at least 10 characters for the new key.');
      const next = makeKey('ML-DSA-65'); download(`${s.symbol.toLowerCase()}-new-main.sealed-key.json`, await lockKey(next, npw, `${s.name} new main key`));
      value = BigInt(keccak256(next.publicKey)); dest = zeroAddress;
    } else {
      if (kind !== 3 && !isAddress(dest)) throw new Error('Enter a valid wallet address.');
      if (kind === 3) { if (!(Number(val) >= 0 && Number(val) <= 1)) throw new Error('The creator fee must be between 0 and 1%.'); value = BigInt(Math.round(Number(val) * 100)); dest = zeroAddress; } else if (kind !== 5) value = parseEther(val || '0');
    }
    const n = await nonce();
    return call('queue', [kind, dest, value, scheme, key!.publicKey, sign(key!, queueDigest(s.vault, n, kind, dest as any, value))]);
  });
  const max = [s.reserveOkb, s.devAllocation, s.creatorFees][kind];
  return <div className="card"><h3>Creator controls</h3>{!key ? <><p>Only for the person holding this token’s key file. The file is opened in your browser and never uploaded.</p><form className="form" onSubmit={(e) => { e.preventDefault(); unlock(); }}><div className="two"><div className="fld"><label htmlFor="kf">Key file</label><input id="kf" className="in" type="file" accept=".json,application/json" onChange={(e) => setFile(e.target.files?.[0])} /></div><div className="fld"><label htmlFor="kp">Its password</label><input id="kp" className="in" type="password" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} /></div></div><button className="btn pad" disabled={!file || !pw || !!busy}>{busy || 'Open key'}</button></form></>
    : <div className="form"><p className="msg sun">{isNext ? 'This is the new key waiting to take over.' : isMain ? 'Main key open.' : 'Recovery key open. It can cancel actions and replace the main key.'} Close this page to forget it.</p>
      {isNext && <button className="btn sunny pad" type="button" disabled={!!busy} onClick={() => run('Signing…', async () => call('acceptKey', [key.publicKey, sign(key, acceptDigest(s.vault, await nonce(), s.pendingKeyHash))]))}>{busy || 'Take over with this key'}</button>}
      {!isNext && live(s).map((a) => <div className="act" key={a.id}><b>{describe(a, s.symbol)}</b><span className="row" style={{ margin: 0 }}>{(isMain || a.kind === 4) && <button className="btn sunny sm" type="button" disabled={!!busy || now() < a.readyAt} onClick={() => run('Signing…', async () => call('execute', [BigInt(a.id), scheme, key.publicKey, sign(key, executeDigest(s.vault, await nonce(), a))]))}>{now() < a.readyAt ? `Ready in ${span(a.readyAt - now())}` : 'Run it'}</button>}<button className="btn q sm" type="button" disabled={!!busy} onClick={() => run('Signing…', async () => call('cancel', [BigInt(a.id), scheme, key.publicKey, sign(key, cancelDigest(s.vault, await nonce(), a.id))]))}>Cancel</button></span></div>)}
      {!isNext && <><div className="fld"><label htmlFor="kd">Announce an action</label><select id="kd" className="in" value={kind} onChange={(e) => { setKind(+e.target.value); setVal(''); }}>{KINDS.map((k, i) => (isMain || i === 4) && <option key={k} value={i}>{k}</option>)}</select></div>
        {kind === 4 ? <div className="fld"><label htmlFor="np">Password for the new key file</label><input id="np" className="in" type="password" autoComplete="new-password" value={npw} onChange={(e) => setNpw(e.target.value)} /><small>The new key downloads now. After the wait, open it here to take over.</small></div> : <div className="two">{kind !== 5 && <div className="fld"><label htmlFor="va">{kind === 3 ? 'New fee, in %' : `Amount, in ${kind === 1 ? s.symbol : 'OKB'}`}</label><input id="va" className="in" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} />{max !== undefined && <small><button type="button" className="lnk" style={{ cursor: 'pointer' }} onClick={() => setVal(formatEther(BigInt(max)))}>Use all: {kind === 1 ? amount(max) : okb(max)}</button></small>}</div>}{kind !== 3 && <div className="fld"><label htmlFor="ta">{kind === 5 ? 'New creator address' : 'Send to'}</label><input id="ta" className="in" value={to} onChange={(e) => setTo(e.target.value)} placeholder="0x" /></div>}</div>}
        {kind === 0 && <p className="msg">Everyone will see this for {span(s.delay)}, and they can sell first. Your token page will say “Liquidity moved” forever.</p>}
        <button className="btn pad" type="button" disabled={!!busy} onClick={queue}>{busy || `Sign and announce (runs in ${span(s.delay)})`}</button></>}</div>}
    {msg && <p className="msg" role="status">{msg}</p>}</div>;
}
