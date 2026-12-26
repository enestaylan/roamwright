/**
 * Generic hand-held and carried scene prop geometry builders in metres, centred at the grip or
 * carry point so figures can hold, pass or set them down. Worker-safe (no DOM or WebGL).
 *
 * @level whole
 * @module
 */
import { revolveProfile } from '../shapes/lathed-vessel.js';
import * as THREE from 'three';
import { C, TRS, createFigureUnitShapes, defaultUnitShapes, stick } from '../builder/primitives.js';
import { sackStanding } from './prop-sacks.js';

let fallbackHead = null;

/** Default waterskin half-extents used for hand placement. */
export const WATERSKIN_SIZE = Object.freeze({ wide: 0.09, tall: 0.12, thin: 0.04 });

/**
 * Adds a folded cloth bundle (a doubled linen note or layered folded robes with optional trim).
 * @param {object} builder Geometry builder.
 * @param {object} [o]
 * @param {boolean} [o.robe=false] Larger 5-layer folded robe bundle when true; 2-layer folded note when false.
 * @param {[number, number]} [o.colors] Alternating sRGB hex colours for the layers.
 * @param {number} [o.trim=0xb1ab92] Edge trim sRGB hex (used when `robe` is true).
 * @param {object} [o.shapes] Shared unit shapes.
 */
export function buildFoldedCloth(builder, { robe = false, colors, trim = 0xb1ab92, shapes = defaultUnitShapes() } = {}) {
  const width = robe ? 0.35 : 0.085,
    height = robe ? 0.23 : 0.105,
    layers = robe ? 5 : 2,
    [evenHex, oddHex] = colors ?? (robe ? [0xad9772, 0x8d785b] : [0xab9f83, 0xd0c29f]),
    identity = new THREE.Matrix4();
  for (let i = 0; i < layers; i++) {
    const cloth = new THREE.PlaneGeometry(1, 1, 12, 5);
    const pos = cloth.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const x = (j % 13) / 12,
        y = Math.floor(j / 13) / 5,
        angle = -x * 2 * Math.PI,
        span = Math.cos(angle),
        drop = height * y,
        fold = Math.cos(span * 5 + i * 0.6) * width * 0.035;
      pos.setXYZ(
        j,
        span * width * (0.41 + y * 0.09) + i * 0.002,
        -drop + height * 0.08 * span * span + y * fold,
        i * width * 0.055 + fold + Math.sin(angle) * width * 0.032,
      );
    }
    cloth.computeVertexNormals();
    builder.add(cloth, C(robe ? (i % 2 ? oddHex : evenHex) : i ? oddHex : evenHex), identity);
    cloth.dispose();
  }
  if (robe)
    for (let i = 0; i < 5; i++)
      builder.add(shapes.sph, C(trim), TRS((i - 2) * 0.042, -0.19, 0.09 + Math.cos(i) * 0.009, 0.033, 0.022, 0.009));
}

/**
 * Adds a carved bone whistle with bore and finger holes.
 * @param {object} builder
 * @param {object} [o]
 * @param {number} [o.bone=0xc4b69a]
 * @param {number} [o.bore=0x665b4c]
 * @param {number} [o.hole=0x594f43]
 * @param {object} [o.shapes]
 */
export function buildBoneWhistle(builder, { bone = 0xc4b69a, bore = 0x665b4c, hole = 0x594f43, shapes = defaultUnitShapes() } = {}) {
  builder.add(shapes.cyl16, C(bone), TRS(0, -0.085, 0, 0.026, 0.17, 0.029));
  builder.add(shapes.cyl16, C(bore), TRS(0, 0.085, 0, 0.018, 0.002, 0.019));
  for (const y of [-0.045, -0.02, 0.005, 0.05]) builder.add(shapes.sph, C(hole), TRS(0, y, 0.014, 0.007, 0.009, 0.003));
}

/**
 * Adds a carved masquerade mask (`'peacock'` feather crest or `'tiger'` ears and cheek stripes).
 * @param {object} builder
 * @param {object} [o]
 * @param {'peacock'|'tiger'} [o.style='peacock']
 * @param {number} [o.color] Base sRGB hex (defaults to teal for peacock, ochre for tiger).
 * @param {number} [o.gold=0xb28f5c] Feather crest sRGB hex.
 * @param {number} [o.stripe=0x544338] Cheek stripe sRGB hex.
 * @param {object} [o.shapes]
 */
