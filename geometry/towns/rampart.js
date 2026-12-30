/**
 * A wall of old masonry along any line, over whatever ground there is: rubble with courses of brick, a little uneven, a walk along its top that climbs with
 * the land, a parapet and merlons that step with it, whole or long fallen in. Closed, it is a square tower, a keep's bailey or a churchyard's wall. A
 * town's whole wall with its towers and gates is `townWall` (town-wall.js), made of these. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { rampart } from 'roamwright/geometry/towns/rampart.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site({ ...houses.kitNew(), groundAt: (x, z) => -0.12 * x }, { seed: 2 });
 * rampart(into, { line: [[-30, 0], [0, 4], [28, -3]], high: 8, thick: 2, courses: { from: 2, every: 1.8 } }); // a hill town's
 * rampart(into, { line: [[-20, 20], [10, 24]], high: 2.2, thick: 0.6, parapet: 'none', ruin: 0.7 }); // an old yard's, half down
 * rampart(into, { line: [[20, 20], [27, 20], [27, 27], [20, 27]], closed: true, high: 12, thick: 1.2, level: 12 }); // a square tower's walls
 * ```
 *
 * @level part
 * @need a town's or a castle's wall along a line of my own, over falling ground, with a walk and merlons
 * @need an old wall of rubble and brick, mended or fallen
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { createNoise } from '../../math/numbers/noise.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { AS_GROWN } from '../plants/plant-ways.js';
import { uprightJoint } from './house-parts.js';
import { shaded, stoneOf } from './stonework-parts.js';

const DARK = 0x15120f, // behind a slit
  COAT = Object.freeze({ from: 1, color: 0xcdbd9d, stuff: 'wall', whole: 0.94 }),
  MENDED = Object.freeze({ color: 0xb8ab92, share: 0.16 }),
  JOINTS = Object.freeze({ grows: Object.freeze(['shieldFern']), every: 9, size: 0.4 });

/** Courses of brick in a wall: the lowest `from` so high up, then one `every` so many metres, each `high`. `whole` is
 * the share of their length that is left: the rest was mended with stone. */
export const COURSES = Object.freeze({ from: 2.2, every: 2.4, high: 0.42, out: 0.02, stone: 0xb0806a, stuff: 'brick', whole: 1 });

/**
 * How high the ground is over a part's joint, at a place told from that joint.
 * @param {object} into The site; its `groundAt(x, z)`, if it has one, tells the ground from its own origin.
 * @param {import('three').Matrix4 | null} at Where the joint is.
 * @returns {(x: number, z: number) => number} Metres.
 */
export function groundUnder({ groundAt }, at) {
  if (!groundAt) return () => 0;
  if (!at) return groundAt;
  const e = at.elements;
  return (x, z) => groundAt(e[0] * x + e[8] * z + e[12], e[2] * x + e[10] * z + e[14]) - e[13];
}

// The way round a closed line that has its outside to the right.
function outward(line) {
  const twice = line.reduce((sum, [x, z], i) => {
    const [nextX, nextZ] = line[(i + 1) % line.length];
    return sum + x * nextZ - nextX * z;
  }, 0);
  return twice > 0 ? line.toReversed() : line;
}

const STEP = 1.5, // metres along the wall between two lines of its faces
  LIFT = 1.3, // and up it
  STANDS = 0.4; // of a wall's height: where less is left of it there is neither walk nor parapet

/**
 * Points along a line, a step or so apart and at its every corner: where each is, how far along, and which way is out there.
 * @param {number[][]} line `[x, z]`, metres.
 * @param {object} [options]
 * @param {boolean} [options.closed=false]
 * @param {number} [options.step=1.5]
 * @param {number[]} [options.also=[]] Distances along it that are to have a point too.
 * @returns {{ x: number, z: number, along: number, nx: number, nz: number, wider: number }[]} `nx`, `nz` to the right of its way, `wider` how much farther
 *   out a corner is than its sides.
 */
