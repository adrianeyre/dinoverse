import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Baby,
  Bus,
  Car,
  Goal,
  House,
  Mountain,
  PersonStanding,
  Ruler,
  type LucideIcon,
} from 'lucide-react';
import { Link, useParams } from 'react-router';
import { assetUrl, getCreature } from '../../data';
import { getHabitat } from '../../data/habitats';
import { ReadAloudButton } from '../../components/ReadAloudButton';
import { chooseModelFile, prefersLightModels, useQuality } from '../../lib/performance';
import { CreatureNotFound } from '../dinosaurs/CreatureNotFound';
import { ModelCredit } from '../viewer/Viewer';
import type { SceneHabitat } from '../viewer/types';
import { useSavedState } from '../../lib/storage/store';
import {
  carsSentence,
  compareSentence,
  referencesFor,
  type ReferenceId,
  type SizeItem,
} from './references';
import { SizeStage } from './SizeStage';
import styles from './Size.module.css';

/** Lucide, decorative, at the button size (DESIGN.md, Icons). */
const ICON = { size: 20, strokeWidth: 2.25, 'aria-hidden': 'true', focusable: 'false' } as const;

/** The Lucide icon on each reference's chip. */
const REFERENCE_ICON: Record<ReferenceId, LucideIcon> = {
  human: PersonStanding,
  child: Baby,
  bus: Bus,
  house: House,
  goal: Goal,
};

/** One Creature next to a reference object, at true relative scale (S1). */
export function SizePage() {
  const { id } = useParams();
  const creature = getCreature(id);
  const [referenceId, setReferenceId] = useState<ReferenceId>('child');
  const [lightDevice] = useState(prefersLightModels);
  const lowQuality = useQuality((state) => state.low);
  const childHeightCm = useSavedState((state) => state.settings.childHeightCm);
  // One Habitat switch for the 3D viewer and the size view, remembered in saved state.
  const habitatOn = useSavedState((state) => state.settings.habitat);
  const updateSettings = useSavedState((state) => state.updateSettings);
  const references = useMemo(() => referencesFor(childHeightCm), [childHeightCm]);
  const reference = references.find((r) => r.id === referenceId)!;
  const habitat = getHabitat(creature?.habitat);
  const light = lightDevice || lowQuality;
  const habitatUrl = habitat ? assetUrl(light ? habitat.lightFile : habitat.file) : null;
  const sceneHabitat = useMemo<SceneHabitat | null>(
    () =>
      habitat && habitatOn && habitatUrl
        ? {
            id: habitat.id,
            url: habitatUrl,
            cameraHeight: habitat.cameraHeight,
            rotation: habitat.rotation,
          }
        : null,
    [habitat, habitatOn, habitatUrl],
  );

  const items = useMemo<SizeItem[]>(() => {
    if (!creature) return [];
    return [
      {
        kind: 'reference',
        id: reference.id,
        label: reference.label,
        reference,
      },
      {
        kind: 'creature',
        id: creature.id,
        label: creature.nickname ?? creature.name,
        url: assetUrl(chooseModelFile(creature.models.life, light)),
        lengthM: creature.size.lengthM,
        heightM: creature.size.heightM,
      },
    ];
  }, [creature, reference, light]);

  if (!creature) return <CreatureNotFound />;
  const name = creature.nickname ?? creature.name;
  const sentence = compareSentence(creature, reference);
  const cars = carsSentence(creature);
  const description = `${name}, ${creature.size.lengthM} metres long and ${creature.size.heightM} metres tall, next to ${reference.name}, ${reference.heightM} metres tall and ${reference.lengthM} metres long, drawn to scale.`;

  return (
    <div className={styles.page}>
      <h1>How big was {name}?</h1>
      <div className={`panel ${styles.filters}`}>
        <fieldset className={styles.group}>
          <legend>Compare with</legend>
          <div className={styles.chips}>
            {references.map((option) => {
              const Icon = REFERENCE_ICON[option.id];
              return (
                <button
                  key={option.id}
                  type="button"
                  className={styles.choice}
                  aria-pressed={option.id === referenceId}
                  onClick={() => setReferenceId(option.id)}
                >
                  <Icon {...ICON} />
                  {option.label}
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>

      <div className={styles.result} aria-live="polite">
        <p className={styles.sentence} data-testid="size-sentence">
          {sentence}.
        </p>
        <ReadAloudButton
          compact
          text={`${sentence}. ${cars}.`}
          ariaLabel="Read the size aloud"
          className={`secondary ${styles.readSize}`}
        />
        <p className={styles.cars}>
          <Car {...ICON} />
          <span>{cars}.</span>
        </p>
      </div>

      <div className={styles.scene}>
        {habitat && (
          <div className="actions">
            <button
              type="button"
              className={styles.choice}
              aria-pressed={habitatOn}
              onClick={() => updateSettings({ habitat: !habitatOn })}
            >
              <Mountain {...ICON} />
              {habitatOn ? 'Hide' : 'Show'} habitat
            </button>
          </div>
        )}
        <SizeStage items={items} description={description} habitat={sceneHabitat} />
        <div className={styles.caption}>
          <ModelCredit creditId={reference.credit} kind="Model" />
          {habitat && habitatOn && (
            <div className={styles.habitat} data-testid="habitat-caption">
              <p>
                <strong>Habitat: {habitat.name}.</strong> {habitat.description} This is a photo of a
                real place today, so its plants are not quite the ones {name} saw.
              </p>
              <ModelCredit creditId={habitat.credit} kind="Photo" />
            </div>
          )}
          <p className={styles.measures}>
            {name} was {creature.size.lengthM} m long and {creature.size.heightM} m tall.{' '}
            {reference.label}: {reference.heightM} m tall and {reference.lengthM} m long. Drag to
            look around.
          </p>
        </div>
      </div>

      <div className="actions">
        <Link to={`/creatures/${creature.id}`} className="button secondary">
          <ArrowLeft {...ICON} />
          Back to {name}
        </Link>
        <Link to={`/lineup?with=${creature.id}`} className="button secondary">
          <Ruler {...ICON} />
          Line up with other Creatures
        </Link>
      </div>
    </div>
  );
}
