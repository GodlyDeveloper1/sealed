import type { Metadata } from 'next';
import { Head } from '@/components/ui';
import { addrUrl, FACTORY, ML_DSA, SLH_DSA } from '@/lib/chain';
export const metadata: Metadata = { title: 'Docs' };
export default function Page() {
  return <><Head title="How it works."><p>One rule: the creator’s money only moves when a post-quantum key says so.</p></Head><div className="wrap body"><article className="prose">
    <h2>What gets created</h2><p>One launch transaction makes four things: a fixed-supply token with no owner and no mint function, a sale on a bonding curve, a vault that holds the OKB and the creator’s share, and a soulbound badge.</p>
    <h2>What is sealed</h2><p>Six creator powers live in the vault: moving liquidity, unlocking dev tokens, claiming creator fees, changing the creator fee (1% at most), changing the key, and changing the creator name shown. Each follows the same path:</p>
    <ol><li>The key signs to announce the action. It becomes public.</li><li>The notice period runs. It is set at launch, from 6 hours to 30 days, and can never change.</li><li>The key signs again to run it. A ready action expires after 3 days.</li></ol>
    <p>The vault never looks at who sent the transaction. A stolen wallet key can do nothing, not even announce.</p>
    <h2>What is not sealed</h2><p>Buying and selling. Nobody can pause them. Sealed also does not judge a token: a creator with the right key can still move liquidity after the notice period. The point is that you always see it first and can sell before it happens.</p>
    <h2>Two keys, two kinds of maths</h2><p>The main key is ML-DSA-65 (FIPS 204), based on lattices. The optional recovery key is SLH-DSA-SHA2-128s (FIPS 205), based on hashes. The recovery key can cancel an action or start a key change, but can never take money.</p>
    <h2>Precompiles</h2><p>X Layer checks both signature types natively. Addresses and input order come from the README of OKX’s own <a href="https://github.com/okx/xlayer-sdk/tree/main/pqc/js">xlayer-sdk</a>.</p>
    <pre>{`ML-DSA-65   ${ML_DSA}\ninput       publicKey(1952) | signature(3309) | digest(32)\n\nSLH-DSA     ${SLH_DSA}\ninput       publicKey(32) | digest(32) | signature(7856)`}</pre>
    <p>If a precompile is ever switched off, every check fails and the vault stays locked. Selling keeps working because it needs no signature.</p>
    <h2>What the key signs</h2><pre>{`keccak256(abi.encode(\n  keccak256("Sealed.SealVault.v1"),\n  "queue" or "execute" or "cancel",\n  chainId, vault, nonce, ...action\n))`}</pre><p>The chain, the vault address and a counter are inside every message, so a signature cannot be reused anywhere. This site rebuilds the message itself before signing instead of trusting a server.</p>
    <h2 id="verify">Verify it yourself</h2><ol><li>Open the <a href="/verify">Verify page</a> and press “Ask the chain” to test both precompiles.</li><li>Clone the repo and run <code>npm run test:contracts</code> for the full test suite.</li><li>Open any token page and press “Try to break in”. Your failed attempt appears onchain as an <code>AttemptBlocked</code> event.</li></ol>
    <h2>Contracts</h2><p>{FACTORY ? <>Factory: <a href={addrUrl(FACTORY)}><code>{FACTORY}</code></a>. It has no owner and no settings.</> : 'The mainnet address will be listed here after deployment.'}</p>
    <h2>OKX Wallet post-quantum accounts</h2><p>OKX has said one-click post-quantum accounts are coming to OKX Wallet. Sealed is ready and does not depend on it: the vault accepts a signed message from any sender, so an upgraded OKX Wallet account can submit actions with no contract change. If the wallet lets apps request ML-DSA-65 signatures, a creator can move control to that key with “Change the key”.</p>
  </article></div></>;
}