export function stationsOf(line, { closed = false, step = STEP, also = [] } = {}) {
  const points = closed ? [...line, line[0]] : line,
    legs = points.slice(1).map(([x, z], i) => {
      const [dx, dz] = [x - points[i][0], z - points[i][1]],
        long = Math.hypot(dx, dz);
      return { from: points[i], dx: dx / long, dz: dz / long, long };
    }),
    stations = [];
  let before = 0;
  legs.forEach((leg, i) => {
    const count = Math.max(1, Math.round(leg.long / step)),
      cuts = [
        ...Array.from({ length: count }, (_, k) => (k / count) * leg.long),
        ...also.map(along => along - before).filter(along => along > 0.01 && along < leg.long - 0.01),
        ...(i === legs.length - 1 ? [leg.long] : []),
      ].sort((a, b) => a - b);
    for (const along of cuts) {
      const last = stations.at(-1);
      if (last && Math.abs(last.along - before - along) < 0.02) continue;
      const corner = along === 0 ? (legs[i - 1] ?? (closed && legs.at(-1))) : along === leg.long && closed ? legs[0] : null,
        // at a corner, half way between its two sides
        [nx, nz] = corner ? [-(leg.dz + corner.dz), leg.dx + corner.dx] : [-leg.dz, leg.dx],
        long = Math.hypot(nx, nz) || 1,
        wider = corner ? Math.min(2.5, 1 / Math.max(0.4, (-leg.dz * nx + leg.dx * nz) / long)) : 1;
      stations.push({ x: leg.from[0] + leg.dx * along, z: leg.from[1] + leg.dz * along, along: before + along, nx: nx / long, nz: nz / long, wider }); // prettier-ignore
    }
    before += leg.long;
  });
  return stations;
}

/**
 * The wall. What is outside lies to the right of its line's way; round a closed line, on its outer side. Its joints: `walk`, a joint for each stretch of it, a treadable floor; `ends`, the foot of
 * either end; and `solids`.
 */
