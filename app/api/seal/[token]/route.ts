import { isAddress } from 'viem';
import { json, view } from '@/lib/api';
import { FACTORY } from '@/lib/chain';
import { readSeal } from '@/lib/read';
export const dynamic = 'force-dynamic';
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isAddress(token)) return json({ error: 'Invalid token address' }, 400);
  if (!FACTORY) return json({ error: 'Contracts are not deployed yet' }, 503);
  try { const s = await readSeal(token); return s ? json(view(s), 200, 5) : json({ sealedByUs: false, token }, 404); } catch { return json({ error: 'X Layer could not be reached' }, 502); }
}
