/// <reference lib="webworker" />
import * as ort from 'onnxruntime-web/wasm';
import ortWasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { phonemize } from 'phonemizer';
import {
  isPiperConfig,
  lengthScale,
  normaliseLoudness,
  phonemeIds,
  speakerId,
} from './piper-phonemes';
import type { PiperConfig } from './piper-phonemes';
import { VOICE_CACHE } from './piper-messages';
import type { PiperRequest, PiperResponse, WorkerFile } from './piper-messages';

/**
 * Speaks with a Piper voice, off the page's thread (ADR 0007): turns a
 * sentence into phonemes with eSpeak NG, runs the voice's model with ONNX
 * Runtime's WebAssembly, and sends back the sound. A voice's files come from
 * the device's cache, or are fetched once from Hugging Face, checked against
 * their pinned SHA-256, and kept.
 */

declare const self: DedicatedWorkerGlobalScope;

ort.env.wasm.wasmPaths = { wasm: ortWasmUrl };
ort.env.wasm.numThreads = 1;

const post = (message: PiperResponse, transfer: Transferable[] = []) =>
  self.postMessage(message, transfer);

const hex = (buffer: ArrayBuffer) =>
  [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');

const fetching = new Map<string, Promise<ArrayBuffer>>();

/** A file from the device's cache, or fetched once and kept, however many ask for it at once. */
function readFile(file: WorkerFile, onProgress?: (received: number) => void): Promise<ArrayBuffer> {
  const known = fetching.get(file.url);
  if (known) return known;
  const reading = readOrFetch(file, onProgress).finally(() => fetching.delete(file.url));
  fetching.set(file.url, reading);
  return reading;
}

async function readOrFetch(
  file: WorkerFile,
  onProgress?: (received: number) => void,
): Promise<ArrayBuffer> {
  const cache = await caches.open(VOICE_CACHE);
  const cached = await cache.match(file.url);
  if (cached) return cached.arrayBuffer();
  // Anonymous: no cookies and no referrer go to Hugging Face, so it learns no more than that a voice was fetched.
  const response = await fetch(file.url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!response.ok || !response.body) throw new Error(`${file.url} answered ${response.status}`);
  const reader = response.body.getReader();
  const bytes = new Uint8Array(file.bytes);
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (received + value.byteLength > file.bytes)
      throw new Error(`${file.url} is bigger than its pin`);
    bytes.set(value, received);
    received += value.byteLength;
    onProgress?.(received);
  }
  if (received !== file.bytes)
    throw new Error(`${file.url} is ${received} bytes, not ${file.bytes}`);
  if (hex(await crypto.subtle.digest('SHA-256', bytes)) !== file.sha256) {
    throw new Error(`${file.url} doesn't match its pinned SHA-256`);
  }
  await cache.put(
    file.url,
    new Response(bytes, { headers: { 'content-type': 'application/octet-stream' } }),
  );
  return bytes.buffer;
}

interface LoadedVoice {
  url: string;
  session: ort.InferenceSession;
  config: PiperConfig;
}

let loaded: LoadedVoice | undefined;

async function loadVoice(model: WorkerFile, config: WorkerFile): Promise<LoadedVoice> {
  if (loaded?.url === model.url) return loaded;
  const [modelBytes, configBytes] = await Promise.all([readFile(model), readFile(config)]);
  const parsed: unknown = JSON.parse(new TextDecoder().decode(configBytes));
  if (!isPiperConfig(parsed)) throw new Error('not a Piper voice’s config');
  const previous = loaded;
  loaded = {
    url: model.url,
    session: await ort.InferenceSession.create(new Uint8Array(modelBytes)),
    config: parsed,
  };
  await previous?.session.release();
  return loaded;
}

/** Sentences asked for before this id were for a reading that has stopped, so are skipped. */
let skipBefore = 0;

async function speak(request: Extract<PiperRequest, { kind: 'speak' }>): Promise<void> {
  if (request.id < skipBefore) return;
  try {
    const { session, config } = await loadVoice(request.model, request.config);
    const ids = await phonemeIds(request.text, config, phonemize);
    const feeds: Record<string, ort.Tensor> = {
      input: new ort.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, ids.length]),
      input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(ids.length)]), [1]),
      scales: new ort.Tensor(
        'float32',
        Float32Array.from([
          config.inference.noise_scale,
          lengthScale(config, request.rate),
          config.inference.noise_w,
        ]),
        [3],
      ),
    };
    if (config.num_speakers > 1) {
      feeds['sid'] = new ort.Tensor(
        'int64',
        BigInt64Array.from([BigInt(speakerId(config, request.speaker))]),
        [1],
      );
    }
    const output = await session.run(feeds);
    const sound = output[session.outputNames[0]!]?.data;
    if (!(sound instanceof Float32Array)) throw new Error('the voice’s model made no sound');
    const samples = normaliseLoudness(sound);
    post({ kind: 'sound', id: request.id, samples, sampleRate: config.audio.sample_rate }, [
      samples.buffer,
    ]);
  } catch (error) {
    post({
      kind: 'failed',
      id: request.id,
      reason: error instanceof Error ? error.message : String(error),
    });
  }
}

async function download(request: Extract<PiperRequest, { kind: 'download' }>): Promise<void> {
  try {
    await readFile(request.config);
    await readFile(request.model, (received) =>
      post({ kind: 'progress', url: request.model.url, received }),
    );
    post({ kind: 'downloaded', url: request.model.url });
  } catch (error) {
    post({
      kind: 'download-failed',
      url: request.model.url,
      reason: error instanceof Error ? error.message : String(error),
    });
  }
}

/** Sentences are made one at a time, in the order asked, as a model can't run twice at once. */
let speaking: Promise<void> = Promise.resolve();

self.onmessage = ({ data }: MessageEvent<PiperRequest>) => {
  if (data.kind === 'speak') speaking = speaking.then(() => speak(data));
  else if (data.kind === 'stop') skipBefore = data.before;
  else void download(data);
};
