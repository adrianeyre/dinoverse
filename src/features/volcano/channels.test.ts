import { describe, expect, it } from 'vitest';
import { VOLCANO_TYPE_IDS } from '../../data/volcano-params';
import { MAX_CHANNELS, channelReach, traceChannels } from './channels';
import { generateVolcanoField } from './generator';
import { volcanoFromType } from './volcano';

const channelsFor = (overrides: Parameters<typeof volcanoFromType>[0], seed = 5, more = {}) => {
  const params = { ...volcanoFromType(overrides, seed), ...more };
  const field = generateVolcanoField(params);
  return { field, channels: traceChannels(field, params) };
};

describe('lava channel tracer (V-M3)', () => {
  it.each(VOLCANO_TYPE_IDS)('starts a channel at every vent of a %s', (type) => {
    const { field, channels } = channelsFor(type, 11, { vents: 3 });
    field.vents.forEach((vent, index) => {
      const own = channels.filter((channel) => channel.vent === index);
      expect(own.length, `vent ${index}`).toBeGreaterThan(0);
      for (const channel of own) {
        const [x, , z] = channel.points[0]!;
        const fromVent = Math.hypot(x - vent.x, (z - vent.z) / 1);
        expect(fromVent).toBeLessThan(vent.radius * (1 + field.stretch) * 1.1 + 1);
      }
    });
  });

  it.each(VOLCANO_TYPE_IDS)('always runs downhill on a %s', (type) => {
    for (const seed of [1, 2, 3]) {
      const { field, channels } = channelsFor(type, seed, { vents: 2, amount: 100 });
      for (const channel of channels) {
        for (let i = 1; i < channel.points.length; i++) {
          expect(channel.points[i]![1]).toBeLessThan(channel.points[i - 1]![1]);
          const [x, y, z] = channel.points[i]!;
          expect(y).toBeCloseTo(field.heightAt(x, z), 5);
        }
      }
    }
  });

  it('gives the same channels every time for the same parameters and seed', () => {
    expect(channelsFor('shield', 42).channels).toEqual(channelsFor('shield', 42).channels);
    expect(channelsFor('shield', 42).channels).not.toEqual(channelsFor('shield', 43).channels);
  });

  it('runny lava reaches further, and more lava makes more and wider channels', () => {
    const thick = channelsFor('stratovolcano', 8, { runny: 0, amount: 50 }).channels;
    const runny = channelsFor('stratovolcano', 8, { runny: 100, amount: 50 }).channels;
    const longest = (list: typeof thick) => Math.max(...list.map((c) => c.distances.at(-1)!));
    expect(longest(runny)).toBeGreaterThan(longest(thick));
    expect(channelReach(100, 40)).toBeGreaterThan(channelReach(0, 40));

    const little = channelsFor('stratovolcano', 8, { amount: 0 }).channels;
    const lots = channelsFor('stratovolcano', 8, { amount: 100 }).channels;
    expect(lots.length).toBeGreaterThan(little.length);
    expect(lots[0]!.width).toBeGreaterThan(little[0]!.width);
  });

  it('never makes more than the channel cap', () => {
    const { channels } = channelsFor('fissure', 4, { vents: 5, amount: 100 });
    expect(channels.length).toBeLessThanOrEqual(MAX_CHANNELS);
  });
});