export const rampart = placedPart(
  'rampart',
  {
    line: [
      [
        [-10, 0],
        [10, 0],
      ],
    ], // `[x, z]` of its middle, metres from the joint
    closed: [false],
    high: [8, 0.3, 200, 'm'], // from the ground to its walk
    thick: [2.2, 0.15, 60, 'm'],
    batter: [0.02, 0, 0.5], // how far each face leans back, metres to a metre
    level: [null, -500, 900, 'm'], // the walk at one height over the joint, whatever the ground does; null, it climbs with the ground
    evens: [9, 0, 200, 'm'], // over how much of the ground that is smoothed
    sunk: [1.2, 0, 60, 'm'],
    uneven: [0.07, 0, 1, 'm'],
    mottled: [0.14, 0, 1],
    foot: [0.28, 0, 1], // how much darker it is where the damp climbs
    courses: [null], // `COURSES` of brick; `{}` for the usual ones, null or `{ whole: 0 }` for none
    coat: [null], // of plaster: `{ from, color, stuff, whole }`, from so high up; `whole` is the share that has not come off. Null for bare stone
    mended: [null], // the stone it was patched with here and there, `{ color, share }`; null, it never was
    joints: [null], // what grows out of them: `{ grows, every, size }`, one every so many square metres; null for nothing
    parapet: ['merlons'], // on its outer edge: `merlons`, `wall` or `none`
    inner: [false], // whether the inner edge has one too
    parapetHigh: [0.9, 0.1, 6, 'm'],
    parapetThick: [0.5, 0.05, 6, 'm'],
    merlon: [1.3, 0.1, 10, 'm'],
    merlonHigh: [0.95, 0, 6, 'm'],
    crenel: [0.95, 0.1, 10, 'm'],
    cap: [0.1, 0, 2, 'm'], // the slab on each, 0 for none
    slits: [0, 0, 200, 'm'], // from one arrow slit to the next, 0 for none
    ruin: [0, 0, 1], // how much of it has come down
    lost: [0.06, 0, 1], // the share of its merlons that are gone
    wall: [null],
    walk: [null], // the stone of its top; null, a little lighter than the wall
    stuff: ['rubble'],
    solid: [true],
    walked: [false],
  },
  (into, own) => {
    const { line, closed, high, thick, batter, level, evens, sunk, uneven, ruin, parapetHigh, parapetThick } = own,
      chance = mulberry32(own.seed),
      { vnoise } = createNoise(own.seed),
      builder = into[own.stuff],
      wall = stoneOf(into, own.wall),
      walk = own.walk === null ? dim(wall, 1.12) : paint(into, own.walk),
      courses = own.courses && { ...COURSES, ...own.courses },
      coat = own.coat && { ...COAT, ...own.coat },
      mended = own.mended && { ...MENDED, ...own.mended },
      stations = stationsOf(closed ? outward(line) : line, { closed }),
      half = thick / 2,
      groundAt = groundUnder(into, own.at),
      count = stations.length;
    if (!['merlons', 'wall', 'none'].includes(own.parapet))
      throw new Error(`A rampart's parapet is merlons, wall or none, not "${own.parapet}"`);
    for (const s of stations) s.ground = groundAt(s.x, s.z);
    for (const s of stations) {
      // where its walk would lie were it whole, and how high it stands
      const near = stations.filter(({ along }) => Math.abs(along - s.along) <= evens),
        base = level === null ? near.reduce((sum, { ground }) => sum + ground, 0) / near.length : level - high,
        gone = ruin ? clamp(ruin * 1.5 * vnoise(s.along * 0.11 + 3, 5) + ruin * 0.4 * (vnoise(s.along * 0.55, 9) - 0.5), 0, 0.96) : 0;
      Object.assign(s, { base, stands: high * (1 - gone) });
    }
    const low = Math.min(...stations.map(({ base, ground }) => ground - base)) - sunk,
      // heights of its faces' rows, over the base: its rows, and the edges of its courses
      bands = [];
    if (courses?.whole > 0) for (let up = courses.from; up + courses.high < high; up += courses.every) bands.push([up, up + courses.high]);
    const rows = [low, 0, high, ...bands.flat(), ...(coat && coat.from < high ? [coat.from] : [])];
    for (let k = 1; k < Math.round(high / LIFT); k++) {
      const up = (k / Math.round(high / LIFT)) * high;
      if (!rows.some(row => Math.abs(row - up) < 0.35)) rows.push(up);
    }
    rows.sort((a, b) => a - b);
    const isStanding = s => s.stands > high * STANDS,
      across = (s, up, side) => {
        const stray = uneven ? (vnoise(s.x * 0.35 + side * 40, s.z * 0.35 + up * 0.45) - 0.5) * 2 * uneven : 0,
          calm = Math.min(1, Math.max(0, high - up) / 1.2), // its head is straight, where the parapet stands on it
          away = side * (half + batter * (high - Math.max(0, up)) + stray * calm) * s.wider;
        return [s.x + s.nx * away, s.base + up, s.z + s.nz * away];
      },
      tone = (color, s, up) => {
        const patch = 1 + own.mottled * 2 * (vnoise(s.x * 0.23 + 7, s.z * 0.23 + up * 0.3) - 0.5),
          damp = 1 - own.foot * Math.max(0, 1 - Math.max(0, s.base + up - s.ground) / 2.4);
        return color.map(channel => channel * patch * damp);
      };
    // a face of four corners, told once round, that looks the way `[x, y, z]`
    const face = (target, corners, [x, y, z], tones) => {
      const [a, b, c, d] = corners,
        [ux, uy, uz, vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2], d[0] - b[0], d[1] - b[1], d[2] - b[2]],
        faces = (uy * vz - uz * vy) * x + (uz * vx - ux * vz) * y + (ux * vy - uy * vx) * z,
        order = faces < 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
      for (const k of order) target.raw(...corners[k], x, y, z, ...(tones[k] ?? tones[0]));
    };

    inFrame(into, own, () => {
      for (let i = 0; i + 1 < count; i++) {
        const [s, t] = [stations[i], stations[i + 1]];
        for (const side of [1, -1]) faces(s, t, side);
        crown(s, t);
      }
      if (!closed) for (const [s, way] of [[stations[0], -1], [stations.at(-1), 1]]) endOf(s, way); // prettier-ignore
      if (own.parapet !== 'none') for (const side of own.inner ? [1, -1] : [1]) breastwork(side);
      if (own.slits) arrowSlits();
      if (own.joints && into.plant) growInJoints({ ...JOINTS, ...own.joints });
    });

    function faces(here, next, side) {
      const [nx, nz] = [(here.nx + next.nx) / 2, (here.nz + next.nz) / 2],
        long = Math.hypot(nx, nz) || 1,
        out = [(side * nx) / long, batter, (side * nz) / long];
      for (let j = 0; j + 1 < rows.length; j++) {
        const [from, to] = [rows[j], rows[j + 1]];
        if (from >= Math.max(here.stands, next.stands)) break;
        const isBand = bands.some(([a, b]) => from > a - 0.01 && to < b + 0.01),
          // by a slow noise, so that what is gone is gone in stretches
          isLeft = (share, over) => share >= 1 || vnoise(here.along * 0.16 + side * 31 + over, from * 0.42 + over) < 0.24 + share * 0.52,
          isBrick = isBand && isLeft(courses.whole, 11),
          isCoated = !isBrick && !!coat && from > coat.from - 0.01 && isLeft(coat.whole, 23),
          isMended = !isBrick && !isCoated && !!mended && !isLeft(1 - mended.share, 47),
          color = isBrick ? paint(into, courses.stone) : isCoated ? paint(into, coat.color) : isMended ? paint(into, mended.color) : wall,
          tops = [Math.min(to, here.stands), Math.min(to, next.stands)].map(up => Math.max(up, from));
        face(
          isBrick && courses.stuff ? into[courses.stuff] : isCoated ? into[coat.stuff] : builder,
          [across(here, from, side), across(next, from, side), across(next, tops[1], side), across(here, tops[0], side)],
          out,
          [tone(color, here, from), tone(color, next, from), tone(color, next, tops[1]), tone(color, here, tops[0])],
        );
      }
    }
    // its top: the walk, or the broken core
    function crown(s, t) {
      const color = isStanding(s) && isStanding(t) && !ruin ? walk : dim(wall, 0.92);
      face(builder, [across(s, s.stands, 1), across(t, t.stands, 1), across(t, t.stands, -1), across(s, s.stands, -1)], [0, 1, 0], [color]);
    }
    function endOf(s, way) {
      const out = [way * s.nz, 0, -way * s.nx];
      for (let j = 0; j + 1 < rows.length; j++) {
        const [from, to] = [rows[j], Math.min(rows[j + 1], s.stands)];
        if (to <= from) break;
        face(builder, [across(s, from, 1), across(s, from, -1), across(s, to, -1), across(s, to, 1)], out, [
          tone(dim(wall, 0.95), s, from),
        ]);
      }
    }
    // the low wall along an edge, and the merlons on it, each level in itself
    function breastwork(side) {
      const edge = (s, away, up) => {
          const reach = side * (half - away) * s.wider;
          return [s.x + s.nx * reach, s.base + s.stands + up, s.z + s.nz * reach];
        },
        whole = ({ stands }) => stands > high * 0.985;
      for (let i = 0; i + 1 < count; i++) {
        const [s, t] = [stations[i], stations[i + 1]];
        if (!whole(s) || !whole(t)) continue;
        const [p, q, r, u] = [edge(s, 0, 0), edge(t, 0, 0), edge(t, parapetThick, 0), edge(s, parapetThick, 0)],
          up = corner => [corner[0], corner[1] + parapetHigh, corner[2]],
          color = tone(wall, s, high),
          out = [side * s.nx, 0, side * s.nz];
        face(builder, [p, q, up(q), up(p)], out, [color]);
        face(builder, [u, r, up(r), up(u)], out.map(n => -n), [color]); // prettier-ignore
        face(builder, [up(p), up(q), up(r), up(u)], [0, 1, 0], [dim(color, 1.06)]);
      }
      if (own.parapet !== 'merlons') return;
      const total = stations.at(-1).along,
        merlons = Math.max(1, Math.round(total / (own.merlon + own.crenel)));
      for (let k = 0; k < merlons; k++) {
        const at = pointAt(((k + 0.5) / merlons) * total),
          wide = own.merlon * (0.94 + 0.1 * chance()),
          isLost = chance() < own.lost;
        if (!at.whole) continue;
        const tall = own.merlonHigh * (isLost ? 0.25 + 0.3 * chance() : 1),
          reach = side * (half - parapetThick / 2),
          [x, z, turn] = [at.x + at.nx * reach, at.z + at.nz * reach, Math.atan2(at.nx, at.nz)],
          foot = at.top + parapetHigh - 0.15;
        builder.box(x, foot, z, wide, tall + 0.15, parapetThick + 0.03, shaded(wall, 0.1, chance), turn);
        if (own.cap && !isLost) builder.box(x, foot + tall + 0.15, z, wide + 0.08, own.cap, parapetThick + 0.1, dim(wall, 1.1), turn);
      }
    }
    // the wall so far along: its middle, its top, and which way is out
    function pointAt(along) {
      const i = Math.max(
          1,
          stations.findIndex(last => last.along >= along),
        ),
        [last, next] = [stations[i - 1], stations[i]],
        share = (along - last.along) / (next.along - last.along),
        [dx, dz] = [next.x - last.x, next.z - last.z],
        long = Math.hypot(dx, dz);
      return {
        x: lerp(last.x, next.x, share),
        z: lerp(last.z, next.z, share),
        top: lerp(last.base + last.stands, next.base + next.stands, share),
        base: lerp(last.base, next.base, share),
        nx: -dz / long,
        nz: dx / long,
        whole: last.stands > high * 0.985 && next.stands > high * 0.985,
      };
    }
    // tufts that root between its stones and lean out for the light, more of them high up, where nobody pulls them out
    function growInJoints({ grows, every, size }) {
      const total = stations.at(-1).along,
        number = Math.round((total * high * 2) / every);
      for (let k = 0; k < number; k++) {
        const at = pointAt(chance() * total),
          side = chance() < 0.5 ? 1 : -1,
          up = Math.sqrt(chance()) * (at.top - at.base) * 0.97,
          reach = side * (half + batter * (high - up)),
          across = size * (0.4 + 0.6 * chance()),
          name = grows[Math.floor(chance() * grows.length)],
          lean = side * (0.7 + 0.4 * chance());
        into.plant(name, AS_GROWN, TRS(at.x + at.nx * reach, at.base + up, at.z + at.nz * reach, across, across, across, Math.atan2(at.nx, at.nz), lean)); // prettier-ignore
      }
    }
    function arrowSlits() {
      const total = stations.at(-1).along,
        number = Math.floor(total / own.slits),
        dark = paint(into, DARK);
      for (let k = 0; k < number; k++) {
        const at = pointAt(((k + 0.5) / number) * total),
          up = at.base + high * 0.5,
          turn = Math.atan2(at.nx, at.nz),
          reach = half + batter * high * 0.5,
          stand = (aside, y, [wide, tall, deep], color, target) =>
            target.box(at.x + at.nx * reach + at.nz * aside, y, at.z + at.nz * reach - at.nx * aside, wide, tall, deep, color, turn);
        if (at.top < up + 2) continue;
        stand(0, up, [0.16, 1.2, 0.16], dark, into.wood);
        for (const side of [-1, 1]) stand(side * 0.2, up - 0.05, [0.24, 1.3, 0.22], shaded(dim(wall, 1.1), 0.1, chance), into.stone);
        stand(0, up + 1.2, [0.7, 0.24, 0.24], dim(wall, 1.12), into.stone);
      }
    }

    // where it stops whoever walks there, and where one can walk on it: a box to every straight stretch
    const stretches = [];
    for (let i = 0; i + 1 < count; i++) {
      const [s, t] = [stations[i], stations[i + 1]],
        long = Math.hypot(t.x - s.x, t.z - s.z);
      stretches.push(uprightJoint(own, [(s.x + t.x) / 2, (s.base + s.stands + t.base + t.stands) / 2, (s.z + t.z) / 2], { wide: long, deep: thick, high: parapetHigh, down: Math.max(s.stands, t.stands) + 1 }, Math.atan2(s.nx + t.nx, s.nz + t.nz))); // prettier-ignore
    }
    const endJoint = (s, way) => uprightJoint(own, [s.x, s.base, s.z], { wide: thick, high }, Math.atan2(way * s.nz, -way * s.nx));
    return {
      walk: stretches,
      ends: [endJoint(stations[0], -1), endJoint(stations.at(-1), 1)],
      solids: own.solid ? stretches : [],
      treads: own.walked ? stretches : [],
    };
  },
);