export function buildFestivalMask(
  builder,
  { style = 'peacock', color, gold = 0xb28f5c, stripe = 0x544338, shapes = defaultUnitShapes() } = {},
) {
  const peacock = style === 'peacock',
    goldCol = C(gold),
    colour = C(color ?? (peacock ? 0x43746e : 0xa76f49));
  const face = new THREE.Shape();
  face.moveTo(-0.095, 0);
  face.bezierCurveTo(-0.105, 0.085, 0.105, 0.085, 0.095, 0);
  face.bezierCurveTo(0.075, -0.085, 0.024, -0.05, 0, -0.08);
  face.bezierCurveTo(-0.024, -0.05, -0.075, -0.085, -0.095, 0);
  for (const side of [-1, 1]) {
    const eye = new THREE.Path();
    eye.absellipse(side * 0.043, 0, 0.023, 0.012, 0, 2 * Math.PI, true, side * 0.13);
    face.holes.push(eye);
  }
  const carving = new THREE.ExtrudeGeometry(face, { depth: 0.012, bevelEnabled: false, curveSegments: 9 });
  builder.add(carving, colour, TRS(0.077, 0, 0, 1, 1, 1));
  carving.dispose();
  if (peacock) {
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.032;
      builder.add(shapes.sph, goldCol, TRS(0.077 + x, 0.066 - Math.abs(x) * 0.3, 0.002, 0.026, 0.1, 0.009, 0, 0, -i * 0.23));
      builder.add(shapes.sph, colour, TRS(0.077 + x * 1.2, 0.094 - Math.abs(x) * 0.3, 0.006, 0.017, 0.025, 0.01));
    }
  } else {
    for (const side of [-1, 1]) {
      builder.add(shapes.sph, colour, TRS(0.077 + side * 0.075, 0.045, 0, 0.038, 0.046, 0.018));
      for (let i = 0; i < 3; i++)
        builder.add(
          shapes.sph,
          C(stripe),
          TRS(0.077 + side * (0.056 + 0.008 * i), -0.018 + i * 0.02, 0.012, 0.036, 0.006, 0.004, 0, 0, side * 0.3),
        );
    }
  }
}

/**
 * Adds a slatted wooden munitions crate with iron bands and a top carry handle at the origin.
 * @param {object} builder
 * @param {object} [o]
 * @param {number} [o.wood=0x9b805f]
 * @param {number} [o.altWood=0x8f7657]
 * @param {number} [o.iron=0x695d51]
 */
export function buildMunitionsCrate(builder, { wood = 0x9b805f, altWood = 0x8f7657, iron = 0x695d51 } = {}) {
  const wCol = C(wood),
    iCol = C(iron);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.095;
    builder.box(x, -0.29, 0.14, 0.094, 0.24, 0.33, i % 2 ? wCol : C(altWood));
  }
  for (const x of [-0.16, 0.16]) builder.box(x, -0.294, 0.14, 0.028, 0.249, 0.337, iCol);
  for (const x of [-0.055, 0.055]) builder.box(x, -0.052, 0, 0.013, 0.055, 0.015, iCol);
  builder.box(0, -0.006, 0, 0.123, 0.014, 0.015, iCol);
}

/**
 * Adds a weathered fired-clay street brick with mortar residue and a chipped corner.
 * @param {object} builder
 * @param {object} [o]
 * @param {number} [o.clay=0x8e4b38]
 * @param {number} [o.chip=0x743c2c]
 * @param {number} [o.mortar=0xa89e8c]
 * @param {object} [o.shapes]
 */
export function buildClayBrick(builder, { clay = 0x8e4b38, chip = 0x743c2c, mortar = 0xa89e8c, shapes = defaultUnitShapes() } = {}) {
  builder.box(0, -0.032, 0.01, 0.215, 0.064, 0.104, C(clay));
  builder.box(-0.072, 0.029, 0.018, 0.058, 0.008, 0.072, C(mortar));
  builder.add(shapes.rock, C(chip), TRS(0.088, -0.005, 0.035, 0.045, 0.038, 0.042, 0.5));
}

/**
 * Adds a faceted glass phial into `glassGb` and its metal collar and cork stopper into `fittingsGb`.
 * @param {object} glassGb Geometry builder for translucent glass.
 * @param {object} fittingsGb Geometry builder for collar and cork.
 * @param {object} [o]
 * @param {number} [o.glass=0x3d8f66]
 * @param {number} [o.collar=0xb89652]
 * @param {number} [o.cork=0x6e4e34]
 * @param {object} [o.shapes]
 */
