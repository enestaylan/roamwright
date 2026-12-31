/**
 * A fence of iron bars round a garden, a yard or a monument in a town of today, as the town's own faces: posts with their knobs, two rails, upright bars between them with
 * points, rings, both or nothing on their heads, on a low wall, closed at its bends, or on the ground. It follows its line round any corner and over any slope, and leaves open what it is told to.
 * Worker-safe.
 *
 * ```js
 * const faces = new CityFaces();
 * buildIronFence(faces, { line: [[0, 0], [9, 0], [12, 5]] }); // knee-high round a planted bed
 * buildIronFence(faces, { ...IRON_FENCES.park, line: [[0, 20], [30, 20]], open: [[13, 16]] }); // tall and pointed on a low wall, with a way in
 * buildIronFence(faces, { ...IRON_FENCES.park, heads: 'ringedPoints', line: [[0, 30], [9, 30]] }); // rings between the pointed bars
 * buildIronFence(faces, { ...IRON_FENCES.hoops, line: [[0, 40], [14, 40]], heightAt: x => x * 0.06 }); // bent hoops along a lawn, up a slope
 * // one railing of green tube on both sides of a path, bent down into the ground at each end
 * buildIronFence(faces, { ...IRON_FENCES.bent, colour: 0x2f5b45, runs: [{ line: [[0, 50], [8, 50]] }, { line: [[11, 50], [20, 52]] }] });
 * buildIronFence(faces, { heads: 'none', rails: 0, wall: { high: 0.9, thick: 0.2, stuff: ['concrete', 0xb5b2a6, 0.5] }, line: [[0, 60], [30, 60]] }); // a low wall and no iron
 * ```
 *
 * @level part
 * @need an iron fence round a garden, a park or a monument in a town of today
 * @module
 */
import { leaningSlab } from '../builder/city-lean.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { layRound } from '../builder/city-round.js';
import { layTube, roundLine } from '../builder/city-tube.js';

const POST = 0.028, // metres, half of a post
  BAR = 0.008, // half of a bar
  RAIL = 0.012, // half of a rail
  SUNK = 0.3; // metres that what stands in the ground goes into it

/**
 * How it is made; metres.
 * @typedef {object} IronFenceForm
 * @property {number} [high=0.75] Its rails' upper one over its foot. @property {number} [post=1.9] From one post to the next, about. @property {number} [bar=0.13] And from bar to bar.
 * @property {'points' | 'rings' | 'ringedPoints' | 'plain' | 'hoops' | 'none'} [heads='plain'] What its bars end in: points over the rail, rings under it, both, nothing, or two and two bent to a hoop; `none`,
 *   no bars, but `rails`.
 * @property {boolean} [joinedStart=false] The previous piece continues into this one. Leave the plinth open at the joint.
 * @property {boolean} [joinedEnd=false] Another piece follows. It supplies the shared post.
 * @property {number} [rails=2] How many rails a fence without bars has, evenly up to its height; 0 leaves the wall alone, without posts. @property {number} [rail=0.012] Half of a rail; its posts are no thinner.
 * @property {'knobs' | 'bent'} [ends='knobs'] For a fence without bars: square posts with a knob each, or all of round tube, the upper rail running over the posts and bending down into the
 *   ground where the railing ends.
 * @property {number} [thick=0.008] Half of a bar: 0.02 for the flat pickets of a painted railing.
 * @property {string} [stuff='metal'] What it looks like, a name of `SURFACE`: `paint` where the coat is thick and new. @property {number} [colour=0x1b1f1d] sRGB. @property {number} [wear=0.35] 0 to 1.
 * @property {{ high: number, thick: number, stuff: [string, number, number], cope?: { high: number, over: number, stuff: [string, number, number] } } | null} [wall] The low wall it stands on: a name of
 * `SURFACE`, its sRGB colour, how worn it is. And its coping, the uppermost `high` metres of the wall, standing `over` its two faces.
 */

const USUAL = {
  high: 0.75,
  post: 1.9,
  bar: 0.13,
  heads: 'plain',
  rails: 2,
  rail: RAIL,
  ends: 'knobs',
  thick: BAR,
  stuff: 'metal',
  colour: 0x1b1f1d,
  wear: 0.35,
  wall: null,
};

