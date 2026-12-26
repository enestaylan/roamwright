/**
 * One part of a creature of parts by itself, cut from its skin: a dragon's head for a wall, a wing for a sail, a claw. It keeps its hide, its horns and its teeth, and the
 * cut is closed. `createCreature(kind, { only: 'wing' })` gives the same part alive, moved by all the creature does.
 *
 * ```js
 * import * as THREE from 'three';
 * import { creaturePart } from 'roamwright/geometry/animals/creature-cut.js';
 * import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
 * import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
 *
 * const trophy = new THREE.Mesh(geometryOf(creaturePart('dragon', 'head', { hide: { back: 0x30382c } })), creatureMaterial(true));
 * ```
 *
 * @level whole
 * @need a dragon's head, wing, neck, tail or leg by itself
 * @module
 */
import { nearestWord } from '../../runtime/kinds/nearest-word.js';
import { creatureAtOnce, creatureBuild } from './creature-kinds.js';
import { limbedBones } from './limbed-landmarks.js';

/** The bones of each part that may be had alone; of a pair the right one, but for `wings`. */
const PARTS = {
  head: /^(head|jaw)$/,
  neck: /^(neck2?|nape\d)$/,
  headAndNeck: /^(head|jaw|neck2?|nape\d)$/,
  tail: /^tail\d$/,
  wing: /^wing(Upper|Lower|Wrist|Digits|\d)R$/,
  wings: /^wing.*[LR]$/,
  foreLeg: /^fore[A-Z][a-z]+R$/,
  hindLeg: /^hind[A-Z][a-z]+R$/,
};

const DARK = 0.35, // how light the face of a cut is, of the hide about it
  LEVEL = 0.85, // how far a cut is laid level
  SPLINTER = 0.03; // a piece the cut went through is left out when it is less than this share of the part: the root of a spine whose tip is elsewhere

/**
 * The bone that has the most of a corner.
 *
 * @param {{ skinIndex: ArrayLike<number>, skinWeight: ArrayLike<number> }} skin Four bones and their shares for each corner.
 * @param {number} corner
 * @returns {number}
 */
export function boneOf({ skinIndex, skinWeight }, corner) {
  let most = corner * 4;
  for (let k = most + 1; k < corner * 4 + 4; k++) if (skinWeight[k] > skinWeight[most]) most = k;
  return skinIndex[most];
}

const edgeKey = (a, b) => (a < b ? `${a} ${b}` : `${b} ${a}`);

// A skin whose triangles share no corners as one whose do: which corner stands for all at its place.
function welded({ position }) {
  const first = new Map();
  return Uint32Array.from({ length: position.length / 3 }, (_, i) => {
    const key = [0, 1, 2].map(c => Math.round(position[3 * i + c] * 1e5)).join(' ');
    if (!first.has(key)) first.set(key, i);
    return first.get(key);
  });
}

// The edges along which the part was cut from the rest, each in the way its own triangle has it.
function cutEdges(index, kept) {
  const left = new Set(),
    edges = [];
  const each = (own, take) => {
    for (let i = 0; i < index.length; i += 3)
      if (!!kept[i / 3] === own) for (let k = 0; k < 3; k++) take(index[i + k], index[i + ((k + 1) % 3)]);
  };
  each(false, (a, b) => left.add(edgeKey(a, b)));
  each(true, (a, b) => left.has(edgeKey(a, b)) && edges.push([a, b]));
  return edges;
}

// The rings the edges make, each a run of corners that ends where it began; where two rings touch at a corner they are told apart. A cut across a
// sheet, as a wing's, runs from side to side and makes none: it has no hole to close.
function ringsOf(edges) {
  const next = new Map(),
    rings = [];
  for (const [a, b] of edges) next.has(a) ? next.get(a).push(b) : next.set(a, [b]);
  for (const first of next.keys())
    while (next.get(first).length) {
      const run = [first];
      for (let to; (to = next.get(run.at(-1))?.pop()) !== undefined; ) {
        const met = run.indexOf(to);
        if (met < 0) run.push(to);
        else {
          rings.push(run.slice(met));
          run.length = met + 1;
        }
      }
    }
  return rings;
}

// Leaves out of the kept triangles the splinters: small pieces, joined to nothing, that the cut went through.
function withoutSplinters(index, kept) {
  const root = Int32Array.from({ length: index.length ? 1 + index.reduce((most, i) => Math.max(most, i), 0) : 0 }, (_, i) => i),
    rootOf = i => {
      while (root[i] !== i) i = root[i] = root[root[i]];
      return i;
    },
    size = new Map(),
    cut = new Set();
  kept.forEach((own, t) => {
    if (own) for (const k of [1, 2]) root[rootOf(index[3 * t + k])] = rootOf(index[3 * t]);
  });
  kept.forEach((own, t) => own && size.set(rootOf(index[3 * t]), 1 + (size.get(rootOf(index[3 * t])) ?? 0)));
  for (const [a] of cutEdges(index, kept)) cut.add(rootOf(a));
  const least = SPLINTER * [...size.values()].reduce((sum, n) => sum + n, 0);
  kept.forEach((own, t) => {
    const piece = own && rootOf(index[3 * t]);
    if (own && cut.has(piece) && size.get(piece) < least) kept[t] = 0;
  });
}

// Which way the face of a ring looks, as long as twice its area.
function faceOf(places, middle) {
  const way = [0, 0, 0];
  places.forEach((at, k) => {
    const [a, b] = [at, places[(k + 1) % places.length]].map(place => place.map((v, c) => v - middle[c]));
    for (let c = 0; c < 3; c++) way[c] += b[(c + 1) % 3] * a[(c + 2) % 3] - b[(c + 2) % 3] * a[(c + 1) % 3];
  });
  return way;
}

