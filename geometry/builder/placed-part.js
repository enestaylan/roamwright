/**
 * Parts that stand anywhere on a joint, once or many times over: a shift and a turn from the joint, a mirrored pair, a row, a ring, or a list of
 * places. So a front takes four pillars, a rotunda sixteen, a street six lamps and a wall its windows from one line of a recipe, with no loop
 * round it.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { jointAt } from 'roamwright/geometry/builder/assemble.js';
 * import { placedPart } from 'roamwright/geometry/builder/placed-part.js';
 *
 * const bollard = placedPart('bollard', { high: [0.9, 0.2, 3, 'm'] }, (into, own) => {
 *   into.M = own.at;
 *   into.box(0, 0, 0, 0.3, own.high, 0.3, [0.4, 0.4, 0.38]);
 *   into.M = null;
 *   return { top: jointAt(own, 0) };
 * });
 * const quay = new GeometryBuilder();
 * bollard(quay, { row: 5, gap: 2.4 }); // five in a row, their middle on the joint
 * bollard(quay, { aside: 3, ahead: 4, pair: true }); // and one on either side
 * bollard(quay, { ring: 12, ahead: 6 }); // twelve in a circle, 6 m from the middle, each facing out
 * ```
 *
 * @level part
 * @need one part many times: a pair, a row, or wherever a list says
 * @module
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { definePart, jointAt } from './assemble.js';
import { TRS } from './primitives.js';

/** What every placed part is told beside its own words. Metres from its joint, and radians. */
export const PLACES = Object.freeze({
  aside: [0, -500, 500, 'm'],
  up: [0, -200, 500, 'm'],
  ahead: [0, -500, 500, 'm'],
  turn: [0, -7, 7, 'rad'], // about the upright
  tip: [0, -7, 7, 'rad'], // its head forward
  roll: [0, -7, 7, 'rad'], // its head to the left
  pair: [false], // another like it on the other side, mirrored: `aside`, `turn` and `roll` the other way
  row: [1, 0, 2000], // how many stand side by side, their middle where one would be
  gap: [1, -200, 200, 'm'], // from one of the row to the next
  rowAlong: ['aside'], // `aside`, `up` or `ahead`: the way the row runs
  spread: [null, -50, 200, 'm'], // in place of `gap`: the row fills what it stands on, its first and last so far in from the ends
  ring: [1, 1, 2000], // how many stand round the joint in a circle, `ahead` from its middle, each turned to face out; with
  // `spread`, so far in from the rim of what it stands on
  ringFrom: [0, -7, 7, 'rad'], // where on the circle the first of them stands, from the front
  onGround: [false], // `up` is counted from the ground there, where the site says how high that is (`groundAt(x, z)`, metres over its own);
  // 'laid', and it is tipped as the ground runs, as a board or a slab lies
  uncut: [false], // drawn as one mass of living rock or of earth, where its kit's builder would lay the courses of a wall over it
  places: [null], // a list of `[aside, up, ahead, turn, tip, roll]`, each counted from the place above; one may be cut short, or be a table of words
  // of the part's own that differ there: `{ aside: 3, high: 2 }`
});

const WAYS = ['aside', 'up', 'ahead'],
  WORDS = ['aside', 'up', 'ahead', 'turn', 'tip', 'roll'];

// How long what it stands on is across, or the other way, for what is spread over it.
function roomOf({ fits }, line) {
  const room = line === 0 ? fits?.wide : fits?.deep;
  if (room === undefined) throw new Error('What is `spread` has to stand on something: it takes its length from there');
  return room;
}
// From one of a row to the next where it fills the joint it stands on: across it, or along the other way of it.
function gapOf(own, line) {
  const { row, spread } = own,
    room = roomOf(own, line);
  return row > 1 ? (room - 2 * spread) / (row - 1) : 0;
}
// A place taken round the upright of the joint.
function turnedBy(place, around) {
  if (!around) return place;
  const [x, y, z, turn, tip, roll] = place,
    c = Math.cos(around),
    s = Math.sin(around);
  return [x * c + z * s, y, z * c - x * s, turn + around, tip, roll];
}

// Where it is to be built: a list of the six numbers of a place, each with the words that differ there and the side of the pair it is on.
function* everyPlace(own) {
  const from = WORDS.map(word => own[word]);
  const line = WAYS.indexOf(own.rowAlong);
  if (line < 0) throw new Error(`A row runs ${WAYS.join(', ')}, not "${own.rowAlong}"`);
  const { spread, ring } = own,
    gap = spread === null || ring > 1 ? own.gap : gapOf(own, line);
  if (spread !== null && ring > 1) from[2] += roomOf(own, 0) / 2 - spread;
  for (const place of own.places ?? [[]]) {
    const listed = Array.isArray(place),
      moved = from.map((value, i) => value + ((listed ? place[i] : place[WORDS[i]]) ?? 0));
    for (let i = 0; i < own.row; i++) {
      const each = [...moved],
        words = listed ? null : place;
      each[line] += (i - (own.row - 1) / 2) * gap;
      const other = own.pair && [-each[0], each[1], each[2], -each[3], each[4], -each[5]];
      for (let k = 0; k < own.ring; k++) {
        const around = own.ringFrom + (k * 2 * Math.PI) / own.ring;
        yield { place: turnedBy(each, around), side: 1, words };
        if (other) yield { place: turnedBy(other, around), side: -1, words };
      }
    }
  }
}

