/**
 * An old town wall in a town of today: what was left standing when the town outgrew it. Rough stones on both faces, their holes where beams once stood, a top that has fallen
 * in or still has its battlements, blocks lying at its foot, weeds on its head and ivy up its sides. It follows its line over any ground, and is made of a town's own faces,
 * so that it is wet, dirty and lit as the houses about it are. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces(),
 *   line = [[0, 0], [9, 2], [16, 9]];
 * const { solids } = buildOldWall(faces, { line }); // a remnant with a broken head and ivy
 * buildOldWall(faces, { ...OLD_WALLS.kept, line: [[0, 30], [40, 30]] }); // whole, its battlements mended
 * buildOldWall(faces, { ...OLD_WALLS.garden, line: [[0, 50], [24, 50]], heightAt: x => x * 0.05 }); // a low one of brick round a garden, up a slope
 * ```
 *
 * @level whole
 * @need a piece of an old town wall left standing between houses, broken and grown over, or an old garden's wall
 * @module
 */
import { createNoise } from '../../math/numbers/noise.js';
import { createHash } from '../../math/numbers/random.js';
import { dim } from '../../math/numbers/color.js';
import { lerp } from '../../math/numbers/scalar.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { buildIvy } from './wall-ivy.js';

const STEP = 0.55, // metres along the wall from one upright of its faces to the next
  COURSE = 0.62, // and up it
  ROUGH = 0.045, // metres its face stands in and out
  SUNK = 1.2, // metres it goes on into the ground
  HOLE = { wide: 0.17, deep: 0.3, every: 2.3 }, // metres: where the beams of its builders stood
  DARK = 0x1c1916, // sRGB, within a hole
  WEED = [0x5c6b33, 0x77773c, 0x8a8450]; // sRGB

/**
 * How such a wall is made; metres.
 * @typedef {object} OldWallForm
 * @property {number} [high=4] Over the ground. @property {number} [thick=1.5]
 * @property {[string, number, number]} [stuff] What it is made of: a name of `SURFACE`, its sRGB colour, how worn it is, 0 to 1.
 * @property {number} [broken=0.4] The share of its height that is gone where most of it fell; 0 for a whole one.
 * @property {{ wide: number, gap: number, rise: number } | null} [battlements] Teeth on its outer edge, where its head is whole.
 * @property {number} [coping=0] How far a course of flat stones stands out on its head; 0 for none.
 * @property {boolean} [holes=true] Whether the holes of its scaffolding are left. @property {number} [weeds=0.5] How thickly weeds stand on its head.
 * @property {number} [ivy=0.45] How much of it is grown over on its left, as one goes along the line. @property {number} [ivyRight=0] And on its right.
 * @property {number} [fallen=0.5] How many blocks lie along its foot, to the metre. @property {{ x: number, z: number, radius: number }[]} [clear=[]] Where none lie.
 */

const USUAL = {
  ...{ high: 4, thick: 1.5, stuff: ['rubble', 0x8f857a, 0.7], broken: 0.4, battlements: null, coping: 0 },
  ...{ holes: true, weeds: 0.5, ivy: 0.45, ivyRight: 0, fallen: 0.5, clear: [] },
};

/** Three to begin from: a remnant among houses, a stretch that is kept in repair, the wall of an old garden. @type {Readonly<Record<string, OldWallForm>>} */
export const OLD_WALLS = Object.freeze({
  remnant: {},
  kept: { high: 7, thick: 2, broken: 0, battlements: { wide: 1.3, gap: 0.8, rise: 1.3 }, weeds: 0.1, ivy: 0, fallen: 0 },
  garden: {
    high: 2.4,
    thick: 0.45,
    stuff: ['brick', 0x8f5a44, 0.8],
    broken: 0.08,
    coping: 0.06,
    holes: false,
    weeds: 0.25,
    ivy: 0.6,
    ivyRight: 0.3,
    fallen: 0,
  },
});

/**
 * Builds it.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is set to the world's.
 * @param {OldWallForm & { line: number[][], heightAt?: (x: number, z: number) => number, seed?: number }} form Its form; `line` is its middle, `[x, z]`; `heightAt` the ground's height, 0 if
 *   not given.
 * @returns {{ solids: { points: number[][], y0: number, y1: number }[] }} What one cannot walk through, for `addHouses`.
 */