/** Some to begin from: low round a bed, tall round a park, two rails of tube over a bank, the same with bent ends beside a walk, hoops along a lawn. @type {Readonly<Record<string, IronFenceForm>>} */
export const IRON_FENCES = Object.freeze({
  bed: {},
  park: { high: 1.7, post: 2.4, bar: 0.14, heads: 'points', wall: { high: 0.45, thick: 0.32, stuff: ['stone', 0xa29a8a, 0.6] } },
  tube: { high: 0.95, post: 1.8, heads: 'none', rail: 0.022, colour: 0x8fae8c }, // two rails along a stair or over a bank
  bent: { high: 1, post: 2.4, heads: 'none', ends: 'bent', rail: 0.022, colour: 0x3c5a49 }, // beside a walk, nothing sharp at its ends
  hoops: { high: 0.42, post: 1.5, bar: 0.1, heads: 'hoops', colour: 0x24402c },
});

/**
 * Builds it: one line, or several `runs` of the same form, each of which may vary any part of it.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {IronFenceForm & { line?: number[][], open?: number[][], runs?: object[], heightAt?: (x: number, z: number) => number }} form Its form; `line` is its middle, `[x, z]`; `open` the
 *   stretches `[from, to]` left out, metres along it; `runs` instead of `line` several, each with a `line` of its own; `heightAt` what it stands on, 0 if not given.
 * @returns {{ solids: { points: number[][], y0: number, y1: number }[] }} What one cannot walk through, for `addHouses`.
 */
