/**
 * The parts of a raised or dead town garden: a bed's stone terrace behind its retaining wall and coping, the podium and stair
 * that carry a pavilion up to the top terrace, and a bare tree (a trunk, boughs and twigs, no crown) for a garden whose water
 * has stopped. Built into a house kit in the caller's frame. Worker-safe.
 * @module
 */

import { dim } from '../math/color.js';
import { TAU } from '../math/scalar.js';

const COPING = 0.2; // width of the coping stones round a terrace's top, metres; narrow enough to leave the walks clear
const STEP_RISE = 0.2; // greatest rise of one stair step, metres
const STEP_TREAD = 0.4; // widest tread of one stair step, metres

/**
 * Creates the raised-garden part builders bound to unit shapes and a transform helper.
 * @param {object} options - Shape and transform bindings.
 * @param {object} options.shapes - Unit shapes (`{ taper }`: a tapered limb whose base sits at its origin).
 * @param {Function} options.transform - Transform matrix helper (`TRS(x, y, z, sx, sy, sz, ry, rx, rz)`).
 * @returns {{
 *   terraceBed: (kit: object, x0: number, x1: number, z0: number, z1: number, lift: number, stone: number[]) => void,
 *   podiumStair: (kit: object, edge: number, back: number, halfDepth: number, foot: number, width: number, top: number, stone: number[]) => void,
 *   stairFoot: (edge: number, top: number, least: number) => number,
 *   bareTree: (kit: object, rng: () => number, x: number, y: number, z: number, scale: number, tone: number[]) => void,
 * }} Builders for terraces, the pavilion's podium and stair, and bare trees.
 */
export function createGardenTerrace({ shapes, transform }) {
  /**
   * A bed's terrace: a stone block from the walk up to `lift` under the bed `[x0, x1] x [z0, z1]`, its earth then laid at
   * `lift`, and a coping round its top just outside the bed so the hedges stand inside it.
   */
  function terraceBed(kit, x0, x1, z0, z1, lift, stone) {
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const w = x1 - x0;
    const d = z1 - z0;
    kit.stone.box(cx, -0.1, cz, w, lift, d, stone);
    const cap = dim(stone, 1.08);
    const y = lift - 0.1;
    kit.stone.box(cx, y, z0 - COPING / 2, w + 2 * COPING, 0.26, COPING, cap);
    kit.stone.box(cx, y, z1 + COPING / 2, w + 2 * COPING, 0.26, COPING, cap);
    kit.stone.box(x0 - COPING / 2, y, cz, COPING, 0.26, d, cap);
    kit.stone.box(x1 + COPING / 2, y, cz, COPING, 0.26, d, cap);
  }

  /**
   * Where a stair climbing `top` metres toward +x to `edge` sets its foot: steps of at most {@link STEP_RISE} rise and
   * {@link STEP_TREAD} tread, shortened so the foot stays at or beyond `least`.
   */
  function stairFoot(edge, top, least) {
    const n = Math.ceil(top / STEP_RISE);
    return edge - n * Math.min(STEP_TREAD, (edge - least) / n);
  }

  /**
   * The podium a pavilion stands on at the top terrace's height, from `edge` back to `back` and `halfDepth` either side,
   * and the stair down its front toward -x to `foot`, `width` wide on z 0.
   */
  function podiumStair(kit, edge, back, halfDepth, foot, width, top, stone) {
    kit.stone.box((edge + back) / 2, -0.1, 0, back - edge, top, halfDepth * 2, stone);
    kit.stone.box((edge + back) / 2, top - 0.1, 0, back - edge + 0.2, 0.12, halfDepth * 2 + 0.2, dim(stone, 1.08));
    const n = Math.ceil(top / STEP_RISE);
    const tread = (edge - foot) / n;
    // Each step its own column from the walk up, so no hidden faces are stacked inside the flight.
    for (let i = 0; i < n; i++) kit.stone.box(foot + (i + 0.5) * tread, -0.1, 0, tread, ((i + 1) * top) / n, width, stone);
  }

  /**
   * A dead tree: a leaning trunk about 3.2 m tall at scale 1, four boughs forking from its upper half, two twigs at each
   * bough's end; every limb a taper in `kit.wood`, drawn from the tree's own stream `rng`.
   */
  function bareTree(kit, rng, x, y, z, scale, tone) {
    const limb = (px, py, pz, width, length, yaw, tilt, shade) => {
      kit.wood.add(shapes.taper, dim(tone, shade), transform(px, py, pz, width, length, width, yaw, tilt));
      return [px + Math.sin(tilt) * Math.sin(yaw) * length, py + Math.cos(tilt) * length, pz + Math.sin(tilt) * Math.cos(yaw) * length];
    };
    const height = 3.2 * scale;
    limb(x, y, z, 0.42 * scale, height, rng() * TAU, rng() * 0.08, 0.95 + rng() * 0.1);
    const turn = rng() * TAU;
    for (let i = 0; i < 4; i++) {
      const at = height * (0.55 + i * 0.1 + rng() * 0.08);
      const yaw = turn + (i * TAU) / 4 + (rng() - 0.5) * 0.9;
      const end = limb(x, y + at, z, 0.2 * scale, (1.5 + rng() * 0.8) * scale, yaw, 0.55 + rng() * 0.35, 0.9 + rng() * 0.15);
      for (const side of [-1, 1])
        limb(...end, 0.09 * scale, (0.7 + rng() * 0.5) * scale, yaw + side * (0.4 + rng() * 0.4), 0.7 + rng() * 0.4, 1 + rng() * 0.1);
    }
  }

  return { terraceBed, podiumStair, stairFoot, bareTree };
}
