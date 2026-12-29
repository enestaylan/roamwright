/**
 * Simplified distant and remote crowd figure impostors shared across all crowd kinds
 * when baking faraway walk clips (`bakeCrowdWalks`).
 *
 * ```js
 * const figure = farCrowdFigure('distant');
 * ```
 *
 * @level whole
 * @need people of very few triangles for a crowd far away
 * @module
 */

import * as THREE from 'three';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { ANKLE, BOOT_HEEL, BOOT_TOE, HIPS, SHANK, THIGH } from '../bodies/figure-bones.js';
import { GB } from '../builder/builder.js';
import { capFn, loft, sculptMesh } from './figure-sculpt.js';
import { HEAD_PRESETS } from './head-presets.js';
import { headFn } from './head-shape.js';
import { C, plainUnitShapes, TRS } from '../builder/primitives.js';
import { CROWD_DYE, CROWD_PANTS, crowdArrays } from './crowd-weld.js';
import { crowdFigure } from './crowd-geometry.js';

const limbRing = (y, rx, rz, cz, col, joint = 0, blend = joint, w = 1) => [y, rx, rz, 0, cz, col, joint, blend, w];

const BOOT = [0.2, 0.18, 0.16],
  SKIN = [0.88, 0.88, 0.88], // grey, for it is dyed with its owner's own: a tint in it would be another skin than the same person's near by
  FLUSHED = [0.88, 0.78, 0.77]; // the same where blood is near the surface, and in a face's folds

let cutsCache = null;

/**
 * Detail-level presets for far crowd figures:
 * - `'distant'`: full silhouette seen past ~40 m.
 * - `'remote'`: reduced ring/segment mesh (~1/3 the triangles) seen past ~95 m.
 * - `'press'`: ultra-light silhouette (~116 triangles) for figures standing deep in a packed crowd press.
 * - `'mass'`: minimal 3D silhouette (~24 triangles) for distant crowd masses where limbs are sub-pixel.
 *
 * @returns {object} The presets by name, made once.
 */
function farCrowdCuts() {
  if (!cutsCache) {
    const U = plainUnitShapes();
    cutsCache = {
      distant: { torso: 6, skirt: 8, arm: 5, leg: 5, neck: 5, rings: null, head: 2, end: U.sph, eyes: true },
      remote: {
        torso: 5,
        skirt: 6,
        arm: 4,
        leg: 4,
        neck: 4,
        rings: { torso: [0, 1, 3, 5, 6, 8], skirt: [0, 2, 3], arm: [0, 2, 3], leg: [0, 2, 3, 5] },
        head: 0,
        end: new THREE.OctahedronGeometry(0.5, 0),
        eyes: false,
      },
      press: {
        packed: true,
        torso: 5,
        skirt: 5,
        arm: 3,
        leg: 3,
      },
      mass: {
        mass: true,
        body: 3,
        head: 3,
      },
    };
  }
  return cutsCache;
}

// The hair of the farther bodies lies over the very skull under it, so many times as far out: a centimetre and a half over the crown, and a little uneven
const HAIR = { stands: [1.12, 1.11, 1.1], lies: { noise: 0.03, ahead: -0.002, lower: 0 } },
  BARE = -0.22; // how far under the hairline it ends

/**
 * How far over the hairline of the farther bodies a way out from the middle of the head runs: high over the brow, low at the nape.
 *
 * @param {number} _x The way, of length 1: to the side,
 * @param {number} y up
 * @param {number} z and forward.
 * @returns {number} Below 0 the skin is bare.
 */
export const farHairline = (_x, y, z) => y - lerp(0.5, -0.62, sstep(0.55, -0.35, z));

const PLAIN_SKULL = (way, out) => out.set(way.x * 0.085, way.y * 0.1125, way.z * 0.095 + 0.008); // of a body deep in a press
const FACED = 0.32; // how much closer together the points of a head stand before than behind
const headName = (part, level, head) => [part, level, JSON.stringify(head)].join(':'); // (what is sculpted is kept by its name)

