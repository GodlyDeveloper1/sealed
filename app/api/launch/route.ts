import { encodeFunctionData, hexToBytes, isAddress, isHex, parseEther, size } from 'viem';
import * as ml from 'xlayer-pqc/ml-dsa';
import { factoryAbi } from '@/lib/abi';
import { json } from '@/lib/api';
import { client, FACTORY, xlayer } from '@/lib/chain';
import { launchDigest, type Params } from '@/lib/keys';
export const dynamic = 'force-dynamic';
/** Two calls: without `signature` returns the digest to sign, with it returns an unsigned transaction. */
export async function POST(req: Request) {
  let b: any; try { b = await req.json(); } catch { return json({ error: 'Send JSON' }, 400); }
  if (!FACTORY) return json({ error: 'Contracts are not deployed yet' }, 503);
  const len = (s: string) => new TextEncoder().encode(s).length, name = String(b?.name || '').trim(), symbol = String(b?.symbol || '').trim();
  const uri = JSON.stringify({ ...(b?.description && { d: String(b.description) }), ...(b?.image && { i: String(b.image) }), ...(b?.link && { x: String(b.link) }) });
  const dev = Number(b?.devPercent ?? 0), delay = Number(b?.noticeSeconds ?? 172800), rec = b?.recoveryPublicKey || '0x';
  const bad = !isAddress(b?.creator || '') ? 'creator must be an address' : !name || len(name) > 32 ? 'name must be 1 to 32 bytes' : !symbol || len(symbol) > 12 ? 'symbol must be 1 to 12 bytes' : len(uri) > 512 ? 'description, image and link are too long together'
    : !(dev >= 0 && dev <= 20) ? 'devPercent must be 0 to 20' : !(Number.isInteger(delay) && delay >= 21600 && delay <= 2592000) ? 'noticeSeconds must be 21600 to 2592000' : !isHex(rec) || ![0, 32].includes(size(rec)) ? 'recoveryPublicKey must be 32 bytes' : !/^\d+(\.\d{1,18})?$/.test(String(b?.firstBuyOkb ?? '0')) ? 'firstBuyOkb must be a decimal number' : '';
  if (bad) return json({ error: bad }, 400);
  try {
    const p: Params = { name, symbol, uri, devBps: BigInt(Math.round(dev * 100)), delay, recoveryKey: rec, minFirstBuy: 0n };
    const [fee, nonce] = await Promise.all([client.readContract({ address: FACTORY, abi: factoryAbi, functionName: 'launchFee' }), client.readContract({ address: FACTORY, abi: factoryAbi, functionName: 'launchNonce', args: [b.creator] })]);
    const digest = launchDigest(FACTORY, b.creator, nonce, p);
    if (!b.signature) return json({ digest, scheme: 'ML-DSA-65', next: 'Sign the 32 raw bytes of digest with an empty context, then send the same body again with publicKey and signature.' });
    if (!isHex(b.publicKey) || size(b.publicKey) !== 1952 || !isHex(b.signature) || size(b.signature) !== 3309) return json({ error: 'publicKey must be 1952 bytes and signature 3309 bytes' }, 400);
    if (!ml.verify(hexToBytes(b.publicKey), hexToBytes(digest), hexToBytes(b.signature))) return json({ error: 'The signature does not match this digest' }, 400);
    return json({ transaction: { chainId: xlayer.id, from: b.creator, to: FACTORY, value: String(fee + parseEther(String(b.firstBuyOkb ?? '0'))), data: encodeFunctionData({ abi: factoryAbi, functionName: 'launch', args: [p, b.publicKey, b.signature] }) } });
  } catch { return json({ error: 'X Layer could not be reached' }, 502); }
}
export const OPTIONS = () => new Response(null, { headers: { 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type' } });
