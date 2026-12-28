/**
 * Natural ground, drawn: turf, dry grass, bare earth, stones and trodden paths that meet softly, rock where it is too steep for earth to lie, sand by a
 * sea, and all of it dark in the rain. What lies where is data (`createNaturalCover`); it is laid by the place in the world, so any mesh takes the material,
 * and one that carries colours is tinted by them.
 *
 * ```js
 * import { createNaturalGround } from 'roamwright/rendering/land/natural-ground.js';
 *
 * const { material, paint } = createNaturalGround({
 *   country: 'meadow',
 *   span: 300, // metres of it that are painted finely
 *   ways: [{ line: [[-60, 0], [0, 8], [60, 2]] }],
 * });
 * await paint(); // in a worker, if it is given some
 * ```
 *
 * `createWorld` lays its land with it (`land: { country, areas, ways }`), and `growGrass` plants it with grass.
 *
 * @level matter
 * @need a meadow, a steppe, a lawn or waste ground with paths trodden over it, near by and from the air
 * @module
 */
import * as THREE from 'three';
import { createNaturalCover, paintNaturalCover } from '../../geometry/land/natural-cover.js';
import { groundGritGLSL } from './ground-grit.js';
import { createLandMaterial } from './land-material.js';
import { landscapeGrainGLSL } from './landscape-grain.js';
import { defaultGrainTexture } from './paved-ground.js';
import { farRockGLSL, groundBumpGLSL, rockLeanGLSL } from './terrain-rock.js';

const TONES = ['grass', 'straw', 'earth', 'stones', 'rock', 'sand'], // in their places in the shader's list
  NO_SEA = -1e6,
  FINE = 0.45, // metres a texel of the map may cover, so that a path a metre wide has its edges
  LEAST = 256, // texels along a side
  BANDS = 4, // that share the painting, a power of two as the texels are
  MOST = { page: 1024, worker: 2048 }; // and at the most: a page that has no worker would stand still over more

const texelsFor = (span, most) => Math.min(most, Math.max(LEAST, 2 ** Math.ceil(Math.log2(span / FINE))));

// The map by several workers, each a band of it; one that fell leaves its own to the page.
async function paintShared(job, workers) {
  const { texels } = job,
    map = new Uint8Array(texels * texels * 4);
  await Promise.all(
    Array.from({ length: BANDS }, async (_, i) => {
      const band = { ...job, rows: [(i * texels) / BANDS, ((i + 1) * texels) / BANDS] };
      map.set(await workers.run('natural cover', band).catch(() => paintNaturalCover(band)), band.rows[0] * texels * 4);
    }),
  );
  return map;
}

const LOOK = /* glsl */ `#include <color_fragment>
{
  vec3 middling, broad, up = normalize(vUpright);
  vec3 grained = landscapeGrain(uGrain, vGround.xz, middling, broad);
  vec3 close = texture2D(uGrain, vGround.xz * 0.59 + middling.rg * 0.06).rgb;
  float far = length(vViewPosition), near = 1.0 - smoothstep(6.0, 40.0, far), local = 1.0 - smoothstep(35.0, 165.0, far);
  vec4 cover = texture2D(uCover, (vGround.xz - uCoverAt.xy) / uCoverAt.z + 0.5); // dry, damp, stony, worn
  float lump = middling.r + broad.r - 1.38, crumb = (close.r - 0.69) * near;
  float plants = smoothstep(0.32, 0.71, texture2D(uGrain, vGround.xz * vec2(0.47, 0.63) + broad.rg * 0.2).r);
  float straw = smoothstep(0.2, 0.8, cover.r - 0.4 * cover.g + lump * 0.7);
  // an edge is ragged by the ground's own grain, and what is wholly grown or wholly worn stays so
  float worn = smoothstep(0.36, 0.62, cover.a + (lump * 0.9 + crumb * 0.7) * smoothstep(0.0, 0.3, cover.a));
  float gaps = (1.0 - plants) * smoothstep(0.4, 1.1, cover.r + 0.6 * cover.b) * 0.7; // soil shows between the bunches of a dry country
  float bare = max(worn, gaps);
  float stony = smoothstep(0.35, 0.75, cover.b + lump * 0.8 + crumb);
  vec3 turf = mix(uTones[0], uTones[1], straw) * mix(vec3(1.0), vec3(0.8, 0.94, 0.7), cover.g * (1.0 - straw));
  turf *= mix(vec3(1.0), mix(vec3(0.72, 0.79, 0.69), vec3(1.18, 1.12, 0.94), plants), 0.6 * local);
  vec3 soil = mix(uTones[2], uTones[3], stony);
  float shore = 1.0 - smoothstep(uShore + 0.6, uShore + 2.2, vGround.y + lump * 1.5);
  soil = mix(soil, uTones[5], shore);
  bare = max(bare, shore);
  float underfoot = (1.0 - smoothstep(9.0, 30.0, far)) * bare;
  soil *= 1.0 + underfoot * groundGrit(uGrain, vGround.xz, clamp(stony + 0.2, 0.0, 1.0), gritSun());
  vec3 ground = mix(turf, soil, bare) * grained * mix(vec3(1.0), close * 1.45, near * (1.0 - 0.6 * bare));
  // every part of the turf's relief is told from its own mean: a path's edge is then a low lip and not a step
  gTH = 0.5 + ((dot(close, vec3(0.3)) - 0.62) * 0.45 * near + dot(middling, vec3(0.2)) - 0.41 + (plants - 0.5) * 0.1 * local + 0.05) * (1.0 - bare)
      + (stony * 0.35 + 0.15) * (close.r - 0.69) * near * bare;
  float steep = rockShare(up.y, 0.54, 0.78, (middling.g + broad.g - 1.42) * 0.6).x;
  if (steep > 0.003) {
    vec4 rock = terrainRock(uGrain, vGround, up, vec3(0.6), vec3(1.0), vec3(1.0, 0.72, 0.5), vec3(1.1, 1.06, 0.98));
    ground = mix(ground, rock.rgb * uTones[4] * 1.6, steep);
    gTH = mix(gTH, rock.a, steep);
    gRockLean *= steep;
  }
  diffuseColor.rgb *= ground * (1.0 - 0.38 * uDamp);
}`;

