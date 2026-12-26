/**
 * Bones: a long bone, one from a point to another, a cage of ribs on its spine, hips, the bones of an arm or a leg as they lie, a fish's barbed
 * spine. All lie on the ground, along x, the head to +x, as what is told of `skeleton` and `carcass` puts them together (remains-kinds.js).
 *
 * ```js
 * import { beastSkull } from 'roamwright/geometry/props/bone-parts.js';
 * import { ribcage } from 'roamwright/geometry/props/skeleton-parts.js';
 *
 * const { neck } = ribcage(into, { long: 1.1, wide: 0.6, ribs: 12 });
 * beastSkull(into, { at: neck.at, long: 0.5, horns: 0.35 });
 * ```
 *
 * @level part
 * @need a bone, a rib cage, a skeleton of my own
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { laidDown, limb, ringed } from './limb.js';

const BONE = 0xcabd9f;

/** One long bone along x, broad and cleft at both ends. Joints: `ends`. */
export const longBone = definePart(
  'longBone',
  {
    long: [0.44, 0.01, 40, 'm'],
    thick: [null, 0.002, 4, 'm'], // a fifteenth of its length, if not said
    knobs: [1.9, 1, 4], // how broad its ends are beside its shaft
    bends: [0.04, -1, 1],
    broken: [false], // one end snapped off
    bones: [BONE],
  },
  (into, own) => {
    const { long, knobs, bends, broken, bones, detail, seed } = own,
      thick = own.thick ?? long / 15,
      chance = mulberry32(seed),
      sides = [10, 7, 5][detail],
      shape = [[0, 0.35], [0.012, 0.8], [0.05, 1], [0.11, 0.72], [0.2, 0.12], [0.5, 0], [0.8, 0.12], ...(broken ? [[0.86, 0.1], [0.9, 0]] : [[0.89, 0.72], [0.95, 1], [0.988, 0.8], [1, 0.35]])], // prettier-ignore
      kept = detail > 1 ? shape.filter((_, i) => i % 2 === 0) : shape,
      color = dim(C(bones), 0.92 + 0.16 * chance());
    within(into, 'clay', own, builder => {
      const rings = kept.map(([share, knob], i) => {
        const r = (thick / 2) * lerp(1, knobs, knob),
          x = (share - 0.5) * long,
          y = (thick / 2) * knobs * 0.86 + bends * long * Math.sin(share * Math.PI);
        return Array.from({ length: sides }, (_, k) => {
          const a = (k / sides) * TAU,
            // two knuckles at each end with a groove between them
            cleft = 1 - 0.28 * knob * Math.cos(a) ** 6,
            jag = broken && i === kept.length - 1 ? (chance() - 0.5) * thick * 1.4 : 0;
          return [x + jag, y + Math.cos(a) * r * 0.86 * cleft, -Math.sin(a) * r, 0.86 + 0.14 * Math.cos(a) - 0.1 * knob * (1 - cleft) * 3];
        });
      });
      const shut = ring => {
        const heart = ring.reduce((sum, spot) => sum.map((value, k) => value + spot[k] / sides), [0, 0, 0]);
        return ring.map(() => [...heart, broken ? 0.4 : 0.8]);
      };
      ringed(builder, [shut(rings[0]), ...rings, shut(rings.at(-1))].reverse(), color);
    });
    return { ends: [-0.5, 0.5].map(end => standAt(own, [end * long, 0, 0])) };
  },
);

/**
 * One bone from a point to another: a skeleton that stands, or a thing put together from bones.
 *
 * @param {object} into As a part takes it: a builder, or a table of them.
 * @param {number[]} from `[x, y, z]` metres.
 * @param {number[]} to Its other end.
 * @param {object} [options] As `longBone` takes them, but `at` and `long`. And:
 * @param {number} [options.thick] Metres through its shaft; a fifteenth of its length, if not said.
 * @param {number} [options.knobs=1.9] How broad its ends are beside its shaft.
 * @param {number} [options.bends=0] How far it bends, a share of its length.
 * @param {number[]} [options.out=[0, 1, 0]] The way it bends.
 */
