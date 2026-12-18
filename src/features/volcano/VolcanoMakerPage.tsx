/**
 * Volcano Maker (C8, PRD §8.8.1, ADR 0008). The child starts from a real Volcano type, changes
 * its shape, rock, lava, eruption style and setting, watches it erupt in 3D, names it and saves it
 * to the Journal. `/volcano` makes a new Volcano; `/volcano/:id` reopens a saved one to change,
 * rename or delete.
 */
import {
  BookOpen,
  Dices,
  Flame,
  Lightbulb,
  Pause,
  Play,
  Save,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useCallback, useEffect, useId, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { ReadAloudButton } from '../../components/ReadAloudButton';
import { isFunLavaColour, type VolcanoParams, type VolcanoTypeId } from '../../data/volcano-params';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { prefersLightModels, useQuality } from '../../lib/performance';
import { playReward } from '../../lib/sounds';
import { SAVED_STATE_LIMITS, type SavedVolcano } from '../../lib/storage/state';
import { useSavedState } from '../../lib/storage/store';
import type { Badge } from '../../data/schema';
import type { Rank } from '../collection/ranks';
import { newId } from '../creative/palette';
import { today } from '../quiz/rewards';
import { hasWebGL2 } from '../viewer/webgl';
import { volcanoNameIdea } from './names';
import { useVolcanoSounds } from './sounds';
import {
  VOLCANO_TYPES,
  describeVolcano,
  newSeed,
  startingVolcano,
  surpriseVolcano,
  volcanoFromSearch,
  volcanoFromType,
} from './volcano';
import { LavaHonesty, VolcanoControls } from './VolcanoControls';
import { VolcanoTypeArt } from './VolcanoPreview';
import { VolcanoViewer } from './VolcanoViewer';
import creative from '../creative/CreatePage.module.css';
import styles from './VolcanoMaker.module.css';

const ICON = { 'aria-hidden': true, focusable: false, size: 20, strokeWidth: 2.25 } as const;

/** Marks Volcano Maker's own code, so a CI check can confirm it is not in the home page's bundle. */
export const VOLCANO_PAGE_TEST_ID = 'volcano-maker-page';

/** How long the description waits for the sliders to settle before screen readers hear it. */
const DESCRIBE_DELAY_MS = 700;

export function VolcanoMakerPage() {
  const { id } = useParams();
  // A new key per Volcano, so moving from /volcano to /volcano/:id starts afresh.
  return <VolcanoEditor key={id ?? 'new'} id={id} />;
}

/** "Did you know?" (V-M1): volcanoes and the end of the dinosaurs. */
function DidYouKnow({ easy }: { easy: boolean }) {
  const text = easy
    ? 'About 66 million years ago, giant cracks in the ground in India poured out huge amounts of lava for thousands of years. These are called the Deccan Traps. Scientists think their gases changed the weather and, together with a giant asteroid, helped end the age of the dinosaurs.'
    : 'The Deccan Traps in India are layers of basalt, in places more than 2 km thick, left by enormous fissure eruptions around 66 million years ago. Their gases changed Earth’s climate. Most scientists think the Chicxulub asteroid impact was the main cause of the dinosaurs’ extinction, with the Deccan eruptions adding to the stress on life.';
  return (
    <aside className={styles.didYouKnow} aria-labelledby="volcano-did-you-know">
      <h2 id="volcano-did-you-know">
        <Lightbulb {...ICON} size={24} className={styles.headingIcon} /> Did you know?
      </h2>
      <p>{text}</p>
      <ReadAloudButton text={`Did you know? ${text}`} />
    </aside>
  );
}

/** Without WebGL2 (V-M8): the viewer's friendly message, and the six Volcano types as fact cards. */
export function VolcanoFallback({ easy }: { easy: boolean }) {
  return (
    <>
      <div className={styles.fallback} data-testid="viewer-fallback">
        <p>
          <strong>Your browser can't show 3D models right now</strong>, so you can't build a Volcano
          here. Try a different browser or device to make one. Here are the six kinds of volcano
          instead.
        </p>
      </div>
      <ul className={styles.factCards} aria-label="Volcano types">
        {VOLCANO_TYPES.map((type) => {
          const fact = easy ? type.easy : type.expert;
          return (
            <li key={type.id} className={styles.factCard}>
              <VolcanoTypeArt type={type.id} />
              <h2>{type.name}</h2>
              <p>{fact}</p>
              <p className={styles.example}>
                A real one: <strong>{type.example.name}</strong>, {type.example.place}.
              </p>
              <ReadAloudButton text={`${type.name}. ${fact}`} label="Read aloud" />
            </li>
          );
        })}
      </ul>
    </>
  );
}

function VolcanoEditor({ id }: { id: string | undefined }) {
  const saved = useSavedState((state) =>
    id ? state.progress.volcanoes.find((volcano) => volcano.id === id) : undefined,
  );
  const count = useSavedState((state) => state.progress.volcanoes.length);
  const level = useSavedState((state) => state.settings.level);
  const saveVolcano = useSavedState((state) => state.saveVolcano);
  const deleteVolcano = useSavedState((state) => state.deleteVolcano);
  const navigate = useNavigate();
  const location = useLocation();
  const [search] = useSearchParams();
  const nameId = useId();
  const easy = level === 'easy';
  const [webgl2] = useState(hasWebGL2);
  const reducedMotion = useReducedMotion();
  const [lightDevice] = useState(prefersLightModels);
  const lowQuality = useQuality((state) => state.low) || lightDevice;
  const setLowQuality = useQuality((state) => state.setLow);
  const onLowFrameRate = useCallback(() => setLowQuality(true), [setLowQuality]);

  const [params, setParams] = useState<VolcanoParams>(
    () => saved?.params ?? volcanoFromSearch(search, newSeed()) ?? startingVolcano(),
  );
  const [name, setName] = useState(saved?.name ?? '');
  const [ideas, setIdeas] = useState(0);
  const [erupting, setErupting] = useState(search.get('erupt') === '1');
  const [paused, setPaused] = useState(false);
  const [status, setStatus] = useState(
    (location.state as { saved?: boolean } | null)?.saved ? 'Saved to your Journal!' : '',
  );
  const [rewards, setRewards] = useState<{ badges: Badge[]; rankUp?: Rank } | null>(
    (location.state as { rewards?: { badges: Badge[]; rankUp?: Rank } } | null)?.rewards ?? null,
  );
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const sounds = useVolcanoSounds(!paused);

  const description = describeVolcano(params, { paused });
  // The live description settles before it is announced, so a dragged slider is not read out
  // at every step.
  const [announced, setAnnounced] = useState(description);
  useEffect(() => {
    const timer = setTimeout(() => setAnnounced(description), DESCRIBE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [description]);

  if (id && !saved) {
    return (
      <>
        <h1>We can't find that Volcano</h1>
        <p>It may have been deleted. You can make a new one instead.</p>
        <Link to="/volcano" className="button">
          Make a Volcano
        </Link>
      </>
    );
  }

  const shownName = name.trim() || volcanoNameIdea(params.seed);
  const full = !saved && count >= SAVED_STATE_LIMITS.volcanoes;

  const update = (patch: Partial<VolcanoParams>) => {
    setStatus('');
    setParams((current) => ({ ...current, ...patch }));
  };

  // A new type starts from that type's shape, rock, lava and eruption, and keeps the setting.
  const chooseType = (type: VolcanoTypeId) => {
    setStatus('');
    setParams((current) =>
      volcanoFromType(type, current.seed, {
        setting: current.setting,
        night: current.night,
        snowCap: current.snowCap,
        scaleDinosaur: current.scaleDinosaur,
      }),
    );
  };

  const save = () => {
    if (full) return;
    const now = today();
    const volcano: SavedVolcano = {
      id: saved?.id ?? newId('volcano'),
      name: shownName.slice(0, SAVED_STATE_LIMITS.nameLength),
      params,
      created: saved?.created ?? now,
      updated: now,
    };
    const outcome = saveVolcano(volcano);
    if (!outcome.saved) {
      setStatus('Your Journal is full of Volcanoes. Delete one first, then try again.');
      return;
    }
    const earned =
      outcome.badges.length > 0 ? { badges: outcome.badges, rankUp: outcome.rankUp } : null;
    if (earned) playReward();
    if (!saved) {
      navigate(`/volcano/${volcano.id}`, {
        replace: true,
        state: { saved: true, rewards: earned },
      });
    } else {
      setName(volcano.name);
      setRewards(earned);
      setStatus('Saved to your Journal!');
    }
  };

  const remove = () => {
    if (!saved) return;
    deleteVolcano(saved.id);
    navigate('/journal');
  };

  const title = saved ? `Change ${saved.name}` : 'Volcano Maker';
  const fun = isFunLavaColour(params.lavaColour);

  return (
    <div data-testid={VOLCANO_PAGE_TEST_ID}>
      <h1>{title}</h1>
      <p className={creative.lead}>
        {easy
          ? 'Make your own volcano! Pick a kind, change it, then press Erupt!'
          : 'Start from a real kind of volcano, then change its shape, rock, lava, eruption and setting. Press Erupt! to watch it go, then name it and save it to your Journal.'}
      </p>

      {!webgl2 ? (
        <VolcanoFallback easy={easy} />
      ) : (
        <>
          <VolcanoViewer
            params={params}
            name={shownName}
            erupting={erupting}
            paused={paused}
            reducedMotion={reducedMotion}
            lowQuality={lowQuality}
            onLowFrameRate={onLowFrameRate}
            onBurst={sounds.boom}
            toolbar={
              <>
                <button
                  type="button"
                  className={styles.erupt}
                  onClick={() => {
                    setErupting(true);
                    setPaused(false);
                  }}
                >
                  <Flame {...ICON} /> Erupt!
                </button>
                <button
                  type="button"
                  className="secondary"
                  aria-pressed={paused}
                  onClick={() => setPaused(!paused)}
                >
                  {paused ? <Play {...ICON} /> : <Pause {...ICON} />} Pause
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setStatus('');
                    setParams(surpriseVolcano());
                  }}
                >
                  <Dices {...ICON} /> Surprise me
                </button>
              </>
            }
          />

          {fun && <LavaHonesty />}
          {sounds.captions.length > 0 && (
            <p className={styles.captions} data-testid="volcano-captions">
              <Volume2 {...ICON} size={18} className={styles.captionIcon} />
              <span className="visually-hidden">Sounds: </span>
              {sounds.captions.join(' ')}
            </p>
          )}

          <div className={styles.describe}>
            <p aria-live="polite" data-testid="volcano-description">
              {announced}
            </p>
            <ReadAloudButton text={`${shownName}. ${description}`} label="Read it out" />
          </div>

          <div className={styles.layout}>
            <VolcanoControls
              params={params}
              level={level}
              onChange={update}
              onChooseType={chooseType}
            />

            <div className={styles.saveArea}>
              <div className={creative.nameField}>
                <label htmlFor={nameId}>Name your Volcano</label>
                <div className={`${creative.nameRow} ${styles.nameRow}`}>
                  <input
                    id={nameId}
                    type="text"
                    value={name}
                    maxLength={SAVED_STATE_LIMITS.nameLength}
                    placeholder={volcanoNameIdea(params.seed)}
                    autoComplete="off"
                    onChange={(event) => {
                      setStatus('');
                      setName(event.target.value);
                    }}
                  />
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      setStatus('');
                      setName(volcanoNameIdea(params.seed, ideas + 1));
                      setIdeas(ideas + 1);
                    }}
                  >
                    <Lightbulb {...ICON} /> New name idea
                  </button>
                </div>
              </div>

              <div className={`${creative.actions} ${styles.saveActions}`}>
                <button type="button" onClick={save} disabled={full}>
                  <Save {...ICON} /> Save to my Journal
                </button>
                <Link to="/journal" className="button secondary">
                  <BookOpen {...ICON} /> My Journal
                </Link>
                {saved && !confirmingDelete && (
                  <button
                    type="button"
                    className={`secondary ${creative.danger}`}
                    onClick={() => setConfirmingDelete(true)}
                  >
                    <Trash2 {...ICON} /> Delete
                  </button>
                )}
              </div>
              {full && (
                <p className={creative.note} role="note">
                  Your Journal already has {SAVED_STATE_LIMITS.volcanoes} Volcanoes, which is as
                  many as it can hold. Please delete one in your <Link to="/journal">Journal</Link>{' '}
                  first, then you can save this one.
                </p>
              )}
              <p role="status" className={creative.status}>
                {status}
              </p>
              {rewards && rewards.badges.length > 0 && (
                <ul className={styles.rewards} role="status" aria-label="New rewards">
                  {rewards.badges.map((badge) => (
                    <li key={badge.id} className={styles.toast}>
                      <span className={styles.toastArt} aria-hidden="true">
                        {badge.icon}
                      </span>
                      <span>
                        New Badge: {badge.name}! {badge.description}
                      </span>
                    </li>
                  ))}
                  {rewards.rankUp && (
                    <li className={styles.toast}>
                      <span className={styles.toastArt} aria-hidden="true">
                        {rewards.rankUp.icon}
                      </span>
                      <span>Hooray! You are now a {rewards.rankUp.name}!</span>
                    </li>
                  )}
                </ul>
              )}

              {saved && confirmingDelete && (
                <div
                  className={creative.confirm}
                  role="alertdialog"
                  aria-labelledby={`${nameId}-del`}
                >
                  <p id={`${nameId}-del`}>Delete {saved.name}? You can't get it back afterwards.</p>
                  <div className={creative.actions}>
                    <button
                      type="button"
                      className={`secondary ${creative.danger}`}
                      onClick={remove}
                    >
                      Yes, delete it
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      autoFocus
                      onClick={() => setConfirmingDelete(false)}
                    >
                      No, keep it
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <DidYouKnow easy={easy} />
    </div>
  );
}