// Sets a place on the ground under it; `laid`, it is tipped about its joint as the ground runs there, over half a metre to each side.
const UPRIGHT = new Vector3(0, 1, 0);
function toGround(frame, groundAt, laid) {
  const { elements } = frame,
    [x, z] = [elements[12], elements[14]];
  if (laid) {
    const normal = new Vector3(groundAt(x - 0.5, z) - groundAt(x + 0.5, z), 1, groundAt(x, z - 0.5) - groundAt(x, z + 0.5)).normalize(),
      from = new Vector3().setFromMatrixPosition(frame);
    frame.premultiply(new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(UPRIGHT, normal))).setPosition(from);
  }
  elements[13] += groundAt(x, z);
}

// Has what the part writes into the builders of its stuffs (`stuff`, `ringStuff`) drawn as rock or earth.
function uncutly(into, told, make) {
  const stuffs = Object.keys(told).filter(word => /stuff$/i.test(word) && told[word]),
    builders = [...new Set(into.box ? [into] : stuffs.map(word => into[told[word]]))];
  if (!builders.length) throw new Error('What is `uncut` goes into a builder of its kit, said with `stuff`');
  let build = () => make(into, told),
    joints;
  for (const builder of builders) {
    const within = build;
    build = () => builder.addUncut(() => (joints = within())) && joints;
  }
  return build();
}

/**
 * Makes a part that can stand in many places, as `definePart` makes one that stands in one.
 *
 * @param {string} name What it calls itself when it is told something wrong.
 * @param {Object<string, Array>} takes Its own words, as `definePart` takes them. It takes those of `PLACES` besides.
 * @param {(into: object, told: object) => object} make Writes one of it, and gives back its joints. It is told, beside what a part is always
 *   told, `side`: 1, or -1 for the mirrored one of a pair, and `nth`, which of them it is.
 * @returns {Function} `(into, options) => joints`: a list where it was built more than once.
 */
export function placedPart(name, takes, make) {
  const taken = Object.keys(takes).filter(word => word in PLACES);
  if (taken.length)
    throw new Error(`${name} has a word of its own that says where a part stands: ${taken.join(', ')}. Give it another name`);
  const checkPlaces = places => {
    for (const place of places ?? []) if (!Array.isArray(place)) check(place);
  };
  const part = definePart(name, { ...PLACES, ...takes }, (into, own) => {
    const made = [];
    checkPlaces(own.places);
    for (const { place, side, words } of everyPlace(own)) {
      const [x, y, z, turn, tip, roll] = place,
        nth = made.length,
        moved = TRS(x, y, z, 1, 1, 1, turn, tip, roll).clone(),
        told = { ...own, at: own.at ? moved.premultiply(own.at) : moved, seed: own.seed + nth, side, nth };
      if (own.onGround && into.groundAt) toGround(told.at, into.groundAt, own.onGround === 'laid');
      if (words) for (const word in words) if (!WORDS.includes(word)) told[word] = words[word];
      made.push(told.uncut ? uncutly(into, told, make) : make(into, told));
    }
    return made.length === 1 ? made[0] : made;
  });
  const { check } = part;
  part.check = options => {
    check(options);
    checkPlaces(options.places);
  };
  return part;
}

/**
 * How the ground runs under a part that stands `onGround`, for one that is spread over a piece of it.
 *
 * @param {object} into The site.
 * @param {{ at: import('three').Matrix4, onGround: boolean | string }} own What the part was told.
 * @returns {(x: number, z: number) => number} Metres of the ground over the part's joint at a point of the part's own frame; 0 everywhere where it
 *   does not stand on it, or the site does not know.
 */
export function groundUnder(into, { at, onGround }) {
  if (!onGround || !into.groundAt) return () => 0;
  const e = at.elements;
  return (x, z) => into.groundAt(e[0] * x + e[8] * z + e[12], e[2] * x + e[10] * z + e[14]) - e[13];
}

/**
 * A joint and nothing else: where a part that is not placed by itself is to stand, such as a roof over walls that are several pieces. Its joint:
 * `top`, as `wide` and `deep` as it is told.
 */
export const stand = placedPart('stand', { wide: [null, 0.01, 2000, 'm'], deep: [null, 0.01, 2000, 'm'] }, (into, own) => {
  const { wide, deep } = own;
  return { top: { ...jointAt(own, 0), wide: wide ?? own.fits?.wide, deep: deep ?? own.fits?.deep } };
});