// Draws the teeth of a cut, which runs along the edges of triangles, out into one even line, and lays it level, as a blade would leave it: the
// places of the ring's corners, in order.
function evened(ring, position) {
  let places = ring.map(i => [0, 1, 2].map(c => position[3 * i + c]));
  for (let pass = 0; pass < 4 + ring.length / 8; pass++)
    places = places.map((at, k) => {
      const [before, after] = [places.at(k - 1), places[(k + 1) % places.length]];
      return at.map((v, c) => 0.5 * v + 0.25 * (before[c] + after[c]));
    });
  const middle = [0, 1, 2].map(c => places.reduce((sum, at) => sum + at[c], 0) / places.length),
    way = faceOf(places, middle),
    long = Math.hypot(...way) || 1;
  return places.map(at => {
    const off = at.reduce((sum, v, c) => sum + ((v - middle[c]) * way[c]) / long, 0);
    return at.map((v, c) => v - LEVEL * off * (way[c] / long));
  });
}

/**
 * A part of a skin, with every number its corners carry.
 *
 * @param {object} skin A creature's skin as arrays, as `creatureAtOnce` gives it: `position`, the numbers of every corner by their names, and the triangles' `index`,
 *   without which every three corners are a triangle.
 * @param {string[]} bones The names of its bones in the skin's order (`limbedBones`).
 * @param {string} part `'head'`, `'neck'`, `'headAndNeck'`, `'tail'`, `'wing'`, `'wings'`, `'foreLeg'` or `'hindLeg'`.
 * @returns {{ skin: object, at: number[] }} The part's arrays, and the middle of where it was cut.
 */
export function cutPart(skin, bones, part) {
  if (!Object.hasOwn(PARTS, part))
    throw new Error(`A creature has no part "${part}" to be had alone. Did you mean "${nearestWord(part, Object.keys(PARTS))}"?`);
  const { position, index = welded(skin) } = skin,
    count = position.length / 3,
    owned = bones.map(name => PARTS[part].test(name)),
    own = Uint8Array.from({ length: count }, (_, i) => owned[boneOf(skin, i)]),
    kept = Uint8Array.from({ length: index.length / 3 }, (_, t) => own[index[3 * t]] + own[index[3 * t + 1]] + own[index[3 * t + 2]] > 1);
  if (!kept.includes(1)) throw new Error(`This creature has no ${part}`);
  withoutSplinters(index, kept);
  const corners = [], // which corner of the whole each of the part's is
    places = new Map(),
    placeOf = i => {
      if (!places.has(i)) places.set(i, corners.push(i) - 1);
      return places.get(i);
    },
    triangles = [];
  for (let t = 0; t < kept.length; t++) if (kept[t]) for (let k = 0; k < 3; k++) triangles.push(placeOf(index[3 * t + k]));
  const rings = ringsOf(cutEdges(index, kept)).filter(ring => ring.length > 2),
    lids = rings.map(ring => {
      const from = corners.length;
      corners.push(...ring, ring[0]);
      for (let k = 0; k < ring.length; k++) triangles.push(from + ((k + 1) % ring.length), from + k, from + ring.length);
      return { from, ring, line: evened(ring, position) };
    }),
    out = {};
  for (const [name, all] of Object.entries(skin)) {
    if (name === 'index' || !ArrayBuffer.isView(all)) continue;
    const size = all.length / count;
    out[name] = new all.constructor(corners.length * size);
    corners.forEach((i, to) => out[name].set(all.subarray(i * size, i * size + size), to * size));
  }
  for (const { from, ring, line } of lids) {
    line.forEach((at, k) => [from + k, placeOf(ring[k])].forEach(i => out.position.set(at, 3 * i)));
    close(out, from, line);
  }
  out.index = Uint32Array.from(triangles);
  const all = lids.flatMap(({ line }) => line);
  return { skin: out, at: [0, 1, 2].map(c => all.reduce((sum, at) => sum + at[c], 0) / (all.length || 1)) };
}

// Lays the face of one cut flat between its edge and its middle, and darkens it.
function close({ position, normal, color }, from, line) {
  const count = line.length,
    middle = [0, 1, 2].map(c => line.reduce((sum, at) => sum + at[c], 0) / count),
    way = faceOf(line, middle),
    long = Math.hypot(...way) || 1,
    full = normal instanceof Float32Array ? 1 : 2 ** (8 * normal.BYTES_PER_ELEMENT - 1) - 1;
  position.set(middle, 3 * (from + count));
  for (let i = from; i <= from + count; i++)
    for (let c = 0; c < 3; c++) {
      normal[3 * i + c] = (way[c] / long) * full;
      color[3 * i + c] *= DARK;
    }
}

/**
 * One part of a creature as still arrays about the place where it was cut, its creature's nose to +z.
 *
 * @param {string} kind The creature, one of parts: the engine's own or told by `defineKind`.
 * @param {string} part Which part, as `cutPart` takes it.
 * @param {object} [told] What the creature is told, as `creatureBuild` takes it.
 * @param {object} [options]
 * @param {number} [options.level=3] How fine it is: 1 far off to 3 near.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own kinds.
 * @returns {object} The arrays for `geometryOf` (geometry/builder/builder.js), in metres.
 */
export function creaturePart(kind, part, told, { level = 3, kinds } = {}) {
  const build = creatureBuild(kind, told, kinds),
    { skin, at } = cutPart(creatureAtOnce(build, { level }), limbedBones(build), part),
    { skinIndex: _, skinWeight: __, ...still } = skin;
  for (let i = 0; i < still.position.length; i++) still.position[i] -= at[i % 3];
  return still;
}
