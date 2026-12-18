/**
 * Flowering and wind-swaying grass tuft material and pressed-cover wiring: opens flower petals and
 * grain ears from `aFlower` instance attributes, sways blades with `WIND_SWAY_GLSL`, presses grass
 * flat inside active scene discs, and fades tufts smoothly at single- or multi-ring patch edges.
 * @module
 */

import * as THREE from 'three';
import { DEFAULT_FLOWER_LOOKS, FLOWER_KINDS, TUFT_SHAPE, tuftGeometry as buildTuftGeometry } from '../geometry/plant-tuft.js';
import { WIND_SWAY_GLSL } from '../motion/wind.js';
import { clearInstancesInDiscs, createPressedDiscs, pressedDiscsPars, pressedStandingGLSL } from './pressed-cover.js';
import { patchMatteSurfaceLight, thinSurfaceLight } from './surface-light.js';

/**
 * Default shader tuning constants for {@link createTuftMaterial} and {@link createGrassTuft}.
 */
export const TUFT_SHADER = Object.freeze({
  /** Narrowed stem width as a fraction of the blade it came from. */
  stemNarrow: 0.3,
  /** Camera distance in metres within which flower heads keep true world size. */
  headTrue: 5,
  /** Distance span in metres over which flower heads double in apparent size. */
  headGrow: 8,
  /** Maximum apparent flower-head size multiplier at distance. */
  headMost: 2.5,
  /** Forward-scattering backlit glow strength against a low sun. */
  glow: 1.1,
  /** Default pressed-disc clearing radii for low cover shrubs (`clearInstancesInDiscs`). */
  cleared: Object.freeze({ fromRadii: 1.2, toRadii: 1.7 }),
});

function buildFlowerUniforms(looks, tallest) {
  const table = (fn, size) => looks.map(fn).map(a => (size === 3 ? new THREE.Vector3(...a) : new THREE.Vector4(...a)));
  return {
    uFlowerA: { value: table(k => [k.stem, k.r, k.cup, k.wide], 4) },
    uFlowerB: { value: table(k => [k.petals, k.spread, k.nod, k.over * tallest], 4) },
    uHeart: { value: table(k => k.heart, 3) },
    uRim: { value: table(k => k.tip, 3) },
  };
}

function buildFlowerVertexGLSL(cfg) {
  return /* glsl */ `
        float fKind = floor(aFlower * 0.25 + 0.01), fHeads = aFlower - fKind * 4.0;
        if (fKind > 0.5 && aStem.x > 0.5 && aStem.x < fHeads + 0.5) {
          int k = int(fKind) - 1;
          vec4 fa = uFlowerA[k], fb = uFlowerB[k];
          float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz);
          float fh = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233)) + aStem.x * 7.31) * 43758.5453);
          float seen = 1.0 + clamp((length(ip - uCam) - ${cfg.headTrue.toFixed(1)}) / ${cfg.headGrow.toFixed(1)}, 0.0, ${(cfg.headMost - 1).toFixed(1)});
          float lift = max(fa.x / sy, fb.w) * (0.92 + 0.16 * fh) / aStem.y;
          if (aPetal.w < 0.5) {
            transformed.xz = mix(aStem.zw, transformed.xz, ${cfg.stemNarrow.toFixed(2)});
            transformed.y *= lift;
          } else {
            vec2 lean = transformed.xz - aStem.zw; lean /= max(length(lean), 1e-4);
            vec3 up = normalize(vec3(lean.x * fb.z, 1.0, lean.y * fb.z)),
              ax = normalize(cross(up, vec3(0.0, 0.0, 1.0))), bx = cross(up, ax);
            float ang = aPetal.x * (fb.y > 0.0 ? 2.4 : 6.2832 / fb.x) + fh * 6.2832,
              r = aPetal.x < fb.x ? fa.y * (0.85 + 0.3 * fh) : 0.0;
            vec3 dir = cos(ang) * ax + sin(ang) * bx,
              off = r * aPetal.y * (dir * cos(fa.z) + up * sin(fa.z)) + cross(up, dir) * aPetal.z * fa.w * r - up * aPetal.x * fb.y;
            transformed = vec3(transformed.x, transformed.y * lift, transformed.z) + off * seen / vec3(sx, sy, sx);
            vColor.rgb = mix(uHeart[k], uRim[k], smoothstep(0.12, 0.8, aPetal.y)) * (0.85 + 0.3 * fh);
            vTip = 0.33;
          }
        }`;
}

