import type { Metadata } from 'next';
import Launch from '@/components/Launch';
export const metadata: Metadata = { title: 'Launch a token' };
export default function Page() { return <Launch />; }
