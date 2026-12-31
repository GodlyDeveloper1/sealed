import type { Metadata } from 'next';
import Fee from '@/components/Fee';
import { Go, Head } from '@/components/ui';
export const metadata: Metadata = { title: 'Pricing' };
export default function Page() {
  return <><Head title="Free to check. Small fee to launch."><p>Fees are written into the contract. We cannot raise them for tokens that already exist.</p></Head><div className="wrap body"><div className="grid">
    <div className="card sun"><h3>Launch</h3><div className="num" style={{ fontSize: 'clamp(44px,5vw,68px)', margin: '30px 0' }}><Fee /></div><p>Paid once by the creator, plus the network fee. Includes the token, sale, vault and badge.</p></div>
    <div className="card white"><h3>Each trade</h3><div className="num" style={{ fontSize: 'clamp(44px,5vw,68px)', margin: '30px 0' }}>0.5%</div><p>Goes to Sealed. This is how we keep running.</p></div>
    <div className="card"><h3>To the creator</h3><div className="num" style={{ fontSize: 'clamp(44px,5vw,68px)', margin: '30px 0' }}>0 to 1%</div><p>Starts at 0.5%. Creators can change it, with the usual public notice.</p></div>
    <div className="card"><h3>Checking and the API</h3><div className="num" style={{ fontSize: 'clamp(44px,5vw,68px)', margin: '30px 0' }}>Free</div><p>For people and for agents.</p></div></div><div style={{ marginTop: 40 }}><Go href="/launch">Launch a token</Go></div></div></>;
}
