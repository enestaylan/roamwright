/**
 * Draped ground-patch material and mesh binder: compiles the procedural surface shader for trodden
 * earth (scuffs, hoof/foot prints, wandering wheel ruts, flat dung), dried cracked clay plates,
 * pooled stains and forest-floor leaf/needle litter, and meshes gathered patches together with
 * instanced loose stones and droppings.
 * @module
 */

import * as THREE from 'three';
import { buildDrapePebbleGeometry, createGroundPatchData, drapeGroundPatch } from '../geometry/ground-drape.js';
import { TRS as defaultTransform } from '../geometry/primitives.js';
import { createNoise } from '../math/noise.js';
import { cellPointGLSL as CELL_POINT_GLSL, crustGLSL as CRUST_GLSL } from './crust.js';
import { defaultGrainTexture } from './paved-ground.js';
import { terrainReliefGLSL } from './terrain-rock.js';

const DEFAULT_GROUND_BUMP = 'normal = terrainReliefNormal(vViewPosition, normal, gTH, 7.0, vec2(8.0, 46.0));';
const ALL_KINDS = 15; // bitmask of patch kinds: 1 trodden, 2 cracked, 4 stain, 8 litter

let fallbackFbm = null;
const defaultFbm = () => (fallbackFbm ??= createNoise().fbm);

const PRINT_AT_GLSL = /* glsl */ `
      // A print at most one to a cell, size metres across, where the cell's draw is under press: (how deep its hollow, how high its front wall).
      vec2 printAt(vec2 p, float size, float salt, float press) {
        vec2 q = p / size, ci = floor(q), cf = fract(q), pick = cellPoint(ci + salt), more = cellPoint(ci + salt + 113.0);
        if (more.x > press) return vec2(0.0);
        float turn = pick.x * 6.2832, big = 0.75 + 0.5 * more.y;
        vec2 d = (cf - 0.3 - 0.4 * pick) / big; d = vec2(d.x * cos(turn) - d.y * sin(turn), d.x * sin(turn) + d.y * cos(turn)); d.y *= 0.85 + 0.3 * pick.y;
        float r = length(d), front = smoothstep(-0.04, 0.1, d.y);
        return vec2((1.0 - smoothstep(0.08, 0.14, r)) * (0.55 + 0.45 * front), smoothstep(0.1, 0.15, r) * (1.0 - smoothstep(0.15, 0.22, r)) * front);
      }`;

/**
 * Build the fragment shader snippet for a specific bitmask of ground-patch kinds
 * (`1 = trodden`, `2 = cracked`, `4 = stain`, `8 = litter`). Specialising per mesh drops dead
 * Voronoi/print/needle branches from shaders that never draw them, while distance guards and
 * explicit mip selection (`textureLod`) skip sub-pixel work and anisotropic taps on procedural noise.
 *
 * @param {number} [kinds=15] - Bitmask of kinds present in the mesh (`1..15`).
 * @returns {string} GLSL snippet injected into `#include <color_fragment>`.
 */
