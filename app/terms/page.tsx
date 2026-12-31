import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Terms' };
export default function Page() { return <div className="wrap body" style={{ paddingTop: 170 }}><article className="prose"><h1 style={{ fontSize: 'clamp(40px,6vw,80px)' }}>Terms</h1><p>Last updated 31 December 2026. Diaguren Labs (RC 9187158) runs this site.</p>
<h2>What Sealed is</h2><p>Sealed is software for launching and trading tokens through public smart contracts on X Layer. We do not hold your funds or your keys, and we cannot reverse a transaction.</p>
<h2>Not advice, not a safety rating</h2><p>Tokens here are made by their users. “Sealed” describes who controls a token’s vault. It does not mean a token is safe, valuable or endorsed by us. You can lose everything you spend.</p>
<h2>Your keys</h2><p>Your post-quantum key is made in your browser. If you lose it and your recovery key, nobody can restore access, including us.</p>
<h2>What you must not do</h2><p>Do not launch tokens that impersonate others, break the law, infringe rights or mislead buyers. Do not use Sealed if you are under 18 or if it is not legal where you live.</p>
<h2>Fees</h2><p>The launch and trading fees shown before you confirm are taken by the contract and are not refundable. Network fees go to X Layer.</p>
<h2>No warranty</h2><p>Sealed is new and has not had an outside audit. It is provided as it is. As far as the law allows, Diaguren Labs is not liable for losses from using it.</p></article></div>; }
