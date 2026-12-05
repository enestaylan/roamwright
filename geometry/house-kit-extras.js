// What some houses of a house kit carry beside the common run, and the clutter of streets a kit builds near the viewer like a
// house. A spec names one (`build: 'washing'`, `extra: 'belvedere'`) rather than handing over a function, so that a worker
// can build such a house too. Worker-safe.
import { dim } from '../math/color.js';
import { pickR } from '../math/random.js';
import { lerp } from '../math/scalar.js';
import { C, TRS, stick } from './primitives.js';
import { facePut } from './house-kit-frame.js';

/**
 * The house kit's built-in builds and extras, bound to its shapes, frame and palette.
 * @param {object} o
 * @param {object} o.U - The unit shapes.
 * @param {Function} o.kitPush - The kit frame's push.
 * @param {Function} o.kitPop - The kit frame's pop.
 * @param {object} o.palette - The house palette.
 * @param {object} o.lump - A rounded lump geometry (`KIT_LUMP`).
 * @param {Function} o.kitBarrel - The kit's barrel (`createHouseKitOpenings`).
 * @returns {{builds: object, extras: object, propWashing: Function}} `builds`, by name, each called as (kit, random, spec) in
 * place of a house: `washing`, a line across a lane between two upper windows with things drying on it, from (ax, ay, az) to
 * (bx, by, bz) of the spec's origin; `laneBeam`, a timber bracing two houses across a tight lane, between the same ends.
 * `extras`, by name, each called as (kit, house, spec) once its house is built: `belvedere`, a railed lookout astride the
 * ridge, sometimes a pigeon loft; `butt`, a water butt and downpipe at a front corner; `stalls`, roofed stalls against a
 * stable's front (the spec's `stalls`: { aisle, depth, bays }, metres and a count). `propWashing` is the washing line alone.
 */
