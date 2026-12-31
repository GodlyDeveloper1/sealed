'use client';
import { useState } from 'react';
import { FACTORY } from '@/lib/chain';
import { readAll, status } from '@/lib/read';
import { TokenCard } from './Home';
import { Go, Head, usePoll } from './ui';

export default function Explore() {
  const { data, error } = usePoll(() => readAll(), [], 15000), [q, setQ] = useState(''), [f, setF] = useState('all');
  const list = (data?.seals || []).filter((s) => (f === 'all' || status(s) === f) && `${s.name} ${s.symbol} ${s.token}`.toLowerCase().includes(q.trim().toLowerCase()));
  return <><Head title="Every sealed token."><p>Read straight from X Layer. Sealed shows who holds the power, not whether a token is a good buy.</p></Head>
    <div className="wrap body"><div className="search"><input className="in" aria-label="Search tokens" placeholder="Name, ticker or address" value={q} onChange={(e) => setQ(e.target.value)} /><div className="seg">{[['all', 'All'], ['sealed', 'Sealed'], ['waiting', 'Waiting'], ['moved', 'Moved']].map(([k, t]) => <button key={k} type="button" aria-pressed={f === k} onClick={() => setF(k)}>{t}</button>)}</div></div>
      <div className="grid" style={{ marginTop: 28 }}>{list.map((s) => <TokenCard key={s.token} s={s} />)}</div>
      {!list.length && <div style={{ padding: '50px 0' }}><p style={{ marginBottom: 24 }}>{error ? 'Could not reach X Layer. Trying again shortly.' : !data ? 'Reading X Layer…' : !FACTORY ? 'The contracts are not on mainnet yet.' : data.total ? 'No token matches that.' : 'No launches yet. Be the first.'}</p>{data && !data.total && <Go href="/launch">Launch a token</Go>}</div>}</div></>;
}
