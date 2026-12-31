import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { okb, readSeal, span, status, STATUS } from '@/lib/read';
export const dynamic = 'force-dynamic';
const font = (w: number) => readFile(join(process.cwd(), `public/fonts/sora-${w}.ttf`));
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params, s = token === 'sealed' ? null : await readSeal(token).catch(() => null), [light, bold] = await Promise.all([font(300), font(600)]);
  const moved = s && status(s) === 'moved', n = [...(s ? s.token.slice(2) : 'c9f2a7d1e6b3480f5d2c')].map((c) => parseInt(c, 16) || 0);
  const Fact = ({ a, b }: { a: string; b: string }) => <div style={{ display: 'flex', flexDirection: 'column', marginRight: 34 }}><div style={{ fontSize: 48, fontWeight: 300, letterSpacing: -3 }}>{b}</div><div style={{ fontSize: 19, color: '#a9a9a2' }}>{a}</div></div>;
  return new ImageResponse(<div style={{ width: '100%', height: '100%', display: 'flex', background: '#050505', color: '#fff', fontFamily: 'Sora', padding: 40 }}>
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: '24px 40px 16px 24px' }}><div style={{ display: 'flex', fontSize: 30, fontWeight: 600 }}>Sealed</div>
      <div style={{ display: 'flex', fontSize: s ? Math.max(52, Math.min(92, 1100 / s.name.length)) : 70, fontWeight: 600, letterSpacing: -4, lineHeight: 1.08, marginTop: 'auto' }}>{s ? s.name : 'Money only moves when a post-quantum key says so.'}</div>
      {s && <div style={{ display: 'flex', fontSize: 30, color: '#a9a9a2', marginTop: 10 }}>{s.symbol} on X Layer</div>}
      {s && <div style={{ display: 'flex', marginTop: 'auto' }}><Fact a="public notice" b={span(s.delay)} /><Fact a="OKB in the sale" b={okb(s.reserveOkb, 2)} /><Fact a="attacks blocked" b={String(s.blocked)} /></div>}{!s && <div style={{ display: 'flex', marginTop: 'auto', fontSize: 26, color: '#a9a9a2' }}>Token launches on X Layer</div>}</div>
    <div style={{ width: 400, display: 'flex', flexDirection: 'column', background: moved ? '#2a2a27' : '#ffc91f', color: moved ? '#fff' : '#050505', borderRadius: 48, padding: 40 }}><div style={{ display: 'flex', flexWrap: 'wrap', width: 320 }}>{Array.from({ length: 16 }, (_, i) => { const d = 22 + (n[i + 4] / 15) * 48; return <div key={i} style={{ width: 80, height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div style={{ width: d, height: d, borderRadius: 99, background: moved ? '#fff' : '#050505' }} /></div>; })}</div><div style={{ display: 'flex', marginTop: 'auto', fontSize: 40, fontWeight: 600, letterSpacing: -2 }}>{s ? STATUS[status(s)] : 'Sealed'}</div></div>
  </div>, { width: 1200, height: 630, fonts: [{ name: 'Sora', data: light, weight: 300 }, { name: 'Sora', data: bold, weight: 600 }], headers: { 'Cache-Control': 'public, s-maxage=60' } });
}
