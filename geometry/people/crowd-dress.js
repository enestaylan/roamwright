/**
 * Procedural over-clothes and carried gear for instanced crowd figures (aprons, baskets,
 * sacks, caps, fur mantles, armour straps, satchels, swords, shields, and firewood billets),
 * output as worker-safe `GB.parts(true)` typed arrays ready for `crowdArrays`. A crowd's look names its pieces
 * (`gear: ['swordBelt', 'roundShield']`), and a world may add pieces of its own beside `CROWD_GEAR`. A tool is named among them too: one
 * in the hand by its name alone (`'axe'`), and one put away with where it is, `{ tool: 'bow', on: 'back' }`.
 *
 * ```js
 * const parts = crowdGearParts(['apron', 'basket'], 0.2);
 * ```
 *
 * @level whole
 * @need aprons, baskets, sacks, caps and armour on the people of a crowd
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { createHash } from '../../math/numbers/random.js';
import { lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { CLOAK } from '../bodies/figure-bones.js';
import { heldAt } from '../../motion/people/hand-grasp.js';
import { GB } from '../builder/builder.js';
import { CROWD_ARMS, carriedInCrowd } from './crowd-arms.js';
import { capFn, loft, sculptMesh } from './figure-sculpt.js';
import { HANGS, KIND, garmentTag } from '../bodies/garment-tags.js';
import { C, plainUnitShapes, stick, TRS } from '../builder/primitives.js';
import { CROWD_DYE } from './crowd-weld.js';

const SATCHEL = { x: 0.215, z: 0.035 }; // metres right and forward of pelvis centre
// A head-cloth's turns about the neck, from under the hood down over the collar: height, half-breadth, half-depth, how far forward, whose bone.
const NECK_CLOTH = [
  [1.585, 0.072, 0.078, -0.004, 1],
  [1.55, 0.088, 0.094, -0.004, 1],
  [1.535, 0.106, 0.112, 0, 0],
  [1.515, 0.112, 0.114, 0, 0],
  [1.505, 0.142, 0.132, 0.002, 0],
  [1.48, 0.158, 0.142, 0.004, 0],
  [1.452, 0.166, 0.148, 0.004, 0],
  [1.443, 0.15, 0.13, 0.002, 0],
];
const defaultHash = createHash(42);

/** Dimensions of a split firewood billet carried by fire-tending camp roles (radius and half-length, metres). */
export const FIREWOOD = { r: 0.019, half: 0.21 };

const ring = (y, rx, rz, cx, cz, shade, bone = 0) => [y, rx, rz, cx, cz, shade, bone];

/**
 * What a piece of gear is made with.
 * @typedef {object} GearKit
 * @property {number} sx Half-breadth of the figure's shoulders in metres.
 * @property {number|boolean} low Non-zero for the simplified medium and light meshes.
 * @property {(x: number, y: number, salt?: number) => number} hash Seeded 2D hash returning `[0, 1)`.
 * @property {number} dyeColor Marker hex colour the crowd's tunic tint replaces.
 * @property {number} hood Colour of the wearer's hood, hex.
 * @property {import('../../runtime/kinds/kinds.js').KindList} [kinds] The world's own list of kinds, where a page has more than one world.
 * @property {object} shapes Unit shapes (`plainUnitShapes`).
 * @property {THREE.Color} belt Dark strap leather.
 * @property {THREE.Color} iron Dull iron.
 * @property {THREE.Color} flax Undyed cloth.
 * @property {number} leatherTag Garment tag of leather (0 when `low`).
 * @property {number} linenTag Garment tag of hanging linen (0 when `low`).
 * @property {number} plateTag Garment tag of plate (0 when `low`).
 */

// A long work apron, its straps crossed behind.
function apron(builder, { low, shapes, flax, linenTag }) {
  builder.tv = linenTag;
  const rings = [
    ring(1.35, 0.067, 0.025, 0, 0.146, flax),
    ring(1.22, 0.088, 0.043, 0, 0.12, flax),
    ring(1.04, 0.126, 0.063, 0, 0.087, flax),
    ring(0.96, 0.155, 0.08, 0, 0.088, flax),
    ring(0.78, 0.171, 0.092, 0, 0.092, C(0xa48d6d)),
    ring(0.57, 0.179, 0.121, 0, 0.09, C(0x918063)),
  ];
  loft(builder, 0, 0, 0, rings, low ? 8 : 14, {
    a0: 0.37,
    a1: Math.PI - 0.37,
    fold: (v, a) => 1 + v * 0.038 * Math.cos(a * 11),
    sk: (y, a) => [0, Math.cos(a) < 0 ? 6 : 8, 1 - 0.38 * sstep(0.98, 0.57, y)],
  });
  for (const side of [-1, 1]) {
    stick(builder, [side * 0.063, 1.338, 0.159], [side * 0.074, 1.486, 0.048], 0.018, flax);
    stick(builder, [side * 0.074, 1.486, 0.048], [side * 0.095, 1.4, -0.096], 0.018, flax);
  }
  builder.add(shapes.cyl16, flax, TRS(0, 0.99, 0.006, 0.35, 0.025, 0.262));
}

