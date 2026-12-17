import { useId, useState } from 'react';
import { Link } from 'react-router';
import { Printer } from 'lucide-react';
import { assetUrl, creatures, getCredit } from '../../data';
import type { Creature } from '../../data/schema';
import { useSavedState } from '../../lib/storage/store';
import { ParentGate } from '../settings/ParentGate';
import { FactCard } from './FactCard';
import { CARDS_PER_SHEET, COLOURING_CREDIT_ID, chunk, colouringPageFor } from './printables';
import styles from './PrintablesPage.module.css';

type Kind = 'colouring' | 'card' | 'sheet';

const KINDS: { value: Kind; label: string; hint: string }[] = [
  {
    value: 'colouring',
    label: 'Colouring pages',
    hint: 'One black-and-white drawing per sheet, landscape.',
  },
  {
    value: 'card',
    label: 'Big fact cards',
    hint: 'One large fact card per sheet.',
  },
  {
    value: 'sheet',
    label: 'Trading-card sheet',
    hint: `Up to ${CARDS_PER_SHEET} trading cards per sheet, with dashed lines to cut along.`,
  },
];

const heroIds = creatures.filter((c) => c.tags.includes('hero')).map((c) => c.id);

/** Printables (PRD C4, C5): a grown-up picks colouring pages or fact cards and prints them. */
export function PrintablesPage() {
  return (
    <>
      <h1 className="no-print">Printables</h1>
      <ParentGate reason="Printing is for grown-ups. Please answer this question to choose what to print.">
        <Printables />
      </ParentGate>
    </>
  );
}

function sheetsFor(kind: Kind, count: number) {
  return kind === 'sheet' ? Math.ceil(count / CARDS_PER_SHEET) : count;
}

function Printables() {
  const id = useId();
  const level = useSavedState((state) => state.settings.level);
  const [kind, setKind] = useState<Kind>('colouring');
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(heroIds));

  const available = kind === 'colouring' ? creatures.filter(colouringPageFor) : creatures;
  const selected = available.filter((creature) => chosen.has(creature.id));
  const sheets = sheetsFor(kind, selected.length);

  const toggle = (creatureId: string, on: boolean) =>
    setChosen((previous) => {
      const next = new Set(previous);
      if (on) next.add(creatureId);
      else next.delete(creatureId);
      return next;
    });

  return (
    <>
      <div className={`${styles.controls} no-print`}>
        <p>
          Choose what to print and which Creatures to include, then press Print. Everything is made
          in this browser, so nothing is sent anywhere.
        </p>
        <p>
          Got a 3D printer?{' '}
          <Link to="/printables/3d-models" className="inline">
            Download 3D-printable models
          </Link>
          .
        </p>

        <fieldset className={styles.group}>
          <legend>What to print</legend>
          {KINDS.map((option) => (
            <label key={option.value} className={styles.choice}>
              <input
                type="radio"
                name={`${id}-kind`}
                value={option.value}
                checked={kind === option.value}
                onChange={() => setKind(option.value)}
              />
              <span>
                {option.label}
                <span className={styles.hint}>{option.hint}</span>
              </span>
            </label>
          ))}
          {kind !== 'colouring' && (
            <p className={styles.hint} role="note">
              Cards use the {level === 'easy' ? 'Easy' : 'Expert'} Level wording. You can change the
              Level in <Link to="/settings">Settings</Link>.
            </p>
          )}
        </fieldset>

        <fieldset className={styles.group}>
          <legend>Which Creatures</legend>
          <div className={styles.inline}>
            <button
              type="button"
              className="secondary"
              onClick={() => setChosen(new Set(available.map((c) => c.id)))}
            >
              Choose all
            </button>
            <button type="button" className="secondary" onClick={() => setChosen(new Set())}>
              Clear
            </button>
          </div>
          <ul className={styles.creatures}>
            {available.map((creature) => (
              <li key={creature.id}>
                <label className={styles.choice}>
                  <input
                    type="checkbox"
                    checked={chosen.has(creature.id)}
                    onChange={(event) => toggle(creature.id, event.target.checked)}
                  />
                  {creature.nickname ?? creature.name}
                </label>
              </li>
            ))}
          </ul>
        </fieldset>

        <div className={styles.printBar}>
          <button type="button" disabled={selected.length === 0} onClick={() => window.print()}>
            <Printer aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
            Print
          </button>
          <p role="status" className={styles.hint}>
            {selected.length === 0
              ? 'Choose at least one Creature to print.'
              : `${sheets} ${sheets === 1 ? 'sheet' : 'sheets'} of paper.`}
          </p>
        </div>
        {kind === 'colouring' && (
          <p className={styles.hint}>
            Tip: if the drawing comes out small, choose Landscape in the print window. Turn off
            “Headers and footers” for the cleanest page.
          </p>
        )}
        {kind === 'sheet' && (
          <p className={styles.hint}>
            Tip: print at 100% (“Actual size”), not “Fit to page”, so the cards come out at real
            trading-card size, 63 × 88 mm.
          </p>
        )}
        <h2>Preview</h2>
      </div>

      <div className={styles.preview}>
        <div className={styles.printArea} data-testid="print-area" data-kind={kind}>
          {kind === 'colouring' && selected.map((c) => <ColouringSheet key={c.id} creature={c} />)}
          {kind === 'card' &&
            selected.map((creature) => (
              <div key={creature.id} className={styles.cardPage}>
                <FactCard creature={creature} level={level} size="large" />
              </div>
            ))}
          {kind === 'sheet' &&
            chunk(selected, CARDS_PER_SHEET).map((group, index) => (
              <div
                key={group.map((c) => c.id).join()}
                className={styles.cardSheet}
                aria-label={`Trading-card sheet ${index + 1}`}
              >
                {group.map((creature) => (
                  <FactCard key={creature.id} creature={creature} level={level} />
                ))}
              </div>
            ))}
        </div>
      </div>
    </>
  );
}

function ColouringSheet({ creature }: { creature: Creature }) {
  const file = colouringPageFor(creature);
  const credit = getCredit(COLOURING_CREDIT_ID);
  if (!file) return null;
  const name = creature.nickname ?? creature.name;
  return (
    <section className={styles.colouringSheet} aria-label={`Colouring page: ${name}`}>
      <h3 className={styles.colouringName}>{name}</h3>
      <img
        className={styles.colouringImage}
        src={assetUrl(file)}
        alt={`An outline drawing of ${name} to colour in.`}
      />
      {credit && (
        <p className={styles.colouringCredit}>
          {credit.title} by {credit.author}, {credit.licence}. Free to print and share.
        </p>
      )}
    </section>
  );
}
