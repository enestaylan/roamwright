/**
 * A fishing village's river front: fisher huts and smokeshacks of grey boards under reed thatch along the bank, frames of
 * drying nets, shacks on stilts out on the mud of the flats joined by plank walkways and landings, lines of poles marking a
 * channel, broad plank platforms on piles at the flats' edge, an earthen causeway faced with boards and its railed ramp, the
 * road along the platforms with its tether rail, banks of bared mud and clumps of reeds. A plan of where each stands comes in
 * (`RiversidePlan`), a town's kit is filled: what reads from afar in its `stone`, near detail in its `wood`, the decks one
 * walks on in its walk floors. Worker-safe (no DOM or WebGL).
 *
 * ```js
 * const { hut, netFrame, stiltShack } = createRiversideKit();
 * hut(city, mulberry32(7), -10, 20, 0); // at (u, v) of the town's frame, turned by nothing
 * netFrame(city, mulberry32(8), -10, 32, 0.1);
 * stiltShack(city, mulberry32(9), 10, 18, 2.4, 0.3); // its deck at 2.4 m
 * ```
 *
 * @level place
 * @need a fishing village's shore: huts, drying nets, shacks on stilts and plank ways
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { addRampDeck } from '../ground/ramp-deck.js';
import { rectFooting } from '../ground/footing.js';
import { C, TRS, defaultUnitShapes } from '../builder/primitives.js';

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
export function createRiversideKit({ shapes: unitShapes = defaultUnitShapes(), palette = {} } = {}) {
  const tone = { ...RIVERSIDE_PALETTE, ...palette };
  // the walk floor of a deck or a ramp from (u0, v0) at y0 to (u1, v1) at y1, `width` across
  const rampFloor = (K, u0, v0, u1, v1, y0, y1, width) => addRampDeck(K.sp.decks, K.f.world, { u0, v0, u1, v1, y0, y1, width });

  // A plank or beam `width` wide and `depth` deep from one point of the frame to another, [u, v, y] each.
  function span(kit, a, b, width, depth, col) {
    const du = b[0] - a[0],
      dv = b[1] - a[1],
      run = Math.hypot(du, dv),
      rise = b[2] - a[2];
    kit.box(
      (a[0] + b[0]) / 2,
      (a[2] + b[2]) / 2 - depth / 2,
      -(a[1] + b[1]) / 2,
      width,
      depth,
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
  function strew(kit, random, at, half) {
    const tufts = 4 + Math.floor(random() * 4),
      litter = 1 + Math.floor(random() * 2);
    for (let i = 0; i < tufts; i++) {
      const side = random() < 0.5 ? -1 : 1,
        [u, v] = at((random() - 0.5) * half * 2.6, side * (half + 0.4 + random() * 1.6)),
        y = kit.Y(u, v) - 0.1,
        col = C(tone.grass[i % 2], 0.08, random);
      for (let k = 0; k < 3; k++)
        kit.wood.box(
          u + (random() - 0.5) * 0.5,
          y,
          -(v + (random() - 0.5) * 0.5),
          0.07,
          0.6 + random() * 0.7,
          0.07,
          col,
          random() * TAU,
          (random() - 0.5) * 0.5,
        );
    }
    for (let i = 0; i < litter; i++) {
      const [u, v] = at(half + 1 + random() * 2, (random() - 0.5) * 6);
      kit.wood.box(u, kit.Y(u, v) - 0.02, -v, 0.28, 0.06, 1.2 + random() * 1.4, C(tone.silver, 0.12, random), random() * TAU);
    }
    if (random() < 0.5) {
      const [u, v] = at(-half - 0.8, (random() - 0.5) * 3);
      if (random() < 0.5) kit.wood.box(u, kit.Y(u, v) - 0.05, -v, 0.75, 0.6, 0.75, C(tone.plank, 0.1, random), random() * TAU, 0, 0.12);
      else
        kit.wood.add(unitShapes.cyl6, C(tone.post, 0.1, random), TRS(u, kit.Y(u, v) - 0.05, -v, 0.6, 0.85, 0.6, random() * TAU, 0, 1.45));
    }
  }

  // A fisher hut: a low shack of grey planks under a pitched roof of reed thatch, its door toward the river; a smokeshack has a
  // stone chimney stub at its upriver end and a fish rack beside it.
  function hut(kit, random, u, v, turn, smoke) {
    const at = axes(u, v, turn),
      width = 3.4 + random() * 0.8,
      depth = 4.4 + random() * 1.6,
      height = 1.9 + random() * 0.3,
      { foot: y } = rectFooting(kit.Y, u, v, { width, depth, rot: -turn, sink: 0.3 }),
      lean = (random() - 0.5) * 0.06, // storm-battered: no two stand quite square
      ry = -turn;
    kit.wood.box(u, y, -v, width, height + 0.3, depth, C(tone.silver, 0.1, random), ry, lean);
    kit.wood.add(
      unitShapes.prism,
      C(tone.thatch, 0.1, random),
      TRS(u, y + height + 0.3, -v, width + 0.9, 1.1 + random() * 0.3, depth + 0.8, ry, lean),
    );
    const [du, dv] = at(width / 2 + 0.03, (random() - 0.5) * 1.2);
    kit.wood.box(du, y + 0.3, -dv, 0.08, 1.6, 0.85, C(tone.dark), ry);
    if (smoke) {
      const [cu, cv] = at(0, depth / 2 - 0.5);
      kit.stone.box(cu, y, -cv, 0.9, height + 2.1, 0.9, C(tone.stone, 0.08, random), ry);
      kit.stone.box(cu, y + height + 2.1, -cv, 1.0, 0.25, 1.0, C(tone.soot), ry);
      const rack = [-1, 1].map(s => at(-width / 2 - 1.4, s * 1.4));
      for (const [ru, rv] of rack) post(kit, ru, rv, kit.Y(ru, rv) + 1.7, 0.14, C(tone.post, 0.1, random));
      const ty = Math.min(...rack.map(([ru, rv]) => kit.Y(ru, rv))) + 1.6;
      span(kit.wood, [...rack[0], ty], [...rack[1], ty], 0.08, 0.08, C(tone.post));
      for (let k = 0; k < 4; k++) {
        const [fu, fv] = at(-width / 2 - 1.4, -1 + k * 0.66);
        kit.wood.box(fu, ty - 0.55, -fv, 0.05, 0.5, 0.16, C(tone.soot, 0.2, random), ry);
      }
    }
    kit.solid(u, v, width / 2, depth / 2, ry);
    strew(kit, random, at, width / 2);
  }

  // A frame of drying nets: two posts, a pole between them and a net sagging from it, torn here and there.
  function netFrame(kit, random, u, v, turn) {
    const at = axes(u, v, turn),
      half = 2.6 + random() * 0.8,
      ends = [-1, 1].map(s => at(0, s * half)),
      top = Math.min(...ends.map(([pu, pv]) => kit.Y(pu, pv))) + 2.1;
    for (const [pu, pv] of ends) post(kit, pu, pv, top + 0.15, 0.18, C(tone.post, 0.1, random));
    span(kit.wood, [...ends[0], top], [...ends[1], top], 0.09, 0.09, C(tone.post));
    const sag = 0.35 + random() * 0.25,
      mid = at(0, 0),
      col = C(tone.net, 0.1, random);
    for (const end of ends) {
      // each half of the net hangs from the pole, sagging toward the middle: a thin sheet from its top edge down
      const a = [...end, top - 0.05],
        b = [...mid, top - 0.05 - sag],
        drop = 1.2 + random() * 0.4;
      span(kit.wood, [a[0], a[1], a[2] - drop / 2], [b[0], b[1], b[2] - drop / 2], 0.03, drop, col);
    }
    strew(kit, random, at, 0.6);
  }

  // A shack on stilts out on the mud: posts down into the mud, a plank deck, and a gabled shack of grey boards on it.
  function stiltShack(kit, random, u, v, deck, turn) {
    const at = axes(u, v, turn),
      width = 4.6,
      depth = 5.6,
      ry = -turn,
      postCol = C(tone.post, 0.1, random);
    for (const a of [-1, 1])
      for (const b of [-1, 0, 1]) post(kit, ...at(a * (width / 2 - 0.2), b * (depth / 2 - 0.2)), deck, 0.24, postCol);
    kit.wood.box(u, deck - 0.2, -v, width, 0.2, depth, C(tone.plank, 0.08, random), ry);
    const sw = 3.3,
      sd = 3.9,
      sh = 1.9,
      [su, sv] = at(-0.3, 0.4);
    kit.wood.box(su, deck, -sv, sw, sh, sd, C(tone.silver, 0.1, random), ry, (random() - 0.5) * 0.05);
    kit.wood.add(unitShapes.prism, C(tone.thatch, 0.1, random), TRS(su, deck + sh, -sv, sw + 0.8, 1.1, sd + 0.7, ry));
    const [du, dv] = at(-0.3, 0.4 - sd / 2 - 0.03);
    kit.wood.box(du, deck, -dv, 0.8, 1.55, 0.08, C(tone.dark), ry);
    if (random() < 0.5) {
      // a net drying on a rail along the deck's river side
      const ends = [-1, 1].map(s => [...at(width / 2 - 0.2, s * (depth / 2 - 0.4)), deck + 1.6]);
      for (const [eu, ev] of ends) kit.wood.box(eu, deck, -ev, 0.14, 1.65, 0.14, postCol);
      span(kit.wood, ends[0], ends[1], 0.07, 0.07, C(tone.post));
      span(kit.wood, [ends[0][0], ends[0][1], deck + 1.05], [ends[1][0], ends[1][1], deck + 1.05], 0.03, 1, C(tone.net, 0.1, random));
    }
    rampFloor(kit, ...at(0, -depth / 2), ...at(0, depth / 2), deck, deck, width);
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
  function platform(kit, random, [u0, u1, v0, v1, y]) {
    const middleU = (u0 + u1) / 2,
      middleV = (v0 + v1) / 2,
      pileCol = C(tone.post, 0.08, random);
    kit.stone.box(middleU, y - 0.45, -middleV, u1 - u0, 0.45, v1 - v0, C(tone.plank, 0.05, random));
    for (let v = v0 + 2.5; v < v1 - 1; v += 2.5) kit.wood.box(middleU, y, -v, u1 - u0 - 0.4, 0.03, 0.06, C(0x3e352a));
    for (let u = u0 + 0.3; u <= u1; u += 3.5) for (const v of [v0 + 0.3, v1 - 0.3]) post(kit, u, v, y - 0.4, 0.38, pileCol);
    for (let v = v0 + 3.8; v < v1 - 1; v += 3.5) for (const u of [u0 + 0.3, u1 - 0.3]) post(kit, u, v, y - 0.4, 0.38, pileCol);
    for (let u = u0 + 6; u < u1 - 2; u += 6) for (let v = v0 + 6; v < v1 - 2; v += 6.5) post(kit, u, v, y - 0.4, 0.38, pileCol);
    kit.wood.box(u1 + 0.05, y - 0.75, -middleV, 0.3, 0.75, v1 - v0, C(tone.silver, 0.06, random));
    for (let v = v0 + 2; v < v1; v += 5) kit.wood.add(unitShapes.cyl6, C(tone.post, 0.1, random), TRS(u1 - 0.6, y, -v, 0.45, 0.65, 0.45));
    // three steps up from the road at the inland edge
    const sv = middleV + (random() - 0.5) * 4,
      g = kit.Y(u0 - 2, sv);
    for (let k = 0; k < 3; k++) {
      const sy = g + ((y - g) * (k + 1)) / 3.4;
      kit.wood.box(u0 - 2.4 + k * 0.8, g - 0.3, -sv, 0.8, sy - g + 0.3, 2.4, C(tone.plank, 0.08, random));
    }
    rampFloor(kit, u0, middleV, u1, middleV, y, y, v1 - v0);
    rampFloor(kit, u0 - 2.4, sv, u0, sv, g + 0.1, y, 2.4);
  }

  // The raised road: an earthen bank under a crown of packed earth, faced with boards held by posts, from the Coast Road to the
  // platforms; its last stretch a railed ramp of planks on posts onto the first platform's deck.
  function causeway(kit, random, pts, rampFrom) {
    const WIDTH = 6.2,
      board = C(tone.silver, 0.06, random);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i],
        next = pts[i + 1],
        du = next[0] - a[0],
        dv = next[1] - a[1],
        run = Math.hypot(du, dv),
        normalU = -dv / run,
        normalV = du / run;
      if (a[0] >= rampFrom) {
        // the railed ramp
        span(kit.wood, a, next, WIDTH - 1, 0.25, C(tone.plank, 0.06, random));
        for (let t = 0; t <= run + 0.01; t += 2.2) {
          const u = a[0] + (du * t) / run,
            v = a[1] + (dv * t) / run,
            y = a[2] + ((next[2] - a[2]) * t) / run;
          for (const s of [-1, 1])
            post(kit, u + normalU * s * (WIDTH / 2 - 0.6), v + normalV * s * (WIDTH / 2 - 0.6), y + 1.15, 0.16, C(tone.post, 0.1, random));
          post(kit, u, v, y - 0.25, 0.3, C(tone.post, 0.1, random));
        }
        for (const s of [-1, 1]) {
          const off = s * (WIDTH / 2 - 0.6);
          span(
            kit.wood,
            [a[0] + normalU * off, a[1] + normalV * off, a[2] + 1.05],
            [next[0] + normalU * off, next[1] + normalV * off, next[2] + 1.05],
            0.12,
            0.12,
            C(tone.plank),
          );
        }
      } else {
        const H = 1.5;
        span(kit.stone, [a[0], a[1], a[2] - H / 2], [next[0], next[1], next[2] - H / 2], WIDTH, H, C(tone.earth, 0.05, random));
        for (const side of [-1, 1]) {
          const off = side * (WIDTH / 2 + 0.06);
          span(
            kit.wood,
            [a[0] + normalU * off, a[1] + normalV * off, a[2] - 0.45],
            [next[0] + normalU * off, next[1] + normalV * off, next[2] - 0.45],
            0.1,
            0.55,
            board,
          );
          for (let t = 1.5; t < run; t += 3.5) {
            const u = a[0] + (du * t) / run + normalU * (off + side * 0.1),
              v = a[1] + (dv * t) / run + normalV * (off + side * 0.1);
            post(kit, u, v, a[2] + ((next[2] - a[2]) * t) / run - 0.05, 0.2, C(tone.post, 0.1, random));
          }
        }
      }
      rampFloor(kit, a[0], a[1], next[0], next[1], a[2], next[2], WIDTH);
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
  function reeds(K, random, u, v, water) {
    const bed = K.Y(u, v),
      stand = Math.max(water - bed, 0) + 0.8;
    for (let k = 0; k < 4; k++)
      K.wood.box(
        u + (random() - 0.5) * 0.9,
        bed - 0.1,
        -(v + (random() - 0.5) * 0.9),
        0.06,
        stand + random() * 0.9,
        0.06,
        C(tone.reed[k % 3], 0.08, random),
        random() * TAU,
        (random() - 0.5) * 0.3,
      );
  }

  function buildRiverside(kit, random, plan) {
    for (const [kind, u, v, turn] of plan.riverside) {
      if (kind === 'nets') netFrame(kit, random, u, v, turn);
      else hut(kit, random, u, v, turn, kind === 'smoke');
    }
    plan.stilts.forEach(([u, v, deck, turn]) => stiltShack(kit, random, u, v, deck, turn));
    for (let i = 0; i < plan.stilts.length - 1; i++) {
      const [u0, v0, y0] = plan.stilts[i],
        [u1, v1, y1] = plan.stilts[i + 1],
        run = Math.hypot(u1 - u0, v1 - v0),
        gap = 2.9 / run; // from deck edge to deck edge
      walkway(
        kit,
        random,
        [u0 + (u1 - u0) * gap, v0 + (v1 - v0) * gap, y0 - 0.02],
        [u1 - (u1 - u0) * gap, v1 - (v1 - v0) * gap, y1 - 0.02],
      );
    }
    for (const [n, u, v] of plan.landings) {
      const [su, sv, deck] = plan.stilts[n];
      walkway(kit, random, [su - 2.4, sv, deck - 0.02], [u, v, kit.Y(u, v) + 0.25]);
    }
    for (const line of plan.trench)
      for (const [u, v, water] of line) {
        const foot = kit.Y(u, v) - 0.6;
        kit.wood.box(u, foot, -v, 0.3, water + 1.3 + random() * 0.7 - foot, 0.3, C(tone.post, 0.12, random), 0, (random() - 0.5) * 0.08);
      }
    plan.platforms.forEach(p => platform(kit, random, p));
    causeway(kit, random, plan.causeway, plan.ramp);
    track(kit, random, plan.track, plan.tether);
    for (const [u, v, crown, len, wid, turn] of plan.mud) {
      const bed = kit.Y(u, v) - 0.3;
      kit.stone.add(unitShapes.rock, C(tone.mud, 0.06, random), TRS(u, bed, -v, len, (crown - bed) * 1.25, wid, turn));
    }
    for (const [u, v, water] of plan.reeds) reeds(kit, random, u, v, water);
  }

  return { buildRiverside, causeway, hut, netFrame, platform, reeds, stiltShack, track, walkway };
}
