'use client';

import { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';

const still = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Smooth scroll, light parallax on [data-speed], and the pointer effects for
// .spot cards (spotlight follows the pointer), .tilt panels and .magnet buttons.
export function Motion() {
  useEffect(() => {
    if (still()) return;
    const lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    let raf = 0;
    const movers = [...document.querySelectorAll('[data-speed]')];
    const loop = (t) => {
      lenis.raf(t);
      const vh = window.innerHeight;
      for (const el of movers) {
        const r = el.getBoundingClientRect();
        const off = (r.top + r.height / 2 - vh / 2) * Number(el.dataset.speed);
        el.style.transform = `translate3d(0, ${off.toFixed(1)}px, 0)`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onMove = (e) => {
      const spot = e.target.closest?.('.spot');
      if (spot) {
        const r = spot.getBoundingClientRect();
        spot.style.setProperty('--mx', `${e.clientX - r.left}px`);
        spot.style.setProperty('--my', `${e.clientY - r.top}px`);
      }
      const tilt = e.target.closest?.('.tilt');
      if (tilt) {
        const r = tilt.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        tilt.style.setProperty('--rx', `${(-y * 3).toFixed(2)}deg`);
        tilt.style.setProperty('--ry', `${(x * 4).toFixed(2)}deg`);
      }
      const mag = e.target.closest?.('.magnet');
      document.querySelectorAll('.magnet.pulled').forEach((m) => {
        if (m !== mag) { m.classList.remove('pulled'); m.style.transform = ''; }
      });
      if (mag) {
        const r = mag.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * 0.22;
        const dy = (e.clientY - (r.top + r.height / 2)) * 0.3;
        mag.classList.add('pulled');
        mag.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      }
    };
    const onLeave = (e) => {
      const tilt = e.target.closest?.('.tilt');
      if (tilt && !tilt.contains(e.relatedTarget)) { tilt.style.setProperty('--rx', '0deg'); tilt.style.setProperty('--ry', '0deg'); }
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerout', onLeave, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerout', onLeave);
    };
  }, []);
  return null;
}

// Counts from zero to value once the number scrolls into view.
export function CountUp({ value, suffix = '', duration = 1400 }) {
  const ref = useRef(null);
  const [n, setN] = useState(value);
  useEffect(() => {
    if (still() || !('IntersectionObserver' in window)) return;
    setN(0);
    const el = ref.current;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t) => {
        const p = Math.min(1, (t - t0) / duration);
        setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value, duration]);
  return <span ref={ref} className="count-up">{n}{suffix}</span>;
}

// A statement whose words light up as it moves through the viewport.
export function ScrollWords({ text, accent = [] }) {
  const ref = useRef(null);
  const words = text.split(' ');
  useEffect(() => {
    const el = ref.current;
    const spans = [...el.querySelectorAll('span')];
    if (still()) { spans.forEach((s) => (s.style.opacity = 1)); return; }
    let raf = 0;
    const loop = () => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.35)));
      const lit = p * spans.length;
      spans.forEach((s, i) => {
        const o = Math.min(1, Math.max(0.14, lit - i + 0.14));
        s.style.opacity = o.toFixed(3);
        s.style.filter = o < 0.6 ? `blur(${((0.6 - o) * 4).toFixed(2)}px)` : 'none';
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <p ref={ref} className="statement">
      {words.map((w, i) => (
        <span key={i} className={accent.includes(i) ? 'acc' : ''}>{w} </span>
      ))}
    </p>
  );
}
