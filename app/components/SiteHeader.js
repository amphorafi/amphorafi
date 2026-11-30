'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Mark from './Mark';
import { XButton, GitHubButton } from './Social';

const NAV = [
  { href: '/explore', label: 'Explore' },
  { href: '/create', label: 'Create' },
  { href: '/portfolio', label: 'Portfolio' },
  { href: '/learn', label: 'Learn' },
];

export default function SiteHeader() {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <header className={`top${scrolled ? ' scrolled' : ''}`}>
      <div className="wrap top-in">
        <Link href="/" className="brand" aria-label="Amphora home">
          <Mark size={26} />
          <span className="brand-word">Amphora</span>
        </Link>
        <nav className="top-nav" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={path === n.href ? 'on' : ''}>{n.label}</Link>
          ))}
        </nav>
        <div className="top-cta">
          <span className="tag"><i />$AMP</span>
          <span className="socials"><XButton /><GitHubButton /></span>
          <Link href="/explore" className="btn btn-glaze btn-sm magnet"><span>Launch app</span></Link>
        </div>
      </div>
    </header>
  );
}
