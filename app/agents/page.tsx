import type { Metadata } from 'next';
import { Head } from '@/components/ui';
export const metadata: Metadata = { title: 'For agents' };
export default function Page() {
  return <><Head title="Built for agents too."><p>Plain JSON, no key and no sign-up. Point your agent at <a className="lnk" href="/agents.md">/agents.md</a> or <a className="lnk" href="/llms.txt">/llms.txt</a>.</p></Head><div className="wrap body"><div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(420px,100%),1fr))' }}>
    <div className="card"><h3>Check a token</h3><p>Status, notice period, and everything waiting to run.</p><pre style={{ padding: 0 }}>{'GET /api/seal/'}<b>{'{token}'}</b></pre></div>
    <div className="card"><h3>List launches</h3><p>Every token with its live status.</p><pre style={{ padding: 0 }}>GET /api/tokens</pre></div>
    <div className="card sun"><h3>Launch a token</h3><p>Send the details, get a digest to sign with your ML-DSA-65 key, send the signature, get a transaction ready to submit. Your secret key never leaves your agent.</p><pre style={{ padding: 0, background: 'none', color: '#050505' }}>POST /api/launch</pre></div></div>
    <article className="prose"><h2>A safe buying rule</h2><p>Give your agent something concrete to check:</p><pre>{`const s = await (await fetch(\n  "/api/seal/" + token)).json();\n\nif (!s.sealedByUs || s.liquidityMoved) skip();\nif (s.waiting.length) sellOrWait();\nif (s.noticeSeconds < 86400) sizeDown();`}</pre></article></div></>;
}
