/**
 * The stairs up behind the Odeon's rows (22): from the landing at the head of each narrow stair four flights climb between the rows' last wall and the wall that holds the bank, to a door in
 * the gallery at the top. Where they begin and end no photograph shows: that they come up to the gallery is a guess.
 * @module
 */
import { roundFlights } from 'roamwright/geometry/premises/round-flights.js';
import { AT, BEHIND, HEAP, LEVELS, TRODDEN, rows } from './figures.js';
import { turned } from './mason.js';

const BASE = LEVELS.under,
  HAND = 0.9,
  OFF = 0.075, // metres of a rail from the wall that bears it
  STEP = { stuff: TRODDEN.steps, worn: 0.015 },
  // how high the slope lies along the outer wall, by the angle from the axis, metres in the Odeon's frame: read off the campus's ground
  SLOPE = { 1: [[0.8, 7], [1, 7.9], [1.2, 5.6], [1.4, 3.4], [1.6, 1]], '-1': [[0.8, 7.6], [1, 5.8], [1.2, 3.8], [1.4, 1.7], [1.6, -1]] }, // prettier-ignore
  HEAPED = 3.3, // metres over that slope at the most
  PIECE = 0.055; // radians of one piece of it

const placeAt = (angle, radius) => [-Math.cos(angle) * radius, Math.sin(angle) * radius];

/**
 * @param {number} mirror 1 for the south, -1 for the north.
 * @returns {ReturnType<typeof roundFlights> & { door: { from: number, to: number, y: number }, start: number }} The stair, and the gallery's door it comes up to.
 */
export function behindRows(mirror) {
  if (!planned.has(mirror)) planned.set(mirror, planBehind(mirror));
  return planned.get(mirror);
}
const planned = new Map(); // (the rows are laid out for it, and it is asked for by the stair, by the bank and by its test)
function planBehind(mirror) {
  const door = rows().entries.find(({ from }) => from * mirror > 0),
    told = { ...BEHIND, way: -mirror, to: door.y, under: BASE, tread: 0.29 },
    middle = BEHIND.radius + BEHIND.wide / 2,
    head = (door.from + door.to) / 2 - (mirror * BEHIND.last) / 2 / middle,
    start = head - roundFlights({ ...told, start: 0 }).ends.at(-1).angle;
  return { ...roundFlights({ ...told, start }), door, start };
}

// how high the wall of the bank stands over the steps, by the share of the way: well over one's head, and down to a parapet where the stair leaves the slope behind
const high = share => BEHIND.over + (BEHIND.parapet - BEHIND.over) * Math.min(1, Math.max(0, (share - 0.45) / 0.4));

/**
 * The top of that wall over the stair, where the ivy of the bank has come over it (22).
 *
 * @param {number} mirror 1 for the south, -1 for the north.
 * @returns {number[][]} Points `[x, y, z]` of the campus, metres, the stair to the right of whoever goes along them.
 */
export function overhang(mirror) {
  const line = behindRows(mirror).line(BEHIND.wide / 2),
    angles = line.map(([x, , z]) => Math.atan2(z, -x)),
    edge = line
      .map(([x, y, z], i) => [x + AT.x, y + high((angles[i] - angles[0]) / (angles.at(-1) - angles[0])) + AT.y, z + AT.z])
      .slice(0, Math.ceil(line.length * 0.6));
  return mirror > 0 ? edge : edge.reverse();
}

/** Where the bushes stand that lean over that wall: along it from behind, on the earth. @param {number} mirror @returns {number[][]} Points of the campus, as `overhang`'s. */
export function brink(mirror) {
  const [{ heightAt }] = heaps(mirror),
    out = BEHIND.wall + 0.45;
  return overhang(mirror).map(([x, , z]) => {
    const [px, pz] = [x - AT.x, z - AT.z],
      far = 1 + out / Math.hypot(px, pz);
    return [px * far + AT.x, heightAt(px * far, pz * far) + AT.y, pz * far + AT.z];
  });
}

/**
 * @param {ReturnType<import('./mason.js').createMason>} mason What it is built into.
 * @param {number} mirror
 * @param {{ x: number, z: number }} head The far corner of the landing it begins at, for the south.
 */
