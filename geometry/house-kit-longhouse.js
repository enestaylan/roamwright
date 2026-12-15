/**
 * A timber-and-stone longhouse form for the house kit ({@link createLonghouseForm}) and a central
 * stone-kerbed hearthstone for rooms ({@link buildLonghouseHearth}).
 *
 * The longhouse spans `length` along local Z (entrance at the `+z` gable) divided into `bays` framed by
 * heavy posts, under a pitched roof with wide overhanging eaves in weathered wooden shingles or weighted
 * bark slabs, a smoke louvre on the ridge, and an under-eaves/wall hanging slot for bones, trophy shields
 * or custom caller fittings. Worker-safe.
 * @module
 */

import { dim } from '../math/color.js';
import { mulberry32 } from '../math/random.js';
import { clamp, lerp } from '../math/scalar.js';
import { C, TRS, defaultUnitShapes, stick } from './primitives.js';

/** Default longhouse dimensions (metres) and muted sRGB hex tones. */
export const LONGHOUSE_DEFAULTS = Object.freeze({
  length: 18,
  width: 8.4,
  wallHeight: 3.1,
  roofRise: 3.4,
  eaves: 1.25,
  gableOverhang: 1.1,
  stoneBase: 0.9,
  bayTarget: 3.4,
  roof: 'shingle',
  boneColor: 0xcbc2ae,
  shieldColors: Object.freeze([0x6b4f3a, 0x4f5a4a, 0x6c4238, 0x5c5346, 0x3f4a52]),
  ironColor: 0x2a2a2d,
  barkColor: 0x5c4c3d,
  ridgeColor: 0x3f342b,
});

// Adds a curved pale bone arch/rib piece hanging beneath the eaves overhang along side `sg` (-1 or +1).
function addEavesBone(kit, U, x, y, z, sg, scale, boneCol, rand) {
  const segs = 5,
    span = 0.72 * scale,
    drop = 0.62 * scale,
    curveOut = 0.22 * scale;
  let prev = [x, y, z - span * 0.45];
  for (let i = 1; i <= segs; i++) {
    const t = i / segs,
      arc = Math.sin(t * Math.PI),
      next = [x + sg * (0.08 + arc * curveOut), y - arc * drop * (0.85 + rand() * 0.2), z + lerp(-span * 0.45, span * 0.45, t)];
    stick(kit.stone, prev, next, (0.042 - 0.014 * Math.abs(t - 0.5)) * scale, boneCol, U.cyl6);
    prev = next;
  }
}

// Adds a weathered circular wooden trophy shield with an iron boss hung flat on an outer wall face.
function addWallShield(kit, U, x, y, z, sg, r, shieldCol, rimCol, ironCol) {
  const yaw = sg > 0 ? Math.PI / 2 : -Math.PI / 2;
  // Unit cylinder stands along +Y; tilt 90 deg so the shield face turns outward along sg * X
  kit.wood.add(U.cyl16 ?? U.cyl6, shieldCol, TRS(x + sg * 0.04, y, z, r * 2, 0.06, r * 2, yaw, Math.PI / 2));
  kit.wood.add(U.cyl16 ?? U.cyl6, rimCol, TRS(x + sg * 0.03, y, z, r * 2.08, 0.04, r * 2.08, yaw, Math.PI / 2));
  kit.stone.add(U.sph, ironCol, TRS(x + sg * 0.09, y, z, r * 0.42, r * 0.42, r * 0.24));
}

