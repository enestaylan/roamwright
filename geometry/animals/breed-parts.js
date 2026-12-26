/**
 * Parts of a four-legged beast to be had alone, cut from the beast itself: an ear, a horn, a hoof. Any breed's, or one's told by a world: a ram's horn to blow, a bull's
 * horns over a door, a horse's hoof for a farrier. Each comes about the place where it was cut, in metres, the beast's nose to +z.
 *
 * ```js
 * import * as THREE from 'three';
 * import { beastPart } from 'roamwright/geometry/animals/breed-parts.js';
 * import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
 * import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
 *
 * const horn = new THREE.Mesh(geometryOf(beastPart('goat', 'horn')), creatureMaterial());
 * ```
 *
 * @level whole
 * @need a horn, an ear or a hoof by itself
 * @module
 */
import { nearestWord } from '../../runtime/kinds/nearest-word.js';
import { BONE } from '../../motion/animals/quadruped-rig.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { NO_ANIMAL_OPTIONS } from './animal-options.js';
import { breedKind } from './breeds.js';
import { familyOf } from './creature-names.js';
import { BREEDS as CANINES, breedSkins as furred } from './family-canine.js';
import { BREEDS as HOOFED, breedSkins as hoofed } from './family-hoofed.js';
import { HORN } from './horny-taper.js';

const CORONET = 0.066, // where a hoof is cut, of the beast's height
  FIELDS = { position: 3, normal: 3, color: 3, aTag: 1 };

// Which corners of the skin are the part's, by a corner's place, bone and tag; and at what share of the beast's height it is cut off.
const PARTS = {
  ear: { of: ({ bone }) => bone === BONE.earR },
  horn: { of: ({ x, bone, tag }) => x > 0 && bone === BONE.head && Math.abs(tag - HORN) < 1e-3 },
  hoof: { of: ({ x, y, z }, { high, middle }) => x > 0 && z > middle && y < 2 * CORONET * high, cut: CORONET },
};

// The bone that has the most of a corner.
function boneOf({ skinIndex, skinWeight }, corner) {
  let most = corner * 4;
  for (let k = most + 1; k < corner * 4 + 4; k++) if (skinWeight[k] > skinWeight[most]) most = k;
  return skinIndex[most];
}

// A corner of the skin with all that it carries, as rows of numbers.
const cornerOf = (skin, i) =>
  Object.fromEntries(Object.entries(FIELDS).map(([name, size]) => [name, [...skin[name].subarray(i * size, i * size + size)]]));

const between = (a, b, share) =>
  Object.fromEntries(Object.keys(FIELDS).map(name => [name, a[name].map((v, k) => v + (b[name][k] - v) * share)]));

// What is left of a triangle under a height, as corners in a ring; the edge it is cut along goes into `edges`.
function under(triangle, height, edges) {
  const ring = [],
    cut = [];
  triangle.forEach((a, k) => {
    const b = triangle[(k + 1) % 3],
      [low, next] = [a.position[1] - height, b.position[1] - height];
    if (low <= 0) ring.push(a);
    if (low <= 0 !== next <= 0) {
      const on = between(a, b, low / (low - next));
      ring.push(on);
      cut.push(on.position);
    }
  });
  if (cut.length === 2) edges.push(cut);
  return ring;
}

// The face over a cut, of the horn's own colour: each edge with the middle of them all, looking up. A loose hair that is cut as well stands apart and has none.
function lid(edges, colour) {
  const middle = [0, 1, 2].map(axis => edges.reduce((sum, [a, b]) => sum + a[axis] + b[axis], 0) / (2 * edges.length)),
    away = ([a, b]) => Math.max(...[a, b].map(end => Math.hypot(end[0] - middle[0], end[2] - middle[2]))),
    usual = edges.map(away).sort((a, b) => a - b)[edges.length >> 1],
    corner = position => ({ position, normal: [0, 127, 0], color: colour, aTag: [HORN] });
  return edges
    .filter(edge => away(edge) < 1.5 * usual)
    .flatMap(([a, b]) => {
      const up = (a[2] - middle[2]) * (b[0] - middle[0]) - (a[0] - middle[0]) * (b[2] - middle[2]) > 0;
      return (up ? [middle, a, b] : [middle, b, a]).map(corner);
    });
}

