/**
 * Slats of wood or metal on a wall, before a window or by themselves to part a room: narrow or broad, upright or lying, whole or broken into bars
 * of staggered lengths, as the metal strips across a shop front's cladding.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { slatPanel } from 'roamwright/geometry/props/slat-parts.js';
 *
 * slatPanel(new GeometryBuilder(), { wide: 4, high: 2.6, wood: 0xb07a45 }); // before a dark board, on the wall behind it
 * slatPanel(new GeometryBuilder(), { wide: 2, high: 1, lying: true, metal: 0x8e9293 }); // ventilation louvres
 * slatPanel(new GeometryBuilder(), { wide: 20, high: 2, lying: true, broad: 0.2, gap: 0.12, run: 4, pause: 1.5, metal: 0x585d65, board: 0xbcbdc1 }); // bars on cladding
 * ```
 *
 * @level part
 * @need wooden slats on a wall, a screen or a fence of slats, a lining of battens
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { FACES, joinersBench, standAt, within } from './craft.js';
import { WOODEN } from './plank-top.js';
import { metalBench } from './sheet-metal.js';

const BEHIND = FACES.filter(([, , out]) => out < 0);

/** Its foot on the floor, the wall behind it at z = 0. Joints: `top`, and `face` in the middle of it, where a clock or a word may hang. */
export const slatPanel = definePart(
  'slatPanel',
  {
    wide: [3, 0.1, 60, 'm'],
    high: [2.6, 0.1, 30, 'm'],
    broad: [0.045, 0.008, 0.6, 'm'], // of a slat
    deep: [0.035, 0.005, 0.6, 'm'],
    gap: [0.045, 0, 1, 'm'], // between two
    lying: [false], // slats from side to side in place of upright ones
    run: [0, 0, 60, 'm'], // mean length of bars fixed to the board, varied by half. Without a board the slats span both rails.
    pause: [1, 0, 30, 'm'], // mean gap along a slat. Zero gap or run leaves the slat whole
    metal: [null], // paint on metal slats and rails, null for wood
    board: [0x2a2623], // the colour of what is behind them; false, and one sees through, with two rails to hold them
    ...WOODEN,
  },
  (into, own) => {
    const { wide, high, broad, deep, gap, lying, run, pause, board, wood, metal, detail } = own,
      [along, tall] = lying ? [high, wide] : [wide, high],
      many = Math.max(1, Math.floor((along + gap) / (broad + gap))),
      step = many > 1 ? (along - broad) / (many - 1) : 0,
      back = board === false ? 0.03 : 0.012,
      // a place told along the row and along a slat, as x and y
      place = (u, v, z) => (lying ? [v - wide / 2, u, z] : [u - wide / 2, v, z]),
      broken = board !== false && run > 0 && pause > 0;
    if (board !== false)
      within(into, 'cloth', own, builder =>
        metalBench(builder, own, board).casing([-wide / 2, 0, 0], [wide / 2, high, back], { against: BEHIND, ease: 0 }),
      );
    within(into, metal === null ? 'wood' : 'iron', own, builder => {
      const lay = metal === null ? joinersBench(builder, own, wood).board : metalBench(builder, own, metal).plate;
      if (detail === 2 && board !== false) {
        // so far off that no gap is seen: one sheet as bright as slats and gaps together
        const filled = broken ? run / (run + pause) : 1;
        lay([0, 0, back + deep / 2], [0, high, back + deep / 2], wide, deep, { tone: 0.55 + (0.4 * broad * filled) / (broad + gap) });
        return;
      }
      const chance = broken && mulberry32(own.seed),
        face = back + deep / 2,
        cut = { step: Infinity, across: lying ? [0, 1, 0] : [1, 0, 0] };
      for (let i = 0; i < many; i++) {
        const u = many > 1 ? broad / 2 + i * step : along / 2;
        if (!broken) {
          lay(place(u, 0, face), place(u, tall, face), broad, deep, cut);
          continue;
        }
        // Start each row before the edge and trim it flush. Omit scraps shorter than the plate is thick.
        const length = Math.max(run, deep);
        for (let v = -chance() * (length + pause); v < tall; ) {
          const end = v + length * (0.5 + chance()),
            from = Math.max(0, v),
            to = Math.min(tall, end);
          if (to - from >= deep) lay(place(u, from, face), place(u, to, face), broad, deep, cut);
          v = end + pause * (0.5 + chance());
        }
      }
      if (board === false)
        for (const share of [0.15, 0.85])
          lay(place(0, tall * share, back / 2), place(along, tall * share, back / 2), 0.06, back, {
            tone: 0.85,
            across: lying ? [1, 0, 0] : [0, 1, 0],
          });
    });
    return {
      top: standAt(own, [0, high, (back + deep) / 2], wide, back + deep),
      face: standAt(own, [0, high / 2, back + deep], wide, 0.02),
    };
  },
);
