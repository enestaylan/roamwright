/**
 * Draped ground-patch material and mesh binder: compiles the procedural surface shader for trodden
 * earth (scuffs, hoof/foot prints, wandering wheel ruts, flat dung), dried cracked clay plates,
 * pooled stains and forest-floor leaf/needle litter, and meshes gathered patches together with
 * instanced loose stones and droppings.
 *
 * ```js
 * const { drape, groundPatches } = createGroundDrape();
 * const patches = groundPatches();
 * await drape(patches, { x0: 0, z0: 0, Y: groundAt }, mulberry32(23), 0, 6, 8, 5, [0.42, 0.36, 0.28]); // its middle, its breadth and depth, its colour
 * patches.mesh(scene);
 * ```
 *
 * @level part
 * @need a patch of trodden earth, mud or a stain laid over the ground
 * @module
 */

import * as THREE from 'three';
import { defaultFractalNoise } from '../../geometry/builder/defaults.js';
import { createGroundPatchData, drapeGroundPatch } from '../../geometry/land/ground-drape.js';
import { drawAsFamily, drawAsFamilyWork } from '../../geometry/builder/instances.js';
import { gravelStone } from '../../geometry/stones/stones.js';
import { TRS as defaultTransform } from '../../geometry/builder/primitives.js';
import { inBreaths } from '../../runtime/frames/in-steps.js';
import { crustGLSL as CRUST_GLSL } from '../materials/crust.js';
import { defaultGrainTexture } from './paved-ground.js';
import { terrainReliefGLSL } from './terrain-rock.js';

// Draw orders: the patches among transparent things; the stones late among solid ones, after the ground they lie on (most of
// what lies under its surface is hidden before it is shaded), where they stood when they were drawn as transparent.
const PATCH_ORDER = 2,
  BITS_ORDER = 3;
const DEFAULT_GROUND_BUMP = 'normal = terrainReliefNormal(vViewPosition, normal, gTH, 7.0, vec2(8.0, 46.0));';

// The floors nothing grows through, of the kinds a patch may be: a stain soaks in under the grass, and litter lies among it.
const BARE = new Set(['trodden', 'cracked']);
/**
 * Fragment shader snippet injected into `#include <color_fragment>` by {@link createGroundDrapeMaterial}
 * to evaluate rim breakup, mottling, trodden scuffs/prints/ruts, drying crust cracks, liquid stains
 * and fallen needle litter.
 */
