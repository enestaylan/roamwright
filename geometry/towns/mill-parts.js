/**
 * What the wind and the water turn: the sails of a windmill, on a shaft that stands out of a roof or a wall, and the wheel of a watermill, on one that
 * stands out over its stream. Parts of a house as any other (house-parts.js); a kind that says in `moves` that they turn has them turned by
 * `createHouseMovers`. `MILLS` (mill-kinds.js) has mills made with them. Worker-safe.
 *
 * ```js
 * import { HOUSES } from 'roamwright/geometry/towns/house-kinds.js';
 * import { millSail, windTurned } from 'roamwright/geometry/towns/mill-parts.js';
 * import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
 *
 * const sails = { part: millSail, on: 'roof.axle', long: 5 };
 * defineKind('house', 'towerMill', { title: 'Tower mill', recipe: { ...HOUSES.round.recipe, sails }, moves: { sails: windTurned() } });
 * ```
 *
 * @level part
 * @need the sails of a windmill, or the wheel of a watermill
 * @module
 */
import { Matrix4 } from 'three';
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart, inFrame, jointAt } from '../builder/assemble.js';
import { paint } from '../builder/stuff.js';

const BAR_GAP = 0.42, // metres between the bars that a sail's cloth lies on
  SHAFT_BACK = 1.6, // metres the shaft goes back into the house
  WEATHER = [0.38, 0.12], // radians a sail is twisted out of the plane it turns in, at its heel and at its tip
  BELLY = 0.06; // of a sail's breadth that its cloth is blown back

/**
 * Turned by the wind: a movement for a kind's `moves`.
 *
 * @param {number} [rate=0.16] Radians for each metre of wind that has gone by.
 * @returns {(air: import('./house-kinds.js').Air) => number} How far it has turned.
 */
export const windTurned =
  (rate = 0.16) =>
  ({ run, phase }) =>
    phase + run * rate;

/**
 * Turned by the stream under it, its rim as fast as the water: a movement for a kind's `moves`.
 *
 * @param {import('./house-kinds.js').Air} air The metres of `water` that have gone by, and the wheel's own `phase`, radians.
 * @param {{ high: number }} place How high the wheel is, metres.
 * @returns {number} How far it has turned.
 */
export const waterTurned = ({ water, phase }, { high }) => phase + (water * 2) / high;

// The bars of one sail and the cloth on them, from the heel to the tip: along +y, the wind on its front, so that it is driven
// towards -x with its narrow side ahead.
function oneSail(into, { long, wide, wood, cloth, furled }) {
  const heel = long * 0.16, // bare spar next to the hub
    lead = wide * 0.2,
    trail = wide - lead,
    bars = Math.max(3, Math.round((long - heel) / BAR_GAP)),
    twist = k => WEATHER[0] + (WEATHER[1] - WEATHER[0]) * k,
    // a place on the sail: `k` from heel to tip, `x` across, `out` in front of its plane
    at = (k, x, out = 0) => {
      const a = twist(k);
      return [x * Math.cos(a) + out * Math.sin(a), heel + (long - heel) * k, out * Math.cos(a) - x * Math.sin(a)];
    };
  into.wood.box(0, 0, 0, 0.2, long * 0.55, 0.2, wood);
  into.wood.box(0, long * 0.55, 0, 0.14, long * 0.45, 0.14, wood);
  for (let i = 0; i <= bars; i++) {
    const [x, y, z] = at(i / bars, (trail - lead) / 2, 0.09);
    into.wood.box(x, y - 0.025, z, wide, 0.05, 0.05, wood, twist(i / bars));
  }
  const rails = 6; // pieces of each rail, which follows the twist
  for (const side of [trail, trail / 2, -lead])
    for (let i = 0; i < rails; i++) {
      const [x, y, z] = at((i + 0.5) / rails, side, 0.09),
        high = (long - heel) / rails;
      into.wood.box(x, y - high / 2, z, 0.05, high + 0.02, 0.05, dim(wood, 0.92), twist((i + 0.5) / rails));
    }
  // the cloth, over the trailing side from the tip down as far as it is spread, pressed in between its edges
  const from = furled,
    rows = 8,
    columns = 4,
    point = (i, j) => {
      const k = from + ((1 - from) * i) / rows,
        across = j / columns,
        blown = Math.sin(Math.PI * across) * BELLY * trail;
      return at(k, trail * across, 0.21 - blown);
    },
    corner = (i, j) => {
      const [ax, ay, az] = point(Math.max(0, i - 1), j),
        [bx, by, bz] = point(Math.min(rows, i + 1), j),
        [cx, cy, cz] = point(i, Math.max(0, j - 1)),
        [dx, dy, dz] = point(i, Math.min(columns, j + 1)),
        [ux, uy, uz, vx, vy, vz] = [bx - ax, by - ay, bz - az, dx - cx, dy - cy, dz - cz],
        n = [vy * uz - vz * uy, vz * ux - vx * uz, vx * uy - vy * ux],
        size = Math.hypot(...n),
        shade = 0.9 + 0.1 * Math.cos(j * 2.4);
      into.cloth.raw(...point(i, j), n[0] / size, n[1] / size, n[2] / size, ...cloth.map(c => c * shade));
    };
  if (from < 1)
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < columns; j++)
        for (const [di, dj] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) corner(i + di, j + dj); // prettier-ignore
}

