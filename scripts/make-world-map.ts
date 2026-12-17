/**
 * Makes the real world map the Home page and the fossil map draw (src/features/world).
 *
 * The coastlines are Natural Earth's 1:110m countries (public domain), packaged by `world-atlas`
 * (ISC). Countries are merged into the seven continents in regions.json and projected with the
 * Natural Earth projection, a friendly world view that keeps every continent its familiar shape.
 * Russia is split at the Ural Mountains (60° E), as children's atlases do, so Europe and Asia meet
 * where they are usually drawn. Islands too small to see or tap are left out.
 *
 * Each country is drawn too, with a friendly name (Natural Earth abbreviates some, such as
 * "Dem. Rep. Congo"), so the map can name the country under the pointer.
 *
 * The result is plain SVG path data in src/features/world/world-shapes.ts, so nothing is fetched
 * at runtime (ADR 0004) and the map libraries never reach the browser.
 *
 * Usage: npm run world-map
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { geoArea, geoContains, geoNaturalEarth1, geoPath, type GeoProjection } from 'd3-geo';
import type { Feature, FeatureCollection, Geometry, MultiPolygon, Polygon } from 'geojson';
import { feature, merge } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';

const WIDTH = 1000;
/** Polygons smaller than this many square units (of WIDTH) are dropped. */
const MIN_AREA = 6;

const topology = JSON.parse(
  readFileSync(resolve('node_modules/world-atlas/countries-110m.json'), 'utf8'),
) as Topology<{ countries: GeometryCollection<{ name: string }> }>;
const countries = topology.objects.countries;

/** ISO 3166-1 numeric codes of Europe's countries (Russia is split below). */
const EUROPE = new Set(
  '008 020 040 056 070 100 112 191 196 203 208 233 246 250 276 300 348 352 372 380 383 428 438 440 442 470 492 498 499 528 578 616 620 642 674 688 703 705 724 752 756 804 807 826 -99'.split(
    ' ',
  ),
);
/** Africa's countries, including Western Sahara (732) and Somaliland (no code in Natural Earth). */
const AFRICA = new Set(
  '012 024 072 086 108 120 132 140 148 174 178 180 204 226 231 232 262 266 270 288 324 384 404 426 430 434 450 454 466 478 480 504 508 516 562 566 624 646 678 686 694 706 710 716 728 729 732 748 768 788 800 818 834 854 894'.split(
    ' ',
  ),
);
const RUSSIA = '643';

/** Natural Earth's short names, written out in full for children. */
const FULL_NAMES: Record<string, string> = {
  'Bosnia and Herz.': 'Bosnia and Herzegovina',
  'Central African Rep.': 'Central African Republic',
  Congo: 'Republic of the Congo',
  'Dem. Rep. Congo': 'Democratic Republic of the Congo',
  'Dominican Rep.': 'Dominican Republic',
  'Eq. Guinea': 'Equatorial Guinea',
  eSwatini: 'Eswatini',
  'Falkland Is.': 'Falkland Islands',
  'Fr. S. Antarctic Lands': 'French Southern and Antarctic Lands',
  Macedonia: 'North Macedonia',
  'N. Cyprus': 'Northern Cyprus',
  'S. Sudan': 'South Sudan',
  'Solomon Is.': 'Solomon Islands',
  'United States of America': 'United States',
  'W. Sahara': 'Western Sahara',
};
const fullName = (name: string) => FULL_NAMES[name] ?? name;

type Continent =
  'north-america' | 'south-america' | 'europe' | 'africa' | 'asia' | 'australia' | 'antarctica';

const SOUTH_AMERICA = new Set('032 068 076 152 170 218 238 328 600 604 740 858 862'.split(' '));
const OCEANIA = new Set('036 090 242 540 548 554 598'.split(' '));

