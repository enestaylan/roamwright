/**
 * What people of today hold as they go, made to be held (motion/crowds/held-things.js): a paper cup, an umbrella up or furled, a stick, a child's carriage,
 * a dog's lead, a waiter's tray, a lute with a long neck, a fishing rod. What goes with a hand is made in the hand that hangs at the side, what stands by itself about its own origin on the bone for that.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { dim } from '../../math/numbers/color.js';
import { lerp, TAU } from '../../math/numbers/scalar.js';
import { gripOf } from '../../motion/people/arm-to-place.js';
import { FOREARM, HAND_L, HAND_R, SHOULDERS, UPPER_ARM } from '../bodies/figure-bones.js';
import { THING, THING_GRIPS, THING_SIZES } from '../../motion/crowds/held-things.js';
import { loft } from './figure-sculpt.js';
import { C, TRS, stick } from '../builder/primitives.js';

// Where what a hanging hand closes on is: how far in from the shoulder's joint, and how high.
const grippedAt = thing => {
  const { in: inward, down } = gripOf(THING_GRIPS[thing]);
  return [inward, SHOULDERS - UPPER_ARM - FOREARM - down];
};
const STEEL = C(0x8d9194),
  RUBBER = C(0x1b1c1e),
  WOOD = C(0x4a2f1c),
  PAPER = C(0xe9e4d8),
  SLEEVE = C(0x8a6a48),
  FLESH = C(0xd2a184),
  FLUSHED = C(0xd59a80),
  LIPS = C(0xb56f63),
  LASHES = C(0x3a2a22),
  BONNET = C(0xe6dcc0),
  LID = C(0x2a2622),
  TEA = C(0x8c2f12),
  SPRUCE = C(0xc89a62),
  CORK = C(0x2a2724),
  NYLON = C(0xb9c4c8);
const LUTE = { long: 0.36, wide: 0.23, deep: 0.19, neck: 0.72, head: 0.15 }; // metres
const CUP = { high: 0.112, top: 0.041, foot: 0.029, held: 0.05 },
  CANOPY = { over: 0.86, wide: 0.53, deep: 0.2, ribs: 8 }, // how far over the hand it ends, its half breadth and depth, metres
  FURLED = { long: 0.58, wide: 0.03 },
  PRAM = { half: 0.19, long: 0.36, middle: 0.52, low: 0.52, high: 0.76, wheel: [0.145, 0.105], axle: [0.24, 0.86], track: 0.25 };

// The way into the right fist whose forearm is level: up is through the fist and ahead along the fingers.
const inFist = (thing, sx) => {
  const [inward, high] = grippedAt(thing);
  return new THREE.Matrix4().makeTranslation(sx - inward, high, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
};

// A cloth between rows of points, seen from both sides.
function cloth(made, rows, colour, inside = dim(colour, 0.6)) {
  const wide = rows[0].length,
    position = rows.flat(2);
  for (const turned of [false, true]) {
    const index = [];
    for (let i = 0; i + 1 < rows.length; i++)
      for (let j = 0; j + 1 < wide; j++) {
        const [a, b, c, d] = [i * wide + j, i * wide + j + 1, (i + 1) * wide + j, (i + 1) * wide + j + 1];
        index.push(...(turned ? [a, b, c, b, d, c] : [a, c, b, b, c, d]));
      }
    const sheet = new THREE.BufferGeometry();
    sheet.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    sheet.setIndex(index);
    sheet.computeVertexNormals();
    made.add(sheet, turned ? inside : colour, new THREE.Matrix4());
  }
}

// A baby's head on its pillow, asleep, in a knitted bonnet: it looks up and a little toward its feet.
function asleep(made, shapes, [x, y, z], low, knit) {
  const [up, on] = [0.82, 0.57], // the way its face looks
    from = (far, side, above) => [x + side, y + up * far + on * above, z + on * far - up * above];
  made.tv = 0;
  made.add(shapes.sph, PAPER, TRS(x, y - 0.045, z - 0.03, 0.24, 0.05, 0.17));
  made.add(shapes.sph, FLESH, TRS(...from(0.004, 0, 0), 0.112, 0.118, 0.122));
  if (!low) {
    for (const side of [-1, 1]) {
      made.add(shapes.sph, FLUSHED, TRS(...from(0.031, side * 0.022, -0.019), 0.046, 0.044, 0.046));
      made.add(shapes.sph, LASHES, TRS(...from(0.0565, side * 0.021, 0.006), 0.021, 0.005, 0.0035));
    }
    made.add(shapes.sph, FLUSHED, TRS(...from(0.06, 0, -0.008), 0.015, 0.014, 0.016));
    made.add(shapes.sph, LIPS, TRS(...from(0.056, 0, -0.027), 0.02, 0.008, 0.009));
  }
  made.tv = knit;
  made.add(shapes.sph, BONNET, TRS(...from(-0.016, 0, 0.016), 0.134, 0.134, 0.138));
}

const placed = (into, points) => points.map(([x, y, z]) => new THREE.Vector3(x, y, z).applyMatrix4(into).toArray());
const rod = (made, into, from, to, radius, colour) => stick(made, ...placed(into, [from, to]), radius, colour);

// A tube bent through points.
function bent(made, points, radius, colour) {
  for (let i = 1; i < points.length; i++) stick(made, points[i - 1], points[i], radius, colour);
}

function wheel(made, low, x, z, radius) {
  const tyre = new THREE.TorusGeometry(radius - 0.012, 0.012, low ? 4 : 8, low ? 12 : 28),
    upright = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x, radius, z);
  made.add(tyre, RUBBER, upright);
  if (low) return;
  made.add(new THREE.TorusGeometry(radius - 0.026, 0.004, 5, 24), STEEL, upright);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU;
    stick(made, [x, radius, z], [x, radius + Math.sin(a) * (radius - 0.024), z + Math.cos(a) * (radius - 0.024)], 0.003, STEEL);
  }
  stick(made, [x - 0.014, radius, z], [x + 0.014, radius, z], 0.013, STEEL);
}

/** The things, for `carriedToday` (carried-today.js): each is given the kit, half the breadth of the shoulders and its colour. */
export const HELD_TODAY = {
  /** A paper cup with a lid and a sleeve, in the right hand. */
  cup({ made, low }, sx) {
    const into = inFist('cup', sx),
      { high, top, foot, held } = CUP,
      sides = low ? 8 : 24;
    const wall = (from, to, out, colour) => {
      const at = y => lerp(foot, top, y / high) + out;
      made.add(
        new THREE.CylinderGeometry(at(to), at(from), to - from, sides),
        colour,
        into.clone().multiply(TRS(0, (from + to) / 2 - held, 0)),
      );
    };
    made.bone = HAND_R;
    wall(0, high, 0, PAPER);
    if (!low) {
      wall(0.032, 0.078, 0.0012, SLEEVE);
      wall(high - 0.004, high + 0.004, 0.003, LID);
      made.add(new THREE.CylinderGeometry(top * 0.8, top * 0.92, 0.008, sides), LID, into.clone().multiply(TRS(0, high + 0.008 - held, 0)));
    }
    made.bone = 0;
  },
  /** An umbrella held up over the head, on a bone of its own that opens and closes it. */
  umbrella({ made, low, canvas }, _sx, colour) {
    const into = new THREE.Matrix4(),
      { over, wide, deep, ribs } = CANOPY,
      parts = low ? 1 : 4, // between two ribs
      rings = low ? 2 : 6,
      rows = [];
    made.bone = THING;
    rod(made, into, [0, -0.1, 0], [0, 0.05, 0], 0.013, WOOD);
    rod(made, into, [0, 0.05, 0], [0, over + 0.035, 0], 0.0055, STEEL);
    const round = (a, t, sunk) => {
      // drawn taut from rib to rib, the cloth goes in between them, and most at its edge
      const between = Math.sin(((a / TAU) * ribs * Math.PI) % Math.PI) ** 2,
        r = wide * Math.sin(t * 1.25) * 1.054 * (1 - 0.075 * between * t * t);
      return [Math.sin(a) * r, over - deep * t ** 1.9 + 0.022 * between * t * t - sunk, Math.cos(a) * r];
    };
    for (let i = 0; i <= rings; i++)
      rows.push(
        placed(
          into,
          Array.from({ length: ribs * parts + 1 }, (_, j) => round((j / (ribs * parts)) * TAU, 0.02 + (0.98 * i) / rings, 0)),
        ),
      );
    made.tv = canvas;
    cloth(made, rows, colour);
    made.tv = 0;
    if (!low)
      for (let k = 0; k < ribs; k++) {
        const a = (k / ribs) * TAU;
        bent(
          made,
          placed(
            into,
            [0.05, 0.5, 1].map(t => round(a, t, 0.004)),
          ),
          0.0022,
          STEEL,
        );
        rod(made, into, [0, over - 0.3, 0], round(a, 0.52, 0.006), 0.0018, STEEL);
      }
    made.bone = 0;
  },
  /** An umbrella furled and strapped, hanging by its crook from the left hand. */
  'furled umbrella'({ made, low, canvas }, sx, colour) {
    const [inward, gripped] = grippedAt('furled umbrella'),
      x = -(sx - inward),
      { long, wide } = FURLED,
      top = gripped - 0.03;
    made.bone = HAND_L;
    // the crook lies in the fingers, the shaft goes down behind them
    const turns = low ? 3 : 8,
      crook = Array.from({ length: turns + 1 }, (_, i) => {
        const a = lerp(-0.15, 1, i / turns) * Math.PI;
        return [x, gripped - 0.034 + Math.sin(a) * 0.034, Math.cos(a) * 0.034];
      });
    bent(made, [...crook, [x, top - 0.07, -0.034]], 0.0085, WOOD);
    made.tv = canvas;
    const ring = (y, r, shade) => [y, r, r, 0, 0, shade, HAND_L];
    loft(
      made,
      x,
      0,
      -0.034,
      [
        ring(top - 0.05, 0.008, dim(colour, 0.7)),
        ring(top - 0.075, wide * 0.7, colour),
        ring(top - 0.2, wide, colour),
        ring(top - 0.21, wide * 0.9, dim(colour, 0.6)),
        ring(top - 0.23, wide * 0.98, colour),
        ring(top - long + 0.08, wide * 0.55, colour),
        ring(top - long + 0.05, 0.007, STEEL),
        ring(top - long, 0.004, STEEL),
      ],
      low ? 5 : 16,
      low ? {} : { fold: (_v, a) => 1 + 0.13 * Math.sin(a * 8) },
    );
    made.tv = 0;
    made.bone = 0;
  },
  /** A stick with a crooked handle: its origin in the hand, its foot straight under it. */
  stick({ made, low }, _sx, colour) {
    const long = THING_SIZES.stick;
    made.bone = THING;
    stick(made, [0, 0, 0.024], [0, -long + 0.02, 0], 0.0105, colour);
    bent(
      made,
      low
        ? [
            [0, 0.002, 0.03],
            [0, 0.002, -0.07],
          ]
        : [
            [0, -0.012, 0.028],
            [0, 0, 0.02],
            [0, 0.003, 0],
            [0, 0.002, -0.03],
            [0, -0.006, -0.06],
            [0, -0.016, -0.078],
          ],
      0.0118,
      colour,
    );
    stick(made, [0, -long + 0.03, 0], [0, -long, 0], 0.0135, RUBBER);
    made.bone = 0;
  },
  /** A child's carriage pushed by its bar, a blanket over who lies in it: its origin on the ground under the bar. */
  pram({ made, shapes, low, canvas, knit }, _sx, colour) {
    const { half, long, middle, low: foot, high, wheel: radii, axle, track } = PRAM,
      { bar } = THING_SIZES,
      frame = dim(STEEL, 0.55);
    made.bone = THING;
    stick(made, [-half - 0.02, bar.high, 0], [half + 0.02, bar.high, 0], 0.0135, RUBBER);
    for (const side of [-1, 1]) {
      const x = side * (half + 0.02);
      bent(
        made,
        [
          [x, bar.high, 0],
          [x, bar.high - 0.05, 0.03],
          [x, 0.44, 0.44],
          [side * track, radii[1], axle[1]],
        ],
        0.0095,
        frame,
      );
      stick(made, [x, 0.52, 0.38], [side * track, radii[0], axle[0]], 0.0095, frame);
      radii.forEach((radius, i) => wheel(made, low, side * (track + 0.02), axle[i], radius));
    }
    radii.forEach((radius, i) => stick(made, [-track, radius, axle[i]], [track, radius, axle[i]], 0.007, frame));
    made.tv = canvas;
    const squared = (_v, a) => (Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5) ** -0.2,
      ring = (y, kx, kz, shade) => [y, half * kx, long * kz, 0, 0, shade, THING],
      dark = dim(colour, 0.35);
    loft(
      made,
      0,
      0,
      middle,
      [
        ring(foot, 0.01, 0.01, dim(colour, 0.6)),
        ring(foot, 0.72, 0.78, dim(colour, 0.7)),
        ring(foot + 0.03, 0.9, 0.92, colour),
        ring(high - 0.015, 1, 1, colour),
        ring(high, 1.02, 1.015, dim(colour, 0.8)),
        ring(high - 0.004, 0.93, 0.95, dark),
        ring(high - 0.05, 0.9, 0.93, dark),
        ring(high - 0.05, 0.01, 0.01, dark),
      ],
      low ? 8 : 28,
      { fold: squared },
    );
    // the hood over its near end: bows from side to side, each farther forward, the cloth drawn over them
    const bows = low ? 3 : 7,
      across = low ? 6 : 16;
    const hood = Array.from({ length: bows }, (_, i) => {
      const lean = lerp(-0.12, 1.75, i / (bows - 1)); // from lying back to standing over the middle
      return Array.from({ length: across + 1 }, (_i, j) => {
        const a = (j / across) * Math.PI,
          r = 0.3 * (1 - 0.03 * Math.abs(Math.sin(i * 2.2)));
        return [
          -Math.cos(a) * half * 1.03,
          high + 0.01 + Math.sin(a) ** 0.75 * Math.sin(lean) * r,
          middle - 0.06 - Math.sin(a) ** 0.75 * Math.cos(lean) * r,
        ];
      });
    });
    cloth(made, hood, colour, dark);
    made.tv = knit;
    // the blanket, its edge turned down
    made.add(shapes.sph, PAPER, TRS(0, high - 0.045, middle + 0.12, half * 1.72, 0.12, 0.42));
    made.add(shapes.sph, BONNET, TRS(0, high - 0.012, middle - 0.055, half * 1.5, 0.055, 0.085));
    asleep(made, shapes, [0, high - 0.004, middle - 0.155], low, knit);
    made.tv = 0;
    made.bone = 0;
  },
  /** A lead from the left hand: a loop about the fingers, and a line that hangs a little, one long, from the hand to its other end. */
  lead({ made, low }, _sx, colour) {
    const parts = low ? 2 : 8;
    made.bone = THING;
    bent(
      made,
      Array.from({ length: parts + 1 }, (_, i) => [0, -i / parts, -0.07 * Math.sin((i / parts) * Math.PI)]),
      0.0045,
      colour,
    );
    made.bone = 0;
  },
  /** A round tray with small glasses on it: its origin in its middle. */
  tray({ made, shapes, low }, _sx, colour) {
    made.bone = THING;
    made.add(shapes.cyl, colour, TRS(0, 0, 0, 0.34, 0.012, 0.34));
    for (let i = 0; i < (low ? 3 : 5); i++) {
      const [x, z] = [Math.sin(i * 2.5) * 0.1, Math.cos(i * 2.5) * (i ? 0.09 : 0.02)];
      made.add(shapes.cyl, i % 3 ? TEA : PAPER, TRS(x, 0.02, z, 0.042, 0.075, 0.042));
      if (!low) made.add(shapes.cyl, PAPER, TRS(x, 0.012, z, 0.08, 0.008, 0.08));
    }
    made.bone = 0;
  },
  /** A fishing rod: its origin where the right hand closes, its butt a hand below, its reel under it, its line straight down from the tip as it is held. */
  'fishing rod'({ made, low }, _sx, colour) {
    const { long, line } = THING_SIZES.rod,
      bow = at => [0, at * long, -0.1 * (at * long * 0.27) ** 2]; // it bends under its own weight
    made.bone = THING;
    stick(made, [0, -0.28, 0], [0, 0.5, 0], 0.013, CORK);
    if (low) stick(made, [0, 0.5, 0], bow(1), 0.005, colour);
    else {
      for (let i = 0; i < 6; i++) stick(made, bow(0.13 + i * 0.145), bow(0.13 + (i + 1) * 0.145), 0.0075 - i * 0.0011, colour);
      stick(made, [-0.028, 0.16, 0.05], [0.028, 0.16, 0.05], 0.03, STEEL);
      stick(made, [0.03, 0.16, 0.05], [0.075, 0.19, 0.06], 0.005, STEEL);
      const [x, y, z] = bow(1);
      stick(made, [x, y, z], [x, y - 0.47 * line, z + 0.88 * line], 0.0016, NYLON);
    }
    made.bone = 0;
  },
  /** A lute with a long neck, as a saz or a tanbur is: its origin in the middle of its bowl, its strings to the front, its neck straight up. */
  lute({ made, shapes, low }, _sx, colour) {
    const { long, wide, deep, neck, head } = LUTE,
      face = 0.045;
    made.bone = THING;
    made.add(shapes.sph, colour, TRS(0, 0, -0.035, wide, long, deep));
    made.add(shapes.sph, SPRUCE, TRS(0, 0, face - 0.012, wide * 0.97, long * 0.97, 0.05));
    stick(made, [0, long * 0.42, face], [0, neck, face], 0.0125, dim(colour, 0.6));
    stick(made, [0, neck, face], [0, neck + head, face - 0.03], 0.0145, dim(colour, 0.5));
    if (!low) {
      made.add(shapes.sph, dim(colour, 0.35), TRS(0, 0.02, face + 0.02, 0.045, 0.045, 0.012));
      stick(made, [-0.03, -long * 0.3, face + 0.025], [0.03, -long * 0.3, face + 0.025], 0.005, dim(colour, 0.4));
      for (const x of [-0.006, 0, 0.006]) stick(made, [x * 2, -long * 0.3, face + 0.03], [x, neck, face + 0.015], 0.0012, STEEL);
      for (let i = 0; i < 3; i++)
        for (const side of [-1, 1]) stick(made, [0, neck + 0.03 + i * 0.035, face], [side * 0.045, neck + 0.03 + i * 0.035, face], 0.0045, dim(colour, 0.4)); // prettier-ignore
    }
    made.bone = 0;
  },
};
