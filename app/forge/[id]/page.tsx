import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Go } from '@/components/ui';
import { unpack } from '@/lib/forge';
type P = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { id } = await params, f = unpack(id);
  return f ? { title: `@${f.name} tried to forge the key`, description: 'Rejected. Draw your own fake signature and try to fool the maths.', openGraph: { images: [{ url: `/api/forge/${id}`, width: 1200, height: 630 }] }, robots: { index: false } } : {};
}
export default async function Page({ params }: P) {
  const { id } = await params, f = unpack(id);
  if (!f) notFound();
  return <div className="wrap body fg" style={{ paddingTop: 130 }}><div className="fgOut"><img src={`/api/forge/${id}`} alt={`Forgery card for @${f.name}: ${f.hit} of 3,309 bytes matched by luck, rejected`} width={1200} height={630} /><div><h1>@{f.name} tried to forge the key.</h1><p>Real ML-DSA-65 maths said no. Your turn: draw a signature and see if you can fool it. Free, no wallet.</p><Go href="/forge">Try to forge it</Go></div></div></div>;
}