function buildGroundDrapeFragment(kinds = ALL_KINDS) {
  const hasTrod = !!(kinds & 1);
  const hasDry = !!(kinds & 2);
  const hasSoak = !!(kinds & 4);
  const hasLeaf = !!(kinds & 8);
  let body = /* glsl */ `
      vec2 p = vWP.xz;
      float px = length(fwidth(p));                                  // metres a pixel spans here
      if (diffuseColor.a <= 0.001) discard;
      float logTex = log2(max(px * float(textureSize(uGrain, 0).x), 1e-4));
      float pKind = vLook.x, pOut = vLook.y, pRuts = vLook.z;
      float g1 = grainL(p / 9.0, -3.17), g2 = grainL(p * 0.0187 + 0.37, -5.74);
      float fineSeen = 1.0 - smoothstep(0.02, 0.06, px);
      float g0 = fineSeen > 0.001 ? grainL(p * 0.59 + 0.21, -0.76) : 0.5;
      // the rim: thinned out in clumps that follow the ground's own grain, so it breaks up into the land instead of ending on a line
      if (diffuseColor.a < 0.999) {
        float clump = 0.4 * g2 + 0.3 * grainL(p * 0.11 + 0.53, -3.18) + 0.2 * g1 + 0.1 * mix(0.5, g0, fineSeen);
        diffuseColor.a = smoothstep(clump * 0.75, clump * 0.75 + 0.2 + px * 0.3, diffuseColor.a);
        if (diffuseColor.a < 0.004) discard;
      }
      float g3 = grainL(p * 0.0026 + 0.11, -8.59);
      float soak = ${hasSoak ? 'step(1.5, pKind) - step(2.5, pKind)' : '0.0'};
      // colour that varies inside a patch at three scales: paces, a stride, a hand
      diffuseColor.rgb *= (0.86 + 0.28 * g2) * (0.93 + 0.14 * g3) * mix(1.0, 0.84 + 0.32 * g0, fineSeen * (1.0 - 0.6 * soak));
      gTH = (g0 * fineSeen * 0.5 + g1 * 0.3) * (1.0 - soak);`;
  if (hasTrod) {
    body += /* glsl */ `
      if (pKind < 0.5) {
        float inner = 1.0 - smoothstep(0.45, 0.8, pOut), bank = smoothstep(0.42, 0.62, pOut) * (1.0 - smoothstep(0.78, 0.95, pOut));
        diffuseColor.rgb *= mix(1.06, 0.92, inner) + 0.05 * bank;      // packed dark where the feet went, loose and paler where it was kicked up
        float midSeen = 1.0 - smoothstep(0.06, 0.25, px);
        vec2 ax = vec2(cos(vLook.w), sin(vLook.w)), across = vec2(-ax.y, ax.x);
        if (midSeen > 0.001) {
          // scuffs: streaks dragged across the ground along the way the column went, and some across it
          float sA = grainL(vec2(dot(p, ax) * 0.045, dot(p, across) * 0.8) + 0.13, -1.6);
          float sB = grainL(vec2(dot(p, across) * 0.06, dot(p, ax) * 0.7) + 0.61, -1.6);
          float scuff = (smoothstep(0.62, 0.85, sA) + 0.6 * smoothstep(0.66, 0.9, sB)) * midSeen;
          diffuseColor.rgb *= 1.0 - 0.12 * scuff * inner + 0.05 * scuff * (1.0 - inner);
          gTH -= scuff * 0.25;
          // hoof and foot prints, thick where the press was and few at its edges: two scatters on grids that share no lines
          float printSeen = 1.0 - smoothstep(0.025, 0.07, px);
          if (printSeen > 0.001 && inner > 0.001) {
            float press = inner * smoothstep(0.25, 0.75, grainL(p * 0.061 + 0.29, -4.04) * 0.7 + 0.3 * g1);
            vec2 pr = printAt(p, 0.47, 0.0, press) + printAt(p * mat2(0.8, 0.6, -0.6, 0.8), 0.61, 31.0, press * 0.7);
            diffuseColor.rgb *= 1.0 - (0.15 * pr.x - 0.05 * pr.y) * printSeen;
            gTH += (pr.y * 0.45 - pr.x * 0.8) * printSeen;
          }
          // droppings trodden flat into the dust, darker spots a hand across
          if (inner > 0.001) {
            vec2 dq = p / 1.9, dc = floor(dq); vec2 dp = cellPoint(dc + 17.0);
            float dung = (1.0 - smoothstep(0.05, 0.09, length(fract(dq) - 0.3 - 0.4 * dp))) * step(dp.x, 0.12) * inner * midSeen;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.16, 0.1), dung * 0.6);
          }
        }
        // wheel ruts along a track: pairs an axle apart, wandering, each pair fading in and out along its length
        if (pRuts > 0.01 && inner > 0.001) {
          float rutFade = 1.0 - smoothstep(0.12, 0.4, px);
          if (rutFade > 0.001 || midSeen > 0.001) {
            float alongM = dot(p, ax), acrossM = dot(p, across) + (grainL(vec2(alongM * 0.004, 0.31), -7.97) - 0.5) * 3.0;
            float lane = floor(acrossM / 5.3), inLane = acrossM - lane * 5.3;
            float shown = smoothstep(0.35, 0.6, grainL(vec2(alongM * 0.007, lane * 0.37 + 0.2), -7.16)) * pRuts * inner;
            float w = 0.16 + px * 0.6, rut = (1.0 - smoothstep(w * 0.4, w, abs(inLane - 1.6))) + (1.0 - smoothstep(w * 0.4, w, abs(inLane - 3.3)));
            float ridge = (1.0 - smoothstep(0.0, 0.5, abs(inLane - 2.45))) * 0.4;
            rut *= shown * rutFade;
            diffuseColor.rgb *= 1.0 - 0.2 * rut + 0.04 * ridge * shown;
            gTH += (ridge * shown * 0.3 - rut * 1.1) * midSeen;
          }
        }
      }`;
  }
  if (hasDry) {
    body += /* glsl */ `
      if (pKind > 0.5 && pKind < 1.5 && px * 0.8 < 0.85) {           // a crust dried into plates, their edges curled up and paler
        vec3 cr = crustCracks(p * 0.8, (vec2(g1, grainL(p / 9.0 + 0.5, -3.17)) - 0.5) * 1.6 + (g0 - 0.5) * 0.4);
        float fine = fineSeen > 0.001 ? grainL(p * 3.1 + 0.7, 1.63) * fineSeen : 0.0;
        diffuseColor.rgb *= 1.0 - 0.3 * cr.x - 0.14 * cr.z + 0.08 * cr.y - 0.05 * fine;
        gTH += cr.y * 0.6 - cr.x * 1.2 - cr.z * 0.5;
      }`;
  }
  if (hasSoak) {
    body += /* glsl */ `
      if (pKind > 1.5 && pKind < 2.5) {                              // soaked in: darkest where it pooled, in blots, flecked past its edge
        diffuseColor.rgb *= mix(1.12, 0.82, smoothstep(0.3, 0.9, diffuseColor.a * (0.6 + 0.6 * g1)));
        pRough = -0.25 * diffuseColor.a * (1.0 - pOut);
      }`;
  }
  if (hasLeaf) {
    body += /* glsl */ `
      if (pKind > 2.5 && px < 0.03) {                                // fallen needles and twigs, every way, rust and grey on the dark mould
        vec2 q = p / 0.16, ci = floor(q), cf = fract(q); vec2 pick = cellPoint(ci + 41.0);
        vec2 dir = vec2(cos(pick.x * 6.2832), sin(pick.x * 6.2832)), o = cf - 0.5;
        float t = clamp(dot(o, dir), -0.42, 0.42), needle = 1.0 - smoothstep(0.03, 0.07, length(o - dir * t));
        needle *= step(0.25, pick.y) * (1.0 - smoothstep(0.012, 0.03, px));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.42, 0.27, 0.15), vec3(0.36, 0.33, 0.27), pick.y), needle * 0.7);
        gTH += needle * 0.4;
      }`;
  }
  return body;
}

