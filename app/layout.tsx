import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import Shell from '@/components/Shell';
import { SITE } from '@/lib/chain';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: 'Sealed: token launches controlled by post-quantum keys', template: '%s | Sealed' },
  description: 'Launch a token on X Layer with its liquidity, dev allocation and fees sealed behind a post-quantum key. Buyers can sell at any time.',
  openGraph: { images: ['/api/card/sealed'] }, twitter: { card: 'summary_large_image' },
};
export const viewport: Viewport = { themeColor: '#050505' };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><Shell>{children}</Shell></body></html>;
}
