/**
 * The maker's big tabs (V-M5): Type, Shape, Rock, Lava, Eruption and Setting, with chunky
 * sliders and buttons for every option in V-M4. The tabs follow the ARIA tabs pattern: arrow
 * keys, Home and End move between them, and each panel is reachable with Tab.
 */
import { Flame, Layers, Mountain, Moon, Sun, Triangle, TreePalm, Zap } from 'lucide-react';
import { useId, useRef, useState, type CSSProperties } from 'react';
import { ReadAloudButton } from '../../components/ReadAloudButton';
import {
  ERUPTION_STYLES,
  LAVA_COLOURS,
  ROCKS,
  SLIDER_RANGES,
  VENT_RANGE,
  VOLCANO_SETTINGS,
  VOLCANO_TYPE_IDS,
  isFunLavaColour,
  type SliderId,
  type VolcanoParams,
  type VolcanoTypeId,
} from '../../data/volcano-params';
import type { Level } from '../../lib/storage/state';
import { VolcanoTypeArt } from './VolcanoPreview';
import {
  ERUPTION_NAMES,
  LAVA_COLOUR_NAMES,
  LAVA_PALETTE,
  ROCK_NAMES,
  SETTING_NAMES,
  getVolcanoType,
} from './volcano';
import choices from '../creative/Choices.module.css';
import styles from './VolcanoMaker.module.css';

const ICON = { 'aria-hidden': true, focusable: false, strokeWidth: 2.25 } as const;

const TABS = [
  { id: 'type', label: 'Type', icon: Mountain },
  { id: 'shape', label: 'Shape', icon: Triangle },
  { id: 'rock', label: 'Rock', icon: Layers },
  { id: 'lava', label: 'Lava', icon: Flame },
  { id: 'eruption', label: 'Eruption', icon: Zap },
  { id: 'setting', label: 'Setting', icon: TreePalm },
] as const;
export type TabId = (typeof TABS)[number]['id'];

const ROCK_SWATCHES = { basalt: '#26211f', ash: '#8d8a86', red: '#8a4a2f' } as const;

const ERUPTION_HINTS = {
  ooze: 'Lava gently bubbles out and flows away.',
  fountain: 'Lava shoots up in a glowing fountain.',
  explosive: 'Boom! An ash cloud and flying lava bombs.',
} as const;

const SETTING_ICONS = { island: '🏝️', jungle: '🌴', desert: '🏜️', icy: '🧊' } as const;

/** Columns for a row of picture tiles, so every row ends full (see Choices.module.css). */
const tileCount = (count: number) => ({ '--count': count }) as CSSProperties;

/** Words for a slider's value, so it never relies on numbers alone. */
const sliderWords: Record<SliderId, (value: number) => string> = {
  height: (v) => (v >= 85 ? 'Very tall' : v >= 60 ? 'Tall' : v >= 30 ? 'Medium' : 'Low'),
  slope: (v) => (v >= 75 ? 'Very steep' : v >= 50 ? 'Steep' : v >= 25 ? 'Gentle' : 'Very gentle'),
  craterSize: (v) => (v === 0 ? 'No crater' : v >= 70 ? 'Huge' : v >= 35 ? 'Big' : 'Small'),
  runny: (v) => (v >= 70 ? 'Very runny' : v >= 40 ? 'Runny' : v >= 15 ? 'Thick' : 'Very thick'),
  amount: (v) => (v >= 70 ? 'Lots' : v >= 35 ? 'Some' : 'A little'),
};

