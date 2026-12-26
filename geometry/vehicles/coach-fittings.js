/**
 * What makes a body into a coach: its doors and windows, the lamps, the box its driver sits on, a boot, and a rail for what lies on the roof. Each finds its place on the joint it stands on, and has one by itself.
 * Worker-safe.
 *
 * ```js
 * const yard = new GeometryBuilder();
 * const { sides, front, top } = coachBody(yard, { long: 2.4, high: 1.5 });
 * coachDoor(yard, { at: sides[0].at, fits: sides[0], ahead: 0.2 });
 * boxSeat(yard, { at: front.at, fits: front });
 * roofRail(yard, { at: top.at, fits: top });
 * ```
 *
 * @level part
 * @need doors, windows, painted panels, lamps, a driver's box and a roof rail for a coach of my own
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { acrossAt, beam, frontOf, jointOn, uprightAt, within, woodOf } from './part-stuffs.js';

const IRON = 0x34322f,
  WOOD = 0x5a4632,
  PAINT = 0x6a2f26,
  GILT = 0xb88c50;

/**
 * A window in the side of a body, a dark pane in a gilt frame, `ahead` of its middle and `up` from its floor.
 */
export const coachWindow = definePart(
  'coachWindow',
  {
    ahead: [0, -7, 7, 'm'],
    up: [0.75, 0, 4, 'm'],
    wide: [0.7, 0.1, 4, 'm'],
    high: [0.55, 0.1, 3, 'm'],
    proud: [0.03, 0, 0.3, 'm'],
    glass: [0x101418],
    gilt: [GILT],
  },
  (into, own) => {
    const { ahead, up, wide, high, proud, detail } = own,
      x = ahead * frontOf(own),
      gold = C(own.gilt);
    within(into, own, ['paint', 'gilt'], (paint, gilt) => {
      beam(paint, uprightAt(x, [up, up + high], proud), [wide, 0.03], C(own.glass));
      if (detail > 1) return;
      const z = proud + 0.01;
      for (const y of [up, up + high])
        beam(
          gilt,
          [
            [x - wide / 2 - 0.03, y, z],
            [x + wide / 2 + 0.03, y, z],
          ],
          [0.05, 0.05],
          gold,
        );
      for (const side of [-1, 1]) beam(gilt, uprightAt(x + (side * wide) / 2, [up, up + high], z), [0.05, 0.05], gold);
    });
    return { pane: jointOn(own, [x, up + high / 2, proud], wide, high) };
  },
);

/**
 * A row of raised panels along the side of a wagon, painted, a lozenge on each, between two gilt rails: what makes a plain wagon a rich one's.
 */
export const panelRow = definePart(
  'panelRow',
  {
    count: [5, 1, 40],
    long: [3.6, 0.2, 20, 'm'], // the whole row
    up: [0.35, -1, 6, 'm'], // the panels' foot
    high: [0.35, 0.05, 3, 'm'],
    lozenge: [0.21, 0, 2, 'm'], // across, 0 for none
    proud: [0.03, 0, 0.3, 'm'],
    paint: [PAINT],
    gilt: [GILT],
  },
  (into, own) => {
    const { count, long, up, high, lozenge, proud } = own,
      each = long / count,
      gold = C(own.gilt),
      face = C(own.paint);
    within(into, own, ['paint', 'gilt'], (paint, gilt) => {
      for (let i = 0; i < count; i++) {
        const x = (i + 0.5 - count / 2) * each;
        beam(paint, uprightAt(x, [up, up + high], proud), [each - 0.1, 0.045], face);
        if (lozenge)
          beam(gilt, [[x - lozenge * 0.35, up + high / 2 - lozenge * 0.35, proud + 0.03], [x + lozenge * 0.35, up + high / 2 + lozenge * 0.35, proud + 0.03]], [lozenge, 0.02], gold, { side: [-1, 1, 0] }); // prettier-ignore
      }
      for (const y of [up - 0.03, up + high + 0.03])
        beam(
          gilt,
          [
            [-long / 2 - 0.05, y, proud + 0.01],
            [long / 2 + 0.05, y, proud + 0.01],
          ],
          [0.04, 0.05],
          gold,
        );
    });
    return {};
  },
);

/**
 * A door in the side of a body, `ahead` of its middle: a painted leaf in a gilt frame, hinged in front, with a window in its upper half and a
 * handle. Joints: `step`, under its foot, looking out; `sill`, where one steps in.
 */