/**
 * Makes the house kit's `longhouse` form, bound to its unit shapes and opening helpers.
 *
 * Supported spec fields (metres, local space, entrance on `+z`):
 * - `length` / `d` (long axis along Z), `width` / `w` (across X), `h` (wall height), `rise` (roof rise),
 * - `bays` (number of structural wall bays along the length),
 * - `eaves` (side eaves overhang), `gableOverhang` (front/back roof overhang), `stoneBase` (stone dwarf wall height),
 * - `roof` (`'shingle'` or `'bark'`), `ridgeCol` (optional linear colour for the ridgepole),
 * - `hangings` / `underEaves` (`'bones' | 'shields' | 'both' | { bones?, shields?, arch?, custom? }`),
 * - `hearth` (when true, places an interior stone hearthstone pad under the smoke louvre too).
 *
 * @param {object} o
 * @param {object} o.U - Unit shapes (`box`, `cyl6`, `cyl16`, `sph`, `quad`, `prism`).
 * @param {object} o.palette - House palette (`windowLight`, `black`).
 * @param {object} o.openings - Opening helpers (`kitDoor`, `kitWindow`).
 * @returns {(kit: object, house: object, s: object) => void} The `longhouse` form builder.
 */
export function createLonghouseForm({ U, palette, openings }) {
  const { windowLight: WARM } = palette,
    { kitDoor, kitWindow } = openings;

  return function kitLonghouse(kit, house, s) {
    const { R: rand, st } = house,
      length = s.length ?? Math.max(s.d ?? LONGHOUSE_DEFAULTS.length, (s.w ?? LONGHOUSE_DEFAULTS.width) * 1.4),
      width = s.width ?? Math.min(s.w ?? LONGHOUSE_DEFAULTS.width, length * 0.65),
      hw = width * 0.5,
      hd = length * 0.5,
      h = s.h ?? LONGHOUSE_DEFAULTS.wallHeight,
      rise = s.rise ?? LONGHOUSE_DEFAULTS.roofRise,
      bays = Math.max(3, s.bays ?? Math.round(length / LONGHOUSE_DEFAULTS.bayTarget)),
      eaves = s.eaves ?? LONGHOUSE_DEFAULTS.eaves,
      gableOver = s.gableOverhang ?? LONGHOUSE_DEFAULTS.gableOverhang,
      stoneBase = s.stoneBase ?? LONGHOUSE_DEFAULTS.stoneBase,
      roofKind = s.roof ?? LONGHOUSE_DEFAULTS.roof,
      found = s.found ?? 0.6,
      bayLen = length / bays,
      wallCol = s.col,
      roofCol = roofKind === 'bark' ? (s.barkCol ?? C(LONGHOUSE_DEFAULTS.barkColor, 0.12, rand)) : s.rc,
      timCol = house.tim,
      ridgeCol = s.ridgeCol ?? C(LONGHOUSE_DEFAULTS.ridgeColor, 0.06, rand),
      boneCol = C(LONGHOUSE_DEFAULTS.boneColor, 0.08, rand),
      ironCol = C(LONGHOUSE_DEFAULTS.ironColor);

    // Grounded stone plinth and optional stone dwarf-wall base
    kit.stone.box(0, -found - 1.2, 0, width + 0.5, found + 1.2 + Math.max(0.25, stoneBase), length + 0.5, house.plinth);

    // Main timber or stone-and-timber body walls above the base
    const timberY = Math.max(0.2, stoneBase),
      timberH = Math.max(0.8, h - timberY),
      wallBuilder = st.material === 'stone' ? kit.stone : kit.wood;
    wallBuilder.box(0, timberY, 0, width, timberH, length, wallCol);

    // Heavy corner & bay timber uprights + top wall-plate beams along both long sides
    for (const sg of [-1, 1]) {
      kit.wood.box(sg * (hw + 0.05), h - 0.24, 0, 0.28, 0.26, length + gableOver * 1.4, dim(timCol, 0.92));
      for (let i = 0; i <= bays; i++) {
        const bz = -hd + i * bayLen;
        kit.wood.box(sg * (hw + 0.06), -0.1, bz, 0.26, h + 0.15, 0.26, dim(timCol, 0.84 + rand() * 0.14));
        // Eaves knee brace supporting the wide roof overhang from each bay post
        stick(kit.wood, [sg * (hw + 0.04), h - 0.95, bz], [sg * (hw + eaves * 0.78), h - 0.28, bz], 0.09, dim(timCol, 0.9), U.cyl6);
      }
      // Small shuttered windows in alternating bays
      for (let i = 0; i < bays; i++) {
        if ((i + (sg > 0 ? 0 : 1)) % 2 !== 0) continue;
        const bz = -hd + (i + 0.5) * bayLen,
          put = (gb, shape, col, lx, ly, lz, sx, sy, sz) =>
            gb.add(shape, col, TRS(sg * (hw + lz), ly, bz - sg * lx, sz, sy, sx, sg > 0 ? Math.PI / 2 : -Math.PI / 2));
        kitWindow(kit, put, 0, Math.max(timberY + 0.35, h * 0.48), 0.62, Math.min(0.85, timberH * 0.46), {
          frame: house.frame,
          lit: rand() < house.litP ? WARM[(rand() * WARM.length) | 0] : null,
          sill: timCol,
          lintel: timCol,
        });
      }
    }

    // Gable end triangles (+z front entrance, -z rear) with recessed timber porch at front
    const gableSteps = 5;
    for (const end of [-1, 1]) {
      const gz = end * hd;
      for (let k = 0; k < gableSteps; k++) {
        const f0 = k / gableSteps,
          f1 = (k + 1) / gableSteps,
          stepW = width * (1 - (f0 + f1) * 0.5),
          stepY = h + f0 * rise,
          stepH = (rise / gableSteps) * 1.04;
        wallBuilder.box(0, stepY, gz - end * 0.14, stepW, stepH, 0.32, dim(wallCol, 0.96 - 0.05 * f0));
      }
      // Heavy crossed verge-boards framing each gable overhang
      const gzOut = end * (hd + gableOver * 0.88),
        eavesDrop = (rise / hw) * eaves;
      for (const sg of [-1, 1]) {
        stick(kit.wood, [sg * (hw + eaves + 0.08), h - eavesDrop, gzOut], [-sg * 0.45, h + rise + 0.58, gzOut], 0.11, ridgeCol, U.cyl6);
      }
    }

    // Front doorway at +z gable with heavy timber threshold & lintel
    const frontPut = (gb, shape, col, lx, ly, lz, sx, sy, sz) => gb.add(shape, col, TRS(lx, ly, hd + lz, sx, sy, sz));
    kitDoor(kit, house, frontPut, 0, { w: clamp(width * 0.22, 1.3, 2.1), h: Math.min(2.3, h - 0.45) });

    // Pitched roof slopes with deep overhanging eaves: shingled tiers or overlapping bark slabs + purlins
    const roofLen = length + gableOver * 2,
      slopeRun = hw + eaves + 0.15,
      slopeRise = rise + (rise / hw) * (eaves + 0.15),
      slopeLen = Math.hypot(slopeRun, slopeRise),
      pitchAng = Math.atan2(slopeRise, slopeRun),
      tiers = roofKind === 'bark' ? 4 : 6,
      tierSpan = slopeLen / tiers;

    for (const sg of [-1, 1]) {
      for (let t = 0; t < tiers; t++) {
        const frac = (t + 0.5) / tiers,
          rx = sg * lerp(slopeRun, 0, frac),
          ry = lerp(h - (rise / hw) * (eaves + 0.15), h + rise, frac),
          thick = roofKind === 'bark' ? 0.16 : 0.11,
          shade = dim(roofCol, 0.88 + 0.14 * ((t % 2) * 0.5 + rand() * 0.5));
        kit.roof.add(U.box, shade, TRS(rx, ry, 0, tierSpan + 0.16, thick, roofLen, 0, 0, -sg * pitchAng));
      }
      if (roofKind === 'bark') {
        // Horizontal weighted poles clamping down the bark roof slabs (endpoint-to-endpoint so centred on Z = 0)
        for (const frac of [0.25, 0.62]) {
          const rx = sg * lerp(slopeRun, 0, frac),
            ry = lerp(h - (rise / hw) * (eaves + 0.15), h + rise, frac) + 0.14;
          stick(kit.wood, [rx, ry, -roofLen * 0.49], [rx, ry, roofLen * 0.49], 0.08, dim(timCol, 0.86), U.cyl6);
        }
      }
    }

    // Prominent dark ridgepole projecting slightly past both gables + central smoke louvre over the hall
    stick(kit.wood, [0, h + rise + 0.16, -(roofLen * 0.5 + 0.45)], [0, h + rise + 0.16, roofLen * 0.5 + 0.45], 0.15, ridgeCol, U.cyl6);
    const louvreLen = Math.min(3.4, length * 0.22);
    kit.wood.box(0, h + rise - 0.12, 0, 1.3, 0.68, louvreLen, dim(timCol, 0.8));
    kit.roof.box(0, h + rise + 0.52, 0, 1.75, 0.14, louvreLen + 0.45, dim(roofCol, 0.92));

    // Hanging slot under the eaves & along the outer walls (bones, trophy shields, doorway arch, or custom callback)
    const hangOpt = s.hangings ?? s.underEaves;
    if (hangOpt) {
      const wantBones = hangOpt === 'bones' || hangOpt === 'both' || hangOpt === true || Boolean(hangOpt.bones),
        wantShields = hangOpt === 'shields' || hangOpt === 'both' || Boolean(hangOpt.shields),
        wantArch = hangOpt === 'both' || Boolean(hangOpt.arch),
        eavesDrop = (rise / hw) * eaves,
        eavesY = h - eavesDrop * 0.65;

      for (const sg of [-1, 1]) {
        for (let i = 0; i < bays; i++) {
          const bz = -hd + (i + 0.5) * bayLen;
          if (wantBones) {
            addEavesBone(kit, U, sg * (hw + eaves * 0.46), eavesY, bz, sg, 0.9 + rand() * 0.35, boneCol, rand);
          }
          if (wantShields) {
            const sc = C(LONGHOUSE_DEFAULTS.shieldColors[(rand() * LONGHOUSE_DEFAULTS.shieldColors.length) | 0], 0.12, rand);
            addWallShield(
              kit,
              U,
              sg * hw,
              Math.max(timberY + 0.65, h * 0.55),
              bz + (rand() - 0.5) * 0.4,
              sg,
              0.42 + rand() * 0.08,
              sc,
              dim(timCol, 0.78),
              ironCol,
            );
          }
          if (typeof hangOpt.custom === 'function') {
            hangOpt.custom(kit, { x: sg * (hw + eaves * 0.5), y: eavesY, z: bz, side: sg, bay: i, eaves, wallHeight: h });
          }
        }
      }
      if (wantArch) {
        // Chaotic braided arch of hung trophies & bleached bones over the front gable entrance
        const archR = clamp(width * 0.16, 0.95, 1.45),
          archY = Math.min(2.35, h - 0.4);
        for (let k = 0; k < 7; k++) {
          const a = (k / 6) * Math.PI,
            ax = Math.cos(a) * archR,
            ay = archY + Math.sin(a) * archR * 0.55;
          kit.stone.add(U.cyl6, dim(boneCol, 0.85 + rand() * 0.2), TRS(ax, ay, hd + 0.22, 0.09, 0.52, 0.09, 0, 0, a - Math.PI / 2));
        }
      }
    }

    if (s.hearth) {
      buildLonghouseHearth({ stone: kit.stone, wood: kit.wood, ember: kit.cloth }, { x: 0, y: 0.02, z: 0, U, random: rand });
    }
  };
}

