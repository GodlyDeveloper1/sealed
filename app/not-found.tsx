import { Go, Head } from '@/components/ui';
export default function NotFound() { return <Head title="Nothing here." q={1}><p>That page does not exist.</p><div className="row"><Go href="/">Go home</Go></div></Head>; }
