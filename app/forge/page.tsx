import type { Metadata } from 'next';
import Forge from '@/components/Forge';
export const metadata: Metadata = { title: 'Forge it', description: 'Draw a fake post-quantum signature and try to fool the maths. Free, no wallet needed.' };
export default function Page() { return <Forge />; }