/**
 * One part of a beast, of its right side (+x).
 *
 * @param {string} kind The breed, a name of `CREATURE_NAMES` (creature-names.js) or of the world's own.
 * @param {'ear' | 'horn' | 'hoof'} part Which; a horn only where the breed has them, a hoof only of horses and cattle.
 * @param {object} [options]
 * @param {number} [options.side=1] 1 for the one of the side +x, -1 for the other.
 * @param {number} [options.detail=2] 2 near, 0 far.
 * @param {object} [options.told] What this beast has of its own, as `breedKind` takes it: `coat`, `breed`, `high`.
 * @param {import('./animal-options.js').AnimalKitOptions} [animals] What the world tells the kit: here its `kinds`.
 * @returns {{ position: Float32Array, normal: Int8Array, color: Uint8Array, aTag: Float32Array }} Its arrays, for `geometryOf`, without an index.
 */
export function beastPart(kind, part, { side = 1, detail = 2, told } = {}, animals = NO_ANIMAL_OPTIONS) {
  if (!Object.hasOwn(PARTS, part))
    throw new Error(`A beast has no "${part}" to be had alone. Did you mean "${nearestWord(part, Object.keys(PARTS))}"?`);
  if (familyOf(kind, animals) === 'bird')
    throw new Error(`"${kind}" is a bird: its parts are \`birdPart\`'s (geometry/animals/bird-parts.js).`);
  const breed = breedKind(kind, told, animals, { ...HOOFED, ...CANINES }),
    { of, cut } = PARTS[part];
  if (cut && !HOOFED[breed.family]) throw new Error(`"${kind}" goes on paws and has no hoof.`);
  const skin = atOnce((HOOFED[breed.family] ? hoofed : furred)(breed))[detail > 1 ? 1 : 0],
    { position, aTag } = skin,
    count = aTag.length,
    height = cut * breed.high,
    place = { high: breed.high, middle: middleOf(position) },
    edges = [],
    corners = [],
    chosen = i => of({ x: position[i * 3], y: position[i * 3 + 1], z: position[i * 3 + 2], bone: boneOf(skin, i), tag: aTag[i] }, place);
  for (let i = 0; i < count; i += 3) {
    if (!chosen(i) || !chosen(i + 1) || !chosen(i + 2)) continue;
    const triangle = [i, i + 1, i + 2].map(k => cornerOf(skin, k)),
      ring = cut ? under(triangle, height, edges) : triangle;
    for (let k = 2; k < ring.length; k++) corners.push(ring[0], ring[k - 1], ring[k]);
  }
  if (!corners.length) throw new Error(`"${kind}" has no ${part}.`);
  if (edges.length) corners.push(...lid(edges, corners.reduce((a, b) => (b.position[1] < a.position[1] ? b : a)).color));
  return arraysOf(corners, side, cut ? height : null);
}

// Where along it the body's middle is.
function middleOf(position) {
  let [least, most] = [Infinity, -Infinity];
  for (let i = 0; i < position.length; i += 3)
    if (position[i + 1] < 0.02) [least, most] = [Math.min(least, position[i + 2]), Math.max(most, position[i + 2])];
  return (least + most) / 2;
}

// The corners as arrays about their root: the middle of the cut, or of the lowest twentieth of what was taken.
function arraysOf(corners, side, cut) {
  const ys = corners.map(({ position }) => position[1]).sort((a, b) => a - b),
    low = ys[Math.floor(ys.length / 20)],
    root = corners.filter(({ position }) => (cut === null ? position[1] <= low : position[1] >= cut - 1e-5)),
    at = [0, 1, 2].map(axis => root.reduce((sum, { position }) => sum + position[axis], 0) / root.length),
    // the other side's is this one's mirror image, so its triangles run the other way round
    order = side < 0 ? corners.map((_, i) => corners[i - (i % 3) + [0, 2, 1][i % 3]]) : corners,
    list = (name, change) => order.flatMap(corner => corner[name].map(change));
  return {
    position: new Float32Array(list('position', (v, axis) => (v - at[axis]) * (axis ? 1 : side))),
    normal: new Int8Array(list('normal', (v, axis) => Math.round(axis ? v : v * side))),
    color: new Uint8Array(list('color', v => Math.round(v))),
    aTag: new Float32Array(order.map(corner => corner.aTag[0])),
  };
}
