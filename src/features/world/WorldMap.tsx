import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { regions } from '../../data';
import { REGION_ART, WORLD_VIEWBOX } from './world-art';
import { COUNTRIES } from './world-shapes';
import styles from './WorldMap.module.css';

interface Props {
  /** Regions to draw brighter, for example those with Creatures. Others are drawn faded. */
  active?: string[];
  /** The region being looked at, drawn with a thick outline. */
  selected?: string | null;
  /**
   * Pointer shortcut: tapping a continent shape. The shapes are hidden from assistive tech, so
   * always pair this with real buttons in `legend` for keyboard and screen-reader users.
   */
  onShapeClick?: (regionId: string) => void;
  /**
   * The list of continents beside the map (RegionList). Nothing is drawn over the map, so every
   * country stays in view. It is given the highlighted continent: the one under the pointer on
   * the map, or the one whose button (marked `data-region`) is hovered or focused in the list.
   */
  legend?: (highlighted: string | null) => ReactNode;
}

/** Each continent's countries, with their index in COUNTRIES (the hover target's id). */
const COUNTRIES_BY_REGION = new Map(
  regions.map((region) => [
    region.id,
    COUNTRIES.flatMap((country, index) =>
      country.continent === region.id ? [{ ...country, index }] : [],
    ),
  ]),
);

const regionName = (id: string) => regions.find((region) => region.id === id)?.name ?? '';

/** How far the tooltip sits from the pointer, clear of the cursor's arrow (--space-4, --space-5). */
const OFFSET_X = 16;
const OFFSET_Y = 24;

interface Hover {
  /** The country under the pointer, as an index into COUNTRIES. */
  index: number;
  /** The pointer, in CSS pixels from the map's top-left corner. */
  x: number;
  y: number;
  /** False once the pointer leaves or Escape is pressed; the text stays while it fades out. */
  open: boolean;
}

/**
 * The real world map (Natural Earth countries and continents, ./world-shapes.ts), drawn locally
 * as inline SVG (no tiles, ADR 0004). A mouse or pen pointer over a country shows its name in a
 * tooltip. That is a visual extra only: the buttons in `children` remain the accessible route.
 */
export function WorldMap({ active, selected, onShapeClick, legend }: Props) {
  const mapRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<Hover | null>(null);
  /** The continent whose button in the legend is under the pointer or has focus. */
  const [legendRegion, setLegendRegion] = useState<string | null>(null);
  /** The country whose tooltip was dismissed with Escape, until the pointer moves to another. */
  const [dismissed, setDismissed] = useState<number | null>(null);

  const close = () => setHover((current) => (current ? { ...current, open: false } : current));

  const onPointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.pointerType === 'touch') return;
    const target = (event.target as Element).closest('[data-country]');
    const map = mapRef.current;
    if (!target || !map) {
      close();
      setDismissed(null);
      return;
    }
    const index = Number(target.getAttribute('data-country'));
    if (index !== dismissed) setDismissed(null);
    const rect = map.getBoundingClientRect();
    setHover({
      index,
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      open: index !== dismissed,
    });
  };

  const onPointerLeave = () => {
    close();
    setDismissed(null);
  };

  // WCAG 1.4.13: Escape dismisses the tooltip without moving the pointer.
  const openIndex = hover?.open ? hover.index : null;
  useEffect(() => {
    if (openIndex === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setDismissed(openIndex);
      setHover((current) => (current ? { ...current, open: false } : current));
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [openIndex]);

  // Beside the pointer, flipped to the other side near an edge and kept inside the map.
  useLayoutEffect(() => {
    const tip = tipRef.current;
    const map = mapRef.current;
    if (!hover || !tip || !map) return;
    const width = tip.offsetWidth;
    const height = tip.offsetHeight;
    const maxLeft = Math.max(0, map.clientWidth - width);
    const maxTop = Math.max(0, map.clientHeight - height);
    let left = hover.x + OFFSET_X;
    if (left > maxLeft) left = hover.x - OFFSET_X - width;
    let top = hover.y + OFFSET_Y;
    if (top > maxTop) top = hover.y - OFFSET_X - height;
    left = Math.min(Math.max(0, left), maxLeft);
    top = Math.min(Math.max(0, top), maxTop);
    tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  }, [hover]);

  const hovered = hover ? COUNTRIES[hover.index] : undefined;
  const highlighted = (hover?.open ? hovered?.continent : undefined) ?? legendRegion;

  const regionIn = (target: EventTarget | null) =>
    (target instanceof Element && target.closest('[data-region]')?.getAttribute('data-region')) ||
    null;
  const onLegendPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'touch') setLegendRegion(regionIn(event.target));
  };
  const onLegendFocus = (event: ReactFocusEvent<HTMLDivElement>) =>
    setLegendRegion(regionIn(event.target));
  const onLegendBlur = (event: ReactFocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setLegendRegion(null);
  };
  // The chosen continent is drawn last, so no neighbour covers its outline.
  const ordered = [...regions].sort(
    (a, b) => Number(a.id === selected) - Number(b.id === selected),
  );

  return (
    <div className={[styles.layout, legend ? styles.withLegend : ''].join(' ')}>
      {legend && (
        <div
          className={styles.legend}
          onPointerOver={onLegendPointer}
          onPointerLeave={() => setLegendRegion(null)}
          onFocus={onLegendFocus}
          onBlur={onLegendBlur}
        >
          {legend(highlighted)}
        </div>
      )}
      <div className={styles.map} ref={mapRef}>
        <svg
          className={styles.svg}
          viewBox={`0 0 ${WORLD_VIEWBOX.width} ${WORLD_VIEWBOX.height}`}
          aria-hidden="true"
          focusable="false"
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
        >
          <rect className={styles.sea} width={WORLD_VIEWBOX.width} height={WORLD_VIEWBOX.height} />
          {ordered.map((region) => {
            const art = REGION_ART[region.id];
            if (!art) return null;
            const faded = active !== undefined && !active.includes(region.id);
            return (
              <g
                key={region.id}
                data-region={region.id}
                data-highlighted={highlighted === region.id ? 'true' : undefined}
                className={[
                  styles.region,
                  faded ? styles.faded : '',
                  highlighted && highlighted !== region.id ? styles.dimmed : '',
                  highlighted === region.id ? styles.highlighted : '',
                  onShapeClick ? styles.clickable : '',
                ].join(' ')}
                onClick={onShapeClick ? () => onShapeClick(region.id) : undefined}
              >
                {COUNTRIES_BY_REGION.get(region.id)?.map((country) => (
                  <path
                    key={country.index}
                    d={country.path}
                    fill={art.fill}
                    data-country={country.index}
                    className={[
                      styles.country,
                      hover?.open && hover.index === country.index ? styles.hovered : '',
                    ].join(' ')}
                  />
                ))}
                <path
                  d={art.path}
                  className={[styles.land, selected === region.id ? styles.selected : ''].join(' ')}
                />
              </g>
            );
          })}
        </svg>
        {hovered && (
          <div
            ref={tipRef}
            className={styles.tip}
            data-open={hover?.open ? 'true' : 'false'}
            data-testid="country-tooltip"
            aria-hidden="true"
          >
            <span className={styles.tipTitle}>{hovered.name}</span>
            <span className={styles.tipMeta}>{regionName(hovered.continent)}</span>
          </div>
        )}
      </div>
    </div>
  );
}
