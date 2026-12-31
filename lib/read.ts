import { formatEther, isAddress, type Address } from 'viem';
import { factoryAbi, tokenAbi, vaultAbi } from './abi';
import { client, FACTORY } from './chain';

export const KINDS = ['Move liquidity', 'Unlock dev tokens', 'Claim creator fees', 'Change creator fee', 'Change the key', 'Change creator name'] as const;
export const KIND_IDS = ['withdrawLiquidity', 'unlockDev', 'claimFees', 'setCreatorFee', 'rotateKey', 'setCreator'] as const;
export const STATES = ['none', 'waiting', 'executed', 'cancelled'] as const;
export const GRACE = 3 * 86400;

export type Action = { id: number; kind: number; state: number; readyAt: number; to: Address; value: string };
export type Seal = {
  token: Address; vault: Address; creator: Address; name: string; symbol: string; about: string; image: string; link: string;
  delay: number; devAllocation: string; reserveOkb: string; reserveToken: string; virtualOkb: string; creatorFees: string; creatorFeeBps: number;
  liquidityWithdrawn: string; blocked: number; nonce: string; keyHash: `0x${string}`; pendingKeyHash: `0x${string}`; hasRecovery: boolean; actions: Action[];
};

const https = (u: unknown) => (typeof u === 'string' && /^https:\/\//.test(u) ? u.slice(0, 300) : '');
function meta(uri: string) {
  try {
    const m = JSON.parse(uri);
    return { about: String(m.d || '').slice(0, 200), image: https(m.i), link: https(m.x) };
  } catch { return { about: '', image: '', link: '' }; }
}

export async function readSeal(token: string): Promise<Seal | null> {
  if (!FACTORY || !isAddress(token)) return null;
  const vault = await client.readContract({ address: FACTORY, abi: factoryAbi, functionName: 'vaultOfToken', args: [token] });
  if (/^0x0+$/.test(vault)) return null;
  const v = (functionName: any): Promise<any> => client.readContract({ address: vault, abi: vaultAbi, functionName } as any);
  const t = (functionName: any): Promise<any> => client.readContract({ address: token as Address, abi: tokenAbi, functionName } as any);
  const [name, symbol, uri, creator, delay, dev, rOkb, rTok, vOkb, fees, bps, out, blocked, nonce, keyHash, pending, rec, count] = await Promise.all([
    t('name'), t('symbol'), t('uri'), v('creator'), v('delay'), v('devAllocation'), v('reserveOkb'), v('reserveToken'), v('virtualOkb'), v('creatorFees'),
    v('creatorFeeBps'), v('liquidityWithdrawn'), v('blockedAttempts'), v('nonce'), v('keyHash'), v('pendingKeyHash'), v('recoveryHash'), v('actionCount'),
  ]);
  const n = Number(count);
  const ids = Array.from({ length: Math.min(n, 30) }, (_, i) => n - i);
  const raw: any[] = await Promise.all(ids.map((i) => client.readContract({ address: vault, abi: vaultAbi, functionName: 'actions', args: [BigInt(i)] })));
  return {
    token: token as Address, vault, creator, name, symbol, ...meta(uri), delay: Number(delay), devAllocation: String(dev), reserveOkb: String(rOkb), reserveToken: String(rTok),
    virtualOkb: String(vOkb), creatorFees: String(fees), creatorFeeBps: Number(bps), liquidityWithdrawn: String(out), blocked: Number(blocked), nonce: String(nonce),
    keyHash, pendingKeyHash: pending, hasRecovery: !/^0x0+$/.test(rec),
    actions: raw.map((a, i) => ({ id: ids[i], kind: Number(a[0]), state: Number(a[1]), readyAt: Number(a[2]), to: a[3], value: String(a[4]) })),
  };
}

export async function readAll(limit = 60): Promise<{ total: number; seals: Seal[] }> {
  if (!FACTORY) return { total: 0, seals: [] };
  const total = Number(await client.readContract({ address: FACTORY, abi: factoryAbi, functionName: 'launchCount' }));
  const ids = Array.from({ length: Math.min(total, limit) }, (_, i) => total - 1 - i);
  const rows: any[] = await Promise.all(ids.map((i) => client.readContract({ address: FACTORY as Address, abi: factoryAbi, functionName: 'launches', args: [BigInt(i)] })));
  return { total, seals: (await Promise.all(rows.map((r) => readSeal(r[0])))).filter(Boolean) as Seal[] };
}

export const now = () => Math.floor(Date.now() / 1000);
/** Live means it can still run: waiting for its time, or ready and not expired. */
export const live = (s: Seal) => s.actions.filter((a) => a.state === 1 && now() <= a.readyAt + GRACE);
export function status(s: Seal) {
  if (BigInt(s.liquidityWithdrawn) > 0n) return 'moved' as const;
  return live(s).length ? ('waiting' as const) : ('sealed' as const);
}
export const STATUS = { sealed: 'Sealed', waiting: 'Action waiting', moved: 'Liquidity moved' };
export const quiet = (s: Seal) => 6 - new Set([...live(s).map((a) => a.kind), ...(BigInt(s.liquidityWithdrawn) > 0n ? [0] : [])]).size;
export const priceOf = (s: Seal) => (BigInt(s.reserveToken) === 0n ? 0 : (Number(BigInt(s.virtualOkb) + BigInt(s.reserveOkb)) / Number(s.reserveToken)));
export const okb = (wei: string | bigint, d = 4) => { const n = Number(formatEther(BigInt(wei))); return n && n < 10 ** -d ? n.toPrecision(2) : n.toLocaleString('en', { maximumFractionDigits: d }); };
export const amount = (wei: string | bigint) => Number(formatEther(BigInt(wei))).toLocaleString('en', { notation: 'compact', maximumFractionDigits: 2 });
export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
export function span(sec: number) {
  if (sec <= 0) return 'now';
  if (sec % 3600 === 0 && sec <= 259200) return `${sec / 3600}h`;
  const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
  return d ? `${d}d${h ? ` ${h}h` : ''}` : h ? `${h}h${m ? ` ${m}m` : ''}` : m ? `${m}m ${Math.floor(sec % 60)}s` : `${Math.floor(sec)}s`;
}
export function describe(a: Action, symbol = 'tokens') {
  if (a.kind === 0) return `Move ${okb(a.value)} OKB of liquidity`;
  if (a.kind === 1) return `Unlock ${amount(a.value)} dev ${symbol}`;
  if (a.kind === 2) return `Claim ${okb(a.value)} OKB of creator fees`;
  if (a.kind === 3) return `Set creator fee to ${Number(a.value) / 100}%`;
  return a.kind === 4 ? 'Hand control to a new key' : `Show ${short(a.to)} as creator`;
}
