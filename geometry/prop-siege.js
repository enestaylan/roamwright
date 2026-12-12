// The engines of a siege: a counterweight trebuchet, a torsion mangonel, a pile of their shot and a wheeled assault tower, built of squared timber,
// rope and iron into a kit's builders like any prop; and the works at a wall, each where it stands on the ground: ladders,
// a ram's housing and its log, and barricades across a street's mouth. Worker-safe.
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
  tower: Object.freeze({
    foot: 5.2, // the square base, side to side
    head: 4.2, // and the top storey's square: the frame leans in as it rises
    storey: 3, // metres between its floors
    storeys: 4,
    wheel: 0.75, // the radius of its four solid wheels
    bridge: 2.6, // the boarding bridge hinged at the top storey's front, drawn up
  }),
});

/**
 * The siege props, bound to a world's shapes.
 * @param {object} o
 * @param {object} o.shapes - The unit shapes (`createUnitShapes`).
 * @param {object} [o.palette] - The house palette (`hemp`, sRGB hex rope); hemp's default if not given.
 * @returns {object} Builders, each (B, R, ...) into a kit's builders, the engine facing +z (where it throws):
 *   `propTrebuchet(B, R, cocked = true, scale = 1)`, `propMangonel(B, R, cocked = false, scale = 1)`,
 *   `propShotPile(B, R, count = 9, size = 0.5)`, a heap of rough round stones for them, and
 *   `propSiegeTower(B, R, neglected = false, scale = 1)`, a wheeled assault tower of four storeys, its hide-hung front and
 *   boarding bridge toward +z; `neglected`, a bare frame left standing too long, its hides rotted away, boards and braces
 *   sprung, a post split and lashed, its bridge hanging half down.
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

  function propSiegeTower(B, R, neglected = false, scale = 1) {
    const T = SIEGE_ENGINE.tower,
      s = scale,
      wood = C(neglected ? 0x7a6a56 : TIMBER, 0.1, R), // timber left out in the sun bleaches grey-buff
      dark = C(neglected ? 0x6a5a48 : DARK, 0.1, R),
      hide = C(0x7a5a3c, 0.08, R),
      iron = C(IRON, 0.05, R),
      plank = 0.32 * s,
      height = T.storey * T.storeys * s,
      wheel = T.wheel * s,
      deck = wheel + 0.25 * s, // the lowest floor, over the axles
      top = deck + height,
      // half the frame's width at a height: its posts lean in from the base's square to the top storey's
      half = y => (T.foot + (T.head - T.foot) * Math.min(1, Math.max(0, (y - deck) / height))) * s * 0.5;
    // the wheels on their axles, under the base's two sills
    for (const z of [-1, 1]) {
      const az = z * (T.foot * 0.5 - 0.7) * s;
      B.trim.add(U.cyl6, iron, TRS(-T.foot * 0.5 * s - 0.2 * s, wheel, az, 0.14 * s, T.foot * s + 0.4 * s, 0.14 * s, 0, 0, -Math.PI / 2));
      for (const x of [-1, 1])
        B.wood.add(U.cyl16, dark, TRS(x * (T.foot * 0.5 + 0.12) * s, wheel, az, wheel * 2, 0.24 * s, wheel * 2, 0, 0, Math.PI / 2));
    }
    for (const x of [-1, 1]) B.wood.box(x * (T.foot * 0.5 - 0.3) * s, deck - 0.3 * s, 0, 0.34 * s, 0.34 * s, T.foot * s, dark);
    // the four corner posts; on a neglected tower one has split and been left lashed
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const foot = [x * half(deck), deck - 0.3 * s, z * half(deck)],
          head = [x * half(top), top + 1.1 * s, z * half(top)];
        if (neglected && x === 1 && z === -1) {
          const mid = foot.map((v, i) => v + (head[i] - v) * 0.55);
          beam(B.wood, foot, [mid[0] + 0.12 * s, mid[1], mid[2]], 0.3 * s, wood);
          beam(B.wood, [mid[0] - 0.05 * s, mid[1] - 0.3 * s, mid[2]], head, 0.26 * s, wood);
          B.cloth.box(mid[0], mid[1] - 0.25 * s, mid[2], 0.42 * s, 0.5 * s, 0.42 * s, HEMP);
        } else beam(B.wood, foot, head, 0.3 * s, wood);
      }
    // each storey: a frame of beams round its floor, the floor's planks (some gone on a neglected tower), and X braces on
    // the two sides, a sound tower's back braced too
    for (let k = 0; k <= T.storeys; k++) {
      const y = deck + k * T.storey * s,
        h = half(y),
        boards = Math.max(1, Math.round((2 * h) / plank));
      for (const [x, z, w, d] of [
        [0, -h, 2 * h, 0.22 * s],
        [0, h, 2 * h, 0.22 * s],
        [-h, 0, 0.22 * s, 2 * h],
        [h, 0, 0.22 * s, 2 * h],
      ])
        B.wood.box(x, y - 0.22 * s, z, w + 0.2 * s, 0.24 * s, d + 0.2 * s, dark);
      for (let b = 0; b < boards; b++) {
        if (neglected && R() < 0.3) continue;
        B.wood.box(
          -h + ((b + 0.5) * 2 * h) / boards,
          y - 0.04 * s,
          0,
          (2 * h) / boards - 0.02 * s,
          0.06 * s,
          2 * h - 0.2 * s,
          C(TIMBER, 0.14, R),
        );
      }
      if (k === T.storeys) break;
      const y1 = y + T.storey * s,
        h1 = half(y1);
      for (const side of [-1, 1]) {
        if (neglected && R() < 0.25) continue; // a sprung brace, fallen away
        beam(B.wood, [side * h, y, -h], [side * h1, y1 - 0.3 * s, h1], 0.16 * s, dark);
        beam(B.wood, [side * h, y, h], [side * h1, y1 - 0.3 * s, -h1], 0.16 * s, dark);
      }
      if (!neglected) beam(B.wood, [-h, y, -h], [h1, y1 - 0.3 * s, -h1], 0.16 * s, dark);
    }
    const h = half(top);
    if (!neglected) {
      // the front (+z) and sides hung with wet hides against fire, the top a parapet, the boarding bridge drawn up on ropes
      for (let k = 1; k <= T.storeys; k++) {
        const y = deck + (k - 1) * T.storey * s,
          hk = half(y + T.storey * s * 0.5),
          tall = T.storey * s * 0.96;
        B.cloth.box(0, y, hk + 0.1 * s, 2 * hk + 0.1 * s, tall, 0.08 * s, dim(hide, 0.9 + 0.2 * R()));
        for (const x of [-1, 1]) B.cloth.box(x * (hk + 0.1 * s), y, 0, 0.08 * s, tall, 2 * hk, dim(hide, 0.85 + 0.2 * R()));
      }
      B.wood.box(0, top, -h + 0.06 * s, 2 * h, 1.1 * s, 0.12 * s, dark);
      for (const x of [-1, 1]) B.wood.box(x * (h - 0.06 * s), top, 0, 0.12 * s, 1.1 * s, 2 * h, dark);
      B.wood.box(0, top, h + 0.2 * s, 2 * h - 0.4 * s, T.bridge * s, 0.16 * s, wood);
      for (const x of [-1, 1])
        stick(
          B.cloth,
          [x * (h - 0.4 * s), top + T.bridge * s - 0.2 * s, h + 0.25 * s],
          [x * (h - 0.3 * s), top + 1.1 * s, 0],
          0.03 * s,
          HEMP,
        );
    } else {
      // a few rotted hides left on the front, and the bridge hanging half down from its hinge
      for (let k = 0; k < 3; k++) {
        if (R() < 0.3) continue;
        const y = deck + (1 + k) * T.storey * s,
          hk = half(y);
        B.cloth.box(
          (R() - 0.5) * hk,
          y - T.storey * s * 0.7,
          hk + 0.1 * s,
          hk * (0.5 + 0.4 * R()),
          T.storey * s * (0.4 + 0.3 * R()),
          0.06 * s,
          dim(hide, 0.7),
        );
      }
      const fall = 0.7 + 0.4 * R(),
        reach = T.bridge * s * 0.5;
      B.wood.box(
        0,
        top - Math.sin(fall) * reach - 0.08 * s,
        h + Math.cos(fall) * reach,
        2 * h - 0.4 * s,
        0.16 * s,
        T.bridge * s,
        wood,
        0,
        fall,
      );
    }
  }

  return { propMangonel, propShotPile, propSiegeTower, propTrebuchet };
}

/** The timbers, hide and iron of a siege's works at the wall (sRGB hex). */
export const SIEGE_WORKS = Object.freeze({
  timber: Object.freeze([0x6a5038, 0x5a4430, 0x7a5e40]),
  hide: 0x5a4632,
  log: 0x5e4630,
  iron: 0x45464a,
});

