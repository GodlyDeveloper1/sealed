import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import * as ml from 'xlayer-pqc/ml-dsa';
import { hexToBytes, bytesToHex } from 'viem';
const S = 'http://127.0.0.1:3000', RPC = 'http://127.0.0.1:8546', A = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266', T = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8', PW = 'correct horse battery';
const rpc = async (method, params = []) => (await (await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json()).result;
const get = async (p) => (await fetch(S + p)).json();
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu', '--disable-3d-apis'] });
const ctx = await br.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
let skew = 0; await ctx.exposeFunction('__skew', () => skew);
await ctx.addInitScript(({ A, RPC }) => {
  const k = Number(sessionStorage.skew || 0), n = Date.now.bind(Date); Date.now = () => n() + Number(sessionStorage.skew || k) * 1000;
  window.okxwallet = { isOkxWallet: true, on() {}, request: async ({ method, params = [] }) => { if (method === 'eth_requestAccounts' || method === 'eth_accounts') return [A]; const r = await (await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json(); if (r.error) throw Object.assign(new Error(r.error.message), r.error); return r.result; } };
}, { A, RPC });
const p = await ctx.newPage(), errs = [];
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/WebGL|404/.test(m.text()) && errs.push(m.text()));
p.setDefaultTimeout(25000);
const ok = (t) => console.log('ok  ', t), btn = (n) => p.getByRole('button', { name: n, exact: false }).first();
const connect = async () => { await p.locator('nav').getByRole('button', { name: 'Connect wallet' }).click(); assert.equal(await p.locator('dialog .wl').first().innerText().then((t) => t.split('\n')[0]), 'OKX Wallet'); await p.locator('dialog').getByRole('button', { name: /OKX Wallet/ }).click(); await p.locator('nav').getByText('0xf39F').waitFor(); };
const jump = async (s) => { skew += s; await rpc('evm_increaseTime', [s]); await rpc('evm_mine'); await p.evaluate((v) => (sessionStorage.skew = v), skew); };
const seal = (t) => get(`/api/seal/${t}?x=${Math.random()}`);

// deploy from the browser wallet
await p.goto(S + '/deploy'); await connect(); ok('wallet picker opens, OKX first');
await p.fill('#t', T); await btn('Show the exact cost').click(); await p.getByText('Total cost').waitFor(); await btn('Deploy with my wallet').click(); await p.getByText('Deployed.').waitFor(); ok('factory deployed from the browser: ' + (await p.locator('.msg code').innerText()));
// launch
await p.goto(S + '/launch'); await connect();
await p.fill('#n', 'Paper Tiger'); await p.fill('#s', 'papr'); await p.fill('#d', 'A calm coin'); await btn('6 hours').click(); await btn('Next: make your key').click();
await p.fill('#p', PW); await p.fill('#p2', PW);
const files = []; p.on('download', async (d) => { const f = '/tmp/' + d.suggestedFilename(); await d.saveAs(f); files.push(f); });
await btn('Make and download my key').click(); await p.getByText('I can see the files').click(); assert.equal(files.length, 2); ok('two encrypted key files: ' + files.join(' '));
await btn('Next: launch').click(); await p.fill('#b', '0.5'); await btn('Launch').click(); await p.getByText('It is live.').waitFor(); ok('launched with a real ML-DSA-65 signature');
const token = (await p.getByText('Open the token page').getAttribute('href')).split('/').pop(); await p.goto(`${S}/token/${token}`); await connect();
let s = await seal(token); assert.equal(s.status, 'sealed'); assert.equal(s.symbol, 'PAPR');
// trade
await p.fill('#amt', '2'); await btn('Buy PAPR').click(); await p.getByText('Done.').first().waitFor(); ok('bought');
await btn('Sell').click(); await p.getByText('sell all').click(); await btn('Sell PAPR').click(); await p.waitForFunction(() => /Done\./.test(document.querySelector('.trade')?.textContent || '')); await p.waitForTimeout(400); ok('sold');
await btn('Buy').click(); await p.fill('#amt', '3'); await btn('Buy PAPR').click(); await p.waitForTimeout(1500);
// attack
await btn('Try to break in').click(); await p.getByText('Blocked, and recorded onchain').waitFor(); s = await seal(token); assert.equal(s.blockedAttempts, 1); ok('live attack blocked and counted onchain');
// wrong password, then real
const unlock = async (f, pw = PW) => { await p.setInputFiles('#kf', f); await p.fill('#kp', pw); await btn('Open key').click(); };
const main = files.find((f) => /main/.test(f)), rec = files.find((f) => /recovery/.test(f));
await unlock(main, 'wrong password'); await p.getByText('Wrong password').waitFor(); ok('wrong password rejected');
await unlock(main); await p.getByText('Main key open').waitFor();
await p.getByRole('button', { name: /Use all/ }).click(); await btn('Sign and announce').click(); await p.getByText(/Unlock .* dev PAPR/).first().waitFor(); s = await seal(token); assert.equal(s.waiting[0].action, 'unlockDev'); assert.equal(s.status, 'waiting'); ok('dev unlock announced, page shows it');
assert.ok(await p.getByRole('button', { name: /Ready in/ }).isDisabled()); ok('cannot run early');
await p.selectOption('#kd', '0'); await p.fill('#va', '1'); await btn('Sign and announce').click(); await p.getByText('Move 1 OKB of liquidity').first().waitFor(); ok('liquidity pull announced');
await p.screenshot({ path: '/tmp/token.png', fullPage: true });
// recovery key cancels the pull
await p.reload(); await connect(); await unlock(rec); await p.getByText('Recovery key open').waitFor();
await p.locator('.act', { hasText: 'Move 1 OKB' }).getByRole('button', { name: 'Cancel' }).click(); await p.locator('.act', { hasText: 'Move 1 OKB' }).getByText('Cancelled').waitFor({ timeout: 60000 }); ok('recovery key (SLH-DSA) cancelled the pull');
// time passes, run the unlock
await jump(6 * 3600 + 5); await p.reload(); await connect(); await unlock(main); await p.getByText('Main key open').waitFor(); await btn('Run it').click(); await p.locator('.act', { hasText: 'dev PAPR' }).getByText('Done').waitFor(); s = await seal(token); assert.equal(s.devTokensSealedWei, '0'); ok('dev unlock ran after the wait');
// rotate key
await p.selectOption('#kd', '4'); await p.fill('#np', PW); await btn('Sign and announce').click(); await p.getByText('Hand control to a new key').first().waitFor(); const next = files.find((f) => /new-main/.test(f)); await jump(6 * 3600 + 5); await p.reload(); await connect(); await unlock(main); await p.getByText('Main key open').waitFor(); await btn('Run it').click(); await p.waitForTimeout(2500); await p.reload(); await connect(); await unlock(next); await btn('Take over with this key').click(); await p.getByText('Done.').first().waitFor(); await p.waitForTimeout(1500); await p.reload(); await connect(); await unlock(main); await p.getByText('does not control this token').waitFor(); ok('key replaced, old key is dead');
// real liquidity move with the new key flips the public status
await unlock(next); await p.getByText('Main key open').waitFor(); await p.selectOption('#kd', '0'); await p.fill('#va', '0.5'); await btn('Sign and announce').click(); await p.getByText('Move 0.5 OKB').first().waitFor(); await jump(6 * 3600 + 5); await p.reload(); await connect(); await unlock(next); await p.getByText('Main key open').waitFor(); await btn('Run it').click(); await p.locator('.pill.moved').waitFor(); s = await seal(token); assert.equal(s.liquidityMoved, true); ok('liquidity move changes the public status');
// agent API launch
const k = ml.generate(), body = { creator: A, name: 'Agent Coin', symbol: 'AGNT', devPercent: 0, noticeSeconds: 86400 }, post = async (b) => (await fetch(S + '/api/launch', { method: 'POST', body: JSON.stringify(b) })).json();
assert.match((await post({ ...body, noticeSeconds: 5 })).error, /noticeSeconds/);
const { digest } = await post(body), done = await post({ ...body, publicKey: bytesToHex(k.publicKey), signature: bytesToHex(ml.sign(k.secretKey, hexToBytes(digest))) });
const h = await rpc('eth_sendTransaction', [{ from: A, to: done.transaction.to, data: done.transaction.data, value: '0x' + BigInt(done.transaction.value).toString(16) }]); assert.equal((await rpc('eth_getTransactionReceipt', [h])).status, '0x1'); await new Promise((r) => setTimeout(r, 1500)); const l = await get('/api/tokens?x=1'); assert.equal(l.total, 2); assert.equal(l.tokens[0].symbol, 'AGNT'); ok('agent launched through the API');
assert.equal((await fetch(`${S}/api/seal/${T}`)).status, 404); assert.equal((await fetch(`${S}/api/seal/nope`)).status, 400);
// verify page
await p.goto(S + '/verify'); await p.fill('form input', T); await btn('Check').click(); await p.getByText('Not a Sealed token').waitFor(); await btn('Ask the chain').click(); await p.getByText('SLH-DSA rejects').waitFor({ timeout: 90000 }); assert.equal(await p.locator('.kvs b', { hasText: 'Yes' }).count(), 4); await p.fill('form input', token); await btn('Check').click(); await p.waitForURL('**/token/**'); ok('verify page and precompile probe');
for (const u of ['/', '/explore', '/docs', '/agents', '/security', '/pricing', '/roadmap', '/about', '/terms', '/privacy', '/agents.md', '/llms.txt', `/api/card/${token}`, '/api/card/sealed']) { const r = await p.goto(S + u); assert.equal(r.status(), 200, u); if (!u.includes('.') && !u.startsWith('/api')) for (const w of [390, 1280]) { await p.setViewportSize({ width: w, height: 850 }); await p.waitForTimeout(350); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow ' + u + w); } } ok('all pages load, no sideways scroll');
console.log('token', token, 'errors', errs); await br.close();
