// The canvas of a camp: a wall tent, a soldier's ridge tent, a standard on its pole, a square pavilion, stores under a fly, and a
// lean-to shelter. Canvas sags in catenaries between its poles, with stitched seams and guy ropes to pegs; each is built into a
// house kit's builders round the kit frame's origin, its door to +z. Worker-safe.
import { dim } from '../math/color.js';
import { pickR } from '../math/random.js';
import { catenaryCanvas, contactShadowPad, contactShadowSkirt } from './catenary-canvas.js';
import { C, TRS, stick } from './primitives.js';
import { HOUSE_PALETTE } from './house-kit-palette.js';
import { sampleSurface as surf } from './sampled-surface.js';

/**
 * The tent props, bound to a world's shapes, kit frame and palette, and to the trade props whose barrels and crates fill the stores.
 * @param {object} o
 * @param {object} o.shapes - The unit shapes (`createUnitShapes`).
 * @param {Function} o.kitPush - The house kit frame's push (`createHouseKit`).
 * @param {Function} o.kitPop - The house kit frame's pop.
 * @param {object} [o.palette] - The house palette (`hemp` for rope, `cloths` and `awnings`, sRGB hex choices); a house kit's
 *   `palette`, or the kit's default (`HOUSE_PALETTE`).
 * @param {Function} o.propCrates - The trade props' crates (`createTradeProps`).
 * @param {Function} o.stavedBarrel - The trade props' barrel.
 * @returns {object} Builders, each (B, R, ...) into a kit's builders: `propTent(B, R, colour, w, len, h)` and `propTentS` (a ridge
 * tent), metres; `propStandard(B, R, h, flagLength, flagHeight, colour1, colour2, pole, shape)`; `propPavilion(B, R, side, wallH,
 * peak, { roof, wall, open, sides })`; `propStores`; `propLeanTo(B, R, colour, burnt)`.
 */