/**
 * Fragment shader snippet injected into `#include <color_fragment>` by {@link createGroundDrapeMaterial}
 * to evaluate rim breakup, mottling, trodden scuffs/prints/ruts, drying crust cracks, liquid stains
 * and fallen needle litter.
 */
export const GROUND_DRAPE_FRAGMENT = buildGroundDrapeFragment(ALL_KINDS);

function patchKindMask(looks) {
  let mask = 0;
  for (let i = 0; i < looks.length; i += 4) {
    const kind = Math.round(looks[i]);
    if (kind >= 0 && kind <= 3) mask |= 1 << kind;
  }
  return mask || ALL_KINDS;
}

/**
 * Create the transparent, polygon-offset `MeshLambertMaterial` used to render draped ground
 * patches. Matte earth patches do not need GGX specular or IBL multiscattering; Lambert preserves
 * directional/hemisphere lighting, shadows, relief normals, cloud shadows, sky occlusion and fog
 * at a fraction of the fragment cost.
 *
 * @param {object} [options]
 * @param {THREE.Texture | (() => THREE.Texture)} [options.grainTexture] - Ground detail grain texture or lazy getter.
 * @param {{ value: number }} [options.uDamp] - Shared rain dampness uniform (`0..1`).
 * @param {Record<string, { value: unknown }>} [options.cloudUniforms] - Extra cloud-shadow uniforms merged on compile.
 * @param {string} [options.cloudShadePars=''] - GLSL declarations for `cloudShade(vec2)` when used by `groundWeather`.
 * @param {string} [options.groundBumpPars=terrainReliefGLSL] - GLSL declarations for relief normal perturbation.
 * @param {string} [options.groundBump] - GLSL snippet injected into `#include <normal_fragment_maps>`.
 * @param {string} [options.groundWeather=''] - GLSL snippet injected into `#include <emissivemap_fragment>`.
 * @param {((shader: object) => void) | null} [options.patchShader=null] - Optional post-patch hook (e.g. sky occlusion).
 * @param {string} [options.cacheKey='ground-patch'] - `customProgramCacheKey` value.
 * @param {number} [options.roughness=0.95] - Base surface roughness passed to shared weather snippets.
 * @param {number} [options.kinds=15] - Bitmask of patch kinds (`1 trodden | 2 cracked | 4 stain | 8 litter`) compiled into this variant.
 * @returns {THREE.MeshLambertMaterial}
 */
