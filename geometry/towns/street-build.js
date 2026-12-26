/**
 * Lays the streets of a plan (`street-plan.js`): the carriageway with its fall to the gutters, strips for standing cars, kerbs that
 * drop where people cross, pavements, and the junctions with their rounded corners, all joined edge to edge. Worker-safe.
 *
 * @level place
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';
import { SURFACE } from '../builder/city-surface.js';
import { CROSSING, beside } from './street-plan.js';
import { KERB_WIDTH, STREET_LEVELS } from './street-kinds.js';

/** The colours streets are laid in, linear: `[red, green, blue]`. */
export const STREET_COLOURS = Object.freeze({
  asphalt: C(0x716e6a),
  setts: C(0x7d7871),
  granite: C(0x9b9891),
  flags: C(0xa39e94),
  parking: C(0x797570),
});

/**
 * How high the kerb of a street stands at a place along it: its full height, or nearly level with the gutter at a crossing.
 *
 * @param {{ crossings: Array<number[] | null> }} leg A street of the plan.
 * @param {number} s Metres along it.
 * @returns {number} Metres over the middle of the street.
 */
function kerbHeight({ crossings }, s) {
  let up = 1;
  for (const span of crossings) {
    if (!span) continue;
    const away = Math.max(span[0] - s, s - span[1], 0);
    up = Math.min(up, away / CROSSING.slope);
  }
  return lerp(STREET_LEVELS.dropped, STREET_LEVELS.kerb, up);
}

// One strip between two offsets along all of a leg's cross-sections; heights are asked for at both edges.
function layStrip(faces, leg, bases, { from, to, heightFrom, heightTo, sky }) {
  const { sections } = leg;
  for (let i = 0; i + 1 < sections.length; i++) {
    const near = sections[i],
      far = sections[i + 1],
      corner = (section, base, offset, height) => {
        const [x, z] = beside(section, offset);
        return [x, base + height(section.s), z];
      };
    faces.ground(
      [
        corner(near, bases[i], to, heightTo),
        corner(near, bases[i], from, heightFrom),
        corner(far, bases[i + 1], to, heightTo),
        corner(far, bases[i + 1], from, heightFrom),
      ],
      [
        [to, near.s],
        [from, near.s],
        [to, far.s],
        [from, far.s],
      ],
      sky,
    );
  }
}

// The upright face of a kerb along points `[x, z]`, seen from the road, from its left to its right.
function layKerbFace(faces, points, heights, sky) {
  let run = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, az] = points[i],
      [bx, bz] = points[i + 1],
      long = Math.hypot(bx - ax, bz - az);
    if (long < 1e-4) continue;
    const normal = [-(bz - az) / long, 0, (bx - ax) / long],
      start = faces.claim(),
      write = (corner, x, z, y, along) => faces.corner(start + corner, [x, y, z], normal, along, [0.5, sky * 0.8]);
    write(0, ax, az, heights[i][0], [run, 0]);
    write(1, bx, bz, heights[i + 1][0], [run + long, 0]);
    write(2, ax, az, heights[i][1], [run, 0.13]);
    write(3, bx, bz, heights[i + 1][1], [run + long, 0.13]);
    run += long;
  }
}

