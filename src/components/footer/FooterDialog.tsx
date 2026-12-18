import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import styles from './FooterDialog.module.css';

/**
 * A modal dialog on the platform's own `<dialog>` (ADR 0006): a heading with a close button, a body
 * that scrolls on its own, and a Close button that stays in place.
 *
 * - Opening it moves focus to the close button, and `showModal()` makes everything behind it inert,
 *   so focus can't leave it (WCAG 2.1.2, 2.4.3).
 * - Escape, a click on the backdrop and both buttons close it, and focus goes back to whatever opened
 *   it (WCAG 2.4.3, 3.2.1).
 * - The body is focusable, so the keyboard alone can scroll a long policy (WCAG 2.1.1).
 */
export function FooterDialog({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      returnTo.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (typeof element.showModal === 'function') element.showModal();
      else element.setAttribute('open', '');
      closeButton.current?.focus();
    } else if (!open && element.open) {
      if (typeof element.close === 'function') element.close();
      else element.removeAttribute('open');
      returnTo.current?.focus();
      returnTo.current = null;
    }
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={`${id}-title`}
      data-testid="footer-dialog"
      onCancel={(event) => {
        // Escape: close through the owner, so its state stays the one source of truth.
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // A click on the backdrop lands on the <dialog> itself.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {open && (
        <div className={styles.frame}>
          <div className={styles.header}>
            <h2 id={`${id}-title`} className={styles.title}>
              {title}
            </h2>
            <button
              type="button"
              ref={closeButton}
              className={styles.icon}
              aria-label={`Close ${title}`}
              title={`Close ${title}`}
              onClick={onClose}
            >
              <X aria-hidden="true" focusable="false" size={24} strokeWidth={2.25} />
            </button>
          </div>
          <div
            className={styles.body}
            role="region"
            aria-labelledby={`${id}-title`}
            // Focusable, so the keyboard can scroll it (WCAG 2.1.1).
            tabIndex={0}
          >
            {children}
          </div>
          <div className={styles.footer}>
            <button type="button" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