export function buildBehind({ block, rail }, mirror, { x, z }) {
  const { radius, wide, wall, over, parapet } = BEHIND,
    stair = behindRows(mirror),
    { start, ends } = stair,
    outer = radius + wide,
    corner = (angle, r) => placeAt(angle, r);
  // the landing: on from the narrow stair's head, out past the rows' last wall
  const [ix, iz] = corner(start, radius),
    [ox, oz] = corner(start, outer);
  block([[x, z * mirror], [ix, z * mirror], [ix, iz], [ox, oz], [x, oz]], [BASE, LEVELS.loggia], { stuff: TRODDEN.deck }); // prettier-ignore
  for (const { points, up } of stair.steps) block(points, up, STEP);
  for (const { points, up } of stair.landings) block(points, up, { stuff: TRODDEN.deck });
  for (const { points, up, cuts } of stair.wall({ high, thick: wall })) block(points, up, { cuts, worn: 0.015 });
  block([[x, oz], [ox, oz], corner(start, outer + wall), [x, oz + wall * mirror]], [BASE, LEVELS.loggia + over]); // prettier-ignore
  const { angle, y } = ends.at(-1),
    thick = (-mirror * wall) / outer;
  block([corner(angle, radius), corner(angle, outer + wall), corner(angle + thick, outer + wall), corner(angle + thick, radius)], [BASE, y + parapet]); // prettier-ignore
  // a rail to each hand
  for (const side of [-1, 1]) {
    const across = side * (wide / 2 - OFF - (side < 0 ? 0.12 : 0)), // (between two landings the round wall stands a hand's breadth in)
      line = stair.line(across).map(([px, py, pz]) => [px, py + HAND, pz]);
    // the inner one ends before the gallery's door
    if (side < 0) line[line.length - 1] = [...corner((mirror > 0 ? stair.door.to : stair.door.from) + mirror * 0.012, radius + wide / 2 + across), y + HAND].map((_, i, [px, pz, py]) => [px, py, pz][i]); // prettier-ignore
    rail({ line, ...(side < 0 ? { high: HAND } : { wall: outwards, off: OFF }) });
  }
}
const outwards = ([x, , z]) => {
  const far = Math.hypot(x, z);
  return [x / far, 0, z / far];
};

// The slope's height by the angle, on a line between the places it was read at.
function slopeAt(mirror, angle) {
  const list = SLOPE[mirror],
    i = Math.max(0, Math.min(list.length - 2, list.findIndex(([at]) => at > angle) - 1)),
    [[a, low], [b, high]] = [list[i], list[i + 1]];
  return low + ((high - low) * (angle - a)) / (b - a);
}

/**
 * The earth heaped against that wall from without, so that what grows there hangs over it into the stair: high by the wall, down to the slope farther out.
 *
 * @param {number} mirror
 * @returns {{ points: number[][], heightAt: (x: number, z: number) => number }[]} In the Odeon's frame.
 */
export function heaps(mirror) {
  const near = BEHIND.radius + BEHIND.wide + 0.1,
    { from, to, out } = HEAP,
    stair = behindRows(mirror),
    top = Math.abs(stair.ends.at(-1).angle),
    foot = Math.abs(stair.start),
    many = Math.ceil((to - from) / PIECE),
    crest = angle => {
      const share = Math.min(1, Math.max(0, (foot - angle) / (foot - top)));
      return Math.min(slopeAt(mirror, angle) + HEAPED, share * stair.door.y + BEHIND.over - 0.2, stair.door.y - 0.6);
    },
    heightAt = (x, z) => {
      const angle = Math.abs(Math.atan2(z, -x)),
        share = Math.min(1, Math.max(0, (Math.hypot(x, z) - near) / (out - near)));
      return crest(angle) * (1 - share) + (slopeAt(mirror, angle) - 0.5) * share;
    };
  return Array.from({ length: many }, (_, i) => {
    const [a, b] = [i, i + 1].map(k => mirror * (from + ((to - from) * k) / many));
    return { points: turned([placeAt(a, near), placeAt(b, near), placeAt(b, out), placeAt(a, out)]), heightAt };
  });
}