/**
 * A siege ladder from the ground at (x, y, z) up to a parapet at (x, topY, top): two rails, and rungs every 0.4 m.
 * @param {{ add: Function }} sink A builder.
 * @param {object} U The unit shapes (`box`).
 * @param {number} x
 * @param {number} y The ground at its foot.
 * @param {number} z Its foot.
 * @param {number} topY The height its top leans on.
 * @param {number} top Where along z its top leans on the wall.
 * @param {number[]} tone Its wood (`C`).
 */
export function siegeLadder(sink, U, x, y, z, topY, top, tone) {
  const run = z - top,
    rise = topY - y,
    long = Math.hypot(run, rise),
    tip = -Math.atan2(run, rise),
    dz = Math.sin(-tip),
    dy = Math.cos(tip);
  for (const side of [-0.28, 0.28]) sink.add(U.box, tone, TRS(x + side, y, z, 0.09, long, 0.11, 0, tip));
  for (let d = 0.35; d < long - 0.2; d += 0.4) sink.add(U.box, tone, TRS(x, y + dy * d, z - dz * d, 0.6, 0.05, 0.06));
}

/**
 * A ram's housing on the ground at (x, y, z), its head toward -z: a roofed frame on six wheels, hides over its roof against
 * fire. The log hung in it is `ramLog`'s, built apart so it can swing.
 * @param {{ add: Function }} sink A builder.
 * @param {object} U The unit shapes (`box`, `prism`, `cyl`).
 * @param {() => number} R The stream its colours vary by.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {Partial<typeof SIEGE_WORKS>} [palette]
 */
