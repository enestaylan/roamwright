/**
 * Bands round a limb as it is, clothed or bare: bracelets, bindings on a sleeve, rings on fingers. Each is measured on the points of what it goes round, so it lies on any
 * body, sleeve or hand, and it bends with them.
 *
 * ```js
 * import { bandRound } from 'roamwright/geometry/people/worn-bands.js';
 *
 * // points of a limb a metre long and eight centimetres thick, each with how far down it lies and the bones it follows
 * const points = Array.from({ length: 900 }, (_, i) => ({ at: [0.04 * Math.cos(i), 1 - i / 900, 0.04 * Math.sin(i)], bones: [0, 1], down: i / 900 }));
 * bandRound(into, points, { down: 0.6, wide: 0.012, thick: 0.002, colour: { color: 0xcecabd, of: 'plate' } });
 * ```
 *
 * People have them by the words `armBands` and `fingerRings` of their look (figure-body.js):
 *
 * ```js
 * import { createPerson } from 'roamwright/rendering/people/person.js';
 *
 * const strap = { bare: true, heights: [-0.656], width: 0.017, colour: { color: 0x15120f, of: 'leather' } };
 * createPerson({ armBands: { left: { ...strap, dial: { colour: 0xe8e8e4, rim: 0x94979b } } } }); // a watch
 * createPerson({ armBands: { right: { bare: true, heights: [-0.64, -0.652], width: 0.006, colour: 0xc9a13b } } }); // two bangles
 * createPerson({ fingerRings: { left: { 2: { colour: 0x8a8e92, wide: 0.0044, stone: { colour: 0x16110f } } } } }); // a ring with a stone
 * ```
 *
 * @level part
 * @need a bracelet, a bound sleeve or a ring on somebody
 * @module
 */
import { cross, unit } from '../../math/numbers/vectors.js';
import { TAU } from '../../math/numbers/scalar.js';
import { KIND, garmentTag } from '../bodies/garment-tags.js';
import { paint } from '../builder/stuff.js';
import { C } from '../builder/primitives.js';
import { armShare, downArm, shares } from './body-build.js';
import { knob } from './garment-fittings.js';

const ROUND = 20, // corners round an arm,
  FINGER_ROUND = 14, // round a finger
  DIAL_ROUND = 28, // and round the dial of a watch
  REACH = 0.03, // how far to both sides of a band a limb's direction is taken from, metres
  NEAR = 0.008, // and the points it lies on, at least
  BETWEEN = 6, // into so many parts each edge of a mesh is cut to measure it
  SMOOTHED = 2, // how often each corner is evened with its neighbours, so that a fold makes no dent in metal
  // the section of a band: how far from its middle, as a share of half its width, and how far out, as a share of its thickness
  SECTION = [
    [-1, 0],
    [-0.72, 1],
    [0.72, 1],
    [1, 0],
  ],
  // the hands of a watch: how far round each points (radians), how long it is, of the dial, and half its breadth (metres)
  DIAL_HANDS = [
    [-1.05, 0.5, 0.0008],
    [0.95, 0.74, 0.0005],
  ],
  RING = { down: 0.029, wide: 0.0042, thick: 0.0012, beside: 0.0115 }; // of a finger, from its knuckle, metres

/**
 * A point of a limb.
 * @typedef {{ at: number[], bones: number[], down: number }} LimbPoint Where it is, the bones it follows (bone, share, bone, share …), how far down the limb it lies.
 */

// The middle of all they reach to: their mean would lie where a mesh has most points.
const middleOf = points =>
  [0, 1, 2].map(k => {
    let [low, high] = [Infinity, -Infinity];
    for (const { at } of points) [low, high] = [Math.min(low, at[k]), Math.max(high, at[k])];
    return (low + high) / 2;
  });

/**
 * Builds one.
 *
 * @param {object} into The builder.
 * @param {LimbPoint[]} points Of the limb and of whatever lies on it; the outermost count.
 * @param {object} options
 * @param {number} options.down How far down the limb it is, in the measure the points have.
 * @param {number} options.wide How wide it is, metres.
 * @param {number} [options.thick=0.003] How far it stands off.
 * @param {import('../builder/stuff.js').Stuff} options.colour A plain colour is metal.
 * @param {number} [options.sides=20] Corners round it.
 * @param {number} [options.near] How far to either side points still count.
 * @returns {boolean} False where there was nothing to put it round.
 */