function Slider({
  id,
  label,
  hint,
  value,
  onChange,
}: {
  id: SliderId;
  label: string;
  hint?: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const inputId = useId();
  const words = sliderWords[id](value);
  return (
    <div className={styles.slider}>
      <label htmlFor={inputId}>
        {label}: <span className={styles.sliderValue}>{words}</span>
      </label>
      {hint && <p className={styles.hint}>{hint}</p>}
      <input
        id={inputId}
        type="range"
        min={SLIDER_RANGES[id].min}
        max={SLIDER_RANGES[id].max}
        step={1}
        value={value}
        aria-valuetext={`${words} (${value} out of ${SLIDER_RANGES[id].max})`}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

function Switch({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className={styles.switchRow}>
      <input
        id={id}
        type="checkbox"
        role="switch"
        className={styles.switch}
        checked={checked}
        aria-describedby={`${id}-hint`}
        onChange={(event) => onChange(event.target.checked)}
      />
      <label htmlFor={id} className={styles.switchLabel}>
        {label}
        <span id={`${id}-hint`} className={styles.hint}>
          {hint}
        </span>
      </label>
    </div>
  );
}

/** The chosen Volcano type's fact at the child's Level, with Read aloud (V-M1). */
export function TypeFact({ type, level }: { type: VolcanoTypeId; level: Level }) {
  const info = getVolcanoType(type);
  const fact = level === 'easy' ? info.easy : info.expert;
  return (
    <div className={styles.fact} data-testid="volcano-type-fact">
      <h3>{info.name}</h3>
      <p>{fact}</p>
      <p className={styles.example}>
        A real one: <strong>{info.example.name}</strong>, {info.example.place}.
      </p>
      <ReadAloudButton
        text={`${info.name}. ${fact} A real one: ${info.example.name}, ${info.example.place}.`}
        label="Read the fact"
      />
    </div>
  );
}

export function VolcanoControls({
  params,
  level,
  onChange,
  onChooseType,
}: {
  params: VolcanoParams;
  level: Level;
  onChange: (patch: Partial<VolcanoParams>) => void;
  onChooseType: (type: VolcanoTypeId) => void;
}) {
  const baseId = useId();
  const [tab, setTab] = useState<TabId>('type');
  const tabRefs = useRef(new Map<TabId, HTMLButtonElement>());

  const select = (next: TabId, focus = false) => {
    setTab(next);
    if (focus) tabRefs.current.get(next)?.focus();
  };

  const onTabKey = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const index = TABS.findIndex((t) => t.id === tab);
    const moves: Record<string, number> = {
      ArrowRight: (index + 1) % TABS.length,
      ArrowLeft: (index - 1 + TABS.length) % TABS.length,
      Home: 0,
      End: TABS.length - 1,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(TABS[next]!.id, true);
  };

  const fun = isFunLavaColour(params.lavaColour);

  return (
    <div className={styles.tabs}>
      <div role="tablist" aria-label="Volcano options" className={styles.tabList}>
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            ref={(element) => {
              if (element) tabRefs.current.set(id, element);
            }}
            id={`${baseId}-tab-${id}`}
            type="button"
            role="tab"
            className={styles.tab}
            aria-selected={tab === id}
            aria-controls={`${baseId}-panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => select(id)}
            onKeyDown={onTabKey}
          >
            <Icon {...ICON} size={24} className={styles.tabIcon} />
            {label}
          </button>
        ))}
      </div>

      {TABS.map(({ id }) => (
        <div
          key={id}
          id={`${baseId}-panel-${id}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${id}`}
          tabIndex={0}
          hidden={tab !== id}
          className={styles.panel}
        >
          {tab === id && id === 'type' && (
            <>
              <fieldset className={choices.group}>
                <legend>Pick a real kind of volcano to start from</legend>
                <div className={`${choices.options} ${choices.tiles}`} style={tileCount(3)}>
                  {VOLCANO_TYPE_IDS.map((type) => {
                    const info = getVolcanoType(type);
                    return (
                      <button
                        key={type}
                        type="button"
                        className={`secondary ${choices.choice} ${styles.card}`}
                        aria-pressed={params.type === type}
                        onClick={() => onChooseType(type)}
                      >
                        <span className={`${choices.art} ${styles.cardArt}`}>
                          <VolcanoTypeArt type={type} />
                        </span>
                        <span className={choices.text}>
                          <span className={choices.name}>{info.name}</span>
                          <small>Like {info.example.name}</small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              <TypeFact type={params.type} level={level} />
            </>
          )}

          {tab === id && id === 'shape' && (
            <>
              <Slider
                id="height"
                label="Height"
                value={params.height}
                onChange={(height) => onChange({ height })}
              />
              <Slider
                id="slope"
                label="Slope"
                hint="How steep its sides are."
                value={params.slope}
                onChange={(slope) => onChange({ slope })}
              />
              <Slider
                id="craterSize"
                label="Crater size"
                value={params.craterSize}
                onChange={(craterSize) => onChange({ craterSize })}
              />
              <fieldset className={choices.group}>
                <legend>Vents (where lava comes out)</legend>
                <div className={choices.options}>
                  {Array.from(
                    { length: VENT_RANGE.max - VENT_RANGE.min + 1 },
                    (_, i) => i + VENT_RANGE.min,
                  ).map((vents) => (
                    <button
                      key={vents}
                      type="button"
                      className={`secondary ${styles.number}`}
                      aria-pressed={params.vents === vents}
                      aria-label={`${vents} ${vents === 1 ? 'vent' : 'vents'}`}
                      onClick={() => onChange({ vents })}
                    >
                      {vents}
                    </button>
                  ))}
                </div>
              </fieldset>
            </>
          )}

          {tab === id && id === 'rock' && (
            <>
              <fieldset className={choices.group}>
                <legend>Rock</legend>
                <div className={choices.options}>
                  {ROCKS.map((rock) => (
                    <button
                      key={rock}
                      type="button"
                      className={`secondary ${choices.colour}`}
                      aria-pressed={params.rock === rock}
                      onClick={() => onChange({ rock })}
                    >
                      <span
                        className={choices.swatch}
                        style={{ background: ROCK_SWATCHES[rock] }}
                        aria-hidden="true"
                      />
                      {ROCK_NAMES[rock]}
                    </button>
                  ))}
                </div>
              </fieldset>
              <Switch
                label="Snow cap"
                hint="Snow on the top, even in the desert!"
                checked={params.snowCap}
                onChange={(snowCap) => onChange({ snowCap })}
              />
            </>
          )}

          {tab === id && id === 'lava' && (
            <>
              <fieldset className={choices.group}>
                <legend>Lava colour</legend>
                <div className={choices.options}>
                  {LAVA_COLOURS.map((colour) => (
                    <button
                      key={colour}
                      type="button"
                      className={`secondary ${choices.colour}`}
                      aria-pressed={params.lavaColour === colour}
                      onClick={() => onChange({ lavaColour: colour })}
                    >
                      <span
                        className={choices.swatch}
                        style={{
                          background: `radial-gradient(circle, ${LAVA_PALETTE[colour].hot}, ${LAVA_PALETTE[colour].warm})`,
                        }}
                        aria-hidden="true"
                      />
                      {LAVA_COLOUR_NAMES[colour]}
                      {isFunLavaColour(colour) && (
                        <small className={styles.funTag}>Just for fun</small>
                      )}
                    </button>
                  ))}
                </div>
              </fieldset>
              {fun && <LavaHonesty />}
              <Slider
                id="runny"
                label="How runny"
                hint="Runny lava flows faster and further."
                value={params.runny}
                onChange={(runny) => onChange({ runny })}
              />
              <Slider
                id="amount"
                label="How much"
                hint="More lava makes more, wider streams."
                value={params.amount}
                onChange={(amount) => onChange({ amount })}
              />
            </>
          )}

          {tab === id && id === 'eruption' && (
            <fieldset className={choices.group}>
              <legend>Eruption style</legend>
              <div
                className={`${choices.options} ${choices.tiles}`}
                style={tileCount(ERUPTION_STYLES.length)}
                data-count={ERUPTION_STYLES.length}
              >
                {ERUPTION_STYLES.map((style) => (
                  <button
                    key={style}
                    type="button"
                    className={`secondary ${choices.choice} ${styles.card}`}
                    aria-pressed={params.eruption === style}
                    onClick={() => onChange({ eruption: style })}
                  >
                    <span className={`${choices.art} ${styles.cardArt}`} aria-hidden="true">
                      {{ ooze: '🫧', fountain: '⛲', explosive: '💥' }[style]}
                    </span>
                    <span className={choices.text}>
                      <span className={choices.name}>{ERUPTION_NAMES[style]}</span>
                      <small>{ERUPTION_HINTS[style]}</small>
                    </span>
                  </button>
                ))}
              </div>
              <p className={styles.hint}>Press Erupt! above to watch it.</p>
            </fieldset>
          )}

          {tab === id && id === 'setting' && (
            <>
              <fieldset className={choices.group}>
                <legend>Where is your Volcano?</legend>
                <div
                  className={`${choices.options} ${choices.tiles}`}
                  style={tileCount(VOLCANO_SETTINGS.length)}
                >
                  {VOLCANO_SETTINGS.map((setting) => (
                    <button
                      key={setting}
                      type="button"
                      className={`secondary ${choices.choice} ${styles.card}`}
                      aria-pressed={params.setting === setting}
                      onClick={() => onChange({ setting })}
                    >
                      <span className={`${choices.art} ${styles.cardArt}`} aria-hidden="true">
                        {SETTING_ICONS[setting]}
                      </span>
                      <span className={choices.text}>
                        <span className={choices.name}>{SETTING_NAMES[setting]}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset className={choices.group}>
                <legend>Day or night</legend>
                <div className={choices.options}>
                  <button
                    type="button"
                    className={`secondary ${choices.colour}`}
                    aria-pressed={!params.night}
                    onClick={() => onChange({ night: false })}
                  >
                    <Sun {...ICON} size={20} /> Day
                  </button>
                  <button
                    type="button"
                    className={`secondary ${choices.colour}`}
                    aria-pressed={params.night}
                    onClick={() => onChange({ night: true })}
                  >
                    <Moon {...ICON} size={20} /> Night
                  </button>
                </div>
              </fieldset>
              <Switch
                label="Tiny dinosaur for scale"
                hint="A little dinosaur shape beside the Volcano, to show how big it is."
                checked={params.scaleDinosaur}
                onChange={(scaleDinosaur) => onChange({ scaleDinosaur })}
              />
            </>
          )}
        </div>
      ))}
    </div>
  );
}

/** The Honesty label for a made-up lava colour (V-M4). */
export function LavaHonesty() {
  return (
    <p className={styles.honesty} role="note" data-testid="lava-honesty">
      <strong>Just for fun:</strong> real lava glows yellow, orange or red as it cools. Blue, green
      and purple lava are made up. (Some volcanoes have blue flames from burning sulphur, but the
      lava itself is never blue.)
    </p>
  );
}