export function buildOldWall(faces, form) {
  const { line, heightAt = () => 0, seed = 0 } = form,
    { high, thick, stuff, broken, battlements, coping, holes, weeds, ivy, ivyRight, fallen, clear } = { ...USUAL, ...form },
    chance = createHash(seed + 311),
    { vnoise } = createNoise(seed + 5),
    posts = postsAlong(line),
    made = [SURFACE[stuff[0]], C(stuff[1]), stuff[2]];
  if (made[0] === undefined)
    throw new RangeError(`There is no surface "${stuff[0]}" to build a wall of. There are ${Object.keys(SURFACE).join(', ')}.`);
  faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
  // how high it still stands there: great bites out of it, and the courses it broke along
  const long = posts.at(-1).at,
    headAt = at => {
      const end = Math.min(1, Math.min(at, long - at) / 2.5),
        gone = broken * Math.max(0, vnoise(at / 3.1, 7.5) * 1.5 - 0.35 + (1 - end) * 0.7);
      return high * (1 - Math.min(0.85, Math.round((gone * high) / 0.28) * (0.28 / high)));
    },
    heads = posts.map(({ at }) => headAt(at + STEP / 2)),
    grounds = posts.map(({ x, z }) => heightAt(x, z)),
    rows = Math.ceil((high + SUNK) / COURSE);
  // a point of one of its faces, the same for all who meet there
  const pointOf = (i, side, up) => {
    const { x, z, nx, nz } = posts[i],
      j = Math.round((up + SUNK) / COURSE),
      out = thick / 2 + (made[0] === SURFACE.rubble ? (chance(i, j, side + 3) - 0.5) * 2 * ROUGH : 0);
    return [x + nx * side * out, grounds[i] + up, z + nz * side * out];
  };
  const paint = (more = 1) => faces.use(made[0], dim(made[1], more), made[2], 40 + (seed & 63));
  for (let i = 0; i + 1 < posts.length; i++) {
    const top = heads[i],
      [here, next] = [posts[i], posts[i + 1]];
    paint();
    for (const side of [1, -1]) {
      const [a, b] = side > 0 ? [i + 1, i] : [i, i + 1],
        looks = [a, b, a, b].map(k => [posts[k].nx * side, 0.05, posts[k].nz * side]);
      for (let j = 0; j < rows; j++) {
        const low = j * COURSE - SUNK,
          up = Math.min(top, low + COURSE);
        if (up <= low) break;
        faces.face(
          [pointOf(a, side, low), pointOf(b, side, low), pointOf(a, side, up), pointOf(b, side, up)],
          [a, b, a, b].map((k, corner) => [-posts[k].at * side, corner < 2 ? low : up]), // prettier-ignore
          looks,
        );
      }
    }
    // its head, and its broken end where the next piece stands lower or higher
    faces.face([pointOf(i, -1, top), pointOf(i + 1, -1, top), pointOf(i, 1, top), pointOf(i + 1, 1, top)]);
    if (i === 0) endOf(0, -SUNK, top, -1);
    const after = i + 2 < posts.length ? heads[i + 1] : -SUNK;
    if (after < top) endOf(i + 1, after, top, 1);
    else if (after > top) endOf(i + 1, top, after, -1);
    dressHead(i, top, here, next);
    if (holes && i % Math.round(HOLE.every / STEP) === 2)
      for (let up = 1.1; up < top - 0.6; up += 1.45) for (const side of [1, -1]) beamHole(i, side, up + 0.25 * chance(i, side + 1, 9));
  }
  function endOf(i, low, up, way) {
    const [a, b] = way > 0 ? [-1, 1] : [1, -1];
    faces.face([pointOf(i, a, low), pointOf(i, b, low), pointOf(i, a, up), pointOf(i, b, up)]);
  }
  function dressHead(i, top, here, next) {
    const isWhole = top > high * 0.97,
      middle = [(here.x + next.x) / 2, (here.z + next.z) / 2],
      base = grounds[i] + top,
      span = Math.hypot(next.x - here.x, next.z - here.z),
      on = [middle[0], base, middle[1]],
      way = { along: [(next.x - here.x) / span, 0, (next.z - here.z) / span], out: [here.nx, 0, here.nz] };
    if (isWhole && battlements) {
      const { wide, gap, rise } = battlements;
      if ((here.at + span / 2) % (wide + gap) < wide)
        block(on, way, { along: span / 2 + 0.01, out: [thick / 2 - 0.45, thick / 2], up: rise });
    }
    if (isWhole && coping) block(on, way, { along: span / 2 + 0.005, out: [-thick / 2 - coping, thick / 2 + coping], up: 0.09 }, 1.12);
    if (!isWhole) {
      // the hearting of its core lies open: loose stones, no two alike
      for (let k = 0; k < 5; k++) {
        const size = 0.09 + 0.17 * chance(i, k, 11),
          out = (chance(i, k, 12) - 0.5) * (thick - size),
          along = (chance(i, k, 13) - 0.5) * span;
        block(
          [on[0] + way.along[0] * along, base - size * 0.4, on[2] + way.along[2] * along],
          way,
          { along: size * (0.6 + chance(i, k, 14)), out: [out - size / 2, out + size / 2], up: size * 1.2 },
          0.8 + 0.4 * chance(i, k, 15),
        );
      }
    }
    for (let k = 0; k < 6; k++)
      if (chance(i, k, 21) < weeds) {
        const [along, out] = [(chance(i, k, 22) - 0.5) * span, (chance(i, k, 23) - 0.5) * thick * 0.9];
        weed(faces, [on[0] + way.along[0] * along + way.out[0] * out, base - 0.02, on[2] + way.along[2] * along + way.out[2] * out], n =>
          chance(i * 7 + k, n, 24),
        );
      }
    if (chance(i, 0, 31) < fallen * STEP) {
      const side = chance(i, 0, 32) < 0.5 ? -1 : 1,
        size = 0.16 + 0.26 * chance(i, 0, 33),
        out = side * (thick / 2 + 0.15 + size * (0.5 + chance(i, 0, 34)));
      const [x, z] = [middle[0] + here.nx * out, middle[1] + here.nz * out];
      if (clear.some(spot => Math.hypot(x - spot.x, z - spot.z) < spot.radius)) return;
      // each lies as it fell, half in the earth
      const turn = chance(i, 0, 35) * 3,
        lain = { out: [Math.sin(turn), 0, Math.cos(turn)] };
      block(
        [x, heightAt(x, z) - size * 0.3, z],
        lain,
        { along: size * (0.45 + 0.4 * chance(i, 0, 36)), out: [-size / 2, size / 2], up: size * (0.6 + 0.35 * chance(i, 0, 37)) },
        0.95,
      );
    }
  }
  // a squared stone about a foot, on the wall's own lines
  function block([x, y, z], { out: o }, { along, out: [rear, front], up }, shade = 1) {
    faces.place({ x, y, z, ax: o[2], az: -o[0], nx: o[0], nz: o[2] });
    paint(shade);
    faces.slab([-along, along], [0, up], [rear, front], SIDE.all - SIDE.bottom);
    faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
    paint();
  }
  function beamHole(i, side, up) {
    const { x, z, nx, nz } = posts[i],
      [ax, az] = [nz * side, -nx * side];
    faces.place({ x, y: grounds[i] + up, z, ax, az, nx: nx * side, nz: nz * side });
    faces.use(SURFACE.paint, C(DARK), 0.5);
    faces.slab([-HOLE.wide / 2, HOLE.wide / 2], [0, HOLE.wide], [0, thick / 2 + ROUGH + 0.012], SIDE.front);
    faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
    paint();
  }
  for (const [side, share] of [
    [1, ivy],
    [-1, ivyRight],
  ])
    // prettier-ignore
    if (share > 0)
      buildIvy(faces, {
        ...{ long, high: high + 0.1, share, seed: seed + side + 1 },
        at(along, up) {
          const i = Math.min(posts.length - 2, posts.findLastIndex(({ at }) => at <= along)),
            [a, b] = [posts[i], posts[i + 1]],
            t = (along - a.at) / (b.at - a.at),
            [x, z, nx, nz] = ['x', 'z', 'nx', 'nz'].map(key => lerp(a[key], b[key], t));
          if (up > heads[i] + 0.05) return null;
          return { point: [x + nx * side * (thick / 2 + ROUGH * 0.5), lerp(grounds[i], grounds[i + 1], t) + up, z + nz * side * (thick / 2 + ROUGH * 0.5)], looks: [nx * side, 0, nz * side] };
        },
      });
  return {
    solids: posts.slice(1).map((next, i) => {
      const here = posts[i],
        off = ({ x, z, nx, nz }, side) => [x + (nx * side * thick) / 2, z + (nz * side * thick) / 2];
      return {
        points: [off(here, 1), off(next, 1), off(next, -1), off(here, -1)],
        y0: Math.min(grounds[i], grounds[i + 1]) - SUNK,
        y1: grounds[i] + heads[i],
      };
    }),
  };
}

