import type { Material, Mesh, Object3D, Texture } from 'three';

const isTexture = (value: unknown): value is Texture =>
  typeof value === 'object' && value !== null && (value as Texture).isTexture === true;

function disposeMaterial(material: Material) {
  for (const value of Object.values(material)) {
    if (isTexture(value)) value.dispose();
  }
  material.dispose();
}

/** Frees the GPU memory held by an object tree's geometries, materials and textures. */
export function disposeObject(root: Object3D) {
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.filter(Boolean).forEach(disposeMaterial);
  });
}

const holders = new Map<string, number>();

/**
 * Marks a cached model as in use and returns its release function. Freeing waits a tick and is
 * skipped if the model was taken again meanwhile: React StrictMode (and a Suspense remount)
 * unmounts and remounts straight away, and freeing then would clear the cache, so the model would
 * download again on every mount, for ever.
 */
export function holdModel(url: string, free: () => void): () => void {
  holders.set(url, (holders.get(url) ?? 0) + 1);
  return () => {
    holders.set(url, (holders.get(url) ?? 1) - 1);
    setTimeout(() => {
      if (holders.get(url)) return;
      holders.delete(url);
      free();
    }, 0);
  };
}
