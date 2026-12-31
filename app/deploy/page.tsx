import type { Metadata } from 'next';
import Deploy from '@/components/Deploy';
export const metadata: Metadata = { title: 'Deploy', robots: { index: false } };
export default function Page() { return <Deploy />; }
