import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { creatures } from '../data';
import { absoluteUrl, SITE } from '../site';
import { canonicalPath, findSeoPage, seoPages, type SeoPage } from './seo-pages';

let pages: SeoPage[] | undefined;

/** The description and canonical address for a path, as the build wrote them (ADR 0009). */
export function headFor(pathname: string): { description: string; canonical: string | null } {
  pages ??= seoPages(creatures);
  const page = findSeoPage(pages, pathname);
  return {
    description: page?.description ?? SITE.description,
    canonical: page?.index ? absoluteUrl(page.path) : null,
  };
}

function setMeta(selector: string, content: string) {
  document.head.querySelector(selector)?.setAttribute('content', content);
}

/**
 * Keeps the head in step after moving between pages without a reload: the meta description,
 * canonical link and og:url match the HTML the build wrote for the page on screen.
 */
export function useHeadTags() {
  const { pathname } = useLocation();
  useEffect(() => {
    const { description, canonical } = headFor(pathname);
    setMeta('meta[name="description"]', description);
    setMeta('meta[property="og:description"]', description);
    setMeta('meta[property="og:url"]', canonical ?? absoluteUrl(canonicalPath(pathname)));
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) return link?.remove();
    if (!link) {
      link = document.createElement('link');
      link.rel = 'canonical';
      document.head.append(link);
    }
    link.href = canonical;
  }, [pathname]);
}

/** Mounts useHeadTags inside the router. */
export function HeadTags() {
  useHeadTags();
  return null;
}
