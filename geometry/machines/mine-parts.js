/**
 * What a mine lifts and rolls its ore with: the raking legs over its shaft, the bucket that goes down it, a tub on four wheels. Worker-safe.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { tub } from 'roamwright/geometry/machines/mine-parts.js';
 * import { wheel } from 'roamwright/geometry/vehicles/cart-wheel.js';
 *
 * const yard = new GeometryBuilder();
 * const { ends } = tub(yard, { long: 1.9, wide: 1.2 });
 * for (const fits of ends) wheel(yard, { at: fits.at, fits, spokes: 0 });
 * ```
 *
 * @level part
 * @need a head-frame, a bucket or an ore tub for a mine of my own
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS, defaultUnitShapes, stick } from '../builder/primitives.js';
import { beam, jointOn, sideJoint, turned, within, woodOf } from '../vehicles/part-stuffs.js';
import { LEFT, MACHINE_STUFFS, UP } from './gear-parts.js';

const { rope: ROPE } = MACHINE_STUFFS,
  TIMBER = 0x4a3828, // wet and dark
  METAL = 0x3f3b38;

/**
 * The frame over a mine's shaft: two raking legs to the front and two stays behind, a beam across their heads, and under it the axle of the winding wheel. Its middle
 * is over the shaft. Joints: `axle`, to +x, at the wheel's middle; `down`, under the wheel's back, looking down; `kibble`, where a bucket hangs that is let down, as `deep` as it can go
 * up; `lead` and `out`, where its rope leaves the wheel to the front and where the winch stands.
 */
export const shaftFrame = definePart(
  'shaftFrame',
  {
    high: [9.2, 2, 50, 'm'],
    wide: [2.4, 0.4, 12, 'm'], // between its heads
    foot: [7.2, 0.6, 40, 'm'], // between its feet
    front: [4.8, 0.4, 30, 'm'], // how far ahead of the shaft its legs stand
    behind: [2.8, 0.2, 30, 'm'], // and its stays behind
    winch: [8.8, 1, 60, 'm'], // how far ahead the winch is
    aside: [0, -30, 30, 'm'], // and how far to +x
    sheave: [1.8, 0.2, 8, 'm'], // how high the winding wheel is
    deep: [0, 0, 60, 'm'], // how far down the shaft its rope goes
    wood: [TIMBER],
  },
  (into, own) => {
    const { high, wide, foot, front, behind, winch, aside, sheave, deep } = own,
      tone = woodOf(own.wood, own.seed),
      half = wide / 2,
      hub = high - sheave * 0.55;
    within(into, own, ['wood'], timber => {
      for (const side of [-1, 1]) {
        const head = [side * half, high, 0];
        stick(timber, [(side * foot) / 2, 0, front], head, 0.4, tone());
        stick(timber, [side * foot * 0.47, 0, -behind], head, 0.36, tone());
        stick(timber, [side * foot * 0.385, high * 0.39, front * 0.58], [side * foot * 0.36, high * 0.44, -behind * 0.6], 0.24, tone());
        beam(timber, [[side * 0.3, high, 0], [side * 0.3, hub - 0.2, 0]], [0.14, 0.24], tone()); // prettier-ignore
      }
      beam(timber, [[-half - 0.4, high + 0.06, 0], [half + 0.4, high + 0.06, 0]], [0.32, 0.32], tone()); // prettier-ignore
    });
    return {
      axle: jointOn(own, [0, hub, 0], undefined, sheave, LEFT),
      down: jointOn(own, [0, hub, -sheave * 0.48]),
      kibble: jointOn(own, [0, 1.2 - deep, -sheave * 0.48], undefined, Math.max(0, hub + deep - 2.6)),
      lead: jointOn(own, [0, hub + sheave * 0.3, sheave * 0.4]),
      winch: jointOn(own, [aside, 0, winch]),
    };
  },
);

/** The iron-bound bucket of a shaft, hanging under its joint by its bail; `full` of ore or empty. Joint: `eye`. */
export const kibble = definePart(
  'kibble',
  { high: [0.95, 0.1, 5, 'm'], wide: [0.85, 0.1, 5, 'm'], full: [true], wood: [TIMBER], iron: [METAL], stone: [0x6a5f52] },
  (into, own) => {
    const { high, wide, full, detail } = own,
      top = -wide * 0.6,
      radius = wide / 2,
      tone = woodOf(own.wood, own.seed),
      metal = C(own.iron),
      random = mulberry32(own.seed),
      { rock } = defaultUnitShapes(),
      upright = { ...own, at: jointOn(own, [0, top - high, 0], 0, 0, UP).at };
    within(into, own, ['trim', 'stone'], (trim, stone) => {
      for (const x of [-1, 1]) stick(trim, [0, 0, 0], [x * radius, top, 0], 0.04, metal);
      if (full)
        for (let k = 0; k < (detail ? 3 : 7); k++) {
          const size = wide * (0.3 + random() * 0.2);
          stone.add(rock, C(own.stone, 0.12, random), TRS((random() - 0.5) * wide * 0.5, top - size * 0.35, (random() - 0.5) * wide * 0.5, size, size * 0.8, size, random() * 6)); // prettier-ignore
        }
    });
    within(into, upright, ['wood', 'trim'], (timber, trim) => {
      const wood = tone();
      turned(timber, [[0, 0, wood], [0, radius * 0.86, wood], [high, radius, wood], [high, radius * 0.88, dim(wood, 0.5)], [high * 0.8, 0, wood]], 12); // prettier-ignore
      for (const z of [0.08, 0.5, 0.9]) turned(trim, [[high * z, radius * (0.88 + 0.14 * z), metal], [high * (z + 0.07), radius * (0.89 + 0.14 * z), metal]], 12); // prettier-ignore
    });
    return { eye: jointOn(own, [0, 0, 0]) };
  },
);