export function createHouseKitExtras({ U, kitPush, kitPop, palette, lump, kitBarrel }) {
  const { black: BLACK, cloths: CLOTHS, hemp: HEMP } = palette,
    KBLOB = lump;
  function kitBelvedere(B, K, s) {
    // a timber lookout platform astride the ridge, railed, sometimes with a pigeon loft on it
    const R = K.R,
      turn = s.turn,
      span = turn ? s.d : s.w,
      len = turn ? s.w : s.d,
      rise = s.rise,
      half = span / 2;
    if (len < 4.6 || span < 4.4 || rise < 1.8) return;
    const u0 = (R() < 0.5 ? -1 : 1) * len * 0.18,
      ry = turn ? 0 : Math.PI / 2,
      dy = s.h + rise + 0.4,
      tim = K.tim,
      rail = dim(tim, 1.25);
    kitPush(0, 0, 0, ry); // local x now runs along the ridge
    for (const a of [-0.95, 0.95])
      for (const q of [-0.85, 0.85]) {
        const yr = s.h + rise * (1 - Math.abs(q) / half) - 0.1;
        B.wood.box(u0 + a, yr, q, 0.14, dy - yr + 0.05, 0.14, tim);
      }
    B.wood.box(u0, dy, 0, 2.3, 0.1, 2.1, dim(tim, 1.1));
    for (let k = -2; k <= 2; k++) B.trim.box(u0 + k * 0.45, dy + 0.1, 0, 0.04, 0.012, 2.1, dim(tim, 0.7));
    if (R() < 0.5) {
      // a pigeon loft: a slatted box with a landing board and its birds
      B.wood.box(u0, dy + 0.1, -0.35, 1.9, 1.05, 1.1, C(0x6a5a44, 0.15, R));
      B.roof.add(U.prism, dim(s.rc, 0.9), TRS(u0, dy + 1.15, -0.35, 2.2, 0.45, 1.3, 0));
      for (let k = 0; k < 4; k++) B.glass.box(u0 - 0.66 + k * 0.44, dy + 0.55, 0.205, 0.22, 0.2, 0.02, BLACK);
      B.wood.box(u0, dy + 0.42, 0.42, 1.9, 0.04, 0.42, dim(tim, 1.2));
      for (let k = 0, n = 2 + ((R() * 4) | 0); k < n; k++) {
        const px = u0 + (R() - 0.5) * 1.7,
          pz = 0.3 + R() * 0.25,
          py = k % 2 ? dy + 0.46 : dy + 1.25,
          c = C(pickR(R, [0x8a8c90, 0x6c6e74, 0xa8a49c, 0x5a5650]), 0.1, R);
        B.cloth.add(U.sph, c, TRS(px, py + 0.09, pz, 0.15, 0.14, 0.22, R() * 6));
        B.cloth.add(U.sph, c, TRS(px, py + 0.2, pz + 0.07, 0.08, 0.08, 0.08));
      }
    } else {
      for (const q of [-1, 1]) {
        B.wood.box(u0, dy + 0.85, q * 1.02, 2.3, 0.07, 0.07, rail);
        for (let k = -2; k <= 2; k++) B.wood.box(u0 + k * 0.55, dy + 0.1, q * 1.02, 0.05, 0.78, 0.05, rail);
      }
      B.wood.box(u0 + 1.12, dy + 0.85, 0, 0.07, 0.07, 2.1, rail);
      if (R() < 0.6) {
        B.cloth.add(U.taper, [0.3, 0.13, 0.07], TRS(u0 - 0.7, dy + 0.1, 0.6, 0.34, 0.32, 0.34, 0, Math.PI));
        B.cloth.add(KBLOB, [0.08, 0.16, 0.05], TRS(u0 - 0.7, dy + 0.5, 0.6, 0.5, 0.45, 0.5));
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
    put(B.cloth, U.cyl6, [0.08, 0.07, 0.06], sg * (s.w / 2 - 0.12), 0.95, 0.12, 0.1, s.h - 0.5, 0.1);
    put(B.wood, U.box, C(0x5a4632, 0.15, R), sg * (s.w / 2 - 0.45), 0.92, 0.42, 0.62, 0.04, 0.62);
  }
  function propWashing(B, R, s) {
    // a line across a lane between two upper windows, things drying on it; its ends are given from the spec's origin
    const n = 6,
      L = Math.hypot(s.bx - s.ax, s.bz - s.az),
      sag = 0.25 + L * 0.06,
      ry = Math.atan2(-(s.bz - s.az), s.bx - s.ax),
      pts = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      pts.push([lerp(s.ax, s.bx, t), lerp(s.ay, s.by, t) - sag * 4 * t * (1 - t), lerp(s.az, s.bz, t)]);
    }
    for (let k = 0; k < n; k++) stick(B.trim, pts[k], pts[k + 1], 0.018, HEMP, U.box);
    for (const p of [pts[0], pts[n]]) B.cloth.box(p[0], p[1] - 0.06, p[2], 0.1, 0.12, 0.1, [0.05, 0.05, 0.05]);
    for (let t = 0.12 + R() * 0.1; t < 0.9; t += 0.1 + R() * 0.14) {
      const k = Math.min(n - 1, Math.floor(t * n)),
        f = t * n - k,
        a = pts[k],
        b = pts[k + 1],
        x = lerp(a[0], b[0], f),
        y = lerp(a[1], b[1], f),
        z = lerp(a[2], b[2], f),
        w = 0.35 + R() * 0.45,
        h = 0.4 + R() * 0.6;
      B.cloth.add(U.box, C(pickR(R, CLOTHS), 0.15, R), TRS(x, y - h, z, w, h, 0.025, ry, (R() - 0.5) * 0.25, (R() - 0.5) * 0.12));
    }
  }
  // A timber that braces two houses facing each other across a tight lane: the beam let into both walls, a strut under each end,
  // and now and then something hung from it. Its ends are given from the spec's origin, as the washing line's are.
  const LANE_BEAM = { thick: 0.2, inWall: 0.18, strut: 0.75, hung: 0.3 }; // the beam's section, how far it enters a wall, a strut's reach, how often something hangs
  function propLaneBeam(B, R, s) {
    const a = [s.ax, s.ay, s.az],
      b = [s.bx, s.by, s.bz],
      span = Math.hypot(b[0] - a[0], b[2] - a[2]),
      ux = (b[0] - a[0]) / span,
      uz = (b[2] - a[2]) / span,
      oak = C(pickR(R, [0x3a2c20, 0x44332a, 0x2f251c]), 0.12, R),
      { thick, inWall, strut } = LANE_BEAM;
    stick(B.wood, [a[0] - ux * inWall, a[1], a[2] - uz * inWall], [b[0] + ux * inWall, b[1], b[2] + uz * inWall], thick, oak, U.box);
    for (const [end, way] of [
      [a, 1],
      [b, -1],
    ])
      stick(
        B.wood,
        [end[0], end[1] - strut, end[2]],
        [end[0] + way * ux * strut, end[1] - thick * 0.5, end[2] + way * uz * strut],
        thick * 0.7,
        oak,
        U.box,
      );
    if (R() < LANE_BEAM.hung) {
      // a bundle of herbs or a string of onions on a cord, off the middle
      const t = 0.3 + R() * 0.4,
        x = lerp(a[0], b[0], t),
        z = lerp(a[2], b[2], t),
        drop = 0.45 + R() * 0.3;
      stick(B.trim, [x, a[1] - thick * 0.5, z], [x, a[1] - drop, z], 0.012, HEMP, U.box);
      B.cloth.add(U.sph, C(pickR(R, [0x7a6a3a, 0x8a5a34, 0x5d6a3a]), 0.15, R), TRS(x, a[1] - drop - 0.14, z, 0.13, 0.2, 0.13));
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
        kit.wood.add(U.cyl6, timber, TRS(x, 0, face, 0.19, eave + 0.04, 0.19));
        stick(kit.wood, [x, back, wall], [x, eave + 0.12, face + 0.2], 0.08, timber, U.box);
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

  return {
    builds: { washing: propWashing, laneBeam: propLaneBeam },
    extras: { belvedere: kitBelvedere, butt: kitButt, stalls: kitStalls },
    propWashing,
  };
}
