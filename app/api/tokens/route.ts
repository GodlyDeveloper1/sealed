import { json, view } from '@/lib/api';
import { FACTORY } from '@/lib/chain';
import { readAll } from '@/lib/read';
export const dynamic = 'force-dynamic';
export async function GET() {
  if (!FACTORY) return json({ error: 'Contracts are not deployed yet' }, 503);
  try { const { total, seals } = await readAll(); return json({ total, shown: seals.length, tokens: seals.map(view) }, 200, 10); } catch { return json({ error: 'X Layer could not be reached' }, 502); }
}
