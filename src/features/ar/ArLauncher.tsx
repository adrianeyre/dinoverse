import { lazy, Suspense, useEffect, useState } from 'react';
import { Smartphone } from 'lucide-react';
import type { Creature } from '../../data/schema';
import styles from './ArPanel.module.css';
import {
  browserEnvironment,
  detectArSupport,
  guessArSupport,
  hasAnyAr,
  isHandheld,
  type ArEnvironment,
} from './ar-support';

// The panel, model-viewer and the QR code are separate lazy chunks: desktops never download the
// panel or model-viewer, and AR devices never download the QR code maker (ADR 0003).
const ArPanel = lazy(() => import('./ArPanel').then((module) => ({ default: module.ArPanel })));
const ArQrHandoff = lazy(() =>
  import('./ArQrHandoff').then((module) => ({ default: module.ArQrHandoff })),
);

/**
 * "See it in your room" on a Creature page (#86, #87, #89). Detects AR without loading
 * model-viewer and renders the AR panel only where the device can open AR (AR4). On a desktop it
 * offers a QR code of this page to open on a phone or tablet (AR5). On a phone or tablet that
 * can't open AR, it says so kindly and points back to the 3D viewer.
 */
export function ArLauncher({
  creature,
  environment,
}: {
  creature: Creature;
  /** The device to detect AR on. Tests pass a fake one. */
  environment?: ArEnvironment;
}) {
  const [env] = useState(() => environment ?? browserEnvironment());
  // A synchronous first guess (Quick Look, Scene Viewer), then the browser's WebXR answer.
  const [support, setSupport] = useState(() => guessArSupport(env));

  useEffect(() => {
    let live = true;
    detectArSupport(env).then((found) => live && setSupport(found));
    return () => {
      live = false;
    };
  }, [env]);

  if (!creature.ar) return null;
  const name = creature.nickname ?? creature.name;
  if (!hasAnyAr(support)) {
    if (isHandheld(env)) {
      return (
        <p className={`${styles.note} no-print`} role="note" data-testid="ar-unavailable">
          <Smartphone size={20} strokeWidth={2.25} aria-hidden="true" focusable="false" />
          <span>
            AR can’t open in this browser, but you can still spin {name} round in the 3D viewer
            above. A grown-up can try Safari on an iPhone or iPad, or Chrome on an Android phone.
          </span>
        </p>
      );
    }
    return (
      <Suspense fallback={null}>
        <ArQrHandoff key={creature.id} name={name} />
      </Suspense>
    );
  }
  return (
    <Suspense fallback={null}>
      {/* Keyed so moving to another Creature starts afresh with its own AR models. */}
      <ArPanel key={creature.id} creature={creature} support={support} />
    </Suspense>
  );
}