/**
 * Builds a central stone-kerbed longhouse hearthstone for an interior room (or builder bundle):
 * dressed flagstone curb, sunken ash bed, crossed charred hearth logs, glowing ember bed and
 * optional iron spit posts, returning a fire-site record compatible with room fire/smoke systems.
 *
 * @param {object} target - Room object (`R.B.stone`, `R.B.wood`, `R.B.metal`) or `{ stone, wood, ember?, iron? }`.
 * @param {object} [options]
 * @param {number} [options.x=0] - Centre X in room/builder space, metres.
 * @param {number} [options.y=0] - Floor Y in metres.
 * @param {number} [options.z=0] - Centre Z in metres.
 * @param {number} [options.width=2.1] - Hearth width along X, metres.
 * @param {number} [options.length=3.2] - Hearth length along Z, metres.
 * @param {number} [options.kerbHeight=0.22] - Stone kerb height above floor, metres.
 * @param {number} [options.stoneTone=0x7c756a] - Kerb & flagstone sRGB hex.
 * @param {number} [options.logTone=0x352619] - Hearth log sRGB hex.
 * @param {boolean} [options.lit=true] - Include ember bed and fire-site record.
 * @param {string} [options.space] - Optional space id for the returned fire site.
 * @param {() => number} [options.random] - Seeded PRNG.
 * @param {object} [options.U] - Unit shapes (`defaultUnitShapes()`).
 * @returns {{ bounds: { x: number, y: number, z: number, width: number, length: number }, fireSite: object | null }}
 */