export function ramHousing(sink, U, R, x, y, z, palette = {}) {
  const { timber, hide: hideHex } = { ...SIEGE_WORKS, ...palette },
    hide = C(hideHex, 0.06, R);
  for (const [px, pz] of [
    [-1.4, -3],
    [1.4, -3],
    [-1.4, 3],
    [1.4, 3],
  ])
    sink.add(U.box, C(timber[0], 0.06, R), TRS(x + px, y + 0.6, z + pz, 0.22, 2.4, 0.22));
  for (const side of [-1.5, 1.5]) sink.add(U.box, C(timber[1], 0.06, R), TRS(x + side, y + 0.6, z, 0.2, 0.24, 6.4));
  sink.add(U.prism, hide, TRS(x, y + 3, z, 3.6, 1.5, 6.8));
  for (const [px, pz] of [
    [-1.7, -2.4],
    [1.7, -2.4],
    [-1.7, 0],
    [1.7, 0],
    [-1.7, 2.4],
    [1.7, 2.4],
  ])
    sink.add(U.cyl, C(timber[2], 0.06, R), TRS(x + px - 0.12, y + 0.55, z + pz, 1.1, 0.24, 1.1, 0, 0, Math.PI / 2));
}

/**
 * The ram's log as it hangs in its housing at (x, y, z): the trunk and its iron head toward -z.
 * @param {{ add: Function }} sink A builder of its own, so the log can swing apart from its housing.
 * @param {object} U The unit shapes (`cyl`, `cone`).
 * @param {number} x
 * @param {number} y The ground under the housing.
 * @param {number} z
 * @param {Partial<typeof SIEGE_WORKS>} [palette]
 */
export function ramLog(sink, U, x, y, z, palette = {}) {
  const { log, iron } = { ...SIEGE_WORKS, ...palette };
  sink.add(U.cyl, C(log), TRS(x, y + 1.9, z + 3.4, 0.5, 7.4, 0.5, 0, -Math.PI / 2));
  sink.add(U.cone, C(iron), TRS(x, y + 1.9, z - 4, 0.62, 0.8, 0.62, 0, -Math.PI / 2));
}

/**
 * A barricade across a street's mouth from (ax, az) to (bx, bz): overturned carts, beams and barrels heaped breast-high.
 * @param {{ add: Function }} sink A builder.
 * @param {object} U The unit shapes (`box`, `cyl`).
 * @param {() => number} R The stream it is drawn from.
 * @param {(x: number, z: number) => number} ground The ground's height.
 * @param {number} ax
 * @param {number} az
 * @param {number} bx
 * @param {number} bz
 * @param {number[]} [timber] The woods it is heaped of (sRGB hex).
 */
export function barricade(sink, U, R, ground, ax, az, bx, bz, timber = SIEGE_WORKS.timber) {
  const len = Math.hypot(bx - ax, bz - az),
    yaw = Math.atan2(bx - ax, bz - az);
  for (let d = 0.6; d < len; d += 1.1 + R() * 0.6) {
    const x = ax + ((bx - ax) * d) / len + (R() - 0.5) * 0.6,
      z = az + ((bz - az) * d) / len + (R() - 0.5) * 0.6,
      y = ground(x, z),
      tone = C(timber[Math.floor(R() * timber.length)], 0.1, R);
    if (R() < 0.3) sink.add(U.cyl, tone, TRS(x, y, z, 0.7, 0.95, 0.7, R() * TAU));
    else sink.add(U.box, tone, TRS(x, y, z, 1.3 + R(), 0.9 + R() * 0.6, 0.5 + R() * 0.4, yaw + (R() - 0.5) * 0.5, (R() - 0.5) * 0.3));
    if (R() < 0.5) sink.add(U.box, tone, TRS(x, y + 0.9, z, 2.6, 0.18, 0.2, yaw + (R() - 0.5) * 0.8, 0, (R() - 0.5) * 0.5));
  }
}
