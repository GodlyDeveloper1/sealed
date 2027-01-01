import { createPublicClient, defineChain, fallback, http } from 'viem';

const id = Number(process.env.NEXT_PUBLIC_CHAIN_ID || 196);
const rpcs = (process.env.NEXT_PUBLIC_RPC_URL || 'https://rpc.xlayer.tech,https://xlayerrpc.okx.com').split(',');
// Live on X Layer mainnet since 2 January 2027. Set NEXT_PUBLIC_FACTORY only to use a different one.
export const FACTORY = (process.env.NEXT_PUBLIC_FACTORY || '0x35C1dAdBeabe449a64823449dacAe148374eCe26') as `0x${string}` | '';
export const SITE = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');
export const GITHUB = 'https://github.com/GodlyDeveloper1';
export const X_DEV = 'https://x.com/DiagurenDev';
export const EXPLORER = 'https://www.okx.com/web3/explorer/xlayer';
export const xlayer = defineChain({
  id,
  name: id === 196 ? 'X Layer' : 'Local test chain',
  nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
  rpcUrls: { default: { http: rpcs } },
  blockExplorers: { default: { name: 'OKX Explorer', url: EXPLORER } },
});
export const client = createPublicClient({ chain: xlayer, transport: fallback(rpcs.map((u) => http(u, { batch: { wait: 12, batchSize: 60 } }))) });
export const addrUrl = (a: string) => `${EXPLORER}/address/${a}`;
export const txUrl = (h: string) => `${EXPLORER}/tx/${h}`;
export const ML_DSA = '0x786c617965720000000000000000000000000100' as const;
export const SLH_DSA = '0x786c617965720000000000000000000000000101' as const;
