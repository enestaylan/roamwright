/**
 * Tables for pool, snooker and three-cushion billiards. The break is played along x.
 * Width and depth include the wooden rails. Height is measured to the cloth.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
 * import { billiardBed, billiardBalls, cueStick } from 'roamwright/geometry/props/billiards.js';
 *
 * buildThing(new GeometryBuilder(), 'poolTable', { felt: 0x286653, shots: [[-0.5, 0, 0], [0.34, 0.22, 8]] });
 * buildThing(new GeometryBuilder(), 'snookerTable', { cue: null });
 * buildThing(new GeometryBuilder(), 'caromTable', { balls: null, wood: 0x583224 });
 * const into = new GeometryBuilder();
 * const { cloth, rest } = billiardBed(into, { pockets: false });
 * billiardBalls(into, { at: cloth.at, game: 'carom' });
 * cueStick(into, { at: rest.at, long: 1.32 });
 * ```
 *
 * @level part
 * @need a billiard table with pockets, cushions, a cue and balls set up for a break
 * @module
 */
import { Matrix4, Path, Shape, ShapeGeometry } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { playBall } from './ball-parts.js';
import { standAt, standing, within } from './craft.js';
import { metalBench } from './sheet-metal.js';
import { turned, turnedAt } from './turned.js';

/** Ball diameters in metres, by game. The top of a rack stands above the cushions. */
export const BALL_DIAMETER = { pool: 0.05715, snooker: 0.0525, carom: 0.0615 };

const EDGE = 0.15,
  MOUTH = 0.062,
  DEPTH = 0.12,
  SIDES = [-1, 1],
  TAU = Math.PI * 2,
  IVORY = 0xfff8db,
  YELLOW = 0xe9b631,
  RED = 0xb11e24,
  BLUE = 0x18478b,
  GREEN = 0x12764e,
  BLACK = 0x18141a,
  BROWN = 0x713729,
  PINK = 0xf28187,
  POOL = [YELLOW, BLUE, RED, 0x682782, 0xef721a, GREEN, BROWN, BLACK];

function slate(into, own, x, z, holes) {
  // The cloth spans a dark undertray. The leather cups go down into it, clear of the cushions.
  const across = x - 0.055,
    along = z - 0.055,
    outline = new Shape().moveTo(-across, -along).lineTo(across, -along).lineTo(across, along).lineTo(-across, along).closePath(),
    segments = [12, 8, 6][own.detail];
  for (const [px, pz] of holes) outline.holes.push(new Path().absarc(px, -pz, MOUTH, 0, TAU, true));
  within(into, 'cloth', own, builder => {
    const sheet = new ShapeGeometry(outline, segments);
    builder.add(sheet, C(own.felt), new Matrix4().makeRotationX(-Math.PI / 2));
    sheet.dispose();
    for (const [px, pz] of holes)
      turned(
        builder,
        [
          [MOUTH, 0],
          [MOUTH - 0.004, -0.009],
          [MOUTH - 0.006, -0.068, 0.32],
          [0, -0.068, 0.12],
        ],
        { at: [px, 0, pz], sides: 2 * segments },
        C(own.leather),
      );
  });
  within(into, 'wood', own, builder => {
    const { casing } = metalBench(builder, own, own.wood);
    casing([-x, -DEPTH, -z], [x, -0.074, z], { ease: 0.018 });
    for (const side of SIDES) {
      const end = side * (x - 0.023),
        front = side * (z - 0.023);
      casing([-x, -0.074, front - 0.023], [x, 0, front + 0.023]);
      casing([end - 0.023, -0.074, -z + 0.046], [end + 0.023, 0, z - 0.046]);
    }
  });
}

// A continuous cushion for carom, two short ones along either side for pocket billiards.
function surrounds(into, own, x, z) {
  const gap = own.pockets ? MOUTH + 0.008 : 0,
    rail = EDGE - 0.048,
    short = own.pockets ? EDGE + gap : EDGE;
  for (const side of SIDES) {
    const strips = (builder, color, cushion) => {
      const { casing } = metalBench(builder, own, color),
        start = cushion ? EDGE : rail,
        stop = cushion ? rail : 0,
        limit = x - (cushion ? short : rail),
        length = cushion ? z - short : z,
        ease = cushion ? 0.014 : 0.009,
        // Sink the inside edge just below the cloth, so there is no second face in its plane.
        low = cushion ? -0.009 : -0.013,
        near = half => (side > 0 ? half - start : stop - half),
        far = half => (side > 0 ? half - stop : start - half),
        strip = (from, to) => casing([from, low, near(z)], [to, 0.046, far(z)], { ease });
      if (cushion && gap) {
        strip(-limit, -gap);
        strip(gap, limit);
      } else strip(-limit, limit);
      casing([near(x), low, -length], [far(x), 0.046, length], { ease });
    };
    within(into, 'wood', own, builder => strips(builder, own.wood, false));
    within(into, 'cloth', own, builder => strips(builder, own.felt, true));
    if (!own.detail)
      within(into, 'polished', own, builder => {
        const sight = (px, pz) =>
          turned(
            builder,
            [
              [0.008, 0],
              [0.007, 0.002],
              [0, 0.002],
            ],
            { at: [px, 0.046, pz], sides: 8 },
            C(own.brass),
          );
        for (let i = -3; i <= 3; i++) {
          if (i) sight((i * (x - EDGE)) / 4, side * (z - rail / 2));
          if (Math.abs(i) < 2) sight(side * (x - rail / 2), (i * (z - EDGE)) / 2);
        }
      });
  }
}

