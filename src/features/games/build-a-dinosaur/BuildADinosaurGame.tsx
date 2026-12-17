/**
 * Build a Dinosaur (PRD §8.6 G2). The child picks a Creature (or "Surprise me") and drags the
 * right bones into the dashed spaces on its skeleton. A bone in the wrong space gently goes
 * back with a kind hint. Easy has fewer, bigger spaces.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { Link } from 'react-router';
import { assetUrl, getCreature } from '../../../data';
import type { Level } from '../../../lib/storage/state';
import { seededRandom, shuffle, type Random } from '../../quiz/generate';
import { AssembleSkeleton } from '../skeletons/AssembleSkeleton';
import {
  bonesForLevel,
  creatureName,
  playableSkeletons,
  type Skeleton,
} from '../skeletons/skeletons';
import type { GameProps } from '../types';
import styles from './BuildADinosaur.module.css';

function ChooseCreature({ onChoose, random }: { onChoose: (s: Skeleton) => void; random: Random }) {
  const options = playableSkeletons();
  const [query, setQuery] = useState('');
  const searchId = useId();
  const wanted = query.trim().toLowerCase();
  const shown = [...options]
    .sort((a, b) => creatureName(a).localeCompare(creatureName(b)))
    .filter((skeleton) => {
      if (!wanted) return true;
      const creature = getCreature(skeleton.creatureId)!;
      return [creature.name, creature.nickname ?? ''].some((name) =>
        name.toLowerCase().includes(wanted),
      );
    });
  return (
    <section aria-labelledby="build-choose" className={styles.choose}>
      <h2 id="build-choose">Which Creature will you build?</h2>
      <form className={styles.search} role="search" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor={searchId}>Find a Creature</label>
        <span className={styles.searchField}>
          <Search
            size={20}
            strokeWidth={2.25}
            aria-hidden="true"
            focusable="false"
            className={styles.searchIcon}
          />
          <input
            id={searchId}
            type="search"
            className={styles.searchInput}
            placeholder="Try “raptor”"
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </span>
      </form>
      <p className={styles.count} aria-live="polite">
        {wanted
          ? `${shown.length} of ${options.length} Creatures`
          : `${options.length} Creatures to build`}
      </p>
      <ul className={styles.choices}>
        <li>
          <button
            type="button"
            className={`secondary ${styles.choice}`}
            onClick={() => onChoose(options[Math.floor(random() * options.length)]!)}
          >
            <span className={styles.surprise} aria-hidden="true">
              🎁
            </span>
            <span>Surprise me!</span>
          </button>
        </li>
        {shown.map((skeleton) => {
          const creature = getCreature(skeleton.creatureId)!;
          return (
            <li key={skeleton.creatureId}>
              <button
                type="button"
                className={`secondary ${styles.choice}`}
                onClick={() => onChoose(skeleton)}
              >
                <img
                  src={assetUrl(creature.image.file)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className={styles.picture}
                />
                <span>{creatureName(skeleton)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function BuildADinosaur({
  level,
  complete,
  random = Math.random,
}: GameProps & { random?: Random }) {
  const [skeleton, setSkeleton] = useState<Skeleton | null>(null);
  const [bones, setBones] = useState<ReturnType<typeof bonesForLevel>>([]);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (skeleton) headingRef.current?.focus();
  }, [skeleton]);

  const choose = (chosen: Skeleton) => {
    setBones(shuffle(bonesForLevel(chosen, level), seededRandom(Math.floor(random() * 2 ** 31))));
    setSkeleton(chosen);
  };

  if (!skeleton) return <ChooseCreature onChoose={choose} random={random} />;

  const name = creatureName(skeleton);
  return (
    <section aria-labelledby="build-title">
      <h2 id="build-title" ref={headingRef} tabIndex={-1} className={styles.title}>
        Build {name}
      </h2>
      <AssembleSkeleton
        skeleton={skeleton}
        bones={bones}
        level={level}
        boardLabel={`${name} skeleton`}
        intro={introFor(level, bones.length)}
        onDone={() =>
          complete({
            summary: `You built the ${name} skeleton with all ${bones.length} bones!`,
            extra: (
              <Link to={`/creatures/${skeleton.creatureId}`} className="button">
                Meet {name}
              </Link>
            ),
          })
        }
      />
    </section>
  );
}

const introFor = (level: Level, count: number) =>
  `${count} bones are missing. Drag each bone to its dashed space, or tap a bone and then tap its space.${
    level === 'easy' ? '' : ' Can you learn their proper names?'
  }`;

/** The game the shell loads. */
export default function BuildADinosaurGame(props: GameProps) {
  return <BuildADinosaur {...props} />;
}
