import tests from '@/lib/tests.json';
const say = (n: string) => { const t = n.replace(/^(test|testFuzz|invariant)_/, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ': ').toLowerCase().replace(/\bpq\b|\bpqkey\b/g, 'PQ').replace(/pqkey/g, 'PQ key'); return t[0].toUpperCase() + t.slice(1); };
const TITLES: Record<string, string> = { AttackLabTest: 'Attack lab, with real post-quantum signatures', SaleTest: 'Sale and badge', InvariantTest: 'Money always adds up, over thousands of random trades' };
export default function Lab() {
  return <>{[...tests.suites].sort((a, b) => b.tests.length - a.tests.length).map((s) => <section key={s.name} style={{ marginTop: 72 }}><h2 style={{ fontSize: 'clamp(26px,3vw,40px)' }}>{TITLES[s.name] || s.name}</h2><p style={{ marginTop: 10 }}>{s.tests.filter((t) => t.ok).length} of {s.tests.length} passed</p><ul className="tests">{s.tests.map((t) => <li key={t.name}><svg className="i" viewBox="0 0 24 24" aria-label={t.ok ? 'Passed' : 'Failed'}><path d={t.ok ? 'm5 12 5 5 9-10' : 'M6 6l12 12M18 6 6 18'} /></svg>{say(t.name)}</li>)}</ul></section>)}</>;
}
