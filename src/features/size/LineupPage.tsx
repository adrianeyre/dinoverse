import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { MoveHorizontal, MoveVertical, Plus, Weight, X, type LucideIcon } from 'lucide-react';
import { assetUrl, creatures } from '../../data';
import { CreaturePicker, QuickLineups, type PickerFilters } from './CreaturePicker';
import { LineupTray } from './LineupTray';
import { MAX_LINEUP, lineupFromParams } from './lineup';
import { REFERENCES, lineupModel, sortLineup, type LineupSort, type SizeItem } from './references';
import { SizeStage } from './SizeStage';
import { useMediaQuery } from './useMediaQuery';
import sizeStyles from './Size.module.css';
import styles from './Lineup.module.css';

const ICON = { size: 20, strokeWidth: 2.25, 'aria-hidden': 'true', focusable: 'false' } as const;

const SORTS: { value: LineupSort; label: string; icon: LucideIcon }[] = [
  { value: 'length', label: 'Length', icon: MoveHorizontal },
  { value: 'height', label: 'Height', icon: MoveVertical },
  { value: 'weight', label: 'Weight', icon: Weight },
];

/** Where the picker sits beside the stage; narrower screens open it as a dialog. */
const WIDE = '(min-width: 64rem)';

const numberFormat = new Intl.NumberFormat('en-GB');

const human = REFERENCES.find((reference) => reference.id === 'human')!;

/**
 * The picker as a dialog on a phone or tablet (the platform's `<dialog>`, as in ADR 0006): opening
 * it moves focus to Close, `showModal()` keeps focus inside, and Escape, the backdrop, Close and
 * Done all return focus to the "Add Creatures" button.
 */
