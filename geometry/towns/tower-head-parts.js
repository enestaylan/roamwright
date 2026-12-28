/**
 * What stands on a great round tower: a gallery thrust out on corbels, behind merlons, a plain parapet or an iron rail; a tall cone of lead or
 * copper sheets with standing seams, dormers and a finial; and a stair that climbs round the tower's foot to a door above the ground. Each
 * takes its breadth from what it stands on, or is told it. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { piercedDrum } from 'roamwright/geometry/towns/pierced-drum.js';
 * import { galleryRing, seamedCone, stairAround } from 'roamwright/geometry/towns/tower-head-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 4 });
 * const { top } = piercedDrum(into, { wide: 9, high: 14 });
 * const { floor } = galleryRing(into, { at: top.at, fits: top, out: 0.8 });
 * seamedCone(into, { at: floor.at, wide: 8, rise: 7, dormers: [{ up: 1.2, count: 4 }] });
 * stairAround(into, { round: 9, high: 3, from: 1.2, to: 0 }); // up to a door in its front
 * ```
 *
 * @level part
 * @need a gallery with battlements or a railing round the head of a tower
 * @need a tall pointed roof of lead or copper sheets with seams, dormers and a finial
 * @need a stair that winds round the foot of a tower or a silo to a door
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { paint } from '../builder/stuff.js';
import { revolveProfile } from '../shapes/lathed-vessel.js';
import { colorOf, uprightJoint } from './house-parts.js';
import { shaded, stoneOf } from './stonework-parts.js';

const PLAIN_LEAD = 0x767e83,
  WOOD = 0x6b5a48;

// A ring with sharp edges: its section as `[radius, up]`, once round, the outer side upward.
function hoop(builder, section, color, segments) {
  const profile = [...section, section[0]].flatMap((corner, i, all) => (i && i < all.length - 1 ? [corner, corner] : [corner]));
  revolveProfile(builder, profile, { segments, color });
}
const slab = (inner, outer, low, high) => [
  [inner, low],
  [outer, low],
  [outer, high],
  [inner, high],
];
// Boxes that stand in a circle, each looking out: `put(k, box)`, `box(ahead, up, [across, tall, deep], color, aside)`.
function round(builder, count, put, from = 0) {
  for (let k = 0; k < count; k++) {
    const angle = from + (k / count) * TAU,
      [s, c] = [Math.sin(angle), Math.cos(angle)];
    put(k, (ahead, up, [across, tall, deep], color, aside = 0) =>
      builder.box(s * ahead + c * aside, up, c * ahead - s * aside, across, tall, deep, color, angle),
    );
  }
}

/**
 * A gallery round the head of a drum, its floor level with the joint and its corbels under it. Its joints: `floor`, in its middle and as wide as
 * the drum is, for what goes on over it; `edge`, as wide as its parapet; and `treads`, where it can be walked.
 */
