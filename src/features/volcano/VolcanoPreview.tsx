/**
 * Small flat pictures of a Volcano: one per Volcano type for the Type tab and the no-WebGL cards,
 * and a saved Volcano's thumbnail in the Journal, coloured by its rock, lava and setting.
 */
import type { VolcanoParams, VolcanoTypeId } from '../../data/volcano-params';
import { LAVA_PALETTE } from './volcano';

/** Each type's outline in a 120 × 70 box, from the left foot to the right foot. */
const OUTLINES: Record<VolcanoTypeId, string> = {
  shield: 'M2 62 C30 56 44 40 54 38 L66 38 C76 40 90 56 118 62 Z',
  stratovolcano: 'M10 62 C34 58 46 30 54 14 L66 14 C74 30 86 58 110 62 Z',
  'cinder-cone': 'M26 62 L50 26 L58 30 L62 30 L70 26 L94 62 Z',
  caldera: 'M4 62 C20 56 28 34 36 30 L44 40 L76 40 L84 30 C92 34 100 56 116 62 Z',
  'lava-dome': 'M24 62 C26 34 42 22 60 22 C78 22 94 34 96 62 Z',
  fissure: 'M2 62 C20 58 30 46 40 44 L80 44 C90 46 100 58 118 62 Z',
};

/** Where lava shows on each outline. */
const LAVA: Record<VolcanoTypeId, string> = {
  shield: 'M58 38 L62 38 L70 52 L64 50 L60 58 L57 46 Z',
  stratovolcano: 'M57 14 L63 14 L66 28 L61 24 L58 36 L56 22 Z',
  'cinder-cone': 'M56 30 L64 30 L66 40 L61 36 L58 44 L55 36 Z',
  caldera: 'M48 40 L72 40 L70 44 L50 44 Z',
  'lava-dome': 'M52 26 C56 23 64 23 68 26 L66 34 L60 30 L54 34 Z',
  fissure: 'M42 44 L78 44 L74 50 L66 46 L58 52 L50 46 L44 50 Z',
};

const ROCK_FILL = { basalt: '#3a3330', ash: '#7d7a76', red: '#8a4a2f' } as const;
const GROUND = { island: '#3c9ad0', jungle: '#4e7a35', desert: '#d6a465', icy: '#e4eef7' } as const;

export function VolcanoTypeArt({ type }: { type: VolcanoTypeId }) {
  return (
    <svg viewBox="0 0 120 70" className="volcano-art" aria-hidden="true" focusable="false">
      <path d={OUTLINES[type]} fill="#5b4a3f" />
      <path d={LAVA[type]} fill="#ff7a1a" />
    </svg>
  );
}

/** A saved Volcano's picture: its type, rock, lava colour, snow cap and setting, by day or night. */
export function VolcanoPreview({ params, label }: { params: VolcanoParams; label?: string }) {
  const lava = LAVA_PALETTE[params.lavaColour];
  const sky = params.night ? '#0b1430' : '#cfe6f2';
  return (
    <svg
      viewBox="0 0 120 70"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      style={{ display: 'block', width: '100%', height: 'auto', borderRadius: 12 }}
    >
      <rect width="120" height="70" fill={sky} />
      <rect y="58" width="120" height="12" fill={GROUND[params.setting]} />
      <path d={OUTLINES[params.type]} fill={ROCK_FILL[params.rock]} />
      {params.snowCap && (
        <path
          d={OUTLINES[params.type]}
          fill="#ffffff"
          style={{ clipPath: 'inset(0 0 72% 0)' }}
          opacity={0.9}
        />
      )}
      <path d={LAVA[params.type]} fill={lava.warm} />
    </svg>
  );
}
