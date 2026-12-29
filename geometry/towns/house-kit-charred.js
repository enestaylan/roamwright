/**
 * What a fire leaves of a house. A roofless shell: broken walls, fallen beams and rubble (the house kit's form `ruin`, built for
 * any spec whose `ruin` is under 1). Or a house whose pitched roof burned: charred rafters over the bare wall heads, with the
 * house open to the sky under them. A spec asks for that with `charred: true` (town-burned.js's `burnHouse` sets it), in the
 * forms `gable`, `hip` and `tower`. Near they are built with the house kit, far as instanced blocks. Worker-safe.
 *
 * ```js
 * const { kitRuin } = createCharredForms({ U: createUnitShapes(), kitPush() {}, kitPop() {}, black: [0.01, 0.01, 0.01] });
 * ```
 *
 * @level whole
 * @need houses burnt out: broken walls, black beams, a roof half gone
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp } from '../../math/numbers/scalar.js';
import { facePut } from './house-kit-frame.js';
import { kitSoot } from './house-kit-marks.js';
import { C, TRS, stick } from '../builder/primitives.js';

const TIMBER = 0x1b1714, // burnt timber
  ASH = 0x24211e, // the gutted floor under it: ash and fallen char
  WALL = 0.5, // metres: a wall's thickness at its head, round the gutted middle
  FLOOR = 0.2, // metres the ash stands over the wall's foot of the roof, so it never lies in the wall's own top
  BAY = 1.15, // metres between rafters
  STANDING = 0.7, // the share of rafters that still reach the ridge
  GONE = 0.16, // and the share burned away to the wall
  TILES = 0.35, // the last tiles' share of the roof's colour, under their soot
  ENDS = 0.6, // a gable wall's share of the wall's colour, blackened by the roof that burned against it
  SALT = 0xc4a7;

const linear = hex => C(hex);

/**
 * Builds a charred roof into a house kit, in the frame of the roof: its ridge along local x, y 0 at the wall heads.
 * @param {object} kit - A house kit's kit (`kitNew`), its frame at the roof.
 * @param {object} o
 * @param {object} o.U - The unit shapes.
 * @param {number} o.seed - The house's seed: a stream of the roof's own, so the house's draws are left alone.
 * @param {number} o.length - Metres along the ridge, wall to wall.
 * @param {number} o.span - Metres across it.
 * @param {number} o.rise - Metres from the wall heads to the ridge.
 * @param {boolean} [o.hip] - A hipped roof: no gable walls, the ridge short of the ends by half the span.
 * @param {number[]} o.wall - The walls' linear colour.
 * @param {number[]} o.tiles - The roof's linear colour, before the fire.
 * @param {object} [o.gable] - The kit part the gable walls are of (`kit.wall`).
 */