// Hair over a skull, both cut alike, so that no corner of the one comes through a side of the other. One so plain that its sides are as broad as its brow
// is not drawn in at the hairline, which would sink its whole front under the skin.
function layHair(builder, level, fine, head, skull, hair) {
  const cap = capFn(...HAIR.stands, { ...HAIR.lies, margin: fine ? farHairline : null, strands: { skull } });
  builder.sculpt(sculptMesh(headName('hair', level, head), fine, cap, FACED), hair, hair, (x, y, z) => farHairline(x, y, z) < BARE);
}

const kept = (rings, cut, part) => (cut.rings ? cut.rings[part].map(i => rings[i]) : rings);

// Flattens the lower half of an end primitive into a boot welt matching the close boot's heel and toe contacts.
function bootUpper(shape) {
  const boot = shape.clone(),
    { position, normal } = boot.attributes,
    n = new THREE.Vector3(),
    welt = 0.035,
    instep = 0.38;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i),
      upper = Math.max(0, y);
    position.setY(i, welt * (y + 0.5) + (1 - welt) * (2 * upper) ** 2);
    position.setZ(i, position.getZ(i) - instep * upper);
    n.fromBufferAttribute(normal, i);
    n.y = (n.y + (y > 0 ? instep * n.z : 0)) / (welt + 8 * (1 - welt) * upper);
    n.normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  return boot;
}

function buildPressCrowd(cut, { dyeColor = CROWD_DYE, pantsColor = CROWD_PANTS, bootColor, skirted = true } = {}) {
  const builder = new GB();
  builder.sk = [];
  builder.sk2 = [];
  builder.skw = [];
  builder.tg = [];
  const cloth = C(dyeColor),
    lower = C(pantsColor),
    hair = C(0x0000d0),
    boot = bootColor === undefined ? BOOT : C(bootColor),
    skin = SKIN;
  // Compact standing/walking silhouette (~116 tris) preserving height, broad shoulders, tunic dye, rounded head, hair, and gait bones.
  loft(
    builder,
    0,
    0,
    0,
    [
      limbRing(0.84, 0.165, 0.115, 0, lower),
      limbRing(1.08, 0.175, 0.115, 0, cloth),
      limbRing(1.41, 0.215, 0.118, 0.006, cloth),
      limbRing(1.52, 0.095, 0.078, -0.004, cloth),
    ],
    cut.torso,
  );
  // a shirt ends at the hips, a tunic above the knees
  loft(
    builder,
    0,
    0,
    0,
    [limbRing(0.98, 0.19, 0.125, 0, cloth), skirted ? limbRing(0.6, 0.218, 0.16, 0, cloth) : limbRing(0.85, 0.195, 0.132, 0, cloth)],
    cut.skirt,
    {
      sk: (y, a) => [0, Math.cos(a) < 0 ? 6 : 8, 1 - 0.38 * sstep(1, 0.6, y)],
    },
  );
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1,
      a = 2 + 2 * i,
      legBone = 6 + 2 * i;
    loft(
      builder,
      side * 0.195,
      1.42,
      0,
      [limbRing(0.02, 0.06, 0.062, 0, cloth, 0, a, 0.7), limbRing(-0.65, 0.036, 0.04, 0.01, cloth, 13 + i)],
      cut.arm,
    );
    loft(
      builder,
      side * 0.097,
      0.93,
      0,
      [
        limbRing(0.0, 0.082, 0.086, 0, lower, 0, legBone, 0.55),
        limbRing(-0.46, 0.058, 0.062, 0, lower, legBone, legBone + 1, 0.5),
        limbRing(-0.91, 0.046, 0.052, 0, boot, legBone + 1),
      ],
      cut.leg,
    );
  }
  builder.bone = 1;
  builder.oy = 1.665;
  layHair(builder, 'press', 0, null, PLAIN_SKULL, hair);
  builder.tv = 1;
  builder.sculpt(sculptMesh('head:press', 0, PLAIN_SKULL, FACED), skin, skin);
  builder.oy = 0;
  return builder;
}

