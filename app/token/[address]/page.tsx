import type { Metadata } from 'next';
import Token from '@/components/Token';
import { readSeal, status, STATUS } from '@/lib/read';

type P = { params: Promise<{ address: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { address } = await params, s = await readSeal(address).catch(() => null);
  if (!s) return { title: 'Token' };
  return { title: `${s.name} (${s.symbol})`, description: `${STATUS[status(s)]}. See what the creator of ${s.name} can still do.`, openGraph: { images: [`/api/card/${address}`] } };
}
export default async function Page({ params }: P) { return <Token address={(await params).address} />; }