function PickerDialog({
  open,
  count,
  onClose,
  children,
}: {
  open: boolean;
  count: number;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      returnTo.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (typeof element.showModal === 'function') element.showModal();
      else element.setAttribute('open', '');
      closeButton.current?.focus();
    } else if (!open && element.open) {
      if (typeof element.close === 'function') element.close();
      else element.removeAttribute('open');
      returnTo.current?.focus();
      returnTo.current = null;
    }
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className={styles.sheet}
      aria-labelledby={`${id}-title`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {open && (
        <div className={styles.sheetFrame}>
          <div className={styles.sheetHeader}>
            <h2 id={`${id}-title`}>Add Creatures</h2>
            <button
              type="button"
              ref={closeButton}
              className={styles.sheetClose}
              aria-label="Close Add Creatures"
              title="Close"
              onClick={onClose}
            >
              <X size={24} strokeWidth={2.25} aria-hidden="true" focusable="false" />
            </button>
          </div>
          <div className={styles.sheetBody}>{children}</div>
          <div className={styles.sheetFooter}>
            <p className={styles.count}>
              {count} of {MAX_LINEUP} in your lineup
            </p>
            <button type="button" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

/** Several Creatures side by side at true relative scale, sorted by a measure (S2). */
export function LineupPage() {
  const [params, setParams] = useSearchParams();
  const wide = useMediaQuery(WIDE);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [filters, setFilters] = useState<PickerFilters>({ query: '', size: 'all' });
  const pickerTitle = useId();

  const sort = SORTS.find((s) => s.value === params.get('sort'))?.value ?? 'length';
  const chosen = lineupFromParams(params, creatures);

  const selected = sortLineup(
    creatures.filter((creature) => chosen.includes(creature.id)),
    sort,
  );

  const selectedKey = selected.map((creature) => creature.id).join(',');
  const items = useMemo<SizeItem[]>(() => {
    return [
      { kind: 'reference', id: 'human', label: human.label, reference: human },
      ...selected.map((creature): SizeItem => ({
        kind: 'creature',
        id: creature.id,
        label: creature.nickname ?? creature.name,
        url: assetUrl(lineupModel(creature)),
        lengthM: creature.size.lengthM,
        heightM: creature.size.heightM,
      })),
    ];
    // `selected` is rebuilt from the URL on every render; its ids and order are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKey]);

  const update = (next: { with?: string[]; sort?: LineupSort }) => {
    const nextParams = new URLSearchParams(params);
    if (next.with) nextParams.set('with', next.with.slice(0, MAX_LINEUP).join(','));
    if (next.sort) nextParams.set('sort', next.sort);
    setParams(nextParams, { replace: true });
  };

  const toggle = (id: string) =>
    update({
      with: chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id],
    });

  const description = `A size lineup, smallest to largest by ${sort}: a grown-up, then ${selected
    .map((c) => `${c.nickname ?? c.name} (${c.size.lengthM} m long)`)
    .join(', ')}.`;

  const picker = (
    <CreaturePicker
      all={creatures}
      chosen={chosen}
      filters={filters}
      onFilters={setFilters}
      onToggle={toggle}
      bounded={wide}
    />
  );

  return (
    <div className={sizeStyles.page}>
      <div className={styles.intro}>
        <h1>Size lineup</h1>
        <p>
          Line up to {MAX_LINEUP} Creatures next to a grown-up and see how big they really were.
        </p>
      </div>

      <div className={styles.layout}>
        <div className={styles.trayArea}>
          <LineupTray
            lineup={selected}
            sort={sort}
            grownUpHeightM={human.heightM}
            onRemove={(id) => update({ with: chosen.filter((other) => other !== id) })}
            onClear={() => update({ with: [] })}
            addButton={
              wide ? undefined : (
                <button
                  type="button"
                  className={styles.chip}
                  aria-haspopup="dialog"
                  onClick={() => setPickerOpen(true)}
                >
                  <Plus {...ICON} />
                  Add Creatures
                </button>
              )
            }
          >
            <QuickLineups
              all={creatures}
              chosen={chosen}
              onPreset={(ids) => update({ with: ids })}
            />
          </LineupTray>
        </div>

        {wide && (
          <section
            className={`panel ${styles.pickerPanel}`}
            aria-labelledby={pickerTitle}
            data-testid="lineup-picker"
          >
            <h2 id={pickerTitle}>Add Creatures</h2>
            {picker}
          </section>
        )}

        <div className={styles.stageArea}>
          <div className={styles.sortBar} role="group" aria-labelledby={`${pickerTitle}-sort`}>
            <span id={`${pickerTitle}-sort`} className={styles.groupLabel}>
              Smallest to biggest by
            </span>
            <div className={styles.segmented}>
              {SORTS.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  className={styles.segment}
                  aria-pressed={sort === value}
                  onClick={() => update({ sort: value })}
                >
                  <Icon {...ICON} />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {selected.length === 0 ? (
            <div className={styles.emptyStage}>
              <p>Pick at least one Creature to line them up.</p>
            </div>
          ) : (
            <SizeStage items={items} description={description} />
          )}
        </div>

        {selected.length > 0 && (
          <div className={styles.tableArea}>
            <table className={sizeStyles.table}>
              <caption className="visually-hidden">Creatures sorted by {sort}</caption>
              <thead>
                <tr>
                  <th scope="col">Creature</th>
                  <th scope="col">Length</th>
                  <th scope="col">Height</th>
                  <th scope="col">Weight</th>
                </tr>
              </thead>
              <tbody>
                {selected.map((creature) => (
                  <tr key={creature.id}>
                    <th scope="row">
                      <Link to={`/creatures/${creature.id}`}>
                        {creature.nickname ?? creature.name}
                      </Link>
                    </th>
                    <td>{creature.size.lengthM} m</td>
                    <td>{creature.size.heightM} m</td>
                    <td>{numberFormat.format(creature.size.weightKg)} kg</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {!wide && (
        <PickerDialog open={pickerOpen} count={chosen.length} onClose={() => setPickerOpen(false)}>
          {picker}
        </PickerDialog>
      )}
    </div>
  );
}
