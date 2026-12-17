import { describe, expect, it } from 'vitest';
import { VOLCANO_SETTINGS, VOLCANO_TYPE_IDS } from '../../data/volcano-params';
import { traceChannels } from './channels';
import { SEA_LEVEL, generateVolcanoField, steepness } from './generator';
import {
  MAX_PROP_STEEPNESS,
  SETTING_PROPS,
  layoutProps,
  propKindsFor,
  silhouetteSpot,
} from './props-layout';
import { volcanoFromType } from './volcano';

describe('setting props (V-M4)', () => {
  it.each(VOLCANO_TYPE_IDS)('stand on the surface of a %s, on gentle ground', (type) => {
    for (const setting of VOLCANO_SETTINGS) {
      const params = volcanoFromType(type, 21);
      const field = generateVolcanoField(params);
      const props = layoutProps(field, setting, traceChannels(field, params), params.seed);
      expect(props.length).toBeGreaterThan(10);
      for (const prop of props) {
        // Exactly on the ground: never floating, never sunk inside a slope.
        expect(prop.y).toBe(field.heightAt(prop.x, prop.z));
        expect(steepness(field, prop.x, prop.z)).toBeLessThanOrEqual(MAX_PROP_STEEPNESS);
        if (setting === 'island') expect(prop.y).toBeGreaterThan(SEA_LEVEL);
      }
    }
  });

  it('are the same every time for the same Volcano', () => {
    const params = volcanoFromType('shield', 3);
    const field = generateVolcanoField(params);
    const channels = traceChannels(field, params);
    expect(layoutProps(field, 'jungle', channels, 3)).toEqual(
      layoutProps(field, 'jungle', channels, 3),
    );
  });

  it('use only their own setting’s prop files', () => {
    expect(propKindsFor('desert')).toEqual(['cactus', 'desert-rock']);
    for (const setting of VOLCANO_SETTINGS) {
      expect(propKindsFor(setting)).toEqual([
        ...new Set(SETTING_PROPS[setting].map((p) => p.kind)),
      ]);
    }
  });

  it('put the scale dinosaur on the ground', () => {
    const field = generateVolcanoField(volcanoFromType('stratovolcano', 9));
    const spot = silhouetteSpot(field);
    expect(spot.y).toBe(field.heightAt(spot.x, spot.z));
  });
});
