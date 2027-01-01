'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { GITHUB, X_DEV } from '@/lib/chain';
import { Mark } from './ui';
import { WalletButton, WalletProvider } from './Wallet';

const NAV = [['Launch', '/launch'], ['Explore', '/explore'], ['Verify', '/verify'], ['Forge it', '/forge'], ['Security', '/security'], ['Docs', '/docs'], ['For agents', '/agents']];
export default function Shell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false), path = usePathname();
  useEffect(() => setOpen(false), [path]);
  return <WalletProvider>
    <a className="skip" href="#main">Skip to content</a>
    <nav aria-label="Main"><Link className="logo" href="/"><Mark />Sealed</Link>{NAV.map(([t, h]) => <Link key={h} className="l" href={h} aria-current={path === h ? 'page' : undefined}>{t}</Link>)}
      <WalletButton /><button className="menu" type="button" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}><svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d={open ? 'M6 6l12 12M18 6 6 18' : 'M4 9h16M4 15h16'} /></svg></button></nav>
    <div className={`sheet ${open ? 'on' : ''}`}>{[...NAV, ['Pricing', '/pricing'], ['Roadmap', '/roadmap'], ['About', '/about']].map(([t, h]) => <Link key={h} href={h}>{t}</Link>)}</div>
    <main id="main">{children}</main>
    <footer className="foot"><div className="wrap cols"><div><Link className="logo" href="/"><Mark />Sealed</Link><p style={{ marginTop: 14, maxWidth: '22em' }}>Token launches on X Layer, controlled by post-quantum keys. Sealed is not a safety rating.</p></div>
      <div><b>Product</b><Link href="/launch">Launch</Link><Link href="/explore">Explore</Link><Link href="/verify">Verify</Link><Link href="/pricing">Pricing</Link></div>
      <div><b>Learn</b><Link href="/docs">Docs</Link><Link href="/security">Security</Link><Link href="/agents">For agents</Link><Link href="/roadmap">Roadmap</Link></div>
      <div><b>Company</b><Link href="/about">About</Link><a href={X_DEV} target="_blank" rel="noreferrer">X</a><a href={GITHUB} target="_blank" rel="noreferrer">GitHub</a><Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link></div></div>
      <div className="word" aria-hidden="true">Sealed</div></footer>
  </WalletProvider>;
}
