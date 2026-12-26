/**
 * The canvas of a camp: a wall tent, a soldier's ridge tent, a standard on its pole, a square pavilion, stores under a fly, and a
 * lean-to shelter. Canvas sags in catenaries between its poles, with stitched seams and guy ropes to pegs; each is built into a house
 * kit's builders round the kit frame's origin, its door to +z. Worker-safe.
 *
 * @level whole
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { pickR } from '../../math/numbers/random.js';
import { catenaryCanvas, contactShadowPad } from '../cloth/catenary-canvas.js';
import { flownFlag } from '../cloth/hung-cloth.js';
import { C, TRS, stick } from '../builder/primitives.js';
import { HOUSE_PALETTE } from '../builder/house-kit-palette.js';
import { standInStreet } from './street-kinds.js';
import { sampleSurface as surf } from '../shapes/sampled-surface.js';

/**
 * The tent props, bound to a world's shapes, kit frame and palette, and to the trade props whose barrels and crates fill the stores.
 * @param {object} o
 * @param {object} o.shapes - The unit shapes (`createUnitShapes`).
 * @param {Function} o.kitPush - The house kit frame's push (`createHouseKit`).
 * @param {Function} o.kitPop - The house kit frame's pop.
 * @param {object} [o.palette] - The house palette (`hemp` for rope, `cloths` and `awnings`, sRGB hex choices); a house kit's
 *   `palette`, or the kit's default (`HOUSE_PALETTE`).
 * @param {Function} o.propCrates - The trade props' crates (`createTradeProps`).
 * @param {Function} o.propBarrel - The trade props' barrel.
 * @returns {object} Builders, each (B, R, ...) into a kit's builders: `propTent(B, R, colour, w, len, h)` and `propTentS` (a ridge
 * tent), metres; `propTentSteep(B, R, colour, h)`, such tents of slightly different sizes for a camp's rows; `propStandard(B, R, h, flagLength, flagHeight, colour1, colour2, pole, shape)`; `propPavilion(B, R, side, wallH,
 * peak, { roof, wall, open, sides })`; `propStores`; `propLeanTo(B, R, colour, burnt)`.
 */
