'use client';
import { useState } from 'react';
import { Up } from './ui';

const A = [['Use a stolen wallet key', 'Wrong key', 'The signature is real, but it was made by a different key. The vault knows only one.'], ['Flip one bit', '1 of 26,472', 'One bit changed out of 26,472. The whole signature stops working.'], ['Change the amount', 'Edited', 'The key signed 1 OKB. Asking for 100 breaks the signature.'], ['Use the right key', 'Creator', 'This is the creator’s real key, so the signature is valid. On Sealed it would still have to wait out the notice period.']];
let kept: any;
export default function BreakIt() {
  const [i, setI] = useState(-1), [sig, setSig] = useState<Uint8Array>(), [out, setOut] = useState(['Ready', 'Choose an attack to start.']);
  async function run(n: number) {
    setI(n); setOut(['Signing', 'Making a 3,309 byte signature.']);
    await new Promise((r) => setTimeout(r, 30));
    try {
      const lib = await import('xlayer-pqc/ml-dsa'), enc = new TextEncoder();
      kept ||= { K: lib.generate(), T: lib.generate() };
      const m = enc.encode('pull 1 OKB'), s = lib.sign((n === 0 ? kept.T : kept.K).secretKey, m);
      if (n === 1) s[700] ^= 1;
      const t = performance.now(), ok = lib.verify(kept.K.publicKey, n === 2 ? enc.encode('pull 100 OKB') : m, s), ms = performance.now() - t;
      setSig(s); setOut([ok ? 'Valid' : 'Blocked', `${A[n][2]} Checked in ${ms.toFixed(1)} ms.`]);
    } catch { setOut(['Failed', 'Your browser could not run the check. Reload the page to try again.']); }
  }
  return <Up className="lab"><div className="picks">{A.map(([a, b], n) => <button key={a} className="pick" type="button" aria-pressed={i === n} onClick={() => run(n)}>{a}<b>{b}</b></button>)}</div>
    <div className="out" aria-live="polite"><div id="sig" aria-hidden="true">{Array.from({ length: 192 }, (_, n) => <i key={n} style={sig && { transitionDelay: `${(n % 32) * 9}ms`, transform: `scale(${0.15 + sig[n * 17] / 300})` }} />)}</div><div className="big">{out[0]}</div><p>{out[1]}</p></div></Up>;
}
