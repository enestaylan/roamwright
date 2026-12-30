/**
 * What hangs on lines over and along a street of any time: strings of bulbs, paper lanterns, pennants and bare wires from wall to wall, and ropes
 * between posts. {@link spansAcross} finds the walls on both sides of a street to hang them from, {@link buildGarland} makes one, and
 * {@link garlandGlows} is the light it throws on the ground by night. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces();
 * const span = { from: [0, 5, 0], to: [9, 5.4, 2] };
 * buildGarland(faces, span); // a string of warm bulbs
 * buildGarland(faces, { ...span, hangs: 'lanterns', every: 1.5, sag: 0.9, colours: [0xc23a2c, 0xe0a030] }); // paper lanterns for a feast
 * buildGarland(faces, { ...span, hangs: 'pennants', every: 0.3, colours: [0xb8322c, 0xe8e2d2, 0x2f5d8a] }); // for a fair
 * buildGarland(faces, { ...span, hangs: 'none', sag: 0.15, thick: 0.012 }); // a wire between two houses
 * buildGarland(faces, { from: [0, 0.95, 4], to: [2, 0.95, 4], hangs: 'none', sag: 0.22, thick: 0.022, line: 0x7a1f28, posts: 0.95 }); // a rope for a queue
 * ```
 *
 * @level part
 * @need strings of lights, lanterns, pennants or wires across a street, from house to house
 * @need rope barriers on posts for a queue
 * @module
 */

import { createHash } from '../../math/numbers/random.js';
import { SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const BLACK = 0x1b1c1d,
  WARM = 0xffb35c,
  BRASS = C(0x9a7a3c),
  OPEN = { gap: 16, rise: 12 };

/**
 * One line and what hangs on it.
 * @typedef {object} Garland
 * @property {number[]} from One end, `[x, y, z]`, metres. @property {number[]} to The other.
 * @property {number} [sag=0.6] How far its middle hangs under the straight way, metres.
 * @property {'bulbs' | 'lanterns' | 'pennants' | 'none'} [hangs='bulbs'] What hangs on it. @property {number} [every=0.6] One so many metres.
 * @property {number[]} [colours] Its things', sRGB, one after the other; bulbs' and lanterns' light by night.
 * @property {number} [line=0x1b1c1d] The line's own colour, sRGB. @property {number} [thick=0.008] Half its thickness, metres.
 * @property {number} [posts=0] The height of the posts its ends stand on, metres; 0 where it hangs from walls.
 * @property {number} [seed=0] Which way its pennants blow.
 */

// The point of a line at a share of its way, hung as a chain is, near enough.
const along = ({ from, to, sag = 0.6 }, s) => {
  const [x, y, z] = from.map((n, i) => n + (to[i] - n) * s);
  return [x, y - 4 * sag * s * (1 - s), z];
};

/** A string's own frame: `u` along it, `out` to its side, level. */
function layFrame(faces, { from, to }) {
  const [dx, dz] = [to[0] - from[0], to[2] - from[2]],
    long = Math.hypot(dx, dz) || 1,
    [ax, az] = [dx / long, dz / long];
  faces.place({ x: from[0], y: 0, z: from[2], ax, az, nx: -az, nz: ax }, OPEN);
  return long;
}

const HUNG = {
  bulbs(faces, [u, v], colour) {
    faces.use(SURFACE.paint, C(BLACK), 0.2);
    faces.drum([u, v - 0.06, 0], 0.06, [0.018, 0.014], { sides: 6, capped: false });
    faces.use(SURFACE.lamp, C(colour), 0);
    faces.turned([u, v - 0.14, 0], [[0.004, 0], [0.034, 0.026], [0.038, 0.05], [0.018, 0.082]], { sides: 10 }); // prettier-ignore
  },
  lanterns(faces, [u, v], colour) {
    faces.use(SURFACE.lamp, C(colour), 0.45);
    faces.turned([u, v - 0.42, 0], [[0.05, 0], [0.13, 0.05], [0.165, 0.15], [0.13, 0.25], [0.05, 0.3]]); // prettier-ignore
    faces.use(SURFACE.paint, C(BLACK), 0.2);
    faces.drum([u, v - 0.13, 0], 0.13, [0.052, 0.006], { capped: false });
    faces.drum([u, v - 0.44, 0], 0.025, [0.052, 0.052]);
  },
  pennants(faces, [u, v], colour, luck) {
    faces.use(SURFACE.cloth, C(colour), 0.1);
    const [half, high, blown] = [0.1, 0.26, (luck - 0.5) * 0.2];
    const tip = [u, v - high, blown];
    // seen from both sides
    for (const way of [1, -1]) {
      const [left, right] = [[u - half * way, v, 0], [u + half * way, v, 0]]; // prettier-ignore
      faces.face([tip, right, left, left]);
    }
  },
  none() {},
};

/**
 * Builds one.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What its faces are added to; its frame is changed.
 * @param {Garland} garland What and where.
 */
export function buildGarland(faces, garland) {
  const { hangs = 'bulbs', every = 0.6, colours = [WARM], line = BLACK, thick = 0.008, posts = 0, seed = 0 } = garland,
    hang = HUNG[hangs];
  if (!hang) throw new RangeError(`Unknown thing on a line "${hangs}". Expected one of: ${Object.keys(HUNG).join(', ')}`);
  const long = layFrame(faces, garland),
    hash = createHash(seed),
    at = s => [long * s, along(garland, s)[1]],
    pieces = Math.max(4, Math.min(16, Math.round(long / 0.8)));
  faces.seed = seed & 255;
  faces.use(SURFACE.cloth, C(line), 0.2);
  for (let i = 0; i < pieces; i++) faces.bar([...at(i / pieces), 0], [...at((i + 1) / pieces), 0], thick);
  if (hangs !== 'none') {
    const count = Math.max(1, Math.floor(long / every));
    for (let i = 0; i < count; i++) hang(faces, at((i + 0.5) / count), colours[i % colours.length], hash(i, 3));
  }
  if (!posts) return;
  for (const s of [0, 1]) {
    const [u, v] = at(s),
      foot = v - posts;
    faces.use(SURFACE.steel, BRASS, 0.2);
    faces.drum([u, foot, 0], 0.03, [0.17, 0.15]);
    faces.drum([u, foot + 0.03, 0], posts - 0.03, [0.024, 0.024], { capped: false });
    faces.turned([u, v - 0.01, 0], [[0.024, 0], [0.045, 0.02], [0.045, 0.05], [0, 0.08]]); // prettier-ignore
  }
}

/**
 * The light of a string of bulbs or lanterns on the ground, for `lightStreets`' `more`.
 *
 * @param {Garland} garland As it is built.
 * @param {(x: number, z: number) => number} heightAt The ground's height, metres.
 * @returns {import('../../math/light/lamp-texels.js').Glow[]} One for every few metres; none of what gives no light.
 */
export function garlandGlows(garland, heightAt) {
  const { from, to, hangs = 'bulbs' } = garland;
  if (hangs !== 'bulbs' && hangs !== 'lanterns') return [];
  const count = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[2] - from[2]) / 4));
  return Array.from({ length: count }, (_, i) => {
    const [x, y, z] = along(garland, (i + 0.5) / count);
    return { x, z, height: Math.max(2, y - heightAt(x, z)), reach: 9, strength: 0.6 };
  });
}

