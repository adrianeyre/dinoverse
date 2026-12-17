import type { Creature } from '../data/schema';
import { CreatureCard } from './CreatureCard';
import styles from './CreatureGrid.module.css';

export function CreatureGrid({
  creatures,
  compact = false,
  label,
}: {
  creatures: Creature[];
  compact?: boolean;
  label?: string;
}) {
  return (
    <ul className={`${styles.grid} ${compact ? styles.small : ''}`} aria-label={label}>
      {creatures.map((creature) => (
        <li key={creature.id}>
          <CreatureCard creature={creature} compact={compact} />
        </li>
      ))}
    </ul>
  );
}
