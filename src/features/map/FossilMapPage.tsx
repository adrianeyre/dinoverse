import { useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Bone, Hourglass, Pickaxe } from 'lucide-react';
import { creatures, regions } from '../../data';
import { useSavedState } from '../../lib/storage/store';
import { WorldMap } from '../world/WorldMap';
import { RegionPanel } from '../world/RegionPanel';
import { RegionList } from '../world/RegionList';
import { creatureCount, creaturesByRegion } from '../world/regions';
import styles from './FossilMapPage.module.css';

/** The map of fossil locations (#72, PRD §8.4 T2), drawn locally as SVG with no map tiles. */
export function FossilMapPage() {
  const level = useSavedState((state) => state.settings.level);
  const [params, setParams] = useSearchParams();
  const markers = useRef(new Map<string, HTMLButtonElement>());
  const grouped = creaturesByRegion(creatures, regions);
  const found = grouped.filter((entry) => entry.creatures.length > 0);
  const notYet = grouped.filter((entry) => entry.creatures.length === 0);
  const selected = found.find((entry) => entry.region.id === params.get('region'));

  const select = (id: string | null) =>
    setParams(id ? { region: id } : {}, { replace: false, preventScrollReset: true });

  const close = () => {
    const id = selected?.region.id;
    select(null);
    if (id) requestAnimationFrame(() => markers.current.get(id)?.focus());
  };

  return (
    <>
      <h1>Where fossils were found</h1>
      <p className={styles.lead}>
        {level === 'easy'
          ? 'Tap a place to see which Creatures were dug up there.'
          : 'Fossils are the remains of living things, turned to stone over millions of years. The list beside the map shows how many of our Creatures have been dug up on each continent. Tap one to meet them.'}
      </p>

      <WorldMap
        active={found.map((entry) => entry.region.id)}
        selected={selected?.region.id}
        onShapeClick={(id) => {
          if (found.some((entry) => entry.region.id === id)) select(id);
        }}
        legend={(highlighted) => (
          <RegionList
            label="Fossil sites"
            items={found.map(({ region, creatures: here }) => ({ region, count: here.length }))}
            selected={selected?.region.id}
            highlighted={highlighted}
            onSelect={select}
            buttonRef={(id, node) => {
              if (node) markers.current.set(id, node);
              else markers.current.delete(id);
            }}
            describe={({ region, count }) => `${region.name}: fossils of ${creatureCount(count)}`}
            icon={<Bone focusable="false" size={18} strokeWidth={2.25} />}
          />
        )}
      />

      {selected ? (
        <RegionPanel
          heading={`Fossils found in ${selected.region.name}`}
          creatures={selected.creatures}
          empty={null}
          backLabel="Back to the map"
          onBack={close}
        />
      ) : (
        notYet.length > 0 && (
          <p className={styles.note}>
            <Pickaxe
              className={styles.noteIcon}
              aria-hidden="true"
              focusable="false"
              size={20}
              strokeWidth={2.25}
            />
            <span>
              None of our Creatures have been found in{' '}
              {listOf(notYet.map((entry) => entry.region.name))} yet. Explorers are still digging!
            </span>
          </p>
        )
      )}

      <p className={styles.more}>
        <Link to="/timeline" className="button secondary">
          <Hourglass aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
          When did they live? See the timeline
        </Link>
      </p>
    </>
  );
}

/** "A", "A or B", "A, B or C". */
function listOf(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`;
}
