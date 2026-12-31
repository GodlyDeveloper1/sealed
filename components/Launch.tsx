'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { parseEther, type Address, type Hex } from 'viem';
import { factoryAbi } from '@/lib/abi';
import { client, FACTORY, txUrl } from '@/lib/chain';
import { download, launchDigest, lockKey, makeKey, sign, type Key, type Params } from '@/lib/keys';
import { okb, span } from '@/lib/read';
import { Seal3D } from './ui';
import { nice, useWallet } from './Wallet';

const DELAYS = [21600, 86400, 172800, 604800];
export default function Launch() {
  const { address, open, send } = useWallet();
  const [step, setStep] = useState(0), [f, setF] = useState({ name: '', symbol: '', about: '', image: '', link: '', dev: 5, delay: 172800, first: '' });
  const [pw, setPw] = useState(''), [pw2, setPw2] = useState(''), [rec, setRec] = useState(true), [keys, setKeys] = useState<{ main: Key; rec?: Key }>(), [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(''), [err, setErr] = useState(''), [done, setDone] = useState<{ token: Address; tx: Hex }>(), [fee, setFee] = useState<bigint>();
  useEffect(() => { if (FACTORY) client.readContract({ address: FACTORY, abi: factoryAbi, functionName: 'launchFee' }).then(setFee).catch(() => setErr('Could not reach X Layer. Refresh to try again.')); }, []);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const uri = JSON.stringify({ ...(f.about && { d: f.about }), ...(f.image && { i: f.image }), ...(f.link && { x: f.link }) });
  const bytes = (s: string) => new TextEncoder().encode(s).length;
  const problem = !f.name.trim() || !f.symbol.trim() ? 'Add a name and a ticker.' : bytes(f.name.trim()) > 32 ? 'The name is too long.' : [f.image, f.link].some((u) => u && !/^https:\/\/\S+$/.test(u)) ? 'Links must start with https://' : bytes(uri) > 512 ? 'Shorten the description or the links.' : f.first && !(Number(f.first) >= 0) ? 'The first buy must be a number.' : '';

  async function make() {
    setBusy('Making your key…'); setErr(''); await new Promise((r) => setTimeout(r, 50));
    try {
      const main = makeKey('ML-DSA-65'), r = rec ? makeKey('SLH-DSA-SHA2-128s') : undefined, n = f.symbol.trim().toLowerCase().replace(/[^a-z0-9]/g, '') || 'token';
      download(`${n}-main.sealed-key.json`, await lockKey(main, pw, `${f.name} main key`));
      if (r) { await new Promise((x) => setTimeout(x, 600)); download(`${n}-recovery.sealed-key.json`, await lockKey(r, pw, `${f.name} recovery key`)); }
      setKeys({ main, rec: r });
    } catch (e) { setErr(nice(e)); }
    setBusy('');
  }
  async function launch() {
    if (!address) return open();
    if (!FACTORY || !keys || fee === undefined) return;
    setErr('');
    try {
      setBusy('Signing with your post-quantum key…'); await new Promise((r) => setTimeout(r, 50));
      const nonce = await client.readContract({ address: FACTORY, abi: factoryAbi, functionName: 'launchNonce', args: [address] });
      const p: Params = { name: f.name.trim(), symbol: f.symbol.trim().toUpperCase(), uri, devBps: BigInt(Math.round(f.dev * 100)), delay: f.delay, recoveryKey: keys.rec?.publicKey || '0x', minFirstBuy: 0n };
      const sig = sign(keys.main, launchDigest(FACTORY, address, nonce, p)), value = fee + parseEther(f.first || '0');
      setBusy('Confirm in your wallet…');
      const count = await client.readContract({ address: FACTORY, abi: factoryAbi, functionName: 'launchCount' });
      const tx = await send({ address: FACTORY, abi: factoryAbi, functionName: 'launch', args: [p, keys.main.publicKey, sig], value });
      for (let i = await client.readContract({ address: FACTORY, abi: factoryAbi, functionName: 'launchCount' }) - 1n; i >= count; i--) {
        const l = await client.readContract({ address: FACTORY, abi: factoryAbi, functionName: 'launches', args: [i] });
        if (l[2].toLowerCase() === address.toLowerCase()) { setDone({ token: l[0], tx }); break; }
      }
      setStep(3);
    } catch (e) { setErr(nice(e)); }
    setBusy('');
  }
  const q = [0.02, 0.3, 0.6, 1][step];
  return <div className="wrap launch body"><div>
    <h1>{['Name your token.', 'Make your key.', 'Seal and launch.', 'It is live.'][step]}</h1>
    <div className="steps" role="img" aria-label={`Step ${step + 1} of 4`}>{[0, 1, 2, 3].map((i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>
    {!FACTORY && <p className="msg sun" style={{ marginBottom: 22 }}>Sealed is not on mainnet yet. You can fill this in, but the last step stays off until the contracts are live.</p>}
    {step === 0 && <form className="form" onSubmit={(e) => { e.preventDefault(); if (problem) return setErr(problem); setErr(''); setStep(1); }}>
      <div className="two"><div className="fld"><label htmlFor="n">Name</label><input id="n" className="in" value={f.name} onChange={set('name')} maxLength={32} placeholder="Paper Tiger" /></div><div className="fld"><label htmlFor="s">Ticker</label><input id="s" className="in" value={f.symbol} onChange={set('symbol')} maxLength={10} placeholder="PAPR" style={{ textTransform: 'uppercase' }} /></div></div>
      <div className="fld"><label htmlFor="d">One line about it</label><input id="d" className="in" value={f.about} onChange={set('about')} maxLength={140} /></div>
      <div className="two"><div className="fld"><label htmlFor="i">Picture link (optional)</label><input id="i" className="in" value={f.image} onChange={set('image')} placeholder="https://" /></div><div className="fld"><label htmlFor="x">Website or X link (optional)</label><input id="x" className="in" value={f.link} onChange={set('link')} placeholder="https://" /></div></div>
      <div className="fld"><label htmlFor="v">Your share: {f.dev}% of supply, locked in the vault</label><input id="v" type="range" min="0" max="20" step="1" value={f.dev} onChange={(e) => setF({ ...f, dev: +e.target.value })} style={{ accentColor: '#ffc91f', minHeight: 44 }} /><small>Buyers see this number. Lower earns more trust.</small></div>
      <fieldset className="fld" style={{ border: 0, padding: 0 }}><legend>Notice before you can move anything</legend><div className="seg" style={{ marginTop: 8 }}>{DELAYS.map((d) => <button key={d} type="button" aria-pressed={f.delay === d} onClick={() => setF({ ...f, delay: d })}>{d < 86400 ? `${d / 3600} hours` : d === 604800 ? '7 days' : `${d / 3600} hours`}</button>)}</div><small>This cannot be changed after launch.</small></fieldset>
      <button className="btn pad">Next: make your key</button></form>}
    {step === 1 && <div className="form"><p>This key controls your liquidity, your share and your fees. It is made here, in your browser, and saved to your computer locked with a password. We never see it and cannot replace it.</p>
      {!keys ? <><div className="two"><div className="fld"><label htmlFor="p">Password for the file</label><input id="p" type="password" autoComplete="new-password" className="in" value={pw} onChange={(e) => setPw(e.target.value)} /><small>At least 10 characters.</small></div><div className="fld"><label htmlFor="p2">Type it again</label><input id="p2" type="password" autoComplete="new-password" className="in" value={pw2} onChange={(e) => setPw2(e.target.value)} /></div></div>
        <label style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}><input type="checkbox" checked={rec} onChange={(e) => setRec(e.target.checked)} style={{ width: 24, height: 24, accentColor: '#ffc91f', flex: 'none' }} /><span>Also make a recovery key (recommended)<br /><small style={{ color: 'var(--dim)' }}>It can cancel a thief’s action or replace a lost key. It can never take money. Keep it somewhere else.</small></span></label>
        <button className="btn pad" type="button" disabled={!!busy || pw.length < 10 || pw !== pw2} onClick={make}>{busy || 'Make and download my key'}</button></>
        : <><p className="msg sun">{keys.rec ? 'Two files were' : 'One file was'} saved to your downloads. Without the main key and its password, nobody can ever move the liquidity, including you.</p>
          <label style={{ display: 'flex', gap: 14, alignItems: 'center' }}><input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} style={{ width: 24, height: 24, accentColor: '#ffc91f' }} />I can see the {keys.rec ? 'files' : 'file'} and I know the password</label>
          <button className="btn pad" type="button" disabled={!saved} onClick={() => setStep(2)}>Next: launch</button></>}
      <button className="btn q" type="button" onClick={() => setStep(0)}>Back</button></div>}
    {step === 2 && <div className="form"><div className="card"><div className="kvs"><div><span>Token</span><b>{f.name} ({f.symbol.toUpperCase()})</b></div><div><span>Supply</span><b>1,000,000,000, fixed</b></div><div><span>Your sealed share</span><b>{f.dev}%</b></div><div><span>Notice period</span><b>{span(f.delay)}</b></div><div><span>Recovery key</span><b>{keys?.rec ? 'Yes' : 'No'}</b></div><div><span>Launch fee</span><b>{fee === undefined ? '–' : `${okb(fee, 6)} OKB`}</b></div></div></div>
      <div className="fld"><label htmlFor="b">Your first buy, in OKB (optional)</label><input id="b" className="in" inputMode="decimal" value={f.first} onChange={set('first')} placeholder="0" /><small>These tokens are sealed in the vault with your share, so you cannot dump them.</small></div>
      <button className="btn sunny pad" type="button" disabled={!!busy || !FACTORY || !!problem} onClick={launch}>{busy || (address ? 'Launch' : 'Connect wallet to launch')}</button>
      <button className="btn q" type="button" disabled={!!busy} onClick={() => setStep(1)}>Back</button></div>}
    {step === 3 && done && <div className="form"><p>{f.name} is trading on X Layer. Your soulbound Sealed badge is in your wallet.</p><div className="row"><Link className="btn pad" href={`/token/${done.token}`}>Open the token page</Link><a className="btn q" href={txUrl(done.tx)} target="_blank" rel="noreferrer">See the transaction</a></div></div>}
    {err && <p className="bad" role="alert">{err}</p>}
  </div><div className="side"><Seal3D q={q} /></div></div>;
}
