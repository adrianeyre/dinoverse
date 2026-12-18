/**
 * The Volcano's rock surface (V-M2): the generated heightfield as a mesh, with CC0 PBR rock
 * (colour, normal and roughness maps) blended with the setting's ground by slope and height, and
 * an optional snow cap.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  MeshStandardMaterial,
  RingGeometry,
  type Texture,
} from 'three';
import { EDGE_LEVEL, TEXTURE_TILE, WORLD_HALF_SIZE, type VolcanoSurface } from '../generator';

export function terrainGeometry(surface: VolcanoSurface): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(surface.positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(surface.normals, 3));
  geometry.setAttribute('uv', new BufferAttribute(surface.uvs, 2));
  geometry.setAttribute('aTerrainUv', new BufferAttribute(surface.uvs, 2));
  geometry.setAttribute('aRock', new BufferAttribute(surface.rock, 1));
  geometry.setIndex(new BufferAttribute(surface.indices, 1));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}

/**
 * The far ground: a flat ring round the generated land, just under its edge level, drawn with the
 * terrain material so the two meet without a visible seam.
 */
export function farGroundGeometry(): BufferGeometry {
  const geometry = new RingGeometry(WORLD_HALF_SIZE * 0.9, 700, 96, 4);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, EDGE_LEVEL - 0.03, 0);
  const positions = geometry.getAttribute('position');
  const uvs = new Float32Array(positions.count * 2);
  for (let i = 0; i < positions.count; i++) {
    uvs[i * 2] = positions.getX(i) / TEXTURE_TILE;
    uvs[i * 2 + 1] = positions.getZ(i) / TEXTURE_TILE;
  }
  geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
  geometry.setAttribute('aTerrainUv', new BufferAttribute(uvs, 2));
  geometry.setAttribute('aRock', new BufferAttribute(new Float32Array(positions.count), 1));
  return geometry;
}

export interface TerrainUniforms {
  uGround: { value: Color };
  /** 1 when the plain ground is snow (the icy setting). */
  uIcyGround: { value: number };
  /** 1 when the snow cap is on. */
  uSnow: { value: number };
  uSnowLine: { value: number };
  uSnowMap: { value: Texture | null };
}

const VERTEX_HEAD = /* glsl */ `
attribute float aRock;
attribute vec2 aTerrainUv;
varying float vRock;
varying float vUp;
varying float vWorldY;
varying vec2 vTerrainUv;
varying float vEdge;
`;

const FRAGMENT_HEAD = /* glsl */ `
uniform vec3 uGround;
uniform float uIcyGround;
uniform float uSnow;
uniform float uSnowLine;
uniform sampler2D uSnowMap;
varying float vRock;
varying float vUp;
varying float vWorldY;
varying vec2 vTerrainUv;
varying float vEdge;
`;

/** Replaces three.js's map lookup: rock on the Volcano and steep ground, the setting's ground elsewhere, snow above the snow line. */
const SURFACE_COLOUR = /* glsl */ `
#ifdef USE_MAP
  vec4 rockTexel = texture2D( map, vTerrainUv );
#else
  vec4 rockTexel = vec4( 0.25, 0.24, 0.23, 1.0 );
#endif
  vec4 snowTexel = texture2D( uSnowMap, vTerrainUv * 0.6 );
  float detail = dot( rockTexel.rgb, vec3( 0.299, 0.587, 0.114 ) );
  // Plain ground colour at the edge of the land, matching the far ground beyond it.
  vec3 groundColour = mix( uGround * mix( 0.55 + 1.1 * detail, 1.0, vEdge ), snowTexel.rgb * 1.05, uIcyGround );
  float steep = 1.0 - smoothstep( 0.72, 0.92, vUp );
  float rockAmount = clamp( max( vRock, steep * 0.85 ), 0.0, 1.0 );
  vec3 surfaceColour = mix( groundColour, rockTexel.rgb, rockAmount );
  float snowEdge = ( detail - 0.45 ) * 3.0;
  float snowAmount = uSnow
    * smoothstep( uSnowLine - 1.5, uSnowLine + 1.5, vWorldY + snowEdge )
    * smoothstep( 0.35, 0.7, vUp );
  surfaceColour = mix( surfaceColour, snowTexel.rgb * 1.05, snowAmount );
  diffuseColor.rgb *= surfaceColour;
`;

/** A standard PBR material with the blend above added to three.js's own shader. */
export function terrainMaterial(): { material: MeshStandardMaterial; uniforms: TerrainUniforms } {
  const uniforms: TerrainUniforms = {
    uGround: { value: new Color('#d9c38c') },
    uIcyGround: { value: 0 },
    uSnow: { value: 0 },
    uSnowLine: { value: 20 },
    uSnowMap: { value: null },
  };
  const material = new MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRock = aRock;
        vTerrainUv = aTerrainUv;
        vUp = normal.y;
        vec4 terrainWorld = modelMatrix * vec4( transformed, 1.0 );
        vWorldY = terrainWorld.y;
        vEdge = smoothstep( ${(WORLD_HALF_SIZE * 0.8).toFixed(1)}, ${(WORLD_HALF_SIZE * 0.98).toFixed(1)}, length( terrainWorld.xz ) );`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_HEAD}`)
      .replace('#include <map_fragment>', SURFACE_COLOUR)
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix( roughnessFactor, 0.55, snowAmount );`,
      );
  };
  // One compiled program for every Volcano: the blend only changes uniforms.
  material.customProgramCacheKey = () => 'dinoverse-volcano-terrain';
  return { material, uniforms };
}
