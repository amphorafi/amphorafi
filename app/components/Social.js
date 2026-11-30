export const X_HANDLE = 'amphorafi';
export const X_URL = `https://x.com/${X_HANDLE}`;
export const GITHUB_URL = 'https://github.com/amphorafi/amphorafi';

// The $AMP token on Robinhood Chain. Paste the address here (or set NEXT_PUBLIC_AMP_CA).
const AMP_CA_CODE = '0xad6dd8711046b3411ce11809e39f6c3dcda2ff7d';
const isAddr = (a) => /^0x[0-9a-fA-F]{40}$/.test(a);
const envCA = String(process.env.NEXT_PUBLIC_AMP_CA || '').trim();
export const AMP_CA = isAddr(AMP_CA_CODE) ? AMP_CA_CODE : isAddr(envCA) ? envCA : '';

export function XIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.65l-5.21-6.82-5.97 6.82H1.68l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z" />
    </svg>
  );
}

export function XButton({ className = '' }) {
  return (
    <a href={X_URL} target="_blank" rel="noopener noreferrer" className={`xbtn magnet ${className}`} aria-label={`Follow @${X_HANDLE} on X`} title={`@${X_HANDLE}`}>
      <XIcon />
    </a>
  );
}

export function GitHubIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  );
}

export function GitHubButton({ className = '' }) {
  return (
    <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className={`xbtn magnet ${className}`} aria-label="Amphora source on GitHub" title="GitHub">
      <GitHubIcon />
    </a>
  );
}
