import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Privacy' };
export default function Page() { return <div className="wrap body" style={{ paddingTop: 170 }}><article className="prose"><h1 style={{ fontSize: 'clamp(40px,6vw,80px)' }}>Privacy</h1><p>Last updated 31 December 2026.</p>
<h2>What we collect</h2><p>No accounts, no email, no ads and no tracking scripts. Our host, Vercel, keeps standard server logs, which can include your IP address.</p>
<h2>Your keys</h2><p>Post-quantum keys and passwords stay in your browser and in the files you download. They are never sent to us.</p>
<h2>What is public</h2><p>Launches, trades and wallet addresses are written to X Layer. They are public and cannot be deleted.</p>
<h2>Other services</h2><p>Your browser talks to X Layer’s servers to read the chain, and to your wallet. Token pictures load from the address the creator gave, so that server can see your IP address. WalletConnect is contacted only if you choose it.</p></article></div>; }