export function buildIronFence(faces, { runs, ...form }) {
  if (runs) return { solids: runs.flatMap(run => buildIronFence(faces, { ...form, ...run }).solids) };
  const { line, open = [], heightAt = () => 0 } = form,
    { high, post, bar, heads, rails, rail, thick, stuff, colour, wear, wall, ends: endsIn } = { ...USUAL, ...form },
    isBare = heads === 'none' && !rails,
    isTube = heads === 'none' && endsIn === 'bent' && !isBare,
    iron = () => faces.use(SURFACE[stuff], C(colour), wear),
    solids = [];
  if (isTube) layRailings();
  if (wall) closeBends();
  let at = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i], line[i + 1]],
      long = Math.hypot(bx - ax, bz - az);
    for (const [from, to] of leftOf([at, at + long], open)) {
      // A bend and a cut between pieces share a post. Only a real break exposes the ends of the stone.
      const first = from > at || (i === 0 && !form.joinedStart) || open.some(([, end]) => end === from),
        last = to < at + long || (i === line.length - 2 && !form.joinedEnd) || open.some(([start]) => start === to);
      const count = Math.max(1, Math.round((to - from) / post));
      for (let k = 0; k < count; k++) {
        const ends = [k, k + 1].map(n => (from - at + ((to - from) * n) / count) / long).map(t => [ax + (bx - ax) * t, az + (bz - az) * t]);
        panel(ends, k === 0 && first, k === count - 1 && last);
      }
    }
    at += long;
  }
  // Where the line turns, two pieces of the low wall leave a wedge open on the outer side: its face and its top close it.
  function closeBends() {
    let along = 0;
    faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
    faces.use(SURFACE[wall.stuff[0]], C(wall.stuff[1]), wall.stuff[2]);
    for (let i = 1; i + 1 < line.length; i++) {
      const [x, z] = line[i],
        ways = [line[i - 1], line[i]].map(([ax, az], k) => {
          const [bx, bz] = line[i + k],
            long = Math.hypot(bx - ax, bz - az);
          if (!k) along += long;
          return [(bx - ax) / long, (bz - az) / long];
        }),
        turn = ways[0][0] * ways[1][1] - ways[0][1] * ways[1][0];
      if (Math.abs(turn) < 0.02 || open.some(([from, to]) => along >= from && along <= to)) continue;
      // on the left of a bend to the right and the other way round, always from right to left as one stands before it
      const y = heightAt(x, z),
        { cope } = wall;
      closeBend({ x, z, ways, turn, half: wall.thick / 2, low: y - SUNK, over: y + wall.high - (cope ? cope.high - 0.01 : 0) });
      if (!cope) continue;
      faces.use(SURFACE[cope.stuff[0]], C(cope.stuff[1]), cope.stuff[2]);
      closeBend({ x, z, ways, turn, half: wall.thick / 2 + cope.over, low: y + wall.high - cope.high, over: y + wall.high });
      faces.use(SURFACE[wall.stuff[0]], C(wall.stuff[1]), wall.stuff[2]);
    }
  }
  function closeBend({ x, z, ways, turn, half, low, over }) {
    const out = -Math.sign(turn) * half,
      corners = ways.map(([ax, az]) => [x - az * out, z + ax * out]),
      [a, b] = turn > 0 ? corners : corners.toReversed();
    faces.face([[b[0], low, b[1]], [a[0], low, a[1]], [b[0], over, b[1]], [a[0], over, a[1]]]); // prettier-ignore
    faces.face([[b[0], over, b[1]], [a[0], over, a[1]], [x, over, z], [x, over, z]]); // prettier-ignore
  }
  // from one post to the next: they stand upright, and what runs between them leans with the ground
  function panel([[x0, z0], [x1, z1]], isFirst, isLast) {
    const long = Math.hypot(x1 - x0, z1 - z0),
      [ax, az] = [(x1 - x0) / long, (z1 - z0) / long],
      foot = heightAt(x0, z0),
      rise = heightAt(x1, z1) - foot,
      { high: lift = 0, cope } = wall ?? {},
      up = u => (rise * u) / long + lift;
    faces.place({ x: x0, y: foot, z: z0, ax, az, nx: -az, nz: ax });
    const layWall = (low, over, half) => {
      leaningSlab(faces, { long, rise, low, over, half });
      if (isFirst) faces.slab([0, long], [low, over], [-half, half], SIDE.left);
      if (isLast) faces.slab([0, long], [rise + low, rise + over], [-half, half], SIDE.right);
    };
    if (wall) {
      faces.use(SURFACE[wall.stuff[0]], C(wall.stuff[1]), wall.stuff[2]);
      const half = wall.thick / 2;
      layWall(-SUNK, lift - (cope ? cope.high - 0.01 : 0), half);
      if (cope) {
        faces.use(SURFACE[cope.stuff[0]], C(cope.stuff[1]), cope.stuff[2]);
        layWall(lift - cope.high, lift, half + cope.over);
      }
    }
    const [sx, sz] = [-az * 0.1, ax * 0.1];
    solids.push({ points: [[x0 - sx, z0 - sz], [x1 - sx, z1 - sz], [x1 + sx, z1 + sz], [x0 + sx, z0 + sz]], y0: Math.min(foot, foot + rise) - SUNK, y1: Math.max(foot, foot + rise) + lift + (isBare ? 0 : high) }); // prettier-ignore
    if (isBare || isTube) return;
    iron();
    const heights =
      heads === 'hoops'
        ? [0.1]
        : heads === 'none'
          ? Array.from({ length: rails }, (_, n) => (high * (n + 1)) / rails - rail)
          : [0.1, high - RAIL];
    for (const v of heights) leaningSlab(faces, { long, rise, low: lift + v - rail, over: lift + v + rail, half: rail });
    for (const u of isLast ? [0, long] : [0]) {
      faces.slab([u - POST, u + POST], [up(u) - SUNK * !wall, up(u) + high + 0.05], [-POST, POST], SIDE.all - SIDE.bottom);
      layRound(faces, [u, up(u) + high + 0.05, 0], [0, 1, 0], [[0.02, 0], [0.036, 0.03], [0.028, 0.06], [1e-3, 0.072]]); // prettier-ignore
    }
    const bars = Math.max(1, Math.round(long / bar));
    for (let n = 1; n < bars && heads !== 'none'; n++) {
      const u = (n / bars) * long,
        top = up(u) + high,
        isHoop = heads === 'hoops';
      faces.slab(
        [u - thick, u + thick],
        [up(u) + (isHoop ? -0.05 : 0.1), top],
        [-Math.min(thick, 0.012), Math.min(thick, 0.012)],
        SIDE.all - SIDE.bottom,
      );
      if (heads === 'points' || heads === 'ringedPoints') tip(u, top, 0.13);
      if (heads === 'rings' && n % 2) ring(u, top - 0.09);
      if (heads === 'ringedPoints' && n + 1 < bars && long / bars > 2 * BAR) {
        const middle = u + long / (2 * bars),
          radius = long / (2 * bars) - BAR;
        ring(middle, up(middle) + high - 2 * rail - radius, radius);
      }
      if (isHoop && n % 2 && n + 1 < bars) faces.slab([u, u + long / bars], [top - 2 * BAR, top], [-BAR, BAR]);
    }

    function tip(u, v, tall) {
      for (const [across, out] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        // prettier-ignore
        const foot_ = side => [u + (across - out * side) * 0.02, v, (out + across * side) * 0.02];
        faces.face([foot_(1), foot_(-1), [u, v + tall, 0], [u, v + tall, 0]]);
      }
    }
    function ring(u, v, radius = 0.055) {
      const pieces = 8,
        inner = Math.max(radius * 0.6, radius - 0.015),
        round = (k, r) => [u + Math.cos((k / pieces) * 2 * Math.PI) * r, v + Math.sin((k / pieces) * 2 * Math.PI) * r];
      for (let k = 0; k < pieces; k++)
        for (const side of [1, -1]) {
          const [a, b] = side > 0 ? [k + 1, k] : [k, k + 1];
          faces.face([[...round(a, inner), side * BAR], [...round(b, inner), side * BAR], [...round(a, radius), side * BAR], [...round(b, radius), side * BAR]]); // prettier-ignore
        }
    }
  }
  // Every stretch between two openings is one railing: its tubes go on round the corners of the line.
  function layRailings() {
    const marks = [0];
    for (let i = 1; i < line.length; i++) marks.push(marks[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const whole = marks.at(-1),
      placeAt = along => {
        const i = Math.max(
            1,
            marks.findIndex((mark, k) => k && mark >= along - 1e-9),
          ),
          t = (along - marks[i - 1]) / (marks[i] - marks[i - 1]),
          [x, z] = [0, 1].map(k => line[i - 1][k] + (line[i][k] - line[i - 1][k]) * t);
        return [x, heightAt(x, z) + (wall?.high ?? 0), z];
      },
      over = ([x, y, z], up) => [x, y + up, z],
      round = { sides: 6, closed: false };
    faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
    iron();
    for (const [from, to] of leftOf([0, whole], open)) {
      const turns = [from, ...marks.filter(mark => mark > from + 0.05 && mark < to - 0.05), to],
        posts = turns.slice(1).flatMap((end, i) => {
          const many = Math.max(1, Math.round((end - turns[i]) / post));
          return Array.from({ length: many }, (_, k) => placeAt(turns[i] + ((end - turns[i]) * k) / many));
        });
      posts.push(placeAt(to));
      const upper = high - rail,
        into = wall ? -0.02 : -SUNK;
      layTube(
        faces,
        roundLine([over(posts[0], into), ...posts.map(foot => over(foot, upper)), over(posts.at(-1), into)], 0.1, 0.5),
        rail,
        round,
      );
      for (let n = 1; n < rails; n++) {
        const up = (high * n) / rails - rail;
        layTube(faces, posts.map(foot => over(foot, up)), rail * 0.85, round); // prettier-ignore
      }
      for (const foot of posts.slice(1, -1)) layTube(faces, [over(foot, into), over(foot, upper)], rail, round);
    }
  }
  return { solids };
}

// What is left of a stretch when others are taken out of it.
const leftOf = (whole, open) =>
  open.reduce(
    (left, [from, to]) =>
        left.flatMap(([a, b]) => (to <= a || from >= b ? [[a, b]] : [[a, from], [to, b]].filter(([c, d]) => d - c > 0.05))), // prettier-ignore
    [whole],
  );