export function boneBetween(into, from, to, { out = [0, 1, 0], thick, knobs = 1.9, bends = 0, ...own }) {
  const along = new Vector3(...to).sub(new Vector3(...from)),
    long = along.length(),
    way = along.divideScalar(long),
    up = new Vector3(...out),
    side = new Vector3().crossVectors(way, up);
  if (side.lengthSq() < 1e-4) side.crossVectors(way, Math.abs(way.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0));
  side.normalize();
  up.crossVectors(side, way);
  const across = thick ?? long / 15,
    lifted = (across / 2) * knobs * 0.86, // a bone by itself lies on the ground: its middle is that far up
    at = new Matrix4().makeBasis(way, up, side).setPosition(...from.map((value, k) => (value + to[k]) / 2 - up.getComponent(k) * lifted));
  longBone(into, { ...own, at, long, thick: across, knobs, bends });
}

// A thin bent bone through points, flatter than it is broad.
function strip(write, points, wide, thick, color, sides = 5) {
  write(
    points.map(([x, y, z, tone = 1], i) => {
      const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]],
        way = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        long = Math.hypot(...way) || 1,
        [, wy, wz] = way.map(value => value / long),
        end = i === points.length - 1 ? 0.3 : 1;
      return Array.from({ length: sides }, (_, k) => {
        const turn = (k / sides) * TAU,
          [broad, deep] = [(Math.cos(turn) * wide * end) / 2, (Math.sin(turn) * thick * end) / 2];
        return [x + broad, Math.max(0, y - wz * deep), z + wy * deep, tone];
      });
    }),
    color,
  );
}

/**
 * A cage of ribs on its spine, along x, the neck to +x: lying on its back with the ribs standing up, or `rolled` over its spine to a side or onto
 * its breast. Joints: `neck` and `hips`, the ends of the spine; `shoulders`, two, turned out to the sides.
 */
export const ribcage = definePart(
  'ribcage',
  {
    long: [0.5, 0.02, 60, 'm'], // from the first rib to the last
    wide: [0.3, 0.02, 40, 'm'],
    high: [null, 0.01, 40, 'm'], // three quarters of that, if not said
    ribs: [11, 2, 40], // pairs
    spine: [0.24, 0, 3], // how far it goes on to the hips and to the neck, a share of its length
    rolled: [0, -3.2, 3.2, 'radians'],
    missing: [0.12, 0, 1], // the share of its ribs that is gone
    snapped: [0.2, 0, 1], // and that is broken off short
    thick: [null, 0.001, 2, 'm'], // of a rib
    bones: [BONE],
  },
  (into, own) => {
    const { long, wide, ribs, spine, rolled, missing, snapped, bones, detail, seed } = own,
      high = own.high ?? wide * 0.75,
      thick = own.thick ?? Math.max(long / ribs / 3.4, wide * 0.02),
      chance = mulberry32(seed),
      color = C(bones),
      [cos, sin] = [Math.cos(rolled), Math.sin(rolled)],
      back = thick * 1.7,
      lift = Math.max(0, Math.abs(sin) * wide * 0.5 + Math.max(0, -cos) * high),
      lay = (x, y, z, tone) => [x, Math.max(thick * 0.4, y * cos + z * sin + lift), z * cos - y * sin, tone],
      steps = [8, 5, 3][detail],
      reach = long * (0.5 + spine);
    laidDown(into, 'clay', own, write => {
      // the spine: a body and its spur to each joint of it
      const joints = Math.round((ribs * (1 + spine * 2) * 1.05) / (1 + detail * 0.5));
      for (let i = 0; i < joints; i++) {
        const x = lerp(-reach, reach, (i + 0.5) / joints) + (chance() - 0.5) * thick * 0.3,
          half = (reach / joints) * 0.82,
          tone = 0.86 + 0.18 * chance(),
          size = back * lerp(1.15, 0.8, (i + 0.5) / joints);
        write(
          [-1, -0.7, 0, 0.7, 1].map((at, r) =>
            Array.from({ length: detail ? 5 : 7 }, (_, k) => {
              const a = -(k / (detail ? 5 : 7)) * TAU,
                out = [0.35, 1, 0.8, 1, 0.35][r] * size;
              return lay(x + at * half, back * 0.6 + Math.cos(a) * out * 0.6, Math.sin(a) * out * 0.7, tone);
            }),
          ),
          color,
        );
      }
      for (let i = 0; i < ribs; i++)
        for (const side of [-1, 1]) {
          const [gone, short] = [chance(), chance()];
          if (gone < missing) continue;
          const share = i / (ribs - 1),
            // broadest a third of the way from the hips, narrow at the neck
            broad = Math.sin(lerp(0.75, 2.6, share)) ** 0.6,
            tall = Math.sin(lerp(0.95, 2.45, share)) ** 0.5,
            ends = short < snapped ? lerp(0.3, 0.75, chance()) : 0.94 - 0.18 * Math.abs(share - 0.5),
            lean = (chance() - 0.5) * 0.1,
            x = (share - 0.5) * long;
          strip(
            write,
            Array.from({ length: steps + 1 }, (_, k) => {
              const t = (k / steps) * ends,
                a = t * Math.PI * 0.94;
              return lay(
                x - Math.sin(t * 2.6) * long * 0.05 + lean * t * wide,
                back * 0.7 + ((1 - Math.cos(a)) / 2) * high * tall,
                (side * Math.sin(a) ** 0.72 * wide * broad) / 2,
                0.84 + 0.2 * t,
              );
            }),
            thick,
            thick * 0.5,
            color,
            detail ? 4 : 5,
          );
        }
    });
    // where a point of it comes to lie, on the ground
    const lies = (x, y, z, more) => {
        const [, , over] = lay(x, y, z);
        return standAt(own, [x, 0, over], undefined, undefined, more);
      },
      onSide = Math.abs(sin) > 0.7 ? Math.sign(sin) : 0; // then both of a pair reach out to the side its breast is on
    return {
      neck: lies(reach + wide * 0.3, back * 0.6, 0),
      hips: lies(-reach, back * 0.6, 0),
      shoulders: [-1, 1].map(side =>
        onSide
          ? lies(long * (0.42 + side * 0.05), high * 0.55, 0, { turn: onSide * (1.75 + side * 0.25) })
          : lies(long * 0.46, 0, side * wide * 0.52, { turn: -side * 1.9 }),
      ),
    };
  },
);

