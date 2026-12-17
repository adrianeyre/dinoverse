import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  Camera,
  Maximize2,
  Minimize2,
  Smartphone,
  type LucideIcon,
} from 'lucide-react';
import { assetUrl } from '../../data';
import type { Creature } from '../../data/schema';
import { speak, stopSpeaking } from '../../lib/speech';
import { useSavedState } from '../../lib/storage/store';
import { AR_INTRO, returnToViewer, type ArIntroStep } from './ar-intro';
import {
  arAttributes,
  photoHint,
  sizeSentence,
  sizesFor,
  tableTopScale,
  type ArSize,
  type ArSupport,
  type ArView,
} from './ar-support';
import type { ArViewerElement } from './ar-viewer';
import { ArIntroCard } from './ArIntroCard';
import styles from './ArPanel.module.css';

interface Launch {
  key: string;
  view: ArView;
  size: ArSize;
  attributes: Record<string, string>;
}

type Phase = 'preparing' | 'launching' | 'opened' | 'ready' | 'unsupported' | 'failed';
interface Status {
  key: string;
  phase: Phase;
}

const VIEW_LABEL: Record<ArView, string> = { life: 'Life view', fossil: 'Fossil view' };
const SIZE_LABEL: Record<ArSize, string> = {
  'life-size': 'Life-size',
  'table-top': 'Table-top size',
};
const SIZE_ICON: Record<ArSize, LucideIcon> = { 'life-size': Maximize2, 'table-top': Minimize2 };

/** Lucide, decorative, at the button size (DESIGN.md, Icons). */
const ICON = { size: 20, strokeWidth: 2.25, 'aria-hidden': 'true', focusable: 'false' } as const;

/** The icon for a launch size. */
function SizeIcon({ size }: { size: ArSize }) {
  const Icon = SIZE_ICON[size];
  return <Icon {...ICON} />;
}

/**
 * The "See it in your room" panel (PRD §8.10.1–§8.10.4, #86 and #87), loaded by ArLauncher only on
 * devices that can open AR. Offers Life-size and Table-top size buttons for the Life and Fossil
 * AR models that `support` can open at the right scale (see ar-support.ts). `<model-viewer>` is downloaded in its own chunk when the
 * panel scrolls into view (or on the first tap where IntersectionObserver is missing), and no
 * AR model is downloaded until a button is tapped. With the library ready, one tap opens AR;
 * otherwise a second "Open" tap does.
 *
 * Before the first launch on a device, the safe-play card and Dino the guide's hint card are shown
 * and read aloud (#88); the last card's button opens AR, inside that tap. If AR fails or can't
 * open, a friendly message is shown and the child is taken back to the 3D viewer (#90).
 */