/**
 * Create a flowering, wind-swaying, trodden-aware grass tuft `MeshStandardMaterial` compatible with
 * `createTuftPatch`.
 *
 * @param {{ value: THREE.Vector3 }} uCam - Patch centre / camera position uniform.
 * @param {{ value: number }} uR - Outer radius in metres of a patch whose tufts carry no fade radii of their own.
 * @param {object} [options]
 * @param {{ value: number }} [options.uTime] - Elapsed clock uniform in seconds.
 * @param {{ value: number }} [options.uSunLight] - Sun intensity uniform (`0..1`).
 * @param {{ value: THREE.Vector3 }} [options.uWind] - World wind vector uniform.
 * @param {ReturnType<typeof createPressedDiscs>} [options.pressed] - Shared pressed-cover discs handle.
 * @param {readonly object[]} [options.looks=DEFAULT_FLOWER_LOOKS] - Flower and seed-head descriptor table.
 * @param {number} [options.tallest=TUFT_SHAPE.tallest] - Tallest blade height in tuft-local metres.
 * @param {(sky: number, sun: number, glow: number, where: string) => string} [options.lightThrough] - Backlighting GLSL snippet builder.
 * @param {Partial<typeof TUFT_SHADER>} [options.shader] - Overrides to {@link TUFT_SHADER}.
 * @param {object} [options.flowerUniforms] - Prebuilt flower table uniform map (reused across materials).
 * @returns {THREE.MeshStandardMaterial}
 */
// Every tuft patch draws through one program: a mesh's `aReach` attribute gives each tuft its ring's `[inner, outer]` fade radii
// (a patch of several rings, per instance), or is all zeros (a patch of one ring, per vertex), whose tufts then fade at `uR`, the
// patch's own radius that follows the quality. Two programs, one for each kind of patch, cost a first visit a pipeline more.
export function createTuftMaterial(uCam, uR, options = {}) {
  const cfg = options.shader ? { ...TUFT_SHADER, ...options.shader } : TUFT_SHADER;
  const looks = options.looks ?? DEFAULT_FLOWER_LOOKS;
  const tallest = options.tallest ?? TUFT_SHAPE.tallest;
  const flowerU = options.flowerUniforms ?? buildFlowerUniforms(looks, tallest);
  const pressed = options.pressed ?? createPressedDiscs(8);
  const uTime = options.uTime ?? { value: 0 };
  const uSunLight = options.uSunLight ?? { value: 1 };
  const uWind = options.uWind ?? { value: new THREE.Vector3(1, 0, 0) };
  const lightThrough =
    options.lightThrough ??
    ((sky, sun, glow, where) => thinSurfaceLight({ sky, sun, glow, where, sunlight: 'uSunLight', shadowed: false }));
  const kinds = looks.length;
  const flowerVertex = buildFlowerVertexGLSL(cfg);
  const matteLight = options.matteLight ?? null;
  const useMatte = !!(matteLight && (typeof matteLight.enabled === 'function' ? matteLight.enabled() : matteLight.enabled !== false));

  const mat = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, flowerU, pressed.uniforms, { uTime, uSunLight, uWind, uCam, uR });
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime, uR; uniform vec3 uCam, uWind; ${pressedDiscsPars(pressed)} varying float vTip; attribute float aFlower; attribute vec4 aStem, aPetal; attribute vec2 aReach;
${WIND_SWAY_GLSL}
uniform vec4 uFlowerA[${kinds}], uFlowerB[${kinds}]; uniform vec3 uHeart[${kinds}], uRim[${kinds}];`,
      )
      .replace(
        '#include <begin_vertex>',
        `/* glsl */
