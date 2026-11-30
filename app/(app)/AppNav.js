'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/explore', label: 'Explore', no: 'I' },
  { href: '/create', label: 'Create', no: 'II' },
  { href: '/portfolio', label: 'Portfolio', no: 'III' },
  { href: '/learn', label: 'Learn', no: 'IV' },
];

export default function AppNav() {
  const path = usePathname();
  return (
    <nav className="rail-nav" aria-label="App">
      {LINKS.map((l) => {
        const on = l.href === '/explore' ? path === '/explore' || path.startsWith('/basket') : path.startsWith(l.href);
        return (
          <Link key={l.href} href={l.href} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>
            <span className="rn-no">{l.no}</span>
            <span>{l.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
