import { Suspense, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useMatches } from 'react-router';
import {
  Award,
  Gamepad2,
  Hourglass,
  House,
  LayoutGrid,
  Menu,
  Ruler,
  Settings,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Logo } from '../components/Logo';
import { MuteButton } from '../components/MuteButton';
import { SceneBackdrop } from '../components/SceneBackdrop';
import { SiteFooter } from '../components/footer/SiteFooter';
import { loadDyslexiaFont } from './dyslexia-font';
import { titleFor } from './page-title';
import { useHighContrast, useReducedMotion } from '../hooks/useReducedMotion';
import { stopSpeaking } from '../lib/speech';
import { useSavedState } from '../lib/storage/store';
import styles from './Layout.module.css';

const NAV: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/browse', label: 'Browse', icon: LayoutGrid },
  { to: '/games', label: 'Games', icon: Gamepad2 },
  { to: '/timeline', label: 'Timeline', icon: Hourglass },
  { to: '/lineup', label: 'Size lineup', icon: Ruler },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/credits', label: 'Credits', icon: Award },
];

export function Layout() {
  const highContrast = useHighContrast();
  const reducedMotion = useReducedMotion();
  const dyslexiaFont = useSavedState((state) => state.settings.dyslexiaFont);
  const recordVisit = useSavedState((state) => state.recordVisit);
  const { pathname, key } = useLocation();
  const title = titleFor(useMatches());
  // The menu is open on the page it was opened on, so moving to a new page closes it.
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const menuOpen = menuOpenOn === pathname;
  const setMenuOpen = (open: boolean) => setMenuOpenOn(open ? pathname : null);
  // Screen readers hear the new page's title after moving to it, as they would on a full page load
  // (WCAG 4.1.3). The first page ("default" key) is announced by the browser itself.
  const announcement = key === 'default' ? '' : title;
  const menuButton = useRef<HTMLButtonElement>(null);

  // Count today's visit for the daily streak (R4), and again if the app is reopened tomorrow.
  useEffect(() => {
    recordVisit();
    const onVisible = () => {
      if (document.visibilityState === 'visible') recordVisit();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [recordVisit]);

  useEffect(() => {
    const root = document.documentElement;
    if (highContrast) root.dataset.contrast = 'high';
    else delete root.dataset.contrast;
    root.dataset.reducedMotion = String(reducedMotion);
    if (dyslexiaFont) {
      // The font files download only for children who switch it on (§11.2).
      loadDyslexiaFont();
      root.dataset.font = 'dyslexic';
    } else delete root.dataset.font;
  }, [highContrast, reducedMotion, dyslexiaFont]);

  // A new page: scroll to the top and stop any read-aloud from the last one (F2).
  useEffect(() => {
    window.scrollTo?.(0, 0);
    stopSpeaking();
  }, [pathname]);

  // Every page has its own title (WCAG 2.4.2).
  useEffect(() => {
    document.title = title;
  }, [title]);

  return (
    <div className={styles.shell} data-home={pathname === '/'}>
      <SceneBackdrop variant={pathname === '/' ? 'hero' : 'band'} />
      <a
        className={`${styles.skip} button`}
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        Skip to content
      </a>
      <p
        className="visually-hidden"
        aria-live="polite"
        aria-atomic="true"
        data-testid="route-announcer"
      >
        {announcement}
      </p>
      <header
        className={styles.header}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && menuOpen) {
            setMenuOpen(false);
            menuButton.current?.focus();
          }
        }}
      >
        <NavLink to="/" className={`${styles.brand} inline`} end>
          <Logo size={44} />
          <span className={styles.wordmark}>Dinoverse</span>
        </NavLink>
        <nav aria-label="Main" className={styles.navWrap}>
          <button
            type="button"
            ref={menuButton}
            className={`secondary ${styles.menuButton}`}
            aria-expanded={menuOpen}
            aria-controls="main-nav"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? (
              <X aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
            ) : (
              <Menu aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
            )}
            Menu
          </button>
          <ul id="main-nav" className={styles.nav} data-open={menuOpen}>
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink to={to} end={end} className={styles.navLink}>
                  <Icon aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <MuteButton />
      </header>
      <main id="main" tabIndex={-1} className={styles.main}>
        <Suspense fallback={<p role="status">Loading…</p>}>
          <Outlet />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
