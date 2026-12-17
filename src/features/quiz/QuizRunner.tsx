import { CircleCheck, Trophy } from 'lucide-react';
import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { assetUrl, getCreature } from '../../data';
import { cardImage } from '../../data/derived';
import type { Question, QuestionPicture } from '../../data/schema';
import { NoVoiceNote, ReadAloudButton, SpeechSpeedToggle } from '../../components/ReadAloudButton';
import { playChime, playFinished } from '../../lib/sounds';
import { useSilhouette } from '../../lib/silhouette';
import { useSavedState } from '../../lib/storage/store';
import type { Level } from '../../lib/storage/state';
import {
  atLevel,
  celebration,
  initialQuizState,
  levelSuggestion,
  quizReducer,
  spokenQuestion,
} from './engine';
import type { QuizOutcome } from './rewards';
import styles from './MiniQuizPage.module.css';

interface QuizRunnerProps {
  /** Shown above each question, for example "T. rex Mini quiz". */
  title: string;
  questions: Question[];
  /** Saved-state key for scores: `mini:<creature-id>` or `big`. */
  quizId: string;
  /** Set for a Mini quiz, so finishing it can earn the Creature's Sticker (Q8). */
  creatureId?: string;
  /** Called by "Play again"; the Big quiz uses it to draw a fresh set of questions. */
  onRestart?: () => void;
  back: ReactNode;
}

/**
 * A Creature drawing as a silhouette. Its backdrop is removed first, because a CSS filter alone
 * would turn the whole picture into a black box.
 */
function CreatureSilhouette({
  picture,
  className,
}: {
  picture: QuestionPicture;
  className?: string;
}) {
  const src = useSilhouette(picture.file);
  if (!src) {
    return (
      <span
        role="img"
        aria-label={picture.alt}
        className={[className, styles.placeholder].join(' ')}
      >
        ?
      </span>
    );
  }
  return <img src={src} alt={picture.alt} className={className} draggable={false} />;
}

function Picture({ picture, className }: { picture: QuestionPicture; className?: string }) {
  if (picture.silhouette && picture.file.startsWith('images/creatures/')) {
    return <CreatureSilhouette picture={picture} className={className} />;
  }
  return (
    <img
      src={assetUrl(picture.file)}
      alt={picture.alt}
      className={[className, picture.silhouette ? styles.silhouette : ''].join(' ')}
      draggable={false}
    />
  );
}

function Stars({ stars }: { stars: number }) {
  return (
    <p className={styles.stars} role="img" aria-label={`${stars} out of 3 stars`}>
      {[1, 2, 3].map((n) => (
        <span key={n} data-on={n <= stars} aria-hidden="true">
          ★
        </span>
      ))}
    </p>
  );
}

const LEVEL_NAME: Record<Level, string> = { easy: 'Easy', expert: 'Expert' };

/** The mascot suggests a Level change after a strong or weak run, and never switches alone (Q3). */
function LevelSuggestion({ suggest }: { suggest: Level }) {
  const updateSettings = useSavedState((state) => state.updateSettings);
  const [answer, setAnswer] = useState<'yes' | 'no' | null>(null);
  if (answer === 'no') return null;
  if (answer === 'yes') {
    return <p role="status">Done! Questions are now at {LEVEL_NAME[suggest]} Level.</p>;
  }
  const text =
    suggest === 'expert'
      ? 'You are a quiz star! Would you like to try the trickier Expert questions?'
      : 'Those were tricky! Would you like to try the Easy questions for a while?';
  return (
    <aside className={styles.mascot} aria-label="A suggestion from Dino the guide">
      <span className={styles.mascotFace} aria-hidden="true">
        🦕
      </span>
      <div>
        <p>{text}</p>
        <div className={styles.actions}>
          <button
            type="button"
            onClick={() => {
              updateSettings({ level: suggest });
              setAnswer('yes');
            }}
          >
            Yes, switch to {LEVEL_NAME[suggest]}
          </button>
          <button type="button" className="secondary" onClick={() => setAnswer('no')}>
            No thanks
          </button>
        </div>
      </div>
    </aside>
  );
}

