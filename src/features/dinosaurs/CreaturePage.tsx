import { useEffect } from 'react';
import { Bone, CircleHelp, Hourglass, Info, Palette, Ruler } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { assetUrl, creatures, getCreature } from '../../data';
import { honestyLabels, kindOf, neighboursOf, similarTo } from '../../data/derived';
import { CreatureGrid } from '../../components/CreatureGrid';
import { FavouriteButton } from '../../components/FavouriteButton';
import { HonestyLink } from '../../components/HonestyLink';
import { PronounceName } from '../../components/PronounceName';
import { NoVoiceNote, ReadAloudButton, SpeechSpeedToggle } from '../../components/ReadAloudButton';
import { useSavedState } from '../../lib/storage/store';
import { Viewer } from '../viewer/Viewer';
import { ArLauncher } from '../ar/ArLauncher';
import { CreatureNotFound } from './CreatureNotFound';
import { CreatureSounds } from './CreatureSounds';
import { quickFactsFor } from './quick-facts';
import styles from './CreaturePage.module.css';

/** Lucide, decorative, at the button size (DESIGN.md, Icons). */
const ICON = { size: 20, strokeWidth: 2.25, 'aria-hidden': 'true', focusable: 'false' } as const;

/** Quick-fact values break at spaces, never inside "meat-eater" (U+2011 is a no-break hyphen). */
const keepHyphens = (text: string) => text.replace(/-/g, '\u2011');

/** The Creature profile, rendered entirely from its JSON entry (F1). */
export function CreaturePage() {
  const { id } = useParams();
  const creature = getCreature(id);
  const level = useSavedState((state) => state.settings.level);
  const markCreatureMet = useSavedState((state) => state.markCreatureMet);

  useEffect(() => {
    if (creature) markCreatureMet(creature.id);
  }, [creature, markCreatureMet]);

  if (!creature) return <CreatureNotFound />;

  const displayName = creature.nickname ?? creature.name;
  const kind = kindOf(creature);
  const facts = creature.facts[level].slice(0, 5);
  const quickFacts = quickFactsFor(creature);
  const neighbours = neighboursOf(creature, creatures);
  const similar = similarTo(creature, creatures);
  const intro = `${creature.name}. ${creature.nickname ? `Also called ${creature.nickname}. ` : ''}Its name means ${creature.meaning}. ${kind.long}`;

  return (
    <article className={styles.page}>
      <header className={styles.header}>
        <div className={styles.intro}>
          <div className={styles.title}>
            <PronounceName creature={creature} />
            <p className={styles.subtitle}>
              {creature.nickname && (
                <>
                  <span>Nickname: {creature.nickname}</span> ·{' '}
                </>
              )}
              <span>Means “{creature.meaning}”</span>
            </p>
          </div>
          <p className={styles.kind} data-group={creature.group}>
            <Info {...ICON} />
            <span>{kind.long}</span>
          </p>
        </div>
        <div className={styles.actions}>
          <ReadAloudButton text={intro} label="Read aloud" />
          <FavouriteButton id={creature.id} name={displayName} showLabel />
          <Link to={`/creatures/${creature.id}/size`} className="button secondary">
            <Ruler {...ICON} />
            Compare size
          </Link>
          {creature.bones && creature.bones.length > 0 && (
            <Link to={`/skeleton/${creature.id}`} className="button secondary">
              <Bone {...ICON} />
              Name the bones
            </Link>
          )}
          {creature.paint && (
            <Link to={`/creatures/${creature.id}/paint`} className="button secondary">
              <Palette {...ICON} />
              Colour it in
            </Link>
          )}
          {creature.quiz.length > 0 && (
            <Link to={`/creatures/${creature.id}/quiz`} className="button">
              <CircleHelp {...ICON} />
              Quiz
            </Link>
          )}
        </div>
        <NoVoiceNote />
      </header>

      <Viewer creature={creature} />
      {/* Paper gets a still picture instead of the 3D viewer (C7). */}
      <figure className={`${styles.printPicture} print-only`} data-testid="print-picture">
        <img src={assetUrl(creature.image.file)} alt={creature.image.alt} />
      </figure>
      <ArLauncher creature={creature} />

      <section aria-labelledby="quick-facts">
        <h2 id="quick-facts">Quick facts</h2>
        <dl className={styles.quickFacts}>
          {quickFacts.map(({ label, value }) => (
            <div key={label} className={styles.quickFact}>
              <dt>{label}</dt>
              <dd className={styles.quickFactValue}>{keepHyphens(value)}</dd>
              {/* A <dl> group may hold only <dt> and <dd>, so the button sits in its own <dd>. */}
              <dd className={styles.quickFactAction}>
                <ReadAloudButton
                  compact
                  text={`${label}: ${value}.`}
                  ariaLabel={`Read aloud: ${label}`}
                />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="did-you-know">
        <div className={styles.sectionHead}>
          <h2 id="did-you-know">Did you know?</h2>
          <SpeechSpeedToggle />
        </div>
        <ul className={styles.facts} data-level={level}>
          {facts.map((fact, index) => (
            <li key={fact}>
              <span>{fact}</span>
              <ReadAloudButton compact text={fact} ariaLabel={`Read fact ${index + 1} aloud`} />
            </li>
          ))}
        </ul>
        <div className={styles.sectionFoot}>
          <ReadAloudButton text={facts.join(' ')} label="Read all the facts" />
        </div>
      </section>

      <CreatureSounds creature={creature} />

      <section aria-labelledby="honesty">
        <h2 id="honesty">What scientists are not sure about</h2>
        <ul className={styles.honesty}>
          {honestyLabels(creature).map(({ topic, scienceTopic, tag, text }) => (
            <li key={topic}>
              <span>
                <strong>{topic}: </strong>
                <span className={styles.honestyTag}>{tag}</span> {text}{' '}
                <HonestyLink topic={scienceTopic} />
              </span>
              <ReadAloudButton
                compact
                text={`${topic}. ${tag} ${text}`}
                ariaLabel={`Read aloud: ${topic}`}
              />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="neighbours">
        <h2 id="neighbours">Meet its neighbours</h2>
        {neighbours.length > 0 ? (
          <>
            <p>These Creatures lived at the same time and in the same part of the world.</p>
            <CreatureGrid creatures={neighbours} compact label="Neighbours" />
          </>
        ) : (
          <p>
            No neighbours in Dinoverse yet. More Creatures from the {creature.period} in{' '}
            {creature.regions.join(' and ')} are on their way!
          </p>
        )}
        <div className={styles.sectionFoot}>
          <Link to={`/creatures/${creature.id}/same-time`} className="button secondary">
            <Hourglass {...ICON} />
            Who lived at the same time?
          </Link>
        </div>
      </section>

      {similar.length > 0 && (
        <section aria-labelledby="similar">
          <h2 id="similar">Similar to…</h2>
          <CreatureGrid creatures={similar} compact label="Similar Creatures" />
        </section>
      )}
    </article>
  );
}
