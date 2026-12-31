/**
 * Default palettes and physical tuning for `createDayCycle`.
 * Worlds override any subset with their own latitude, sky hues, clock rate, cloud cover, and fog density.
 *
 * ```js
 * const palette = resolveSkyPalette({ dayZen: [0.12, 0.28, 0.6], viewZen: [0.04, 0.18, 1.1] });
 * ```
 *
 * @level world
 * @need which colours, hours and clouds a day has, to change some
 * @module
 */

import * as THREE from 'three';
import { DEFAULT_SHADOW_STILLNESS } from '../shadows/shadow-alignment.js';

/**
 * Default linear RGB sky, sun, moon, hemisphere ambient, ground bounce, overcast, and blown-dust palette.
 * `clearZen` and `clearHor` give the light reaching shaded surfaces under a high sun.
 * `viewZen` and `viewHor` give the visible clear sky and the haze leading up to it.
 * `blueZen` and `blueHor` are the zenith and the horizon away from the afterglow early in civil twilight (twilight.js).
 */
export const DEFAULT_SKY_PALETTE = {
  dayZen: [0.1, 0.27, 0.68],
  dayHor: [0.56, 0.71, 0.9],
  clearZen: [0.04, 0.118, 0.265],
  clearHor: [0.215, 0.32, 0.47],
  viewZen: [0.005, 0.13, 1.19],
  viewHor: [0.33, 0.66, 1.04],
  nightZen: [0.004, 0.008, 0.022],
  nightHor: [0.016, 0.028, 0.048],
  duskZen: [0.17, 0.15, 0.34],
  duskHor: [1.0, 0.44, 0.16],
  blueZen: [0.05, 0.1, 0.3],
  blueHor: [0.15, 0.17, 0.3],
  goldHor: [0.98, 0.66, 0.34],
  sunNoon: [1.0, 0.95, 0.86],
  sunLow: [1.0, 0.46, 0.17],
  moon: [0.55, 0.68, 1.0],
  ambDay: [0.7, 0.82, 1.0],
  ambLow: [0.66, 0.66, 0.92],
  ambNight: [0.2, 0.3, 0.56],
  gndDay: [0.42, 0.36, 0.28],
  gndLow: [0.62, 0.42, 0.25],
  gndNight: [0.11, 0.13, 0.19],
  ovZen: [0.36, 0.39, 0.44],
  ovHor: [0.55, 0.58, 0.62],
  ovNight: [0.008, 0.01, 0.014],
  ovAmb: [0.8, 0.85, 0.92],
  dustZen: [0.5, 0.4, 0.28],
  dustHor: [0.76, 0.58, 0.36],
  dustNight: [0.02, 0.016, 0.012],
  dustSun: [1.0, 0.78, 0.52],
  dustAmb: [0.96, 0.8, 0.58],
  cloudRose: [1.0, 0.3, 0.26],
};

/**
 * Default clock, sun/moon orbit, lighting strengths, cloud lighting, height haze, shadow frustum, and far-ridge parameters.
 */
export const DEFAULT_DAY_CYCLE = {
  clock: {
    start: 8 / 24,
    startDay: 13.4,
    dayLength: 2000,
    nightRate: 2,
    clockTurn: 0.3,
    sceneGlide: 0.42,
    lunarMonth: 29.5,
  },
  orbit: {
    sunRise: 0.9,
    sunOffset: 0.32,
    sunTilt: 0.2,
    moonEast: 0.9,
    moonRise: 0.8,
    moonOffset: -0.38,
    moonTilt: 0.1,
  },
  lighting: {
    sunStrength: 3.1,
    moonStrength: 0.95,
    moonDark: 0.72,
    moonBlue: 0.25,
    twilightFill: 1.5,
    noonLight: 3.3,
    fullMoonNight: 0.87,
    roomNight: 0.3,
    roomBounce: 0.55,
    roomUnshadedSun: 0.12,
    sceneNightAmbient: 0.5,
    clearBounce: 0.42,
    groundReturn: 0.34,
    groundShade: 0.6, // how much less of a high sun the ground gives back to what is turned from it and looks on its own shadow
    groundGives: 0.5, // the share of its light a ground gives back, against the brightness of its bounce colour: some 0.18 for soil and grass, 0.43 for sand
  },
  clouds: {
    sheetSpan: 16,
    lift: 0.035,
    closedSky: [0.42, 0.2],
    fewer: [0.545, 0.285], // an open sky's threshold, scaled and raised: a fair day has a few clouds, a closing sky all of them
    sun: 0.86,
    dusk: 0.8,
    moon: 0.13,
    lastSun: -0.15,
    dustHides: 1.3,
    turned: 0, // 0 to 1: how grey and dim the clouds away from a low sun are beside those near it; 0, one light on all
  },
  haze: {
    fixedHeight: 28,
    followSeconds: 1.2,
    cutDistance: 60,
    fogDensity: 0.00105,
    dustThick: 7,
    nearFree: 35,
    dawnHaze: null,
  },
  shadow: {
    range: 85,
    near: 20,
    far: 560,
    distance: 300,
    mapSize: 2048,
    bias: -0.0004,
    normalBias: 0.6,
    focusStep: 2 ** 0.25,
    every: 1,
    stillness: DEFAULT_SHADOW_STILLNESS,
  },
  defaultRidges: {
    strength: 0.56,
    seed: 41.2,
    scale: 0.78,
    mist: 0.52,
    tint: [0.08, 0.085, 0.095],
  },
};

