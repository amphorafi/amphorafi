'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { PrivyProvider, usePrivy, useWallets } from '@privy-io/react-auth';
import { createWalletClient, custom, numberToHex } from 'viem';
import { robinhood, EXPLORER } from '../../lib/chain';

// Put an EIP-1193 provider on Robinhood Chain, adding the chain first if the wallet does not know it.
async function ensureChain(provider) {
  const want = numberToHex(robinhood.id);
  const have = await provider.request({ method: 'eth_chainId' });
  if (have?.toLowerCase() === want) return;
  try {
    await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: want }] });
  } catch (e) {
    if (e?.code !== 4902 && e?.data?.originalError?.code !== 4902) throw e;
    await provider.request({
      method: 'wallet_addEthereumChain',
      params: [{
        chainId: want,
        chainName: robinhood.name,
        nativeCurrency: robinhood.nativeCurrency,
        rpcUrls: robinhood.rpcUrls.default.http,
        blockExplorerUrls: [EXPLORER],
      }],
    });
  }
}

function walletClientFor(provider, address) {
  return createWalletClient({ account: address, chain: robinhood, transport: custom(provider) });
}

// One wallet API for the whole app: { address, connect, disconnect, error, ready }.
// Privy runs when NEXT_PUBLIC_PRIVY_APP_ID is set; otherwise a browser wallet is used directly.
const WalletCtx = createContext({
  address: null,
  connect: () => {},
  disconnect: () => {},
  error: null,
  ready: false,
  getWalletClient: async () => {
    throw new Error('Connect a wallet first.');
  },
});
const APP_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID;

function PrivyBridge({ children }) {
  const { ready, authenticated, login, logout, user } = usePrivy();
  const { wallets } = useWallets();
  const address = authenticated ? wallets[0]?.address || user?.wallet?.address || null : null;
  const getWalletClient = useCallback(async () => {
    const w = wallets.find((x) => x.address?.toLowerCase() === address?.toLowerCase()) || wallets[0];
    if (!w) throw new Error('Connect a wallet first.');
    await w.switchChain(robinhood.id);
    const provider = await w.getEthereumProvider();
    return walletClientFor(provider, w.address);
  }, [wallets, address]);
  return (
    <WalletCtx.Provider value={{ address, connect: login, disconnect: logout, error: null, ready, getWalletClient }}>
      {children}
    </WalletCtx.Provider>
  );
}

function InjectedBridge({ children }) {
  const [address, setAddress] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const eth = window.ethereum;
    if (!eth) return;
    eth.request({ method: 'eth_accounts' }).then((a) => setAddress(a?.[0] || null)).catch(() => {});
    const onChange = (a) => setAddress(a?.[0] || null);
    eth.on?.('accountsChanged', onChange);
    return () => eth.removeListener?.('accountsChanged', onChange);
  }, []);

  const connect = useCallback(async () => {
    setError(null);
    const eth = window.ethereum;
    if (!eth) {
      setError('No browser wallet found. Install one to connect.');
      return;
    }
    try {
      const a = await eth.request({ method: 'eth_requestAccounts' });
      setAddress(a?.[0] || null);
    } catch (e) {
      setError(e?.code === 4001 ? 'Connection was declined in the wallet.' : 'Could not connect the wallet.');
    }
  }, []);

  const getWalletClient = useCallback(async () => {
    const eth = window.ethereum;
    if (!eth || !address) throw new Error('Connect a wallet first.');
    await ensureChain(eth);
    return walletClientFor(eth, address);
  }, [address]);

  return (
    <WalletCtx.Provider value={{ address, connect, disconnect: () => setAddress(null), error, ready: true, getWalletClient }}>
      {children}
    </WalletCtx.Provider>
  );
}

export function WalletProvider({ children }) {
  if (!APP_ID) return <InjectedBridge>{children}</InjectedBridge>;
  return (
    <PrivyProvider
      appId={APP_ID}
      config={{
        appearance: { theme: 'dark', accentColor: '#D4703F', logo: '/amphora-mark.svg', landingHeader: 'Sign in to Amphora' },
        loginMethods: ['wallet', 'email', 'google', 'twitter'],
        defaultChain: robinhood,
        supportedChains: [robinhood],
        embeddedWallets: { ethereum: { createOnLogin: 'users-without-wallets' } },
      }}
    >
      <PrivyBridge>{children}</PrivyBridge>
    </PrivyProvider>
  );
}

export function useWallet() {
  return useContext(WalletCtx);
}

export function short(a) {
  return a ? `${a.slice(0, 6)}…${a.slice(-4)}` : '';
}

export function WalletButton() {
  const { address, connect, disconnect, ready } = useWallet();
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  if (!address) {
    return (
      <button type="button" className="ab-btn" onClick={connect} disabled={!ready}>
        Connect wallet
      </button>
    );
  }
  return (
    <div className="wb" ref={box}>
      <button type="button" className="ab-btn ab-btn-on mono" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {short(address)}
      </button>
      {open && (
        <div className="wb-menu">
          <button type="button" onClick={() => { navigator.clipboard?.writeText(address); setOpen(false); }}>Copy address</button>
          <button type="button" onClick={() => { disconnect(); setOpen(false); }}>Disconnect</button>
        </div>
      )}
    </div>
  );
}
