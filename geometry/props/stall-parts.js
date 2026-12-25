/**
 * What a market stall is put together from: its frame of posts with a counter and a shelf between them, and the awning over it.
 *
 * @level part
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { catenaryCanvas } from '../cloth/catenary-canvas.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { BESIDE, FACES, joinersBench, OVER, standAt, UNDER, within } from './craft.js';
import { weld } from './shared-corners.js';
import { bentRod } from './turned.js';
import { WOODEN } from './plank-top.js';

const POST_IN = 0.09, // metres the posts stand in from the ends of the counter
  RAIL = 0.055, // metres: how high the rails between them are
  UNDER_CANVAS = 0.13, // metres from the head of a post to the bar between two, clear of the canvas that sags there
  OVER_POSTS = 0.045, // metres the canvas lies over the heads of the posts
  BOARDED = 0.2; // metres: about how high one of the boards that close a side is

/**
 * Four posts with rails between them, the back pair higher, so that rain runs off to the front. Its front is to +z, and who sells stands
 * behind it. Joints: `counter` and `shelf` for the boards on its rails, `eaves` for an awning, `beside` and `behind` on the ground, and
 * `ledge` on a boarded back, for a shelf there.
 */
export const stallFrame = definePart(
  'stallFrame',
  {
    wide: [2.5, 0.5, 20, 'm'], // of its counter
    deep: [1.13, 0.3, 4, 'm'],
    counter: [0.85, 0.2, 2, 'm'], // how high its top is
    shelf: [0.35, 0, 1.6, 'm'], // how high the shelf under it is, 0 for none
    high: [2.06, 0.5, 5, 'm'], // of the front posts
    rise: [0.46, 0, 2, 'm'], // how much higher the back ones are
    post: [0.075, 0.02, 0.4, 'm'],
    sunk: [0, 0, 2, 'm'], // how far the posts go into the ground: as much as it falls under the stall
    boarded: [[]], // the sides that are closed with boards: 'front' and 'sides' up to the counter, 'back' to the eaves
    thick: [0.035, 0.005, 0.2, 'm'], // of the counter's boards
    ...WOODEN,
  },
  (into, own) => {
    const { wide, deep, counter, shelf, high, rise, post, sunk, boarded, thick, wood, detail } = own,
      x = wide / 2 - POST_IN,
      z = deep / 2 - post / 2 - 0.01,
      plank = 0.018;
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood),
        rail = (from, to, y) => board([from[0], y, from[1]], [to[0], y, to[1]], RAIL, post * 0.6, { across: [0, 1, 0], tone: 0.92, against: detail ? [...BESIDE, ...FACES] : [] }); // prettier-ignore
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          board([sx * x, -sunk, sz * z], [sx * x, high + (sz < 0 ? rise : 0), sz * z], post, post, { tones: [0.75, 1], against: UNDER });
      for (const y of [counter - thick - RAIL / 2, ...(shelf ? [shelf - thick - RAIL / 2] : [])]) {
        for (const sz of [-1, 1]) rail([-x, sz * z], [x, sz * z], y);
        for (const sx of [-1, 1]) rail([sx * x, -z], [sx * x, z], y);
      }
      // the bars its awning is tied to
      rail([-x, z], [x, z], high - UNDER_CANVAS);
      rail([-x, -z], [x, -z], high + rise - UNDER_CANVAS);

      // a side closed from the ground up to `top`, seen from outside and, over the counter, from within
      const close = (from, to, out, top) => {
        const rows = detail > 1 ? 1 : Math.max(1, Math.round(top / BOARDED)),
          each = top / rows;
        for (let row = 0; row < rows; row++)
          board([from[0], each * (row + 0.5), from[1]], [to[0], each * (row + 0.5), to[1]], each - 0.004, plank, {
            across: [0, 1, 0],
            tone: row ? 1 : 0.85,
            against: detail
              ? [...(row ? UNDER : []), ...(row < rows - 1 ? OVER : []), ...(top > counter ? [] : [out.map(way => -way)])]
              : [],
          });
      };
      const outer = post / 2 + plank / 2;
      if (boarded.includes('front')) close([-wide / 2 + 0.03, z + outer], [wide / 2 - 0.03, z + outer], [0, 0, 1], counter - thick);
      if (boarded.includes('back')) close([-x, -z - outer], [x, -z - outer], [0, 0, -1], high + rise - UNDER_CANVAS);
      if (boarded.includes('sides'))
        for (const s of [-1, 1]) close([s * (x + outer), -z], [s * (x + outer), z], [s, 0, 0], counter - thick);
    });
    return {
      counter: standAt(own, [0, counter, 0], wide, deep, { high: high - counter }),
      ...(shelf && { shelf: standAt(own, [0, shelf, 0], wide - POST_IN * 2, deep - 0.18, { high: counter - thick - RAIL - shelf }) }),
      eaves: { ...standAt(own, [0, high + OVER_POSTS, 0], x * 2 + post, z * 2 + post), rise },
      ledge: standAt(own, [0, high * 0.63, -z + post], x * 2 * 0.72, 0.24),
      beside: standAt(own, [wide / 2 + 0.4, 0, -0.2], 0.8, 0.8),
      behind: standAt(own, [-wide * 0.2, 0, -deep / 2 - 0.2], 0.6, 0.5),
    };
  },
);

