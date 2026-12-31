// Real post-quantum signing for the test suite, using OKX's own xlayer-pqc SDK.
// usage: node pq.mjs <pk|sign|verify> <ml|slh> <label or input> [digest]
import { createHash } from 'node:crypto';
import * as ml from '../../vendor/xlayer-pqc/ml-dsa/index.js';
import * as slh from '../../vendor/xlayer-pqc/slh-dsa/index.js';
const [, , cmd, scheme, a, digest] = process.argv;
const lib = scheme === 'ml' ? ml : slh;
const out = (h) => process.stdout.write(h);
if (cmd === 'verify') out('0x' + (lib.verifyInput(lib.fromHex(a)) ? '1' : '0').padStart(64, '0'));
else {
  // Throwaway deterministic test keys. Never use a label-derived seed for anything real.
  const h = createHash('sha512').update('sealed-test:' + a).digest();
  const k = lib.keygenFromSeed(new Uint8Array(h.subarray(0, scheme === 'ml' ? 32 : 48)));
  out(cmd === 'pk' ? lib.toHex(k.publicKey) : lib.toHex(lib.signDeterministic(k.secretKey, lib.fromHex(digest))));
}
