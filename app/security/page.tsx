import type { Metadata } from 'next';
import BreakIt from '@/components/BreakIt';
import Lab from '@/components/Lab';
import { Head } from '@/components/ui';
import tests from '@/lib/tests.json';
export const metadata: Metadata = { title: 'Security' };
export default function Page() {
  const n = tests.suites.flatMap((s) => s.tests);
  return <><Head title="We attacked it first." q={0.3}><p>{n.filter((t) => t.ok).length} of {n.length} contract tests pass. Sealed has not had an outside audit yet, so use amounts you can afford to lose.</p></Head>
    <section className="s" id="try"><div className="wrap"><h2>Your turn.</h2><BreakIt /></div></section>
    <div className="wrap body" style={{ paddingTop: 30 }}><Lab /><article className="prose"><h2>What we do not protect against</h2><ul><li>A creator using their own key to move liquidity after the notice period. You get the warning, not a guarantee.</li><li>A creator buying from other wallets and selling those tokens.</li><li>Losing both the main key and the recovery key. Nobody can open the vault again, including us.</li><li>X Layer itself changing or switching off its precompiles. The vault would stay locked and selling would keep working.</li></ul><h2>About blocked attempts</h2><p>The counter on each token goes up when someone uses the public “try to break in” call and fails. It counts tries, not separate attackers, and includes people testing it for fun.</p></article></div></>;
}
