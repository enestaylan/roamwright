/**
 * What lies in the ground of a town of today and on it: iron lids over what runs below, gratings where the rain goes, and what people and trees let fall. Kinds of `buildFitting`; on a
 * slope each lies along it (`falls`). {@link strewUnderfoot} spreads them over streets and squares.
 *
 * ```js
 * buildFitting(faces, { kind: 'lid', x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.2 }); // round, of iron
 * buildFitting(faces, { kind: 'lid', x: 2, y: 0, z: 0, ax: 1, az: 0, pick: 0.6, size: [0.5, 0.4], isRound: false, falls: [0.08, 0] });
 * buildFitting(faces, { kind: 'litter', x: 4, y: 0, z: 0, ax: 1, az: 0, pick: 0.9, reach: 0.8, leaves: 9, ends: 0, scraps: 0 }); // under a tree
 * ```
 *
 * @level part
 * @module
 */
import { createHash, mulberry32 } from '../../math/numbers/random.js';
import { SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const IRON = C(0x3a3733),
  WORN = C(0x5d5a55), // iron that feet have rubbed bright
  DARK = [0.012, 0.012, 0.013],
  STONE = C(0x77746c),
  LEAF = [0x7a5a2c, 0x8a7a3a, 0x5c4326, 0x9a6a2e].map(colour => C(colour)),
  SCRAP = [0xc9c4b6, 0xbcae8c, 0x9a4a40, 0xb4bcc0, 0x5d6b7e, 0xd2cdc0].map(colour => C(colour)),
  END = C(0xcfa468),
  ASH = C(0xd9d6cf);

const chanceOf = pick => {
  const hash = createHash(Math.floor(pick * 9973));
  return (a, b = 0) => hash(a, b, 0);
};
// Lays flat faces on ground that falls `[along u, along out]`, metres in a metre.
const layerOn =
  (faces, [du, dout]) =>
  corners =>
    faces.face(corners.map(([u, up, out]) => [u, up + u * du + out * dout, out]));

/**
 * An iron lid in a ring of stone: round or square, its face cast in a pattern.
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {{ pick: number, size?: number[], isRound?: boolean, falls?: number[] }} item `size`: its breadth and depth, metres. `falls`: how the ground rises along it and out from it, metres in a metre.
 */
export function lid(faces, { pick, isRound = pick < 0.55, size = isRound ? [0.62, 0.62] : [0.56, 0.44], falls = [0, 0] }) {
  const lay = layerOn(faces, falls),
    [wide, deep] = [size[0] / 2, size[1] / 2],
    square = (u, out, a, b, up) => lay([[u - a, up, out + b], [u + a, up, out + b], [u - a, up, out - b], [u + a, up, out - b]]), // prettier-ignore
    disc = (share, up) => {
      const at = i => [Math.sin((i / 16) * Math.PI * 2) * wide * share, up, Math.cos((i / 16) * Math.PI * 2) * deep * share];
      for (let i = 0; i < 16; i++) lay([at(i), at(i + 1), [0, up, 0], [0, up, 0]]);
    },
    plate = (share, up) => (isRound ? disc(share, up) : square(0, 0, wide * share, deep * share, up));
  faces.use(SURFACE.concrete, STONE, 0.8);
  plate(1.24, 0.005);
  faces.use(SURFACE.paint, DARK, 0);
  plate(1.03, 0.007);
  faces.use(SURFACE.metal, IRON, 0.9);
  plate(0.98, 0.009);
  // the pattern cast on it, worn bright on top
  faces.use(SURFACE.metal, WORN, 0.35);
  for (let i = -3; i <= 3; i++)
    for (let j = -3; j <= 3; j++) {
      const [u, out] = [(i * wide) / 3.9, (j * deep) / 3.9];
      if ((i + j) % 2 || (isRound && Math.hypot(u / wide, out / deep) > 0.84)) continue;
      square(u, out, wide * 0.085, deep * 0.085, 0.012);
    }
}

/**
 * A grating over a drain.
 * @param {import('../builder/city-surface.js').CityFaces} faces @param {{ size?: number[], falls?: number[] }} item `size`: its length and depth, metres.
 */
export function gully(faces, { size: [long, deep] = [0.5, 0.32], falls = [0, 0] }) {
  const lay = layerOn(faces, falls),
    strip = (u0, u1, o0, o1, up) => lay([[u0, up, o1], [u1, up, o1], [u0, up, o0], [u1, up, o0]]), // prettier-ignore
    half = long / 2,
    count = Math.max(4, Math.round(long / 0.055));
  faces.use(SURFACE.paint, DARK, 0);
  strip(-half, half, -deep / 2, deep / 2, 0.006);
  faces.use(SURFACE.metal, IRON, 0.8);
  for (const side of [-1, 1]) {
    strip(-half - 0.03, half + 0.03, side * (deep / 2) - 0.03, side * (deep / 2) + 0.03, 0.011);
    strip(side * half - 0.03, side * half + 0.03, -deep / 2, deep / 2, 0.011);
  }
  for (let i = 1; i < count; i++) {
    const u = -half + (long * i) / count;
    strip(u - 0.011, u + 0.011, -deep / 2, deep / 2, 0.012);
  }
}

/**
 * What was let fall and not yet swept up: leaves, ends of cigarettes, scraps of paper, now and then a cup.
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {{ pick: number, reach?: number, leaves?: number, ends?: number, scraps?: number, cups?: number, falls?: number[] }} item `reach`: how far it is strewn, metres; the others how many of each.
 */
export function litter(
  faces,
  {
    pick,
    reach = 0.7,
    leaves = Math.floor(pick * 5),
    ends = Math.floor(((pick * 7) % 1) * 5),
    scraps = Math.floor(((pick * 13) % 1) * 2.4),
    cups = (pick * 29) % 1 < 0.16 ? 1 : 0,
    falls = [0, 0],
  },
) {
  const chance = chanceOf(pick),
    lay = layerOn(faces, falls);
  let n = 0;
  const place = () => {
      n++;
      const [angle, off] = [chance(n, 1) * Math.PI * 2, reach * Math.sqrt(chance(n, 2))];
      return { u: Math.cos(angle) * off, out: Math.sin(angle) * off, turn: chance(n, 3) * Math.PI * 2 };
    },
    // a flat thing turned as it fell, its corners lifted a little
    flat = ({ u, out, turn }, a, b, lift) => {
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)],
        at = (x, y, k) => [u + cos * x + sin * y, 0.005 + lift * chance(n, 5 + k), out - sin * x + cos * y];
      lay([at(-a, b, 0), at(a, b, 1), at(-a, -b, 2), at(a, -b, 3)]);
    };
  for (let i = 0; i < leaves; i++) {
    const at = place();
    faces.use(SURFACE.cloth, LEAF[Math.floor(chance(n, 4) * LEAF.length)], 0.3);
    flat(at, 0.028 + 0.03 * chance(n, 9), 0.02 + 0.022 * chance(n, 10), 0.016);
  }
  for (let i = 0; i < ends; i++) {
    const at = place();
    faces.use(SURFACE.paint, i % 3 ? ASH : END, 0.4);
    flat(at, 0.013, 0.004, 0.001);
  }
  for (let i = 0; i < scraps; i++) {
    const at = place();
    faces.use(SURFACE.paint, SCRAP[Math.floor(chance(n, 4) * SCRAP.length)], 0.6);
    flat(at, 0.02 + 0.04 * chance(n, 9), 0.014 + 0.026 * chance(n, 10), 0.014);
  }
  for (let i = 0; i < cups; i++) {
    const { u, out, turn } = place(),
      up = 0.036 + u * falls[0] + out * falls[1],
      [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    faces.use(SURFACE.paint, SCRAP[i % 2 ? 2 : 5], 0.4);
    faces.bar([u, up, out], [u + cos * 0.09, up, out + sin * 0.09], 0.034);
  }
}

