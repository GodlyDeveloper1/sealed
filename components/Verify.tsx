'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { bytesToHex, isAddress } from 'viem';
import { client, FACTORY, ML_DSA, SLH_DSA, xlayer } from '@/lib/chain';
import { readSeal } from '@/lib/read';
import { Head } from './ui';

export default function Verify() {
  const [a, setA] = useState(''), [msg, setMsg] = useState<any>(''), [busy, setBusy] = useState(false), [res, setRes] = useState<[string, boolean][]>([]), [run, setRun] = useState(''), router = useRouter();
  async function check(e: any) {
    e.preventDefault(); const t = a.trim();
    if (!isAddress(t)) return setMsg('Paste a full token address, starting with 0x.');
    if (!FACTORY) return setMsg('The contracts are not on mainnet yet.');
    setBusy(true); setMsg('');
    try { if (await readSeal(t)) return router.push(`/token/${t}`); setMsg('Not a Sealed token. Its liquidity and dev tokens are not protected here, whatever its website says.'); } catch { setMsg('Could not reach X Layer. Try again.'); }
    setBusy(false);
  }
  async function probe() {
    setRun('Signing…'); setRes([]); await new Promise((r) => setTimeout(r, 40));
    try {
      const [ml, slh] = await Promise.all([import('xlayer-pqc/ml-dsa'), import('xlayer-pqc/slh-dsa')]), m = crypto.getRandomValues(new Uint8Array(32)), out: [string, boolean][] = [];
      const ask = async (to: any, d: Uint8Array) => BigInt((await client.call({ to, data: bytesToHex(d) })).data || '0x0') === 1n;
      const k = ml.generate(), s = ml.sign(k.secretKey, m), bad = s.slice(); bad[9] ^= 1;
      out.push(['ML-DSA-65 accepts a good signature', await ask(ML_DSA, ml.encodeVerifyInput(k.publicKey, s, m))], ['ML-DSA-65 rejects one flipped bit', !(await ask(ML_DSA, ml.encodeVerifyInput(k.publicKey, bad, m)))]);
      setRes([...out]); setRun('Making the larger SLH-DSA signature, this takes a few seconds…'); await new Promise((r) => setTimeout(r, 40));
      const j = slh.generate(), z = slh.sign(j.secretKey, m), zb = z.slice(); zb[9] ^= 1;
      out.push(['SLH-DSA accepts a good signature', await ask(SLH_DSA, slh.encodeVerifyInput(j.publicKey, m, z))], ['SLH-DSA rejects one flipped bit', !(await ask(SLH_DSA, slh.encodeVerifyInput(j.publicKey, m, zb)))]);
      setRes([...out]); setRun('');
    } catch { setRun('Could not reach X Layer. Try again.'); }
  }
  return <><Head title="Check before you buy." q={0.02}><p>Paste any token address. If it was launched on Sealed you will see exactly what its creator can still do.</p>
    <form className="search" style={{ marginTop: 28, maxWidth: 720 }} onSubmit={check}><input className="in" aria-label="Token address" placeholder="0x token address" value={a} onChange={(e) => setA(e.target.value)} /><button className="btn pad" disabled={busy}>{busy ? 'Checking…' : 'Check'}</button></form>{msg && <p className="msg" role="status" style={{ maxWidth: 720 }}>{msg}</p>}</Head>
    <div className="wrap body"><div className="card white"><h3>Check the chain itself</h3><p style={{ maxWidth: '44em' }}>Do not take our word for it. This makes fresh keys in your browser and asks {xlayer.name} to check good and broken signatures. It is read only: no wallet and no cost.</p><button className="btn pad" style={{ alignSelf: 'flex-start', background: '#050505', color: '#fff' }} type="button" disabled={/…$/.test(run)} onClick={probe}>{/…$/.test(run) ? run : 'Ask the chain'}</button><div className="kvs" role="status">{res.map(([t, ok]) => <div key={t} style={{ borderColor: '#d8d8d2' }}><span>{t}</span><b>{ok ? 'Yes' : 'No'}</b></div>)}</div>{run && !/…$/.test(run) && <p>{run}</p>}</div>
      <p style={{ marginTop: 24 }}>Want to check with your own tools? <Link className="lnk" href="/docs#verify">Follow the steps in the docs</Link>.</p></div></>;
}