export const coachDoor = definePart(
  'coachDoor',
  {
    ahead: [0, -7, 7, 'm'],
    wide: [0.66, 0.3, 2.4, 'm'],
    high: [null, 0.5, 3.6, 'm'],
    window: [0.36, 0, 0.8],
    proud: [0.045, 0, 0.3, 'm'],
    paint: [PAINT],
    gilt: [GILT],
    glass: [0x101418],
    iron: [IRON],
  },
  (into, own) => {
    const { fits, wide, window: open, proud, detail } = own,
      front = frontOf(own),
      x = own.ahead * front,
      high = own.high ?? (fits?.deep ?? 1.45) - 0.08,
      gold = C(own.gilt),
      face = C(own.paint);
    within(into, own, ['paint', 'gilt', 'trim'], (paint, gilt, iron) => {
      beam(paint, uprightAt(x, [0, high], proud), [wide, 0.05], face);
      if (open) beam(paint, uprightAt(x, [high * (0.92 - open), high * 0.92], proud + 0.02), [wide - 0.16, 0.03], C(own.glass));
      if (detail > 1) return;
      const z = proud + 0.02;
      for (const y of [0.03, high * (0.9 - open), high - 0.03])
        beam(
          gilt,
          [
            [x - wide / 2, y, z],
            [x + wide / 2, y, z],
          ],
          [0.03, 0.05],
          gold,
        );
      for (const side of [-1, 1]) beam(gilt, uprightAt(x + side * (wide / 2 - 0.02), [0, high], z), [0.04, 0.03], gold);
      const back = x - front * (wide / 2 - 0.1),
        hung = x + front * (wide / 2);
      beam(iron, uprightAt(back, [high * 0.48, high * 0.48 - 0.1], z + 0.04), [0.022, 0.022], gold);
      for (const y of [0.16, 0.84]) beam(iron, uprightAt(hung, [high * y - 0.05, high * y + 0.05], z), [0.035, 0.035], C(own.iron));
    });
    return { sill: jointOn(own, [x, 0, proud], wide, high), step: { ...jointOn(own, [x, 0, 0], wide, high), front } };
  },
);

/**
 * A lamp in an iron cage, held out from what it stands on by a bracket. Joint: `flame`, where a scene puts its light.
 */
export const coachLamp = definePart(
  'coachLamp',
  { high: [0.3, 0.06, 1.5, 'm'], proud: [0.12, 0, 1, 'm'], lit: [0xffc070], iron: [IRON] },
  (into, own) => {
    const { high, proud, detail } = own,
      metal = C(own.iron),
      wide = high * 0.52,
      z = proud + wide / 2;
    within(into, own, ['light', 'trim'], (light, iron) => {
      beam(light, uprightAt(0, [high * 0.12, high * 0.74], z), [wide * 0.8, wide * 0.8], C(own.lit));
      beam(iron, uprightAt(0, [0, high * 0.12], z), [wide, wide], metal);
      beam(iron, uprightAt(0, [high * 0.74, high], z), [wide * 1.15, wide * 1.15], metal, { taper: 0.45 });
      if (detail) return;
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        const at = [sx * wide * 0.44, sz * wide * 0.44 + z];
        beam(
          iron,
          [
            [at[0], high * 0.1, at[1]],
            [at[0], high * 0.76, at[1]],
          ],
          [0.014, 0.014],
          metal,
          { ends: false },
        );
      }
      beam(
        iron,
        [
          [0, high * 0.06, 0],
          [0, high * 0.06, z],
        ],
        [0.03, 0.03],
        metal,
      );
    });
    return { flame: jointOn(own, [0, high * 0.4, z], wide, high) };
  },
);

/**
 * The box a coach is driven from, before the front of its body: a board for the feet `up` from the floor and reaching `long` ahead, and
 * a seat `high` above that on two irons. Joint: `seat`, the middle of its top.
 */
