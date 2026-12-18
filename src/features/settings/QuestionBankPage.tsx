import { useId, useState } from 'react';
import { Link } from 'react-router';
import { Check } from 'lucide-react';
import { getCreature, questions } from '../../data';
import type { Question } from '../../data/schema';
import { ParentGate } from './ParentGate';
import styles from './QuestionBankPage.module.css';

/** Where the question bank lives in the repository. */
export const QUESTIONS_FILE = 'src/data/questions.json';
export const QUESTIONS_FILE_URL = `https://github.com/adrianeyre/dinoverse/blob/main/${QUESTIONS_FILE}`;

const creatureName = (id: string) => {
  const creature = getCreature(id);
  return creature ? (creature.nickname ?? creature.name) : id;
};

function Variant({ label, variant }: { label: string; variant: Question['easy'] }) {
  return (
    <div className={styles.variant}>
      <h4>{label}</h4>
      <p className={styles.text}>{variant.text}</p>
      <ul className={styles.options} aria-label={`${label} answers`}>
        {variant.options.map((option) => (
          <li key={option} data-answer={option === variant.answer}>
            {option === variant.answer ? (
              <>
                <Check
                  className={styles.tick}
                  aria-hidden="true"
                  focusable="false"
                  size={18}
                  strokeWidth={2.25}
                />
                <strong>{option}</strong>
                <span className="visually-hidden"> (the answer)</span>
              </>
            ) : (
              option
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function QuestionCard({ question }: { question: Question }) {
  return (
    <li className={styles.card}>
      <h3 className={styles.heading}>
        {question.creatures.map(creatureName).join(', ')}
        <code className={styles.id}>{question.id}</code>
      </h3>
      <div className={styles.variants}>
        <Variant label="Easy" variant={question.easy} />
        <Variant label="Expert" variant={question.expert} />
      </div>
      <p className={styles.hint}>
        <strong>Hint:</strong> {question.hint}
      </p>
      {(question.picture || question.optionPictures) && (
        <p className={styles.picture}>
          <strong>Picture:</strong>{' '}
          {question.picture
            ? question.picture.alt
            : `one picture per answer (${question.optionPictures!.length})`}
        </p>
      )}
    </li>
  );
}

function QuestionBank() {
  const id = useId();
  const [creature, setCreature] = useState('');
  const creatureIds = [...new Set(questions.flatMap((question) => question.creatures))].sort(
    (a, b) => creatureName(a).localeCompare(creatureName(b)),
  );
  const shown = creature
    ? questions.filter((question) => question.creatures.includes(creature))
    : questions;

  return (
    <>
      <section className={styles.howTo} aria-labelledby={`${id}-edit`}>
        <h2 id={`${id}-edit`}>How to change the questions</h2>
        <p>
          Dinoverse has no server, so questions can’t be edited here. They live in one file in the
          project’s code, <code>{QUESTIONS_FILE}</code>:
        </p>
        <ol>
          <li>
            Open{' '}
            <a
              href={QUESTIONS_FILE_URL}
              target="_blank"
              rel="noreferrer noopener"
              className="inline"
            >
              questions.json on GitHub
            </a>{' '}
            and choose the pencil (edit) button, or edit the file in a copy of the project.
          </li>
          <li>
            Each question needs an <code>id</code>, the <code>creatures</code> it is about,{' '}
            <code>easy</code> and <code>expert</code> wording (each with <code>text</code>,{' '}
            <code>options</code> and the <code>answer</code>, which must be one of the options) and
            a <code>hint</code>.
          </li>
          <li>
            Save the change as a pull request. The checks run <code>npm run validate:content</code>,
            which explains any mistake, and the site updates once the change is merged.
          </li>
        </ol>
        <p className={styles.note}>
          The Big quiz also makes some questions from each Creature’s facts (such as its size or
          diet). Those are not in the file, so they are not listed here.
        </p>
      </section>

      <section aria-labelledby={`${id}-list`}>
        <h2 id={`${id}-list`}>All {questions.length} questions</h2>
        <div className={styles.filter}>
          <label htmlFor={`${id}-creature`}>Show questions about</label>
          <select
            id={`${id}-creature`}
            value={creature}
            onChange={(event) => setCreature(event.target.value)}
          >
            <option value="">Every Creature</option>
            {creatureIds.map((creatureId) => (
              <option key={creatureId} value={creatureId}>
                {creatureName(creatureId)}
              </option>
            ))}
          </select>
        </div>
        <p role="status" className={styles.count}>
          Showing {shown.length} of {questions.length} questions.
        </p>
        <ul className={styles.list}>
          {shown.map((question) => (
            <QuestionCard key={question.id} question={question} />
          ))}
        </ul>
      </section>
    </>
  );
}

/** Parent view of the question bank (PRD Q9), behind the Parent gate. Read-only. */
export function QuestionBankPage() {
  return (
    <>
      <h1>Question bank</h1>
      <ParentGate reason="The question bank shows every answer, so it is for grown-ups. Please answer this question to open it.">
        <QuestionBank />
      </ParentGate>
      <p>
        <Link to="/settings" className="button secondary">
          Back to Settings
        </Link>
      </p>
    </>
  );
}
