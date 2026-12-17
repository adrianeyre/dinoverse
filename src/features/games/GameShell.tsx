import { Suspense, useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Pause, Play, Timer } from 'lucide-react';
import { Link } from 'react-router';
import { ReadAloudButton, NoVoiceNote } from '../../components/ReadAloudButton';
import { playFinished } from '../../lib/sounds';
import { useSavedState } from '../../lib/storage/store';
import type { Level } from '../../lib/storage/state';
import type { GameOutcome } from './rewards';
import { formatTime } from './time';
import type { GameInfo } from './types';
import styles from './GameShell.module.css';

type Phase = 'intro' | 'playing' | 'done';

/**
 * A gentle, count-up timer for Expert Level (§8.6). It only shows how long the game has taken:
 * it never runs out and never ends a game.
 */
function GentleTimer({ running, onTick }: { running: boolean; onTick: (seconds: number) => void }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setSeconds((n) => n + 1), 1000);
    return () => window.clearInterval(timer);
  }, [running]);
  useEffect(() => onTick(seconds), [seconds, onTick]);
  return (
    <p className={styles.timer} aria-label={`Time so far: ${formatTime(seconds)}`}>
      <Timer aria-hidden="true" focusable="false" strokeWidth={2.25} size={20} />
      <span aria-hidden="true">{formatTime(seconds)}</span>
    </p>
  );
}

function PauseDialog({
  onResume,
  onRestart,
  gameName,
}: {
  onResume: () => void;
  onRestart: () => void;
  gameName: string;
}) {
  const id = useId();
  const resumeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => resumeRef.current?.focus(), []);
  return (
    <div className={styles.backdrop}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        className={styles.dialog}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onResume();
        }}
      >
        <h2 id={`${id}-title`} className={styles.dialogTitle}>
          <Pause aria-hidden="true" focusable="false" strokeWidth={2.25} size={24} />
          Paused
        </h2>
        <p>Take a break! {gameName} will wait for you.</p>
        <div className={styles.actions}>
          <button type="button" ref={resumeRef} onClick={onResume}>
            Keep playing
          </button>
          <button type="button" className="secondary" onClick={onRestart}>
            Start again
          </button>
          <Link to="/games" className="button secondary">
            Quit to Games
          </Link>
        </div>
      </div>
    </div>
  );
}

