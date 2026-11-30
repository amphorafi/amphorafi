export const X_HANDLE = 'amphorafi';
export const X_URL = `https://x.com/${X_HANDLE}`;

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
