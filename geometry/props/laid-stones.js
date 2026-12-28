/**
 * What is laid out over the ground in a line: boulders that somebody rolled together into the body of a beast, with moss and cobbles between them;
 * a rough wall of them to break the wind; and a vein of paler stone that runs over bare rock. Each lies on the ground wherever that goes.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { dryWall, stoneLine, stoneVein } from 'roamwright/geometry/props/laid-stones.js';
 *
 * const into = new GeometryBuilder();
 * const points = Array.from({ length: 13 }, (_, i) => [0.5 * Math.sin(i * 0.8), -i / 2]);
 * stoneLine(into, { points, from: 0.04, to: 0.53, head: 0.9 }); // a serpent, its head at the far end
 * stoneVein(into, { points: [[-3, 1], [3, 2.6]] });
 * dryWall(into, { points: [[-3, 4], [0, 5], [3, 4]], high: 1.1 });
 * ```
 *
 * @level part
 * @need a figure or a line of boulders laid out on the ground: a stone serpent, an alignment, the edge of a plot; a rough wall against the wind; a vein of quartz over rock
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, standing, underOf, withinRock } from './craft.js';
import { limb } from './limb.js';
import { stone } from './rock-parts.js';

// The place so far along a line of `[x, z]`, and which way it runs there, radians from +z towards +x.
function runOf(points) {
  const far = [0];
  for (let i = 1; i < points.length; i++)
    far.push(far[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const long = far.at(-1);
  return {
    long,
    at(metres) {
      const i = Math.max(1, far.findIndex(each => each >= Math.min(metres, long) - 1e-9)), // prettier-ignore
        t = (metres - far[i - 1]) / (far[i] - far[i - 1] || 1),
        [[ax, az], [bx, bz]] = [points[i - 1], points[i]];
      return [lerp(ax, bx, t), lerp(az, bz, t), Math.atan2(bx - ax, bz - az)];
    },
  };
}

/**
 * Boulders side by side along a line, from small ones at its beginning to large ones at its end, and the last a head if one is told. Joints: `places`,
 * where each stands, as wide as it is.
 */
export const stoneLine = definePart(
  'stoneLine',
  {
    points: [[[0, 0], [0, -6]]], // prettier-ignore
    from: [0.3, 0.01, 10, 'm'], // how wide the first is
    to: [0.3, 0.01, 10, 'm'], // and the last before its head
    head: [0, 0, 20, 'm'], // how long that is, 0 for none
    apart: [0.9, 0.2, 40], // from one to the next, times their width
    high: [0.55, 0.05, 3], // times their width
    uneven: [0.12, 0, 0.8],
    stone: [0x9b9c78],
    moss: [0x69713c],
    mossy: [0.35, 0, 1],
    cobbles: [0, 0, 60], // how many small ones lie about each metre of it
    cobble: [[0x69713c, 0xb44d37]], // their colours, taken by chance
    small: [0.2, 0.02, 4, 'm'], // how wide the largest of them is
    flat: [0.4, 0.05, 1.5], // how high one stands, times its width
    spread: [0.6, 0, 20, 'm'], // how far to its sides they lie
    groundAt: [null], // the ground's height by place, `(x, z) => y`, in the frame the whole is built in: `at` counts for it; `true`, as its site knows it. Level if not said
  },
  (into, own) => {
    const { points, from, to, head, apart, high, uneven, cobbles, cobble, small, flat, spread, detail } = own,
      chance = mulberry32(own.seed),
      under = underOf(own, into),
      run = runOf(points),
      body = run.long - head * 0.6,
      places = [],
      lay = (x, z, yaw, told) => {
        const place = standing(x, under(x, z), z, yaw);
        stone(into, { at: own.at ? own.at.clone().multiply(place) : place, seed: (chance() * 1e6) | 0, detail, ...told });
      };
    for (let far = 0; far < body - 1e-6; ) {
      const wide = lerp(from, to, far / run.long) * (1 + (chance() - 0.5) * 2 * uneven),
        [x, z, yaw] = run.at(far + wide / 2);
      lay(x, z, yaw + (chance() - 0.5) * 0.6, {
        wide: wide * 1.12,
        deep: wide,
        high: wide * high,
        stone: own.stone,
        moss: own.moss,
        mossy: own.mossy,
      });
      places.push(standAt(own, [x, under(x, z), z], wide, wide));
      far += Math.max(0.02, wide * apart);
    }
    if (head) {
      const [x, z, yaw] = run.at(run.long - head / 2);
      lay(x, z, yaw + TAU / 4, { wide: head, deep: head * 0.78, high: head * 0.42, stone: own.stone, moss: own.moss, mossy: own.mossy });
      places.push(standAt(own, [x, under(x, z), z], head, head));
    }
    for (let i = 0; i < cobbles * run.long; i++) {
      const [cx, cz, yaw] = run.at(chance() * run.long),
        off = (chance() - 0.5) * 2 * spread,
        [x, z] = [cx + Math.cos(yaw) * off, cz - Math.sin(yaw) * off];
      const wide = small * (0.3 + 0.7 * chance());
      lay(x, z, chance() * TAU, {
        wide,
        high: wide * flat,
        stone: cobble[Math.floor(chance() * cobble.length)],
        made: 'field',
        detail: 2,
      });
    }
    return { places };
  },
);