function buildMassCrowd(cut, { dyeColor = CROWD_DYE, pantsColor = CROWD_PANTS } = {}) {
  const builder = new GB();
  builder.sk = [];
  builder.sk2 = [];
  builder.skw = [];
  builder.tg = [];
  const cloth = C(dyeColor),
    lower = C(pantsColor),
    hair = C(0x0000d0),
    skin = SKIN;
  // Minimal 3D silhouette (~24 tris) for distant ranks where limbs are sub-pixel, keeping height, shoulder width,
  // tunic/lower/skin/hair palette channels, and root/leg/head bones so walks and kneeling poses bake identically.
  loft(
    builder,
    0,
    0,
    0,
    [
      limbRing(0.02, 0.15, 0.11, 0, lower, 7, 9, 0.5),
      limbRing(0.84, 0.19, 0.135, 0, cloth, 0, 6, 0.72),
      limbRing(1.46, 0.24, 0.125, 0, cloth, 0),
    ],
    cut.body,
  );
  builder.tv = 1;
  loft(builder, 0, 0, 0, [limbRing(1.52, 0.07, 0.068, 0, skin, 1), limbRing(1.7, 0.095, 0.098, 0.005, skin, 1)], cut.head);
  builder.tv = 0;
  loft(builder, 0, 0, 0, [limbRing(1.69, 0.107, 0.11, -0.006, hair, 1), limbRing(1.81, 0.036, 0.04, -0.012, hair, 1)], cut.head);
  return builder;
}

function buildFarCrowd(
  level,
  { head = HEAD_PRESETS.man, dyeColor = CROWD_DYE, pantsColor = CROWD_PANTS, bootColor, skirt: skirted = true } = {},
) {
  const shapes = plainUnitShapes();
  const cut = farCrowdCuts()[level];
  if (cut.mass) return buildMassCrowd(cut, { dyeColor, pantsColor });
  if (cut.packed) return buildPressCrowd(cut, { dyeColor, pantsColor, bootColor, skirted });
  const shoe = bootUpper(cut.end),
    builder = new GB();
  builder.sk = [];
  builder.sk2 = [];
  builder.skw = [];
  builder.tg = [];
  const cloth = C(dyeColor),
    lower = C(pantsColor),
    hair = C(0x0000d0),
    boot = bootColor === undefined ? BOOT : C(bootColor),
    skin = SKIN;
  const torso = [
    limbRing(0.84, 0.13, 0.1, 0, lower),
    limbRing(0.92, 0.172, 0.118, -0.004, lower),
    limbRing(1.0, 0.166, 0.112, 0, cloth),
    limbRing(1.11, 0.15, 0.1, 0, cloth),
    limbRing(1.22, 0.166, 0.112, 0.006, cloth),
    limbRing(1.33, 0.186, 0.122, 0.012, cloth),
    limbRing(1.42, 0.2, 0.108, 0.004, cloth),
    limbRing(1.475, 0.175, 0.088, -0.004, cloth),
    limbRing(1.52, 0.085, 0.07, -0.006, cloth),
  ];
  loft(builder, 0, 0, 0, kept(torso, cut, 'torso'), cut.torso);
  const hem = skirted ? 1 : 0.38, // how far down the skirt reaches: a shirt's ends at the hips
    skirt = [
      limbRing(1.0, 0.172, 0.117, 0, cloth),
      limbRing(1 - 0.1 * hem, 0.19, 0.132, 0, cloth),
      limbRing(1 - 0.28 * hem, lerp(0.19, 0.205, hem), lerp(0.13, 0.15, hem), 0, cloth),
      limbRing(1 - 0.4 * hem, lerp(0.188, 0.215, hem), lerp(0.128, 0.162, hem), 0, cloth),
    ];
  loft(builder, 0, 0, 0, kept(skirt, cut, 'skirt'), cut.skirt, {
    fold: (v, a) => 1 + v * 0.06 * Math.cos(a * 8),
    sk: (y, a) => [0, Math.cos(a) < 0 ? 6 : 8, 1 - 0.38 * sstep(1, 0.6, y)],
  });
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1,
      a = 2 + 2 * i,
      legBone = 6 + 2 * i;
    const arm = [
      limbRing(0.04, 0.05, 0.053, 0, cloth, 0, a, 0.7),
      limbRing(-0.03, 0.057, 0.06, 0, cloth, a),
      limbRing(-0.3, 0.041, 0.043, 0, cloth, a, a + 1, 0.65),
      limbRing(-0.64, 0.026, 0.031, 0.01, cloth, 13 + i),
    ];
    loft(builder, side * 0.205, 1.43, 0, kept(arm, cut, 'arm'), cut.arm);
    const leg = [
      limbRing(0.03, 0.08, 0.086, 0, lower, 0, legBone, 0.55),
      limbRing(-0.22, 0.072, 0.078, 0, lower, legBone),
      limbRing(-0.46, 0.052, 0.056, 0, lower, legBone, legBone + 1, 0.5),
      limbRing(-0.55, 0.058, 0.062, -0.006, boot, legBone + 1),
      limbRing(-0.78, 0.041, 0.044, 0, boot, legBone + 1),
      limbRing(-0.88, 0.04, 0.043, 0, boot, legBone + 1),
    ];
    loft(builder, side * 0.097, 0.93, 0, kept(leg, cut, 'leg'), cut.leg);
    builder.bone = legBone + 1;
    builder.add(
      shoe,
      boot,
      TRS(side * 0.097, HIPS - THIGH - SHANK - ANKLE, (BOOT_TOE - BOOT_HEEL) / 2, 0.094, 0.105, BOOT_TOE + BOOT_HEEL),
    );
    builder.bone = 13 + i;
    builder.tv = 1;
    builder.add(cut.end, skin, TRS(side * 0.205, 0.745, 0.01, 0.04, 0.12, 0.085));
    builder.bone = 1;
    builder.tv = 0;
    if (cut.eyes) builder.add(shapes.sph, [0.05, 0.04, 0.03], TRS(side * 0.0285, 1.684, 0.068, 0.03, 0.018, 0.022));
  }
  builder.oy = 1.665;
  layHair(builder, level, cut.head, head, headFn(head), hair);
  builder.tv = 1;
  builder.sculpt(sculptMesh(headName('head', level, head), cut.head, headFn(head), FACED), skin, FLUSHED);
  builder.oy = 0;
  // a neck leans from the shoulders to the skull, as the sculpted one does (neck-form.js), and opens into them
  loft(builder, 0, 0, 0, [limbRing(1.5, 0.068, 0.062, -0.022, skin), limbRing(1.62, 0.05, 0.053, 0, skin, 1)], cut.neck);
  return builder;
}