/**
 * @param {object} [options]
 * @param {keyof typeof import('../../geometry/land/natural-cover.js').COUNTRIES} [options.country='meadow'] `meadow`, `steppe`, `lawn`, `heath` or `waste`.
 * @param {object[]} [options.areas] Rows of `AREA_FIELDS`: what is damp, dry, stony or worn.
 * @param {object[]} [options.ways] Rows of `WAY_FIELDS`: paths trodden over it.
 * @param {object} [options.tones] Colours of its soil over the country's, sRGB hex.
 * @param {number} [options.seed=0]
 * @param {number} [options.span=600] Metres along a side of the square that is painted; beyond it the ground goes on as it is at its edge.
 * @param {number[]} [options.middle=[0, 0]] The middle of that square, `[x, z]`.
 * @param {number} [options.texels] Of the map along a side: how fine a path can be is `span / texels`; what the span asks for unless given.
 * @param {number | null} [options.sea=null] The height of a sea, metres, whose shore is of sand.
 * @param {THREE.Texture} [options.grain] The grain of the soil; the engine's own unless given.
 * @param {{ uDamp?: { value: number } }} [options.uniforms] Of the world's surfaces (`createBuildingStuffs`): how wet it is.
 * @param {{ pooled: () => boolean, run: Function } | null} [options.workers=null] A pool that knows the job `'natural cover'` (`createWorldWorkers`).
 * @returns {{ material: THREE.MeshStandardMaterial, cover: () => object, paint: (worn?: object[]) => Promise<void>, dispose: () => void }} `paint` lays
 *   the map, with more `areas` over the others where a world has since built or trodden; `cover()` is what now lies there (`createNaturalCover`).
 */
export function createNaturalGround({
  country = 'meadow',
  areas = [],
  ways = [],
  tones = {},
  seed = 0,
  span = 600,
  middle = [0, 0],
  texels,
  sea = null,
  grain = defaultGrainTexture(),
  uniforms = {},
  workers = null,
} = {}) {
  let data = { country, areas, ways, tones, seed },
    cover = createNaturalCover(data),
    asked = 0;
  const map = new THREE.DataTexture(
    Uint8Array.from(cover.at(...middle, []), share => share * 255),
    1,
    1,
  ); // one tone until it is painted
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  const material = createLandMaterial({
    parameters: { roughness: 0.96 },
    uniforms: [
      {
        uGrain: { value: grain },
        uCover: { value: map },
        uCoverAt: { value: new THREE.Vector3(...middle, span) },
        uTones: { value: TONES.map(name => new THREE.Color(cover.tones[name])) },
        uShore: { value: sea ?? NO_SEA },
        uDamp: uniforms.uDamp ?? { value: 0 },
      },
    ],
    vertex: {
      common: '#include <common>\nvarying vec3 vGround, vUpright;',
      begin_vertex:
        '#include <begin_vertex>\nvGround = (modelMatrix * vec4(position, 1.0)).xyz; vUpright = mat3(modelMatrix) * objectNormal;',
    },
    fragment: {
      common: `#include <common>\n${landscapeGrainGLSL}\n${farRockGLSL}\n${groundGritGLSL}
varying vec3 vGround, vUpright; uniform sampler2D uGrain, uCover; uniform vec3 uCoverAt, uTones[6]; uniform float uShore, uDamp; float gTH = 0.5;`,
      color_fragment: LOOK,
      normal_fragment_maps: `#include <normal_fragment_maps>\n${rockLeanGLSL}\n${groundBumpGLSL}`,
    },
    cacheKey: 'natural-ground',
  });
  async function paint(worn = []) {
    const own = ++asked;
    data = { ...data, areas: [...areas, ...worn] };
    cover = createNaturalCover(data);
    const isPooled = !!workers?.pooled(),
      side = texels ?? texelsFor(span, isPooled ? MOST.worker : MOST.page),
      job = { cover: data, span, middle, texels: side },
      bytes = isPooled ? await paintShared(job, workers) : paintNaturalCover(job);
    if (own !== asked) return; // painted anew meanwhile
    map.dispose(); // it was another size
    map.image = { data: bytes, width: side, height: side };
    map.generateMipmaps = true;
    map.needsUpdate = true;
  }
  return {
    material,
    cover: () => cover,
    paint,
    dispose() {
      map.dispose();
      material.dispose();
    },
  };
}
