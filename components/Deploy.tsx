'use client';
import { useState } from 'react';
import { encodeDeployData, formatEther, isAddress, parseEther, type Hex } from 'viem';
import { factoryAbi } from '@/lib/abi';
import { client, FACTORY, txUrl, xlayer } from '@/lib/chain';
import { nice, useWallet } from './Wallet';

/** One-time page for the team: deploys the factory from a browser wallet. No private key is ever typed anywhere. */
export default function Deploy() {
  const { address, open, deploy } = useWallet(), [t, setT] = useState(''), [fee, setFee] = useState('0.001'), [v, setV] = useState('10'), [cost, setCost] = useState<{ gas: bigint; price: bigint; l1: bigint; bal: bigint }>(), [msg, setMsg] = useState(''), [res, setRes] = useState<{ a: string; h: Hex }>(), [busy, setBusy] = useState(false);
  const tx = async () => { const { bytecode } = await (await fetch('/factory.json')).json(); return { abi: factoryAbi, bytecode, args: [t.trim() as Hex, parseEther(fee), parseEther(v)] as const }; };
  const check = async () => {
    if (!address) return open();
    if (!isAddress(t.trim())) return setMsg('Enter the wallet that will receive fees.');
    setBusy(true); setMsg('');
    try {
      const d = encodeDeployData(await tx());
      const [gas, price, l1, bal] = await Promise.all([client.estimateGas({ account: address, data: d }), client.getGasPrice(), client.readContract({ address: '0x420000000000000000000000000000000000000F', abi: [{ type: 'function', name: 'getL1Fee', stateMutability: 'view', inputs: [{ type: 'bytes' }], outputs: [{ type: 'uint256' }] }], functionName: 'getL1Fee', args: [d] }).catch(() => 0n), client.getBalance({ address })]);
      setCost({ gas, price, l1, bal });
    } catch (e) { setMsg(nice(e)); }
    setBusy(false);
  };
  const go = async () => { setBusy(true); setMsg(''); try { const h = await deploy(await tx()); const r = await client.getTransactionReceipt({ hash: h }); setRes({ a: r.contractAddress!, h }); } catch (e) { setMsg(nice(e)); } setBusy(false); };
  const total = cost && cost.gas * cost.price + cost.l1;
  return <div className="wrap body" style={{ paddingTop: 150, maxWidth: 820 }}><h1 style={{ fontSize: 'clamp(36px,5vw,64px)' }}>Deploy the factory.</h1><p style={{ margin: '16px 0 30px' }}>For the Sealed team, once. Runs on {xlayer.name} (chain {xlayer.id}) from your browser wallet. These settings can never be changed afterwards.</p>
    {FACTORY && <p className="msg sun" style={{ marginBottom: 20 }}>This site already uses a factory at {FACTORY}. You do not need to deploy again.</p>}
    <div className="form"><div className="fld"><label htmlFor="t">Wallet that receives fees</label><input id="t" className="in" value={t} onChange={(e) => { setT(e.target.value); setCost(undefined); }} placeholder="0x" /></div><div className="two"><div className="fld"><label htmlFor="f">Launch fee, in OKB</label><input id="f" className="in" value={fee} onChange={(e) => { setFee(e.target.value); setCost(undefined); }} /></div><div className="fld"><label htmlFor="c">Curve starting size, in OKB</label><input id="c" className="in" value={v} onChange={(e) => { setV(e.target.value); setCost(undefined); }} /><small>Sets the opening price. Nobody deposits this.</small></div></div>
      <button className="btn pad" type="button" disabled={busy} onClick={check}>{address ? (busy && !cost ? 'Asking X Layer…' : 'Show the exact cost') : 'Connect wallet'}</button>
      {cost && <><div className="card"><div className="kvs"><div><span>Gas needed</span><b>{cost.gas.toLocaleString('en')}</b></div><div><span>Gas price now</span><b>{formatEther(cost.price, 'gwei')} gwei</b></div><div><span>Data fee</span><b>{formatEther(cost.l1)} OKB</b></div><div><span>Total cost</span><b>{formatEther(total!)} OKB</b></div><div><span>Your balance</span><b>{formatEther(cost.bal)} OKB</b></div></div></div><button className="btn sunny pad" type="button" disabled={busy || cost.bal < total! || !!res} onClick={go}>{busy ? 'Confirm in your wallet…' : cost.bal < total! ? 'Not enough OKB' : 'Deploy with my wallet'}</button></>}
      {res && <div className="msg sun"><b>Deployed.</b> Factory address:<br /><code style={{ color: '#050505' }}>{res.a}</code><br /><a href={txUrl(res.h)} target="_blank" rel="noreferrer">See the transaction</a><br />Set this as NEXT_PUBLIC_FACTORY in Vercel, then redeploy the site.</div>}{msg && <p className="bad" role="alert">{msg}</p>}</div></div>;
}