export const GROUND_DRAPE_FRAGMENT = /* glsl */ `
      float pKind = vLook.x, pOut = vLook.y, pRuts = vLook.z;
      float trod = 1.0 - step(0.5, pKind), dry = step(0.5, pKind) - step(1.5, pKind), soak = step(1.5, pKind) - step(2.5, pKind), leaf = step(2.5, pKind);
      vec2 p = vWP.xz, ax = vec2(cos(vLook.w), sin(vLook.w)), across = vec2(-ax.y, ax.x);
      float px = length(fwidth(p));                                  // metres a pixel spans here
      float g0 = grainN(p * 0.59 + 0.21), g1 = grainN(p / 9.0), g2 = grainN(p * 0.0187 + 0.37), g3 = grainN(p * 0.0026 + 0.11);
      float fineSeen = 1.0 - smoothstep(0.02, 0.06, px), midSeen = 1.0 - smoothstep(0.06, 0.25, px);
      // the rim: thinned out in clumps that follow the ground's own grain, so it breaks up into the land instead of ending on a line
      float clump = 0.4 * g2 + 0.3 * grainN(p * 0.11 + 0.53) + 0.2 * g1 + 0.1 * mix(0.5, g0, fineSeen);
      diffuseColor.a = smoothstep(clump * 0.75, clump * 0.75 + 0.2 + px * 0.3, diffuseColor.a);
      // colour that varies inside a patch at three scales: paces, a stride, a hand
      diffuseColor.rgb *= (0.86 + 0.28 * g2) * (0.93 + 0.14 * g3) * mix(1.0, 0.84 + 0.32 * g0, fineSeen * (1.0 - 0.6 * soak));
      gTH = (g0 * fineSeen * 0.5 + g1 * 0.3) * (1.0 - soak);
      if (trod > 0.5) {
        float inner = 1.0 - smoothstep(0.45, 0.8, pOut), bank = smoothstep(0.42, 0.62, pOut) * (1.0 - smoothstep(0.78, 0.95, pOut));
        diffuseColor.rgb *= mix(1.06, 0.92, inner) + 0.05 * bank;      // packed dark where the feet went, loose and paler where it was kicked up
        // scuffs: streaks dragged across the ground along the way the column went, and some across it
        float sA = grainN(vec2(dot(p, ax) * 0.045, dot(p, across) * 0.8) + 0.13), sB = grainN(vec2(dot(p, across) * 0.06, dot(p, ax) * 0.7) + 0.61);
        float scuff = (smoothstep(0.62, 0.85, sA) + 0.6 * smoothstep(0.66, 0.9, sB)) * midSeen;
        diffuseColor.rgb *= 1.0 - 0.12 * scuff * inner + 0.05 * scuff * (1.0 - inner);
        gTH -= scuff * 0.25;
        // hoof and foot prints, thick where the press was and few at its edges: two scatters on grids that share no lines, each
        // print a crescent hollow of its own size and heading with its front wall pushed up
        float press = inner * smoothstep(0.25, 0.75, grainN(p * 0.061 + 0.29) * 0.7 + 0.3 * g1);
        vec2 pr = printAt(p, 0.47, 0.0, press) + printAt(p * mat2(0.8, 0.6, -0.6, 0.8), 0.61, 31.0, press * 0.7);
        float printSeen = 1.0 - smoothstep(0.025, 0.07, px);
        diffuseColor.rgb *= 1.0 - (0.15 * pr.x - 0.05 * pr.y) * printSeen;
        gTH += (pr.y * 0.45 - pr.x * 0.8) * printSeen;
        // wheel ruts along a track: pairs an axle apart, wandering, each pair fading in and out along its length
        if (pRuts > 0.01) {
          float alongM = dot(p, ax), acrossM = dot(p, across) + (grainN(vec2(alongM * 0.004, 0.31)) - 0.5) * 3.0;
          float lane = floor(acrossM / 5.3), inLane = acrossM - lane * 5.3;
          float shown = smoothstep(0.35, 0.6, grainN(vec2(alongM * 0.007, lane * 0.37 + 0.2))) * pRuts * inner;
          float w = 0.16 + px * 0.6, rut = (1.0 - smoothstep(w * 0.4, w, abs(inLane - 1.6))) + (1.0 - smoothstep(w * 0.4, w, abs(inLane - 3.3)));
          float ridge = (1.0 - smoothstep(0.0, 0.5, abs(inLane - 2.45))) * 0.4;
          rut *= shown * (1.0 - smoothstep(0.12, 0.4, px));
          diffuseColor.rgb *= 1.0 - 0.2 * rut + 0.04 * ridge * shown;
          gTH += (ridge * shown * 0.3 - rut * 1.1) * midSeen;
        }
        // droppings trodden flat into the dust, darker spots a hand across
        vec2 dq = p / 1.9, dc = floor(dq); vec2 dp = cellPoint(dc + 17.0);
        float dung = (1.0 - smoothstep(0.05, 0.09, length(fract(dq) - 0.3 - 0.4 * dp))) * step(dp.x, 0.12) * inner * midSeen;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.16, 0.1), dung * 0.6);
      }
      if (dry > 0.5) {                                               // a crust dried into plates, their edges curled up and paler
        vec3 cl; vec3 cr = crustCracks(p * 0.8, (vec2(g1, grainN(p / 9.0 + 0.5)) - 0.5) * 1.6 + (g0 - 0.5) * 0.4, cl);
        float fine = grainN(p * 3.1 + 0.7) * fineSeen;
        diffuseColor.rgb *= 1.0 - 0.3 * cr.x - 0.14 * cr.z + 0.08 * cr.y - 0.05 * fine;
        gTH += cl.y * 0.6 - cl.x * 1.2 - cl.z * 0.5;
      }
      if (soak > 0.5) {                                              // soaked in: darkest where it pooled, in blots, flecked past its edge
        diffuseColor.rgb *= mix(1.12, 0.82, smoothstep(0.3, 0.9, diffuseColor.a * (0.6 + 0.6 * g1)));
        pRough = -0.25 * diffuseColor.a * (1.0 - pOut);
      }
      if (leaf > 0.5) {                                              // fallen needles and twigs, every way, rust and grey on the dark mould
        vec2 q = p / 0.16, ci = floor(q), cf = fract(q); vec2 pick = cellPoint(ci + 41.0);
        vec2 dir = vec2(cos(pick.x * 6.2832), sin(pick.x * 6.2832)), o = cf - 0.5;
        float t = clamp(dot(o, dir), -0.42, 0.42), needle = 1.0 - smoothstep(0.03, 0.07, length(o - dir * t));
        needle *= step(0.25, pick.y) * (1.0 - smoothstep(0.012, 0.03, px));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.42, 0.27, 0.15), vec3(0.36, 0.33, 0.27), pick.y), needle * 0.7);
        gTH += needle * 0.4;
      }`;