export function createGroundDrapeMaterial(options = {}) {
  const {
    grainTexture = defaultGrainTexture,
    uDamp = { value: 0 },
    cloudUniforms = {},
    cloudShadePars = '',
    groundBumpPars = terrainReliefGLSL,
    groundBump = DEFAULT_GROUND_BUMP,
    groundWeather = '',
    patchShader = null,
    cacheKey = 'ground-patch',
    roughness = 0.95,
    kinds = ALL_KINDS,
  } = options;
  const effectiveKinds = kinds & ALL_KINDS || ALL_KINDS;
  const fragmentBody = effectiveKinds === ALL_KINDS ? GROUND_DRAPE_FRAGMENT : buildGroundDrapeFragment(effectiveKinds);
  const fullKey = effectiveKinds === ALL_KINDS ? cacheKey : `${cacheKey}:${effectiveKinds}`;
  const mat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  mat.onBeforeCompile = sh => {
    const grain = typeof grainTexture === 'function' ? grainTexture() : grainTexture;
    Object.assign(sh.uniforms, { uGrain: { value: grain }, uDamp, ...cloudUniforms });
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 aLook; varying vec4 vLook; varying vec3 vWP; varying vec3 vDrapeView;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLook = aLook; vWP = (modelMatrix * vec4(position, 1.0)).xyz;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvDrapeView = - mvPosition.xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `/* glsl */
#include <common>
      ${cloudShadePars}
      ${groundBumpPars}
      uniform sampler2D uGrain; uniform float uDamp; varying vec4 vLook; varying vec3 vWP;
      float gTH = 0.0, pRough = 0.0, roughnessFactor = ${roughness.toFixed(2)};
      ${effectiveKinds & 2 ? CRUST_GLSL : effectiveKinds & 9 ? CELL_POINT_GLSL : ''}
      ${effectiveKinds & 1 ? PRINT_AT_GLSL : ''}
      const float GRAIN_MID = 0.73;                              // the grain map reads 0.62 to 0.84 between its tenth and ninetieth parts: grainN spreads that over 0 to 1
#define grainN(q) clamp((texture2D(uGrain, q).r - GRAIN_MID) * 4.0 + 0.5, 0.0, 1.0)
#define grainL(q, bias) clamp((textureLod(uGrain, q, max(0.0, logTex + (bias))).r - GRAIN_MID) * 4.0 + 0.5, 0.0, 1.0)`,
      )
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + fragmentBody)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + groundBump)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + groundWeather);
    patchShader?.(sh);
    // MeshLambertMaterial carries vViewPosition only in vertex; declare vDrapeView ahead of any helper inserted at
    // #include <common> (such as sky occlusion) and route fragment references through it.
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDrapeView;')
      .replaceAll('vViewPosition', 'vDrapeView');
  };
  mat.customProgramCacheKey = () => fullKey;
  return mat;
}

