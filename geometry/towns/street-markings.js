/**
 * What is painted on a street and let into it: the line between the two ways, lane lines, crossings with their stop lines, bays for
 * standing cars, gullies along the kerbs and manhole covers. Thin faces for a material that lifts them off the road
 * (`rendering/towns/city-material.js`, `decal`). Worker-safe.
 *
 * ```js
 * const { legs } = planStreets({ lines: [{ kind: 'street', points: [[-90, 0], [90, 0]] }] }),
 *   faces = new CityFaces();
 * markStreet(faces, legs[0], { heightAt: groundAt });
 * const bays = parkingBays(legs[0]);
 * ```
 *
 * @level place
 * @need white lines, crossings, parking bays and manholes on a street
 * @module
 */

import { C } from '../builder/primitives.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { SURFACE } from '../builder/city-surface.js';
import { beside, sectionAt } from './street-plan.js';
import { STREET_LEVELS } from './street-kinds.js';

/** Sizes of what is painted on a road, metres, and its colours, linear. */
export const MARKINGS = Object.freeze({
  line: 0.12,
  dash: 3,
  gap: 4.5,
  bar: 0.5,
  stop: 0.4,
  stopBefore: 1.6, // from a crossing to the line where cars wait
  bay: 5.4,
  white: C(0xd9d8d0),
  yellow: C(0xd2a640),
  iron: C(0x34322f),
});
const LIFT = 0.006; // metres off the road
const GULLY = { every: 24, long: 0.5, wide: 0.42 };
const COVER = { every: 31, half: 0.33 };

// A painter for one leg: faces square to the street between two places along it and two offsets.
function painterOf(faces, leg, heightAt, sky) {
  const { half, way } = leg;
  return (from, to, left, right) => {
    const pieces = Math.max(1, Math.ceil((to - from) / 6));
    for (let i = 0; i < pieces; i++) {
      const near = sectionAt(way, from + ((to - from) * i) / pieces),
        far = sectionAt(way, from + ((to - from) * (i + 1)) / pieces),
        corner = (section, offset) => {
          const [x, z] = beside(section, offset);
          return [x, heightAt(section.x, section.z) + (STREET_LEVELS.gutter * Math.abs(offset)) / half + LIFT, z];
        };
      faces.ground(
        [corner(near, left), corner(near, right), corner(far, left), corner(far, right)],
        [
          [left, near.s],
          [right, near.s],
          [left, far.s],
          [right, far.s],
        ],
        sky,
      );
    }
  };
}

function paintLines(paint, leg, from, to) {
  const { line, dash, gap } = MARKINGS,
    { lanes, laneWidth, centre } = leg;
  const dashes = offset => {
    for (let s = from + 1; s + dash < to; s += dash + gap) paint(s, s + dash, offset + line / 2, offset - line / 2);
  };
  if (centre === 'double') {
    paint(from, to, line * 1.5, line * 0.5);
    paint(from, to, -line * 0.5, -line * 1.5);
  } else if (centre === 'dashed') dashes(0);
  for (let lane = 1; lane < lanes / 2; lane++) {
    dashes(lane * laneWidth);
    dashes(-lane * laneWidth);
  }
}

function paintCrossing(paint, leg, end, drive) {
  const [from, to] = leg.crossings[end],
    { bar, stop, stopBefore } = MARKINGS,
    { half, parking } = leg,
    bars = Math.floor(half / bar),
    first = ((bars % 2 ? bars : bars - 1) * bar) / 2;
  for (let left = first + bar / 2; left - bar >= -half + 0.1; left -= bar * 2) if (left <= half - 0.1) paint(from, to, left, left - bar);
  // cars come to it from the leg's own length: on the first crossing they drive towards its beginning
  const side = (end ? -1 : 1) * (drive === 'left' ? -1 : 1),
    road = half - parking,
    at = end ? from - stopBefore - stop : to + stopBefore;
  if (side > 0) paint(at, at + stop, road - 0.1, 0.1);
  else paint(at, at + stop, -0.1, -road + 0.1);
}