/**
 * Create the transparent, polygon-offset `MeshStandardMaterial` used to render draped ground
 * patches. Accepts optional world cloud-shadow, terrain-relief, weather and sky-occlusion hooks.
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
 * @param {number} [options.roughness=0.95] - Base surface roughness.
 * @returns {THREE.MeshStandardMaterial}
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
  } = options;
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    roughness,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  mat.onBeforeCompile = shader => {
    const grain = typeof grainTexture === 'function' ? grainTexture() : grainTexture;
    Object.assign(shader.uniforms, { uGrain: { value: grain }, uDamp, ...cloudUniforms });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aLook; varying vec4 vLook; varying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLook = aLook; vWP = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `/* glsl */
#include <common>
      ${cloudShadePars}
      ${groundBumpPars}
      uniform sampler2D uGrain; uniform float uDamp; varying vec4 vLook; varying vec3 vWP;
      float gTH = 0.0, pRough = 0.0;
      ${CRUST_GLSL}
      // A print at most one to a cell, size metres across, where the cell's draw is under press: (how deep its hollow, how high its front wall).
      vec2 printAt(vec2 p, float size, float salt, float press) {
        vec2 q = p / size, ci = floor(q), cf = fract(q), pick = cellPoint(ci + salt), more = cellPoint(ci + salt + 113.0);
        if (more.x > press) return vec2(0.0);
        float turn = pick.x * 6.2832, big = 0.75 + 0.5 * more.y;
        vec2 d = (cf - 0.3 - 0.4 * pick) / big; d = vec2(d.x * cos(turn) - d.y * sin(turn), d.x * sin(turn) + d.y * cos(turn)); d.y *= 0.85 + 0.3 * pick.y;
        float r = length(d), front = smoothstep(-0.04, 0.1, d.y);
        return vec2((1.0 - smoothstep(0.08, 0.14, r)) * (0.55 + 0.45 * front), smoothstep(0.1, 0.15, r) * (1.0 - smoothstep(0.15, 0.22, r)) * front);
      }
      const float GRAIN_MID = 0.73;                              // the grain map reads 0.62 to 0.84 between its tenth and ninetieth parts: grainN spreads that over 0 to 1
#define grainN(q) clamp((texture2D(uGrain, q).r - GRAIN_MID) * 4.0 + 0.5, 0.0, 1.0)`,
      )
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + GROUND_DRAPE_FRAGMENT)
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + pRough, 0.3, 1.0);',
      )
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + groundBump)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + groundWeather);
    patchShader?.(shader);
  };
  mat.customProgramCacheKey = () => cacheKey;
  return mat;
}

/**
 * Create a world-bound ground-drape toolkit that lazily builds its shared patch material and pebble
 * geometry on first mesh upload, gathers multiple draped patches into one mesh, and renders loose
 * stones and droppings in a companion `InstancedMesh` drawn solid: the patches are transparent and write no depth, so they are
 * drawn after every solid thing and the stones stand over them, without a transparent program of their own (an opaque
 * material's program has `OPAQUE` defined, a transparent one's not). A gathering's `mesh(parent)` gives both
 * (the stones to draw only near, where the patches are wide: rendering/batches/instance-window.js). `drapeShaped(shape)` gives a drape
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
 * @param {(() => THREE.Material) | null} [options.bitsMaterial] - Factory for the solid, vertex-coloured stone/dropping material (one
 *   with a colour to each instance).
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {string} [options.cacheKey='ground-patch'] - Shader program cache key.
 * @param {{ adopt: (material: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial } | null} [options.leanLit=null] - A lean
 *   lit switch (`createLeanLit`, lean-lit.js) that adopts the patches' material when it is made: while the switch is on (a
 *   performance preset's), a drape is lit by the lean program, its colour, prints and weather as before, without the physical
 *   lighting and relief; with none, or the switch off, it is drawn as ever.
 * @param {ReturnType<typeof import('./laid-floors.js').createLaidFloors> | null} [options.floors=null] - Told of the bare floors
 *   as they are laid, for what grows on the land to keep off them.
 * @param {Partial<typeof import('../../geometry/land/ground-drape.js').GROUND_PATCH_DEFAULTS>} [options.shape] - Overrides to `GROUND_PATCH_DEFAULTS`.
 * @returns {{
 *   groundPatches: () => { pos: number[], colours: number[], looks: number[], index: number[], bits: number[], mesh: (parent: THREE.Object3D) => { patches: THREE.Mesh | null, bits: THREE.InstancedMesh | null }, meshPaced: (parent: THREE.Object3D, breathe?: () => Promise<void>) => Promise<{ patches: THREE.Mesh | null, bits: THREE.InstancedMesh | null }> },
 *   drape: (patches: object, at: object, rng: () => number, x: number, z: number, rx: number, rz: number, col: readonly [number, number, number], lift?: number, rag?: number, kind?: 'trodden' | 'cracked' | 'stain' | 'litter', breathe?: (() => Promise<void>) | null) => Promise<void>,
 *   drapeShaped: (shape: Partial<typeof import('../../geometry/land/ground-drape.js').GROUND_PATCH_DEFAULTS>) => Function,
 *   patchSurface: () => THREE.MeshStandardMaterial,
 *   pebbleGeometry: () => THREE.BufferGeometry,
 * }}
 */
