import { House } from 'lucide-react';
import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <>
      <h1>Oops, this trail goes nowhere</h1>
      <p>We could not find that page. Let's head back to camp.</p>
      <div className="actions">
        <Link to="/" className="button">
          <House size={20} strokeWidth={2.25} aria-hidden="true" focusable="false" />
          Back to the home page
        </Link>
      </div>
    </>
  );
}
