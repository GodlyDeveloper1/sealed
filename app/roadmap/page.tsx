import type { Metadata } from 'next';
import { Head } from '@/components/ui';
export const metadata: Metadata = { title: 'Roadmap' };
const R = [['Now', 'Launch, trade, verify and attack sealed tokens. Agent API. Two post-quantum key types.'], ['Next', 'Outside audit. OKX Wallet post-quantum accounts once they open to apps. Price history and trade feed.'], ['After that', 'Seal tokens launched elsewhere: move existing liquidity and team tokens into a Sealed vault.'], ['Later', 'Seal status inside wallets and trading terminals, so buyers see it where they already trade.']];
export default function Page() { return <><Head title="Where this goes." q={0.6}><p>Plans, not promises. Nothing here should be read as a reason to buy a token.</p></Head><div className="wrap body"><div className="grid">{R.map(([a, b], i) => <div key={a} className={`card ${i ? '' : 'sun'}`} style={{ minHeight: 260 }}><h3>{a}</h3><p style={{ marginTop: 'auto' }}>{b}</p></div>)}</div></div></>; }