export function createGroundDrape(options = {}) {
  const { fbm = defaultFractalNoise(), bitsMaterial = null, transform = defaultTransform, shape, leanLit = null, floors = null } = options;
  const bitColor = new THREE.Color();
  let patchMat = null;
  let pebble = null;
  let bitsMat = null;

  function patchSurface() {
    if (!patchMat) {
      patchMat = createGroundDrapeMaterial(options);
      leanLit?.adopt(patchMat);
    }
    return patchMat;
  }

  function pebbleGeometry() {
    return (pebble ??= gravelStone('broken', { seed: 311 }));
  }

  function createBitsMesh(n) {
    const mat = bitsMaterial ? bitsMaterial() : (bitsMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 }));
    const stones = new THREE.InstancedMesh(pebbleGeometry(), mat, n);
    stones.castShadow = stones.receiveShadow = true;
    stones.matrixAutoUpdate = false;
    stones.renderOrder = BITS_ORDER;
    return stones;
  }

  function fillBitRange(stones, bits, hue, from, to) {
    for (let i = from; i < to; i++) {
      const offset = i * 8;
      stones.setMatrixAt(
        i,
        transform(
          bits[offset],
          bits[offset + 1],
          bits[offset + 2],
          bits[offset + 3],
          bits[offset + 4],
          bits[offset + 3] * 0.85,
          bits[offset + 5],
          bits[offset + 6],
          bits[offset + 6] * 0.5,
        ),
      );
      stones.setColorAt(i, hue.setHex(bits[offset + 7]));
    }
  }

  function layBits(bits, parent) {
    const n = bits.length / 8;
    const stones = createBitsMesh(n);
    fillBitRange(stones, bits, bitColor, 0, n);
    drawAsFamily(stones);
    stones.computeBoundingSphere();
    if (stones.geometry.boundingBox || stones.geometry.attributes?.position?.array) stones.computeBoundingBox();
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
    await inBreaths(drawAsFamilyWork(stones), breathe);
    await breathe();
    stones.computeBoundingSphere(); // it goes through every bit, as the sharing out above does
    await breathe();
    if (stones.geometry.boundingBox || stones.geometry.attributes?.position?.array) stones.computeBoundingBox();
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
    geo.computeBoundingBox();
    const mesh = new THREE.Mesh(geo, patchSurface());
    mesh.receiveShadow = true;
    mesh.renderOrder = PATCH_ORDER;
    mesh.matrixAutoUpdate = false;
    return mesh;
  }

  function groundPatches() {
    const data = createGroundPatchData();
    data.floors = [];
    return {
      ...data,
      mesh(parent) {
        if (!data.index.length) return { patches: null, bits: null };
        const mesh = buildPatchMesh(data);
        parent.add(mesh);
        floors?.lay(mesh, data.floors);
        return { patches: mesh, bits: data.bits.length ? layBits(data.bits, parent) : null };
      },
      async meshPaced(parent, breathe = async () => {}) {
        if (!data.index.length) return { patches: null, bits: null };
        const mesh = buildPatchMesh(data);
        await breathe();
        parent.add(mesh);
        floors?.lay(mesh, data.floors);
        const bits = data.bits.length ? await layBitsPaced(data.bits, parent, breathe) : null;
        return { patches: mesh, bits };
      },
    };
  }

  // the drape with the toolkit's shape, or with `own` over it
  const drapeOf =
    own =>
    (patches, at, rng, x, z, rx, rz, col, lift = 0.04, rag = 0.12, kind = 'trodden', breathe = null) => {
      if (BARE.has(kind)) patches.floors?.push(at.x0 + x, at.z0 + z, rx, rz);
      return drapeGroundPatch(patches, at, rng, {
        x,
        z,
        rx,
        rz,
        color: col,
        lift,
        rag,
        kind,
        breathe,
        fbm,
        shape: own ? { ...shape, ...own } : shape,
      });
    };

  return { groundPatches, drape: drapeOf(null), drapeShaped: drapeOf, patchSurface, pebbleGeometry };
}
