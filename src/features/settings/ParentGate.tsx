import { useId, useState, type ReactNode } from 'react';
import { Lock } from 'lucide-react';
import { nextChallenge, useParentGate, type Challenge } from './parent-gate';
import styles from './ParentGate.module.css';

/**
 * Shows its children only after a grown-up answers a multiplication question (PRD P3).
 * Each attempt gets a new question. Passing unlocks every gated area until the page reloads.
 */
export function ParentGate({
  children,
  title = 'Grown-ups only',
  reason,
  headingLevel = 2,
}: {
  children: ReactNode;
  title?: string;
  reason: string;
  /** 3 inside a dialog or section that already has an h2, so headings never skip a level. */
  headingLevel?: 2 | 3;
}) {
  const unlocked = useParentGate((state) => state.unlocked);
  if (unlocked) return <>{children}</>;
  return <ParentGateForm title={title} reason={reason} headingLevel={headingLevel} />;
}

function ParentGateForm({
  title,
  reason,
  headingLevel,
}: {
  title: string;
  reason: string;
  headingLevel: 2 | 3;
}) {
  const Heading = headingLevel === 3 ? 'h3' : 'h2';
  const unlock = useParentGate((state) => state.unlock);
  const [challenge, setChallenge] = useState<Challenge>(() => nextChallenge(null));
  const [value, setValue] = useState('');
  const [tries, setTries] = useState(0);
  const id = useId();

  return (
    <section className={styles.gate} aria-labelledby={`${id}-title`}>
      <Heading id={`${id}-title`} className={styles.title}>
        <span className={styles.badge}>
          <Lock aria-hidden="true" focusable="false" size={24} strokeWidth={2.25} />
        </span>
        {title}
      </Heading>
      <p className={styles.reason}>{reason}</p>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (Number(value.trim()) === challenge.answer && value.trim() !== '') {
            unlock();
            return;
          }
          setTries((n) => n + 1);
          setValue('');
          setChallenge((previous) => nextChallenge(previous));
        }}
      >
        <label htmlFor={`${id}-answer`} className={styles.label}>
          What is {challenge.a} × {challenge.b}?
        </label>
        <div className={styles.row}>
          <input
            id={`${id}-answer`}
            className={styles.input}
            inputMode="numeric"
            autoComplete="off"
            value={value}
            onChange={(event) => setValue(event.target.value.replace(/[^0-9]/g, ''))}
          />
          <button type="submit">Unlock</button>
        </div>
        {tries > 0 && (
          <p role="status" className={styles.status}>
            That wasn’t right, so here is a new question.
          </p>
        )}
      </form>
    </section>
  );
}