export function ArPanel({ creature, support }: { creature: Creature; support: ArSupport }) {
  const [status, setStatus] = useState<Status | null>(null);
  const statusRef = useRef<Status | null>(null);
  const panel = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const viewers = useRef(new Map<string, ArViewerElement>());
  /** Resolves once model-viewer has chosen an AR mode for each element. */
  const settled = useRef(new Map<string, Promise<boolean>>());
  const visible = useRef(false);
  const introHeading = useRef<HTMLHeadingElement>(null);
  const [intro, setIntro] = useState<{ key: string; step: ArIntroStep } | null>(null);
  /** Set when AR has just failed, so a notice can be seen from the 3D viewer. */
  const [notice, setNotice] = useState<'failed' | 'unsupported' | null>(null);
  const introSeen = useSavedState((state) => state.settings.arIntroSeen);
  const updateSettings = useSavedState((state) => state.updateSettings);
  const name = creature.nickname ?? creature.name;
  const lengthM = creature.size.lengthM;

  const update = useCallback((next: Status | null) => {
    statusRef.current = next;
    setStatus(next);
    // AR failed or can't open here: bring the child back to the normal 3D viewer (AR16).
    if (next?.phase === 'failed' || next?.phase === 'unsupported') {
      stopSpeaking();
      if (returnToViewer()) setNotice(next.phase);
    }
  }, []);

  const launches = useMemo<Launch[]>(() => {
    const list: Launch[] = [];
    for (const view of ['life', 'fossil'] as const) {
      const model = creature.ar?.[view];
      if (!model) continue;
      const smaller = tableTopScale(model, lengthM);
      for (const size of sizesFor(smaller, support)) {
        list.push({
          key: `${view}:${size}`,
          view,
          size,
          attributes: arAttributes({
            size,
            scale: size === 'table-top' ? smaller : 1,
            src: assetUrl(model.glb),
            iosSrc: model.usdz ? assetUrl(model.usdz) : undefined,
            alt: `${creature.name}${view === 'fossil' ? ' skeleton' : ''}, ${SIZE_LABEL[size].toLowerCase()}`,
          }),
        });
      }
    }
    return list;
  }, [creature, lengthM, support]);

  const showOnly = useCallback((key: string | null) => {
    for (const [id, element] of viewers.current) {
      element.className = id === key ? styles.preview! : styles.dormant!;
    }
  }, []);

  /** Loads model-viewer and makes one element per launch, without downloading any AR model. */
  const prepare = useCallback(async () => {
    const { createArViewer, whenArModeChosen } = await import('./ar-viewer');
    for (const launch of launches) {
      if (viewers.current.has(launch.key)) continue;
      const element = createArViewer(launch.attributes);
      element.className = styles.dormant!;
      const mine = () => statusRef.current?.key === launch.key;
      element.addEventListener('load', () => {
        // Show the model in the small preview once AR has downloaded it.
        if (mine()) element.dismissPoster();
      });
      element.addEventListener(
        'error',
        () => mine() && update({ key: launch.key, phase: 'failed' }),
      );
      element.addEventListener('ar-status', (event) => {
        const detail = (event as CustomEvent<{ status: string }>).detail;
        if (detail?.status === 'failed' && mine()) update({ key: launch.key, phase: 'failed' });
      });
      viewers.current.set(launch.key, element);
      stage.current?.append(element);
      settled.current.set(launch.key, whenArModeChosen(element));
    }
    await Promise.all(launches.map((l) => settled.current.get(l.key)));
  }, [launches, update]);

  // Get model-viewer ready as the panel comes into view, so the first tap can open AR.
  useEffect(() => {
    const node = panel.current;
    if (!node || launches.length === 0) return;
    if (visible.current) {
      prepare().catch(() => {});
      return;
    }
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        visible.current = true;
        observer.disconnect();
        prepare().catch(() => {});
      },
      { rootMargin: '200px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [launches, prepare]);

  useEffect(() => {
    const map = viewers.current;
    const pending = settled.current;
    return () => {
      for (const element of map.values()) element.remove();
      map.clear();
      pending.clear();
    };
  }, []);

  // Each intro card gets focus as it appears, so it is read next and the buttons are close by.
  useEffect(() => {
    if (!intro) return;
    introHeading.current?.focus({ preventScroll: true });
    introHeading.current?.scrollIntoView?.({ block: 'nearest' });
  }, [intro]);

  if (!creature.ar || launches.length === 0) return null;

  /** Reads a card aloud in the chosen voice, inside the tap that showed it. */
  const say = (text: string) => {
    const { voice, speechRate } = useSavedState.getState().settings;
    speak(text, { voice, rate: speechRate, key: 'ar-intro' });
  };

  /** A Life-size or Table-top button. The first time on this device, the intro cards come first. */
  const start = (key: string) => {
    setNotice(null);
    if (!introSeen) {
      update(null);
      setIntro({ key, step: 'safety' });
      say(AR_INTRO.safety.text);
      // Get model-viewer ready while the cards are read, so the last tap can open AR at once.
      prepare().catch(() => {});
      return;
    }
    void choose(key);
  };

  /** Must run inside the tap itself: Quick Look and Scene Viewer need a user gesture. */
  const launch = (key: string, element: ArViewerElement) => {
    showOnly(key);
    update({ key, phase: 'launching' });
    element.activateAR().then(
      () => {
        // AR has been handed to the platform viewer (or WebXR has started).
        const now = statusRef.current;
        if (now?.key === key && now.phase === 'launching') update({ key, phase: 'opened' });
      },
      () => update({ key, phase: 'failed' }),
    );
  };

  const choose = async (key: string) => {
    const ready = viewers.current.get(key);
    if (ready?.canActivateAR) {
      launch(key, ready);
      return;
    }
    update({ key, phase: 'preparing' });
    try {
      await prepare();
    } catch {
      update({ key, phase: 'failed' });
      return;
    }
    const element = viewers.current.get(key);
    if (statusRef.current?.key !== key) return;
    if (element?.canActivateAR) {
      showOnly(key);
      update({ key, phase: 'ready' });
    } else {
      update({ key, phase: 'unsupported' });
    }
  };

  const views = [...new Set(launches.map((l) => l.view))];
  const tableTop = launches.find((l) => l.size === 'table-top');
  const tableTopCm = tableTop
    ? Math.round(lengthM * tableTopScale(creature.ar[tableTop.view]!, lengthM) * 100)
    : 0;
  const active = status ? launches.find((l) => l.key === status.key) : undefined;
  const thing = (view: ArView) => (view === 'fossil' ? `${name}’s skeleton` : name);

  return (
    <section ref={panel} className={`panel ${styles.panel} no-print`} aria-labelledby="ar-launcher">
      <h2 id="ar-launcher" className={styles.title}>
        <Smartphone size={24} strokeWidth={2.25} aria-hidden="true" focusable="false" />
        See it in your room
      </h2>
      <p className={styles.size}>{sizeSentence(creature, name)}</p>
      {tableTop && (
        <p>
          Table-top size makes {name} about {tableTopCm} cm long, small enough for a table.
        </p>
      )}
      <p>Ask a grown-up, check the space around you, and don’t walk backwards.</p>

      {views.map((view) => (
        <div
          key={view}
          role="group"
          aria-labelledby={views.length > 1 ? `ar-${view}` : 'ar-launcher'}
          className={styles.group}
        >
          {views.length > 1 && (
            <h3 id={`ar-${view}`} className={styles.groupTitle}>
              {VIEW_LABEL[view]}
            </h3>
          )}
          <div className={styles.buttons}>
            {launches
              .filter((l) => l.view === view)
              .map((l) => (
                <button
                  key={l.key}
                  type="button"
                  className={l.size === 'life-size' ? styles.big : `${styles.big} secondary`}
                  aria-label={`${SIZE_LABEL[l.size]}: see ${thing(view)} in your room`}
                  onClick={() => start(l.key)}
                >
                  <SizeIcon size={l.size} />
                  {SIZE_LABEL[l.size]}
                </button>
              ))}
          </div>
        </div>
      ))}

      <p className={styles.hint}>
        <Camera {...ICON} />
        <span>{photoHint(support)}</span>
      </p>

      {intro && (
        <ArIntroCard key={intro.step} step={intro.step} headingRef={introHeading}>
          {intro.step === 'safety' ? (
            <button
              type="button"
              onClick={() => {
                setIntro({ key: intro.key, step: 'hint' });
                say(AR_INTRO.hint.text);
              }}
            >
              Next
              <ArrowRight {...ICON} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                // Opens AR inside this tap (Quick Look and Scene Viewer need a user gesture).
                const key = intro.key;
                updateSettings({ arIntroSeen: true });
                setIntro(null);
                stopSpeaking();
                void choose(key);
              }}
            >
              <SizeIcon size={launches.find((l) => l.key === intro.key)?.size ?? 'life-size'} />
              I’m ready: open {thing(launches.find((l) => l.key === intro.key)?.view ?? 'life')}
            </button>
          )}
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setIntro(null);
              stopSpeaking();
            }}
          >
            Not now
          </button>
        </ArIntroCard>
      )}

      <div ref={stage} className={styles.stage} />

      {status && active && (
        <div className={styles.status}>
          {status.phase === 'preparing' && <p role="status">Getting {name} ready…</p>}
          {status.phase === 'launching' && (
            <p role="status">Opening {thing(active.view)}. This can take a moment…</p>
          )}
          {(status.phase === 'ready' || status.phase === 'opened') && (
            <>
              {status.phase === 'opened' && (
                <p role="status">Didn’t open, or want another go? Tap here.</p>
              )}
              <button
                type="button"
                className={styles.big}
                onClick={() => {
                  const element = viewers.current.get(status.key);
                  if (element) launch(status.key, element);
                }}
              >
                <SizeIcon size={active.size} />
                Open {thing(active.view)} in your room
              </button>
            </>
          )}
          {(status.phase === 'unsupported' || status.phase === 'failed') && (
            <>
              <p>
                {status.phase === 'unsupported'
                  ? `This device can’t open AR, but you can still spin ${name} round in the 3D viewer above.`
                  : `AR didn’t start this time. That’s OK: ${name} is still waiting for you in the 3D viewer above.`}
              </p>
              <button type="button" className="secondary" onClick={() => returnToViewer()}>
                <ArrowUp {...ICON} />
                Back to the 3D viewer
              </button>
            </>
          )}
        </div>
      )}

      {notice && (
        <div className={styles.notice} role="status" data-testid="ar-failure-notice">
          <p>
            {notice === 'failed'
              ? `AR didn’t start this time. That’s OK: ${name} is here in the 3D viewer.`
              : `This device can’t open AR, but you can spin ${name} round here in the 3D viewer.`}
          </p>
          <button type="button" className="secondary" onClick={() => setNotice(null)}>
            OK
          </button>
        </div>
      )}
    </section>
  );
}