export function kitCharredRoof(kit, { U: shapes, seed, length, span, rise, hip = false, wall, tiles, gable = kit.wall }) {
  const rand = mulberry32(seed ^ SALT),
    half = span / 2,
    end = length / 2,
    ridgeEnd = hip ? Math.max(0, end - half) : end,
    timber = () => C(TIMBER, 0.25, rand),
    beam = (a, b, thick) => stick(kit.wood, a, b, thick, timber(), shapes.box);
  kit.stone.box(0, -0.05, 0, length - WALL * 2, 0.05 + FLOOR, span - WALL * 2, linear(ASH));
  // the wall heads, broken where the roof tore away from them
  for (const [along, across] of [
    [length, half - WALL / 2],
    [span, end - WALL / 2],
  ]) {
    const n = Math.max(2, Math.round(along / 1.6)),
      step = along / n;
    for (const side of [-1, 1])
      for (let i = 0; i < n; i++) {
        const at = (i + 0.5 - n / 2) * step,
          high = rand() * 0.55,
          col = dim(wall, 0.45 + rand() * 0.3);
        if (high < 0.12) continue;
        if (along === length) kit.stone.box(at, -0.02, side * across, step, high, WALL, col);
        else kit.stone.box(side * across, -0.02, at, WALL, high, step, col);
      }
  }
  if (!hip)
    for (const side of [-1, 1]) {
      const left = 0.55 + rand() * 0.45; // how much of the gable the fire left standing
      gable.add(shapes.prism, dim(wall, ENDS), TRS(side * (end - WALL / 2), 0, 0, span * left, (rise - 0.05) * left, WALL, Math.PI / 2));
    }
  // the ridge beam, burned through at one place and sagging to it
  const breakAt = (rand() - 0.5) * ridgeEnd,
    gap = 0.6 + rand() * 1.8,
    sag = 0.15 + rand() * 0.35,
    ridgeAt = x => rise - 0.16 - sag * Math.max(0, 1 - Math.abs(x - breakAt) / (ridgeEnd + 0.01));
  for (const side of [-1, 1]) {
    const from = breakAt + (side * gap) / 2,
      to = side * ridgeEnd;
    if ((to - from) * side > 0.4) beam([from, ridgeAt(from), 0], [to, ridgeAt(to), 0], 0.2);
  }
  // the rafters: whole to the ridge, burned short, or gone; a tie across some pairs
  const n = Math.max(2, Math.round((length - WALL) / BAY));
  for (let i = 0; i <= n; i++) {
    const x = (i / n - 0.5) * (length - WALL),
      reach = Math.min(1, (end - Math.abs(x)) / Math.max(0.01, end - ridgeEnd)), // a hip's outer rafters stop at its corner beams
      top = hip ? reach : 1,
      ridged = Math.abs(x - breakAt) > gap / 2;
    for (const side of [-1, 1]) {
      const draw = rand();
      if (draw < GONE || top < 0.15) continue;
      const share = top * (draw < GONE + STANDING && ridged ? 1 : 0.25 + rand() * 0.5),
        lean = share < top ? (rand() - 0.5) * 0.5 : 0;
      beam([x, 0, side * (half - 0.12)], [x + lean, (ridgeAt(x) - 0.04) * share, side * (half - 0.12) * (1 - share)], 0.15);
    }
    if (i % 3 === 1 && top === 1 && rand() < 0.75) beam([x, rise * 0.45, -half * 0.55], [x, rise * 0.45, half * 0.55], 0.13);
  }
  if (hip)
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        if (rand() < 0.8) beam([sx * (end - 0.1), 0, sz * (half - 0.1)], [sx * ridgeEnd, ridgeAt(sx * ridgeEnd), 0], 0.18);
  // a last patch of tiles, black with soot, low on one slope
  if (!hip && length > 4) {
    const slope = Math.hypot(half, rise),
      pitch = Math.atan2(rise, half),
      side = rand() < 0.5 ? 1 : -1,
      wide = Math.min(length * 0.42, 1.6 + rand() * 2.4),
      long = slope * (0.35 + rand() * 0.25),
      down = slope - long / 2 + 0.2, // along the slope from the ridge to the patch's middle
      x = (rand() < 0.5 ? -1 : 1) * (end - wide / 2 - 0.1);
    kit.roof.add(
      shapes.box,
      dim(tiles, TILES),
      TRS(x, rise - Math.sin(pitch) * down + 0.06, side * Math.cos(pitch) * down, wide, 0.12, long, 0, side * pitch),
    );
  }
  // timbers fallen across the walls
  for (let k = 0; k < 2; k++) {
    const x = (rand() - 0.5) * length * 0.6,
      side = rand() < 0.5 ? -1 : 1;
    beam([x, FLOOR, -side * half * rand() * 0.5], [x + (rand() - 0.5) * 2.5, 0.5 + rand() * rise * 0.5, side * (half + 0.35)], 0.19);
  }
}

/**
 * The burned forms of a house kit, bound to its parts.
 * @param {object} o
 * @param {object} o.U - The unit shapes.
 * @param {Function} o.kitPush - The kit frame's push.
 * @param {Function} o.kitPop - The kit frame's pop.
 * @param {number[]} o.black - The palette's black, for the dark behind a shell's openings.
 * @returns {{ kitRuin: Function, charredHip: Function, charredGable: Function }} `kitRuin(kit, house, spec)`, the shell; and the
 *   roofs over walls `w` by `d` whose heads are at `y`: `charredHip(kit, spec, y, w, d)`, its ridge along the longer side, and
 *   `charredGable(kit, spec, y, w, d, gable)`, its ridge along the front for a spec's `turn`, its gable walls of the part `gable`.
 */