export function bandRound(into, points, { down, wide, thick = 0.003, colour, sides = ROUND, near = Math.max(NEAR, wide / 2) }) {
  const above = points.filter(p => p.down < down && p.down > down - REACH),
    below = points.filter(p => p.down >= down && p.down < down + REACH),
    here = points.filter(p => Math.abs(p.down - down) < near);
  if (!above.length || here.length < 3) return false;
  const from = middleOf(above),
    along = unit(middleOf(below.length ? below : here).map((v, k) => v - from[k])), // (a limb may end just under it)
    aside = unit(cross(along, Math.abs(along[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])),
    ahead = cross(along, aside);
  let middle = middleOf(here),
    round = [];
  // its corners are the outermost points in each direction, and its middle that of those corners
  for (let turn = 0; turn < 2; turn++) {
    round = cornersOf(here, middle, [aside, ahead], sides);
    middle = middle.map((v, k) => v + round.reduce((sum, { out }, i) => sum + out * wayOf(i, sides, aside, ahead)[k], 0) / sides);
  }
  round = cornersOf(here, middle, [aside, ahead], sides);
  for (let i = 0; i < SMOOTHED; i++) {
    const outs = round.map(({ out }) => out);
    round.forEach((corner, k) => (corner.out = Math.max(outs[k], (outs[(k + 1) % sides] + outs[(k + sides - 1) % sides]) / 2)));
  }
  const tone = paint(into, colour),
    before = into.tv;
  into.tv = into.tags?.get(tone) ?? garmentTag(0.1, KIND.plate);
  const first = into.count / 3;
  for (const [share, high] of SECTION)
    round.forEach(({ out, bones }, i) => {
      const way = wayOf(i, sides, aside, ahead),
        facing = unit(way.map((v, k) => v * (high ? 1 : 0.5) + along[k] * Math.sign(share) * (high ? 0.35 : 1)));
      into.raw(
        ...middle.map((v, k) => v + way[k] * (out + thick * high) + along[k] * share * (wide / 2)),
        ...facing,
        ...tone,
        bones[0],
        bones[2] ?? bones[0],
        bones.length > 2 ? bones[1] / (bones[1] + bones[3]) : 1,
      );
    });
  const index = [];
  for (let ring = 0; ring + 1 < SECTION.length; ring++)
    for (let i = 0; i < sides; i++) {
      const [a, b] = [ring * sides + i, ring * sides + ((i + 1) % sides)];
      index.push(a, b, a + sides, b, b + sides, a + sides);
    }
  into.triangles(first, index);
  into.tv = before;
  return true;
}

const wayOf = (i, sides, aside, ahead) => {
  const a = (i / sides) * TAU;
  return aside.map((v, k) => v * Math.cos(a) + ahead[k] * Math.sin(a));
};
// For each direction round `middle` how far out the limb's furthest point there is, and the bones that one follows.
function cornersOf(points, middle, [aside, ahead], sides) {
  const found = Array.from({ length: sides }, () => ({ out: 0, bones: points[0].bones }));
  for (const { at, bones } of points) {
    const d = at.map((v, k) => v - middle[k]),
      [u, v] = [aside, ahead].map(way => way[0] * d[0] + way[1] * d[1] + way[2] * d[2]),
      i = Math.round(((Math.atan2(v, u) + TAU) / TAU) * sides) % sides,
      out = Math.hypot(u, v);
    if (out > found[i].out) found[i] = { out, bones };
  }
  // a direction in which no point lies has what is between those beside it
  const known = found.map((corner, i) => (corner.out ? i : -1)).filter(i => i >= 0);
  return found.map((corner, i) => {
    if (corner.out) return corner;
    const after = known.find(k => k > i) ?? known[0] + sides,
      previous = known.findLast(k => k < i) ?? known.at(-1) - sides,
      t = (i - previous) / (after - previous),
      [a, b] = [found[(previous + sides) % sides], found[after % sides]];
    return { out: a.out * (1 - t) + b.out * t, bones: t < 0.5 ? a.bones : b.bones };
  });
}

/** The points of a surface on one arm near its bands, and what lies between them along its triangles: a sleeve's few points are not all of its folds. */
function armPoints({ at, base, index, bones }, side, fem, { heights, width }) {
  const near = width + 2 * REACH,
    own = Array.from({ length: at.length / 3 }, (_, i) => {
      const [x, y] = [base[i * 3], base[i * 3 + 1]];
      if (x * side <= 0 || armShare(x, y, fem) <= 0.5) return null;
      const down = downArm(x, y, fem);
      if (!heights.some(height => Math.abs(down + height) < near)) return null;
      return { at: [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]], bones: bones?.[i] ?? shares(x, y, fem, true), down };
    }),
    found = own.filter(Boolean);
  for (let corner = 0; corner < index.length; corner++) {
    const [a, b] = [own[index[corner]], own[index[corner % 3 === 2 ? corner - 2 : corner + 1]]];
    if (!a || !b) continue;
    for (let step = 1; step < BETWEEN; step++) {
      const t = step / BETWEEN;
      found.push({
        at: a.at.map((v, k) => v + (b.at[k] - v) * t),
        bones: t < 0.5 ? a.bones : b.bones,
        down: a.down + (b.down - a.down) * t,
      });
    }
  }
  return found;
}

