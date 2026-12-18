import { RouterProvider, createBrowserRouter } from 'react-router';
import { redirectLegacyHash } from './legacy-hash';
import { routes } from './routes';

// Old `#/…` links (bookmarks, AR QR codes) still work: swap them for their path first (ADR 0009).
redirectLegacyHash();

// Real paths, so every page has its own address and prerendered HTML for search engines (ADR 0009).
const router = createBrowserRouter(routes, { basename: import.meta.env.BASE_URL });

export function App() {
  return <RouterProvider router={router} />;
}