/** The continent a country belongs to. Northern Cyprus and Kosovo (no codes) go by name. */
function continentOf(id: string | undefined, name: string): Continent | null {
  if (id === RUSSIA) return null; // split separately
  if (id === '010') return 'antarctica';
  if (id === '260') return 'antarctica'; // French Southern Lands sit closest to Antarctica's waters
  if (id && SOUTH_AMERICA.has(id)) return 'south-america';
  if (id && OCEANIA.has(id)) return 'australia';
  if (id && AFRICA.has(id)) return 'africa';
  if (name === 'Somaliland') return 'africa';
  if (name === 'Kosovo' || (id && EUROPE.has(id))) return 'europe';
  if (name === 'N. Cyprus') return 'asia';
  // The Americas: everything else west of the Atlantic (Canada to Panama, the Caribbean, Greenland).
  if (id === '304' || ['124', '840', '484'].includes(id ?? '')) return 'north-america';
  return null; // decided by position below
}

const projection: GeoProjection = geoNaturalEarth1();
const all = feature(topology, countries) as FeatureCollection<Geometry, { name: string }>;
projection.fitWidth(WIDTH, all);
const fullPath = geoPath(projection);
const [[, top], [, bottom]] = fullPath.bounds(all);
const HEIGHT = Math.ceil(bottom - top);
projection.translate([projection.translate()[0], projection.translate()[1] - top]);

type CountryGeometry = Polygon | MultiPolygon;
const groups = new Map<Continent, CountryGeometry[]>();
/** Every country but Russia, with its continent. */
const countryList: { name: string; continent: Continent; geometry: CountryGeometry }[] = [];
for (const geometry of countries.geometries) {
  let continent = continentOf(
    geometry.id as string | undefined,
    (geometry.properties as { name?: string } | undefined)?.name ?? '',
  );
  if (!continent && geometry.id !== RUSSIA) {
    const [lon, lat] = (feature(topology, geometry) as Feature<Geometry>).geometry.type.includes(
      'Polygon',
    )
      ? centroidLonLat(feature(topology, geometry) as Feature<Geometry>)
      : [0, 0];
    if (lon < -25) continent = lat > 7 ? 'north-america' : 'south-america';
    else continent = 'asia';
  }
  if (!continent) continue;
  groups.set(continent, [...(groups.get(continent) ?? []), geometry as unknown as CountryGeometry]);
  countryList.push({
    name: fullName((geometry.properties as { name?: string } | undefined)?.name ?? ''),
    continent,
    geometry: geometry as unknown as CountryGeometry,
  });
}

function centroidLonLat(f: Feature<Geometry>): [number, number] {
  const p = geoNaturalEarth1();
  return p.invert!(geoPath(p).centroid(f)) as [number, number];
}

/** Keeps only polygons big enough to see once projected. */
function bigEnough(geometry: Polygon | MultiPolygon, path = fullPath): MultiPolygon {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  return {
    type: 'MultiPolygon',
    coordinates: polygons.filter(
      (coordinates) =>
        geoArea({ type: 'Polygon', coordinates }) < 2 * Math.PI && // skip inverted rings
        path.area({ type: 'Polygon', coordinates }) >= MIN_AREA,
    ),
  };
}

const svgPath = geoPath(projection).digits(0);

/** Russia, clipped to the part west (Europe) or east (Asia) of the Urals. */
function russiaPart(side: 'west' | 'east'): string {
  const russia = countries.geometries.find((g) => g.id === RUSSIA)!;
  const shape = bigEnough(
    (feature(topology, russia) as Feature<Geometry>).geometry as MultiPolygon,
  );
  const ural = projection([60, 55])![0];
  const clipped = geoNaturalEarth1()
    .scale(projection.scale())
    .translate(projection.translate())
    .clipExtent(
      side === 'west'
        ? [
            [-1, -1],
            [ural, HEIGHT + 1],
          ]
        : [
            [ural, -1],
            [WIDTH + 1, HEIGHT + 1],
          ],
    );
  return geoPath(clipped).digits(0)(shape) ?? '';
}

const paths: Record<string, string> = {};
const centroids: Record<string, [number, number]> = {};
const continentShapes = new Map<Continent, MultiPolygon>();
for (const [continent, geometries] of groups) {
  const shape = bigEnough(
    merge(topology, geometries as unknown as Parameters<typeof merge>[1]) as MultiPolygon,
  );
  continentShapes.set(continent, shape);
  let d = svgPath(shape) ?? '';
  if (continent === 'europe') d += russiaPart('west');
  if (continent === 'asia') d += russiaPart('east');
  paths[continent] = d;
  // The centroid of the biggest piece, a starting point for the label and the fossil marker.
  const biggest = shape.coordinates.reduce((a, b) =>
    fullPath.area({ type: 'Polygon', coordinates: a }) >
    fullPath.area({ type: 'Polygon', coordinates: b })
      ? a
      : b,
  );
  const [x, y] = fullPath.centroid({ type: 'Polygon', coordinates: biggest });
  centroids[continent] = [Math.round(x), Math.round(y)];
}

