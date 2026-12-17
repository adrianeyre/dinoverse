/**
 * The four settings by day and by night (V-M4): sky colours, ground, fog and light, the island's
 * animated sea, and the sky dome.
 */
import {
  BackSide,
  Color,
  DataTexture,
  LinearFilter,
  RedFormat,
  ShaderMaterial,
  UnsignedByteType,
  Vector3,
} from 'three';
import type { VolcanoSetting } from '../../../data/volcano-params';
import { SEA_LEVEL, WORLD_HALF_SIZE, type VolcanoField } from '../generator';

export interface Look {
  skyTop: string;
  skyHorizon: string;
  ground: string;
  /** Fog and the far ground fade into this. */
  fog: string;
  /** Hemisphere light: sky and ground colours, and strength. */
  hemisphere: [string, string, number];
  /** The sun or moon. */
  sun: { colour: string; intensity: number; position: [number, number, number] };
  /** The plain ground is snow. */
  icy: boolean;
  /** How strongly the lava lights the slopes. At night it is the main light. */
  lavaLight: number;
}

const DAY: Record<VolcanoSetting, Look> = {
  island: {
    skyTop: '#2f7fd6',
    skyHorizon: '#cde9f6',
    ground: '#e2cc94',
    fog: '#cfe7f2',
    hemisphere: ['#cfe8ff', '#b59c6a', 0.9],
    sun: { colour: '#fff1d6', intensity: 2.6, position: [60, 80, 40] },
    icy: false,
    lavaLight: 1,
  },
  jungle: {
    skyTop: '#4d8fc9',
    skyHorizon: '#dbe9cf',
    ground: '#54803a',
    fog: '#d3e3c6',
    hemisphere: ['#d8ecd0', '#4b5f2c', 0.85],
    sun: { colour: '#fff0cf', intensity: 2.3, position: [50, 70, 55] },
    icy: false,
    lavaLight: 1,
  },
  desert: {
    skyTop: '#4a92d8',
    skyHorizon: '#f2dcb4',
    ground: '#d6a465',
    fog: '#efd8b2',
    hemisphere: ['#fff1d8', '#b88653', 0.9],
    sun: { colour: '#fff0cc', intensity: 2.9, position: [70, 75, 30] },
    icy: false,
    lavaLight: 1,
  },
  icy: {
    skyTop: '#6ea6dc',
    skyHorizon: '#eef5fb',
    ground: '#eef4fa',
    fog: '#e6eff7',
    hemisphere: ['#e9f3ff', '#a9b9c9', 0.95],
    sun: { colour: '#f4f7ff', intensity: 2.2, position: [55, 50, 60] },
    icy: true,
    lavaLight: 1,
  },
};

/** At night the sky is dark, the moon is faint and the lava glow is the main light. */
function night(day: Look): Look {
  const darken = (hex: string, amount: number) =>
    `#${new Color(hex).lerp(new Color('#0a1226'), amount).getHexString()}`;
  return {
    ...day,
    skyTop: '#03060f',
    skyHorizon: '#182340',
    ground: darken(day.ground, 0.55),
    fog: '#121a30',
    hemisphere: ['#4a5a8c', '#1c1822', 0.85],
    sun: { colour: '#9fb4ff', intensity: 0.9, position: [45, 65, 25] },
    lavaLight: 4.5,
  };
}

export const lookFor = (setting: VolcanoSetting, isNight: boolean): Look =>
  isNight ? night(DAY[setting]) : DAY[setting];

