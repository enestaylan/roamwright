/**
 * The plants of a planned town's gardens: the blossom that opens over a bush, and the list a builder on a worker gathers them in,
 * by name and by place. They are grown by the growers every plant is (`geometry/plants/plant-models.js`) and stood by
 * `rendering/plants/plant-beds.js`. Worker-safe.
 *
 * ```js
 * const plant = createPlantList();
 * bedPlant(plant, [2, 0, 3], { leaf: [1, 1, 1], flower: [0.8, 0.3, 0.4], wide: 0.9, tall: 0.7 });
 * const orders = plant.orders(); // what stands where, for the page to draw
 * ```
 *
 * @level whole
 * @need a town's garden plants gathered in one list and drawn together
 * @module
 */

import * as THREE from 'three';
import { createHash, mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { createPlantShape, linear } from './plant-parts.js';

const DEFAULT_HASH = createHash(0);
const _drift = [1, 1, 1];

/**
 * How far beyond a garden plant list's own bounding radius each plant is seen, metres; the rest are seen to 170.
 */
export const GARDEN_PLANT_SEEN = Object.freeze({
  bush: 320,
  clipped: 260,
  thuja: 260,
  blossom: 200,
});
const SEEN = 170;

/**
 * The open flowers of a bush: five petals about a yellow heart, by ones and threes over the crown of the shrub `bush`, whose matrix they
 * share; their place gives them their colour.
 * @param {object} [options]
 * @param {number} [options.detail=0] - 0 close by, 2 far off.
 * @param {number} [options.seed=5] - The same seed opens the same flowers.
 * @returns {THREE.BufferGeometry} In the layout of `geometry/plants/plant-parts.js`.
 */
export function blossomGeometry({ detail = 0, seed = 5 } = {}) {
  const shape = createPlantShape({ sway: 0.22 }),
    rng = mulberry32(seed),
    white = linear(0xf6f2ee),
    deep = linear(0xc9bcb8),
    heart = linear(0xd8b04a),
    size = [0.034, 0.042, 0.06][detail];
  for (let k = 0, n = [26, 18, 10][detail]; k < n; k++) {
    const down = Math.sqrt((k + 0.5) / n) * 1.35,
      a = k * 2.399 + rng() * 0.6;
    for (let j = 0, together = !detail && k % 3 === 0 ? 3 : 1; j < together; j++) {
      const tilt = down + (rng() - 0.5) * 0.22,
        turn = a + (rng() - 0.5) * 0.3,
        out = [Math.sin(tilt) * Math.sin(turn), Math.cos(tilt), Math.sin(tilt) * Math.cos(turn)],
        r = lerp(0.9, 1.06, rng());
      shape.floret({
        at: [out[0] * 0.5 * r, 0.05 + out[1] * 0.8 * r, out[2] * 0.5 * r],
        up: unit([out[0], out[1] + 0.35, out[2]]),
        petals: [5, 4, 2][detail],
        length: size * lerp(0.8, 1.15, rng()),
        width: size * [0.42, 0.5, 0.5][detail],
        cup: 0.35 + rng() * 0.4,
        heart: detail ? 0 : 0.007,
        colour: deep,
        tipColour: white,
        heartColour: heart,
        turn: rng() * TAU,
        tint: 1,
        light: lerp(0.7, 0.97, out[1]),
      });
    }
  }
  return shape.geometry(0.9);
}

/**
 * Creates a garden and field plant collector that gathers world matrices and tinted colours by the plants' names
 * (transforming each local matrix by `frame` when supplied, optionally applying spatial colour drift), and gives them as one
 * order (`plant.orders()`): what stands and how far it is seen.
 *
 * @param {object} [options] - Frame, colour-drift and visibility reach options.
 * @param {THREE.Matrix4 | null} [options.frame=null] - Current parent transform frame (e.g. `kitFrame`) multiplied ahead of each matrix.
 * @param {(a: number, b: number, salt: number) => number} [options.hash] - Deterministic `[0, 1)` 2D hash for per-plant colour drift share.
 * @param {((x: number, z: number, share: number, out: number[], strength: number) => void) | null} [options.colourDrift=null] - Optional spatial stand colour drift callback (`createPlantTints().standColourDrift`).
 * @param {number} [options.bloomDrift=0.12] - Colour drift strength applied to `'blossom'`.
 * @param {number} [options.foliageDrift=0.85] - Colour drift strength applied to all others.
 * @param {Record<string, number>} [options.seen=GARDEN_PLANT_SEEN] - Extra draw reach in metres by name.
 * @returns {((name: string, tone: number[], matrix: THREE.Matrix4) => void) & { orders: () => Array<{ plants: { name: string, matrices: Float32Array, colours: Float32Array }[], seen: { x: number, z: number, range: number } }> }}
 *   `name`: one of `PLANT_NAMES` (`geometry/plants/plant-models.js`). No order at all where nothing was planted.
 */
export function createPlantList({
  frame = null,
  hash = DEFAULT_HASH,
  colourDrift = null,
  bloomDrift = 0.12,
  foliageDrift = 0.85,
  seen = GARDEN_PLANT_SEEN,
} = {}) {
  const of = {};
  const at = new THREE.Matrix4();
  const plant = (name, tone, m) => {
    if (frame) at.multiplyMatrices(frame, m);
    else at.copy(m);
    _drift.fill(1);
    if (colourDrift) {
      const wx = at.elements[12];
      const wz = at.elements[14];
      const share = hash(Math.round(wx * 11), Math.round(wz * 11), 439);
      colourDrift(wx, wz, share, _drift, name === 'blossom' ? bloomDrift : foliageDrift);
    }
    of[name] ??= { m: [], t: [] };
    of[name].m.push(...at.elements);
    of[name].t.push(tone[0] * _drift[0], tone[1] * _drift[1], tone[2] * _drift[2]);
  };
  plant.orders = () => {
    const names = Object.keys(of);
    if (!names.length) return [];
    const box = new THREE.Box2(),
      point = new THREE.Vector2();
    for (const { m } of Object.values(of)) for (let i = 12; i < m.length; i += 16) box.expandByPoint(point.set(m[i], m[i + 2]));
    const { x, y: z } = box.getCenter(point);
    return [
      {
        plants: names.map(name => ({ name, matrices: new Float32Array(of[name].m), colours: new Float32Array(of[name].t) })),
        seen: { x, z, range: box.min.distanceTo(box.max) / 2 + Math.max(...names.map(name => seen[name] ?? SEEN)) },
      },
    ];
  };
  return plant;
}