/**
 * A country's land as drawn: its pieces big enough to see, plus any small piece that lies inside
 * its continent's drawn land (a small country such as Luxembourg, merged into Europe), so the
 * countries cover exactly the continents' land.
 */
function countryShape(geometry: CountryGeometry, continent: Continent): MultiPolygon {
  const land = (feature(topology, geometry as never) as unknown as Feature<CountryGeometry>)
    .geometry;
  const polygons = land.type === 'Polygon' ? [land.coordinates] : land.coordinates;
  const continentShape = continentShapes.get(continent)!;
  return {
    type: 'MultiPolygon',
    coordinates: polygons.filter((coordinates) => {
      const polygon: Polygon = { type: 'Polygon', coordinates };
      if (geoArea(polygon) >= 2 * Math.PI) return false; // an inverted ring
      if (fullPath.area(polygon) >= MIN_AREA) return true;
      const centre = projection.invert!(fullPath.centroid(polygon));
      return centre !== null && geoContains(continentShape, centre);
    }),
  };
}

interface CountryOut {
  name: string;
  continent: Continent;
  path: string;
}
const countryPaths: CountryOut[] = countryList
  .map(({ name, continent, geometry }) => ({
    name,
    continent,
    path: svgPath(countryShape(geometry, continent)) ?? '',
  }))
  .filter((country) => country.path !== '');
countryPaths.push(
  { name: 'Russia', continent: 'europe', path: russiaPart('west') },
  { name: 'Russia', continent: 'asia', path: russiaPart('east') },
);
const dropped = countryList.filter((c) => !countryPaths.some((p) => p.name === c.name));

const order: Continent[] = [
  'north-america',
  'south-america',
  'europe',
  'africa',
  'asia',
  'australia',
  'antarctica',
];
const out = `/**
 * GENERATED by scripts/make-world-map.ts (npm run world-map). Do not edit by hand.
 *
 * Real continent outlines from Natural Earth 1:110m (public domain, naturalearthdata.com), via
 * world-atlas (ISC), in the Natural Earth projection.
 */

/** The SVG coordinate space every shape, label and marker uses. */
export const WORLD_VIEWBOX = { width: ${WIDTH}, height: ${HEIGHT} } as const;

/** Each continent's land, keyed by region id. */
export const CONTINENT_PATHS: Record<string, string> = {
${order.map((c) => `  '${c}':\n    '${paths[c]}',`).join('\n')}
};

/** The centre of each continent's biggest piece of land. */
export const CONTINENT_CENTRES: Record<string, { x: number; y: number }> = {
${order.map((c) => `  '${c}': { x: ${centroids[c]![0]}, y: ${centroids[c]![1]} },`).join('\n')}
};

export interface CountryShape {
  /** The country's everyday English name. */
  name: string;
  /** The region id of the continent it is drawn in. */
  continent: string;
  /** Its land, in WORLD_VIEWBOX units. */
  path: string;
}

/**
 * Every country big enough to see, grouped by continent. Russia is in twice, split at the Urals
 * like the continents.
 */
export const COUNTRIES: CountryShape[] = [
${order
  .flatMap((c) =>
    countryPaths
      .filter((country) => country.continent === c)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(
        (country) =>
          `  {\n    name: ${JSON.stringify(country.name)},\n    continent: '${c}',\n    path: '${country.path}',\n  },`,
      ),
  )
  .join('\n')}
];
`;
writeFileSync(resolve('src/features/world/world-shapes.ts'), out);
console.log(
  `world-shapes.ts: ${WIDTH}×${HEIGHT}, ${(out.length / 1024).toFixed(1)} KB`,
  JSON.stringify(centroids),
  `${countryPaths.length} country shapes`,
  dropped.length ? `(too small to draw: ${dropped.map((c) => c.name).join(', ')})` : '',
);
