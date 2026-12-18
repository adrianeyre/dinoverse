/**
 * Design a Dinosaur (C1, C3): mix a head, body, tail, colours and a pattern, name it and save it
 * to the Journal. `/create` starts a new creation; `/create/:id` reopens a saved one to edit or
 * delete.
 */
import { BookOpen, Lightbulb, Save, Trash2 } from 'lucide-react';
import { useId, useState, type CSSProperties } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { ReadAloudButton } from '../../components/ReadAloudButton';
import { SAVED_STATE_LIMITS, type Creation } from '../../lib/storage/state';
import { useSavedState } from '../../lib/storage/store';
import { today } from '../quiz/rewards';
import { CreationArt } from './CreationArt';
import { ColourChoices } from './ColourChoices';
import { newId } from './palette';
import {
  PARTS,
  PATTERNS,
  describeCreation,
  nameIdea,
  newCreation,
  patternStyle,
  suggestName,
  type PartKind,
} from './parts';
import choices from './Choices.module.css';
import styles from './CreatePage.module.css';

const ICON = { 'aria-hidden': true, focusable: false, size: 20, strokeWidth: 2.25 } as const;

const PART_LEGENDS: Record<PartKind, string> = { head: 'Head', body: 'Body', tail: 'Tail' };

export function CreatePage() {
  const { id } = useParams();
  // A new key per creation, so moving from /create to /create/:id starts afresh.
  return <CreationEditor key={id ?? 'new'} id={id} />;
}

