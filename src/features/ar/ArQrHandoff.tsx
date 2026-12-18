import { useId, useMemo, useState } from 'react';
import { QrCode as QrIcon, Smartphone } from 'lucide-react';
import { qrPath } from './qr';
import styles from './ArPanel.module.css';

/**
 * The desktop "Scan to see it in your room" handoff (PRD §8.10.1, AR5; #89). Shows a QR code of
 * this page's address, made in the browser (no network request). The address is the Creature's
 * own path, `/creatures/<id>`, so it opens the same Creature page on the phone.
 */
export function ArQrHandoff({ name }: { name: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const id = useId();
  return (
    <section className={`panel ${styles.panel} no-print`} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className={styles.title}>
        <Smartphone size={24} strokeWidth={2.25} aria-hidden="true" focusable="false" />
        See it in your room
      </h2>
      <p>This computer can’t open AR, but a phone or tablet can.</p>
      <button
        type="button"
        className={styles.big}
        aria-expanded={url !== null}
        aria-controls={`${id}-qr`}
        onClick={() => setUrl((open) => (open ? null : window.location.href))}
      >
        <QrIcon size={20} strokeWidth={2.25} aria-hidden="true" focusable="false" />
        Scan to see it in your room
      </button>
      <div id={`${id}-qr`}>{url && <QrCode url={url} name={name} />}</div>
    </section>
  );
}

function QrCode({ url, name }: { url: string; name: string }) {
  const { size, path } = useMemo(() => qrPath(url), [url]);
  return (
    <figure className={styles.qr}>
      {/* Always dark on white, whatever the theme, so phone cameras can read it. */}
      <svg
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={`QR code that opens ${name}’s page on a phone or tablet`}
        data-testid="ar-qr"
        data-url={url}
        shapeRendering="crispEdges"
      >
        <rect width={size} height={size} fill="#ffffff" />
        <path d={path} fill="#000000" />
      </svg>
      <figcaption>
        <p>
          Point a phone or tablet camera at the code. It opens {name}’s page there. Then tap{' '}
          <strong>Life-size</strong>.
        </p>
        <p className={styles.hint}>
          The code is made on this computer and holds only this page’s address. Nothing is sent
          anywhere.
        </p>
      </figcaption>
    </figure>
  );
}