/**
 * Create a world-bound ground-drape toolkit that lazily builds its shared patch material and pebble
 * geometry on first mesh upload, gathers multiple draped patches into one mesh, and renders loose
 * stones and droppings in a companion `InstancedMesh` ordered right after the patches. A gathering's `mesh(parent)` gives both
 * (the stones to draw only near, where the patches are wide: rendering/instance-window.js). `drapeShaped(shape)` gives a drape
 * of other proportions, sharing the toolkit's material (wider rings and rim steps for wide grounds mostly seen from afar).
 *
 * @param {object} [options]
 * @param {(x: number, z: number, octaves?: number, salt?: number) => number} [options.fbm] - Fractal noise in `[0, 1)`.
 * @param {THREE.Texture | (() => THREE.Texture)} [options.grainTexture] - Ground detail grain texture or lazy getter.
 * @param {{ value: number }} [options.uDamp] - Shared rain dampness uniform.
 * @param {Record<string, { value: unknown }>} [options.cloudUniforms] - Cloud-shadow uniforms.
 * @param {string} [options.cloudShadePars] - Cloud-shadow GLSL declarations.
 * @param {string} [options.groundBumpPars] - Terrain-relief GLSL declarations.
 * @param {string} [options.groundBump] - Terrain-relief normal snippet.
 * @param {string} [options.groundWeather] - Cloud/wetness fragment snippet.
 * @param {((shader: object) => void) | null} [options.patchShader] - Optional shader post-patch hook.
 * @param {(() => THREE.Material) | null} [options.bitsMaterial] - Factory for the transparent stone/dropping material ordered over patches.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {string} [options.cacheKey='ground-patch'] - Shader program cache key.
 * @param {Partial<typeof import('../geometry/ground-drape.js').GROUND_PATCH_DEFAULTS>} [options.shape] - Overrides to `GROUND_PATCH_DEFAULTS`.
 * @returns {{
 *   groundPatches: () => { pos: number[], colours: number[], looks: number[], index: number[], bits: number[], mesh: (parent: THREE.Object3D) => { patches: THREE.Mesh | null, bits: THREE.InstancedMesh | null }, meshPaced: (parent: THREE.Object3D, breathe?: () => Promise<void>) => Promise<{ patches: THREE.Mesh | null, bits: THREE.InstancedMesh | null }> },
 *   drape: (patches: object, at: object, rng: () => number, x: number, z: number, rx: number, rz: number, col: readonly [number, number, number], lift?: number, rag?: number, kind?: 'trodden' | 'cracked' | 'stain' | 'litter', breathe?: (() => Promise<void>) | null) => Promise<void>,
 *   drapeShaped: (shape: Partial<typeof import('../geometry/ground-drape.js').GROUND_PATCH_DEFAULTS>) => Function,
 *   patchSurface: (kinds?: number) => THREE.MeshLambertMaterial,
 *   pebbleGeometry: () => THREE.BufferGeometry,
 * }}
 */
