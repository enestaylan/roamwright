// The engines of a siege: a counterweight trebuchet, a torsion mangonel and a pile of their shot, built of squared timber,
// rope and iron into a kit's builders like any prop. Worker-safe.
import { TAU } from '../math/scalar.js';
import { dim } from '../math/color.js';
import { C, TRS, stick } from './primitives.js';

/** The engines' sizes in metres, at a scale of 1. */
export const SIEGE_ENGINE = Object.freeze({
  trebuchet: Object.freeze({
    baseLength: 9, // the two sills along the throw
    baseWidth: 3.2, // between the sills, where the arm swings
    axleHeight: 6, // the pivot over the ground
    armLength: 11, // tip to tip
    shortShare: 0.22, // the counterweight's end of the arm
    restHeight: 0.9, // a cocked arm's tip rests this high, in the trough behind the frame
    weight: Object.freeze([2.2, 1.8, 1.8]), // the counterweight's box: across, high, along
  }),
  mangonel: Object.freeze({
    length: 4.6, // the frame along the throw
    width: 1.7,
    skeinHeight: 0.62, // the twisted rope bundle the arm is held in
    skeinAt: 0.2, // and how far forward of the frame's middle
    armLength: 2.4,
    stopHeight: 2.3, // the padded crossbar a loosed arm strikes
    stopAt: 1.3, // and how far forward of the middle it stands
  }),
});

/**
 * The siege props, bound to a world's shapes.
 * @param {object} o
 * @param {object} o.shapes - The unit shapes (`createUnitShapes`).
 * @param {object} [o.palette] - The house palette (`hemp`, sRGB hex rope); hemp's default if not given.
 * @returns {object} Builders, each (B, R, ...) into a kit's builders, the engine facing +z (where it throws):
 *   `propTrebuchet(B, R, cocked = true, scale = 1)`, `propMangonel(B, R, cocked = false, scale = 1)` and
 *   `propShotPile(B, R, count = 9, size = 0.5)`, a heap of rough round stones for them.
 */