function toColor(value) {
  if (value && value.isColor) return value.clone();
  return new THREE.Color(value[0], value[1], value[2]);
}

/**
 * Fallback space descriptor used by `createDayCycle` when no caller space is supplied.
 */
export const DEFAULT_DAY_SPACE = {
  id: 'default',
  flyable: true,
  water: false,
  waterLevel: 0,
  env: null,
  weather: null,
  cx: 0,
  cz: 0,
  rim: 0,
  ceiling: 0,
  flightRoom: false,
  ground: () => 0,
};

/**
 * Fallback viewer state used by `createDayCycle` when no caller state is supplied.
 */
export const DEFAULT_DAY_STATE = { mode: 'play', elapsed: 0, frame: 0 };

/**
 * Allocates the mutable per-world environment state object driven by `createDayCycle`.
 *
 * @param {{ start: number, startDay: number }} clockCfg Clock start hour `[0..1)` and starting lunar day.
 * @returns {object}
 */
export function createDayCycleState(clockCfg) {
  return {
    time: clockCfg.start,
    days: clockCfg.startDay,
    moonLit: 1,
    flow: true,
    override: -1,
    ovTarget: -1,
    ovPace: 0, // how much of a day a scene's hour glides in a second; 0: at the clock's own sceneGlide
    goal: -1,
    sunDir: new THREE.Vector3(),
    moonDir: new THREE.Vector3(),
    lightDir: new THREE.Vector3(),
    zenith: new THREE.Color(),
    horizon: new THREE.Color(),
    window: new THREE.Color(), // the light a window lets in: the sky's with what sunlit ground and walls before it throw up
    sunCol: new THREE.Color(),
    fog: new THREE.Color(),
    day: 1,
    low: 0,
    night: 0,
    dusk: 0,
    ambIntensity: 1,
    fill: 1, // how much more of the sky's light by day a place gets that throws it to and fro, as a street of tall fronts does
    dazzle: 0,
    flashBloomBoost: 0,
    beamBloomBoost: 0,
    cloud: 0.5,
    direct: true,
    wet: 0,
    rain: 0,
    damp: 0,
    storm: -1,
    gust: 0,
    dust: 0,
    dustStorm: 0,
    dustHere: 0,
    sceneDust: 0,
    sceneRain: 0,
    sceneRainComes: 3,
    sceneOvercast: 0,
    sceneSnow: 0,
    sceneCalm: false,
    mist: 0,
  };
}

/**
 * Resolves a palette override object against `DEFAULT_SKY_PALETTE`, returning owned `THREE.Color` instances.
 * A chosen day colour carries through to clear light and a chosen clear light to the view, unless set separately.
 *
 * @param {Record<string, [number, number, number] | THREE.Color>} [overrides]
 * @returns {Record<string, THREE.Color>}
 */
export function resolveSkyPalette(overrides = {}) {
  const resolved = {};
  const clear = {
    clearZen: overrides.dayZen,
    clearHor: overrides.dayHor,
    viewZen: overrides.clearZen ?? overrides.dayZen,
    viewHor: overrides.clearHor ?? overrides.dayHor,
  };
  for (const key of Object.keys(DEFAULT_SKY_PALETTE)) {
    resolved[key] = toColor(overrides[key] ?? clear[key] ?? DEFAULT_SKY_PALETTE[key]);
  }
  return resolved;
}
