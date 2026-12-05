// The furniture of trade: staved barrels, framed crates, goods laid out, a market stall and its night cover, a toll booth, a
// trough and a goldsmith's stall. Each is built into a house kit's builders (`B.wood`, `B.cloth`, ...) round the kit frame's
// origin, its front to +z. Worker-safe.
import { dim } from '../math/color.js';
import { TAU } from '../math/scalar.js';
import { pickR } from '../math/random.js';
import { catenaryCanvas, contactShadowPad, contactShadowSkirt } from './catenary-canvas.js';
import { C, TRS, stick } from './primitives.js';
import { HOUSE_PALETTE } from './house-kit-palette.js';
import { sackLying, sackStanding } from './prop-sacks.js';
import { sampleSurface as surf } from './sampled-surface.js';

/**
 * The trade props, bound to a world's shapes, kit frame and palette.
 * @param {object} o
 * @param {object} o.shapes - The unit shapes (`createUnitShapes`).
 * @param {Function} o.kitPush - The house kit frame's push (`createHouseKit`).
 * @param {Function} o.kitPop - The house kit frame's pop.
 * @param {object} [o.palette] - The house palette (`hemp` for rope, `cloths` and `awnings`, sRGB hex choices); a house kit's
 *   `palette`, or the kit's default (`HOUSE_PALETTE`).
 * @param {Function} [o.onStall] - Called as each market stall is begun, with the kit frame where it stands (a world may note
 *   them, to cover their wares at night).
 * @returns {object} Builders, each (B, R, ...) into a kit's builders with a random: `propCrates(B, R, n)`, `propGoods`,
 * `propStall`, `propStallCover`, `propTollBooth`, `propTrough`, `propGoldStall`; and `stavedBarrel(B, x, y, z, scale, R,
 * grounded)`, which draws the same two random numbers as the kit's barrel.
 */