export function createTentProps({ shapes: U, kitPush, kitPop, palette = HOUSE_PALETTE, propCrates, stavedBarrel }) {
  const { cloths: CLOTHS, hemp: HEMP } = palette;
  function propTent(B, R, col, w = 4.2, len = 5.2, h = 2.5) {
    // a wall tent: sagged catenary canvas slopes with stitched seams, ridge along z, door at +z
    const eh = 0.95,
      hw = w / 2,
      hl = len / 2,
      eaveX = hw + 0.08,
      eaveZ = hl + 0.08,
      c2 = dim(col, 0.86),
      pole = C(0x4a3a2a);
    for (const s of [-1, 1]) {
      const corners =
        s > 0
          ? [
              [0, h, -eaveZ],
              [0, h, eaveZ],
              [eaveX, eh, eaveZ],
              [eaveX, eh, -eaveZ],
            ]
          : [
              [0, h, eaveZ],
              [0, h, -eaveZ],
              [-eaveX, eh, -eaveZ],
              [-eaveX, eh, eaveZ],
            ];
      catenaryCanvas(B.cloth, corners, {
        columns: 6,
        rows: 4,
        sag: 0.085,
        edgeSagU: 0.25,
        edgeSagV: 0.2,
        ridgeSag: 0.045,
        scallopV: 0.035,
        scallopCountV: 2,
        panelsU: 4,
        seamDarken: 0.15,
        panelVariation: 0.05,
        hemDarken: 0.1,
        seed: 19 + s * 5,
        color: col,
        flip: true,
        back: dim(col, 0.55),
      });
      B.cloth.box(s * hw, -0.2, 0, 0.03, eh + 0.2, len, c2);
      for (const z of [-hl, 0, hl]) {
        const pz = z + Math.sign(z) * 0.5,
          px = s * (hw + 1.15);
        stick(B.wood, [s * eaveX, eh, z], [px, 0, pz], 0.022, HEMP);
        // Rope collar lashing at the eave grommet and wooden stake driven at an angle.
        B.wood.add(U.cyl6, HEMP, TRS(s * eaveX, eh - 0.04, z, 0.045, 0.08, 0.045));
        B.wood.add(U.cyl6, pole, TRS(px, -0.12, pz, 0.05, 0.34, 0.05, 0, 0, s * 0.3));
      }
      B.cloth.box(s * hw * 0.7, -0.2, hl, hw * 0.6, eh + 0.2, 0.03, c2);
      B.cloth.box(s * (hw * 0.34), -0.2, hl + 0.22, 0.03, 1.75, 0.5, c2, s * 0.5); // door flaps tied back
    }
    B.cloth.add(U.prism, c2, TRS(0, eh, -hl, w, h - eh, 0.03));
    B.cloth.box(0, -0.2, -hl, w, eh + 0.2, 0.03, c2);
    B.cloth.add(U.prism, c2, TRS(0, 1.75, hl, (w * (h - 1.75)) / (h - eh), h - 1.75, 0.03));
    B.cloth.box(0, 0, hl - 0.3, w * 0.42, 1.75, 0.02, [0.012, 0.011, 0.01]);
    for (const z of [-hl, hl]) {
      B.wood.add(U.cyl6, pole, TRS(0, -0.2, z, 0.08, h + 0.5, 0.08));
      stick(B.wood, [0, h + 0.2, z], [0, 0, z + Math.sign(z) * 1.9], 0.022, HEMP);
      B.wood.add(U.cyl6, pole, TRS(0, -0.12, z + Math.sign(z) * 1.9, 0.05, 0.32, 0.05, 0, Math.sign(z) * 0.3));
    }
    B.wood.box(0, h - 0.03, 0, 0.07, 0.07, len + 0.4, pole);
    contactShadowSkirt(B.cloth, {
      x: 0,
      y: 0,
      z: 0,
      shape: 'rect',
      width: w + 0.04,
      depth: len + 0.04,
      height: 0.14,
      flare: 0.04,
      color: c2,
      bottomFactor: 0.44,
    });
    contactShadowPad(B.stain, { x: 0, y: 0.018, z: 0, width: w + 0.9, depth: len + 0.9, mode: 'uv', pattern: 1 });
  }
  function propTentS(B, R, col, w = 3.4, len = 4.6, h = 2.2) {
    // a soldier's ridge tent, catenary canvas sagging between ridge and eave with stitched panel seams: ridge along z, door at +z
    const eh = 0.75,
      hw = w / 2,
      hl = len / 2,
      eaveX = hw + 0.07,
      eaveZ = hl + 0.07,
      c2 = dim(col, 0.86),
      pole = C(0x4a3a2a),
      sag = 0.06 + R() * 0.08;
    for (const s of [-1, 1]) {
      const corners =
        s > 0
          ? [
              [0, h, -eaveZ],
              [0, h, eaveZ],
              [eaveX, eh, eaveZ],
              [eaveX, eh, -eaveZ],
            ]
          : [
              [0, h, eaveZ],
              [0, h, -eaveZ],
              [-eaveX, eh, -eaveZ],
              [-eaveX, eh, eaveZ],
            ];
      catenaryCanvas(B.cloth, corners, {
        columns: 6,
        rows: 4,
        sag,
        edgeSagU: 0.22,
        edgeSagV: 0.2,
        ridgeSag: 0.065,
        scallopV: 0.03,
        scallopCountV: 2,
        panelsU: 4,
        seamDarken: 0.14,
        panelVariation: 0.045,
        hemDarken: 0.09,
        seed: 31 + s * 7,
        color: col,
        flip: true,
        back: dim(col, 0.55),
      });
      B.cloth.box(s * hw, -0.15, 0, 0.03, eh + 0.15, len, c2);
      for (const z of [-hl, 0, hl]) {
        const pz = z + Math.sign(z) * 0.35,
          px = s * (hw + 0.95);
        stick(B.trim, [s * eaveX, eh, z], [px, 0.02, pz], 0.022, HEMP, U.box);
        B.trim.box(px, -0.1, pz, 0.05, 0.3, 0.05, pole, 0, 0, s * 0.3);
      }
      B.cloth.box(s * hw * 0.68, -0.15, hl, hw * 0.64, eh + 0.15, 0.03, c2);
      B.cloth.box(s * hw * 0.3, -0.15, hl + 0.16, 0.03, 1.5, 0.42, c2, s * 0.55);
    }
    B.cloth.add(U.prism, c2, TRS(0, eh, -hl, w, h - eh, 0.03));
    B.cloth.box(0, -0.15, -hl, w, eh + 0.15, 0.03, c2);
    B.cloth.add(U.prism, c2, TRS(0, 1.5, hl, (w * (h - 1.5)) / (h - eh), h - 1.5, 0.03));
    B.cloth.box(0, 0, hl - 0.25, w * 0.4, 1.5, 0.02, [0.012, 0.011, 0.01]);
    for (const z of [-hl, hl]) B.wood.box(0, -0.15, z, 0.07, h + 0.35, 0.07, pole);
    B.wood.box(0, h - 0.05, 0, 0.06, 0.06, len + 0.3, pole);
    contactShadowSkirt(B.cloth, {
      x: 0,
      y: 0,
      z: 0,
      shape: 'rect',
      width: w + 0.04,
      depth: len + 0.04,
      height: 0.12,
      flare: 0.035,
      color: c2,
      bottomFactor: 0.45,
    });
    contactShadowPad(B.stain, { x: 0, y: 0.018, z: 0, width: w + 0.75, depth: len + 0.75, mode: 'uv', pattern: 1 });
  }
  // pole: its thickness, metres; one thin enough for a hand to close round (a carried standard's) is rounder. shape: 'flag' (a
  // square-ended banner), 'pennon' (a long cloth narrowing to a point, its upper edge along the top) or 'bare' (the pole and
  // its finial alone: a standard whose cloth is gone)
  function propStandard(B, R, h = 7, L = 2.3, hh = 1.3, c1 = C(0x5e1f2a), c2 = C(0x5f5d58), pole = 0.13, shape = 'flag') {
    // a standard on its pole, burgundy and grey unless given, stirring in the wind
    const ph = R() * 6,
      droop = 0.25 + R() * 0.3,
      pennon = shape === 'pennon';
    B.wood.add(pole < 0.1 ? U.cyl : U.cyl6, C(0x3a2f28), TRS(0, -0.3, 0, pole, h + 0.3, pole));
    B.cloth.add(U.sph, C(0x8a7a4a), TRS(0, h - 0.05, 0, 0.22, 0.3, 0.22));
    if (shape === 'bare') return;
    surf(
      B.cloth,
      8,
      3,
      (u, v) => [
        0.07 + u * L * (1 - 0.06 * v),
        h - 0.14 - v * hh * (pennon ? 1 - 0.94 * u : 1) - u * u * droop * (0.5 + v * 0.5) + Math.sin(u * 5 + ph) * 0.05,
        Math.sin(u * 6.4 + ph + v * 0.8) * 0.17 * u,
      ],
      (u, v) => (v < 0.17 || v > 0.83 ? c2 : c1),
      { back: true },
    );
  }
  function propPavilion(B, R, s = 10, wallH = 2.8, peak = 6.6, options = {}) {
    // the command pavilion: a marquee of `sides` walls (square unless given; s is the width across two opposite walls) under a
    // swept canvas roof, a wooden pole at every corner, door and awning at +z
    const sides = options.sides ?? 4,
      square = sides === 4,
      // half a wall's length over the distance to it, and the way out through a corner from a wall's middle (both exactly 1
      // for a square, which keeps a square pavilion's numbers what they always were)
      half = square ? 1 : Math.tan(Math.PI / sides),
      cornerX = square ? 1 : Math.SQRT2 * Math.sin(Math.PI / sides),
      cornerZ = square ? 1 : Math.SQRT2 * Math.cos(Math.PI / sides),
      hs = s / 2,
      hw = hs * half, // half a wall's length
      bur = C(options.roof ?? 0x5e1f2a),
      grey = C(options.wall ?? 0x8c897f),
      gd = dim(grey, 0.84),
      pole = C(0x3a2f28),
      ev = hs + 0.36,
      awning = square ? 2.7 : Math.min(2.7, hw + 0.35); // the awning's half-width: no wider than the door's wall
    for (let f = 0; f < sides; f++) {
      kitPush(0, 0, 0, (f * Math.PI * 2) / sides); // this side's wall lies at +z
      surf(
        B.cloth,
        6,
        5,
        (u, v) => {
          const k = 1 - v * 0.985;
          return [
            (u - 0.5) * 2 * ev * half * k,
            wallH + (peak - wallH) * (v - 0.17 * Math.sin(v * Math.PI)) - Math.sin(u * Math.PI) * 0.12 * k,
            ev * k,
          ];
        },
        (u, v) => (v < 0.18 ? grey : bur),
        { flip: true, back: options.open && gd },
      );
      if (f) B.cloth.box(0, -0.2, hs, 2 * hw, wallH + 0.2, 0.05, grey);
      else {
        for (const sg of [-1, 1]) {
          B.cloth.box((sg * (hw + 1.3)) / 2, -0.2, hs, hw - 1.3, wallH + 0.2, 0.05, grey);
          B.cloth.box(sg * 1.52, 0, hs + 0.2, 0.85, 2.35, 0.04, gd, sg * 0.5);
        }
        B.cloth.box(0, 2.35, hs, 2.6, wallH - 2.35, 0.05, grey);
        if (!options.open) B.cloth.box(0, 0, hs - 0.15, 2.6, 2.35, 0.03, [0.012, 0.011, 0.01]);
      }
      for (let i = 0; i < 4; i++) B.cloth.box(((i - 1.5) * 2 * hw) / 4, -0.2, hs + 0.03, 0.09, wallH + 0.2, 0.02, gd); // seams between the wall panels
      for (let i = 0; i < 12; i++)
        B.cloth.add(
          U.cone6,
          i % 2 ? bur : grey,
          TRS(((i + 0.5 - 6) * ev * half) / 6, wallH + 0.03, ev, (ev * half) / 6, 0.5, 0.07, 0, Math.PI),
        ); // dagged valance
      B.wood.add(U.cyl6, pole, TRS(hw, -0.2, hs, 0.14, wallH + 0.25, 0.14)); // the frame's post at this wall's corner
      stick(B.trim, [hw + 0.2 * cornerX, wallH, hs + 0.2 * cornerZ], [hw + 2.7 * cornerX, 0, hs + 2.7 * cornerZ], 0.03, HEMP, U.box);
      B.trim.box(hw + 2.7 * cornerX, -0.1, hs + 2.7 * cornerZ, 0.07, 0.4, 0.07, pole, 0.78, 0.3);
      for (const x of [-hw / 2.4, hw / 2.4])
        if (f || Math.abs(x) > 1.6) {
          stick(B.trim, [x, wallH, hs + 0.3], [x, 0, hs + 2.8], 0.03, HEMP, U.box);
          B.trim.box(x, -0.1, hs + 2.8, 0.07, 0.4, 0.07, pole, 0, 0.3);
        }
      kitPop();
    }
    catenaryCanvas(
      B.cloth,
      [
        [-awning, wallH - 0.1, hs + 0.3],
        [awning, wallH - 0.1, hs + 0.3],
        [awning, wallH - 0.52, hs + 3.4],
        [-awning, wallH - 0.52, hs + 3.4],
      ],
      {
        columns: 8,
        rows: 4,
        sag: 0.15,
        edgeSagU: 0.35,
        edgeSagV: 0.2,
        scallopU: 0.06,
        scallopV: 0.06,
        scallopCountV: 4,
        panelsU: 4,
        seamDarken: 0.14,
        hemDarken: 0.08,
        color: u => (Math.floor(u * 4) % 2 ? bur : grey),
        back: gd,
      },
    );
    for (const sg of [-1, 1]) {
      const x = sg * (awning - 0.1);
      B.wood.add(U.cyl6, pole, TRS(x, -0.2, hs + 3.35, 0.1, wallH - 0.3, 0.1));
      stick(B.trim, [x, wallH - 0.5, hs + 3.35], [x + sg * 1.1, 0, hs + 5.2], 0.03, HEMP, U.box);
    }
    contactShadowPad(B.stain, { x: 0, y: 0.02, z: 0, width: s + 1.2, depth: s + 1.2, mode: 'uv', pattern: 1 });
    kitPush(0, peak - 0.5, 0);
    propStandard(B, R, 4.2, 2.6, 1.5, options.roof ? bur : undefined, options.wall ? grey : undefined);
    kitPop();
  }

  function propStores(B, R) {
    // stacked stores under a sagged catenary canvas fly: staved hooped barrels in rows, slatted crates two high, sacks
    const pole = C(0x4a3a2a),
      cv = C(0x8f8c80, 0.08, R);
    for (const sx of [-1, 1])
      for (const z of [-2.6, 0, 2.6]) {
        const topH = sx < 0 ? 2.5 : 3.0;
        B.wood.add(U.cyl6, pole, TRS(sx * 2.7, -0.2, z, 0.1, topH + 0.2, 0.1));
        B.wood.add(U.cyl6, HEMP, TRS(sx * 2.7, topH - 0.06, z, 0.13, 0.09, 0.13)); // rope lashing at pole head
        if (z) {
          stick(B.trim, [sx * 2.7, topH, z], [sx * 4.3, 0, z + Math.sign(z) * 1.2], 0.025, HEMP, U.box);
          B.trim.box(sx * 4.3, -0.1, z + Math.sign(z) * 1.2, 0.06, 0.32, 0.06, pole, 0, 0, sx * 0.28);
        }
      }
    catenaryCanvas(
      B.cloth,
      [
        [-2.9, 2.5, -2.85],
        [2.9, 3.0, -2.85],
        [2.9, 3.0, 2.85],
        [-2.9, 2.5, 2.85],
      ],
      {
        columns: 8,
        rows: 6,
        sag: 0.19,
        edgeSagU: 0.28,
        edgeSagV: 0.24,
        scallopU: 0.09,
        scallopV: 0.08,
        scallopCountU: 2,
        panelsU: 4,
        panelsV: 2,
        seamDarken: 0.16,
        panelVariation: 0.06,
        hemDarken: 0.08,
        seed: 53,
        color: cv,
        back: dim(cv, 0.5),
      },
    );
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++) if (R() < 0.85) stavedBarrel(B, -1.9 + j * 0.7, 0, -2.1 + i * 0.72, 0.95 + R() * 0.1, R, true);
    for (let i = 0; i < 3; i++) {
      kitPush(1.2, 0, -1.9 + i * 1.3, Math.PI / 2 + (R() - 0.5) * 0.1);
      propCrates(B, R, 2);
      kitPush(0, 0.56, 0, 0.1);
      if (R() < 0.7) propCrates(B, R, 2);
      kitPop();
      kitPop();
    }
    for (let q = 0; q < 10; q++)
      B.cloth.add(
        U.sph,
        C(0x8a7a5a, 0.15, R),
        TRS(-1.4 + (q % 4) * 0.62, 0.2 + (q > 5 ? 0.3 : 0), 1.5 + ((q / 4) | 0) * 0.42, 0.66, 0.42, 0.46, R() * 0.5),
      );
    contactShadowPad(B.stain, { x: 0, y: 0.017, z: 0, width: 6.2, depth: 6.1, mode: 'uv', pattern: 1 });
  }
  function propLeanTo(B, R, col, burnt) {
    // a camp follower's shelter, or a shanty against a wall: a sagging sheet or planks on poles, open at +z
    const pole = C(burnt ? 0x1c1714 : 0x4a3a2a, 0.2, R),
      w = 2.4 + R() * 1.2,
      d = 2.2 + R() * 0.8,
      hf = 1.75 + R() * 0.3;
    for (const sx of [-1, 1]) {
      B.wood.add(U.cyl6, pole, TRS((sx * w) / 2, -0.2, d / 2, 0.08, hf + 0.2, 0.08, 0, 0, sx * (burnt ? 0.12 : 0.02)));
      B.wood.add(U.cyl6, pole, TRS((sx * w) / 2, -0.2, -d / 2, 0.07, 0.75, 0.07));
    }
    if (burnt) {
      for (let q = 0; q < 5; q++)
        if (R() < 0.6)
          stick(
            B.wood,
            [((q - 2) * w) / 5, hf - 0.05, d / 2],
            [((q - 2) * w) / 5 + (R() - 0.5) * 0.4, R() < 0.5 ? 0.5 : 0.05, -d / 2 - R() * 0.4],
            0.07,
            C(0x1a1512, 0.3, R),
            U.box,
          );
      B.wood.box(0, hf - 0.1, d / 2, w + 0.2, 0.08, 0.08, pole, 0, 0, (R() - 0.5) * 0.2);
      return;
    }
    catenaryCanvas(
      B.cloth,
      [
        [-(w + 0.3) * 0.5, hf, d * 0.5],
        [(w + 0.3) * 0.5, hf, d * 0.5],
        [(w + 0.3) * 0.5, 0.5, -d * 0.5 - 0.2],
        [-(w + 0.3) * 0.5, 0.5, -d * 0.5 - 0.2],
      ],
      {
        columns: 6,
        rows: 4,
        sag: 0.15,
        edgeSagU: 0.28,
        edgeSagV: 0.22,
        scallopU: 0.05,
        scallopV: 0.045,
        panelsU: 3,
        seamDarken: 0.14,
        hemDarken: 0.1,
        seed: 71,
        color: col,
        flip: true,
        back: dim(col, 0.45),
      },
    );
    for (const sx of [-1, 1]) {
      stick(B.trim, [sx * (w * 0.5), hf - 0.04, d * 0.5], [sx * (w * 0.5 + 0.7), 0, d * 0.5 + 0.7], 0.018, HEMP, U.box);
    }
    if (R() < 0.6) B.cloth.box(-w / 2, -0.1, 0, 0.03, 1.0, d * 0.9, dim(col, 0.8), 0, 0, 0.12);
    B.cloth.add(U.cyl6, C(pickR(R, CLOTHS), 0.2, R), TRS(-w * 0.2, 0.02, -d * 0.2, 0.3, w * 0.5, 0.3, 0.3, 0, Math.PI / 2));
    if (R() < 0.5) B.cloth.add(U.sph, [0.03, 0.03, 0.03], TRS(w * 0.25, 0.14, d * 0.2, 0.36, 0.3, 0.36));
    contactShadowPad(B.stain, { x: 0, y: 0.016, z: 0, width: w + 0.5, depth: d + 0.5, mode: 'uv', pattern: 1 });
  }
  return { propLeanTo, propPavilion, propStandard, propStores, propTent, propTentS };
}
