/**
 * What some houses of a house kit carry beside the common run, and the clutter of streets a kit builds near the viewer like a house. A
 * spec names one (`build: 'washing'`, `extra: 'belvedere'`) rather than handing over a function, so that a worker can build such a
 * house too. Worker-safe.
 *
 * @level whole
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { pickR } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { leafSpray } from './house-kit-doorstep.js';
import { hungCloth, slackLine, washingCut } from '../cloth/hung-cloth.js';
import { C, TRS, stick } from '../builder/primitives.js';
import { sagPoints } from '../cloth/banner-line.js';
import { facePut } from './house-kit-frame.js';

/**
 * The house kit's built-in builds and extras, bound to its shapes, frame and palette.
 * @param {object} o
 * @param {object} o.U - The unit shapes.
 * @param {Function} o.kitPush - The kit frame's push.
 * @param {Function} o.kitPop - The kit frame's pop.
 * @param {object} o.palette - The house palette.
 * @param {Function} o.kitBarrel - The kit's barrel (`createHouseKitOpenings`).
 * @returns {{builds: object, extras: object, propWashing: Function}} `builds`, by name, each called as (kit, random, spec) in
 * place of a house: `washing`, a line across a lane between two upper windows with things drying on it, from (ax, ay, az) to
 * (bx, by, bz) of the spec's origin; `laneBeam`, a timber bracing two houses across a tight lane, between the same ends.
 * `extras`, by name, each called as (kit, house, spec) once its house is built: `belvedere`, a railed lookout astride the
 * ridge, sometimes a pigeon loft; `butt`, a water butt and downpipe at a front corner; `stalls`, roofed stalls against a
 * stable's front (the spec's `stalls`: { aisle, depth, bays }, metres and a count); `shuttered`, two plank leaves shut over
 * every opening of the house (the spec's `leaf`, their linear colour). `propWashing` is the washing line alone.
 */