/** The hips of a skeleton that lies on its back, its spine to +x; `swung` turns both its legs to one side. Joints: `legs`, two, their x running down the leg. */
export const hipBones = definePart(
  'hipBones',
  { wide: [0.28, 0.02, 20, 'm'], swung: [0, -3.2, 3.2, 'radians'], bones: [BONE] },
  (into, own) => {
    const { wide, swung, bones, detail } = own,
      color = C(bones),
      thick = wide * 0.09;
    laidDown(into, 'clay', own, write => {
      for (const side of [-1, 1]) {
        // a blade that spreads out to the side, and the ring below it
        strip(write, [[0, 0.12, 0.08], [0.16, 0.2, 0.26], [0.2, 0.3, 0.42], [0.04, 0.3, 0.5], [-0.12, 0.2, 0.4]].map(([x, y, z]) => [x * wide, y * wide, side * z * wide]), wide * 0.2, thick, color, detail ? 4 : 6); // prettier-ignore
        strip(write, [[-0.08, 0.2, 0.4], [-0.26, 0.12, 0.34], [-0.36, 0.08, 0.2], [-0.24, 0.24, 0.03]].map(([x, y, z]) => [x * wide, y * wide, side * z * wide]), wide * 0.13, thick, color, detail ? 4 : 6); // prettier-ignore
      }
      strip(write, [[0.22, 0.1, 0], [0, 0.12, 0], [-0.2, 0.05, 0]].map(spot => spot.map(value => value * wide)), wide * 0.1, wide * 0.24, dim(color, 0.88), 6); // prettier-ignore
    });
    return {
      legs: [-1, 1].map(side =>
        standAt(own, [-wide * 0.14, 0, side * wide * 0.44], undefined, undefined, { turn: Math.PI + side * (swung ? 0.2 : 0.1) - swung }),
      ),
    };
  },
);

