// @vitest-environment node
/**
 * AR privacy check (PRD §8.10.6, AR11; #90): the site never captures, stores or sends camera
 * frames or photos. The camera is used only by the system AR viewer (Quick Look, Scene Viewer) or
 * the browser's WebXR session, which never hands camera pictures to the page. The code review this
 * automates is written up in docs/ar-launcher.md, "Privacy code review".
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { sourceFiles, type SourceFile } from './source-files';

const files = sourceFiles();

/** Ways a web page could get at the camera, record it, or copy video into a picture. */
const CAMERA_APIS: [string, RegExp][] = [
  ['getUserMedia', /\bgetUserMedia\b/],
  ['getDisplayMedia', /\bgetDisplayMedia\b/],
  ['navigator.mediaDevices', /\bmediaDevices\b/],
  ['captureStream', /\bcaptureStream\b/],
  ['ImageCapture', /\bImageCapture\b/],
  ['MediaRecorder', /\bMediaRecorder\b/],
  ['MediaStream', /\bMediaStream\b/],
  ['RTCPeerConnection', /\bRTCPeerConnection\b/],
  ['a <video> element', /<video\b|createElement\(\s*['"]video['"]|HTMLVideoElement/],
  ['WebXR raw camera access', /camera-access/],
];

/** Ways a page could send something to a server. */
const UPLOAD_APIS: [string, RegExp][] = [
  ['navigator.sendBeacon', /\bsendBeacon\b/],
  ['XMLHttpRequest', /\bXMLHttpRequest\b/],
  ['WebSocket', /\bWebSocket\b/],
  ['EventSource', /\bEventSource\b/],
  ['FormData', /\bFormData\b/],
  ['a fetch with a method or body', /fetch\([^;]*\b(method|body)\s*:/s],
];

const hits = (patterns: [string, RegExp][], selected: SourceFile[] = files) =>
  selected.flatMap((file) =>
    patterns
      .filter(([, pattern]) => pattern.test(file.text))
      .map(([name]) => `${file.path}: ${name}`),
  );

describe('AR privacy (#90, §8.10.6)', () => {
  it('scans the app’s own source', () => {
    expect(files.length).toBeGreaterThan(50);
    expect(files.map((file) => file.path)).toContain('features/ar/ArPanel.tsx');
  });

  it('never touches the camera or copies video into a picture', () => {
    expect(hits(CAMERA_APIS)).toEqual([]);
  });

  it('never uploads anything', () => {
    expect(hits(UPLOAD_APIS)).toEqual([]);
  });

  it('only fetches the site’s own files', () => {
    const fetches = files.flatMap((file) =>
      [...file.text.matchAll(/\bfetch\(\s*([^)]{0,40})/g)].map((match) => ({
        file: file.path,
        argument: match[1]!,
      })),
    );
    for (const { file, argument } of fetches) {
      // The one exception: the read-aloud voice worker downloads a voice's model, pinned by size
      // and SHA-256 in piper-models.ts, from Hugging Face (ADR 0007). It sends nothing and never
      // sees the camera.
      if (file === 'lib/piper/piper-worker.ts' && argument.startsWith('file.url')) continue;
      expect(argument, file).toMatch(/^assetUrl\(/);
    }
  });

  it('keeps the AR code away from pictures and storage', () => {
    const ar = files.filter((file) => file.path.startsWith('features/ar/'));
    expect(ar.length).toBeGreaterThan(5);
    expect(
      hits(
        [
          ['toDataURL', /\btoDataURL\b/],
          ['toBlob', /\btoBlob\b/],
          ['drawImage', /\bdrawImage\b/],
          ['localStorage', /\blocalStorage\b/],
          ['indexedDB', /\bindexedDB\b/],
          ['a download link', /\bdownload\s*=/],
        ],
        ar,
      ),
    ).toEqual([]);
  });

  it('uses a model-viewer that never asks for the camera itself', () => {
    const lib = resolve('node_modules/@google/model-viewer/lib');
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return walk(path);
        return name.endsWith('.js') ? [path] : [];
      });
    const scanned = walk(lib).map((path) => ({
      path: path.slice(lib.length + 1),
      absolute: path,
      text: readFileSync(path, 'utf8'),
    }));
    expect(scanned.length).toBeGreaterThan(20);
    // model-viewer's createVideoTexture() plays a video file as a texture, never the camera, and
    // Dinoverse never calls it, so the <video> rule is left out here.
    const camera = CAMERA_APIS.filter(([name]) => name !== 'a <video> element');
    expect(hits([...camera, ...UPLOAD_APIS.slice(0, 4)], scanned)).toEqual([]);
    // WebXR is asked only for hit testing, the DOM overlay and light estimation.
    const renderer = readFileSync(join(lib, 'three-components/ARRenderer.js'), 'utf8');
    expect(renderer).toMatch(/optionalFeatures: \['hit-test', 'dom-overlay', 'light-estimation'\]/);
  });
});
