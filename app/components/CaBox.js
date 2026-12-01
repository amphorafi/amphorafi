'use client';

import { useState } from 'react';
import { AMP_CA, X_URL, X_HANDLE } from './Social';

const EXPLORER = (process.env.NEXT_PUBLIC_ELYSIUM_EXPLORER_URL || 'https://elysium.kinetiq.xyz/explorer').replace(/\/$/, '');

function CopyIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="12" height="12" rx="2.5" />
      <path d="M15 9V5.5A2.5 2.5 0 0 0 12.5 3h-7A2.5 2.5 0 0 0 3 5.5v7A2.5 2.5 0 0 0 5.5 15H9" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

// The $AMP contract address with copy and explorer links. Until the address is set it points to X.
export default function CaBox({ className = '' }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(AMP_CA);
    } catch {
      const t = document.createElement('textarea');
      t.value = AMP_CA;
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  if (!AMP_CA) {
    return (
      <a className={`ca ca-soon ${className}`} href={X_URL} target="_blank" rel="noopener noreferrer">
        <span className="ca-label mono">$AMP CA</span>
        <span className="ca-addr">Drops first on X, follow @{X_HANDLE}</span>
        <span className="ca-btn" aria-hidden="true">→</span>
      </a>
    );
  }

  return (
    <div className={`ca ${className}`}>
      <span className="ca-label mono">$AMP CA</span>
      <a className="ca-addr mono" href={`${EXPLORER}/token/${AMP_CA}`} target="_blank" rel="noopener noreferrer" title="View on the explorer">
        <span className="ca-full">{AMP_CA}</span>
        <span className="ca-short">{AMP_CA.slice(0, 8)}…{AMP_CA.slice(-6)}</span>
      </a>
      <button type="button" className={`ca-btn${copied ? ' done' : ''}`} onClick={copy} aria-label="Copy the $AMP contract address">
        {copied ? <CheckIcon /> : <CopyIcon />}
        <span>{copied ? 'Copied' : 'Copy'}</span>
      </button>
    </div>
  );
}