function Rewards({ outcome }: { outcome: QuizOutcome }) {
  const items = [
    ...outcome.stickers.map((id) => {
      const creature = getCreature(id);
      const name = creature ? (creature.nickname ?? creature.name) : id;
      // The Sticker's own picture, where there is one.
      const art: ReactNode = creature ? (
        <img src={assetUrl(cardImage(creature))} alt="" className={styles.toastPicture} />
      ) : (
        '🏷️'
      );
      return { key: `sticker-${id}`, art, text: `You earned the ${name} Sticker!` };
    }),
    ...outcome.badges.map((badge) => ({
      key: `badge-${badge.id}`,
      art: badge.icon as ReactNode,
      text: `New Badge: ${badge.name}! ${badge.description}`,
    })),
    // Reaching a new Rank is the biggest news, so it comes last and stands out (R2).
    ...(outcome.rankUp
      ? [
          {
            key: `rank-${outcome.rankUp.id}`,
            art: outcome.rankUp.icon as ReactNode,
            text: `Hooray! You are now a ${outcome.rankUp.name}!`,
            rank: true,
          },
        ]
      : []),
  ];
  if (items.length === 0) return null;
  return (
    <ul className={styles.rewards} role="status" aria-label="New rewards">
      {items.map((item) => (
        <li
          key={item.key}
          className={'rank' in item ? `${styles.toast} ${styles.rankUp}` : styles.toast}
        >
          <span className={styles.toastArt} aria-hidden="true">
            {item.art}
          </span>
          <span className={styles.toastText}>{item.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** Runs a list of questions with gentle feedback, then scores and rewards (PRD §8.5). */
export function QuizRunner({
  title,
  questions,
  quizId,
  creatureId,
  onRestart,
  back,
}: QuizRunnerProps) {
  const level = useSavedState((state) => state.settings.level);
  const adaptive = useSavedState((state) => state.settings.adaptive);
  const recordQuiz = useSavedState((state) => state.recordQuiz);
  const [state, dispatch] = useReducer(quizReducer, initialQuizState);
  const [outcome, setOutcome] = useState<QuizOutcome | null>(null);
  /** The Level the run was played at, so a suggestion does not change under the child. */
  const [playedAt, setPlayedAt] = useState<Level>(level);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const total = questions.length;

  useEffect(() => {
    // A soft chime for a right answer. A wrong answer makes no sound at all (Q4, A3).
    if (state.feedback === 'correct') playChime('correct');
    if (state.feedback !== 'none') feedbackRef.current?.focus();
  }, [state.feedback]);

  useEffect(() => {
    headingRef.current?.focus();
  }, [state.finished, state.index]);

  const next = () => {
    if (state.index + 1 >= total) {
      // The last question: save the score and award Stickers and Badges once (Q7, Q8).
      const result = recordQuiz({ quizId, score: state.score, total, creatureId });
      setOutcome(result);
      // A sparkle for a new Sticker, Badge or Rank, otherwise the finishing tune (A3).
      playFinished(result);
    }
    dispatch({ type: 'next', total });
  };

  if (state.finished) {
    const message = celebration(state.score, total);
    const suggest = levelSuggestion(playedAt, state.score, total, adaptive);
    const bestLine = outcome?.beatBest
      ? 'New personal best! You beat your old score.'
      : outcome?.previousBest
        ? `Your best is ${outcome.best.score} out of ${outcome.best.total}.`
        : '';
    return (
      <section className={styles.celebrate} aria-labelledby="quiz-done">
        <p className={styles.confetti} aria-hidden="true">
          <span>🎉</span>
          <span>🦖</span>
          <span>⭐</span>
          <span>🦴</span>
          <span>🎉</span>
        </p>
        <h1 id="quiz-done" ref={headingRef} tabIndex={-1}>
          You got {state.score} out of {total} right!
        </h1>
        {outcome && <Stars stars={outcome.stars} />}
        <p className={styles.message}>{message}</p>
        {bestLine && (
          <p className={outcome?.beatBest ? styles.newBest : styles.best}>
            {outcome?.beatBest && (
              <Trophy aria-hidden="true" focusable="false" size={24} strokeWidth={2.25} />
            )}
            {bestLine}
          </p>
        )}
        <ReadAloudButton
          text={`You got ${state.score} out of ${total} right! ${outcome ? `${outcome.stars} stars. ` : ''}${message} ${bestLine}`}
        />
        {outcome && <Rewards outcome={outcome} />}
        {suggest && <LevelSuggestion suggest={suggest} />}
        <div className={styles.actions}>
          <button
            type="button"
            onClick={() => {
              setOutcome(null);
              setPlayedAt(level);
              dispatch({ type: 'restart' });
              onRestart?.();
            }}
          >
            Play again
          </button>
          {back}
        </div>
      </section>
    );
  }

  const question = atLevel(questions[state.index]!, level);
  const done = state.feedback === 'correct' || state.feedback === 'revealed';
  const spoken = spokenQuestion(question);

  return (
    <section className={styles.quiz} aria-labelledby="quiz-question">
      <p className={styles.progress}>
        {title} · Question {state.index + 1} of {total}
      </p>
      <div className={styles.questionRow}>
        <h1 id="quiz-question" ref={headingRef} tabIndex={-1} className={styles.question}>
          {question.text}
        </h1>
        <ReadAloudButton compact text={spoken} ariaLabel="Read the question aloud" />
      </div>
      {question.picture && (
        <figure className={styles.prompt}>
          <Picture picture={question.picture} />
        </figure>
      )}
      <SpeechSpeedToggle />
      <NoVoiceNote />

      <ul
        className={question.optionPictures ? styles.pictureOptions : styles.options}
        aria-label="Answers"
      >
        {question.options.map((option, index) => {
          const tried = state.wrong.includes(option);
          const isAnswer = option === question.answer;
          const status = done && isAnswer ? 'answer' : tried ? 'tried' : 'open';
          const picture = question.optionPictures?.[index];
          return (
            <li key={option} className={styles.optionRow}>
              <button
                type="button"
                className={styles.option}
                data-status={status}
                disabled={tried || (done && !isAnswer)}
                aria-disabled={done ? true : undefined}
                onClick={() => {
                  if (!done) dispatch({ type: 'answer', option, question });
                }}
              >
                {picture && <Picture picture={picture} className={styles.optionPicture} />}
                <span className={styles.optionLabel}>
                  {done && isAnswer && (
                    <CircleCheck
                      aria-hidden="true"
                      focusable="false"
                      size={24}
                      strokeWidth={2.25}
                      className={styles.tick}
                    />
                  )}
                  {option}
                </span>
              </button>
              <ReadAloudButton
                compact
                text={picture ? `${option}. ${picture.alt}` : option}
                ariaLabel={`Read aloud: ${option}`}
              />
            </li>
          );
        })}
      </ul>

      <div
        ref={feedbackRef}
        tabIndex={-1}
        className={styles.feedback}
        aria-live="polite"
        data-feedback={state.feedback}
      >
        {state.feedback === 'correct' && (
          <p className={styles.right}>
            <CircleCheck aria-hidden="true" focusable="false" size={24} strokeWidth={2.25} />
            Yes! Well done!
          </p>
        )}
        {state.feedback === 'try-again' && (
          <>
            <div className={styles.feedbackText}>
              <p>Not quite, have another go.</p>
              <p>
                <strong>Hint:</strong> {question.hint}
              </p>
            </div>
            <ReadAloudButton
              compact
              text={`Not quite, have another go. Hint: ${question.hint}`}
              ariaLabel="Read the hint aloud"
            />
          </>
        )}
        {state.feedback === 'revealed' && (
          <>
            <div className={styles.feedbackText}>
              <p>
                Good try! The answer is <strong>{question.answer}</strong>. Now you know!
              </p>
            </div>
            <ReadAloudButton
              compact
              text={`Good try! The answer is ${question.answer}. Now you know!`}
              ariaLabel="Read the answer aloud"
            />
          </>
        )}
      </div>

      {done && (
        <button type="button" onClick={next}>
          {state.index + 1 < total ? 'Next question' : 'See how I did'}
        </button>
      )}
    </section>
  );
}