// Between which places along a street its lines run: clear of the crossings and of the lines cars stop at.
const linesOf = ({ crossings, cut, way }) => [
  crossings[0] ? crossings[0][1] + MARKINGS.stopBefore + MARKINGS.stop : cut[0] + 1.5,
  crossings[1] ? crossings[1][0] - MARKINGS.stopBefore - MARKINGS.stop : way.length - cut[1] - 1.5,
];

/**
 * The bays for standing cars along both sides of a street, as they are painted on it.
 *
 * @param {object} leg The street, one of the plan's `legs`.
 * @returns {{ start: number, count: number, bay: number, offset: number }} Where the first begins, metres along the street; how many
 *   there are on each side and how long each is; and how far their middle is from that of the street, metres.
 */
export function parkingBays(leg) {
  const { half, parking } = leg,
    { bay } = MARKINGS,
    [begin, end] = linesOf(leg),
    [from, to] = [begin + 3, end - 3],
    count = parking && leg.surface === 'asphalt' && end - begin > 12 ? Math.max(0, Math.floor((to - from) / bay)) : 0;
  return { start: from + (to - from - count * bay) / 2, count, bay, offset: half - parking / 2 };
}

function paintBays(paint, leg) {
  const { half, laneWidth, lanes } = leg,
    { line } = MARKINGS,
    road = (lanes * laneWidth) / 2,
    { start, count, bay } = parkingBays(leg);
  if (count < 1) return;
  for (const side of [1, -1]) {
    const across = (s, inner, outer) => paint(s, s + line, side > 0 ? outer : -inner, side > 0 ? inner : -outer);
    for (let i = 0; i <= count; i++) across(start + i * bay, road + 0.05, half - 0.3);
  }
}

/**
 * Paints one street and lets its gullies and covers in.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What the faces are added to.
 * @param {object} leg The street, one of the plan's `legs`.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.heightAt The ground's height, metres, as the street was laid by.
 * @param {number} [options.seed=0] Which covers lie where.
 * @param {'right' | 'left'} [options.drive='right'] The side of the road cars keep to.
 * @param {number} [options.sky=0.7] The share of the sky the road sees, 0 to 1.
 */
export function markStreet(faces, leg, { heightAt, seed = 0, drive = 'right', sky = 0.7 }) {
  const { half, parking, lanes, crossings, surface } = leg,
    random = mulberry32(seed),
    paint = painterOf(faces, leg, heightAt, sky),
    [begin, end] = linesOf(leg);
  if (surface === 'asphalt') {
    faces.use(SURFACE.marking, leg.centre === 'double' ? MARKINGS.yellow : MARKINGS.white, 0.35 + random() * 0.3, 0);
    if (end - begin > 6) paintLines(paint, leg, begin, end);
    faces.use(SURFACE.marking, MARKINGS.white, 0.3 + random() * 0.4, 0);
    paintBays(paint, leg);
    crossings.forEach((span, i) => span && paintCrossing(paint, leg, i, drive));
  }
  faces.use(SURFACE.metal, MARKINGS.iron, 0.8, 0);
  const { every, long, wide } = GULLY;
  for (let s = begin + 2 + random() * 6; s < end - 1; s += every) {
    paint(s, s + long, half - 0.02, half - wide);
    paint(s + 3, s + 3 + long, -half + wide, -half + 0.02);
  }
  for (let s = begin + 4 + random() * 14; s < end - 2; s += COVER.every * (0.6 + random() * 0.8)) {
    const lane = lanes > 1 ? (Math.floor(random() * lanes) - (lanes - 1) / 2) * leg.laneWidth : 0,
      offset = lane + (random() - 0.5) * 0.8;
    if (Math.abs(offset) < half - parking - 0.5) paint(s, s + COVER.half * 2, offset + COVER.half, offset - COVER.half);
  }
}