// Uprights along a line, each with the way out to its left at half the bend, so that both faces meet at every corner.
function postsAlong(line) {
  const posts = [];
  let at = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i], line[i + 1]],
      long = Math.hypot(bx - ax, bz - az),
      count = Math.max(1, Math.round(long / STEP));
    for (let k = 0; k < count; k++)
      posts.push({ x: ax + ((bx - ax) * k) / count, z: az + ((bz - az) * k) / count, at: at + (long * k) / count });
    at += long;
  }
  const [x, z] = line.at(-1);
  posts.push({ x, z, at });
  return posts.map((post, i) => {
    const [before, after] = [posts[Math.max(0, i - 1)], posts[Math.min(posts.length - 1, i + 1)]],
      [dx, dz] = [after.x - before.x, after.z - before.z],
      far = Math.hypot(dx, dz) || 1;
    return { ...post, nx: dz / far, nz: -dx / far };
  });
}

// A tuft of dry grass and herbs in a joint.
function weed(faces, [x, y, z], own) {
  const high = 0.12 + 0.3 * own(1),
    colour = C(WEED[Math.floor(own(2) * WEED.length)]);
  faces.use(SURFACE.cloth, dim(colour, 0.8 + 0.5 * own(3)), 0.1);
  for (let k = 0; k < 5; k++) {
    const turn = own(10 + k) * 2 * Math.PI,
      lean = 0.1 + 0.5 * own(20 + k),
      tall = high * (0.6 + 0.6 * own(30 + k)),
      [sin, cos] = [Math.sin(turn), Math.cos(turn)],
      half = 0.011,
      tip = [x + sin * lean * tall, y + tall, z + cos * lean * tall],
      foot = side => [x + cos * half * side, y, z - sin * half * side],
      point = side => [tip[0] + cos * half * 0.3 * side, tip[1], tip[2] - sin * half * 0.3 * side];
    faces.face([foot(-1), foot(1), point(-1), point(1)]);
    faces.face([foot(1), foot(-1), point(1), point(-1)]);
  }
}