// The bands of one arm on the points of what they go round, and the dial of a watch on them.
function layBands(body, points, { heights, width, colour, dial }, side) {
  for (const height of heights) {
    const laid = bandRound(body, points, { down: -height, wide: width, colour });
    if (laid && dial) addDial(body, points, { down: -height, side, ...dial });
  }
}

/**
 * The bands that lie on the bare wrist itself (`armBands` that are `bare`), in or under the end of a sleeve that hangs over it: a watch, a bracelet.
 *
 * @param {object} fig The figure being made: its `body` and its look, `L`.
 * @param {object} made The hand as it was made, whose skin the wrist is: `at`, `rest` and `bones` of its points (hand-skin.js).
 * @param {-1 | 1} side -1 the left.
 */
export function addWristBands({ body, L: look }, made, side) {
  const told = look.armBands?.[side < 0 ? 'left' : 'right'];
  if (!told?.bare) return;
  const lowest = Math.min(...told.heights) - 2 * REACH,
    points = [];
  made.bones.forEach((bones, i) => {
    const y = made.rest[i * 3 + 1];
    if (y > lowest) points.push({ at: [made.at[i * 3], made.at[i * 3 + 1], made.at[i * 3 + 2]], bones, down: -y });
  });
  layBands(body, points, told, side);
}

/**
 * The bands a look has round its arms (`armBands`), on a person's own skin and the clothes over it.
 *
 * @param {object} fig The figure being made: its `body` and its look, `L`.
 * @param {Array<{ at: ArrayLike<number>, base: ArrayLike<number>, index: ArrayLike<number>, bones?: number[][] }>} surfaces The skin, and each piece of clothing as it is drawn (`drawnCloth`), with where
 *   each point is on the sculpted body, and what it follows if that is not the body's own there.
 * @param {0 | 1} fem Which body that is.
 */
export function addArmBands(fig, surfaces, fem) {
  const { body, L: look } = fig;
  for (const [hand, side] of [
    ['left', -1],
    ['right', 1],
  ]) {
    const told = look.armBands?.[hand];
    if (!told) continue;
    if (told.bare) continue; // (addWristBands)
    const points = surfaces.flatMap(surface => armPoints(surface, side, fem, told));
    layBands(body, points, told, side);
  }
}

// The dial of a watch, on the outer side of a wrist: a flat case with its rim, the face let into it, and two hands.
// A stone in its setting on the back of a finger.
function setStone(body, made, points, { colour, metal, radius = 0.0052, long = 1.35 }) {
  const near = points.filter(p => Math.abs(p.down - RING.down) < RING.wide * 1.5);
  if (!near.length) return;
  // the back of a finger is what faces away from the palm
  const { i, at, bones } = near.reduce((best, p) => (made.facing[p.i * 3] < made.facing[best.i * 3] ? p : best)),
    on = { p: at, n: unit([0, 1, 2].map(k => made.normal[i * 3 + k])), follows: bones },
    before = body.tv;
  body.tv = garmentTag(0.1, KIND.plate);
  knob(body, on, { radius: radius * 1.22, high: RING.thick * 1.9, long, sides: FINGER_ROUND, colour: C(metal), rings: [[1, -0.6, 1], [1, 0.8, 0.6], [0.8, 1, 0.2]] }); // prettier-ignore
  const lifted = { ...on, p: at.map((v, k) => v + on.n[k] * RING.thick * 1.5) };
  knob(body, lifted, { radius, high: radius * 0.42, long, sides: FINGER_ROUND, colour: C(colour), rings: [[1, 0, 0.8], [0.8, 0.6, 0.5], [0.42, 0.93, 0.2]] }); // prettier-ignore
  body.tv = before;
}

