/**
 * Renders one Creature model for its card thumbnail (PRD §11.2). Loaded by
 * scripts/generate-thumbnails.ts in headless Chromium; `?model=` is a path under public/.
 * Lighting and backdrop match the 3D viewer so cards look like the real thing.
 */
import {
  ACESFilmicToneMapping,
  AmbientLight,
  Box3,
  Color,
  DirectionalLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const WIDTH = 960;
const HEIGHT = 540;

declare global {
  interface Window {
    thumbnailDone?: boolean;
    thumbnailError?: string;
    /** The finished thumbnail as a WebP data URL, half size (480 × 270). */
    thumbnailWebp?: string;
  }
}

async function main() {
  const model = new URLSearchParams(location.search).get('model');
  if (!model) throw new Error('Missing ?model=');
  const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(WIDTH, HEIGHT);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  document.body.appendChild(renderer.domElement);

  const scene = new Scene();
  scene.background = new Color('#e9ecdc');
  scene.add(new AmbientLight('#ffffff', 1.1));
  const sun = new DirectionalLight('#fff4e0', 2.4);
  sun.castShadow = true;
  scene.add(sun);
  const fill = new DirectionalLight('#cfe6f2', 0.8);
  scene.add(fill);

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(`/${model}`);
  const object = gltf.scene;
  object.traverse((child) => {
    const mesh = child as Mesh;
    if (mesh.isMesh) mesh.castShadow = true;
  });
  scene.add(object);

  const box = new Box3().setFromObject(object);
  const size = box.getSize(new Vector3());
  const center = box.getCenter(new Vector3());
  const longest = Math.max(size.x, size.y, size.z);

  const ground = new Mesh(
    new PlaneGeometry(longest * 20, longest * 20),
    new MeshStandardMaterial({ color: '#e3cf9f', roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = box.min.y;
  ground.receiveShadow = true;
  scene.add(ground);

  sun.position.copy(center).add(new Vector3(longest, longest * 1.5, longest));
  sun.target.position.copy(center);
  scene.add(sun.target);
  const shadow = sun.shadow.camera;
  shadow.left = shadow.bottom = -longest;
  shadow.right = shadow.top = longest;
  shadow.far = longest * 6;
  sun.shadow.mapSize.set(2048, 2048);
  fill.position.copy(center).add(new Vector3(-longest, longest * 0.5, -longest));

  // A three-quarter view from the left-front, head towards the right of the picture.
  const camera = new PerspectiveCamera(30, WIDTH / HEIGHT, longest / 100, longest * 20);
  const direction = new Vector3(-1, 0.32, 0.35).normalize();
  const fov = (camera.fov * Math.PI) / 180;
  const fitHeight = size.y / 2 / Math.tan(fov / 2);
  const fitWidth = Math.max(size.x, size.z) / 2 / (Math.tan(fov / 2) * camera.aspect);
  const distance = Math.max(fitHeight, fitWidth) * 1.25;
  camera.position.copy(center).add(direction.multiplyScalar(distance));
  camera.lookAt(center);

  renderer.render(scene, camera);
  const small = document.createElement('canvas');
  small.width = WIDTH / 2;
  small.height = HEIGHT / 2;
  const context = small.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(renderer.domElement, 0, 0, small.width, small.height);
  window.thumbnailWebp = small.toDataURL('image/webp', 0.82);
  window.thumbnailDone = true;
}

main().catch((error: unknown) => {
  window.thumbnailError = String(error);
});