export function buildLonghouseHearth(target, options = {}) {
  const {
    x = 0,
    y = 0,
    z = 0,
    width = 2.1,
    length = 3.2,
    kerbHeight = 0.22,
    stoneTone = 0x7c756a,
    logTone = 0x352619,
    lit = true,
    space = null,
    random = mulberry32(31),
    U = defaultUnitShapes(),
  } = options;
  const B = target.B ?? target,
    stone = B.stone,
    wood = B.wood ?? stone,
    iron = B.metal ?? B.iron ?? wood,
    ember = B.ember ?? B.cloth ?? stone,
    stoneCol = C(stoneTone, 0.08, random),
    ashCol = [0.16, 0.15, 0.14],
    logCol = C(logTone, 0.12, random),
    emberCol = lit ? [0.85, 0.28, 0.06] : [0.09, 0.08, 0.08],
    ironCol = C(LONGHOUSE_DEFAULTS.ironColor),
    kerbW = 0.28,
    hw = width * 0.5,
    hl = length * 0.5;

  // Flat hearthstone slab and raised kerb stones around all four sides
  stone.box(x, y, z, width + 0.36, 0.06, length + 0.36, dim(stoneCol, 0.92));
  for (const sg of [-1, 1]) {
    stone.box(x, y + 0.05, z + sg * (hl - kerbW * 0.5), width, kerbHeight, kerbW, dim(stoneCol, 0.96 + 0.06 * sg));
    stone.box(x + sg * (hw - kerbW * 0.5), y + 0.05, z, kerbW, kerbHeight, length - kerbW * 2, dim(stoneCol, 0.94));
  }
  // Ash bed & central ember pile
  stone.box(x, y + 0.06, z, width - kerbW * 2 - 0.06, 0.08, length - kerbW * 2 - 0.06, ashCol);
  ember.add(U.sph, emberCol, TRS(x, y + 0.14, z, width * 0.42, 0.16, length * 0.48));

  // Crossed firewood logs stacked in the pit
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI + (random() - 0.5) * 0.35,
      ox = (random() - 0.5) * 0.18,
      oz = (random() - 0.5) * 0.28;
    wood.add(
      U.cyl6,
      dim(logCol, 0.8 + random() * 0.3),
      TRS(x + ox, y + 0.18 + i * 0.04, z + oz, 0.13, 0.95 + random() * 0.3, 0.13, a, Math.PI / 2 - 0.18),
    );
  }

  // Paired iron firedogs / spit uprights at either end of the hearthstone
  for (const sg of [-1, 1]) {
    const ez = z + sg * (hl - kerbW - 0.22);
    iron.box(x, y + 0.06, ez, 0.07, 0.62, 0.07, ironCol);
    iron.box(x, y + 0.08, ez, 0.44, 0.06, 0.07, ironCol);
  }
  const spitHalf = Math.max(0.4, hl - kerbW - 0.18);
  stick(iron, [x, y + 0.62, z - spitHalf], [x, y + 0.62, z + spitHalf], 0.026, ironCol, U.cyl6);

  const fireSite = lit
    ? { space, type: 'fire', x, y: y + 0.26, z, rate: 1.0, size: 0.72, hot: 1, soot: 0.35, lift: 1.4, light: 1.1 }
    : null;
  if (lit && typeof target.addSite === 'function') target.addSite(fireSite);

  return { bounds: { x, y, z, width, length }, fireSite };
}