/**
 * Builds the welded typed-array set for a faraway crowd figure (`'distant'`, `'remote'`, `'press'`, or `'mass'`).
 *
 * @param {'distant'|'remote'|'press'|'mass'} [level='distant'] Detail level.
 * @param {object} [options]
 * @param {object} [options.head=HEAD_PRESETS.man] Head sculpt preset.
 * @param {number} [options.dyeColor=CROWD_DYE] Tunic marker colour.
 * @param {number} [options.pantsColor=CROWD_PANTS] Lower-garment marker colour.
 * @param {number} [options.bootColor] What they wear below the knee, if not brown boots.
 * @param {boolean} [options.skirt=true] Whether their clothes reach to above the knees, or end at the hips over trousers.
 * @returns {ReturnType<typeof crowdArrays>}
 */
export function farCrowdArrays(level = 'distant', options = {}) {
  return crowdArrays(buildFarCrowd(level, options).parts(true), null);
}

/**
 * Builds the welded `THREE.BufferGeometry` for a faraway crowd figure (`'distant'`, `'remote'`, `'press'`, or `'mass'`).
 *
 * @param {'distant'|'remote'|'press'|'mass'} [level='distant'] Detail level.
 * @param {object} [options] Forwarded to `farCrowdArrays`.
 * @returns {THREE.BufferGeometry}
 */
export function farCrowdFigure(level = 'distant', options = {}) {
  return crowdFigure(buildFarCrowd(level, options).build(true), null);
}