export function createCharredForms({ U: shapes, kitPush, kitPop, black }) {
  // A ruin: a plinth, four broken walls whose tops step down course by course, fallen beams and rubble round it.
  function kitRuin(kit, house, s) {
    const { R: rand } = house,
      width = s.w,
      depth = s.d,
      height = s.h,
      thick = 0.55,
      stone = s.col;
    kit.stone.box(0, -1.7, 0, width + 0.2, 1.85, depth + 0.2, house.plinth);
    for (let face = 0; face < 4; face++) {
      const fw = face < 2 ? width : depth - thick * 2,
        ns = Math.max(2, Math.round(fw / 2.2)),
        sw = fw / ns,
        put = facePut(face, width / 2 - thick, depth / 2 - thick);
      for (let k = 0; k < ns; k++) {
        // a broken wall gives way course by course: sound to some height, then stepping back toward one end, so its top rakes down in steps
        const standing = height * (0.35 + 0.65 * rand()) * (rand() < 0.15 ? 0.25 : 1),
          u = (k + 0.5 - ns / 2) * sw,
          colour = dim(stone, 0.82 + rand() * 0.36),
          pierWidth = sw + 0.002; // a hair into the next, whose stone has another tone
        const blockFoot = standing * (0.5 + 0.2 * rand()),
          side = (k + face) % 2 ? 1 : -1,
          cut = 0.45 + 0.45 * rand(),
          nC = Math.max(1, Math.round((standing - blockFoot) / 0.38)),
          courseHigh = (standing - blockFoot) / nC;
        put(kit.stone, shapes.box, colour, u, 0, thick / 2, pierWidth, blockFoot, thick);
        for (let j = 0; j < nC; j++) {
          const ww = clamp(pierWidth * (1 - (cut * (j + 1)) / nC) + (rand() - 0.5) * 0.35, 0.3, pierWidth);
          put(
            kit.stone,
            shapes.box,
            dim(colour, 0.92 + rand() * 0.14),
            u - (side * (pierWidth - ww)) / 2,
            blockFoot + j * courseHigh,
            thick / 2 + (rand() - 0.5) * 0.05,
            ww,
            courseHigh + 0.01,
            thick,
          );
        }
        if (blockFoot > 2.9 && rand() < 0.65) {
          const wh = Math.min(1.3, blockFoot - 1.75);
          put(kit.cloth, shapes.quad, black, u, 1.0, thick + 0.02, 0.8, wh, 1);
          put(kit.stone, shapes.boxF, dim(colour, 1.2), u, 0.86, thick + 0.06, 1.1, 0.12, 0.14);
          kitSoot(kit, put, {
            u,
            bottom: 1.0 + wh,
            width: 1.3,
            height: Math.min(1.8, blockFoot - 1.0 - wh + 0.4),
            seed: u * 0.37 + face * 0.21 + standing * 0.13,
            out: thick,
          });
        }
        if (rand() < 0.35)
          put(kit.stone, shapes.rock, colour, u + side * pierWidth * 0.28, blockFoot - 0.25, thick / 2, 0.8, 0.55, thick * 1.4);
      }
    }
    const nb = 2 + ((rand() * 3) | 0);
    for (let q = 0; q < nb; q++)
      kit.wood.add(
        shapes.box,
        C(0x1c1714, 0.25, rand),
        TRS(
          (rand() - 0.5) * width * 0.6,
          0.15,
          (rand() - 0.5) * depth * 0.6,
          0.22,
          2.4 + rand() * Math.min(width, depth) * 0.6,
          0.22,
          rand() * 6,
          0.5 + rand() * 0.9,
          (rand() - 0.5) * 0.8,
        ),
      );
    for (let q = 0; q < 6; q++)
      kit.stone.add(
        shapes.rock,
        dim(stone, 0.8 + rand() * 0.4),
        TRS(
          (rand() - 0.5) * (width + 2.5),
          -0.2,
          (rand() - 0.5) * (depth + 2.5),
          0.6 + rand() * 1.3,
          0.4 + rand() * 0.8,
          0.6 + rand() * 1.3,
          rand() * 6,
          rand(),
          rand(),
        ),
      );
  }

  // A burned roof over walls `w` by `d`, its ridge along the front (`along`) or away from it.
  function charredRoof(kit, s, y, w, d, along, more) {
    kitPush(0, y, 0, along ? 0 : Math.PI / 2);
    kitCharredRoof(kit, {
      U: shapes,
      seed: s.seed,
      length: along ? w : d,
      span: along ? d : w,
      rise: s.rise,
      wall: s.col,
      tiles: s.rc,
      ...more,
    });
    kitPop();
  }
  const charredHip = (kit, s, y, w, d) => charredRoof(kit, s, y, w, d, w >= d, { hip: true }),
    charredGable = (kit, s, y, w, d, gable) => charredRoof(kit, s, y, w, d, s.turn, { gable });
  return { kitRuin, charredHip, charredGable };
}

/**
 * The far version of a gutted house over its walls: the ash inside them and, of a pitched roof, its blackened gable walls and
 * what is left of its ridge beam. No roof covers it.
 * @param {{add: Function}} town - Takes the distant blocks: `add(kind, x, y, z, sx, sy, sz, rot, color)` returns a block's id.
 * @param {object} spec - The house's spec.
 * @param {{x: number, y: number, z: number, w: number, d: number, rot: number}} top - The wall heads: their middle, sides and rotation (`rot`, radians).
 * @param {boolean} [roofed] - Whether a pitched roof burned over it (a shell's fell in with its walls).
 * @returns {Array<*>} The blocks' ids.
 */
export function farCharredRoof(town, spec, { x, y, z, w, d, rot }, roofed = true) {
  const ids = [town.add('box', x, y, z, w - WALL * 2, FLOOR, d - WALL * 2, rot, linear(ASH))];
  if (!roofed) return ids;
  const hip = spec.form !== 'gable',
    turned = hip ? w > d : spec.turn,
    ry = turned ? rot + Math.PI / 2 : rot,
    length = turned ? w : d,
    span = turned ? d : w,
    ridge = hip ? Math.max(1.2, length - span) : length;
  if (!hip)
    for (const side of [-1, 1]) {
      const along = side * (length / 2 - WALL / 2);
      ids.push(
        town.add(
          'gable',
          x + Math.sin(ry) * along,
          y,
          z + Math.cos(ry) * along,
          span * 0.8,
          spec.rise * 0.8,
          WALL,
          ry,
          dim(spec.col, ENDS),
        ),
      );
    }
  ids.push(town.add('box', x, y + spec.rise - 0.45, z, 0.24, 0.24, ridge * 0.9, ry, linear(TIMBER)));
  return ids;
}