// A tied sack hanging from the left hand.
function sack(builder, { sx, low, belt, flax, linenTag }) {
  builder.bone = 13;
  builder.tv = linenTag;
  loft(
    builder,
    -sx - 0.048,
    0.71,
    0,
    [
      ring(0.004, 0.021, 0.019, 0.045, 0.015, flax, 13),
      ring(-0.035, 0.014, 0.018, 0.052, 0.018, belt, 13),
      ring(-0.075, 0.065, 0.055, 0.039, 0.018, flax, 13),
      ring(-0.155, 0.117, 0.094, 0.008, 0.02, flax, 13),
      ring(-0.255, 0.101, 0.081, 0.005, 0.023, flax, 13),
      ring(-0.293, 0.003, 0.003, 0.018, 0.024, belt, 13),
    ],
    low ? 8 : 14,
    { fold: (v, a) => 1 + (1 - 0.4 * v) * 0.1 * (Math.cos(a * 7 + v) + 0.25 * Math.sin(a * 11)) },
  );
}

// A wicker basket hanging from the left hand by its handle.
function basket(builder, { sx, low, shapes, belt }) {
  builder.bone = 13;
  const x = -sx - 0.048,
    y = 0.71,
    thick = 0.016;
  const wicker = C(0x9e7848),
    pale = C(0xc3a476),
    inside = C(0x4c3824),
    sides = low ? 12 : 22;
  const bowl = [
    ring(-0.275, 0.09, 0.068, 0, thick, belt, 13),
    ring(-0.256, 0.105, 0.083, 0, thick, wicker, 13),
    ring(-0.199, 0.126, 0.099, 0, thick, wicker, 13),
    ring(-0.119, 0.14, 0.109, 0, thick, pale, 13),
    ring(-0.115, 0.133, 0.104, 0, thick, pale, 13),
    ring(-0.13, 0.122, 0.095, 0, thick, inside, 13),
  ];
  loft(builder, x, y, 0, bowl, sides, { fold: (v, a) => 1 + 0.024 * Math.cos(a * 11 + v * 1.1) });
  builder.add(shapes.cyl, inside, TRS(x, y - 0.25, thick, 0.19, 0.012, 0.152));
  if (!low)
    for (let i = 0; i < 7; i++) {
      const v = i / 7,
        ry = -0.252 + v * 0.127,
        rx = 0.106 + v * 0.035,
        rz = 0.083 + v * 0.026,
        col = i % 2 ? wicker : pale;
      loft(
        builder,
        x,
        y,
        0,
        [
          ring(ry, rx, rz, 0, thick, col, 13),
          ring(ry + 0.004, rx + 0.005, rz + 0.005, 0, thick, col, 13),
          ring(ry + 0.009, rx + 0.002, rz + 0.002, 0, thick, col, 13),
        ],
        sides,
      );
    }
  const handle = a => [x + 0.046 * Math.sin(a), y - 0.128 + 0.132 * Math.cos(a), thick + 0.103 * Math.sin(a)];
  const steps = low ? 7 : 12;
  for (let i = 0; i < steps; i++)
    stick(builder, handle(-Math.PI / 2 + (Math.PI * i) / steps), handle(-Math.PI / 2 + (Math.PI * (i + 1)) / steps), 0.017, pale);
}

// Plates on both forearms and the breastplate's shoulder straps.
function vambraces(builder, { sx, low, belt, plateTag }) {
  const plate = C(0x64595a);
  builder.tv = plateTag;
  for (const side of [-1, 1]) {
    const b = side < 0 ? 3 : 5;
    loft(
      builder,
      side * sx,
      1.43,
      0,
      [ring(-0.43, 0.042, 0.044, 0, 0, plate, b), ring(-0.49, 0.038, 0.04, 0, 0, belt, b), ring(-0.576, 0.034, 0.035, 0, 0, plate, b)],
      low ? 7 : 10,
    );
    stick(builder, [side * 0.13, 1.443, 0.122], [side * 0.09, 1.25, 0.146], 0.025, belt);
  }
}

// A baldric over the left shoulder to the right hip, and a sheathed sword at the left hip.
function swordBelt(builder, kit) {
  stick(builder, [-0.14, 1.44, 0.122], [-0.05, 1.29, 0.149], 0.031, kit.belt);
  stick(builder, [-0.05, 1.29, 0.149], [0.162, 1.014, 0.098], 0.031, kit.belt);
  carriedInCrowd(builder, kit, { tool: 'sword', on: 'hip' });
}