function layLeg(faces, leg, bases, sky) {
  const { half, lanes, laneWidth, parking, walks, sections, surface } = leg,
    road = half - parking,
    fall = offset => () => (STREET_LEVELS.gutter * Math.abs(offset)) / half,
    kerb = s => kerbHeight(leg, s),
    houses = () => STREET_LEVELS.houses;
  faces.use(SURFACE[surface], STREET_COLOURS[surface], leg.wear, lanes);
  for (const side of [1, -1]) {
    const across = (from, to, heightFrom, heightTo) =>
      side > 0
        ? layStrip(faces, leg, bases, { from, to, heightFrom, heightTo, sky })
        : layStrip(faces, leg, bases, { from: -to, to: -from, heightFrom: heightTo, heightTo: heightFrom, sky });
    faces.use(SURFACE[surface], STREET_COLOURS[surface], leg.wear, Math.round(road / laneWidth) === 0 ? 1 : lanes);
    across(0, road, fall(0), fall(road));
    if (parking) {
      faces.use(SURFACE[surface], STREET_COLOURS.parking, Math.min(1, leg.wear + 0.2), 0);
      across(road, half, fall(road), fall(half));
    }
    faces.use(SURFACE.granite, STREET_COLOURS.granite, leg.wear, 0);
    across(half, half + KERB_WIDTH, kerb, kerb);
    const points = sections.map(section => beside(section, half * side)),
      heights = sections.map((section, i) => [bases[i] + STREET_LEVELS.gutter, bases[i] + kerb(section.s)]);
    if (side > 0) layKerbFace(faces, points, heights, sky);
    else layKerbFace(faces, points.reverse(), heights.reverse(), sky);
    const walk = walks[side > 0 ? 0 : 1];
    faces.use(SURFACE.flags, STREET_COLOURS.flags, leg.wear, side > 0 ? 1 : 2);
    across(half + KERB_WIDTH, half + walk, kerb, houses);
  }
}

// The points along the house fronts of a corner that lie behind its kerb's, one to each.
function behind(front, count) {
  return Array.from({ length: count }, (_, i) => {
    const along = (i / (count - 1)) * (front.length - 1),
      k = Math.min(front.length - 2, Math.floor(along)),
      t = along - k;
    return [lerp(front[k][0], front[k + 1][0], t), lerp(front[k][1], front[k + 1][1], t)];
  });
}

function layCorner(faces, corner, base, sky) {
  const { kerb, front, land } = corner,
    outer = behind(front, kerb.length),
    baseAt = i => lerp(base[0], base[1], i / (kerb.length - 1)),
    inner = kerb.map((point, i) => {
      const before = kerb[Math.max(0, i - 1)],
        after = kerb[Math.min(kerb.length - 1, i + 1)],
        long = Math.hypot(after[0] - before[0], after[1] - before[1]) || 1,
        out = i === 0 ? land[0] : i === kerb.length - 1 ? land[1] : [-(after[1] - before[1]) / long, (after[0] - before[0]) / long];
      return [point[0] + out[0] * KERB_WIDTH, point[1] + out[1] * KERB_WIDTH];
    });
  const heights = kerb.map((_, i) => [baseAt(i) + STREET_LEVELS.gutter, baseAt(i) + STREET_LEVELS.kerb]);
  let run = 0;
  for (let i = 0; i + 1 < kerb.length; i++) {
    const long = Math.hypot(kerb[i + 1][0] - kerb[i][0], kerb[i + 1][1] - kerb[i][1]),
      at = ([x, z], k, height) => [x, baseAt(k) + height, z],
      { kerb: top, houses } = STREET_LEVELS;
    faces.use(SURFACE.granite, STREET_COLOURS.granite, 0.4, 0);
    faces.ground(
      [at(kerb[i + 1], i + 1, top), at(kerb[i], i, top), at(inner[i + 1], i + 1, top), at(inner[i], i, top)],
      [
        [0, run + long],
        [0, run],
        [KERB_WIDTH, run + long],
        [KERB_WIDTH, run],
      ],
      sky,
    );
    faces.use(SURFACE.flags, STREET_COLOURS.flags, 0.45, 3);
    faces.ground(
      [at(inner[i + 1], i + 1, top), at(inner[i], i, top), at(outer[i + 1], i + 1, houses), at(outer[i], i, houses)],
      [inner[i + 1], inner[i], outer[i + 1], outer[i]],
      sky,
    );
    run += long;
  }
  faces.use(SURFACE.granite, STREET_COLOURS.granite, 0.4, 0);
  layKerbFace(faces, [...kerb].reverse(), heights.reverse(), sky);
}