/**
 * The body of a tub that runs on rails, its sides leaning out, heaped with ore as far as it is `full`. Joints: `ends`, its four wheels', each as `deep` as a wheel is high; `load`, on
 * its floor; `front` and `tail`, where it is coupled.
 */
export const tub = definePart(
  'tub',
  {
    long: [1.9, 0.3, 8, 'm'],
    wide: [1.2, 0.2, 5, 'm'],
    high: [0.72, 0.1, 3, 'm'],
    wheel: [0.44, 0.08, 1.5, 'm'], // how high its wheels are
    gauge: [1, 0.15, 3, 'm'], // from rail to rail
    full: [1, 0, 1, 'share'],
    of: ['planks'], // or 'iron'
    wood: [0x5a4632],
    iron: [METAL],
    stone: [0x6a5f52],
    rope: [ROPE],
  },
  (into, own) => {
    const { long, wide, high, wheel, gauge, full, detail } = own,
      isIron = own.of === 'iron',
      tone = isIron ? () => C(own.iron) : woodOf(own.wood, own.seed),
      metal = C(own.iron),
      random = mulberry32(own.seed),
      floor = wheel * 0.55,
      half = wide / 2,
      lean = high * 0.14,
      { rock } = defaultUnitShapes();
    within(into, own, [isIron ? 'trim' : 'wood', 'trim', 'stone'], (body, trim, stone) => {
      body.box(0, floor, 0, wide * 0.96, 0.1, long, tone());
      const rows = isIron ? 1 : 3;
      for (let k = 0; k < rows; k++) {
        const y = floor + 0.08 + ((k + 0.5) * high) / rows,
          out = (lean * (k + 0.5)) / rows,
          tall = high / rows - 0.012;
        for (const side of [-1, 1]) {
          body.box(side * (half - 0.04 + out), y - tall / 2, 0, 0.07, tall, long + out * 1.6, tone(), 0, 0, -side * 0.14);
          body.box(0, y - tall / 2, side * (long / 2 - 0.02 + out * 0.7), wide + out * 1.8, tall, 0.07, tone(), 0, side * 0.1);
        }
      }
      for (const z of [-1, 1]) {
        beam(trim, [[-gauge / 2, wheel / 2, z * long * 0.32], [gauge / 2, wheel / 2, z * long * 0.32]], [0.06, 0.06], metal); // prettier-ignore
        for (const x of [-1, 1]) trim.box(x * gauge * 0.36, wheel / 2 - 0.04, z * long * 0.32, 0.1, floor - wheel / 2 + 0.06, 0.12, metal);
        trim.box(0, floor + 0.02, z * (long / 2 + 0.08), 0.1, 0.07, 0.2, metal);
      }
      if (!isIron && !detail) for (const z of [-0.3, 0.3]) for (const x of [-1, 1]) trim.box(x * (half + lean * 0.5), floor, z * long, 0.05, high + 0.05, 0.07, metal, 0, 0, -x * 0.14); // prettier-ignore
      const rounds = detail ? 3 : 5,
        across = detail ? 2 : 3;
      if (full)
        for (let i = 0; i < rounds; i++)
          for (let k = 0; k < across; k++) {
            const u = (i + 0.5) / rounds - 0.5,
              v = (k + 0.5) / across - 0.5,
              size = (long / rounds) * (1.05 + random() * 0.4),
              y = floor + 0.1 + high * full * (1.02 - 0.35 * (Math.abs(u) + Math.abs(v)));
            stone.add(rock, C(own.stone, 0.12, random), TRS(v * wide * 0.8, y - size * 0.75, u * long * 0.88 + (random() - 0.5) * 0.08, size, size * 0.8, size, random() * 6)); // prettier-ignore
          }
    });
    return {
      ends: [1, -1].flatMap(z => [-1, 1].map(side => sideJoint(own, side, [(side * gauge) / 2, wheel / 2, z * long * 0.32], gauge, wheel))),
      load: jointOn(own, [0, floor + 0.1, 0], wide, long),
      front: jointOn(own, [0, floor + 0.05, long / 2 + 0.18]),
      tail: jointOn(own, [0, floor + 0.05, -long / 2 - 0.18]),
    };
  },
);

/** A wheel of cast iron with a flange that keeps it on its rail, its axle along +z and the flange to the inner side. Joint: `rim`, its height. */
export const railWheel = definePart(
  'railWheel',
  { high: [null, 0.08, 3, 'm'], thick: [0.09, 0.02, 0.5, 'm'], iron: [METAL] },
  (into, own) => {
    const high = own.high ?? own.fits?.deep ?? 0.44,
      { thick, detail } = own,
      radius = high / 2,
      metal = C(own.iron),
      pale = dim(metal, 1.6); // the tread, worn bright
    within(into, own, ['trim'], trim => {
      turned(
        trim,
        [[-thick * 0.4, 0, metal], [-thick * 0.4, radius * 1.14, metal], [-thick * 0.1, radius * 1.14, metal], [0, radius, pale], [thick * 0.7, radius * 0.97, metal], [thick * 0.7, radius * 0.72, metal], [thick * 0.3, radius * 0.64, metal], [thick * 0.8, radius * 0.24, metal], [thick * 0.8, 0, metal]], // prettier-ignore
        detail ? 10 : 16,
      );
      if (!detail) for (let k = 0; k < 4; k++) trim.box(Math.cos(k * 1.571) * radius * 0.46, Math.sin(k * 1.571) * radius * 0.46 - 0.02, thick * 0.35, 0.05, 0.05, 0.03, dim(metal, 0.5)); // prettier-ignore
    });
    return { rim: jointOn(own, [0, 0, 0], thick, high) };
  },
);
