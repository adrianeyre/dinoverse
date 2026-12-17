import { House, LayoutGrid } from 'lucide-react';
import { Link } from 'react-router';

export function CreatureNotFound() {
  return (
    <>
      <h1>We can't find that Creature</h1>
      <p>It might still be hiding in the rocks.</p>
      <div className="actions">
        <Link to="/" className="button">
          <House size={20} strokeWidth={2.25} aria-hidden="true" focusable="false" />
          Back to the home page
        </Link>
        <Link to="/browse" className="button secondary">
          <LayoutGrid size={20} strokeWidth={2.25} aria-hidden="true" focusable="false" />
          Browse Creatures
        </Link>
      </div>
    </>
  );
}