/**
 * A canvas stretched from the back of a frame down to its front, sagging between its corners, with a fringe hanging along the front and
 * ropes at the corners. Joints: none; nothing stands on it.
 */
export const awning = definePart(
  'awning',
  {
    wide: [null, 0.3, 30, 'm'], // as wide as the frame it is on, if not said; `deep` and `rise` likewise
    deep: [null, 0.3, 10, 'm'],
    rise: [null, -3, 3, 'm'],
    over: [0.16, 0, 1.5, 'm'], // how far it stands out over the frame at its sides and its back; as far again in front
    stripes: [7, 1, 60], // breadths of canvas sewn together
    canvas: [0x8a3a30], // every other one of them
    stripe: [0xd8cfb8], // and those between
    through: [false], // its stripes show from below too, as those of thin dyed cloth do
    sag: [0.12, 0, 1, 'm'],
    fringe: [0.22, 0, 2, 'm'], // how far it hangs down in front, 0 for not at all
    rope: [[0.42, 0.36, 0.26]],
  },
  (into, own) => {
    const { fits, over, stripes, canvas, stripe, through, sag, fringe, rope, detail, seed } = own,
      x = (own.wide ?? fits?.wide ?? 2.4) / 2 + over,
      half = (own.deep ?? fits?.deep ?? 1.1) / 2,
      rise = own.rise ?? fits?.rise ?? 0.46,
      [back, front] = [-half - over, half + over * 1.6],
      slope = rise / (half * 2),
      [high, low] = [rise + slope * over, -slope * over * 1.6],
      [dyed, pale] = [C(canvas), C(stripe)],
      breadth = u => Math.min(stripes - 1, Math.floor(u * stripes)),
      columns = stripes * (detail > 1 ? 1 : Math.max(1, Math.round(((x * 2) / stripes) * 4.5))),
      sheet = (builder, corners, more) =>
        weld(builder, welded => catenaryCanvas(welded, corners, { columns, panelsU: stripes, sharp: true, seed, ...more }));
    within(into, 'cloth', own, builder => {
      sheet(
        builder,
        [
          [-x, high, back],
          [x, high, back],
          [x, low, front],
          [-x, low, front],
        ],
        {
          rows: detail > 1 ? 2 : 4,
          sag,
          edgeSagU: 0.55,
          edgeSagV: 0.18,
          scallopU: 0.03,
          scallopV: 0.035,
          scallopCountV: stripes,
          seamDarken: 0.14,
          panelVariation: 0.04,
          hemDarken: 0.08,
          color: u => (breadth(u) % 2 ? dyed : pale),
          back: through || dim(pale, 0.55),
        },
      );
      if (fringe)
        sheet(
          builder,
          [
            [-x, low, front],
            [x, low, front],
            [x, low - fringe, front],
            [-x, low - fringe, front],
          ],
          {
            rows: detail > 1 ? 1 : 2,
            sag: sag * 0.55, // it follows the front edge it is sewn to
            edgeSagU: 1,
            edgeSagV: 0,
            scallopV: fringe * 0.25,
            scallopCountV: stripes,
            seamDarken: 0.12,
            hemDarken: 0.12,
            color: u => (breadth(u) % 2 ? pale : dyed),
            back: dim(dyed, 0.5),
          },
        );
      if (detail < 2)
        for (const sx of [-1, 1])
          for (const [y, z] of [
            [high - slope * over, -half],
            [0, half],
          ])
            bentRod(builder, [[sx * (x - over), y - 0.03, z], [sx * (x - 0.09), y - 0.19, z + 0.06]], { thick: 0.015, sides: 4 }, C(rope)); // prettier-ignore
    });
    return {};
  },
);