/**
 * Strews them over the streets and squares: lids along the middle of a way, gratings at its edges, litter more by the walls than where all walk.
 * @param {object} o
 * @param {{ line: number[][], width: number }[]} o.ways The ways, metres. @param {number[][][]} [o.squares=[]] Outlines of open places.
 * @param {(x: number, z: number) => number} o.heightAt The ground's height. @param {(x: number, z: number) => boolean} [o.isFree] Whether a place may be strewn.
 * @param {number} [o.lids=23] Metres of a way from one to the next; `gullies` and `litter` the same. On a square one of each stands for as many metres of its breadth and length.
 * @param {number} [o.gullies=17] @param {number} [o.litter=3.2]
 * @param {number} o.seed @returns {object[]} Rows for `placeThings`.
 */
export function strewUnderfoot({ ways, squares = [], heightAt, isFree = () => true, lids = 23, gullies = 17, litter: fallen = 3.2, seed }) {
  const random = mulberry32(seed),
    rows = [],
    add = (kind, x, z, yaw, more) => {
      if (!isFree(x, z)) return;
      const [ax, az, step] = [Math.cos(yaw), -Math.sin(yaw), 0.3],
        rise = (dx, dz) => (heightAt(x + dx * step, z + dz * step) - heightAt(x - dx * step, z - dz * step)) / (2 * step),
        falls = [rise(ax, az), rise(-az, ax)];
      // (none across a step or a kerb)
      if (Math.abs(falls[0]) > 0.35 || Math.abs(falls[1]) > 0.35) return;
      rows.push({ kind, x, z, yaw, falls, ...more });
    };
  const along = (line, every, place) => {
    let left = every * random();
    for (let i = 0; i + 1 < line.length; i++) {
      const [[x0, z0], [x1, z1]] = [line[i], line[i + 1]],
        long = Math.hypot(x1 - x0, z1 - z0) || 1,
        [ux, uz] = [(x1 - x0) / long, (z1 - z0) / long];
      let at = left;
      for (; at < long; at += every * (0.6 + 0.8 * random())) place(x0 + ux * at, z0 + uz * at, ux, uz);
      left = at - long;
    }
  };
  for (const { line, width } of ways) {
    const beside = (x, z, ux, uz, out) => [x - uz * out, z + ux * out, Math.atan2(-uz, ux)];
    if (lids) along(line, lids, (x, z, ux, uz) => add('lid', ...beside(x, z, ux, uz, (random() - 0.5) * width * 0.4)));
    if (gullies) along(line, gullies, (x, z, ux, uz) => add('gully', ...beside(x, z, ux, uz, (random() < 0.5 ? -1 : 1) * width * 0.3)));
    if (fallen) along(line, fallen, (x, z, ux, uz) => add('litter', ...beside(x, z, ux, uz, (random() < 0.5 ? -1 : 1) * width * 0.5 * (1 - 0.7 * random() ** 2)))); // prettier-ignore
  }
  for (const square of squares) {
    const [xs, zs] = [square.map(([x]) => x), square.map(([, z]) => z)],
      [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)],
      inside = (x, z) => square.reduce((is, [ax, az], i) => {
        const [bx, bz] = square[(i + 1) % square.length];
        return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !is : is;
      }, false); // prettier-ignore
    for (const [kind, every] of [
      ['lid', lids],
      ['gully', gullies],
      ['litter', fallen],
    ])
      // prettier-ignore
      if (every)
        for (let x = x0 + every / 2; x < x1; x += every)
          for (let z = z0 + every / 2; z < z1; z += every) {
            const [px, pz] = [x + (random() - 0.5) * every * 0.9, z + (random() - 0.5) * every * 0.9];
            if (inside(px, pz)) add(kind, px, pz, kind === 'litter' ? random() * 6.28 : 0);
          }
  }
  return rows;
}