function Celebration({
  game,
  summary,
  extra,
  outcome,
  time,
  onPlayAgain,
}: {
  game: GameInfo;
  summary?: string;
  extra?: ReactNode;
  outcome: GameOutcome | null;
  time: number | null;
  onPlayAgain: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  const timeLine = time !== null ? `Your time was ${formatTime(time)}.` : '';
  const message = `You finished ${game.name}! ${summary ?? ''} ${timeLine}`.trim();
  return (
    <section className={styles.celebrate} aria-labelledby="game-done">
      <p className={styles.art} aria-hidden="true">
        <span className={styles.confetti}>🎉 🦖 🎉</span>
      </p>
      <h1 id="game-done" ref={headingRef} tabIndex={-1}>
        Hooray, you did it!
      </h1>
      <p className={styles.message}>{message}</p>
      <ReadAloudButton text={`Hooray, you did it! ${message}`} />
      {outcome && outcome.badges.length > 0 && (
        <ul className={styles.rewards} role="status" aria-label="New rewards">
          {outcome.badges.map((badge) => (
            <li key={badge.id} className={styles.toast}>
              <span aria-hidden="true" className={styles.toastArt}>
                {badge.icon}
              </span>
              <span>
                New Badge: {badge.name}! {badge.description}
              </span>
            </li>
          ))}
          {outcome.rankUp && (
            <li className={`${styles.toast} ${styles.rankUp}`}>
              <span aria-hidden="true" className={styles.toastArt}>
                {outcome.rankUp.icon}
              </span>
              <span>Hooray! You are now a {outcome.rankUp.name}!</span>
            </li>
          )}
        </ul>
      )}
      {extra && <div className={styles.extra}>{extra}</div>}
      <div className={styles.actions}>
        <button type="button" onClick={onPlayAgain}>
          Play again
        </button>
        <Link to="/games" className="button secondary">
          Back to Games
        </Link>
      </div>
    </section>
  );
}

/**
 * The shared game shell (PRD §8.6 "All games", §11.1): a read-aloud intro, a pause/quit
 * button, an optional gentle timer at Expert Level, and a celebration that records the win and
 * awards any Badge. The game itself is lazy-loaded so the hub stays light.
 */
export function GameShell({ game }: { game: GameInfo }) {
  const level = useSavedState((state) => state.settings.level);
  const recordGame = useSavedState((state) => state.recordGame);
  const Game = game.Component;

  const [phase, setPhase] = useState<Phase>('intro');
  const [paused, setPaused] = useState(false);
  const [round, setRound] = useState(0);
  const [timerOn, setTimerOn] = useState(false);
  /** The Level the round is played at, so changing it mid-game cannot reshuffle the board. */
  const [playedAt, setPlayedAt] = useState<Level>(level);
  const [result, setResult] = useState<{
    summary?: string;
    extra?: ReactNode;
    outcome: GameOutcome | null;
    time: number | null;
  } | null>(null);
  const elapsed = useRef(0);
  const finished = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const pauseRef = useRef<HTMLButtonElement>(null);
  const timerId = useId();
  const showTimer = timerOn && playedAt === 'expert';

  const start = () => {
    finished.current = false;
    elapsed.current = 0;
    setPlayedAt(level);
    setResult(null);
    setPaused(false);
    setRound((n) => n + 1);
    setPhase('playing');
  };

  const complete = useCallback(
    (details?: { summary?: string; extra?: ReactNode }) => {
      if (finished.current) return;
      finished.current = true;
      const outcome = recordGame({ gameId: game.id });
      // A sparkle for a new Badge or Rank, otherwise the finishing tune (A3).
      playFinished(outcome);
      setResult({ ...details, outcome, time: showTimer ? elapsed.current : null });
      setPhase('done');
    },
    [game.id, recordGame, showTimer],
  );

  const onTick = useCallback((seconds: number) => {
    elapsed.current = seconds;
  }, []);

  useEffect(() => {
    if (phase === 'playing' && !paused) headingRef.current?.focus();
    // Focus the heading only when a round starts, not after every pause.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, round]);

  if (phase === 'intro') {
    return (
      <section className={styles.intro} aria-labelledby="game-intro">
        <p className={styles.art} aria-hidden="true">
          <span className={styles.bigPicture}>{game.picture}</span>
        </p>
        <h1 id="game-intro">{game.name}</h1>
        <p className={styles.introText}>{game.intro}</p>
        <ReadAloudButton text={`${game.name}. ${game.intro}`} label="Read how to play" />
        <NoVoiceNote />
        {level === 'expert' && (
          <div className={styles.option}>
            <input
              id={timerId}
              type="checkbox"
              checked={timerOn}
              onChange={(event) => setTimerOn(event.target.checked)}
            />
            <label htmlFor={timerId}>
              Show a timer <span className={styles.hint}>(it never runs out)</span>
            </label>
          </div>
        )}
        <div className={styles.actions}>
          <button type="button" onClick={start}>
            <Play aria-hidden="true" focusable="false" strokeWidth={2.25} size={20} />
            Start
          </button>
          <Link to="/games" className="button secondary">
            Back to Games
          </Link>
        </div>
      </section>
    );
  }

  if (phase === 'done' && result) {
    return (
      <Celebration
        game={game}
        summary={result.summary}
        extra={result.extra}
        outcome={result.outcome}
        time={result.time}
        onPlayAgain={start}
      />
    );
  }

  return (
    <section className={styles.playing} aria-labelledby="game-title" data-game={game.id}>
      <div className={styles.bar}>
        <h1 id="game-title" ref={headingRef} tabIndex={-1} className={styles.title}>
          {game.name}
        </h1>
        {showTimer && <GentleTimer running={!paused} onTick={onTick} />}
        <button
          type="button"
          ref={pauseRef}
          className="secondary"
          onClick={() => setPaused(true)}
          aria-haspopup="dialog"
        >
          <Pause aria-hidden="true" focusable="false" strokeWidth={2.25} size={20} />
          Pause
        </button>
      </div>
      <div className={styles.board} hidden={paused} inert={paused}>
        <Suspense fallback={<p role="status">Getting the game ready…</p>}>
          <Game key={round} level={playedAt} complete={complete} />
        </Suspense>
      </div>
      {paused && (
        <PauseDialog
          gameName={game.name}
          onResume={() => {
            setPaused(false);
            requestAnimationFrame(() => pauseRef.current?.focus());
          }}
          onRestart={start}
        />
      )}
    </section>
  );
}
