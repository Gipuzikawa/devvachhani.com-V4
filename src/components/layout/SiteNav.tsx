import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { useMagnetic } from '../../hooks/useMagnetic';
import { DUR, EASE, prefersReducedMotion } from '../../motion/core';
import type { NavLink as NavLinkData } from '../../types';

const links = [
  { label: 'About', href: '/about' },
  { label: 'Work', href: '/work' },
  { label: 'Writing', href: '/writing' },
];

/**
 * SiteNav — the fixed top bar. A wordmark set in serif on the left, mono
 * index links on the right. Hairline bottom rule; background is a paper
 * wash with backdrop blur so content scrolls under it cleanly.
 */
export function SiteNav({ wordmark = 'Home' }: { wordmark?: string }) {
  const ref = useRef<HTMLElement>(null);
  const ctaMagnet = useMagnetic<HTMLAnchorElement>({ strength: 0.3 });
  const { pathname } = useLocation();
  const previousPathname = useRef(pathname);

  useLayoutEffect(() => {
    const nav = ref.current;
    const shell = nav?.parentElement;
    if (!nav || !shell) return;

    const measure = () => shell.style.setProperty('--site-nav-height', `${nav.offsetHeight}px`);
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(nav);
    return () => {
      observer?.disconnect();
      shell.style.removeProperty('--site-nav-height');
    };
  }, []);

  /* One-off entrance on first load (the nav persists across routes): the
     wordmark settles, the cobalt tick stamps in, the index links follow. */
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const tl = gsap.timeline({ defaults: { ease: EASE.emph } });
      tl.from('[data-nav-brand]', { y: -14, opacity: 0, duration: DUR.slow })
        .from('[data-nav-tick]', { scale: 0, duration: DUR.base, ease: EASE.out }, '-=0.35')
        .from('[data-nav-item]', { y: -10, opacity: 0, duration: DUR.base, stagger: 0.06 }, '-=0.3');
    },
    { scope: ref },
  );

  /* The tick re-stamps on every navigation — the one brand atom quietly
     acknowledging each move through the index. Skipped on first load,
     which belongs to the entrance timeline above. */
  useGSAP(
    () => {
      if (previousPathname.current === pathname) return;
      previousPathname.current = pathname;
      if (prefersReducedMotion()) return;
      gsap.fromTo('[data-nav-tick]', { scale: 0.4 }, { scale: 1, duration: DUR.slow, ease: EASE.spring });
    },
    { scope: ref, dependencies: [pathname], revertOnUpdate: true },
  );

  return (
    <nav
      ref={ref}
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 50,
        display: 'flex',
        flexWrap: 'wrap',
        gap: 'var(--s-2)',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '18px var(--page-margin)',
        background: 'color-mix(in srgb, var(--bg-canvas) 82%, transparent)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        borderBottom: '1px solid var(--border-hairline)',
      }}
    >
      <Link to="/" style={{ display: 'flex', alignItems: 'baseline', gap: '10px', minWidth: 0, textDecoration: 'none' }}>
        <span
          data-nav-brand
          style={{
            display: 'inline-block',
            overflowWrap: 'anywhere',
            fontFamily: 'var(--font-serif)',
            fontSize: 'var(--t-md)',
            fontWeight: 'var(--w-medium)' as CSSProperties['fontWeight'],
            letterSpacing: 'var(--track-tight)',
            color: 'var(--text-strong)',
          }}
        >
          {wordmark}
        </span>
        <span data-nav-tick aria-hidden="true" style={{ width: '7px', height: '7px', flexShrink: 0, background: 'var(--accent)', display: 'inline-block', transform: 'translateY(-2px)' }} />
      </Link>

      <div className="site-nav-links" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap' }}>
        {links.map((l) => (
          <NavItem key={l.href} link={l} />
        ))}
        <a
          ref={ctaMagnet}
          data-nav-item
          href="#contact"
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 'var(--t-meta)',
            letterSpacing: 'var(--track-wide)',
            textTransform: 'uppercase',
            textDecoration: 'none',
            color: 'var(--text-invert)',
            background: 'var(--ink-0)',
            padding: '9px 15px',
            borderRadius: 'var(--r-1)',
          }}
        >
          Contact
        </a>
      </div>
    </nav>
  );
}

function NavItem({ link }: { link: NavLinkData }) {
  const [hover, setHover] = useState(false);
  return (
    <NavLink
      data-nav-item
      to={link.href}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={({ isActive }) => ({
        fontFamily: 'var(--font-mono)',
        fontSize: 'var(--t-meta)',
        letterSpacing: 'var(--track-wide)',
        textTransform: 'uppercase',
        textDecoration: 'none',
        color: isActive || hover ? 'var(--text-strong)' : 'var(--text-muted)',
        transition: 'color var(--dur-fast) var(--ease-out)',
        paddingBottom: '2px',
        borderBottom: isActive ? '1px solid var(--accent)' : '1px solid transparent',
      })}
    >
      {link.label}
    </NavLink>
  );
}