export function createTradeProps({ shapes: U, kitPush, kitPop, palette = HOUSE_PALETTE, onStall: noteStall = () => {} }) {
  const { awnings: AWN, cloths: CLOTHS } = palette;
  const FRUIT = [0xb8322a, 0xd8a028, 0x6a9a30, 0xd06a20, 0x7a3a6a];
  const IRON_HOOP = [0.024, 0.022, 0.02];

  // Returns true when the current kit transform stands roughly upright (skip ground stain pads on tilted/overturned props).
  const isUprightKit = B => !B.wood.M || B.wood.M.elements[5] > 0.85;

  // A coopered oak barrel with bilge bulge, dark recessed stave seams, four iron hoops, recessed lid head, and base contact occlusion.
  // Draws the same two random numbers as kitBarrel so seeded camp and city layouts stay deterministic.
  function stavedBarrel(B, x, y, z, s, R, grounded = true) {
    const stave = C(0x5a4330, 0.15, R),
      bilge = C(0x4f3b2a, 0.1, R),
      seam = dim(bilge, 0.42),
      h = 0.86 * s,
      rEnd = 0.56 * s,
      rMid = 0.65 * s;
    B.wood.add(U.cyl, stave, TRS(x, y, z, rEnd, h, rEnd));
    B.wood.add(U.cyl, bilge, TRS(x, y + 0.19 * s, z, rMid, 0.48 * s, rMid));
    B.wood.add(U.cyl, dim(stave, 0.72), TRS(x, y + h - 0.02 * s, z, rEnd * 0.86, 0.025 * s, rEnd * 0.86)); // recessed barrel head
    // Eight vertical stave bevel seams around the bilge and four iron hoops (chime + bilge pairs).
    const seamR = rMid * 0.502;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      B.trim.box(x + Math.cos(a) * seamR, y + 0.14 * s, z + Math.sin(a) * seamR, 0.012 * s, 0.58 * s, 0.012 * s, seam, -a);
    }
    for (const [yy, rad] of [
      [0.09, rEnd + 0.03 * s],
      [0.24, rMid + 0.025 * s],
      [0.6, rMid + 0.025 * s],
      [0.75, rEnd + 0.03 * s],
    ]) {
      B.cloth.add(U.cyl, IRON_HOOP, TRS(x, y + yy * s, z, rad, 0.038 * s, rad));
    }
    contactShadowSkirt(B.wood, {
      x,
      y,
      z,
      shape: 'round',
      radiusX: rEnd * 0.51,
      radiusZ: rEnd * 0.51,
      height: 0.09 * s,
      flare: 0.018 * s,
      segments: 10,
      color: stave,
    });
    if (grounded && isUprightKit(B))
      contactShadowPad(B.stain, { x, y: y + 0.016, z, width: rMid * 1.45, depth: rMid * 1.45, mode: 'uv', pattern: 1 });
  }

  // Helper for a single slatted wooden crate with recessed dark plank seams, corner cleats, lid battens, and base occlusion.
  function framedCrate(B, x, y, z, w, h, d, col, yaw, grounded = true) {
    const seam = dim(col, 0.42),
      batten = dim(col, 0.76),
      cosY = Math.cos(yaw),
      sinY = Math.sin(yaw);
    B.wood.box(x, y, z, w - 0.022, h - 0.008, d - 0.022, seam, yaw); // recessed dark core visible in plank seams
    const slatCount = 3,
      slatH = (h - 0.04) / slatCount;
    for (let row = 0; row < slatCount; row++) {
      const shade = 0.94 + (row % 2) * 0.1;
      B.wood.box(x, y + 0.018 + row * slatH, z, w, slatH - 0.012, d, dim(col, shade), yaw);
    }
    // Vertical corner cleats and iron corner clips.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const lx = sx * (w * 0.5 - 0.018),
          lz = sz * (d * 0.5 - 0.018);
        B.trim.box(x + lx * cosY + lz * sinY, y, z - lx * sinY + lz * cosY, 0.046, h, 0.046, batten, yaw);
      }
    }
    // Two lid plank seams and top cleats.
    for (const sz of [-0.34, 0.34]) {
      const lz = sz * d;
      B.trim.box(x + lz * sinY, y + h - 0.004, z + lz * cosY, w + 0.024, 0.028, Math.max(0.055, d * 0.16), batten, yaw);
    }
    if (grounded) {
      contactShadowSkirt(B.wood, {
        x,
        y: Math.max(0, y),
        z,
        shape: 'rect',
        width: w + 0.008,
        depth: d + 0.008,
        height: 0.07,
        flare: 0.016,
        yaw,
        color: col,
      });
      if (isUprightKit(B))
        contactShadowPad(B.stain, { x, y: Math.max(0, y) + 0.015, z, width: w * 1.35, depth: d * 1.35, yaw, mode: 'uv', pattern: 1 });
    }
  }

  function propCrates(B, R, n = 3) {
    for (let q = 0; q < n; q++) {
      const s = 0.5 + R() * 0.3,
        x = (q - (n - 1) / 2) * 0.75 + (R() - 0.5) * 0.2,
        z = (R() - 0.5) * 0.4,
        c = C(0x7a6245, 0.2, R),
        yaw = R() * 0.5;
      R(); // keep the exact RNG draw count of the previous lid batten call
      framedCrate(B, x, -0.05, z, s, s * 0.85, s, c, yaw, true);
      if (R() < 0.35) {
        const topCol = C(0x6d583f, 0.2, R),
          topYaw = R();
        framedCrate(B, x + 0.06, s * 0.85 - 0.05, z, s * 0.75, s * 0.6, s * 0.75, topCol, topYaw, false);
      }
    }
  }
  function propGoods(B, R) {
    // barrels, crates and sacks left by a wall
    for (let q = 0; q < 2 + ((R() * 3) | 0); q++) stavedBarrel(B, (R() - 0.5) * 2.2, 0, (R() - 0.5) * 1.2, 0.85 + R() * 0.3, R, true);
    kitPush(1.6, 0, 0, R());
    propCrates(B, R, 2);
    kitPop();
    // two sacks lying side by side and a third across them
    for (const [z, y, turn] of [
      [-0.25, 0, 0],
      [0.25, 0, 0],
      [0, 0.3, 0.5],
    ])
      sackLying(B.cloth, C(0x8a7a5a, 0.15, R), -1.5, y, z, turn + (R() - 0.5) * 0.3, 0.82, 0.5, 0.32);
    if (isUprightKit(B)) contactShadowPad(B.stain, { x: -1.5, y: 0.015, z: 0, width: 1.25, depth: 1.15, mode: 'uv', pattern: 1 });
  }
  function propStall(B, R) {
    noteStall(); // a world may cover its wares overnight
    const tim = C(0x4a3828, 0.15, R),
      ac = C(pickR(R, AWN), 0.1, R),
      wc = C(0xd8cfb8, 0.06, R),
      crate = C(0x7a6245, 0.15, R);
    // Planked counter top with dark seam base and lower shelf.
    B.wood.box(0, 0.78, 0, 2.48, 0.05, 1.13, dim(tim, 0.44));
    for (let p = 0; p < 3; p++) B.wood.box(0, 0.796, -0.375 + p * 0.375, 2.5, 0.054, 0.36, dim(tim, 0.96 + (p % 2) * 0.1));
    B.wood.box(0, 0.3, 0, 2.3, 0.05, 0.95, dim(tim, 0.8));
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) B.wood.add(U.cyl6, tim, TRS(sx * 1.16, -0.3, sz * 0.5, 0.08, sz < 0 ? 2.85 : 2.42, 0.08));
    // Striped catenary canvas awning sagging cleanly between the four corner posts, with stitched seams and scalloped front valance.
    const sag = 0.1 + R() * 0.07;
    const stripeColor = u => (Math.floor(u * 6) % 2 ? ac : wc);
    catenaryCanvas(
      B.cloth,
      [
        [-1.36, 2.56, -0.68],
        [1.36, 2.56, -0.68],
        [1.36, 2.04, 0.78],
        [-1.36, 2.04, 0.78],
      ],
      {
        columns: 12,
        rows: 4,
        sag,
        edgeSagU: 0.55,
        edgeSagV: 0.18,
        scallopU: 0.03,
        scallopV: 0.035,
        scallopCountV: 6,
        panelsU: 6,
        seamDarken: 0.14,
        panelVariation: 0.04,
        hemDarken: 0.08,
        color: stripeColor,
        back: dim(wc, 0.55),
      },
    );
    // Scalloped hanging front valance tied along the front eave.
    catenaryCanvas(
      B.cloth,
      [
        [-1.36, 2.04, 0.78],
        [1.36, 2.04, 0.78],
        [1.36, 1.82, 0.78],
        [-1.36, 1.82, 0.78],
      ],
      {
        columns: 12,
        rows: 2,
        sag: sag * 0.55,
        edgeSagU: 1.0,
        edgeSagV: 0,
        scallopV: 0.055,
        scallopCountV: 6,
        panelsU: 6,
        seamDarken: 0.12,
        hemDarken: 0.12,
        color: u => (Math.floor(u * 6) % 2 ? wc : ac),
        back: dim(ac, 0.5),
      },
    );
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const py = sz < 0 ? 2.52 : 2.06;
        stick(B.cloth, [sx * 1.16, py, sz * 0.5], [sx * 1.24, py - 0.16, sz * 0.56], 0.015, [0.42, 0.36, 0.26]);
      }
    for (let q = 0; q < 4; q++) {
      const x = -0.92 + q * 0.61,
        r = R();
      if (r < 0.55) {
        const fc = C(pickR(R, FRUIT), 0.12, R);
        B.wood.box(x, 0.85, 0, 0.5, 0.16, 0.6, crate, 0, -0.18);
        for (let k = 0; k < 8; k++)
          B.cloth.add(
            U.sph,
            fc,
            TRS(x + ((k % 3) - 1) * 0.14 + (R() - 0.5) * 0.04, 1.02 + (k > 5 ? 0.1 : 0), (((k / 3) | 0) - 1) * 0.16, 0.15, 0.15, 0.15),
          );
      } else if (r < 0.8) {
        for (let k = 0; k < 3; k++) {
          B.cloth.add(U.cyl, [0.3, 0.13, 0.07], TRS(x + (k - 1) * 0.17, 0.85, (k % 2) * 0.2 - 0.1, 0.16, 0.22 + k * 0.05, 0.16));
          B.cloth.add(U.sph, [0.3, 0.13, 0.07], TRS(x + (k - 1) * 0.17, 0.99 + k * 0.05, (k % 2) * 0.2 - 0.1, 0.21, 0.2, 0.21));
        }
      } else for (let k = 0; k < 3; k++) B.cloth.box(x, 0.85 + k * 0.07, 0, 0.46, 0.065, 0.36, C(pickR(R, CLOTHS), 0.15, R), R() * 0.3);
    }
    sackStanding(B.cloth, C(0x8a7a5a, 0.15, R), -0.5, 0, -0.75, R() * 3, 0.72, 0.46);
    stavedBarrel(B, 1.65, 0, -0.2, 1, R, true);
    if (isUprightKit(B)) contactShadowPad(B.stain, { x: 0, y: 0.015, z: 0, width: 2.9, depth: 1.6, mode: 'uv', pattern: 1 });
  }

  // The canvas a stall's wares are covered with overnight, roped down over its table (in propStall's frame, front +z): it lies over the
  // goods, falls to the table's edges and hangs below them, deepest at the corners, in loose folds.
  const COVER = { hx: 1.3, hz: 0.64, top: 1.17, edge: 0.88, drop: 0.48 }; // metres: half the table's length and depth, the canvas's height over the goods and at the table's edge, how far it hangs
  function propStallCover(B, R) {
    const { hx, hz, top, edge, drop } = COVER,
      canvas = C(pickR(R, [0x9a917c, 0x8a8470, 0xa59a80]), 0.05, R),
      rope = [0.42, 0.36, 0.26],
      smooth = (a, b, t) => {
        const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
        return k * k * (3 - 2 * k);
      };
    surf(
      B.cloth,
      26,
      12,
      (u, v) => {
        // the sheet as it would lie flat, wider than the table by the drop on every side: what lies past an edge hangs down
        const x = (u - 0.5) * 2 * (hx + drop),
          z = (v - 0.5) * 2 * (hz + drop),
          ox = Math.max(0, Math.abs(x) - hx),
          oz = Math.max(0, Math.abs(z) - hz),
          lumps = 0.05 * (0.5 + 0.5 * Math.cos(((x + 0.92) / 0.61) * Math.PI * 2)), // over the four lots of goods
          slope = Math.max(smooth(0.3, hz, Math.abs(z)), smooth(1.1, hx, Math.abs(x))),
          y = top + lumps * (1 - slope) - (top - edge) * slope - Math.hypot(ox, oz) * 0.96,
          fold = 0.025 * Math.sin(u * 47 + v * 9) * Math.min(1, (ox + oz) * 4);
        return [
          Math.sign(x) * (Math.min(Math.abs(x), hx) + ox * 0.08) + fold,
          y,
          Math.sign(z) * (Math.min(Math.abs(z), hz) + oz * 0.08) + fold,
        ];
      },
      canvas,
      { flip: true, back: dim(canvas, 0.45) },
    );
    // two ropes over it, tied under the table's edge
    for (const x of [-0.62, 0.62]) {
      const path = [
        [x, 0.5, hz + 0.05],
        [x, edge + 0.01, hz + 0.02],
        [x, top + 0.015, 0.3],
        [x, top + 0.015, -0.3],
        [x, edge + 0.01, -hz - 0.02],
        [x, 0.5, -hz - 0.05],
      ];
      for (let i = 1; i < path.length; i++) stick(B.cloth, path[i - 1], path[i], 0.014, rope);
    }
  }

  function propTollBooth(B, R) {
    // the Watch's booth at a gate, where tolls are taken: rubble walls, a hipped tile roof, a counter at its window; front is +z
    const st = C(0x9a8f7c, 0.06, R),
      dk = [0.03, 0.028, 0.026],
      tim = C(0x5a4632, 0.1, R);
    B.stone.box(0, -0.3, 0, 2.6, 0.34, 2.3, dim(st, 0.82));
    B.stone.box(0, 0, 0, 2.4, 2.55, 2.1, st);
    B.roof.add(U.pyr, C(0x8a4a35, 0.08, R), TRS(0, 2.55, 0, 3.3, 1.2, 3.0));
    B.stone.box(-0.45, 0.95, 1.06, 1.05, 0.85, 0.02, dk);
    B.wood.box(-0.45, 0.88, 1.2, 1.25, 0.07, 0.36, tim); // the window and the counter under it
    B.wood.box(-0.45, 1.82, 1.32, 1.2, 0.05, 0.6, tim, 0, -0.5); // its shutter propped up as a hood
    B.trim.box(0.72, 0, 1.06, 0.72, 1.95, 0.03, dim(tim, 0.8)); // the door
    B.wood.box(-0.45, 0.94, 1.24, 0.3, 0.06, 0.2, C(0x6a5a40, 0.1, R)); // the toll box
  }
  function propTrough(B, R) {
    // a stone drinking trough for the beasts coming in, kept full from a pipe; front is +z
    const st = C(0x8d8676, 0.08, R);
    B.stone.box(0, 0, 0, 2.4, 0.72, 0.85, st);
    B.stone.box(0, 0.6, 0, 2.2, 0.08, 0.65, [0.05, 0.065, 0.07]);
    B.stone.box(-1.0, 0, -0.55, 0.3, 1.25, 0.3, dim(st, 0.9));
    B.cloth.add(U.cyl6, [0.05, 0.05, 0.05], TRS(-1.0, 1.0, -0.38, 0.06, 0.25, 0.06, 0, Math.PI / 2));
    B.stone.box(0, -0.02, 0.62, 2.6, 0.04, 0.5, C(0x5a5448, 0.08, R)); // the wet flags in front of it
  }

  function propGoldStall(B, R) {
    // a goldsmith's stall: a closed plank back, a counter of trays under a brightly dyed awning; front is +z
    const tim = C(0x6e5640, 0.15, R),
      ac = C(pickR(R, [0x9a3a30, 0x2f5a7a, 0xb08a30, 0x5a3a6a, 0x3a6a4a, 0xa05a2a]), 0.1, R),
      lt = C(0xcfc6b0, 0.05, R),
      gold = C(0xd8b04a, 0.08, R);
    B.wood.box(0, -0.1, -0.62, 2.6, 2.4, 0.08, dim(tim, 1.2));
    for (const sx of [-1, 1]) {
      B.wood.box(sx * 1.26, -0.1, -0.62, 0.1, 2.62, 0.1, tim);
      B.wood.box(sx * 1.26, -0.1, 0.62, 0.1, 2.28, 0.1, tim);
      B.wood.box(sx * 1.25, -0.1, 0, 0.05, 1.0, 1.2, dim(tim, 1.1));
    }
    B.wood.box(0, -0.1, 0.5, 2.5, 1.02, 0.18, dim(tim, 1.15));
    B.wood.box(0, 0.92, 0.22, 2.6, 0.044, 0.8, dim(tim, 0.44));
    for (let p = 0; p < 3; p++) B.wood.box(0, 0.934, -0.04 + p * 0.26, 2.62, 0.046, 0.248, dim(tim, 0.95 + (p % 2) * 0.1));
    for (let q = 0; q < 4; q++) {
      const x = -0.9 + q * 0.6;
      B.cloth.box(x, 0.98, 0.25, 0.5, 0.03, 0.42, C(pickR(R, [0x2a1a2a, 0x1a2a3a, 0x3a1a1a]), 0.2, R));
      for (let k = 0; k < 5; k++) B.cloth.add(U.sph, gold, TRS(x + (R() - 0.5) * 0.38, 1.0, 0.25 + (R() - 0.5) * 0.3, 0.05, 0.03, 0.05));
    }
    B.wood.box(0, 1.3, -0.5, 1.8, 0.05, 0.22, tim);
    B.wood.box(0.6, 1.35, -0.5, 0.38, 0.26, 0.2, C(0x5e4028, 0.1, R));
    B.cloth.box(0.6, 1.47, -0.39, 0.1, 0.04, 0.02, gold);
    // Sagged dyed canvas awning with stitched stripe seams, scalloped front valance, and post lashings.
    catenaryCanvas(
      B.cloth,
      [
        [-1.4, 2.5, -0.78],
        [1.4, 2.5, -0.78],
        [1.4, 2.12, 1.02],
        [-1.4, 2.12, 1.02],
      ],
      {
        columns: 10,
        rows: 4,
        sag: 0.12,
        edgeSagU: 0.45,
        edgeSagV: 0.15,
        scallopV: 0.04,
        scallopCountV: 5,
        panelsU: 5,
        seamDarken: 0.15,
        hemDarken: 0.08,
        color: u => (Math.floor(u * 5) % 2 ? lt : ac),
        back: dim(lt, 0.52),
      },
    );
    catenaryCanvas(
      B.cloth,
      [
        [-1.4, 2.12, 1.02],
        [1.4, 2.12, 1.02],
        [1.4, 1.9, 1.02],
        [-1.4, 1.9, 1.02],
      ],
      {
        columns: 10,
        rows: 2,
        sag: 0.06,
        edgeSagU: 1,
        edgeSagV: 0,
        scallopV: 0.045,
        scallopCountV: 5,
        panelsU: 5,
        seamDarken: 0.12,
        color: dim(ac, 0.85),
        back: dim(ac, 0.5),
      },
    );
    for (const sx of [-1, 1]) {
      stick(B.cloth, [sx * 1.26, 2.48, -0.62], [sx * 1.34, 2.34, -0.7], 0.015, [0.42, 0.36, 0.26]);
      stick(B.cloth, [sx * 1.26, 2.14, 0.62], [sx * 1.34, 2.02, 0.72], 0.015, [0.42, 0.36, 0.26]);
    }
    if (isUprightKit(B)) contactShadowPad(B.stain, { x: 0, y: 0.015, z: 0.05, width: 3.1, depth: 1.8, mode: 'uv', pattern: 1 });
  }
  return { propCrates, propGoldStall, propGoods, propStall, propStallCover, propTollBooth, propTrough, stavedBarrel };
}