export const galleryRing = placedPart(
  'galleryRing',
  {
    wide: [null, 0.5, 200, 'm'], // the drum's; null, of what it stands on
    out: [0.9, 0.05, 10, 'm'], // how far it stands out from that
    floor: [0.3, 0.03, 4, 'm'], // how thick
    corbels: [0.95, 0, 20, 'm'], // from one to the next, about; 0 for none
    corbelHigh: [1.1, 0.1, 10, 'm'],
    corbelWide: [0.34, 0.04, 5, 'm'],
    parapet: ['merlons'], // `merlons`, `wall`, `rail` or `none`
    parapetHigh: [0.95, 0.1, 6, 'm'],
    thick: [0.42, 0.03, 4, 'm'],
    merlon: [1.1, 0.1, 10, 'm'], // how wide each is
    merlonHigh: [0.95, 0, 6, 'm'],
    crenel: [0.75, 0.1, 10, 'm'], // between two
    posts: [0.32, 0.05, 6, 'm'], // from one bar of a rail to the next
    sides: [56, 8, 240],
    stone: [null],
    iron: [0x23211f],
    stuff: ['stone'],
    walked: [false],
  },
  (into, own) => {
    const { out, floor, parapetHigh, thick, sides } = own,
      wide = own.wide ?? own.fits?.wide ?? 8,
      radius = wide / 2,
      rim = radius + out,
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone),
      builder = into[own.stuff];
    if (!['merlons', 'wall', 'rail', 'none'].includes(own.parapet))
      throw new Error(`A gallery's parapet is merlons, wall, rail or none, not "${own.parapet}"`);
    inFrame(into, own, () => {
      hoop(builder, slab(radius - 0.3, rim, -floor, 0), stone, sides);
      hoop(builder, slab(radius - 0.3, rim + 0.07, -floor * 0.55, -floor * 0.2), dim(stone, 1.07), sides); // the string that sheds its rain
      if (own.corbels)
        round(builder, Math.max(3, Math.round((TAU * rim) / own.corbels)), (_, box) => {
          const tone = shaded(stone, 0.1, chance);
          for (let step = 0; step < 3; step++) {
            const reach = (out * (step + 1)) / 3 - 0.04;
            box(
              radius + reach / 2 - 0.1,
              -floor - own.corbelHigh * (1 - step / 3),
              [own.corbelWide, own.corbelHigh / 3 + 0.01, reach + 0.2],
              tone,
            );
          }
        });
      if (own.parapet === 'rail') rail();
      else if (own.parapet !== 'none') {
        hoop(builder, slab(rim - thick, rim, 0, parapetHigh), dim(stone, 0.97), sides);
        if (own.parapet === 'merlons')
          round(builder, Math.max(3, Math.round((TAU * rim) / (own.merlon + own.crenel))), (_, box) => {
            const wideOne = own.merlon * (0.94 + 0.1 * chance());
            box(rim - thick / 2, parapetHigh, [wideOne, own.merlonHigh, thick], shaded(stone, 0.09, chance));
            box(rim - thick / 2, parapetHigh + own.merlonHigh, [wideOne + 0.08, 0.09, thick + 0.1], dim(stone, 1.06));
          });
        else hoop(builder, slab(rim - thick - 0.05, rim + 0.05, parapetHigh, parapetHigh + 0.12), dim(stone, 1.06), sides);
      }
    });
    function rail() {
      const iron = paint(into, own.iron),
        at = rim - 0.12,
        bars = Math.round((TAU * at) / own.posts);
      for (const [up, tall, deep] of [
        [0.1, 0.035, 0.03],
        [parapetHigh * 0.8, 0.03, 0.025],
        [parapetHigh, 0.05, 0.06],
      ])
        hoop(into.metal, slab(at - deep / 2, at + deep / 2, up, up + tall), iron, sides);
      round(into.metal, bars, (k, box) => box(at, 0, k % 8 ? [0.018, parapetHigh, 0.018] : [0.05, parapetHigh + 0.12, 0.05], iron));
    }
    const ring = { wide: rim * 2, deep: rim * 2, round: true },
      floorAt = uprightJoint(own, [0, 0, 0], { ...own.fits, wide, deep: wide, round: true });
    return { floor: floorAt, edge: uprightJoint(own, [0, 0, 0], ring), treads: own.walked ? [uprightJoint(own, [0, 0, 0], ring)] : [] };
  },
);

/**
 * A ring of dormers on a cone.
 * @typedef {object} ConeDormers
 * @property {number} up Of their sills over the eaves, metres.
 * @property {number} [count=4]
 * @property {number} [turn=0] Where the first is, radians from the front.
 * @property {number} [wide=0.9]
 * @property {number} [high=1.1] To where its little gable begins.
 */
const DORMER = Object.freeze({ count: 4, turn: 0, wide: 0.9, high: 1.1 });