/** The joint is at playing height, on the top of the legs. The six `holes` are absent on a pocketless table.
 * `cloth` gives the playable rectangle and `rest` a place on the cloth for a cue, along the near cushion. */
export const billiardBed = definePart(
  'billiardBed',
  {
    wide: [2.84, 2, 5, 'm'],
    deep: [1.57, 1, 3, 'm'],
    pockets: [true],
    wood: [0x553329],
    felt: [0x186043],
    leather: [0x231717],
    brass: [0xd6af72],
  },
  (into, own) => {
    const x = own.wide / 2,
      z = own.deep / 2,
      holes = own.pockets ? SIDES.flatMap(side => [-1, 0, 1].map(i => [i * (x - EDGE + 0.018), side * (z - EDGE + 0.018)])) : [];
    slate(into, own, x, z, holes);
    surrounds(into, own, x, z);
    return {
      holes: holes.map(([px, pz]) => standAt(own, [px, 0, pz], MOUTH * 2, MOUTH * 2)),
      cloth: standAt(own, [0, 0, 0], 2 * (x - EDGE), 2 * (z - EDGE)),
      rest: standAt(own, [-0.78, 0, z - EDGE - 0.084], 1.56, 0.04, { turn: Math.PI / 2 }),
    };
  },
);

/** A tapered cue, lying along +z, joint at the foot of the butt. The leather tip rests on the same plane. */
export const cueStick = definePart(
  'cueStick',
  {
    long: [1.46, 0.8, 1.55, 'm'],
    shaft: [0xdfb980],
    grip: [0x68201c],
    tip: [0x456478],
  },
  (into, own) => {
    const { long, grip, shaft, tip } = own,
      tilt = Math.acos(0.009 / long),
      axis = standing(0, 0.015, 0, 0, Math.PI - tilt);
    within(into, 'wood', own, builder => {
      const ring = long * 0.38,
        sides = own.detail ? 6 : 12;
      // prettier-ignore
      for (const [color, profile] of [
        [grip, [[0, 0], [0.015, 0], [0.0147, 0.018], [0.0114, ring]]],
        [IVORY, [[0.0114, ring], [0.0114, ring + 0.012]]],
        [shaft, [[0.0114, ring + 0.012], [0.006, long - 0.009]]],
        [tip, [[0.006, long - 0.009], [0.006, long - 0.002], [0, long]]],
      ]) turnedAt(builder, axis, profile, { sides }, C(color));
    });
    return { tip: standAt(own, [0, 0.006, long * Math.sin(tilt)]) };
  },
);

// Numbered from one. Opposite rear corners take one solid and one stripe, the eight the centre.
const BREAK = [1, 10, 3, 14, 8, 7, 2, 11, 6, 13, 9, 4, 15, 12, 5];

/** Balls on the cloth. `game` selects pool, snooker or carom. `spots` are points of contact, the cue ball first. */
export const billiardBalls = definePart(
  'billiardBalls',
  {
    game: ['pool'],
    colours: [POOL],
    shots: [null], // replace the break by [x, z, number] rows in metres from the middle, zero for the cue ball
    white: [IVORY],
    red: [RED],
    yellow: [YELLOW],
  },
  (into, own) => {
    const { game, white, red, yellow, colours } = own,
      span = own.fits?.wide ?? 2.54,
      snooker = game === 'snooker',
      diameter = BALL_DIAMETER[game],
      spots = [],
      put = (x, z, color, stripe = false) => {
        const joint = standAt(own, [x, 0, z], diameter, diameter);
        spots.push(joint);
        playBall(into, {
          at: joint.at,
          bone: own.bone,
          detail: own.detail,
          wide: diameter,
          of: 'polished',
          color,
          seams: 0,
          caps: stripe ? white : null,
        });
      };
    if (!diameter) throw new RangeError('Choose pool, snooker or carom');
    if (own.shots) {
      for (const [x, z, number] of own.shots)
        put(x, z, number ? colours[(number - 1) % colours.length] : white, game === 'pool' && number > 8);
      return { spots };
    }
    put(snooker ? -span * 0.33 : -span / 4, 0.052, white);
    if (game === 'carom') {
      put(-span / 4, -0.15, yellow);
      put(span / 4, 0, red);
    } else {
      if (snooker) {
        put(-span * 0.3, -0.18, GREEN);
        put(-span * 0.3, 0, BROWN);
        put(-span * 0.3, 0.18, yellow);
        put(0, 0, BLUE);
        put(span / 4 - diameter - 0.004, 0, PINK);
        put(span * 0.41, 0, BLACK);
      }
      let index = 0;
      for (let row = 0; row < 5; row++) {
        for (let i = 0; i <= row; i++) {
          const number = BREAK[index++];
          put(
            span / 4 + (row * diameter * Math.sqrt(3)) / 2,
            (i - row / 2) * diameter,
            snooker ? red : colours[(number - 1) % colours.length],
            !snooker && number > 8,
          );
        }
      }
    }
    return { spots };
  },
);
