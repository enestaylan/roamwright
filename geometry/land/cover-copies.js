/**
 * The plants and stones of a country, once each has its place, made into the copies they are drawn as: a matrix and a tint to each, by
 * cells of ground, so that only the cells near by are drawn. It is done on a worker or on the page, and comes out the same.
 *
 * ```js
 * import { copiesInCells, createCoverCopies } from 'roamwright/geometry/land/cover-copies.js';
 * import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
 *
 * const makeCopies = createCoverCopies({ hash: createHash(7) }),
 *   random = mulberry32(3),
 *   bushes = [[4, 0, 9, 1.1, 0.3, 0], [260, 0, 12, 0.8, 2.1, 0]]; // x, y, z, size, yaw, how steep
 * for (const cell of copiesInCells(bushes, 192)) console.log(makeCopies({ tones: [0xffffff, 0xe8e0c8] }, cell, random).matrices.length / 16);
 * ```
 * @level place
 * @need thousands of planned plants or stones turned into instanced batches, leaning and tinted
 * @module
 */
import * as THREE from 'three';
import { lerp } from '../../math/numbers/scalar.js';
import { instanceArrays, putInstance } from '../builder/instances.js';
import { TRS } from '../builder/primitives.js';

const UP = new THREE.Vector3(0, 1, 0),
  STONE_TONE = Object.freeze([0.84, 0.3]); // how bright a stone's tone is drawn, at the least and how much more

/**
 * One plant or stone in its place: `[x, y, z, size, yaw, steep, seat]`. `steep` is how far the ground there is a mountain's flank, 0 to 1. A
 * stone has a `seat`: how it leans with its slope (`seatStone`, `stones/stone-seat.js`), or null where it can lie nowhere and is left out.
 *
 * @typedef {[x: number, y: number, z: number, size: number, yaw: number, steep: number, seat?: ({ slopeX: number, slopeZ: number } | null)]} CoverPlace
 */

/**
 * How a kind is sized and tinted.
 *
 * @typedef {object} CoverLook
 * @property {number[]} tones Its tones (sRGB), one drawn for each copy.
 * @property {number[]} [steep] For a stone: as many tones again, those it takes on steep ground.
 * @property {number} [size=1] What its sizes are multiplied by.
 * @property {[least: number, most: number]} [tall] How tall it stands for its width, chosen from where it stands.
 * @property {number} [tilt=0] Radians it leans, from side to side in all.
 */

const _turn = new THREE.Quaternion(),
  _normal = new THREE.Vector3(),
  _step = new THREE.Matrix4(),
  _tone = new THREE.Color(),
  _steep = new THREE.Color(),
  _drift = [1, 1, 1];

/**
 * Leans what stands at (x, y, z) with the slope of its ground, about the point it stands on.
 *
 * @param {THREE.Matrix4} matrix Where it stands; changed.
 * @param {number} x Metres.
 * @param {number} y
 * @param {number} z
 * @param {{ slopeX: number, slopeZ: number }} slope The rise for a metre along each axis (`seatStone`).
 * @returns {THREE.Matrix4} `matrix`.
 */
export function leanWithSlope(matrix, x, y, z, { slopeX, slopeZ }) {
  _turn.setFromUnitVectors(UP, _normal.set(-slopeX, 1, -slopeZ).normalize());
  return matrix
    .premultiply(_step.makeTranslation(-x, -y, -z))
    .premultiply(_step.makeRotationFromQuaternion(_turn))
    .premultiply(_step.makeTranslation(x, y, z));
}

/**
 * Shares places out among square cells of ground.
 *
 * @param {CoverPlace[]} places
 * @param {number} [cell] Metres across a cell; left out, they all stay together.
 * @returns {Iterable<CoverPlace[]>} The places of each cell that has any, in the order they came.
 */
export function copiesInCells(places, cell) {
  if (!cell) return [places];
  const cells = new Map();
  for (const place of places) {
    const key = Math.floor(place[0] / cell) * 65536 + Math.floor(place[2] / cell);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(place);
  }
  return cells.values();
}

/**
 * Makes the maker of a kind's copies.
 *
 * @param {object} options
 * @param {(a: number, b: number, seed: number) => number} options.hash A seeded coordinate hash, for each one's height.
 * @param {(x: number, z: number, bright: number, out: number[]) => void} [options.colourDrift] Writes how the stand's colour drifts at a
 *   place, as shares of red, green and blue (`createPlantTints`); left out, plants keep their tones.
 * @param {number} [options.salt=439] Sets the heights apart from what else the hash is asked at the same place.
 * @returns {(look: CoverLook, places: CoverPlace[], random: () => number) => { matrices: Float32Array, colours: Float32Array }} Makes the
 *   copies of one batch. Every place draws the same three numbers of `random`, one left out too, so the others keep theirs.
 */
export function createCoverCopies({ hash, colourDrift, salt = 439 }) {
  return (look, places, random) => {
    const { tones, steep: steepTones, size: scale = 1, tall = [1, 1], tilt = 0 } = look,
      arrays = instanceArrays(places.filter(([, , , , , , seat]) => seat !== null).length);
    let n = 0;
    for (const [x, y, z, size, yaw, steep, seat] of places) {
      const wide = size * scale,
        height = lerp(tall[0], tall[1], hash(Math.round(x * 9), Math.round(z * 9), salt)),
        matrix = TRS(x, y, z, wide, wide * height, wide, yaw, (random() - 0.5) * tilt),
        pick = Math.floor(random() * tones.length),
        bright = random();
      if (seat === null) continue;
      if (seat) leanWithSlope(matrix, x, y, z, seat);
      _tone.setHex(tones[pick]);
      if (steepTones) {
        if (steep > 0) _tone.lerp(_steep.setHex(steepTones[pick]), steep);
        _tone.multiplyScalar(STONE_TONE[0] + STONE_TONE[1] * bright);
      } else if (colourDrift) {
        colourDrift(x, z, bright, _drift);
        _tone.r *= _drift[0];
        _tone.g *= _drift[1];
        _tone.b *= _drift[2];
      }
      putInstance(arrays, n++, matrix, _tone.r, _tone.g, _tone.b);
    }
    return arrays;
  };
}
