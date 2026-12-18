import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Cookie, Eye, FileText, Palette, ShieldCheck, Tag } from 'lucide-react';
import { SITE } from '../../site';
import type { LucideIcon } from 'lucide-react';
import { FooterDialog } from './FooterDialog';
import { FooterDocument } from './FooterDocument';
import { DOCUMENT_TITLES, POLICIES, type FooterDocumentName } from './documents';
import styles from './SiteFooter.module.css';

const ICONS: Record<FooterDocumentName, LucideIcon> = {
  changelog: Tag,
  privacy: ShieldCheck,
  terms: FileText,
  cookies: Cookie,
  accessibility: Eye,
};

/**
 * The site footer (ADR 0006): the website design credit, a link to the source on GitHub, then the
 * version (which opens the changelog) and the policies, each opened in a modal dialog.
 *
 * On screens with room to spare it is pinned to the bottom of the screen; on small or zoomed-in
 * screens it simply ends the page, so it never takes the space a child needs (WCAG 1.4.10). While
 * pinned it publishes its height as `--site-footer-height`, which `scroll-padding-bottom` and any
 * other bottom-fixed element use to stay clear of it (WCAG 2.4.11 Focus Not Obscured).
 */
export function SiteFooter() {
  const [open, setOpen] = useState<FooterDocumentName | null>(null);
  const footer = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = footer.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const root = document.documentElement;
    const publish = () => {
      const pinned = getComputedStyle(element).position === 'sticky';
      root.style.setProperty('--site-footer-height', `${pinned ? element.offsetHeight : 0}px`);
    };
    const observer = new ResizeObserver(publish);
    observer.observe(element);
    // Rotating or zooming can pin or unpin it without changing its size.
    window.addEventListener('resize', publish);
    publish();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', publish);
      root.style.removeProperty('--site-footer-height');
    };
  }, []);

  const items: { name: FooterDocumentName; label: ReactNode; hint?: string }[] = [
    {
      name: 'changelog',
      label: (
        <>
          Version <span className={styles.version}>{__APP_VERSION__}</span>
        </>
      ),
      hint: ', changelog',
    },
    ...POLICIES.map((policy) => ({ name: policy.name, label: policy.label })),
  ];

  return (
    <footer ref={footer} className={styles.footer} data-testid="site-footer">
      <ul className={styles.list} aria-label="About Dinoverse">
        <li>
          {/* The one outbound link outside the Parent gate, at the owner's request (ADR 0004). */}
          <a
            className={`${styles.item} inline`}
            href={SITE.repository}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="footer-design"
          >
            <Palette aria-hidden="true" focusable="false" size={18} strokeWidth={2.25} />
            <span>
              Website design
              <span className="visually-hidden"> (source on GitHub, opens in a new tab)</span>
            </span>
          </a>
        </li>
        {items.map(({ name, label, hint }) => {
          const Icon = ICONS[name];
          return (
            <li key={name}>
              <button
                type="button"
                className={styles.item}
                aria-haspopup="dialog"
                data-testid={`footer-${name}`}
                onClick={() => setOpen(name)}
              >
                <Icon aria-hidden="true" focusable="false" size={18} strokeWidth={2.25} />
                <span>
                  {label}
                  {hint && <span className="visually-hidden">{hint}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <FooterDialog
        open={open !== null}
        title={open ? DOCUMENT_TITLES[open] : ''}
        onClose={() => setOpen(null)}
      >
        {open && <FooterDocument key={open} name={open} />}
      </FooterDialog>
    </footer>
  );
}