/** A vein of paler stone along a line, standing a little out of the rock it runs over. No joints. */
export const stoneVein = definePart(
  'stoneVein',
  {
    points: [[[0, 0], [4, 0]]], // prettier-ignore
    thick: [0.07, 0.005, 5, 'm'],
    shows: [0.3, 0.02, 1], // how much of its thickness stands out
    strays: [0.12, 0, 10, 'm'],
    every: [0.36, 0.05, 20, 'm'], // between two of its bends
    stone: [0xad9f8a],
    groundAt: [null],
  },
  (into, own) => {
    const { points, thick, shows, strays, every } = own,
      chance = mulberry32(own.seed),
      under = underOf(own, into),
      run = runOf(points),
      many = Math.max(1, Math.round(run.long / every)),
      line = Array.from({ length: many + 1 }, (_, i) => {
        const [cx, cz, yaw] = run.at((i / many) * run.long),
          off = (chance() - 0.5) * 2 * strays,
          [x, z] = [cx + Math.cos(yaw) * off, cz - Math.sin(yaw) * off];
        return [x, under(x, z) + thick * (shows - 0.5), z];
      });
    withinRock(into, own, builder => limb(builder, line, { thick, tip: 0.4, sides: own.detail ? 4 : 6, chance }, C(own.stone)));
    return {};
  },
);

/** A rough wall of large stones, one on another without mortar, along a line. Its joint: `solids`, what stops a visitor along it. */
export const dryWall = definePart(
  'dryWall',
  {
    points: [[[-2, 0], [2, 0]]], // prettier-ignore
    high: [1.1, 0.1, 8, 'm'],
    thick: [0.9, 0.1, 8, 'm'],
    stones: [1.1, 0.08, 8, 'm'], // how long one is, about
    course: [0.3, 0.05, 4, 'm'], // how high
    uneven: [0.2, 0, 0.8],
    fallen: [0.12, 0, 1], // the share of its topmost course that is gone
    stone: [0x6e6664],
    mottled: [0.12, 0, 0.5],
    groundAt: [null],
  },
  (into, own) => {
    const { points, high, thick, stones, course, uneven, fallen, detail } = own,
      chance = mulberry32(own.seed),
      under = underOf(own, into),
      run = runOf(points),
      many = Math.max(1, Math.round(run.long / (stones * 0.86))),
      rows = Math.max(1, Math.round(high / course)),
      solids = [];
    for (let row = 0; row < rows; row++)
      for (let i = 0; i < many + (row % 2); i++) {
        if (row === rows - 1 && chance() < fallen) continue;
        const far = ((i + (row % 2 ? 0 : 0.5)) / many) * run.long,
          [x, z, yaw] = run.at(Math.min(run.long, Math.max(0, far + (chance() - 0.5) * stones * uneven))),
          off = (chance() - 0.5) * thick * 0.25,
          narrow = 1 - (0.25 * row) / rows,
          place = standing(
            x + Math.cos(yaw) * off,
            under(x, z) + row * course * 0.94,
            z - Math.sin(yaw) * off,
            yaw + TAU / 4 + (chance() - 0.5) * 0.4,
          );
        stone(into, {
          at: own.at ? own.at.clone().multiply(place) : place,
          wide: stones * (1 + (chance() - 0.5) * 2 * uneven),
          deep: thick * narrow * (1 + (chance() - 0.5) * 2 * uneven),
          high: course * 1.25,
          made: 'field',
          sunk: row ? 0.05 : 0.15,
          stone: own.stone,
          mottled: own.mottled,
          seed: (chance() * 1e6) | 0,
          detail,
        });
      }
    for (let i = 0; i < many; i++) {
      const [x, z, yaw] = run.at(((i + 0.5) / many) * run.long);
      solids.push(standAt(own, [x, under(x, z), z], thick, run.long / many, { turn: yaw }));
    }
    return { solids };
  },
);
