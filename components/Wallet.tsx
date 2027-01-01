'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createWalletClient, custom, type Address } from 'viem';
import { client, xlayer } from '@/lib/chain';
import { short } from '@/lib/read';

type Ctx = { address?: Address; open: () => void; send: (tx: any) => Promise<`0x${string}`>; deploy: (tx: any) => Promise<`0x${string}`> };
const C = createContext<Ctx>({} as Ctx);
export const useWallet = () => useContext(C);
export const nice = (e: any) => {
  const m = String(e?.shortMessage || e?.message || e);
  const name = e?.walk?.((x: any) => x?.data?.errorName)?.data?.errorName;
  const plain: Record<string, string> = { BadSignature: 'The chain rejected this signature. Refresh and sign again.', TooEarly: 'The wait is not over yet.', Expired: 'This action expired. Queue it again.', Slippage: 'The price moved past your limit. Try again.', InsufficientLiquidity: 'There is not enough OKB in the sale for this sell.', BadAction: 'The vault does not allow that amount or address.', FeeTooLow: 'The launch fee is missing.', BadParams: 'Check the token details.' };
  if (name && plain[name]) return plain[name];
  if (/reject|denied/i.test(m)) return 'You cancelled it in your wallet.';
  if (/insufficient funds|exceeds the balance/i.test(m)) return 'This wallet does not have enough OKB.';
  return m.split('\n')[0].slice(0, 200);
};
const WC = process.env.NEXT_PUBLIC_WC_PROJECT_ID;

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<Address>(), [found, setFound] = useState<any[]>([]), [err, setErr] = useState(''), [busy, setBusy] = useState(''), [up, setUp] = useState(false);
  const prov = useRef<any>(null), dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    setUp(true);
    const on = (e: any) => setFound((f) => (f.some((x) => x.info.rdns === e.detail.info.rdns) ? f : [...f, e.detail]));
    addEventListener('eip6963:announceProvider', on);
    dispatchEvent(new Event('eip6963:requestProvider'));
    return () => removeEventListener('eip6963:announceProvider', on);
  }, []);
  const w = !up ? ({} as any) : (window as any);
  const pick = (re: RegExp) => found.find((x) => re.test(x.info.rdns))?.provider;
  const okx = pick(/okx|okex/) || w.okxwallet;
  const mm = pick(/^io\.metamask$/) || (w.ethereum?.isMetaMask && !w.ethereum?.isOkxWallet ? w.ethereum : null);
  const rest = found.filter((x) => !/okx|okex|io\.metamask/.test(x.info.rdns));

  const use = useCallback(async (name: string, get: () => Promise<any>) => {
    setErr(''); setBusy(name);
    try {
      const p = await get();
      const [a] = await p.request({ method: 'eth_requestAccounts' });
      prov.current = p; setAddress(a); dlg.current?.close();
      p.on?.('accountsChanged', (l: Address[]) => prov.current === p && setAddress(l[0]));
      p.on?.('disconnect', () => prov.current === p && p.isWalletConnect && setAddress(undefined));
    } catch (e) { setErr(nice(e)); }
    setBusy('');
  }, []);
  const wallet = useCallback(async () => {
    const p = prov.current;
    if (!p || !address) { dlg.current?.showModal(); throw new Error('Connect a wallet first.'); }
    const hex = `0x${xlayer.id.toString(16)}`;
    if (Number(await p.request({ method: 'eth_chainId' })) !== xlayer.id) {
      try { await p.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: hex }] }); } catch (e: any) {
        if (e?.code === 4001) throw e;
        await p.request({ method: 'wallet_addEthereumChain', params: [{ chainId: hex, chainName: xlayer.name, nativeCurrency: xlayer.nativeCurrency, rpcUrls: xlayer.rpcUrls.default.http, blockExplorerUrls: [xlayer.blockExplorers!.default.url] }] });
      }
    }
    return createWalletClient({ account: address, chain: xlayer, transport: custom(p) });
  }, [address]);
  // X Layer costs about 0.02 gwei. Some wallets guess a tip fifty times higher, so always suggest the real price.
  const fees = async () => { const g = await client.getGasPrice(); return { maxFeePerGas: g * 2n, maxPriorityFeePerGas: g / 20n }; };
  const done = async (hash: `0x${string}`) => { const r = await client.waitForTransactionReceipt({ hash }); if (r.status !== 'success') throw new Error('The transaction failed onchain.'); return hash; };
  // simulate first: a doomed transaction never reaches the wallet, so nobody pays gas for it
  const send = async (tx: any) => { const c = await wallet(); await client.simulateContract({ account: address, ...tx }); return done(await c.writeContract({ ...tx, ...(await fees()) })); };
  const deploy = async (tx: any) => done(await (await wallet()).deployContract({ ...tx, ...(await fees()) }));

  const Row = ({ name, tag, get, href }: any) => href
    ? <a className="wl" href={href} target="_blank" rel="noreferrer">{name}<span>{tag}</span></a>
    : <button className="wl" type="button" disabled={!!busy} onClick={() => use(name, get)}>{name}<span>{busy === name ? 'Opening…' : tag}</span></button>;
  const mobile = up && /iphone|ipad|android/i.test(navigator.userAgent);
  const okxLink = mobile ? `https://www.okx.com/download?deeplink=${encodeURIComponent(`okx://wallet/dapp/url?dappUrl=${encodeURIComponent(w.location?.href || '')}`)}` : 'https://web3.okx.com/download';
  return (
    <C.Provider value={{ address, open: () => dlg.current?.showModal(), send, deploy }}>
      {children}
      <dialog ref={dlg} onClick={(e) => e.target === dlg.current && dlg.current?.close()} aria-labelledby="wh">
        <h3 id="wh">{address ? 'Wallet' : 'Connect a wallet'}</h3>
        {address ? <>
          <p>{short(address)}</p>
          <button className="wl" type="button" onClick={() => { prov.current?.isWalletConnect && prov.current.disconnect(); prov.current = null; setAddress(undefined); dlg.current?.close(); }}>Disconnect</button>
        </> : <>
          {okx ? <Row name="OKX Wallet" tag="Recommended" get={async () => okx} /> : <Row name="OKX Wallet" tag={mobile ? 'Open app' : 'Install'} href={okxLink} />}
          {mm ? <Row name="MetaMask" tag="Detected" get={async () => mm} /> : <Row name="MetaMask" tag={mobile ? 'Open app' : 'Install'} href={mobile ? `https://metamask.app.link/dapp/${w.location?.host || ''}` : 'https://metamask.io/download'} />}
          {rest.map((x) => <Row key={x.info.rdns} name={x.info.name} tag="Detected" get={async () => x.provider} />)}
          {WC ? <Row name="WalletConnect" tag="Scan a code" get={async () => {
            const { EthereumProvider } = await import('@walletconnect/ethereum-provider');
            const p = await EthereumProvider.init({ projectId: WC, optionalChains: [xlayer.id], showQrModal: true, rpcMap: { [xlayer.id]: xlayer.rpcUrls.default.http[0] } });
            dlg.current?.close(); await p.connect(); return p;
          }} /> : <button className="wl" type="button" disabled>WalletConnect<span>Not set up yet</span></button>}
          {err && <p role="alert" className="bad">{err}</p>}
        </>}
        <button className="wl plain" type="button" onClick={() => dlg.current?.close()}>Close</button>
      </dialog>
    </C.Provider>
  );
}
export function WalletButton() {
  const { address, open } = useWallet();
  return <button className="btn" type="button" onClick={open}>{address ? short(address) : 'Connect wallet'}</button>;
}
