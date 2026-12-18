/**
 * Colour a Creature (C2): paint-by-part on the Life model. Tap a part of the model, or press a
 * part button, to fill it with the chosen colour, then save the painting to the Journal.
 * `/creatures/:id/paint?painting=<id>` reopens a saved painting.
 */
import { ArrowLeft, BookOpen, RotateCcw, Save } from 'lucide-react';
import { Suspense, lazy, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { HonestyLink } from '../../../components/HonestyLink';
import { assetUrl, getCreature } from '../../../data';
import type { Creature, PaintRegions } from '../../../data/schema';
import { chooseModelFile, prefersLightModels, useQuality } from '../../../lib/performance';
import { SAVED_STATE_LIMITS, type Painting } from '../../../lib/storage/state';
import { useSavedState } from '../../../lib/storage/store';
import { today } from '../../quiz/rewards';
import { CreatureNotFound } from '../../dinosaurs/CreatureNotFound';
import { hasWebGL2 } from '../../viewer/webgl';
import { ColourChoices } from '../ColourChoices';
import { PALETTE, colourName, newId } from '../palette';
import { PaintingPreview } from '../previews';
import { knownColours } from './regions';
import styles from './PaintPage.module.css';

const ICON = { 'aria-hidden': true, focusable: false, size: 20, strokeWidth: 2.25 } as const;

const PaintScene = lazy(() => import('./PaintScene'));

export function PaintPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const creature = getCreature(id);
  if (!creature) return <CreatureNotFound />;
  const displayName = creature.nickname ?? creature.name;
  if (!creature.paint) {
    return (
      <>
        <h1>Colour it in</h1>
        <p>
          {displayName} can't be coloured in yet. Try the T. rex, or design your own dinosaur
          instead.
        </p>
        <div className={styles.actions}>
          <Link to="/creatures/tyrannosaurus-rex/paint" className="button">
            Colour in the T. rex
          </Link>
          <Link to="/create" className="button secondary">
            Design a dinosaur
          </Link>
        </div>
      </>
    );
  }
  const paintingId = params.get('painting');
  return (
    <PaintEditor
      key={`${creature.id}:${paintingId ?? 'new'}`}
      creature={creature}
      paint={creature.paint}
      paintingId={paintingId}
    />
  );
}

function PaintEditor({
  creature,
  paint,
  paintingId,
}: {
  creature: Creature;
  paint: PaintRegions;
  paintingId: string | null;
}) {
  const saved = useSavedState((state) =>
    paintingId
      ? state.progress.paintings.find(
          (painting) => painting.id === paintingId && painting.creatureId === creature.id,
        )
      : undefined,
  );
  const count = useSavedState((state) => state.progress.paintings.length);
  const savePainting = useSavedState((state) => state.savePainting);
  const [, setParams] = useSearchParams();
  const [webgl2] = useState(hasWebGL2);
  const [lightDevice] = useState(prefersLightModels);
  const lowQuality = useQuality((state) => state.low);

  const [colour, setColour] = useState(PALETTE[0]!.hex);
  const [colours, setColours] = useState<Record<string, string>>(() =>
    saved ? knownColours(paint, saved.colours) : {},
  );
  const [paintingKey] = useState(() => saved?.id ?? paintingId ?? newId('painting'));
  const [created] = useState(() => saved?.created ?? today());
  const location = useLocation();
  const [status, setStatus] = useState(
    (location.state as { saved?: boolean } | null)?.saved ? 'Saved to your Journal!' : '',
  );

  const displayName = creature.nickname ?? creature.name;
  const url = assetUrl(chooseModelFile(creature.models.life, lightDevice || lowQuality));
  const labelOf = (partId: string) =>
    paint.parts.find((part) => part.id === partId)?.label ?? partId;
  const full = !saved && count >= SAVED_STATE_LIMITS.paintings;

  const fill = (partId: string) => {
    setColours((current) => ({ ...current, [partId]: colour }));
    setStatus(`${labelOf(partId)}: ${colourName(colour)}`);
  };

  const save = () => {
    if (full) return;
    const painting: Painting = { id: paintingKey, creatureId: creature.id, colours, created };
    savePainting(painting);
    setStatus('Saved to your Journal!');
    // Reopening by id keeps a refresh or Back on this painting. The page remounts, so the
    // "saved" message travels in the navigation state.
    if (paintingId !== painting.id) {
      setParams({ painting: painting.id }, { replace: true, state: { saved: true } });
    }
  };

  const preview: Painting = { id: paintingKey, creatureId: creature.id, colours, created };

  return (
    <>
      <h1>Colour in {displayName}</h1>
      <p className={styles.lead}>
        Pick a colour, then tap a part of {displayName} to fill it in. Nobody knows what colour
        dinosaurs really were, so any colour is fine! <HonestyLink topic="colour" />
      </p>

      <div className={styles.layout}>
        <div className={styles.stageColumn}>
          {webgl2 ? (
            <div className={styles.stage} data-testid="paint-stage">
              <Suspense
                fallback={
                  <div className={styles.progress} role="status">
                    Getting the paints ready…
                  </div>
                }
              >
                <PaintScene
                  name={displayName}
                  url={url}
                  paint={paint}
                  colours={colours}
                  onPick={fill}
                  lowQuality={lowQuality}
                />
              </Suspense>
            </div>
          ) : (
            <div className={styles.fallback} data-testid="paint-fallback">
              <p>
                <strong>Your browser can't show 3D models right now</strong>, so you can't tap the
                model. You can still colour each part with the buttons, and your painting is saved
                just the same.
              </p>
              <PaintingPreview painting={preview} />
            </div>
          )}
          {webgl2 && (
            <p className={styles.help}>
              Tap a part to colour it. Drag to turn {displayName} round, and pinch or scroll to
              zoom. You can also use the part buttons.
            </p>
          )}
        </div>

        <div className={styles.controls}>
          <ColourChoices legend="1. Pick a colour" value={colour} onChange={setColour} />

          <fieldset className={styles.parts}>
            <legend>2. Colour a part</legend>
            <div className={styles.partButtons}>
              {paint.parts.map((part) => {
                const partColour = colours[part.id];
                return (
                  <button
                    key={part.id}
                    type="button"
                    className="secondary"
                    data-part={part.id}
                    onClick={() => fill(part.id)}
                  >
                    <span
                      className={styles.swatch}
                      style={{ background: partColour ?? 'transparent' }}
                      data-empty={!partColour}
                      aria-hidden="true"
                    />
                    {part.label}: {partColour ? colourName(partColour) : 'not coloured yet'}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className={styles.actions}>
            <button type="button" onClick={save} disabled={full}>
              <Save {...ICON} /> Save to my Journal
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setColours({});
                setStatus('All the colours are washed off.');
              }}
            >
              <RotateCcw {...ICON} /> Start again
            </button>
          </div>
          {/* Where to go next, apart from what to do with the painting. */}
          <nav className={styles.actions} aria-label="Leave the painting">
            <Link to="/journal" className="button secondary">
              <BookOpen {...ICON} /> My Journal
            </Link>
            <Link to={`/creatures/${creature.id}`} className="button secondary">
              <ArrowLeft {...ICON} /> Back to {displayName}
            </Link>
          </nav>
          {full && (
            <p className={styles.note} role="note">
              Your Journal is full of paintings ({SAVED_STATE_LIMITS.paintings})! Delete one before
              you save a new one.
            </p>
          )}
          <p role="status" className={styles.status}>
            {status}
          </p>
        </div>
      </div>
    </>
  );
}