/**
 * The spans from wall to wall over a street, zigzag or straight across, wherever houses stand on both sides.
 *
 * @param {object} o
 * @param {number[][]} o.line The street's middle line, `[x, z]`, metres.
 * @param {(x: number, z: number) => boolean} o.isHouse Whether a house stands at a place.
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @param {number} [o.every=8] One so many metres along the street. @param {number} [o.up=5] How high they hang over it.
 * @param {number} [o.from=0] Where along the street the first hangs, metres. @param {number} [o.to=Infinity] And where they end.
 * @param {number} [o.most=9] How far off a wall may stand from the street's middle.
 * @param {number} [o.skew=0] How much farther along the street its other end hangs, metres: with a skew they run zigzag.
 * @returns {{ from: number[], to: number[] }[]} For {@link buildGarland}.
 */
export function spansAcross({ line, isHouse, heightAt, every = 8, up = 5, from = 0, to = Infinity, most = 9, skew = 0 }) {
  const lengths = line.slice(1).map(([x, z], i) => Math.hypot(x - line[i][0], z - line[i][1])),
    whole = lengths.reduce((sum, length) => sum + length, 0),
    // the wall on one side of the street, straight out from a place along it
    wallAt = (s, side) => {
      let i = 0,
        left = Math.max(0, Math.min(whole - 1e-6, s));
      while (left > lengths[i]) left -= lengths[i++];
      const [[x0, z0], [x1, z1]] = [line[i], line[i + 1]],
        [ux, uz] = [(x1 - x0) / lengths[i], (z1 - z0) / lengths[i]],
        [x, z] = [x0 + ux * left, z0 + uz * left];
      for (let away = 0.5; away <= most; away += 0.1) {
        const [wx, wz] = [x - uz * away * side, z + ux * away * side];
        if (isHouse(wx, wz)) return [wx, heightAt(x, z) + up, wz];
      }
      return null;
    },
    spans = [];
  for (let s = from, n = 0; s <= Math.min(whole, to); s += every, n++) {
    const side = skew && n % 2 ? -1 : 1,
      ends = [wallAt(s, side), wallAt(s + skew, -side)];
    if (ends[0] && ends[1]) spans.push({ from: ends[0], to: ends[1] });
  }
  return spans;
}

/**
 * Lines in a zigzag over an open place, from post to post along both its sides: over a market, a tea garden, a fair.
 *
 * @param {object} o
 * @param {number[][]} o.line The middle of the place from end to end, two `[x, z]`, metres.
 * @param {number} o.wide How far its two rows of posts stand from each other. @param {number} o.y The height of its ground.
 * @param {number} [o.every=5] How far along it each line goes, about. @param {number} [o.up=3.5] The posts' height.
 * @param {Partial<Garland>} [o.more] What hangs there and how, for every line.
 * @returns {Garland[]} One row to each line, for {@link buildGarland} and {@link garlandGlows}.
 */
export function zigzagOver({ line: [[ax, az], [bx, bz]], wide, y, every = 5, up = 3.5, more = {} }) {
  const long = Math.hypot(bx - ax, bz - az),
    [dx, dz] = [(bx - ax) / long, (bz - az) / long],
    count = Math.max(1, Math.round(long / every)),
    post = i => {
      const [along, out] = [(i * long) / count, i % 2 ? wide / 2 : -wide / 2];
      return [ax + dx * along - dz * out, y + up, az + dz * along + dx * out];
    };
  return Array.from({ length: count }, (_, i) => ({ sag: 0.5, ...more, from: post(i), to: post(i + 1), posts: up }));
}