/** A pointed roof of sheets of metal over a round wall. Its joint is the wall's head; its own: `top`, the tip of its finial. */
export const seamedCone = placedPart(
  'seamedCone',
  {
    wide: [null, 0.5, 200, 'm'], // the wall's; null, of what it stands on
    over: [0.6, 0, 10, 'm'], // how far its eaves stand out
    rise: [9, 0.2, 200, 'm'],
    flare: [0.12, 0, 0.8], // how much its foot kicks out, as a bell's
    seams: [0.62, 0, 10, 'm'], // from one to the next at the eaves, about; 0 for a smooth cone
    seamOut: [0.05, 0, 1, 'm'],
    sheet: [2.1, 0.2, 40, 'm'], // how long one sheet is, up the slope
    eaves: [0.16, 0, 3, 'm'], // how deep their edge is
    dormers: [[]], // rows of `ConeDormers`
    finial: [1, 0, 20, 'times'], // two balls and a spike, 1.9 m high; 0 for none
    sides: [48, 6, 240],
    roof: [null], // null, lead
    wood: [WOOD], // of the eaves' boards and the dormers
    dark: [0x15130f],
    gilt: [0xb08f4c], // the finial
    vary: [0.07, 0, 1],
    stuff: ['metal'],
  },
  (into, own) => {
    const { over, rise, flare, eaves, sheet, vary } = own,
      wide = own.wide ?? own.fits?.wide ?? 6,
      foot = wide / 2 + over,
      chance = mulberry32(own.seed),
      color = paint(into, own.roof ?? PLAIN_LEAD),
      wood = colorOf(into, own.wood, null, WOOD),
      builder = into[own.stuff],
      count = own.seams ? 2 * Math.max(4, Math.round((TAU * foot) / own.seams / 2)) : 0,
      sides = count ? count * Math.max(1, Math.round(own.sides / count)) : own.sides, // each seam lies on an edge
      radius = up => {
        const left = 1 - up / rise;
        return foot * (left * (1 - flare) + flare * left ** 5) + 0.05;
      },
      rows = Math.max(2, Math.round(rise / sheet)),
      fine = rows * 2;
    inFrame(into, own, () => {
      hoop(into.wood, slab(wide / 2 - 0.2, foot - 0.02, -0.02, 0.05), wood, sides);
      if (eaves) hoop(builder, slab(foot - 0.12, foot + 0.05, -eaves, 0.03), dim(color, 0.92), sides);
      sheets();
      if (count) seams();
      for (const row of own.dormers) {
        const each = { ...DORMER, ...row };
        for (let k = 0; k < each.count; k++) dormer(each, each.turn + (k / each.count) * TAU);
      }
      if (own.finial) {
        const tall = own.finial;
        revolveProfile(
          into.metal,
          [[0.12, -0.3], [0.1, 0.05], [0.07, 0.2], [0.24, 0.36], [0.29, 0.55], [0.22, 0.74], [0.06, 0.86], [0.06, 0.98], [0.16, 1.08], [0.18, 1.2], [0.13, 1.32], [0.035, 1.42], [0.012, 1.9]].map(([across, up]) => [across * tall, rise + up * tall]), // prettier-ignore
          { segments: 14, color: paint(into, own.gilt) },
        );
      }
    });

    // each sheet of a tone of its own, its joints a little off from those beside it
    function sheets() {
      const strips = count || 12,
        per = sides / strips;
      for (let strip = 0; strip < strips; strip++) {
        const shift = (strip % 2) / 2;
        let tone = shaded(color, vary, chance),
          sheetAt = 0;
        for (let j = 0; j < fine; j++) {
          const [low, high] = [(j / fine) * rise, ((j + 1) / fine) * rise],
            at = Math.floor((j / fine) * rows + shift);
          if (at !== sheetAt) [sheetAt, tone] = [at, shaded(color, vary, chance)];
          for (let i = 0; i < per; i++) {
            const [left, right] = [strip * per + i, strip * per + i + 1].map(side => (side / sides) * TAU),
              under = [
                [left, low],
                [right, low],
                [right, high],
              ],
              over = [
                [left, low],
                [right, high],
                [left, high],
              ];
            // at the tip the upper half of a sheet has no breadth
            for (const [angle, up] of j === fine - 1 ? under : [...under, ...over]) corner(angle, up, 0, tone);
          }
        }
      }
    }
    function corner(angle, up, out, tone) {
      const steep = (radius(up) - radius(Math.min(rise, up + 0.05) - 0.05)) / 0.05, // how fast it draws in there
        lean = -steep,
        level = 1 / Math.hypot(1, lean),
        [s, c] = [Math.sin(angle), Math.cos(angle)],
        reach = radius(up) + out;
      builder.raw(s * reach, up, c * reach, s * level, lean * level, c * level, ...tone);
    }
    // ridges of folded lead; where they would crowd, every second one ends
    function seams() {
      for (let k = 0; k < count; k++) {
        const angle = (k / count) * TAU,
          room = up => (TAU * radius(up)) / count,
          tone = shaded(dim(color, 1.12), vary, chance);
        for (let j = 0; j < fine; j++) {
          const [low, high] = [(j / fine) * rise, ((j + 1) / fine) * rise];
          if ((k % 2 && room(high) < own.seams * 0.5) || room(high) < 0.09) break;
          const half = up => 0.03 / Math.max(0.2, radius(up)),
            ridge = own.seamOut,
            [s, c] = [Math.sin(angle), Math.cos(angle)];
          for (const side of [-1, 1]) {
            const p = (up, top) => {
                const at = angle + (top ? 0 : side * half(up)),
                  reach = radius(up) + (top ? ridge : -0.01);
                return [Math.sin(at) * reach, up, Math.cos(at) * reach];
              },
              [a, b, d, e] = [p(low, false), p(low, true), p(high, true), p(high, false)],
              order = side > 0 ? [b, a, e, b, e, d] : [a, b, d, a, d, e];
            for (const [x, y, z] of order) builder.raw(x, y, z, (c * side + s) * 0.7, 0.14, (-s * side + c) * 0.7, ...tone);
          }
        }
      }
    }
    // a small gabled window that looks out of the slope
    function dormer({ up, wide: broad, high }, angle) {
      const [sine, cosine] = [Math.sin(angle), Math.cos(angle)],
        ahead = radius(up) + 0.06,
        gable = broad * 0.5,
        deep = ahead - radius(Math.min(rise, up + high + gable)) + 0.1,
        at = (aside, y, out) => [sine * out + cosine * aside, y, cosine * out - sine * aside],
        box = (target, aside, y, out, size, tone, roll = 0) => {
          const [x, h, z] = at(aside, y, out);
          target.box(x, h, z, ...size, tone, angle, 0, roll);
        };
      box(into.wood, 0, up - 0.1, ahead - deep / 2, [broad, high + 0.1, deep], wood);
      box(into.wood, 0, up + 0.1, ahead - 0.2, [broad - 0.24, high - 0.2, 0.42], paint(into, own.dark));
      box(into.wood, 0, up + 0.02, ahead + 0.03, [broad + 0.12, 0.08, 0.16], dim(wood, 1.15));
      const slope = Math.atan2(gable, broad / 2),
        long = Math.hypot(gable, broad / 2) + 0.12;
      for (const side of [-1, 1])
        box(builder, side * (broad / 4 + 0.03), up + high + gable / 2 - 0.03, ahead - deep / 2 + 0.08, [long, 0.05, deep + 0.2], color, -side * slope); // prettier-ignore
      for (const [aside, y] of [
        [-broad / 2, up + high],
        [broad / 2, up + high],
        [0, up + high + gable],
      ])
        into.wood.raw(...at(aside, y, ahead - 0.01), sine, 0, cosine, ...wood);
    }
    return { top: uprightJoint(own, [0, rise + own.finial * 1.9, 0]) };
  },
);