export const boxSeat = definePart(
  'boxSeat',
  {
    wide: [null, 0.4, 4, 'm'],
    long: [0.8, 0.3, 2.5, 'm'],
    up: [0.28, -1, 2, 'm'],
    high: [0.44, 0.1, 1.5, 'm'],
    deep: [0.42, 0.2, 1.2, 'm'],
    wood: [WOOD],
    iron: [IRON],
  },
  (into, own) => {
    const { fits, long, up, high, deep, detail } = own,
      wide = own.wide ?? (fits?.wide ?? 1.44) * 0.86,
      tone = woodOf(own.wood, own.seed),
      metal = C(own.iron),
      middle = deep / 2 + 0.06,
      seat = up + high;
    within(into, own, ['wood', 'trim'], (timber, iron) => {
      beam(
        timber,
        [
          [0, up, 0],
          [0, up, long],
        ],
        [wide, 0.06],
        dim(tone(), 0.85),
      );
      beam(
        timber,
        [
          [0, up + 0.02, long - 0.02],
          [0, up + 0.24, long + 0.14],
        ],
        [wide, 0.04],
        tone(),
        { side: [1, 0, 0] },
      ); // the board the feet stand against
      beam(timber, acrossAt(wide * 0.47, seat - 0.05, middle), [deep, 0.1], tone());
      if (detail > 1) return;
      for (const side of [-1, 1]) {
        const x = side * wide * 0.42;
        beam(iron, uprightAt(x, [up, seat - 0.1], middle), [0.07, 0.07], metal);
        beam(
          iron,
          [
            [x, up - 0.04, long * 0.8],
            [x, up - 0.34, 0.02],
          ],
          [0.045, 0.045],
          metal,
        );
        beam(
          iron,
          [
            [side * wide * 0.47, seat, middle],
            [side * wide * 0.47, seat + 0.16, middle - deep * 0.3],
          ],
          [0.03, 0.03],
          metal,
        );
      }
    });
    return { seat: jointOn(own, [0, seat, middle], wide, deep), foot: jointOn(own, [0, up + 0.03, long * 0.75], wide, long / 2) };
  },
);

/**
 * A boot behind a body, for what must keep dry: a box with a lid and two straps, `up` from the floor. Joint: `lid`, the middle of its top.
 */
export const coachBoot = definePart(
  'coachBoot',
  {
    wide: [null, 0.3, 4, 'm'],
    long: [0.5, 0.2, 2, 'm'],
    high: [0.6, 0.2, 2, 'm'],
    up: [0.06, -0.5, 2, 'm'],
    paint: [PAINT],
    leather: [0x3a2c20],
  },
  (into, own) => {
    const { fits, long, high, up, detail } = own,
      wide = own.wide ?? (fits?.wide ?? 1.44) * 0.84,
      face = dim(C(own.paint), 0.85);
    within(into, own, ['paint', 'trim'], (paint, trim) => {
      beam(paint, uprightAt(0, [up, up + high - 0.05], long / 2), [wide, long], face);
      beam(paint, uprightAt(0, [up + high - 0.05, up + high], long / 2), [wide + 0.05, long + 0.05], dim(face, 1.2));
      if (detail) return;
      for (const side of [-1, 1]) {
        const x = side * wide * 0.28;
        beam(
          trim,
          [
            [x, up, long + 0.008],
            [x, up + high, long + 0.03],
          ],
          [0.05, 0.012],
          C(own.leather),
        );
        beam(
          trim,
          [
            [x, up + high + 0.006, 0],
            [x, up + high + 0.006, long + 0.03],
          ],
          [0.05, 0.012],
          C(own.leather),
        );
      }
    });
    return { lid: jointOn(own, [0, up + high, long / 2], wide, long) };
  },
);

/**
 * A rail round a roof, or round any deck, `high` on posts, so that what lies there stays. Joint: `deck`, the middle of what it goes round.
 */
export const roofRail = definePart(
  'roofRail',
  {
    long: [null, 0.4, 14, 'm'],
    wide: [null, 0.3, 5, 'm'],
    high: [0.24, 0.05, 1.5, 'm'],
    posts: [null, 2, 24],
    ends: [true],
    gilt: [GILT],
    iron: [IRON],
  },
  (into, own) => {
    const { fits, high, detail } = own,
      long = own.long ?? (fits?.deep ?? 2.6) - 0.06,
      wide = own.wide ?? (fits?.wide ?? 1.44) - 0.06,
      posts = own.posts ?? Math.max(3, Math.round(long / 0.8) + 1),
      gold = C(own.gilt),
      metal = C(own.iron);
    within(into, own, ['gilt', 'trim'], (gilt, iron) => {
      for (const side of [-1, 1]) {
        const x = (side * wide) / 2;
        beam(
          gilt,
          [
            [x, high, -long / 2],
            [x, high, long / 2],
          ],
          [0.045, 0.045],
          gold,
        );
        if (own.ends) beam(gilt, acrossAt(wide / 2, high, (side * long) / 2), [0.045, 0.045], gold);
        if (detail > 1) continue;
        for (let k = 0; k < posts; k++) {
          const z = (k / (posts - 1) - 0.5) * (long - 0.04);
          beam(iron, uprightAt(x, [0, high], z), [0.036, 0.036], metal, { ends: false });
        }
      }
    });
    return { deck: jointOn(own, [0, 0, 0], wide, long) };
  },
);
