import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { size, unpack, W } from '@/lib/forge';
const font = (w: number) => readFile(join(process.cwd(), `public/fonts/sora-${w}.ttf`));
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const f = unpack((await params).id);
  if (!f) return new Response('Not found', { status: 404 });
  const [light, bold] = await Promise.all([font(300), font(600)]);
  const rects = f.dots.map((d, i) => { const r = (d ? size(i) : 0.1) * 10.5, x = 24 + (i % W) * 23.4, y = 24 + Math.floor(i / W) * 23.4; return `<rect x="${(x - r).toFixed(1)}" y="${(y - r).toFixed(1)}" width="${(r * 2).toFixed(1)}" height="${(r * 2).toFixed(1)}" rx="${(r * 0.6).toFixed(1)}"/>`; }).join('');
  const svg = `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="776" height="494" fill="#050505">${rects}</svg>`).toString('base64')}`;
  return new ImageResponse(<div style={{ width: '100%', height: '100%', display: 'flex', background: '#ffc91f', fontFamily: 'Sora', padding: 28, position: 'relative' }}>
    <img src={svg} width={776} height={494} style={{ position: 'absolute', left: 20, top: 30 }} />
    <div style={{ position: 'absolute', left: 250, top: 494, display: 'flex', background: '#050505', color: '#fff', borderRadius: 24, padding: '4px 32px 12px', fontSize: 64, fontWeight: 600, letterSpacing: -3, transform: 'rotate(-3deg)' }}>Rejected</div>
    <div style={{ marginLeft: 'auto', width: 352, height: 574, background: '#050505', borderRadius: 40, color: '#fff', display: 'flex', flexDirection: 'column', padding: '28px 36px' }}>
      <div style={{ display: 'flex', fontSize: 27, fontWeight: 600 }}>Sealed</div><div style={{ display: 'flex', fontSize: 128, fontWeight: 300, letterSpacing: -9, marginTop: 24 }}>{f.hit}</div>
      <div style={{ display: 'flex', fontSize: 20, color: '#a9a9a2' }}>{f.hit === 1 ? 'byte' : 'bytes'} matched by luck</div><div style={{ display: 'flex', fontSize: 20, color: '#a9a9a2' }}>out of 3,309</div>
      <div style={{ display: 'flex', marginTop: 'auto', fontSize: Math.min(34, 440 / (f.name.length + 1)), fontWeight: 600, color: '#ffc91f' }}>@{f.name}</div><div style={{ display: 'flex', fontSize: 20, marginTop: 6 }}>tried to forge the key</div><div style={{ display: 'flex', fontSize: 17, color: '#a9a9a2', marginTop: 10 }}>sealed.diaguren.xyz/forge</div></div>
  </div>, { width: 1200, height: 630, fonts: [{ name: 'Sora', data: light, weight: 300 }, { name: 'Sora', data: bold, weight: 600 }], headers: { 'Cache-Control': 'public, max-age=31536000, immutable' } });
}
