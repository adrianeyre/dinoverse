/* eslint-disable react-hooks/immutability -- three.js objects (uniforms, lights, buffers) are
   mutable by design and are updated in place each frame, outside React's render. */
/**
 * The setting's props (V-M4): CC0 low-poly trees, ferns, cacti, rocks and ice, drawn with
 * instancing. Only the chosen setting's files are loaded, and only when it is chosen; they are
 * freed when the setting changes or the page is left.
 */
import { Suspense, useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import {
  Color,
  Euler,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  type Material,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
} from 'three';
import { assetUrl } from '../../../data';
import { disposeObject, holdModel } from '../../viewer/dispose';
import type { PropKind, PropPlacement } from '../props-layout';

const propUrl = (kind: PropKind) => assetUrl(`models/volcano/${kind}.glb`);

/** How the restyled props are tinted at night, so they sit in the dark rather than glow. */
const NIGHT_TINT = new Color('#5a6688');

function PropKindMeshes({
  kind,
  placements,
  shadows,
  night,
}: {
  kind: PropKind;
  placements: PropPlacement[];
  shadows: boolean;
  night: boolean;
}) {
  const url = propUrl(kind);
  // No Draco: drei would fetch its decoder from a Google CDN (ADR 0004).
  const { scene } = useGLTF(url, false, true);

  useEffect(
    () =>
      holdModel(url, () => {
        disposeObject(scene);
        useGLTF.clear(url);
      }),
    [scene, url],
  );

  // One InstancedMesh for each mesh in the prop, sharing the file's geometry and materials.
  const meshes = useMemo(() => {
    scene.updateMatrixWorld(true);
    const parts: { mesh: Mesh; local: Matrix4 }[] = [];
    scene.traverse((object: Object3D) => {
      const mesh = object as Mesh;
      if (mesh.isMesh) parts.push({ mesh, local: mesh.matrixWorld.clone() });
    });
    const placementMatrix = new Matrix4();
    const rotation = new Quaternion();
    return parts.map(({ mesh, local }) => {
      const instanced = new InstancedMesh(mesh.geometry, mesh.material, placements.length);
      placements.forEach((placement, i) => {
        rotation.setFromEuler(new Euler(0, placement.rotation, 0));
        placementMatrix.compose(
          // Sunk a touch, so a trunk on a gentle slope has no gap under its downhill side.
          new Vector3(placement.x, placement.y - placement.scale * 0.04, placement.z),
          rotation,
          new Vector3(placement.scale, placement.scale, placement.scale),
        );
        instanced.setMatrixAt(i, placementMatrix.clone().multiply(local));
      });
      instanced.instanceMatrix.needsUpdate = true;
      instanced.computeBoundingSphere();
      return instanced;
    });
  }, [scene, placements]);

  // The meshes share the file's geometry and materials, which holdModel frees; only the instance
  // buffers belong to these.
  useEffect(
    () => () => {
      for (const mesh of meshes) mesh.dispose();
    },
    [meshes],
  );

  useEffect(() => {
    for (const mesh of meshes) {
      mesh.castShadow = shadows;
      mesh.receiveShadow = shadows;
      const materials: Material[] = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials) {
        const standard = material as MeshStandardMaterial;
        if (!standard.color) continue;
        standard.userData.dayColour ??= standard.color.clone();
        const day = standard.userData.dayColour as Color;
        standard.color.copy(night ? day.clone().multiply(NIGHT_TINT) : day);
      }
    }
  }, [meshes, shadows, night]);

  return (
    <>
      {meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  );
}

export function SettingProps({
  placements,
  shadows,
  night,
}: {
  placements: PropPlacement[];
  shadows: boolean;
  night: boolean;
}) {
  const byKind = useMemo(() => {
    const groups = new Map<PropKind, PropPlacement[]>();
    for (const placement of placements) {
      groups.set(placement.kind, [...(groups.get(placement.kind) ?? []), placement]);
    }
    return [...groups];
  }, [placements]);
  return (
    <>
      {byKind.map(([kind, list]) => (
        // Each kind loads on its own, so the Volcano never waits for its trees.
        <Suspense key={kind} fallback={null}>
          <PropKindMeshes kind={kind} placements={list} shadows={shadows} night={night} />
        </Suspense>
      ))}
    </>
  );
}
