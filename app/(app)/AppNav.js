'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ICON = {
  explore: (
    <>
      <rect x="3.5" y="3.5" width="6" height="6" rx="1.6" />
      <rect x="12.5" y="3.5" width="6" height="6" rx="1.6" />
      <rect x="3.5" y="12.5" width="6" height="6" rx="1.6" />
      <rect x="12.5" y="12.5" width="6" height="6" rx="1.6" />
    </>
  ),
  create: (
    <>
      <circle cx="11" cy="11" r="7.5" />
      <path d="M11 7.5v7M7.5 11h7" />
    </>
  ),
  portfolio: (
    <>
      <rect x="3.5" y="6" width="15" height="11.5" rx="2.4" />
      <path d="M3.5 9.5h15M14 13.2h1.6" />
    </>
  ),
  learn: (
    <>
      <path d="M4 5.5c2.6-1 5-1 7 .6 2-1.6 4.4-1.6 7-.6v11c-2.6-1-5-1-7 .6-2-1.6-4.4-1.6-7-.6z" />
      <path d="M11 6.1v11" />
    </>
  ),
};

const LINKS = [
  { href: '/explore', label: 'Explore', icon: 'explore' },
  { href: '/create', label: 'Create', icon: 'create' },
  { href: '/portfolio', label: 'Portfolio', icon: 'portfolio' },
  { href: '/learn', label: 'Learn', icon: 'learn' },
];

export default function AppNav({ dock = false }) {
  const path = usePathname();
  return (
    <nav className={dock ? 'dock' : 'rail-nav'} aria-label={dock ? 'App, bottom' : 'App'}>
      {LINKS.map((l) => {
        const on = l.href === '/explore' ? path === '/explore' || path.startsWith('/basket') : path.startsWith(l.href);
        return (
          <Link key={l.href} href={l.href} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>
            <svg viewBox="0 0 22 22" aria-hidden="true">{ICON[l.icon]}</svg>
            <span>{l.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
