/**
 * A fishing village's river front: fisher huts and smokeshacks of grey boards under reed thatch along the bank, frames of
 * drying nets, shacks on stilts out on the mud of the flats joined by plank walkways and landings, lines of poles marking a
 * channel, broad plank platforms on piles at the flats' edge, an earthen causeway faced with boards and its railed ramp, the
 * road along the platforms with its tether rail, banks of bared mud and clumps of reeds. A plan of where each stands comes in
 * (`RiversidePlan`), a town's kit is filled: what reads from afar in its `stone`, near detail in its `wood`, the decks one
 * walks on in its walk floors. Worker-safe (no DOM or WebGL).
 * @module
 */

import { TAU } from '../math/scalar.js';
import { addRampDeck } from './fort-parts.js';
import { rectFooting } from './footing.js';
import { C, TRS, defaultUnitShapes } from './primitives.js';

/** Weathered riverside timber, thatch, stone, soot, net, earth, mud, reed and grass (sRGB hex). */
export const RIVERSIDE_PALETTE = Object.freeze({
  post: 0x4b4234,
  plank: 0x5b4c38,
  silver: 0x6c6455, // timber weathered grey
  thatch: 0x6a6347,
  dark: 0x221f1b,
  stone: 0x77736a,
  soot: 0x2c2824,
  net: 0x575244,
  earth: 0x75684f,
  mud: 0x5a5141,
  reed: Object.freeze([0x78794b, 0x6a6c42, 0x857f52]),
  grass: Object.freeze([0x6b7146, 0x7b7a4d]),
});

/**
 * Where a river front's pieces stand, in a town's frame (`u`, `v` metres, `y` metres up, turns in radians).
 * @typedef {object} RiversidePlan
 * @property {Array<[('hut'|'smoke'|'nets'), number, number, number]>} riverside Huts, smokeshacks and net frames on the bank:
 *   kind, u, v, turn (the door and the nets face the river along the turned `a` axis).
 * @property {Array<[number, number, number, number]>} stilts Shacks on stilts: u, v, deck height, turn; a walkway joins each
 *   to the next.
 * @property {Array<[number, number, number]>} landings Walkways from a stilt shack (its index) down to the bank at (u, v).
 * @property {Array<Array<[number, number, number]>>} trench Lines of poles marking a channel: u, v and the water's height there.
 * @property {Array<[number, number, number, number, number]>} platforms Plank platforms on piles: u0, u1, v0, v1, deck height.
 * @property {Array<[number, number, number]>} causeway The raised road's points: u, v, crown height.
 * @property {number} ramp The `u` from which the causeway is a railed ramp of planks rather than a bank.
 * @property {Array<[number, number]>} track The road along the platforms' inland edge.
 * @property {[number, number, number]} tether The tether rail: its u, and the v it runs from and to.
 * @property {Array<[number, number, number, number, number, number]>} mud Banks of bared mud: u, v, crown height, length,
 *   width, turn.
 * @property {Array<[number, number, number]>} reeds Clumps of reeds: u, v, the water's height.
 */

/**
 * The river front's builders over a world's unit shapes and palette.
 * @param {object} [o]
 * @param {object} [o.shapes] The unit shapes (`createUnitShapes`): `cyl6`, `prism` and `rock`.
 * @param {Partial<typeof RIVERSIDE_PALETTE>} [o.palette]
 * @returns {{ buildRiverside: (K: object, random: () => number, plan: RiversidePlan) => void, hut: Function, netFrame: Function,
 *   stiltShack: Function, walkway: Function, platform: Function, causeway: Function, track: Function, reeds: Function }}
 *   `buildRiverside(K, random, plan)` fills a town pass `K` (its ground `Y(u, v)`, its `wood` and `stone` builders, `solid(u, v,
 *   halfW, halfD, turn)` and its walk floors `sp.decks` in its frame `f.world`) from `plan`, drawing from `random` in a fixed
 *   order; the pieces are offered alone with the same arguments.
 */
