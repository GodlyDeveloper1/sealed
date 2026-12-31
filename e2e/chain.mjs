// Local X Layer stand-in: anvil plus a proxy that answers the two PQ precompiles with OKX's SDK.
import http from 'node:http';
import { createPublicClient, decodeFunctionData, http as rpcHttp, keccak256, concat, hexToBytes, pad } from 'viem';
import * as ml from 'xlayer-pqc/ml-dsa';
import * as slh from 'xlayer-pqc/slh-dsa';
import { readFileSync } from 'node:fs';
const abi = (n) => JSON.parse(readFileSync(new URL(`../contracts/out/${n}.sol/${n}.json`, import.meta.url))).abi;
const F = abi('SealedFactory'), V = abi('SealVault'), UP = 'http://127.0.0.1:8545', ML = '0x786c617965720000000000000000000000000100', SL = '0x786c617965720000000000000000000000000101';
const up = async (method, params) => (await (await fetch(UP, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json());
const c = createPublicClient({ transport: rpcHttp(UP) });
const CODE = '0x365f5f37365f20545f5260205ff3'; // returns sload(keccak256(input))
for (const a of [ML, SL]) await up('anvil_setCode', [a, CODE]);
const good = (a, input) => { try { return (a === ML ? ml : slh).verifyInput(hexToBytes(input)); } catch { return false; } };
const allow = async (scheme, pk, sig, digest) => { const a = scheme ? SL : ML, input = concat(scheme ? [pk, digest, sig] : [pk, sig, digest]); if (good(a, input)) await up('anvil_setStorageAt', [a, keccak256(input), pad('0x1')]); };
async function prepare(tx) {
  if (!tx?.data || !tx.to) return;
  const read = (abi, functionName, args = []) => c.readContract({ address: tx.to, abi, functionName, args });
  try {
    const d = decodeFunctionData({ abi: F, data: tx.data }), [p, pk, sig] = d.args;
    if (d.functionName === 'launch') return allow(0, pk, sig, await read(F, 'launchDigest', [tx.from, p]));
  } catch { /* not a factory call */ }
  try {
    const { functionName: f, args: a } = decodeFunctionData({ abi: V, data: tx.data });
    if (f === 'queue') return allow(a[3], a[4], a[5], await read(V, 'queueDigest', a.slice(0, 3)));
    if (f === 'execute' || f === 'tryExecute') return allow(a[1], a[2], a[3], await read(V, 'executeDigest', [a[0]]));
    if (f === 'cancel') return allow(a[1], a[2], a[3], await read(V, 'cancelDigest', [a[0]]));
    if (f === 'acceptKey') return allow(0, a[0], a[1], await read(V, 'acceptKeyDigest'));
  } catch { /* not a vault call */ }
}
async function one(r) {
  const t = r.params?.[0];
  if (r.method === 'eth_call' && [ML, SL].includes(t?.to?.toLowerCase())) return { jsonrpc: '2.0', id: r.id, result: pad(good(t.to.toLowerCase(), t.data) ? '0x1' : '0x0') };
  if (['eth_call', 'eth_estimateGas', 'eth_sendTransaction'].includes(r.method)) await prepare(t);
  return { ...(await up(r.method, r.params)), id: r.id };
}
http.createServer((q, s) => {
  s.setHeader('access-control-allow-origin', '*'); s.setHeader('access-control-allow-headers', '*');
  if (q.method === 'OPTIONS') return s.end();
  let b = ''; q.on('data', (x) => (b += x)); q.on('end', async () => { try { const j = JSON.parse(b); s.setHeader('content-type', 'application/json'); s.end(JSON.stringify(Array.isArray(j) ? await Promise.all(j.map(one)) : await one(j))); } catch (e) { s.statusCode = 500; s.end(String(e)); } });
}).listen(8546, () => console.log('ready'));