export function buildGlassVial(
  glassGb,
  fittingsGb,
  { glass = 0x3d8f66, collar = 0xb89652, cork = 0x6e4e34, shapes = defaultUnitShapes() } = {},
) {
  const emerald = C(glass);
  glassGb.add(shapes.cyl6, emerald, TRS(0, -0.028, 0, 0.038, 0.062, 0.038));
  glassGb.add(shapes.cone6, emerald, TRS(0, 0.034, 0, 0.038, 0.018, 0.038));
  glassGb.add(shapes.cyl6, emerald, TRS(0, 0.048, 0, 0.018, 0.018, 0.018));
  fittingsGb.add(shapes.cyl16, C(collar), TRS(0, 0.056, 0, 0.022, 0.006, 0.022));
  fittingsGb.add(shapes.cyl6, C(cork), TRS(0, 0.064, 0, 0.015, 0.012, 0.015));
}

/**
 * Adds an open leather-bound folio with parchment leaves, gilt edges and metal corner bosses.
 * @param {object} builder
 * @param {object} [o]
 * @param {number} [o.leather=0x523423]
 * @param {number} [o.parchment=0xd6c6a5]
 * @param {number} [o.edge=0xb89448]
 * @param {number} [o.corner=0x8e7344]
 * @param {object} [o.shapes]
 */
export function buildOpenBook(
  builder,
  { leather = 0x523423, parchment = 0xd6c6a5, edge = 0xb89448, corner = 0x8e7344, shapes = defaultUnitShapes() } = {},
) {
  const lCol = C(leather),
    pCol = C(parchment),
    eCol = C(edge),
    bCol = C(corner);
  for (const side of [-1, 1]) {
    const tilt = side * 0.24;
    builder.box(side * 0.095, -0.018, 0.08, 0.185, 0.014, 0.255, lCol, 0, 0, tilt);
    builder.box(side * 0.092, -0.002, 0.08, 0.172, 0.026, 0.238, pCol, 0, 0, tilt);
    builder.box(side * 0.176, 0.006, 0.08, 0.008, 0.024, 0.238, eCol, 0, 0, tilt);
    for (const z of [-0.04, 0.2]) builder.box(side * 0.178, -0.014, z, 0.022, 0.018, 0.022, bCol, 0, 0, tilt);
  }
  builder.add(shapes.cyl16, lCol, TRS(0, -0.024, -0.048, 0.036, 0.258, 0.028, 0, Math.PI / 2));
}

/**
 * Adds a spherical fired-clay munition bound in crossed leather straps with a wax plug.
 * @param {object} builder
 * @param {object} [o]
 * @param {number} [o.clay=0x6c513e]
 * @param {number} [o.strap=0x3a2a1e]
 * @param {number} [o.wax=0x8a281e]
 * @param {object} [o.shapes]
 */
export function buildClayBomb(builder, { clay = 0x6c513e, strap = 0x3a2a1e, wax = 0x8a281e, shapes = defaultUnitShapes() } = {}) {
  const sCol = C(strap);
  builder.add(shapes.sph, C(clay), TRS(0, -0.012, 0.018, 0.088, 0.092, 0.088));
  builder.add(shapes.cyl16, sCol, TRS(0, -0.012, 0.018, 0.093, 0.018, 0.093));
  builder.add(shapes.cyl16, sCol, TRS(0, -0.012, 0.018, 0.093, 0.018, 0.093, 0, 0, Math.PI / 2));
  builder.add(shapes.cyl6, C(wax), TRS(0, 0.036, 0.018, 0.024, 0.016, 0.024));
}

/**
 * Adds a breaching charge: two clay bombs lashed side by side with a band, and a pointed clay spike under each to drive the
 * blast into what it stands against (+z).
 * @param {object} builder
 * @param {object} [o]
 * @param {number} [o.clay=0x6c513e]
 * @param {number} [o.strap=0x3a2a1e]
 * @param {number} [o.wax=0x8a281e]
 * @param {object} [o.shapes]
 */
