// Amphora mark: one vessel, one band. Many goods carried as one.
export default function Mark({ size = 28, body = 'var(--terracotta)', band = 'var(--paper)' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
      <g fill="none" stroke={body} strokeWidth="1.6" strokeLinecap="round">
        <path d="M11 5.2C7.6 4.8 6.3 7.1 7.1 10.4" />
        <path d="M17 5.2C20.4 4.8 21.7 7.1 20.9 10.4" />
      </g>
      <rect x="9" y="1.4" width="10" height="2.3" rx="0.8" fill={body} />
      <rect x="11" y="3.4" width="6" height="4.6" fill={body} />
      <path d="M11 7.6C6.6 8.7 4.6 11.6 4.9 15.1C5.2 19 9.4 22.7 12 24.5H16C18.6 22.7 22.8 19 23.1 15.1C23.4 11.6 21.4 8.7 17 7.6Z" fill={body} />
      <rect x="11" y="24.3" width="6" height="2.3" rx="0.6" fill={body} />
      <rect x="5" y="13.6" width="18" height="1.8" fill={band} />
    </svg>
  );
}