/** A big dome with a gradient from the horizon to the top of the sky. */
export function skyMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new Color() },
      uHorizon: { value: new Color() },
      uSun: { value: new Vector3(0, 1, 0) },
      uSunColour: { value: new Color() },
      uSunSize: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = normalize( position );
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uSun;
      uniform vec3 uSunColour;
      uniform float uSunSize;
      varying vec3 vDirection;
      void main() {
        float up = max( vDirection.y, 0.0 );
        vec3 colour = mix( uHorizon, uTop, pow( up, 0.55 ) );
        float sun = max( dot( normalize( vDirection ), normalize( uSun ) ), 0.0 );
        colour += uSunColour * ( pow( sun, 900.0 ) * 3.0 + pow( sun, 12.0 ) * 0.18 ) * uSunSize;
        gl_FragColor = vec4( colour, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/** How deep the sea is over the land, as a small texture the water shader reads (for the shallows and surf). */
export function seaDepthTexture(field: VolcanoField, size = 96): DataTexture {
  const data = new Uint8Array(size * size);
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const x = -WORLD_HALF_SIZE + (col / (size - 1)) * WORLD_HALF_SIZE * 2;
      const z = -WORLD_HALF_SIZE + (row / (size - 1)) * WORLD_HALF_SIZE * 2;
      const depth = (SEA_LEVEL - field.heightAt(x, z)) / 3;
      data[row * size + col] = Math.round(Math.min(1, Math.max(0, depth)) * 255);
    }
  }
  const texture = new DataTexture(data, size, size, RedFormat, UnsignedByteType);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** The island's sea: gentle waves, clear shallows, surf at the shore and a sparkle of sunlight. */
export function waterMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    fog: true,
    uniforms: {
      uTime: { value: 0 },
      uDepth: { value: null },
      uHalfSize: { value: WORLD_HALF_SIZE },
      uShallow: { value: new Color('#43c6c9') },
      uDeep: { value: new Color('#0d5a8c') },
      uSun: { value: new Vector3(0.6, 0.8, 0.4).normalize() },
      uSunColour: { value: new Color('#fff1d6') },
      uLava: { value: new Color('#ff6a10') },
      uLavaGlow: { value: 0 },
      uLavaRadius: { value: 40 },
      uNight: { value: 0 },
      fogColor: { value: new Color() },
      fogNear: { value: 1 },
      fogFar: { value: 1000 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorld;
      #include <fog_pars_vertex>
      void main() {
        vec3 p = position;
        vec4 world = modelMatrix * vec4( p, 1.0 );
        world.y += sin( world.x * 0.12 + uTime * 0.8 ) * 0.06 + sin( world.z * 0.09 - uTime * 0.6 ) * 0.05;
        vWorld = world.xyz;
        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D uDepth;
      uniform float uHalfSize;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uSun;
      uniform vec3 uSunColour;
      uniform vec3 uLava;
      uniform float uLavaGlow;
      uniform float uLavaRadius;
      uniform float uNight;
      varying vec3 vWorld;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec2 uv = vWorld.xz / ( uHalfSize * 2.0 ) + 0.5;
        float inside = step( 0.0, uv.x ) * step( uv.x, 1.0 ) * step( 0.0, uv.y ) * step( uv.y, 1.0 );
        float depth = mix( 1.0, texture2D( uDepth, uv ).r, inside );
        // Deepen towards the edge of the generated land, so the open sea has no square edge.
        vec2 fromCentre = abs( uv - 0.5 ) * 2.0;
        depth = mix( depth, 1.0, smoothstep( 0.6, 0.95, max( fromCentre.x, fromCentre.y ) ) );
        // Ripples: a normal from two crossing sets of waves.
        float w1 = cos( vWorld.x * 0.9 + vWorld.z * 0.3 + uTime * 1.6 );
        float w2 = cos( vWorld.z * 1.1 - vWorld.x * 0.4 - uTime * 1.2 );
        vec3 normal = normalize( vec3( w1 * 0.08, 1.0, w2 * 0.08 ) );
        vec3 view = normalize( cameraPosition - vWorld );
        float fresnel = pow( 1.0 - max( dot( view, normal ), 0.0 ), 3.0 );
        vec3 colour = mix( uShallow, uDeep, smoothstep( 0.0, 0.7, depth ) );
        colour = mix( colour, vec3( 0.75, 0.88, 0.95 ), fresnel * 0.35 );
        float sparkle = pow( max( dot( reflect( -uSun, normal ), view ), 0.0 ), 120.0 );
        colour += uSunColour * sparkle * 0.9;
        // Surf where the sea meets the land, rolling in.
        float shore = 1.0 - smoothstep( 0.0, 0.12, depth );
        float surf = smoothstep( 0.6, 1.0, sin( depth * 70.0 - uTime * 2.0 ) ) * ( 1.0 - smoothstep( 0.0, 0.3, depth ) );
        colour = mix( colour, vec3( 0.95 ), clamp( shore * 0.8 + surf * 0.5, 0.0, 1.0 ) );
        colour *= mix( 1.0, 0.18, uNight );
        // The lava's glow reflected near the Volcano.
        float glow = exp( -length( vWorld.xz ) / uLavaRadius ) * uLavaGlow;
        colour += uLava * glow;
        gl_FragColor = vec4( colour, mix( 0.88, 0.97, smoothstep( 0.0, 0.4, depth ) ) );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
}
