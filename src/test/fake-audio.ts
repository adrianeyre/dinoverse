/**
 * A fake Web Audio AudioContext and HTMLAudioElement for tests (jsdom has neither). Records
 * every node made, so tests can check what would be heard and how loud.
 */
import { vi } from 'vitest';
import { resetAudioForTests } from '../lib/audio/engine';
import { resetTapForTests } from '../lib/sounds';

export class FakeParam {
  value = 0;
  setValueAtTime(value: number) {
    this.value = value;
    return this;
  }
  linearRampToValueAtTime(value: number) {
    this.value = value;
    return this;
  }
  exponentialRampToValueAtTime(value: number) {
    this.value = value;
    return this;
  }
  setTargetAtTime(value: number) {
    this.value = value;
    return this;
  }
  cancelScheduledValues() {
    return this;
  }
}

export class FakeNode {
  connections: FakeNode[] = [];
  disconnected = false;
  connect<T extends FakeNode>(node: T): T {
    this.connections.push(node);
    return node;
  }
  disconnect() {
    this.disconnected = true;
  }
}

export class FakeGain extends FakeNode {
  gain = new FakeParam();
  /** The loudest value the gain was set or ramped to. */
  peak = 0;
  constructor() {
    super();
    const param = this.gain;
    const record = (value: number) => {
      this.peak = Math.max(this.peak, value);
    };
    for (const method of ['setValueAtTime', 'linearRampToValueAtTime'] as const) {
      const original = param[method].bind(param);
      param[method] = (value: number) => {
        record(value);
        return original(value);
      };
    }
  }
}

export class FakeOscillator extends FakeNode {
  type: OscillatorType = 'sine';
  frequency = new FakeParam();
  started: number | null = null;
  stopped: number | null = null;
  start(at = 0) {
    this.started = at;
  }
  stop(at = 0) {
    this.stopped = at;
  }
}

export class FakeBufferSource extends FakeNode {
  buffer: { duration: number } | null = null;
  loop = false;
  loopStart = 0;
  loopEnd = 0;
  started: { at: number; offset: number } | null = null;
  stopped: number | null = null;
  start(at = 0, offset = 0) {
    this.started = { at, offset };
  }
  stop(at = 0) {
    this.stopped = at;
  }
}

export class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  currentTime = 0;
  state: AudioContextState = 'running';
  destination = new FakeNode();
  gains: FakeGain[] = [];
  oscillators: FakeOscillator[] = [];
  sources: FakeBufferSource[] = [];
  /** Duration of every decoded buffer. */
  static bufferSeconds = 12;
  constructor() {
    FakeAudioContext.instances.push(this);
  }
  createGain() {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain;
  }
  createOscillator() {
    const oscillator = new FakeOscillator();
    this.oscillators.push(oscillator);
    return oscillator;
  }
  createBufferSource() {
    const source = new FakeBufferSource();
    this.sources.push(source);
    return source;
  }
  decodeAudioData() {
    return Promise.resolve({ duration: FakeAudioContext.bufferSeconds });
  }
  resume() {
    this.state = 'running';
    return Promise.resolve();
  }
  /** The master gain: the first gain made, connected straight to the speakers. */
  get master(): FakeGain {
    return this.gains.find((gain) => gain.connections.includes(this.destination))!;
  }
}

/** Installs the fake AudioContext and forgets any shared audio from earlier tests. */
export function installFakeAudioContext() {
  FakeAudioContext.instances = [];
  FakeAudioContext.bufferSeconds = 12;
  resetAudioForTests();
  resetTapForTests();
  vi.stubGlobal('AudioContext', FakeAudioContext);
  return {
    /** The shared context, once something has made it. */
    context: () => FakeAudioContext.instances[0],
  };
}

export class FakeAudioElement {
  static made: FakeAudioElement[] = [];
  src: string;
  volume = 1;
  paused = true;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(src: string) {
    this.src = src;
    FakeAudioElement.made.push(this);
  }
  play() {
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
  /** Pretends the clip played to the end. */
  end() {
    this.paused = true;
    this.onended?.();
  }
}

/** Installs a fake `Audio` constructor; returns the list of clips made. */
export function installFakeAudioElement() {
  FakeAudioElement.made = [];
  vi.stubGlobal('Audio', FakeAudioElement);
  return FakeAudioElement.made;
}