// A field satchel at the right hip where a baldric ends: a flat hide bag, fuller below, with a top flap.
function satchel(builder, { low, belt, leatherTag }) {
  const hide = C(0x5e4a36);
  builder.tv = leatherTag;
  loft(
    builder,
    SATCHEL.x,
    0,
    SATCHEL.z,
    [
      ring(1.005, 0.028, 0.07, 0, 0, belt),
      ring(0.99, 0.04, 0.092, 0, 0, belt),
      ring(0.955, 0.046, 0.098, 0, 0, hide),
      ring(0.87, 0.05, 0.102, 0, 0, hide),
      ring(0.835, 0.036, 0.084, 0, 0, hide),
      ring(0.826, 0.004, 0.004, 0, 0, hide),
    ],
    low ? 6 : 10,
  );
}

// A fleece over the shoulders, pinned at the breast.
function mantle(builder, { low, hash, shapes, belt }) {
  const base = C(0x615346),
    light = C(0x7f705f),
    lining = C(0x524336);
  const firstAngle = Math.PI - 1.08,
    lastAngle = TAU + 1.08,
    sides = low ? 16 : 29;
  const fleece = [
    ring(1.55, 0.091, 0.089, 0, -0.017, base),
    ring(1.49, 0.204, 0.143, 0, -0.015, light),
    ring(1.415, 0.28, 0.19, 0, -0.02, light),
    ring(1.32, 0.277, 0.182, 0, -0.029, base),
    ring(1.232, 0.247, 0.18, 0, -0.034, lining),
  ];
  loft(builder, 0, 0, 0, fleece, sides, {
    a0: firstAngle,
    a1: lastAngle,
    fold: (v, a) => 1 + v * (0.054 * Math.cos(a * 13 + 0.6) + 0.036 * Math.sin(a * 23)),
  });
  // Overlapping locks break up the outline and give the fleece a direction.
  for (let i = 0; i < sides; i++) {
    const a = lerp(firstAngle, lastAngle, (i + 0.5) / sides),
      x = Math.cos(a),
      z = Math.sin(a);
    const drawn = hash(i, 1, 37),
      tone = lerp(0.76, 1.2, drawn);
    builder.add(
      shapes.sph,
      dim(drawn < 0.37 ? base : light, tone),
      TRS(
        x * 0.249,
        1.245 + (drawn - 0.5) * 0.063,
        z * 0.179 - 0.036,
        0.035 + drawn * 0.025,
        0.083 + drawn * 0.069,
        0.035,
        Math.PI / 2 - a,
        -0.14,
        0.15 * Math.sin(a * 4),
      ),
    );
  }
  stick(builder, [-0.081, 1.449, 0.099], [0.079, 1.423, 0.102], 0.015, belt);
  builder.add(shapes.sph, C(0xa48d6d), TRS(0.02, 1.436, 0.104, 0.053, 0.023, 0.021, 0, 0, -0.13));
}

// A billet of firewood held across the right fist, skinned to the cloak bone so the pose that kneels at a fire shows it.
function firewood(builder, { sx, low, shapes }) {
  const [x, y] = heldAt(sx, 1, FIREWOOD.r),
    bark = C(0x5b4733);
  builder.bone = CLOAK;
  stick(builder, [x, y, -FIREWOOD.half], [x, y, FIREWOOD.half], 2 * FIREWOOD.r, bark);
  if (!low)
    builder.add(shapes.cyl6, C(0x9c8462), TRS(x, y, FIREWOOD.half, 2 * FIREWOOD.r * 0.86, 0.004, 2 * FIREWOOD.r * 0.86, 0, Math.PI / 2));
}

// A round shield `wide` metres across on the left forearm, in the crowd's tint with an iron rim and boss.
function strappedShield(builder, { sx, dyeColor, shapes, iron }, wide, tag) {
  const y = 0.86,
    x = -sx - 0.1;
  builder.bone = 3;
  builder.tv = tag;
  builder.add(shapes.cyl16, C(dyeColor), TRS(x, y, 0.02, wide, 0.022, wide, 0, 0, Math.PI / 2));
  builder.tv = 0;
  builder.add(shapes.cyl16, iron, TRS(x + 0.004, y, 0.02, wide + 0.03, 0.012, wide + 0.03, 0, 0, Math.PI / 2));
  builder.add(shapes.sph, iron, TRS(x - 0.02, y, 0.02, 0.05, 0.1, 0.1));
}