export function buildBreachingCharge(builder, { clay = 0x6c513e, strap = 0x3a2a1e, wax = 0x8a281e, shapes = defaultUnitShapes() } = {}) {
  const apart = 0.082;
  for (const side of [-1, 1]) {
    const x = (side * apart) / 2;
    builder.add(shapes.sph, C(clay), TRS(x, 0.02, 0, 0.088, 0.092, 0.088));
    builder.add(shapes.cyl6, C(wax), TRS(x, 0.062, 0, 0.022, 0.016, 0.022));
    stick(builder, [x, -0.03, -0.02], [x, -0.05, 0.13], 0.034, C(clay));
    builder.add(shapes.sph, C(clay), TRS(x, -0.052, 0.14, 0.022, 0.022, 0.05));
  }
  builder.box(0, 0.008, 0, 0.178, 0.02, 0.096, C(strap));
  builder.box(0, -0.052, 0.045, 0.13, 0.034, 0.018, C(strap));
}

/**
 * Adds an oblong parcel wrapped in mottled hides and bound with four cord lashings.
 * @param {object} builder
 * @param {object} [o]
 * @param {number} [o.hide=0x6b5843]
 * @param {number} [o.under=0x54432f]
 * @param {number} [o.lace=0x2e2219]
 * @param {object} [o.shapes]
 */
export function buildHideBundle(builder, { hide = 0x6b5843, under = 0x54432f, lace = 0x2e2219, shapes = defaultUnitShapes() } = {}) {
  const lCol = C(lace);
  builder.add(shapes.sph, C(hide), TRS(0, 0, 0.02, 0.064, 0.056, 0.18));
  builder.add(shapes.sph, C(under), TRS(0.014, 0.008, 0.036, 0.056, 0.05, 0.15));
  for (const z of [-0.11, -0.04, 0.04, 0.11])
    builder.add(shapes.cyl16, lCol, TRS(0, 0, 0.02 + z, 0.062 - Math.abs(z) * 0.14, 0.007, 0.055 - Math.abs(z) * 0.12, Math.PI / 2));
}

/** Where a hand goes round a goblet ({@link buildGoblet}): how thick it is there, how high over its origin that is, and where its foot is. */
export const GOBLET_HELD = { grip: 0.029, cup: { held: -0.02, foot: -0.075 } };

/**
 * Adds a metal goblet holding wine: a foot, a short stem, and a bowl a hand goes round (`GOBLET_HELD`), whose middle is the origin.
 * @param {object} builder
 * @param {object} [o]
 * @param {number} [o.metal=0xa3a3ab]
 * @param {number} [o.liquid=0x4a0f18]
 */
export function buildGoblet(builder, { metal = 0xa3a3ab, liquid = 0x4a0f18 } = {}) {
  const silver = C(metal),
    outside = [
      [0, -0.075],
      [0.027, -0.075],
      [0.026, -0.071],
      [0.01, -0.066],
      [0.006, -0.057],
      [0.007, -0.047],
      [0.017, -0.038],
      [0.025, -0.022],
      [0.028, 0],
      [0.029, 0.022],
      [0.028, 0.045],
    ],
    wine = 0.03; // how high it stands
  revolveProfile(builder, outside, { segments: 20, wallThickness: 0.002, color: silver });
  revolveProfile(
    builder,
    [
      [0.0265, wine - 0.001],
      [0, wine],
    ],
    { segments: 20, color: C(liquid) },
  );
}

/**
 * Adds a braided fuse cord running east (+X) and sloping downward across uneven ground.
 * @param {object} builder
 * @param {object} [o]
 * @param {number} [o.color=0x16120f]
 * @param {number} [o.length=7.5]
 * @param {number} [o.drop=0.9]
 */
export function buildFuseCord(builder, { color = 0x16120f, length = 7.5, drop = 0.9 } = {}) {
  const col = C(color),
    pts = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    pts.push([u * length, -drop * u * u, Math.sin(u * 5.2) * 0.22]);
  }
  for (let i = 0; i < pts.length - 1; i++) stick(builder, pts[i], pts[i + 1], 0.03, col);
}

/**
 * Adds a coiled end of fuse cord wound for holding in a fist.
 * @param {object} builder
 * @param {object} [o]
 * @param {number} [o.color=0x16120f]
 * @param {object} [o.shapes]
 */
export function buildFuseCoil(builder, { color = 0x16120f, shapes = defaultUnitShapes() } = {}) {
  const col = C(color);
  for (let k = 0; k < 3; k++) builder.add(shapes.cyl16, col, TRS(0, -0.02 + k * 0.022, 0, 0.1, 0.012, 0.1, (k - 1) * 0.3));
  stick(builder, [0, -0.02, 0], [0, -0.3, 0.06], 0.016, col);
}