function CreationEditor({ id }: { id: string | undefined }) {
  const saved = useSavedState((state) =>
    id ? state.progress.creations.find((creation) => creation.id === id) : undefined,
  );
  const count = useSavedState((state) => state.progress.creations.length);
  const level = useSavedState((state) => state.settings.level);
  const saveCreation = useSavedState((state) => state.saveCreation);
  const deleteCreation = useSavedState((state) => state.deleteCreation);
  const navigate = useNavigate();
  const location = useLocation();
  const nameId = useId();

  const [draft, setDraft] = useState<Creation>(
    () => saved ?? newCreation(newId('creation'), today()),
  );
  // The name follows the parts until the child types their own.
  const [nameChosen, setNameChosen] = useState(Boolean(saved));
  const [ideas, setIdeas] = useState(0);
  const [status, setStatus] = useState(
    (location.state as { saved?: boolean } | null)?.saved ? 'Saved to your Journal!' : '',
  );
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  if (id && !saved) {
    return (
      <>
        <h1>We can't find that dinosaur</h1>
        <p>It may have been deleted. You can design a new one instead.</p>
        <Link to="/create" className="button">
          Design a dinosaur
        </Link>
      </>
    );
  }

  const update = (patch: Partial<Creation>) => {
    setStatus('');
    setDraft((current) => {
      const next = { ...current, ...patch };
      return nameChosen ? next : { ...next, name: suggestName(next) };
    });
  };

  const full = !saved && count >= SAVED_STATE_LIMITS.creations;

  const save = () => {
    if (full) return;
    const name = draft.name.trim().slice(0, SAVED_STATE_LIMITS.nameLength) || suggestName(draft);
    const creation: Creation = { ...draft, name, updated: today() };
    saveCreation(creation);
    if (!id) {
      navigate(`/create/${creation.id}`, { replace: true, state: { saved: true } });
    } else {
      setDraft(creation);
      setStatus('Saved to your Journal!');
    }
  };

  const remove = () => {
    deleteCreation(draft.id);
    navigate('/journal');
  };

  const title = saved ? `Change ${saved.name}` : 'Design a dinosaur';

  return (
    <>
      <h1>{title}</h1>
      <p className={styles.lead}>
        Pick a head, a body and a tail. Then choose colours and a pattern, and give your dinosaur a
        name.
      </p>

      <div className={styles.layout}>
        <div className={styles.stage}>
          <div className={styles.picture}>
            <CreationArt creation={draft} />
          </div>
          <p className={styles.name} aria-hidden="true">
            {draft.name || suggestName(draft)}
          </p>
          <ReadAloudButton text={describeCreation(draft)} label="Read it out" />
        </div>

        <div className={styles.controls}>
          {(Object.keys(PARTS) as PartKind[]).map((kind) => (
            <fieldset key={kind} className={choices.group}>
              <legend>{PART_LEGENDS[kind]}</legend>
              <div
                className={`${choices.options} ${choices.tiles}`}
                style={{ '--count': PARTS[kind].length } as CSSProperties}
                data-count={PARTS[kind].length}
              >
                {PARTS[kind].map((part) => (
                  <button
                    key={part.id}
                    type="button"
                    className={`secondary ${choices.choice}`}
                    aria-pressed={draft[kind] === part.id}
                    onClick={() => update({ [kind]: part.id })}
                  >
                    <span className={choices.art}>
                      <CreationArt creation={{ ...draft, [kind]: part.id }} only={kind} label="" />
                    </span>
                    <span className={choices.text}>
                      <span className={choices.name}>{part.name}</span>
                      {level === 'expert' && <small>Like {part.like}</small>}
                    </span>
                  </button>
                ))}
              </div>
            </fieldset>
          ))}

          <ColourChoices
            legend="Colour"
            value={draft.colour}
            onChange={(colour) => update({ colour })}
          />

          <fieldset className={choices.group}>
            <legend>Pattern</legend>
            <div
              className={`${choices.options} ${choices.tiles}`}
              style={{ '--count': PATTERNS.length } as CSSProperties}
              data-count={PATTERNS.length}
            >
              {PATTERNS.map((pattern) => (
                <button
                  key={pattern.id}
                  type="button"
                  className={`secondary ${choices.choice}`}
                  aria-pressed={draft.pattern === pattern.id}
                  onClick={() => update({ pattern: pattern.id })}
                >
                  <span
                    className={styles.patternSample}
                    style={{
                      backgroundColor: draft.colour,
                      ...patternStyle(pattern.id, draft.patternColour),
                    }}
                    aria-hidden="true"
                  />
                  <span className={choices.text}>
                    <span className={choices.name}>{pattern.name}</span>
                  </span>
                </button>
              ))}
            </div>
          </fieldset>

          {draft.pattern !== 'plain' && (
            <ColourChoices
              legend="Pattern colour"
              value={draft.patternColour}
              onChange={(patternColour) => update({ patternColour })}
            />
          )}

          <div className={styles.nameField}>
            <label htmlFor={nameId}>Name</label>
            <div className={styles.nameRow}>
              <input
                id={nameId}
                type="text"
                value={draft.name}
                maxLength={SAVED_STATE_LIMITS.nameLength}
                placeholder={suggestName(draft)}
                autoComplete="off"
                onChange={(event) => {
                  setNameChosen(true);
                  setStatus('');
                  setDraft({ ...draft, name: event.target.value });
                }}
              />
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setNameChosen(true);
                  setStatus('');
                  setDraft({ ...draft, name: nameIdea(ideas) });
                  setIdeas(ideas + 1);
                }}
              >
                <Lightbulb {...ICON} /> New name idea
              </button>
            </div>
          </div>

          <div className={styles.actions}>
            <button type="button" onClick={save} disabled={full}>
              <Save {...ICON} /> Save to my Journal
            </button>
            <Link to="/journal" className="button secondary">
              <BookOpen {...ICON} /> My Journal
            </Link>
            {saved && !confirmingDelete && (
              <button
                type="button"
                className={`secondary ${styles.danger}`}
                onClick={() => setConfirmingDelete(true)}
              >
                <Trash2 {...ICON} /> Delete
              </button>
            )}
          </div>
          {full && (
            <p className={styles.note} role="note">
              Your Journal is full of dinosaurs ({SAVED_STATE_LIMITS.creations})! Delete one before
              you save a new one.
            </p>
          )}
          <p role="status" className={styles.status}>
            {status}
          </p>

          {saved && confirmingDelete && (
            <div className={styles.confirm} role="alertdialog" aria-labelledby={`${nameId}-del`}>
              <p id={`${nameId}-del`}>Delete {saved.name}? You can't get it back afterwards.</p>
              <div className={styles.actions}>
                <button type="button" className={`secondary ${styles.danger}`} onClick={remove}>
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
  );
}