/** Sails on a shaft that points out of the house, to turn about it. */
export const millSail = definePart(
  'millSail',
  {
    count: [4, 2, 12, 'sails'],
    long: [6, 1, 30, 'm'], // from the shaft to the tip
    wide: [null, 0.3, 8, 'm'], // null: a quarter of the length
    shaft: [1.1, 0.2, 10, 'm'], // how far it stands out of the joint
    rest: [0.4, -7, 7, 'radians'], // how they stand when nothing turns them
    furled: [null, 0, 1, 'share'], // how much of the cloth is taken in; null, a little, each mill its own
    cloth: [0xd8ccb0],
    wood: [0x5a4632],
  },
  (into, own) => {
    const { count, long, shaft, rest } = own,
      wide = own.wide ?? long / 4,
      wood = paint(into, own.wood),
      cloth = paint(into, own.cloth),
      furled = own.furled ?? mulberry32(own.seed)() * 0.3,
      place = own.at ?? new Matrix4(),
      hub = { ...own, at: place.clone().multiply(new Matrix4().makeTranslation(0, 0, shaft)) };
    if (own.detail === 2 && into.far) {
      inFrame(into, hub, () => {
        for (let i = 0; i < count; i++)
          into.far.add('box', { wide: wide * 0.8, high: long, deep: 0.12, color: cloth, roll: rest + (i * TAU) / count });
      });
      return { tip: jointAt(own, shaft + 0.2) };
    }
    inFrame(into, own, () => {
      into.wood.box(0, -0.19, (shaft - SHAFT_BACK) / 2, 0.38, 0.38, shaft + SHAFT_BACK, wood);
      into.stone.box(0, -0.27, shaft, 0.54, 0.54, 0.5, dim(wood, 0.45)); // the iron poll that the sails are wedged into
    });
    for (let i = 0; i < count; i++) {
      const turned = new Matrix4().makeRotationZ(rest + (i * TAU) / count);
      inFrame(into, { at: hub.at.clone().multiply(turned) }, () => oneSail(into, { long, wide, wood, cloth, furled }));
    }
    return { tip: jointAt(own, shaft + 0.25) };
  },
);

/**
 * What bears the shaft of a watermill's wheel: a block of stone in the wall, at such a height that a wheel `high` metres high dips `dips` metres under where the house stands.
 * Joint: `axle`, which tells the wheel on it how high to be.
 */
export const wheelBearing = definePart(
  'wheelBearing',
  { high: [4, 0.8, 24, 'm'], dips: [0.5, -20, 6, 'm'], stone: [0x8a8478] },
  (into, own) => {
    const up = own.high / 2 - own.dips,
      place = (own.at ?? new Matrix4()).clone().multiply(new Matrix4().makeTranslation(0, up, 0));
    inFrame(into, { at: place }, () => into.stone.box(0, -0.62, 0.05, 0.9, 0.44, 0.5, paint(into, own.stone)));
    return { axle: jointAt({ ...own, at: place }, 0, own.high, own.high) };
  },
);

/**
 * The wheel of a watermill on a shaft that points out of the house, to turn about it: two rings on their arms, and between them boards that dip into the stream, or with `buckets` troughs
 * that the water falls into from above. On a `wheelBearing` it is as high as that asks.
 */
export const waterWheel = definePart(
  'waterWheel',
  {
    high: [null, 0.8, 24, 'm'], // 4 where nothing asks
    wide: [0.9, 0.2, 6, 'm'],
    paddles: [null, 6, 96],
    buckets: [false],
    shaft: [0.35, 0.05, 4, 'm'], // from the wall to the wheel
    wood: [0x4e4030],
  },
  (into, own) => {
    const { wide, shaft, buckets, detail } = own,
      high = own.high ?? own.fits?.deep ?? 4,
      radius = high / 2,
      count = own.paddles ?? Math.max(10, Math.round(high * 5)),
      wood = paint(into, own.wood),
      wet = dim(wood, 0.72),
      place = own.at ?? new Matrix4(),
      random = mulberry32(own.seed);
    if (detail === 2 && into.far) {
      inFrame(into, own, () =>
        into.far.add('box', { y: -radius * 0.9, z: shaft + wide / 2, wide: high * 0.9, high: high * 0.9, deep: wide, color: wood }),
      );
      return { hub: jointAt(own, shaft + wide) };
    }
    const turned = angle => ({ at: place.clone().multiply(new Matrix4().makeRotationZ(angle)) }),
      deep = Math.min(radius * 0.32, 0.55);
    inFrame(into, own, () => {
      into.wood.box(0, -0.18, (shaft + wide - SHAFT_BACK) / 2, 0.36, 0.36, shaft + wide + SHAFT_BACK, dim(wood, 0.9));
      for (const z of [shaft, shaft + wide]) into.stone.box(0, -0.23, z, 0.46, 0.46, 0.1, dim(wood, 0.45)); // iron bands
    });
    for (let i = 0; i < count; i++) {
      const long = (TAU * radius) / count;
      inFrame(into, turned((i * TAU) / count), () => {
        const tone = dim(wet, 0.9 + random() * 0.2);
        for (const z of [shaft, shaft + wide]) into.wood.box(0, radius - deep, z, long + 0.03, deep * 0.55, 0.07, dim(tone, 1.15)); // the two rings
        if (buckets) into.wood.box(long * 0.16, radius - deep, shaft + wide / 2, 0.04, deep, wide - 0.06, tone, 0, 0, -0.62);
        else into.wood.box(0, radius - deep * 0.95, shaft + wide / 2, 0.05, deep * 1.05, wide - 0.06, tone);
        if (buckets) into.wood.box(0, radius - deep, shaft + wide / 2, long + 0.02, 0.05, wide - 0.06, tone); // and the boards under them
      });
    }
    for (let i = 0; i < 6; i++)
      inFrame(into, turned((i * TAU) / 6), () => {
        for (const z of [shaft, shaft + wide]) into.wood.box(0, 0, z, 0.16, radius - deep * 0.5, 0.1, wood);
      });
    return { hub: jointAt(own, shaft + wide) };
  },
);