export function createHouseKitExtras({ U: shapes, kitPush, kitPop, palette, kitBarrel }) {
  const { black: BLACK, cloths: CLOTHS, hemp: HEMP, shutters: SHUTTERS } = palette;
  function kitBelvedere(builders, house, spec) {
    // a timber lookout platform astride the ridge, railed, sometimes with a pigeon loft on it
    const random = house.R,
      turn = spec.turn,
      span = turn ? spec.d : spec.w,
      len = turn ? spec.w : spec.d,
      rise = spec.rise,
      half = span / 2;
    if (len < 4.6 || span < 4.4 || rise < 1.8) return;
    const u0 = (random() < 0.5 ? -1 : 1) * len * 0.18,
      ry = turn ? 0 : Math.PI / 2,
      dy = spec.h + rise + 0.4,
      tim = house.tim,
      rail = dim(tim, 1.25);
    kitPush(0, 0, 0, ry); // local x now runs along the ridge
    for (const a of [-0.95, 0.95])
      for (const q of [-0.85, 0.85]) {
        const yr = spec.h + rise * (1 - Math.abs(q) / half) - 0.1;
        builders.wood.box(u0 + a, yr, q, 0.14, dy - yr + 0.05, 0.14, tim);
      }
    builders.wood.box(u0, dy, 0, 2.3, 0.1, 2.1, dim(tim, 1.1));
    for (let k = -2; k <= 2; k++) builders.trim.box(u0 + k * 0.45, dy + 0.1, 0, 0.04, 0.012, 2.1, dim(tim, 0.7));
    if (random() < 0.5) {
      // a pigeon loft: a slatted box with a landing board and its birds
      builders.wood.box(u0, dy + 0.1, -0.35, 1.9, 1.05, 1.1, C(0x6a5a44, 0.15, random));
      builders.roof.add(shapes.prism, dim(spec.rc, 0.9), TRS(u0, dy + 1.15, -0.35, 2.2, 0.45, 1.3, 0));
      for (let k = 0; k < 4; k++) builders.glass.box(u0 - 0.66 + k * 0.44, dy + 0.55, 0.205, 0.22, 0.2, 0.02, BLACK);
      builders.wood.box(u0, dy + 0.42, 0.42, 1.9, 0.04, 0.42, dim(tim, 1.2));
      for (let k = 0, n = 2 + ((random() * 4) | 0); k < n; k++) {
        const px = u0 + (random() - 0.5) * 1.7,
          pz = 0.3 + random() * 0.25,
          py = k % 2 ? dy + 0.46 : dy + 1.25,
          c = C(pickR(random, [0x8a8c90, 0x6c6e74, 0xa8a49c, 0x5a5650]), 0.1, random);
        builders.cloth.add(shapes.sph, c, TRS(px, py + 0.09, pz, 0.15, 0.14, 0.22, random() * 6));
        builders.cloth.add(shapes.sph, c, TRS(px, py + 0.2, pz + 0.07, 0.08, 0.08, 0.08));
      }
    } else {
      for (const q of [-1, 1]) {
        builders.wood.box(u0, dy + 0.85, q * 1.02, 2.3, 0.07, 0.07, rail);
        for (let k = -2; k <= 2; k++) builders.wood.box(u0 + k * 0.55, dy + 0.1, q * 1.02, 0.05, 0.78, 0.05, rail);
      }
      builders.wood.box(u0 + 1.12, dy + 0.85, 0, 0.07, 0.07, 2.1, rail);
      if (random() < 0.6) {
        builders.cloth.add(shapes.taper, [0.3, 0.13, 0.07], TRS(u0 - 0.7, dy + 0.42, 0.6, 0.34, 0.32, 0.34, 0, Math.PI));
        leafSpray(builders.cloth, (x, y, z) => [u0 - 0.7 + x, dy + 0.38 + y, 0.6 + z], 0.32, {
          roll: i => house.dress.fraction(0, i >> 5, 0, 200 + (i & 31)),
        });
      }
    }
    kitPop();
  }
  function kitButt(B, K, s) {
    // a water butt at a front corner, fed by a downpipe
    const R = K.R,
      sg = R() < 0.5 ? -1 : 1,
      put = facePut(0, s.w / 2, s.d / 2);
    kitBarrel(B, put, sg * (s.w / 2 - 0.45), 0.42, 1.05, R);
    put(B.cloth, shapes.cyl6, [0.08, 0.07, 0.06], sg * (s.w / 2 - 0.12), 0.95, 0.12, 0.1, s.h - 0.5, 0.1);
    put(B.wood, shapes.box, C(0x5a4632, 0.15, R), sg * (s.w / 2 - 0.45), 0.92, 0.42, 0.62, 0.04, 0.62);
  }
  function propWashing(builders, random, line) {
    // a line across a lane between two upper windows, things drying on it; its ends are given from the spec's origin
    const n = 6,
      length = Math.hypot(line.bx - line.ax, line.bz - line.az),
      sag = 0.25 + length * 0.06,
      ry = Math.atan2(-(line.bz - line.az), line.bx - line.ax),
      pts = sagPoints([line.ax, line.ay, line.az], [line.bx, line.by, line.bz], sag, n);
    slackLine(builders.cloth, pts, 0.011, HEMP);
    for (const p of [pts[0], pts[n]]) builders.cloth.box(p[0], p[1] - 0.06, p[2], 0.1, 0.12, 0.1, [0.05, 0.05, 0.05]);
    for (let t = 0.12 + random() * 0.1; t < 0.9; t += 0.1 + random() * 0.14) {
      const k = Math.min(n - 1, Math.floor(t * n)),
        f = t * n - k,
        from = pts[k],
        to = pts[k + 1],
        x = lerp(from[0], to[0], f),
        y = lerp(from[1], to[1], f),
        z = lerp(from[2], to[2], f),
        width = 0.35 + random() * 0.45,
        height = 0.4 + random() * 0.6;
      const color = C(pickR(random, CLOTHS), 0.15, random),
        seed = random(); // the piece's own: which folds it falls in, and what it is
      hungCloth(builders.cloth, {
        x,
        y,
        z,
        ry,
        w: width,
        h: height,
        color,
        cut: washingCut(width, height, random()),
        slack: 4 * t * (1 - t),
        seed,
        tilt: (to[1] - from[1]) / (length / n),
      });
    }
  }
  // A timber that braces two houses facing each other across a tight lane: the beam let into both walls, a strut under each end,
  // and now and then something hung from it. Its ends are given from the spec's origin, as the washing line's are.
  const LANE_BEAM = { thick: 0.2, inWall: 0.18, strut: 0.75, hung: 0.3 }; // the beam's section, how far it enters a wall, a strut's reach, how often something hangs
  function propLaneBeam(builders, random, line) {
    const from = [line.ax, line.ay, line.az],
      to = [line.bx, line.by, line.bz],
      span = Math.hypot(to[0] - from[0], to[2] - from[2]),
      ux = (to[0] - from[0]) / span,
      uz = (to[2] - from[2]) / span,
      oak = C(pickR(random, [0x3a2c20, 0x44332a, 0x2f251c]), 0.12, random),
      { thick, inWall, strut } = LANE_BEAM;
    stick(
      builders.wood,
      [from[0] - ux * inWall, from[1], from[2] - uz * inWall],
      [to[0] + ux * inWall, to[1], to[2] + uz * inWall],
      thick,
      oak,
      shapes.box,
    );
    for (const [end, way] of [
      [from, 1],
      [to, -1],
    ])
      stick(
        builders.wood,
        [end[0], end[1] - strut, end[2]],
        [end[0] + way * ux * strut, end[1] - thick * 0.5, end[2] + way * uz * strut],
        thick * 0.7,
        oak,
        shapes.box,
      );
    if (random() < LANE_BEAM.hung) {
      // a bundle of herbs or a string of onions on a cord, off the middle
      const t = 0.3 + random() * 0.4,
        x = lerp(from[0], to[0], t),
        z = lerp(from[2], to[2], t),
        drop = 0.45 + random() * 0.3;
      stick(builders.trim, [x, from[1] - thick * 0.5, z], [x, from[1] - drop, z], 0.012, HEMP, shapes.box);
      builders.cloth.add(
        shapes.sph,
        C(pickR(random, [0x7a6a3a, 0x8a5a34, 0x5d6a3a]), 0.15, random),
        TRS(x, from[1] - drop - 0.14, z, 0.13, 0.2, 0.13),
      );
    }
  }
  // Roofed stalls against the front of a stable, with an aisle left clear to its door.
  // Each stall opens onto the yard and is divided from its neighbour by kicking boards.
  function kitStalls(kit, house, s) {
    const { aisle, depth, bays } = s.stalls,
      wall = s.d / 2,
      width = (s.w - aisle) / 2,
      bay = width / bays,
      back = s.h - 0.22,
      eave = back - 0.45,
      pitch = Math.atan2(back - eave, depth),
      timber = C(0x756048),
      face = wall + depth;
    for (const side of [-1, 1]) {
      const centre = side * (aisle / 2 + width / 2);
      kit.wood.box(centre, eave, face, width + 0.25, 0.18, 0.22, dim(timber, 0.87));
      for (let i = 0; i <= bays; i++) {
        const x = side * (aisle / 2 + i * bay);
        kit.wood.add(shapes.cyl6, timber, TRS(x, 0, face, 0.19, eave + 0.04, 0.19));
        stick(kit.wood, [x, back, wall], [x, eave + 0.12, face + 0.2], 0.08, timber, shapes.box);
        for (let k = 0; k < 4; k++)
          kit.wood.box(x, 0.35 + 0.21 * k, wall + depth / 2, 0.075, 0.18, depth, dim(timber, 0.87 + 0.16 * house.R()));
      }
      const boards = Math.ceil(width / 0.32);
      for (let k = 0; k < boards; k++) {
        const x = centre - width / 2 + ((k + 0.5) * width) / boards;
        kit.wood.box(
          x,
          (back + eave) / 2 + 0.14,
          wall + depth / 2,
          width / boards,
          0.08,
          depth + 0.45 + house.R() * 0.1,
          C(0x86715a, 0.09, house.R),
          0,
          pitch,
        );
      }
    }
  }
  // The house shut up, for a night of trouble or an owner away: over each opening its body laid (`house.openings`, five numbers to
  // one: put, along, head, width, storey top) two leaves of planking that meet at its middle, flush on the glass and its frame.
  function kitShuttered(kit, house, { leaf: color = C(SHUTTERS[0]) }) {
    const { openings = [], st: style } = house,
      high = style.windowH ?? 1.4;
    for (let k = 0; k < openings.length; k += 5) {
      const [put, along, head, wide] = openings.slice(k, k + 5),
        leaf = wide / 2 + 0.06;
      for (const side of [-1, 1])
        put(kit.wood, shapes.boxF, color, along + (side * leaf) / 2, head - high, 0.07, leaf - 0.02, high + 0.06, 0.05);
    }
  }

  return {
    builds: { washing: propWashing, laneBeam: propLaneBeam },
    extras: { belvedere: kitBelvedere, butt: kitButt, stalls: kitStalls, shuttered: kitShuttered },
    propWashing,
  };
}