function layJunction(faces, plan, node, basesOf, sky) {
  if (node.legs.length < 2) return;
  const ring = [],
    ends = node.legs.map(({ leg, reversed }) => {
      const { sections } = plan.legs[leg],
        bases = basesOf[leg];
      return { leg: plan.legs[leg], section: reversed ? sections.at(-1) : sections[0], base: reversed ? bases.at(-1) : bases[0], reversed };
    }),
    height = node.y;
  ends.forEach(({ leg, section, base, reversed }, i) => {
    const { half } = leg,
      offsets = [-half, -(half - leg.parking), 0, half - leg.parking, half];
    for (const offset of offsets) {
      const [x, z] = beside(section, reversed ? -offset : offset);
      ring.push([x, base + (STREET_LEVELS.gutter * Math.abs(offset)) / half, z]);
    }
    const { kerb } = node.corners[i],
      nextBase = ends[(i + 1) % ends.length].base;
    kerb.slice(1, -1).forEach(([x, z], k, { length }) => {
      ring.push([x, lerp(base, nextBase, (k + 1) / (length + 1)) + STREET_LEVELS.gutter, z]);
    });
  });
  const surface = ends.some(({ leg }) => leg.surface === 'asphalt') ? 'asphalt' : ends[0].leg.surface,
    middle = [node.x, height, node.z];
  faces.use(SURFACE[surface], STREET_COLOURS[surface], 0.6, 0);
  ring.forEach((point, i) => {
    const next = ring[(i + 1) % ring.length],
      twice = (point[0] - middle[0]) * (next[2] - middle[2]) - (point[2] - middle[2]) * (next[0] - middle[0]);
    if (Math.abs(twice) < 1e-3) return;
    faces.ground(
      [middle, point, next, next],
      [middle, point, next, next].map(([x, , z]) => [x, z]),
      sky,
    );
  });
}

/**
 * The height of the ground under each cross-section of each street and at each junction, asked once so that all that is laid there
 * agrees.
 *
 * @param {ReturnType<typeof import('./street-plan.js').planStreets>} plan The plan; its nodes are given their height `y`.
 * @param {(x: number, z: number) => number} heightAt The ground's height, metres.
 * @returns {number[][]} For each leg of the plan the height at each of its sections.
 */
export function streetHeights(plan, heightAt) {
  for (const node of plan.nodes) node.y = heightAt(node.x, node.z);
  return plan.legs.map(leg => leg.sections.map(({ x, z }) => heightAt(x, z)));
}

/**
 * Lays one street of a plan between its two junctions.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What the faces are added to.
 * @param {object} leg The street, one of the plan's `legs`; `wear` on it, 0 to 1, says how old its surface is.
 * @param {number[]} bases The ground's height at each of its sections ({@link streetHeights}).
 * @param {number} [sky=0.7] The share of the sky its ground sees between the houses, 0 to 1.
 */
export function layStreet(faces, leg, bases, sky = 0.7) {
  layLeg(faces, { ...leg, wear: leg.wear ?? 0.5 }, bases, sky);
}

/**
 * Lays one junction of a plan with the pavements round its corners.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What the faces are added to.
 * @param {ReturnType<typeof import('./street-plan.js').planStreets>} plan The plan.
 * @param {number} index The number of its node.
 * @param {number[][]} basesOf The ground's heights under every street ({@link streetHeights}).
 * @param {number} [sky=0.75] The share of the sky its ground sees, 0 to 1.
 */
export function layCrossroads(faces, plan, index, basesOf, sky = 0.75) {
  const node = plan.nodes[index],
    baseOf = ({ leg, reversed }) => (reversed ? basesOf[leg].at(-1) : basesOf[leg][0]);
  layJunction(faces, plan, node, basesOf, sky);
  if (node.legs.length < 2) return;
  node.corners.forEach((corner, i) => layCorner(faces, corner, [baseOf(node.legs[i]), baseOf(node.legs[(i + 1) % node.legs.length])], sky));
}