export function createRiversideKit({ shapes: U = defaultUnitShapes(), palette = {} } = {}) {
  const tone = { ...RIVERSIDE_PALETTE, ...palette };
  // the walk floor of a deck or a ramp from (u0, v0) at y0 to (u1, v1) at y1, `width` across
  const rampFloor = (K, u0, v0, u1, v1, y0, y1, width) => addRampDeck(K.sp.decks, K.f.world, u0, v0, u1, v1, y0, y1, width);

  // A plank or beam of width `w` and depth `h` from one point of the frame to another, [u, v, y] each.
  function span(kit, a, b, w, h, col) {
    const du = b[0] - a[0],
      dv = b[1] - a[1],
      run = Math.hypot(du, dv),
      rise = b[2] - a[2];
    kit.box(
      (a[0] + b[0]) / 2,
      (a[2] + b[2]) / 2 - h / 2,
      -(a[1] + b[1]) / 2,
      w,
      h,
      Math.hypot(run, rise),
      col,
      Math.atan2(du, -dv),
      -Math.atan2(rise, run),
    );
  }

  // A post from below the ground at (u, v) up to height `top`.
  function post(K, u, v, top, thick, col) {
    const foot = K.Y(u, v) - 0.4;
    K.wood.box(u, foot, -v, thick, top - foot, thick, col);
  }

  // A piece's own axes: `a` across the bank toward the water, `b` along it, turned by `turn`.
  function axes(u, v, turn) {
    const c = Math.cos(turn),
      s = Math.sin(turn);
    return (a, b) => [u + a * c + b * s, v - a * s + b * c];
  }

  // Tall grass and litter round a shack: a few tufts, a broken plank or two, now and then a crate or a staved-in barrel.
  function strew(K, R, at, half) {
    const tufts = 4 + Math.floor(R() * 4),
      litter = 1 + Math.floor(R() * 2);
    for (let i = 0; i < tufts; i++) {
      const side = R() < 0.5 ? -1 : 1,
        [u, v] = at((R() - 0.5) * half * 2.6, side * (half + 0.4 + R() * 1.6)),
        y = K.Y(u, v) - 0.1,
        col = C(tone.grass[i % 2], 0.08, R);
      for (let k = 0; k < 3; k++)
        K.wood.box(u + (R() - 0.5) * 0.5, y, -(v + (R() - 0.5) * 0.5), 0.07, 0.6 + R() * 0.7, 0.07, col, R() * TAU, (R() - 0.5) * 0.5);
    }
    for (let i = 0; i < litter; i++) {
      const [u, v] = at(half + 1 + R() * 2, (R() - 0.5) * 6);
      K.wood.box(u, K.Y(u, v) - 0.02, -v, 0.28, 0.06, 1.2 + R() * 1.4, C(tone.silver, 0.12, R), R() * TAU);
    }
    if (R() < 0.5) {
      const [u, v] = at(-half - 0.8, (R() - 0.5) * 3);
      if (R() < 0.5) K.wood.box(u, K.Y(u, v) - 0.05, -v, 0.75, 0.6, 0.75, C(tone.plank, 0.1, R), R() * TAU, 0, 0.12);
      else K.wood.add(U.cyl6, C(tone.post, 0.1, R), TRS(u, K.Y(u, v) - 0.05, -v, 0.6, 0.85, 0.6, R() * TAU, 0, 1.45));
    }
  }

  // A fisher hut: a low shack of grey planks under a pitched roof of reed thatch, its door toward the river; a smokeshack has a
  // stone chimney stub at its upriver end and a fish rack beside it.
  function hut(K, R, u, v, turn, smoke) {
    const at = axes(u, v, turn),
      w = 3.4 + R() * 0.8,
      d = 4.4 + R() * 1.6,
      h = 1.9 + R() * 0.3,
      { foot: y } = rectFooting(K.Y, u, v, w, d, { rot: -turn, sink: 0.3 }),
      lean = (R() - 0.5) * 0.06, // storm-battered: no two stand quite square
      ry = -turn;
    K.wood.box(u, y, -v, w, h + 0.3, d, C(tone.silver, 0.1, R), ry, lean);
    K.wood.add(U.prism, C(tone.thatch, 0.1, R), TRS(u, y + h + 0.3, -v, w + 0.9, 1.1 + R() * 0.3, d + 0.8, ry, lean));
    const [du, dv] = at(w / 2 + 0.03, (R() - 0.5) * 1.2);
    K.wood.box(du, y + 0.3, -dv, 0.08, 1.6, 0.85, C(tone.dark), ry);
    if (smoke) {
      const [cu, cv] = at(0, d / 2 - 0.5);
      K.stone.box(cu, y, -cv, 0.9, h + 2.1, 0.9, C(tone.stone, 0.08, R), ry);
      K.stone.box(cu, y + h + 2.1, -cv, 1.0, 0.25, 1.0, C(tone.soot), ry);
      const rack = [-1, 1].map(s => at(-w / 2 - 1.4, s * 1.4));
      for (const [ru, rv] of rack) post(K, ru, rv, K.Y(ru, rv) + 1.7, 0.14, C(tone.post, 0.1, R));
      const ty = Math.min(...rack.map(([ru, rv]) => K.Y(ru, rv))) + 1.6;
      span(K.wood, [...rack[0], ty], [...rack[1], ty], 0.08, 0.08, C(tone.post));
      for (let k = 0; k < 4; k++) {
        const [fu, fv] = at(-w / 2 - 1.4, -1 + k * 0.66);
        K.wood.box(fu, ty - 0.55, -fv, 0.05, 0.5, 0.16, C(tone.soot, 0.2, R), ry);
      }
    }
    K.solid(u, v, w / 2, d / 2, ry);
    strew(K, R, at, w / 2);
  }

  // A frame of drying nets: two posts, a pole between them and a net sagging from it, torn here and there.
  function netFrame(K, R, u, v, turn) {
    const at = axes(u, v, turn),
      half = 2.6 + R() * 0.8,
      ends = [-1, 1].map(s => at(0, s * half)),
      top = Math.min(...ends.map(([pu, pv]) => K.Y(pu, pv))) + 2.1;
    for (const [pu, pv] of ends) post(K, pu, pv, top + 0.15, 0.18, C(tone.post, 0.1, R));
    span(K.wood, [...ends[0], top], [...ends[1], top], 0.09, 0.09, C(tone.post));
    const sag = 0.35 + R() * 0.25,
      mid = at(0, 0),
      col = C(tone.net, 0.1, R);
    for (const end of ends) {
      // each half of the net hangs from the pole, sagging toward the middle: a thin sheet from its top edge down
      const a = [...end, top - 0.05],
        b = [...mid, top - 0.05 - sag],
        drop = 1.2 + R() * 0.4;
      span(K.wood, [a[0], a[1], a[2] - drop / 2], [b[0], b[1], b[2] - drop / 2], 0.03, drop, col);
    }
    strew(K, R, at, 0.6);
  }

  // A shack on stilts out on the mud: posts down into the mud, a plank deck, and a gabled shack of grey boards on it.
  function stiltShack(K, R, u, v, deck, turn) {
    const at = axes(u, v, turn),
      w = 4.6,
      d = 5.6,
      ry = -turn,
      postCol = C(tone.post, 0.1, R);
    for (const a of [-1, 1]) for (const b of [-1, 0, 1]) post(K, ...at(a * (w / 2 - 0.2), b * (d / 2 - 0.2)), deck, 0.24, postCol);
    K.wood.box(u, deck - 0.2, -v, w, 0.2, d, C(tone.plank, 0.08, R), ry);
    const sw = 3.3,
      sd = 3.9,
      sh = 1.9,
      [su, sv] = at(-0.3, 0.4);
    K.wood.box(su, deck, -sv, sw, sh, sd, C(tone.silver, 0.1, R), ry, (R() - 0.5) * 0.05);
    K.wood.add(U.prism, C(tone.thatch, 0.1, R), TRS(su, deck + sh, -sv, sw + 0.8, 1.1, sd + 0.7, ry));
    const [du, dv] = at(-0.3, 0.4 - sd / 2 - 0.03);
    K.wood.box(du, deck, -dv, 0.8, 1.55, 0.08, C(tone.dark), ry);
    if (R() < 0.5) {
      // a net drying on a rail along the deck's river side
      const ends = [-1, 1].map(s => [...at(w / 2 - 0.2, s * (d / 2 - 0.4)), deck + 1.6]);
      for (const [eu, ev] of ends) K.wood.box(eu, deck, -ev, 0.14, 1.65, 0.14, postCol);
      span(K.wood, ends[0], ends[1], 0.07, 0.07, C(tone.post));
      span(K.wood, [ends[0][0], ends[0][1], deck + 1.05], [ends[1][0], ends[1][1], deck + 1.05], 0.03, 1, C(tone.net, 0.1, R));
    }
    rampFloor(K, ...at(0, -d / 2), ...at(0, d / 2), deck, deck, w);
  }

  // A raised walkway of planks on posts between two points [u, v, y].
  function walkway(K, R, a, b) {
    const run = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.round(run / 3));
    span(K.wood, a, b, 1.1, 0.12, C(tone.plank, 0.1, R));
    for (let k = 1; k < n; k++) {
      const t = k / n;
      post(K, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - 0.12, 0.16, C(tone.post, 0.1, R));
    }
    rampFloor(K, a[0], a[1], b[0], b[1], a[2], b[2], 1.3);
  }

  // The broad platform: a plank deck on piles, a fascia along its river face, bollards to make fast to, and steps up from the road.
  function platform(K, R, [u0, u1, v0, v1, y]) {
    const um = (u0 + u1) / 2,
      vm = (v0 + v1) / 2,
      pileCol = C(tone.post, 0.08, R);
    K.stone.box(um, y - 0.45, -vm, u1 - u0, 0.45, v1 - v0, C(tone.plank, 0.05, R));
    for (let v = v0 + 2.5; v < v1 - 1; v += 2.5) K.wood.box(um, y, -v, u1 - u0 - 0.4, 0.03, 0.06, C(0x3e352a));
    for (let u = u0 + 0.3; u <= u1; u += 3.5) for (const v of [v0 + 0.3, v1 - 0.3]) post(K, u, v, y - 0.4, 0.38, pileCol);
    for (let v = v0 + 3.8; v < v1 - 1; v += 3.5) for (const u of [u0 + 0.3, u1 - 0.3]) post(K, u, v, y - 0.4, 0.38, pileCol);
    for (let u = u0 + 6; u < u1 - 2; u += 6) for (let v = v0 + 6; v < v1 - 2; v += 6.5) post(K, u, v, y - 0.4, 0.38, pileCol);
    K.wood.box(u1 + 0.05, y - 0.75, -vm, 0.3, 0.75, v1 - v0, C(tone.silver, 0.06, R));
    for (let v = v0 + 2; v < v1; v += 5) K.wood.add(U.cyl6, C(tone.post, 0.1, R), TRS(u1 - 0.6, y, -v, 0.45, 0.65, 0.45));
    // three steps up from the road at the inland edge
    const sv = vm + (R() - 0.5) * 4,
      g = K.Y(u0 - 2, sv);
    for (let k = 0; k < 3; k++) {
      const sy = g + ((y - g) * (k + 1)) / 3.4;
      K.wood.box(u0 - 2.4 + k * 0.8, g - 0.3, -sv, 0.8, sy - g + 0.3, 2.4, C(tone.plank, 0.08, R));
    }
    rampFloor(K, u0, vm, u1, vm, y, y, v1 - v0);
    rampFloor(K, u0 - 2.4, sv, u0, sv, g + 0.1, y, 2.4);
  }

  // The raised road: an earthen bank under a crown of packed earth, faced with boards held by posts, from the Coast Road to the
  // platforms; its last stretch a railed ramp of planks on posts onto the first platform's deck.
  function causeway(K, R, pts, rampFrom) {
    const W = 6.2,
      board = C(tone.silver, 0.06, R);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i],
        b = pts[i + 1],
        du = b[0] - a[0],
        dv = b[1] - a[1],
        run = Math.hypot(du, dv),
        nu = -dv / run,
        nv = du / run;
      if (a[0] >= rampFrom) {
        // the railed ramp
        span(K.wood, a, b, W - 1, 0.25, C(tone.plank, 0.06, R));
        for (let t = 0; t <= run + 0.01; t += 2.2) {
          const u = a[0] + (du * t) / run,
            v = a[1] + (dv * t) / run,
            y = a[2] + ((b[2] - a[2]) * t) / run;
          for (const s of [-1, 1]) post(K, u + nu * s * (W / 2 - 0.6), v + nv * s * (W / 2 - 0.6), y + 1.15, 0.16, C(tone.post, 0.1, R));
          post(K, u, v, y - 0.25, 0.3, C(tone.post, 0.1, R));
        }
        for (const s of [-1, 1]) {
          const off = s * (W / 2 - 0.6);
          span(
            K.wood,
            [a[0] + nu * off, a[1] + nv * off, a[2] + 1.05],
            [b[0] + nu * off, b[1] + nv * off, b[2] + 1.05],
            0.12,
            0.12,
            C(tone.plank),
          );
        }
      } else {
        const H = 1.5;
        span(K.stone, [a[0], a[1], a[2] - H / 2], [b[0], b[1], b[2] - H / 2], W, H, C(tone.earth, 0.05, R));
        for (const s of [-1, 1]) {
          const off = s * (W / 2 + 0.06);
          span(K.wood, [a[0] + nu * off, a[1] + nv * off, a[2] - 0.45], [b[0] + nu * off, b[1] + nv * off, b[2] - 0.45], 0.1, 0.55, board);
          for (let t = 1.5; t < run; t += 3.5) {
            const u = a[0] + (du * t) / run + nu * (off + s * 0.1),
              v = a[1] + (dv * t) / run + nv * (off + s * 0.1);
            post(K, u, v, a[2] + ((b[2] - a[2]) * t) / run - 0.05, 0.2, C(tone.post, 0.1, R));
          }
        }
      }
      rampFloor(K, a[0], a[1], b[0], b[1], a[2], b[2], W);
    }
  }

  // The road at the platforms' inland edge, packed earth on the ground, and the rail where horses are tethered.
  function track(K, R, pts, [tu, tv0, tv1]) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [u0, v0] = pts[i],
        [u1, v1] = pts[i + 1];
      span(K.stone, [u0, v0, K.Y(u0, v0) - 0.18], [u1, v1, K.Y(u1, v1) - 0.18], 4.4, 0.32, C(tone.earth, 0.04, R));
    }
    const top = v => K.Y(tu, v) + 1.15;
    for (let v = tv0; v <= tv1; v += 4.3) post(K, tu, v, top(v) + 0.1, 0.18, C(tone.post, 0.1, R));
    for (let v = tv0; v < tv1 - 1; v += 8.6)
      span(K.wood, [tu, v, top(v)], [tu, Math.min(v + 8.6, tv1), top(Math.min(v + 8.6, tv1))], 0.1, 0.1, C(tone.plank));
  }

  // A clump of reeds standing out of the water.
  function reeds(K, R, u, v, water) {
    const bed = K.Y(u, v),
      stand = Math.max(water - bed, 0) + 0.8;
    for (let k = 0; k < 4; k++)
      K.wood.box(
        u + (R() - 0.5) * 0.9,
        bed - 0.1,
        -(v + (R() - 0.5) * 0.9),
        0.06,
        stand + R() * 0.9,
        0.06,
        C(tone.reed[k % 3], 0.08, R),
        R() * TAU,
        (R() - 0.5) * 0.3,
      );
  }

  function buildRiverside(K, R, P) {
    for (const [kind, u, v, turn] of P.riverside) {
      if (kind === 'nets') netFrame(K, R, u, v, turn);
      else hut(K, R, u, v, turn, kind === 'smoke');
    }
    P.stilts.forEach(([u, v, deck, turn]) => stiltShack(K, R, u, v, deck, turn));
    for (let i = 0; i < P.stilts.length - 1; i++) {
      const [u0, v0, y0] = P.stilts[i],
        [u1, v1, y1] = P.stilts[i + 1],
        run = Math.hypot(u1 - u0, v1 - v0),
        gap = 2.9 / run; // from deck edge to deck edge
      walkway(K, R, [u0 + (u1 - u0) * gap, v0 + (v1 - v0) * gap, y0 - 0.02], [u1 - (u1 - u0) * gap, v1 - (v1 - v0) * gap, y1 - 0.02]);
    }
    for (const [n, u, v] of P.landings) {
      const [su, sv, deck] = P.stilts[n];
      walkway(K, R, [su - 2.4, sv, deck - 0.02], [u, v, K.Y(u, v) + 0.25]);
    }
    for (const line of P.trench)
      for (const [u, v, water] of line) {
        const foot = K.Y(u, v) - 0.6;
        K.wood.box(u, foot, -v, 0.3, water + 1.3 + R() * 0.7 - foot, 0.3, C(tone.post, 0.12, R), 0, (R() - 0.5) * 0.08);
      }
    P.platforms.forEach(p => platform(K, R, p));
    causeway(K, R, P.causeway, P.ramp);
    track(K, R, P.track, P.tether);
    for (const [u, v, crown, len, wid, turn] of P.mud) {
      const bed = K.Y(u, v) - 0.3;
      K.stone.add(U.rock, C(tone.mud, 0.06, R), TRS(u, bed, -v, len, (crown - bed) * 1.25, wid, turn));
    }
    for (const [u, v, water] of P.reeds) reeds(K, R, u, v, water);
  }

  return { buildRiverside, causeway, hut, netFrame, platform, reeds, stiltShack, track, walkway };
}