/** The bones of an arm or a leg as it lies, out along x from its joint: one, then a pair, then what is left of the hand or the foot. */
export const limbBones = definePart(
  'limbBones',
  {
    long: [0.72, 0.02, 40, 'm'], // without the hand
    thick: [null, 0.002, 4, 'm'],
    bent: [0.35, -2.8, 2.8, 'radians'], // at its elbow or knee, along the ground
    toes: [5, 0, 5], // 1 for a hoof
    hand: [0.17, 0, 6, 'm'],
    bones: [BONE],
  },
  (into, own) => {
    const { long, bent, toes, hand, bones, detail, seed } = own,
      thick = own.thick ?? long / 24,
      chance = mulberry32(seed),
      upper = long * 0.53,
      lower = long - upper,
      bend = bent * (0.6 + 0.8 * chance()),
      // the frame of a bone that starts `from`, turned by `turn` along the ground
      one = (from, turn, reach, across, more) =>
        longBone(into, {
          at: standAt(own, [from[0] + (Math.cos(turn) * reach) / 2, 0, from[1] - (Math.sin(turn) * reach) / 2], undefined, undefined, {
            turn,
          }).at,
          bone: own.bone,
          detail,
          seed: Math.floor(chance() * 1e9),
          long: reach * 0.97,
          thick: across,
          bones,
          ...more,
        });
    one([0, 0], 0, upper, thick);
    const knee = [upper, 0],
      wrist = [knee[0] + Math.cos(bend) * lower, knee[1] - Math.sin(bend) * lower],
      beside = side => [knee[0] + Math.sin(bend) * side * thick * 0.9, knee[1] + Math.cos(bend) * side * thick * 0.9];
    one(beside(-0.7), bend, lower, thick * 0.8);
    one(beside(0.8), bend + 0.03, lower * 0.96, thick * 0.55);
    if (toes && detail < 2)
      for (let i = 0; i < toes; i++) {
        const turn = bend + (i - (toes - 1) / 2) * 0.17 + (chance() - 0.5) * 0.12,
          reach = hand * (toes === 1 ? 1 : 0.8 + 0.25 * Math.sin((i + 0.6) * 1.1)),
          start = [wrist[0] + Math.cos(turn) * hand * 0.12, wrist[1] - Math.sin(turn) * hand * 0.12];
        for (const [from, to] of toes === 1
          ? [[0, 1]]
          : [
              [0, 0.46],
              [0.5, 0.78],
              [0.8, 1],
            ].slice(0, detail ? 1 : 3))
          // prettier-ignore
          one(
            [start[0] + Math.cos(turn) * from * reach, start[1] - Math.sin(turn) * from * reach],
            turn,
            (to - from) * reach,
            toes === 1 ? thick * 1.4 : hand * 0.05,
            { detail: 2 },
          );
      }
    return { end: standAt(own, [wrist[0], 0, wrist[1]], undefined, undefined, { turn: bend }) };
  },
);

/**
 * A spine with a row of barbs that lean back from its point: a fish's, a ray's sting, a great thorn, a beast's ridged tail curled on the ground. Its root is at the joint and its point
 * to +x. Joints: `root`, `tip`.
 */
export const barbedSpine = definePart(
  'barbedSpine',
  {
    long: [0.13, 0.005, 30, 'm'],
    thick: [null, 0.0005, 3, 'm'], // at its root; a twentieth of its length, if not said
    barbs: [5, 0, 60], // in each row
    rows: [1, 1, 2], // one along its back, or one to either side
    barb: [0.13, 0.01, 1], // how long each is, a share of its length
    bows: [0.05, -1, 1], // how far its middle stands up out of the straight line, a share of its length
    curls: [0, -12, 12, 'radians'], // how far round it has curled on the ground by its point, as a beast's tail does; under nought the other way
    bones: [BONE],
  },
  (into, own) => {
    const { long, barbs, rows, barb, bows, curls, detail, seed } = own,
      thick = own.thick ?? long / 20,
      chance = mulberry32(seed),
      color = C(own.bones),
      // the ways along it, up and to its side, in each place
      ahead = share => [Math.cos(curls * share), Math.sin(curls * share)],
      at = share => {
        const [along, aside] = curls ? [Math.sin(curls * share) / curls, (1 - Math.cos(curls * share)) / curls] : [share, 0];
        return [long * along, bows * long * 4 * share * (1 - share), long * aside];
      };
    within(into, 'stone', own, builder => {
      const steps = Math.max(detail ? 2 : 6, Math.ceil(Math.abs(curls) * (detail ? 3 : 5)));
      limb(builder, Array.from({ length: steps + 1 }, (_, i) => at(i / steps)), { thick, tip: 0.1, sides: detail ? 4 : 6, chance }, color); // prettier-ignore
      for (let row = 0; row < rows; row++)
        for (let i = 0; i < barbs; i++) {
          const share = 0.16 + (0.72 * (i + 0.3 * chance())) / barbs,
            [x, y, z] = at(share),
            [cos, sin] = ahead(share),
            reach = barb * long * (1.1 - 0.5 * share),
            [over, out] = rows === 1 ? [0.62, 0] : [0, row ? -0.62 : 0.62],
            spot = (back, high) => [x - back * cos - out * high * sin, y + over * high, z - back * sin + out * high * cos];
          limb(
            builder,
            [spot(0, 0), spot(reach * 0.36, reach * 0.55), spot(reach * 0.86, reach)],
            { thick: thick * 0.6, tip: 0.08, sides: detail ? 3 : 4, chance },
            color,
          );
        }
    });
    return { root: standAt(own, [0, 0, 0]), tip: standAt(own, at(1), undefined, undefined, { turn: -curls }) };
  },
);
