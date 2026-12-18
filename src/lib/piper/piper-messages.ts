/** What the page and the Piper voice worker say to each other (ADR 0007). */

/** The Cache Storage cache a device keeps its downloaded voices in. */
export const VOICE_CACHE = 'dinoverse-voices';

/** A pinned file the worker fetches and checks. */
export interface WorkerFile {
  url: string;
  bytes: number;
  sha256: string;
}

export type PiperRequest =
  | {
      kind: 'speak';
      /** Increases with every request, so a stopped reading's sentences can be skipped. */
      id: number;
      model: WorkerFile;
      config: WorkerFile;
      /** A many-speaker model's speaker, e.g. VCTK's "p245". */
      speaker?: string | undefined;
      text: string;
      rate: number;
    }
  | { kind: 'download'; model: WorkerFile; config: WorkerFile }
  | { kind: 'stop'; before: number };

export type PiperResponse =
  | { kind: 'sound'; id: number; samples: Float32Array; sampleRate: number }
  | { kind: 'failed'; id: number; reason: string }
  | { kind: 'progress'; url: string; received: number }
  | { kind: 'downloaded'; url: string }
  | { kind: 'download-failed'; url: string; reason: string };