export function createSiegeProps({ shapes: U, palette = {} }) {
  const HEMP = palette.hemp ?? C(0x9a8a66);
  const TIMBER = 0x5c4a36,
    DARK = 0x45382a,
    IRON = 0x3a3836,
    STONE = 0x8a8275;

  // a squared beam between two points, `side` metres thick
  const beam = (b, a, z, side, col) => stick(b, a, z, side, col, U.box);

  function propTrebuchet(B, R, cocked = true, scale = 1) {
    const T = SIEGE_ENGINE.trebuchet,
      s = scale,
      wood = C(TIMBER, 0.1, R),
      dark = C(DARK, 0.1, R),
      iron = C(IRON, 0.05, R),
      hx = (T.baseWidth / 2) * s,
      hl = (T.baseLength / 2) * s,
      axle = T.axleHeight * s,
      sill = 0.36 * s;
    // the sills, their cross pieces, and the outriggers that brace the uprights sideways
    for (const x of [-hx, hx]) B.wood.box(x, 0, 0, 0.42 * s, sill, T.baseLength * s, wood);
    for (const z of [-hl + 0.4 * s, 0, hl - 0.4 * s]) B.wood.box(0, 0, z, (T.baseWidth + 0.9) * s, sill * 0.8, 0.38 * s, dark);
    B.wood.box(0, 0, 0, (T.baseWidth + 4.2) * s, sill * 0.8, 0.4 * s, dark);
    // each side: an upright to the axle, raked braces fore and aft, and a strut from the outrigger
    for (const x of [-hx, hx]) {
      beam(B.wood, [x, sill, 0], [x, axle + 0.3 * s, 0], 0.4 * s, wood);
      for (const z of [-1, 1]) beam(B.wood, [x, sill, z * (hl - 0.9 * s)], [x, axle - 0.5 * s, z * 0.25 * s], 0.3 * s, wood);
      const out = Math.sign(x) * (T.baseWidth / 2 + 2) * s;
      beam(B.wood, [out, sill * 0.8, 0], [x, axle * 0.55, 0], 0.26 * s, dark);
    }
    // the cap over each upright and the iron axle through the arm
    for (const x of [-hx, hx]) B.wood.box(x, axle + 0.3 * s, 0, 0.5 * s, 0.3 * s, 0.9 * s, dark);
    B.trim.add(U.cyl6, iron, TRS(-hx - 0.3 * s, axle, 0, 0.22 * s, T.baseWidth * s + 0.6 * s, 0.22 * s, 0, 0, -Math.PI / 2));
    // the arm: cocked, its long end down in the trough behind the frame and the counterweight up before it; at rest, hanging
    const long = T.armLength * (1 - T.shortShare) * s,
      short = T.armLength * T.shortShare * s,
      drop = cocked ? axle - T.restHeight * s : -long * 0.96,
      back = cocked ? Math.sqrt(Math.max(long * long - drop * drop, 0)) : long * 0.28,
      tip = [0, axle - drop, -back],
      end = [0, axle + (drop / long) * short, (back / long) * short];
    beam(B.wood, tip, end, 0.42 * s, wood);
    for (const k of [0.35, 0.6]) {
      // iron bands round the arm, either side of the axle
      const at = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
      B.trim.add(U.cyl6, iron, TRS(...at(tip, end, k), 0.5 * s, 0.08 * s, 0.5 * s, 0, Math.atan2(back, drop)));
    }
    // the counterweight: a timber box of stones hung from the short end on two straps, clear of the uprights
    const [wx, wh, wz] = T.weight.map(v => v * s),
      top = end[1] - 0.35 * s,
      bottom = top - wh - 0.5 * s;
    for (const x of [-0.6 * s, 0.6 * s]) beam(B.trim, [x, top + 0.3 * s, end[2]], [x, bottom + wh, end[2]], 0.12 * s, iron);
    B.wood.box(0, bottom, end[2], wx, wh, wz, dark);
    for (let i = 0; i < 6; i++)
      B.stone.add(
        U.rock,
        C(STONE, 0.1, R),
        TRS((R() - 0.5) * wx * 0.7, bottom + wh - 0.1 * s, end[2] + (R() - 0.5) * wz * 0.7, 0.55 * s, 0.4 * s, 0.5 * s, R() * TAU),
      );
    // the sling from the arm's tip: lying along the trough with its stone when cocked, hanging when at rest
    const pouch = cocked ? [0, 0.35 * s, tip[2] + 2.6 * s] : [0, tip[1] - 2.4 * s, tip[2]];
    stick(B.cloth, tip, pouch, 0.05 * s, HEMP);
    B.cloth.add(U.sph, dim(HEMP, 0.7), TRS(pouch[0], pouch[1], pouch[2], 0.55 * s, 0.3 * s, 0.7 * s));
    if (cocked) B.stone.add(U.sph, C(STONE, 0.08, R), TRS(pouch[0], pouch[1] + 0.12 * s, pouch[2], 0.5 * s, 0.46 * s, 0.5 * s));
    // the trough the sling runs in, and the windlass behind it that hauls the arm down
    B.wood.box(0, 0, -hl - 0.5 * s, 0.9 * s, 0.22 * s, 3.4 * s, dark);
    const winch = -hl + 0.3 * s;
    for (const x of [-0.9 * s, 0.9 * s]) B.wood.box(x, sill, winch, 0.24 * s, 1.0 * s, 0.24 * s, wood);
    B.cloth.add(U.cyl6, HEMP, TRS(-0.9 * s, sill + 0.85 * s, winch, 0.36 * s, 1.8 * s, 0.36 * s, 0, 0, -Math.PI / 2));
    if (cocked) stick(B.cloth, [0, sill + 0.85 * s, winch], tip, 0.04 * s, HEMP);
  }

  function propMangonel(B, R, cocked = false, scale = 1) {
    const M = SIEGE_ENGINE.mangonel,
      s = scale,
      wood = C(TIMBER, 0.1, R),
      dark = C(DARK, 0.1, R),
      iron = C(IRON, 0.05, R),
      hw = (M.width / 2) * s,
      hl = (M.length / 2) * s,
      skein = [0, M.skeinHeight * s, M.skeinAt * s];
    // the frame: two side beams on low skids, cross members at either end and at the skein
    for (const x of [-hw, hw]) {
      B.wood.box(x, 0, 0, 0.3 * s, 0.22 * s, M.length * s + 0.4 * s, dark);
      B.wood.box(x, 0.22 * s, 0, 0.26 * s, 0.32 * s, M.length * s, wood);
    }
    for (const z of [-hl + 0.2 * s, skein[2], hl - 0.3 * s]) B.wood.box(0, 0.22 * s, z, M.width * s, 0.26 * s, 0.26 * s, wood);
    // the skein of twisted rope across the frame, held in iron-bound washers at either side
    B.cloth.add(U.cyl, HEMP, TRS(-hw, skein[1], skein[2], 0.46 * s, M.width * s, 0.46 * s, 0, 0, -Math.PI / 2));
    for (const x of [-hw - 0.05 * s, hw - 0.05 * s])
      B.trim.add(U.cyl6, iron, TRS(x, skein[1], skein[2], 0.6 * s, 0.1 * s, 0.6 * s, 0, 0, -Math.PI / 2));
    // the stop: two posts and a padded crossbar the loosed arm strikes
    const stopZ = M.stopAt * s;
    for (const x of [-hw, hw]) {
      beam(B.wood, [x, 0.5 * s, stopZ], [x, M.stopHeight * s, stopZ], 0.22 * s, wood);
      beam(B.wood, [x, 0.5 * s, hl - 0.3 * s], [x, M.stopHeight * s * 0.85, stopZ], 0.16 * s, dark);
    }
    B.wood.box(0, M.stopHeight * s, stopZ, M.width * s + 0.2 * s, 0.24 * s, 0.26 * s, wood);
    B.cloth.box(0, M.stopHeight * s - 0.06 * s, stopZ - 0.2 * s, 0.6 * s, 0.36 * s, 0.18 * s, dim(HEMP, 0.8));
    // the arm, upright against the stop when loosed, wound down to the frame when cocked; its cup at the end
    const a = M.armLength * s,
      lean = cocked ? 1.45 : Math.atan2(stopZ - skein[2], M.stopHeight * s - skein[1]),
      back = cocked ? -1 : 1,
      tip = [0, skein[1] + Math.cos(lean) * a, skein[2] + back * Math.sin(lean) * a];
    beam(B.wood, skein, tip, 0.22 * s, wood);
    B.cloth.add(U.dome, dim(wood, 0.8), TRS(tip[0], tip[1] - 0.05 * s, tip[2], 0.55 * s, 0.32 * s, 0.55 * s, 0, Math.PI));
    if (cocked) B.stone.add(U.sph, C(STONE, 0.08, R), TRS(tip[0], tip[1] + 0.05 * s, tip[2], 0.36 * s, 0.34 * s, 0.36 * s));
    // the windlass at the back that winds the arm down
    for (const x of [-hw, hw]) B.wood.box(x, 0.48 * s, -hl + 0.25 * s, 0.2 * s, 0.5 * s, 0.2 * s, dark);
    B.cloth.add(U.cyl6, HEMP, TRS(-hw, 0.85 * s, -hl + 0.25 * s, 0.26 * s, M.width * s, 0.26 * s, 0, 0, -Math.PI / 2));
    if (cocked) stick(B.cloth, [0, 0.85 * s, -hl + 0.25 * s], tip, 0.035 * s, HEMP);
  }

  function propShotPile(B, R, count = 9, size = 0.5) {
    // rough round stones heaped low, the largest at the bottom
    for (let i = 0; i < count; i++) {
      const ring = i < count * 0.6 ? 0 : 1,
        a = (i / count) * TAU * 2.3 + R(),
        r = ring ? R() * size * 0.6 : size * (0.5 + R() * 0.9),
        d = size * (0.9 + R() * 0.25);
      B.stone.add(
        U.rock,
        C(STONE, 0.12, R),
        TRS(Math.cos(a) * r, ring * d * 0.7 - d * 0.12, Math.sin(a) * r, d, d * 0.9, d, R() * TAU, (R() - 0.5) * 0.6),
      );
    }
  }

  return { propMangonel, propShotPile, propTrebuchet };
}