export function createTentProps({ shapes, kitPush, kitPop, palette = HOUSE_PALETTE, propCrates, propBarrel }) {
  const { cloths: CLOTHS, hemp: HEMP } = palette;
  // A tent in a camp's rows is seen from across the way, and there are hundreds: `ridgeTent` as `standOnGround` makes it, the larger one nearer.
  const pitched = (builders, name, seed, canvas, [wide, long, high], more) =>
    standInStreet(builders, name, { seed, canvas, rope: HEMP, wide, long, high, ...more });
  const propTent = (builders, random, canvas, width = 4.2, long = 5.2, height = 2.5) =>
    void pitched(builders, 'wallTent', 1 + Math.round(width * 100 + long * 10), canvas, [width, long, height], { detail: 0 });
  function propTentS(builders, random, canvas, width = 3.4, long = 4.6, height = 2.2) {
    const chance = random();
    pitched(builders, 'ridgeTent', 1 + ((chance * 1e6) | 0), canvas, [width, long, height], { sag: 0.06 + chance * 0.08, sunk: 0.15 });
  }
  // pole: its thickness, metres; one thin enough for a hand to close round (a carried standard's) is rounder. shape: 'flag' (a
  // square-ended banner), 'pennon' (a long cloth narrowing to a point, its upper edge along the top) or 'bare' (the pole and
  // its finial alone: a standard whose cloth is gone)
  function propStandard(
    builders,
    random,
    height = 7,
    length = 2.3,
    clothHeight = 1.3,
    mainColour = C(0x5e1f2a),
    edgeColour = C(0x5f5d58),
    pole = 0.13,
    shape = 'flag',
  ) {
    // a standard on its pole, burgundy and grey unless given, stirring in the wind
    random(); // two draws an older flag's folds took: kept, so what is built after it stays as it was
    random();
    builders.wood.add(pole < 0.1 ? shapes.cyl : shapes.cyl6, C(0x3a2f28), TRS(0, -0.3, 0, pole, height + 0.3, pole));
    builders.cloth.add(shapes.sph, C(0x8a7a4a), TRS(0, height - 0.05, 0, 0.22, 0.3, 0.22));
    if (shape === 'bare') return;
    flownFlag(builders.cloth, {
      x: 0,
      y: height - 0.14,
      z: 0,
      length,
      height: clothHeight,
      pole: 0.07,
      taper: shape === 'pennon' ? 0.94 : 0.06,
      nu: 9,
      color: (u, v) => (v < 0.17 || v > 0.83 ? edgeColour : mainColour),
    });
  }
  function propPavilion(builders, random, size = 10, wallH = 2.8, peak = 6.6, options = {}) {
    // the command pavilion: a marquee of `sides` walls (square unless given; `size` is the width across two opposite walls) under a
    // swept canvas roof, a wooden pole at every corner, door and awning at +z
    const sides = options.sides ?? 4,
      square = sides === 4,
      // half a wall's length over the distance to it, and the way out through a corner from a wall's middle (both exactly 1
      // for a square, which keeps a square pavilion's numbers what they always were)
      half = square ? 1 : Math.tan(Math.PI / sides),
      cornerX = square ? 1 : Math.SQRT2 * Math.sin(Math.PI / sides),
      cornerZ = square ? 1 : Math.SQRT2 * Math.cos(Math.PI / sides),
      halfSize = size / 2,
      halfWall = halfSize * half, // half a wall's length
      bur = C(options.roof ?? 0x5e1f2a),
      grey = C(options.wall ?? 0x8c897f),
      greyShade = dim(grey, 0.84),
      pole = C(0x3a2f28),
      eaves = halfSize + 0.36,
      awning = square ? 2.7 : Math.min(2.7, halfWall + 0.35); // the awning's half-width: no wider than the door's wall
    for (let face = 0; face < sides; face++) {
      kitPush(0, 0, 0, (face * Math.PI * 2) / sides); // this side's wall lies at +z
      surf(
        builders.cloth,
        6,
        5,
        (u, v) => {
          const k = 1 - v * 0.985;
          return [
            (u - 0.5) * 2 * eaves * half * k,
            wallH + (peak - wallH) * (v - 0.17 * Math.sin(v * Math.PI)) - Math.sin(u * Math.PI) * 0.12 * k,
            eaves * k,
          ];
        },
        (u, v) => (v < 0.18 ? grey : bur),
        { flip: true, back: options.open && greyShade },
      );
      if (face) builders.cloth.box(0, -0.2, halfSize, 2 * halfWall, wallH + 0.2, 0.05, grey);
      else {
        for (const sg of [-1, 1]) {
          builders.cloth.box((sg * (halfWall + 1.3)) / 2, -0.2, halfSize, halfWall - 1.3, wallH + 0.2, 0.05, grey);
          builders.cloth.box(sg * 1.52, 0, halfSize + 0.2, 0.85, 2.35, 0.04, greyShade, sg * 0.5);
        }
        builders.cloth.box(0, 2.35, halfSize, 2.6, wallH - 2.35, 0.05, grey);
        if (!options.open) builders.cloth.box(0, 0, halfSize - 0.15, 2.6, 2.35, 0.03, [0.012, 0.011, 0.01]);
      }
      for (let i = 0; i < 4; i++)
        builders.cloth.box(((i - 1.5) * 2 * halfWall) / 4, -0.2, halfSize + 0.03, 0.09, wallH + 0.2, 0.02, greyShade); // seams between the wall panels
      for (let i = 0; i < 12; i++)
        builders.cloth.add(
          shapes.cone6,
          i % 2 ? bur : grey,
          TRS(((i + 0.5 - 6) * eaves * half) / 6, wallH + 0.03, eaves, (eaves * half) / 6, 0.5, 0.07, 0, Math.PI),
        ); // dagged valance
      builders.wood.add(shapes.cyl6, pole, TRS(halfWall, -0.2, halfSize, 0.14, wallH + 0.25, 0.14)); // the frame's post at this wall's corner
      stick(
        builders.trim,
        [halfWall + 0.2 * cornerX, wallH, halfSize + 0.2 * cornerZ],
        [halfWall + 2.7 * cornerX, 0, halfSize + 2.7 * cornerZ],
        0.03,
        HEMP,
        shapes.box,
      );
      builders.trim.box(halfWall + 2.7 * cornerX, -0.1, halfSize + 2.7 * cornerZ, 0.07, 0.4, 0.07, pole, 0.78, 0.3);
      for (const x of [-halfWall / 2.4, halfWall / 2.4])
        if (face || Math.abs(x) > 1.6) {
          stick(builders.trim, [x, wallH, halfSize + 0.3], [x, 0, halfSize + 2.8], 0.03, HEMP, shapes.box);
          builders.trim.box(x, -0.1, halfSize + 2.8, 0.07, 0.4, 0.07, pole, 0, 0.3);
        }
      kitPop();
    }
    catenaryCanvas(
      builders.cloth,
      [
        [-awning, wallH - 0.1, halfSize + 0.3],
        [awning, wallH - 0.1, halfSize + 0.3],
        [awning, wallH - 0.52, halfSize + 3.4],
        [-awning, wallH - 0.52, halfSize + 3.4],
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
        back: greyShade,
      },
    );
    for (const sg of [-1, 1]) {
      const x = sg * (awning - 0.1);
      builders.wood.add(shapes.cyl6, pole, TRS(x, -0.2, halfSize + 3.35, 0.1, wallH - 0.3, 0.1));
      stick(builders.trim, [x, wallH - 0.5, halfSize + 3.35], [x + sg * 1.1, 0, halfSize + 5.2], 0.03, HEMP, shapes.box);
    }
    contactShadowPad(builders.stain, { x: 0, y: 0.02, z: 0, width: size + 1.2, depth: size + 1.2, mode: 'uv', pattern: 1 });
    kitPush(0, peak - 0.5, 0);
    propStandard(builders, random, 4.2, 2.6, 1.5, options.roof ? bur : undefined, options.wall ? grey : undefined);
    kitPop();
  }

  function propStores(builders, random) {
    // stacked stores under a sagged catenary canvas fly: staved hooped barrels in rows, slatted crates two high, sacks
    const pole = C(0x4a3a2a),
      canvas = C(0x8f8c80, 0.08, random);
    for (const sx of [-1, 1])
      for (const z of [-2.6, 0, 2.6]) {
        const topH = sx < 0 ? 2.5 : 3.0;
        builders.wood.add(shapes.cyl6, pole, TRS(sx * 2.7, -0.2, z, 0.1, topH + 0.2, 0.1));
        builders.wood.add(shapes.cyl6, HEMP, TRS(sx * 2.7, topH - 0.06, z, 0.13, 0.09, 0.13)); // rope lashing at pole head
        if (z) {
          stick(builders.trim, [sx * 2.7, topH, z], [sx * 4.3, 0, z + Math.sign(z) * 1.2], 0.025, HEMP, shapes.box);
          builders.trim.box(sx * 4.3, -0.1, z + Math.sign(z) * 1.2, 0.06, 0.32, 0.06, pole, 0, 0, sx * 0.28);
        }
      }
    catenaryCanvas(
      builders.cloth,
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
        color: canvas,
        back: dim(canvas, 0.5),
      },
    );
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++)
        if (random() < 0.85) propBarrel(builders, random, { x: -1.9 + j * 0.7, z: -2.1 + i * 0.72, size: 0.95 + random() * 0.1 });
    for (let i = 0; i < 3; i++) {
      kitPush(1.2, 0, -1.9 + i * 1.3, Math.PI / 2 + (random() - 0.5) * 0.1);
      propCrates(builders, random, 2);
      kitPush(0, 0.56, 0, 0.1);
      if (random() < 0.7) propCrates(builders, random, 2);
      kitPop();
      kitPop();
    }
    for (let q = 0; q < 10; q++)
      builders.cloth.add(
        shapes.sph,
        C(0x8a7a5a, 0.15, random),
        TRS(-1.4 + (q % 4) * 0.62, 0.2 + (q > 5 ? 0.3 : 0), 1.5 + ((q / 4) | 0) * 0.42, 0.66, 0.42, 0.46, random() * 0.5),
      );
    contactShadowPad(builders.stain, { x: 0, y: 0.017, z: 0, width: 6.2, depth: 6.1, mode: 'uv', pattern: 1 });
  }
  function propLeanTo(builders, random, col, burnt) {
    // a camp follower's shelter, or a shanty against a wall: a sagging sheet or planks on poles, open at +z
    const pole = C(burnt ? 0x1c1714 : 0x4a3a2a, 0.2, random),
      width = 2.4 + random() * 1.2,
      depth = 2.2 + random() * 0.8,
      frontHeight = 1.75 + random() * 0.3;
    for (const sx of [-1, 1]) {
      builders.wood.add(
        shapes.cyl6,
        pole,
        TRS((sx * width) / 2, -0.2, depth / 2, 0.08, frontHeight + 0.2, 0.08, 0, 0, sx * (burnt ? 0.12 : 0.02)),
      );
      builders.wood.add(shapes.cyl6, pole, TRS((sx * width) / 2, -0.2, -depth / 2, 0.07, 0.75, 0.07));
    }
    if (burnt) {
      for (let q = 0; q < 5; q++)
        if (random() < 0.6)
          stick(
            builders.wood,
            [((q - 2) * width) / 5, frontHeight - 0.05, depth / 2],
            [((q - 2) * width) / 5 + (random() - 0.5) * 0.4, random() < 0.5 ? 0.5 : 0.05, -depth / 2 - random() * 0.4],
            0.07,
            C(0x1a1512, 0.3, random),
            shapes.box,
          );
      builders.wood.box(0, frontHeight - 0.1, depth / 2, width + 0.2, 0.08, 0.08, pole, 0, 0, (random() - 0.5) * 0.2);
      return;
    }
    catenaryCanvas(
      builders.cloth,
      [
        [-(width + 0.3) * 0.5, frontHeight, depth * 0.5],
        [(width + 0.3) * 0.5, frontHeight, depth * 0.5],
        [(width + 0.3) * 0.5, 0.5, -depth * 0.5 - 0.2],
        [-(width + 0.3) * 0.5, 0.5, -depth * 0.5 - 0.2],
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
      stick(
        builders.trim,
        [sx * (width * 0.5), frontHeight - 0.04, depth * 0.5],
        [sx * (width * 0.5 + 0.7), 0, depth * 0.5 + 0.7],
        0.018,
        HEMP,
        shapes.box,
      );
    }
    if (random() < 0.6) builders.cloth.box(-width / 2, -0.1, 0, 0.03, 1.0, depth * 0.9, dim(col, 0.8), 0, 0, 0.12);
    builders.cloth.add(
      shapes.cyl6,
      C(pickR(random, CLOTHS), 0.2, random),
      TRS(-width * 0.2, 0.02, -depth * 0.2, 0.3, width * 0.5, 0.3, 0.3, 0, Math.PI / 2),
    );
    if (random() < 0.5) builders.cloth.add(shapes.sph, [0.03, 0.03, 0.03], TRS(width * 0.25, 0.14, depth * 0.2, 0.36, 0.3, 0.36));
    contactShadowPad(builders.stain, { x: 0, y: 0.016, z: 0, width: width + 0.5, depth: depth + 0.5, mode: 'uv', pattern: 1 });
  }
  // a soldier's tent that reads from afar in its rows: steeper than the plain one, and no two of quite one size
  function propTentSteep(B, R, col, h = 2.2) {
    propTentS(B, R, col, 3.2 + R() * 0.4, 4.4 + R() * 0.5, h + R() * 0.2);
  }
  return { propLeanTo, propPavilion, propStandard, propStores, propTent, propTentS, propTentSteep };
}
