/**
 * What parts a large room without shutting it: a low wall with a coping, which may hold earth for plants along its top, or a screen of glass. It stands upright at its joint, x along it, alike from
 * both sides.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { lowWall } from 'roamwright/geometry/props/room-divider-parts.js';
 *
 * lowWall(new GeometryBuilder(), { wide: 4, high: 1.05, screen: 0.5 });
 * lowWall(new GeometryBuilder(), { wide: 3, deep: 0.55, trough: 0.3 }); // a planted divider
 * lowWall(new GeometryBuilder(), { wide: 8, high: 0.6, of: 'stone', kick: 0, coping: 0, ease: 0.025 }); // cast in one piece
 * ```
 *
 * @level part
 * @need a low wall or a screen between two parts of one room, a balustrade of masonry, a bed of plants that parts a hall
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { FACES, OVER, UNDER, joinersBench, standAt, within } from './craft.js';
import { metalBench, STEEL } from './sheet-metal.js';

const EARTH = 0x3a2c20;

/** The wall. Joints: `top`, and with `trough` the `soil` in it. */
export const lowWall = definePart(
  'lowWall',
  {
    wide: [2, 0.2, 100, 'm'],
    high: [1.05, 0.1, 2.5, 'm'],
    deep: [0.16, 0.04, 2, 'm'],
    ease: [0, 0, 0.3, 'm'], // bevel of a solid wall without coping
    kick: [0.1, 0, 0.6, 'm'], // the strip along its foot, where shoes reach it
    coping: [0.045, 0, 0.4, 'm'], // how thick that is; 0 for none
    over: [0.02, 0, 0.4, 'm'], // how far it stands out
    trough: [0, 0, 1, 'm'], // how deep the earth in it goes; 0 for a wall that is solid
    screen: [0, 0, 2, 'm'], // how high a screen of glass stands on it
    every: [1.2, 0.2, 6, 'm'], // from one joint of coping and glass to the next, at most
    of: ['cloth'], // plaster and paint; 'stone', 'wood', 'polished'
    color: [0xe4dfd2],
    foot: [0x55524d], // the colour of its strip
    capOf: ['wood'],
    cap: [0x8a5a38],
    glass: [0xd3dedc],
  },
  (into, own) => {
    const { wide, high, deep, kick, coping, over, trough, screen, every, of, color, foot, capOf, cap, glass } = own,
      [x, z] = [wide / 2, deep / 2],
      top = high - coping,
      lengths = Math.max(1, Math.ceil(wide / every)),
      rim = trough ? Math.min(0.05, deep * 0.25) : 0;
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, color);
      // A cast wall has no joints in the bevel. Keep the full width where a cap or the sides of a trough sit.
      const bevel = !rim && !coping ? own.ease : 0,
        blocks = bevel ? 1 : lengths;
      for (let i = 0; i < blocks; i++) {
        const [from, to] = [i, i + 1].map(k => -x + (k * wide) / blocks);
        if (!rim) casing([from, kick, -z], [to, top, z], { ease: bevel, against: UNDER });
        else {
          casing([from, kick, -z], [to, top - trough, z], { ease: 0, against: UNDER });
          for (const s of [-1, 1]) casing([from, top - trough, s > 0 ? z - rim : -z], [to, top, s > 0 ? z : -z + rim], { ease: 0 });
        }
      }
      if (rim) for (const s of [-1, 1]) casing([s > 0 ? x - rim : -x, top - trough, -z + rim], [s > 0 ? x : -x + rim, top, z - rim], { ease: 0, against: FACES }); // prettier-ignore
      if (kick) metalBench(builder, own, foot).casing([-x, 0, -z + 0.008], [x, kick, z - 0.008], { ease: 0, against: OVER });
    });
    if (rim)
      within(into, 'clay', own, builder =>
        metalBench(builder, own, EARTH).casing([-x + rim, top - trough, -z + rim], [x - rim, top - 0.03, z - rim], {
          ease: 0,
          against: UNDER,
        }),
      );
    if (coping)
      within(into, capOf, own, builder => {
        const { board } = joinersBench(builder, { ...own, wear: 0.4 }, cap),
          y = high - coping / 2;
        for (let i = 0; i < lengths; i++) {
          const [from, to] = [i, i + 1].map(k => -x - over + (k * (wide + over * 2)) / lengths);
          if (!rim) board([from, y, 0], [to, y, 0], deep + over * 2, coping);
          else
            for (const s of [-1, 1])
              board([from, y, s * (z - rim / 2 + over / 2)], [to, y, s * (z - rim / 2 + over / 2)], rim + over, coping);
        }
        if (rim) for (const s of [-1, 1]) board([s * (x - rim / 2 + over / 2), y, -z + rim], [s * (x - rim / 2 + over / 2), y, z - rim], rim + over, coping); // prettier-ignore
      });
    if (screen) {
      within(into, 'polished', own, builder => {
        const { tube } = metalBench(builder, own, STEEL);
        for (let i = 0; i <= lengths; i++) {
          const at = -x + 0.03 + (i * (wide - 0.06)) / lengths;
          tube([[at, high, 0], [at, high + screen, 0]], { thick: 0.022 }); // prettier-ignore
        }
        tube([[-x + 0.03, high + screen, 0], [x - 0.03, high + screen, 0]], { thick: 0.022 }); // prettier-ignore
      });
      within(into, 'clear', own, builder => {
        const { casing } = metalBench(builder, own, glass);
        for (let i = 0; i < lengths; i++) {
          const [from, to] = [i, i + 1].map(k => -x + 0.03 + (k * (wide - 0.06)) / lengths);
          casing([from + 0.02, high + 0.04, -0.004], [to - 0.02, high + screen - 0.02, 0.004]);
        }
      });
    }
    return {
      top: standAt(own, [0, high, 0], wide, deep),
      ...(rim && { soil: standAt(own, [0, top - 0.03, 0], wide - rim * 2, deep - rim * 2) }),
    };
  },
);