/**
 * A stair that climbs round a round wall to a landing: of boards on posts, or of stone, solid to the ground. Its joint is the middle of the
 * wall's foot. Its joints: `landing`, level with its head, against the wall and looking out; and `treads`, one to each step.
 */
export const stairAround = placedPart(
  'stairAround',
  {
    round: [null, 0.5, 200, 'm'], // how wide the wall is; null, of what it stands on
    high: [3, 0.2, 100, 'm'],
    from: [1.4, -40, 40, 'radians'], // where it begins, from the front towards +x
    to: [0, -40, 40, 'radians'], // the middle of its landing
    wide: [1.3, 0.3, 20, 'm'],
    landing: [1.8, 0.3, 40, 'm'], // how long that is
    riser: [0.19, 0.08, 0.6, 'm'], // about
    sunk: [0.6, 0, 60, 'm'], // how far its posts or its stone go below the joint, on falling ground
    rail: [0.95, 0, 3, 'm'], // 0 for none
    post: [0.13, 0.03, 2, 'm'],
    color: [null], // null, that of boards or of the house's stone
    stuff: ['wood'], // `wood`, open under its treads; any other is built solid
    walked: [true],
  },
  (into, own) => {
    const { high, from, to, wide, landing, sunk, rail, post } = own,
      inner = (own.round ?? own.fits?.wide ?? 8) / 2 + 0.03,
      middle = inner + wide / 2,
      isTimber = own.stuff === 'wood',
      chance = mulberry32(own.seed),
      color = own.color === null ? (isTimber ? paint(into, WOOD) : stoneOf(into, null)) : paint(into, own.color),
      builder = into[own.stuff],
      steps = Math.max(1, Math.round(high / own.riser)),
      way = Math.sign(to - from) || 1,
      end = to - (way * landing) / 2 / middle, // where the last step meets the landing
      each = (end - from) / steps,
      going = Math.abs(each) * (inner + wide), // at its outer end, so that no gap shows there
      treads = [];
    const block = (angle, up, [across, tall, deep], tone, reach = middle) =>
      builder.box(Math.sin(angle) * reach, up, Math.cos(angle) * reach, across, tall, deep, tone, angle);
    const upright = (angle, up, reach) => {
      block(angle, -sunk, [post, up + sunk + rail, post], shaded(dim(color, 0.85), 0.1, chance), reach);
    };
    inFrame(into, own, () => {
      for (let k = 0; k < steps; k++) {
        const angle = from + (k + 0.5) * each,
          up = ((k + 1) / (steps + 1)) * high,
          tone = shaded(color, 0.12, chance);
        if (isTimber) block(angle, up - 0.06, [going + 0.05, 0.06, wide], tone);
        else block(angle, -sunk, [going + 0.02, up + sunk, wide], tone);
        treads.push(uprightJoint(own, [Math.sin(angle) * middle, up, Math.cos(angle) * middle], { wide: going, deep: wide }, angle));
        if (isTimber && k % 4 === 0) for (const reach of [inner + post, inner + wide - post / 2]) upright(angle, up, reach);
      }
      const boards = isTimber ? Math.max(2, Math.round(landing / 0.24)) : 1;
      for (let k = 0; k < boards; k++) {
        const angle = to + (((k + 0.5) / boards - 0.5) * landing) / middle,
          across = (landing / boards) * ((inner + wide) / middle);
        if (isTimber) block(angle, high - 0.06, [across - 0.012, 0.06, wide], shaded(color, 0.12, chance));
        else block(angle, -sunk, [across, high + sunk, wide], color);
      }
      if (isTimber) for (const side of [-1, 1]) for (const reach of [inner + post, inner + wide - post / 2]) upright(to + (side * landing * 0.46) / middle, high, reach); // prettier-ignore
      if (rail) handrail();
    });
    // from post to post along the outer side, and across the landing's far end
    function handrail() {
      const reach = inner + wide - post / 2,
        point = share => {
          const climbing = share < 1,
            angle = climbing ? lerp(from + each / 2, end, share) : to + (way * landing * 0.46) / middle;
          return [Math.sin(angle) * reach, climbing ? high * lerp(1 / (steps + 1), 1, share) : high, Math.cos(angle) * reach];
        },
        pieces = Math.max(2, Math.round(steps / 4)),
        points = [...Array.from({ length: pieces + 1 }, (_, i) => point((i / pieces) * 0.999)), point(1)];
      for (const lift of [rail, rail * 0.55])
        for (let k = 0; k + 1 < points.length; k++) {
          const [a, b] = [points[k], points[k + 1]],
            [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
            flatLong = Math.hypot(dx, dz),
            long = Math.hypot(flatLong, dy);
          (isTimber ? builder : into.wood).box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + lift - 0.04, (a[2] + b[2]) / 2, 0.07, 0.08, long + 0.05, isTimber ? color : paint(into, WOOD), Math.atan2(dx, dz), -Math.atan2(dy, flatLong)); // prettier-ignore
        }
      if (!isTimber)
        for (const [x, y, z] of points) into.wood.box(x, y - 0.05, z, post * 0.7, rail + 0.05, post * 0.7, paint(into, WOOD), Math.atan2(x, z)); // prettier-ignore
    }
    const landingAt = [Math.sin(to) * middle, high, Math.cos(to) * middle],
      floor = uprightJoint(own, landingAt, { wide: landing, deep: wide }, to);
    return { landing: floor, treads: own.walked ? [...treads, floor] : [] };
  },
);
