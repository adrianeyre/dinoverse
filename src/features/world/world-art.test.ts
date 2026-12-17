import { describe, expect, it } from 'vitest';
import { creatures, regions } from '../../data';
import { REGION_ART, artFor } from './world-art';
import { COUNTRIES } from './world-shapes';
import { creatureCount, creaturesByRegion } from './regions';

describe('world art', () => {
  it.each(regions.map((region) => [region.name]))('%s has a shape and a colour', (name) => {
    const art = artFor(name);
    expect(art).toBeDefined();
    expect(art!.path).toMatch(/^M[\d,.\sMLZ-]+$/);
    expect(art!.fill).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('gives every continent its own colour, so the list works as the map key', () => {
    const fills = Object.values(REGION_ART).map((art) => art.fill);
    expect(new Set(fills).size).toBe(fills.length);
  });

  it('has no art for regions that do not exist', () => {
    expect(artFor('Atlantis')).toBeUndefined();
    expect(Object.keys(REGION_ART).sort()).toEqual(regions.map((region) => region.id).sort());
  });
});

describe('creaturesByRegion', () => {
  it('lists every region, and every Creature under each region it was found in', () => {
    const grouped = creaturesByRegion(creatures, regions);
    expect(grouped.map((entry) => entry.region.name)).toEqual(regions.map((r) => r.name));
    for (const creature of creatures) {
      for (const name of creature.regions) {
        const entry = grouped.find((g) => g.region.name === name);
        expect(entry?.creatures).toContain(creature);
      }
    }
  });

  it('counts Creatures kindly', () => {
    expect(creatureCount(0)).toBe('no Creatures yet');
    expect(creatureCount(1)).toBe('1 Creature');
    expect(creatureCount(8)).toBe('8 Creatures');
  });
});

describe('countries', () => {
  const continentOf = (name: string) =>
    COUNTRIES.filter((country) => country.name === name).map((country) => country.continent);

  it('puts each country in its continent', () => {
    expect(continentOf('France')).toEqual(['europe']);
    expect(continentOf('Brazil')).toEqual(['south-america']);
    expect(continentOf('Egypt')).toEqual(['africa']);
    expect(continentOf('Canada')).toEqual(['north-america']);
    expect(continentOf('Australia')).toEqual(['australia']);
    expect(continentOf('Antarctica')).toEqual(['antarctica']);
    expect(continentOf('Russia').sort()).toEqual(['asia', 'europe']);
  });

  it('only uses the regions on the map', () => {
    const ids = regions.map((region) => region.id);
    for (const country of COUNTRIES) expect(ids).toContain(country.continent);
    expect(new Set(COUNTRIES.map((country) => country.continent)).size).toBe(regions.length);
  });

  it('writes every name in full, with no abbreviations', () => {
    for (const { name } of COUNTRIES) {
      expect(name).not.toMatch(/\.(\s|$)/);
      expect(name).toMatch(/^[A-Z]/);
    }
    expect(continentOf('Democratic Republic of the Congo')).toEqual(['africa']);
    expect(continentOf('Bosnia and Herzegovina')).toEqual(['europe']);
    expect(continentOf('North Macedonia')).toEqual(['europe']);
    expect(continentOf('Eswatini')).toEqual(['africa']);
  });

  it('has a drawable shape for every country', () => {
    for (const { path } of COUNTRIES) expect(path).toMatch(/^M[\d,.\sMLZ-]+$/);
  });
});
