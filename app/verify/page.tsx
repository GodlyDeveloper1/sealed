import type { Metadata } from 'next';
import Verify from '@/components/Verify';
export const metadata: Metadata = { title: 'Verify a token' };
export default function Page() { return <Verify />; }