/**
 * Adds a sewn-hide waterskin with edge seam, horn neck and wooden stopper.
 * @param {object} builder
 * @param {object} [o]
 * @param {number} [o.hide=0x6a4a2e]
 * @param {number} [o.seam=0x3e2a1a]
 * @param {number} [o.neck=0xb8a888]
 * @param {number} [o.stopper=0x5a3e24]
 * @param {object} [o.shapes]
 */
export function buildWaterskin(
  builder,
  { hide = 0x6a4a2e, seam = 0x3e2a1a, neck = 0xb8a888, stopper = 0x5a3e24, shapes = defaultUnitShapes() } = {},
) {
  builder.add(shapes.sph, C(hide), TRS(0, -0.01, 0, WATERSKIN_SIZE.wide * 2, WATERSKIN_SIZE.tall * 2, WATERSKIN_SIZE.thin * 2));
  builder.add(shapes.sph, C(seam), TRS(0, -0.01, 0, WATERSKIN_SIZE.wide * 2.04, WATERSKIN_SIZE.tall * 2.02, WATERSKIN_SIZE.thin * 0.5));
  builder.add(shapes.cyl16, C(neck), TRS(0, 0.13, 0, 0.034, 0.05, 0.034));
  builder.add(shapes.cyl16, C(stopper), TRS(0, 0.162, 0, 0.026, 0.018, 0.026));
}

/**
 * Adds a heaped woollen blanket laid over packs with a rolled cloak at the head end (+Z).
 * @param {object} builder
 * @param {object} [o]
 * @param {number} [o.shade=0x6e5a44]
 * @param {number} [o.fold=0x5a4836]
 * @param {number} [o.cloak=0x4a4038]
 * @param {object} [o.shapes]
 */
export function buildBlanketDecoy(builder, { shade = 0x6e5a44, fold = 0x5a4836, cloak = 0x4a4038, shapes = defaultUnitShapes() } = {}) {
  const under = C(fold);
  builder.add(shapes.sph, C(shade), TRS(0, 0.13, -0.08, 0.27, 0.15, 0.72));
  builder.add(shapes.sph, under, TRS(0.04, 0.17, 0.18, 0.22, 0.13, 0.34));
  builder.add(shapes.sph, C(cloak), TRS(0, 0.11, 0.74, 0.17, 0.11, 0.15));
  builder.add(shapes.sph, under, TRS(0.24, 0.025, -0.02, 0.13, 0.025, 0.7));
}

/**
 * Adds a rounded water-worn pebble or cobble sized in metres.
 * @param {object} builder
 * @param {object} [o]
 * @param {number} [o.size=0.04]
 * @param {number} [o.color=0x8a8478]
 * @param {object} [o.shapes]
 */
export function buildPlainStone(builder, { size = 0.04, color = 0x8a8478, shapes = defaultUnitShapes() } = {}) {
  builder.add(shapes.rock, C(color), TRS(0, 0, 0, size, size * 0.78, size * 0.9, 0.4));
}

/**
 * Adds a standing leather travel pack with a strap across its top.
 * @param {object} builder
 * @param {object} [o]
 * @param {number} [o.hide=0x5e4630]
 * @param {number} [o.strap=0x3a2a1e]
 */
export function buildTravelPack(builder, { hide = 0x5e4630, strap = 0x3a2a1e } = {}) {
  sackStanding(builder, C(hide), { x: 0, y: 0, z: 0, ry: 0, tall: 0.42, wide: 0.3 });
  builder.box(0, 0.36, 0, 0.05, 0.1, 0.24, C(strap));
}

/**
 * Adds a severed head with hair crown, open eyes and neck cut, centred on the skull.
 * @param {object} builder
 * @param {object} [o]
 * @param {number} [o.skin=0xa88268]
 * @param {number} [o.hair=0x3a2c22]
 * @param {number} [o.eye=0x80808a]
 * @param {number} [o.cut=0x7a2020]
 * @param {object} [o.shapes]
 */
export function buildSeveredHead(
  builder,
  { skin = 0xa88268, hair = 0x3a2c22, eye = 0x80808a, cut = 0x7a2020, shapes = defaultUnitShapes() } = {},
) {
  const headShape = shapes.head ?? (fallbackHead ??= createFigureUnitShapes().head);
  builder.add(headShape, C(skin), TRS(0, 0, 0, 0.2, 0.25, 0.22));
  builder.add(shapes.dome, C(hair), TRS(0, 0.005, -0.01, 0.215, 0.24, 0.235, 0, -0.5));
  for (const side of [-1, 1]) builder.add(shapes.sph, C(eye), TRS(side * 0.045, 0.02, 0.09, 0.03, 0.02, 0.02));
  builder.add(shapes.cyl16, C(cut), TRS(0, -0.125, -0.01, 0.06, 0.012, 0.06));
}