export function createGroundDrape(options = {}) {
  const { fbm = defaultFbm(), bitsMaterial = null, transform = defaultTransform, shape } = options;
  const bitColor = new THREE.Color();
  const patchMats = new Map();
  let pebble = null;

  function patchSurface(kinds = ALL_KINDS) {
    const mask = kinds & ALL_KINDS || ALL_KINDS;
    let mat = patchMats.get(mask);
    if (!mat) {
      mat = createGroundDrapeMaterial({ ...options, kinds: mask });
      patchMats.set(mask, mat);
    }
    return mat;
  }

  function pebbleGeometry() {
    return (pebble ??= buildDrapePebbleGeometry(fbm));
  }

  function createBitsMesh(n) {
    const mat = bitsMaterial ? bitsMaterial() : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, transparent: true });
    const stones = new THREE.InstancedMesh(pebbleGeometry(), mat, n);
    stones.castShadow = stones.receiveShadow = true;
    stones.matrixAutoUpdate = false;
    stones.renderOrder = 3;
    return stones;
  }

  function fillBitRange(stones, bits, hue, from, to) {
    for (let i = from; i < to; i++) {
      const o = i * 8;
      stones.setMatrixAt(
        i,
        transform(
          bits[o],
          bits[o + 1],
          bits[o + 2],
          bits[o + 3],
          bits[o + 4],
          bits[o + 3] * 0.85,
          bits[o + 5],
          bits[o + 6],
          bits[o + 6] * 0.5,
        ),
      );
      stones.setColorAt(i, hue.setHex(bits[o + 7]));
    }
  }

  function layBits(bits, parent) {
    const n = bits.length / 8;
    const stones = createBitsMesh(n);
    fillBitRange(stones, bits, bitColor, 0, n);
    stones.computeBoundingSphere();
    parent.add(stones);
    return stones;
  }

  async function layBitsPaced(bits, parent, breathe, slice = 1000) {
    const n = bits.length / 8;
    const stones = createBitsMesh(n);
    for (let i = 0; i < n; i += slice) {
      fillBitRange(stones, bits, bitColor, i, Math.min(n, i + slice));
      if (i + slice < n) await breathe();
    }
    await breathe();
    stones.computeBoundingSphere();
    parent.add(stones);
    return stones;
  }

  function buildPatchMesh(data) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(data.pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(data.colours, 4));
    geo.setAttribute('aLook', new THREE.Float32BufferAttribute(data.looks, 4));
    geo.setIndex(data.index);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, patchSurface(patchKindMask(data.looks)));
    mesh.receiveShadow = true;
    mesh.renderOrder = 2;
    mesh.matrixAutoUpdate = false;
    return mesh;
  }

  function groundPatches() {
    const data = createGroundPatchData();
    return {
      ...data,
      mesh(parent) {
        if (!data.index.length) return { patches: null, bits: null };
        const mesh = buildPatchMesh(data);
        parent.add(mesh);
        return { patches: mesh, bits: data.bits.length ? layBits(data.bits, parent) : null };
      },
      async meshPaced(parent, breathe = async () => {}) {
        if (!data.index.length) return { patches: null, bits: null };
        const mesh = buildPatchMesh(data);
        await breathe();
        parent.add(mesh);
        const bits = data.bits.length ? await layBitsPaced(data.bits, parent, breathe) : null;
        return { patches: mesh, bits };
      },
    };
  }

  // the drape with the toolkit's shape, or with `own` over it
  const drapeOf =
    own =>
    (patches, at, rng, x, z, rx, rz, col, lift = 0.04, rag = 0.12, kind = 'trodden', breathe = null) =>
      drapeGroundPatch(patches, at, rng, x, z, rx, rz, col, { lift, rag, kind, breathe, fbm, shape: own ? { ...shape, ...own } : shape });

  return { groundPatches, drape: drapeOf(null), drapeShaped: drapeOf, patchSurface, pebbleGeometry };
}