// The dial of a watch on a wrist, with its marks and hands.
function addDial(body, points, { down, side, radius = 0.019, high = 0.008, colour, rim, hands = 0x20242c }) {
  const here = points.filter(p => Math.abs(p.down - down) < radius * 0.6),
    middle = middleOf(here),
    way = unit([side, 0.1, 0.25]),
    reach = ({ at }) => at.reduce((sum, v, k) => sum + (v - middle[k]) * way[k], 0),
    outer = here.reduce((best, p) => (reach(p) > reach(best) ? p : best)),
    on = { p: middle.map((v, k) => v + way[k] * (reach(outer) + 0.001)), n: way, follows: outer.bones },
    before = body.tv;
  body.tv = garmentTag(0.1, KIND.plate);
  const rings = { sides: DIAL_ROUND, radius, high };
  knob(body, on, { ...rings, colour: C(rim), rings: [[1, 0, 0.9], [1, 0.8, 0.8], [0.93, 1.14, 0.2], [0.87, 1, 0.1]] }); // prettier-ignore
  body.tv = garmentTag(0.1, KIND.linen);
  const lifted = { ...on, p: on.p.map((v, k) => v + way[k] * high * 1.01) };
  knob(body, lifted, { ...rings, high: 0.0004, colour: C(colour), rings: [[0.87, 0, 0], [0.86, 1, 0], [0.02, 1, 0]] }); // prettier-ignore
  const across = unit(cross([0, 1, 0], way)),
    up = cross(way, across);
  // ten past ten, as a watch is shown, and a mark at every hour
  const marks = Array.from({ length: 12 }, (_, hour) => [(hour / 12) * TAU, 0.8, hour % 3 ? 0.0002 : 0.0004, 0.68]);
  for (const [turn, long, broad, from = -0.12 * long] of [...marks, ...DIAL_HANDS]) {
    const run = across.map((v, k) => v * Math.sin(turn) + up[k] * Math.cos(turn)),
      beside = cross(way, run),
      first = body.count / 3;
    // prettier-ignore
    for (const [along, off] of [[from, -1], [from, 1], [long, 1], [long, -1]])
      body.raw(
        ...lifted.p.map((v, k) => v + way[k] * 0.0009 + run[k] * along * radius + beside[k] * off * broad),
        ...way,
        ...C(hands),
        outer.bones[0],
        outer.bones[2] ?? outer.bones[0],
        outer.bones.length > 2 ? outer.bones[1] / (outer.bones[1] + outer.bones[3]) : 1,
      );
    body.triangles(first, [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]);
  }
  body.tv = before;
}

/**
 * The rings on the fingers of one hand of a look (`fingerRings`).
 *
 * @param {object} fig The figure being made: its `body`, its look, `L`, and the build of its `hand`.
 * @param {object} made The hand as it was made: `at`, `rest` and `bones` of its points (hand-skin.js).
 * @param {-1 | 1} side -1 the left.
 */
export function addFingerRings(fig, made, side) {
  const { body, L: look, hand: of } = fig;
  for (const [finger, ring] of Object.entries(look.fingerRings?.[side < 0 ? 'left' : 'right'] ?? {})) {
    if (finger >= of.fingers) continue;
    const [, high, beside] = of.root[finger],
      { wide = RING.wide, thick = RING.thick, stone = null, colour } = ring?.colour === undefined ? { colour: ring } : ring,
      points = [];
    made.bones.forEach((bones, i) => {
      if (Math.abs(made.rest[i * 3 + 2] - beside) < RING.beside)
        points.push({ at: [made.at[i * 3], made.at[i * 3 + 1], made.at[i * 3 + 2]], bones, down: high - made.rest[i * 3 + 1], i });
    });
    if (bandRound(body, points, { down: RING.down, wide, thick, colour, sides: FINGER_ROUND, near: wide }) && stone)
      setStone(body, made, points, { metal: colour, ...stone });
  }
}