/**
 * Adds a whorled conch shell with tapering spire and flaring lip.
 * @param {object} builder
 * @param {object} [o]
 * @param {number} [o.shell=0xe2d6c2]
 * @param {number} [o.lip=0xd9a89a]
 * @param {object} [o.shapes]
 */
export function buildConchShell(builder, { shell = 0xe2d6c2, lip = 0xd9a89a, shapes = defaultUnitShapes() } = {}) {
  const sCol = C(shell);
  builder.add(shapes.sph, sCol, TRS(0, 0, 0, 0.11, 0.1, 0.14));
  builder.add(shapes.cone16, sCol, TRS(0, 0.01, -0.13, 0.07, 0.07, 0.12, -Math.PI / 2));
  builder.add(shapes.cone16, sCol, TRS(0, 0.015, -0.2, 0.035, 0.035, 0.07, -Math.PI / 2));
  builder.add(shapes.sph, C(lip), TRS(0.035, -0.02, 0.08, 0.07, 0.05, 0.1));
}

/**
 * Adds a young child carried in the crook of an arm (about 0.72 m head to foot).
 * @param {object} builder
 * @param {object} [o]
 * @param {number} [o.shift=0xb8a888]
 * @param {number} [o.skin=0xa87a58]
 * @param {number} [o.hair=0x2a1e16]
 * @param {object} [o.shapes]
 */
export function buildCarriedChild(builder, { shift = 0xb8a888, skin = 0xa87a58, hair = 0x2a1e16, shapes = defaultUnitShapes() } = {}) {
  const sCol = C(skin),
    hCol = C(hair);
  builder.add(shapes.sph, C(shift), TRS(0, 0.108, 0, 0.209, 0.377, 0.166));
  builder.add(shapes.sph, sCol, TRS(0, 0.294, 0.008, 0.077, 0.112, 0.076));
  builder.add(shapes.sph, sCol, TRS(0, 0.363, 0.02, 0.147, 0.166, 0.148));
  builder.add(shapes.sph, hCol, TRS(0, 0.403, 0.002, 0.147, 0.095, 0.135));
  for (const sg of [-1, 1]) {
    builder.add(shapes.sph, sCol, TRS(sg * 0.047, -0.139, 0.042, 0.073, 0.228, 0.077, -0.24));
    builder.add(shapes.sph, sCol, TRS(sg * 0.048, -0.25, 0.075, 0.071, 0.066, 0.118));
    builder.add(shapes.sph, sCol, TRS(sg * 0.095, 0.177, 0.02, 0.058, 0.164, 0.064, -0.22, 0, sg * 0.24));
    builder.add(shapes.sph, sCol, TRS(sg * 0.117, 0.114, 0.055, 0.048, 0.065, 0.077));
    builder.add(shapes.sph, hCol, TRS(sg * 0.027, 0.377, 0.086, 0.014, 0.009, 0.013));
  }
}

/**
 * Adds an eel held a third of the way down its length: its head toward -z, its body bending along +z and drooping by its weight.
 * @param {object} builder
 * @param {object} [o]
 * @param {number} [o.length=0.42]
 * @param {number} [o.sway=0.05] How far it bends to a side, metres.
 * @param {number} [o.back=0x272d22]
 * @param {number} [o.head=0x2d3427]
 * @param {object} [o.shapes]
 */
export function buildEel(builder, { length = 0.42, sway = 0.05, back = 0x272d22, head = 0x2d3427, shapes = defaultUnitShapes() } = {}) {
  const pieces = 9,
    start = -length * 0.35;
  let from = [0, 0, start];
  for (let i = 1; i <= pieces; i++) {
    const u = i / pieces,
      to = [Math.sin(u * 5) * sway, -u * u * length * 0.22, start + u * length];
    stick(builder, from, to, 0.017 * (1.05 - 0.8 * u * u), C(back));
    from = to;
  }
  builder.add(shapes.sph, C(head), TRS(0, 0.002, start - length * 0.02, 0.036, 0.032, 0.06));
}