// A soft wool cap in a colour of its own.
function cap(builder, { low }) {
  builder.bone = 1;
  const shade = C(0xb400b4);
  if (!low) builder.tv = garmentTag(0, KIND.wool);
  builder.oy = 1.676;
  builder.sculpt(
    sculptMesh(
      'crowd:cap:' + low,
      low ? 4 : 8,
      capFn(0.101, 0.127, 0.115, {
        noise: 0.023,
        ahead: -0.005,
        lower: 0,
        margin: null,
        strands: { k: (x, y) => 1 + 0.055 * Math.cos(x * 8) * Math.max(0, y) },
      }),
    ),
    shade,
    shade,
    (x, y, z) => y < 0.18 - 0.16 * Math.max(0, -z),
  );
  builder.oy = 0;
  loft(
    builder,
    0,
    0,
    -0.004,
    [ring(1.694, 0.1, 0.111, 0, 0, shade, 1), ring(1.707, 0.101, 0.113, 0, 0, shade, 1), ring(1.723, 0.101, 0.114, 0, 0, shade, 1)],
    low ? 12 : 20,
  );
}

// The end of a head-cloth, wound about the neck and spread over the collar, of the hood's own cloth.
function neckCloth(builder, { low, hood, linenTag }) {
  const cloth = C(hood),
    light = cloth.map(v => v * 1.06),
    dark = cloth.map(v => v * 0.8);
  builder.tv = linenTag;
  loft(
    builder,
    0,
    0,
    0,
    NECK_CLOTH.map(([y, rx, rz, cz, bone], i) => ring(y, rx, rz, 0, cz, i % 2 ? dark : light, bone)),
    low ? 14 : 34,
    { fold: (v, a) => 1 + 0.035 * Math.cos(a * 7 + v * 5) * v + 0.02 * Math.sin(a * 13 - v * 8) },
  );
}

/**
 * The pieces a crowd's look can name in its `gear`, each `(builder, kit) => void` adding itself to the builder `builder` made with a
 * {@link GearKit}. A world's own pieces go beside them: `pieces: { ...CROWD_GEAR, lantern }`.
 */
export const CROWD_GEAR = Object.freeze({
  apron,
  basket,
  sack,
  vambraces,
  swordBelt,
  satchel,
  mantle,
  firewood,
  roundShield: (builder, kit) => strappedShield(builder, kit, 0.62, 0),
  leatherShield: (builder, kit) => strappedShield(builder, kit, 0.5, kit.leatherTag),
  cap,
  neckCloth,
  ...CROWD_ARMS,
});

/**
 * Builds the gear a crowd's look names as `GB.parts(true)` arrays, or `null` when it names none.
 *
 * @param {Array<string | { tool: string, on?: 'hand' | 'hip' | 'belt' | 'back' }>} [gear] The pieces, in the order they are built: one's name
 *   (`CROWD_GEAR`), a tool's name for one in the hand, or a tool, where it is carried and what is told of it (carriedInCrowd).
 * @param {number} sx Half-breadth of the figure's shoulders in metres.
 * @param {number|boolean} [low=0] Non-zero for simplified medium/light detail meshes.
 * @param {object} [options]
 * @param {(x: number, y: number, salt?: number) => number} [options.hash] Seeded 2D hash returning `[0, 1)` for fur lock placement.
 * @param {number} [options.dyeColor=CROWD_DYE] Marker hex colour replaced by the crowd's tunic tint slot.
 * @param {number} [options.hood=dyeColor] The colour of the wearer's hood, hex.
 * @param {Record<string, (builder: GB, kit: GearKit) => void>} [options.pieces=CROWD_GEAR] The pieces that can be named.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {object|null} Typed-array part set from `GB.parts(true)`, or `null` if empty.
 */
export function crowdGearParts(
  gear,
  sx,
  low = 0,
  { hash = defaultHash, dyeColor = CROWD_DYE, hood = dyeColor, pieces = CROWD_GEAR, kinds } = {},
) {
  if (!gear?.length) return null;
  const builder = new GB(),
    belt = C(0x574034),
    iron = C(0x767777),
    flax = C(0xb29e7b),
    leatherTag = low ? 0 : garmentTag(0.3, KIND.leather),
    linenTag = low ? 0 : garmentTag(HANGS, KIND.linen),
    plateTag = low ? 0 : garmentTag(0, KIND.plate),
    kit = { sx, low, kinds, hash, dyeColor, hood, shapes: plainUnitShapes(), belt, iron, flax, leatherTag, linenTag, plateTag };
  builder.sk = [];
  builder.sk2 = [];
  builder.skw = [];
  if (!low) {
    builder.tg = [];
    builder.tags = new Map([
      [belt, leatherTag],
      [iron, plateTag],
      [flax, linenTag],
    ]);
  }
  for (const piece of gear) {
    builder.bone = 0;
    builder.tv = 0;
    if (pieces[piece]) pieces[piece](builder, kit);
    else carriedInCrowd(builder, kit, typeof piece === 'string' ? { tool: piece } : piece);
  }
  return builder.p.length ? builder.parts(true) : null;
}
