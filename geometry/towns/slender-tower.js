/**
 * A tower far higher than it is broad: a square foot, a many-sided shaft that narrows, balconies on corbels in steps, a set-back head and a pointed cap. The
 * same call is a minaret, the chimney of a works or a light over a harbour. A broad round tower with windows is `greatTower` (great-tower.js). One of today, square and clad in slabs, is
 * `layCladTower` (geometry/premises/clad-tower.js). Worker-safe.
 *
 * ```js
 * const houses = createHouseKit({ shapes: createUnitShapes() }),
 *   into = houses.site(houses.kitNew(), { seed: 4 });
 * slenderTower(into, { high: 18 }); // a minaret with one balcony
 * slenderTower(into, { aside: 20, high: 34, wide: 2.6, sides: 16, balconies: [], head: 0, cap: 0, crown: 0.7, foot: 5, stuff: 'brick', wall: 0x8c4c38 }); // a chimney
 * slenderTower(into, { aside: 40, high: 15, wide: 3.4, sides: 8, narrows: 0.7, footWide: 4.4, head: 2.2, headStuff: 'glass', cap: 1.4, ends: 'ball' }); // a harbour light
 * ```
 *
 * @level part
 * @need a minaret, a factory chimney or a slim light on a quay
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { paint } from '../builder/stuff.js';
import { finial } from './finial.js';
import { uprightJoint } from './house-parts.js';
import { solidsOf, stoneOf } from './stonework-parts.js';

const LEAD = 0x6b7378,
  COURSE = 0.62; // metres: a course of its stones, told apart by their light

/** Upright on its joint, the door of each balcony to the front. Joints: `gallery`, the floor of its highest balcony; `top`; and `solids`. */
export const slenderTower = placedPart(
  'slenderTower',
  {
    high: [16, 1, 300, 'm'], // to the floor of its highest balcony, or its shaft's end where it has none
    wide: [1.6, 0.2, 40, 'm'], // its shaft
    sides: [12, 3, 48],
    narrows: [0.9, 0.2, 1.5],
    foot: [3.6, 0, 60, 'm'], // how high its square foot is; 0 for none
    footWide: [null, 0.2, 60, 'm'], // null, 1.35 of the shaft
    sunk: [1, 0, 60, 'm'],
    balconies: [[1]], // each at a share of its height, from the lowest
    out: [0.62, 0.02, 10, 'm'], // how far a balcony stands out
    steps: [4, 1, 12], // the rows of little niches that carry it
    parapet: [0.95, 0, 5, 'm'],
    head: [3.2, 0, 60, 'm'], // the slimmer shaft over the highest balcony
    headStuff: [null], // null, as the shaft
    cap: [3.4, 0, 60, 'm'], // its pointed roof; 0 for none
    crown: [0, 0, 10, 'm'], // a wider rim at the end of one without a cap
    ends: ['crescent'], // of `finial`; `none` for none
    roof: [null], // null, lead
    wall: [null],
    stuff: ['stone'],
  },
  (into, own) => {
    const { high, wide, sides, foot, sunk, out } = own,
      stone = stoneOf(into, own.wall),
      builder = into[own.stuff],
      footWide = own.footWide ?? wide * 1.35,
      neck = foot ? foot + wide * 0.8 : 0, // where the foot has passed into the shaft
      radius = wide / 2 / Math.cos(Math.PI / sides),
      slim = up => radius * (1 + ((own.narrows - 1) * Math.max(0, up - neck)) / Math.max(0.1, high - neck)),
      last = slim(high) * 0.8,
      balconies = [...own.balconies].sort((a, b) => a - b).map(share => share * high);
    inFrame(into, own, () => {
      if (foot) {
        builder.box(0, -sunk, 0, footWide, foot + sunk, footWide, stone);
        builder.box(0, foot - 0.16, 0, footWide + 0.16, 0.16, footWide + 0.16, dim(stone, 1.05));
        passage();
      }
      shaft(foot ? neck : -sunk, high);
      for (const up of balconies) balcony(up);
      if (own.crown) {
        ring(builder, high - own.crown, high - own.crown * 0.6, slim(high), slim(high) + 0.22, stone);
        ring(builder, high - own.crown * 0.6, high, slim(high) + 0.22, slim(high) + 0.22, dim(stone, 0.94));
        lid(builder, high, slim(high) + 0.22, dim(stone, 0.4));
      }
      if (own.head) {
        ring(into[own.headStuff ?? own.stuff], high, high + own.head, last, last * 0.96, stone);
        into.wood.box(0, high, last * Math.cos(Math.PI / sides) - 0.05, Math.min(0.62, last), Math.min(1.75, own.head * 0.7), 0.14, dim(stone, 0.22)); // prettier-ignore
        ring(builder, high + own.head - 0.18, high + own.head, last * 1.12, last * 1.2, dim(stone, 1.04));
      }
      if (own.cap) {
        const from = high + own.head,
          lead = paint(into, own.roof ?? LEAD);
        ring(into.metal, from, from + 0.1, last * 1.24, last * 1.2, lead);
        ring(into.metal, from + 0.1, from + own.cap, last * 1.2, 0.03, lead);
        lid(into.metal, from, last * 1.24, dim(lead, 0.6), -1);
      }
    });
    const top = high + own.head + own.cap;
    if (own.ends !== 'none' && own.cap)
      finial(into, { at: uprightJoint(own, [0, top, 0]).at, bone: own.bone, high: 0.5 + wide * 0.45, ends: own.ends });
    return {
      gallery: uprightJoint(own, [0, balconies.at(-1) ?? high, 0], { wide: 2 * (last + out) }),
      top: uprightJoint(own, [0, top, 0]),
      solids: solidsOf({ ...own, solid: true }, foot ? footWide : wide, foot ? footWide : wide),
    };

    // a many-sided band from one height to another, each side a face of its own
    function ring(target, from, to, below, above, tone, light = 1) {
      const lift = below - above,
        long = Math.hypot(to - from, lift) || 1;
      for (let k = 0; k < sides; k++) {
        const [a, b, middle] = [k - 0.5, k + 0.5, k].map(step => (step / sides) * TAU),
          normal = [(Math.sin(middle) * (to - from)) / long, lift / long, (Math.cos(middle) * (to - from)) / long],
          at = (angle, reach, up) => [Math.sin(angle) * reach, up, Math.cos(angle) * reach],
          [p, q, r, s] = [at(a, below, from), at(b, below, from), at(b, above, to), at(a, above, to)],
          shade = dim(tone, light * (k % 2 ? 0.98 : 1.02));
        for (const point of [p, q, r, p, r, s]) target.raw(...point, ...normal, ...shade);
      }
    }
    function lid(target, up, reach, tone, look = 1) {
      for (let k = 0; k < sides; k++) {
        const [a, b] = [k - 0.5, k + 0.5].map(step => (look * step * TAU) / sides);
        for (const [x, z] of [[0, 0], [Math.sin(a), Math.cos(a)], [Math.sin(b), Math.cos(b)]]) target.raw(x * reach, up, z * reach, 0, look, 0, ...tone); // prettier-ignore
      }
    }
    function shaft(from, to) {
      const courses = Math.max(1, Math.round((to - from) / COURSE));
      for (let j = 0; j < courses; j++) {
        const [low, top] = [j, j + 1].map(step => from + ((to - from) * step) / courses);
        ring(builder, low, top, slim(low), slim(top), stone, j % 2 ? 0.975 : 1.02);
      }
      ring(builder, from, from + 0.2, slim(from) + 0.09, slim(from) + 0.05, stone, 1.05);
    }
    // from the square foot to the many sides: each point of the shaft drawn out to the square below it
    function passage() {
      const half = footWide / 2,
        onSquare = angle => half / Math.max(Math.abs(Math.sin(angle)), Math.abs(Math.cos(angle)));
      const steps = Math.ceil(sides / 4) * 8;
      for (let k = 0; k < steps; k++) {
        const [a, b] = [k, k + 1].map(step => ((step - 0.5) / steps) * TAU + TAU / 8),
          corner = (angle, reach, up) => [Math.sin(angle) * reach, up, Math.cos(angle) * reach],
          [p, q, r, s] = [
            corner(a, onSquare(a), foot),
            corner(b, onSquare(b), foot),
            corner(b, slim(neck), neck),
            corner(a, slim(neck), neck),
          ],
          middle = (a + b) / 2;
        for (const point of [p, q, r, p, r, s]) builder.raw(...point, Math.sin(middle) * 0.8, 0.6, Math.cos(middle) * 0.8, ...stone);
      }
    }
    // rows of little niches, each standing out over the one below, then the floor and its parapet
    function balcony(up) {
      const bare = slim(up),
        tall = out * 1.5;
      for (let j = 0; j < own.steps; j++) {
        const from = up - tall + (tall * j) / own.steps,
          to = from + tall / own.steps + 0.01,
          reach = bare + (out * (j + 0.6)) / own.steps;
        ring(builder, from, to, reach - out / own.steps, reach - 0.04, stone, 0.8);
        for (let k = 0; k < sides * 2; k++) {
          const angle = ((k + (j % 2) / 2) / (sides * 2)) * TAU,
            size = ((TAU * reach) / (sides * 2)) * 0.56;
          builder.box(Math.sin(angle) * (reach - 0.03), from, Math.cos(angle) * (reach - 0.03), size, to - from, 0.12, dim(stone, 1.03), angle); // prettier-ignore
        }
      }
      const reach = bare + out;
      ring(builder, up, up + 0.12, reach + 0.05, reach + 0.05, stone, 1.04);
      lid(builder, up + 0.12, reach + 0.05, stone);
      lid(builder, up, reach + 0.05, dim(stone, 0.7), -1);
      if (!own.parapet) return;
      ring(builder, up + 0.12, up + own.parapet, reach, reach, stone);
      ring(builder, up + own.parapet - 0.1, up + own.parapet, reach + 0.05, reach + 0.05, stone, 1.05);
      for (let k = 0; k < sides; k++) {
        const [a, b] = [k + 0.5, k - 0.5].map(step => (step / sides) * TAU),
          inside = reach - 0.1,
          at = (angle, height) => [Math.sin(angle) * inside, height, Math.cos(angle) * inside],
          [p, q, r, s] = [at(a, up + 0.12), at(b, up + 0.12), at(b, up + own.parapet), at(a, up + own.parapet)],
          middle = (a + b) / 2;
        for (const point of [p, q, r, p, r, s]) builder.raw(...point, -Math.sin(middle), 0, -Math.cos(middle), ...dim(stone, 0.86));
      }
      const rim = [reach + 0.05, reach - 0.1];
      for (let k = 0; k < sides; k++) {
        const [a, b] = [k - 0.5, k + 0.5].map(step => (step / sides) * TAU),
          at = (angle, across) => [Math.sin(angle) * across, up + own.parapet, Math.cos(angle) * across],
          [p, q, r, s] = [at(a, rim[0]), at(b, rim[0]), at(b, rim[1]), at(a, rim[1])];
        for (const point of [p, q, r, p, r, s]) builder.raw(...point, 0, 1, 0, ...stone);
      }
    }
  },
);