#include <begin_vertex>
        vec3 ip = instanceMatrix[3].xyz; float gd = length((ip - uCam) * vec3(1.0, 1.48, 1.0)); vTip = position.y;${flowerVertex}
        // wind sway: blades lean downwind, more in a gust, and waves run across the grass
        transformed.xz += windSway(ip, transformed.y, 0.05, 0.05, 0.0);
        // trodden: pressed nearly flat where people stand and the camera looks through
        ${pressedStandingGLSL(pressed, 'ip.xz')}
        transformed.y *= mix(0.1, 1.0, stands);
        vec2 reach = aReach.y > 0.0 ? aReach : vec2(0.0, uR);
        transformed *= 1.0 - smoothstep(reach.y * 0.55, reach.y, gd) * (reach.x > 0.0 ? smoothstep(reach.x * 0.55, reach.x, gd) : 1.0);`,
      );
    const tuftThrough = lightThrough(0, 0, cfg.glow, 'clamp(vTip * 1.6, 0.2, 1.0)');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTip; uniform float uSunLight;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb *= mix(0.62, 1.34, clamp(vTip * 1.6, 0.0, 1.0));')
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);',
      );
    if (useMatte) {
      patchMatteSurfaceLight(sh, matteLight.uniforms, {
        extraOutgoing: tuftThrough.replace('#include <opaque_fragment>', ''),
        dropPointShadows: matteLight.dropPointShadows ?? true,
        oneTapShadow: !!matteLight.oneTapShadow,
      });
    } else {
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', tuftThrough);
    }
  };
  mat.customProgramCacheKey = () => 'grass-one-wind-trodden' + (useMatte ? (matteLight.oneTapShadow ? ':matte:one-tap' : ':matte') : '');
  return mat;
}

/**
 * Create a world-bound grass tuft toolkit sharing one set of pressed-cover discs, flower uniform
 * tables, wind/time/sun uniforms and low-cover clearing hook.
 *
 * @param {object} [options]
 * @param {number} [options.seed=5] - Deterministic seed for `tuftGeometry()`.
 * @param {readonly object[]} [options.looks=DEFAULT_FLOWER_LOOKS] - Flower and seed-head descriptor table.
 * @param {Partial<typeof TUFT_SHAPE>} [options.shape] - Overrides to `TUFT_SHAPE`.
 * @param {Partial<typeof TUFT_SHADER>} [options.shader] - Overrides to {@link TUFT_SHADER}.
 * @param {number} [options.maxPressed=8] - Maximum pressed-cover discs.
 * @param {{ value: number }} [options.uTime] - Elapsed clock uniform in seconds.
 * @param {{ value: number }} [options.uSunLight] - Sun intensity uniform (`0..1`).
 * @param {{ value: THREE.Vector3 }} [options.uWind] - World wind vector uniform.
 * @param {(sky: number, sun: number, glow: number, where: string) => string} [options.lightThrough] - Backlighting GLSL snippet builder.
 * @returns {{
 *   FLOWER: typeof FLOWER_KINDS,
 *   pressedDiscs: ReturnType<typeof createPressedDiscs>,
 *   pressGrass: (count: number) => THREE.Vector3[],
 *   clearedInScenes: <T extends THREE.Material>(mat: T) => T,
 *   tuftGeometry: () => THREE.BufferGeometry,
 *   tuftMaterial: (uCam: { value: THREE.Vector3 }, uR: { value: number }) => THREE.MeshStandardMaterial,
 * }}
 */
export function createGrassTuft(options = {}) {
  const looks = options.looks ?? DEFAULT_FLOWER_LOOKS;
  const tallest = options.shape?.tallest ?? TUFT_SHAPE.tallest;
  const cfg = options.shader ? { ...TUFT_SHADER, ...options.shader } : TUFT_SHADER;
  const flowerUniforms = buildFlowerUniforms(looks, tallest);
  const pressedDiscs = options.pressed ?? createPressedDiscs(options.maxPressed ?? 8);
  const cleared = cfg.cleared ?? TUFT_SHADER.cleared;

  return {
    FLOWER: FLOWER_KINDS,
    pressedDiscs,
    pressGrass: count => pressedDiscs.count(count),
    clearedInScenes: mat => clearInstancesInDiscs(mat, pressedDiscs, cleared),
    tuftGeometry: () => buildTuftGeometry({ seed: options.seed ?? 5, shape: options.shape }),
    tuftMaterial: (uCam, uR) =>
      createTuftMaterial(uCam, uR, {
        uTime: options.uTime,
        uSunLight: options.uSunLight,
        uWind: options.uWind,
        pressed: pressedDiscs,
        looks,
        tallest,
        lightThrough: options.lightThrough,
        shader: cfg,
        flowerUniforms,
        matteLight: options.matteLight ?? null,
      }),
  };
}
