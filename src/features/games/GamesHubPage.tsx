import { Palette, Star, Trees, Volcano } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { useSavedState } from '../../lib/storage/store';
import { GameShell } from './GameShell';
import { GAMES, getGame } from './registry';
import styles from './GamesHub.module.css';

/** The Games hub (PRD §11.1): every game as a big picture card. */
export function GamesHubPage() {
  const gameWins = useSavedState((state) => state.progress.gameWins);
  return (
    <>
      <h1>Games</h1>
      <p>Pick a game to play. There is no rush: take as long as you like.</p>
      <ul className={`actions ${styles.create}`} aria-label="Make and visit">
        <li>
          <Link to="/create" className="button secondary">
            <Palette aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
            Design your own dinosaur
          </Link>
        </li>
        <li>
          <Link to="/volcano" className="button secondary">
            <Volcano aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
            Volcano Maker
          </Link>
        </li>
        <li>
          <Link to="/park" className="button secondary">
            <Trees aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
            Visit My Dino Park
          </Link>
        </li>
      </ul>
      <ul className={styles.grid} aria-label="Games">
        {GAMES.map((game) => {
          const wins = gameWins[game.id] ?? 0;
          return (
            <li key={game.id}>
              <Link to={`/games/${game.id}`} className={styles.card}>
                <span className={styles.picture} aria-hidden="true">
                  {game.picture}
                </span>
                <span className={styles.text}>
                  <span className={styles.name}>{game.name}</span>
                  <span className={styles.tagline}>{game.tagline}</span>
                  {wins > 0 && (
                    <span className={styles.wins}>
                      <Star aria-hidden="true" focusable="false" size={18} strokeWidth={2.25} />
                      Finished {wins} {wins === 1 ? 'time' : 'times'}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** One game, inside the shared shell. */
export function GamePage() {
  const { gameId } = useParams();
  const game = getGame(gameId);
  if (!game) {
    return (
      <>
        <h1>We can't find that game</h1>
        <p>It may have wandered off. Pick another one from the Games hub.</p>
        <Link to="/games" className="button">
          Go to Games
        </Link>
      </>
    );
  }
  return <GameShell key={game.id} game={game} />;
}
