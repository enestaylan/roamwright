import * as THREE from 'three';
import { dim } from '../math/color.js';
import { HANGS, KIND, garmentTag } from './garment-tags.js';
import { C, TRS, plainUnitShapes } from './primitives.js';
import { loft } from './figure-sculpt.js';
import { GRIP_U, GRIP_V } from '../motion/figure-fingers.js';
import { BELT, HAND_L, HAND_R, ITEM_L, ITEM_R, SHOULDERS, STOWED } from '../motion/figure-bones.js';
import { bowGear } from './figure-bow.js';

const U = plainUnitShapes();

/**
 * What a person carries: things worn on the body (a fiddle, a sack, a bow on the back), a weapon in the hand or put away at the
 * hip, on the belt or across the back, a staff, a spear, a cane, a crossbow, a pipe, a tankard, a tray or a book. Each is built
 * in a frame of its own on the bone that carries it: the origin is the middle of the grip and z runs along the blade or shaft.
 * A world adds its own things through the figure builder's kit (createFigureBuilder: holds, blades, worn).
 * @module
 */

/**
 * A drawn long hilt may set supportGrip to the distance behind the main hand in figure metres.
 * An unmounted figure places its other palm there after the draw.
 * How each kind of thing is carried, by a look's `item`. r: the radius the fingers close round; stow: where it is worn until a
 * fighting pose draws it ('hip', 'belt' or 'back'); up: kept upright by the wrist; rest: [upper arm, elbow, shoulder turn] of
 * the carrying arm when the pose leaves it hanging; plant: its foot rests on the ground; both: one in each hand; left: held in
 * the left hand; flat: laid on the open palm; bow: an archer's; bare: a blade carried bare and never put away, with no scabbard
 * or sling to put it in (a world's own kind, by its holds).
 * @type {Object<string, object>}
 */
const HOLD = {
  sword: { r: 0.015, stow: 'hip' },
  rapier: { r: 0.013, stow: 'hip' },
  daggers: { r: 0.012, stow: 'belt', both: 1 },
  knife: { r: 0.012, stow: 'belt' }, // one short fighting knife, in the right hand
  scimitars: { r: 0.015, stow: 'belt', both: 1 }, // one in each hand
  broadswords: { r: 0.016, stow: 'belt', both: 1 }, // a long, broad blade in each hand
  axe: { r: 0.016, stow: 'back' },
  mace: { r: 0.017, stow: 'back' },
  bow: { r: 0.014, stow: 'back', left: 1, bow: 1 }, // in the left hand while its owner shoots, across the back otherwise (figure-bow.js)
  crossbow: { r: 0.019, rest: [0, -0.5, 0] },
  pipe: { r: 0.007, rest: [-0.25, -2.2, 0] },
  staff: { r: 0.019, up: 1, plant: 1, rest: [-0.2, -1.05, 0] },
  spear: { r: 0.017, up: 1, plant: 1, rest: [-0.2, -1.05, 0] },
  cane: { r: 0.013, up: 1, plant: 1, rest: [-0.1, -0.55, 0] },
  mug: { r: 0.011, up: 1, rest: [0.02, -1.45, 0] },
  tray: { flat: 1, left: 1, level: 1, rest: [-0.08, -1.5, 0] },
  book: { flat: 1, left: 1, rest: [0.12, -1.62, 0.85] },
};
/**
 * The blades, by a look's `item`: [blade length, blade width, colour ('steel' or a hex), guard width, the length of the grip
 * behind the hand (a one-handed sword's if not said), the blade's shape: shape(length, width, colour, lod) => the rings of a
 * rod along it from the hilt to the point ([z, half thickness, half width, colour], drawn with four sides; a smith's blade of
 * diamond section if not said)].
 * @type {Object<string, Array>}
 */
const BLADES = {
  sword: [0.9, 0.05, 'steel', 0.15],
  rapier: [0.95, 0.02, 'steel', 0.1],
  daggers: [0.3, 0.034, 'steel', 0.07],
  knife: [0.24, 0.036, 'steel', 0.05],
  scimitars: [0.74, 0.056, 'steel', 0.09],
  broadswords: [0.88, 0.062, 'steel', 0.17],
};
/**
 * Where a thing stowed on the back lies, by a look's `item`, where it is not slung as a sword is (SLUNG): [x, y, out, dx, dy,
 * dz cloaked, dz bare], its grip's middle (out: behind the back's surface), and the way its blade or haft runs over a cloak
 * and over bare cloth.
 * @type {Object<string, number[]>}
 */
const SLINGS = {
  axe: [-0.07, 1.02, -0.02, 0.22, 0.97, 0.1, 0.0], // thrust through the belt at the back, head up
};
const ONE_HAND_GRIP = 0.098, // how far a one-handed sword's grip and pommel reach behind the hand
  SCABBARD_MOUTH = 0.06; // and how far before the middle of the grip a scabbard's mouth is, a blade being in it
const BELT_AT = 1.03, // the height a scabbard hangs from,
  BACK_AT = [1.32, 0.07], // and where a weapon slung across the back lies on it: the height, and how far from the spine
  SLUNG = [0.15, 1.5, 0, -0.25, -0.95, -0.14, -0.02]; // slung across the back, hilt over the right shoulder (SLINGS)
/** Turns a loft's rings along y into rings along z. */
const HORIZ = new THREE.Matrix4().makeRotationX(Math.PI / 2); // turns a loft's rings along y into rings along z
// Things worn on the body, built before the arms.
function wornItems(fig) {
  const { body, L, lod } = fig,
    hip = fig.trunk.hipX + 0.026; // just off the hip
  fig.kit.worn?.(fig); // what the world's own looks wear (createFigureBuilder, worn)
  if (L.item === 'fiddle') {
    body.box(0.04, 0.98, -0.2, 0.2, 0.36, 0.07, fig.wood, 0, 0, 0.4);
    body.box(-0.1, 1.32, -0.2, 0.04, 0.28, 0.04, C(0x3a2818), 0, 0, 0.4);
  }
  if (L.item === 'sack') {
    if (!lod) body.tv = garmentTag(HANGS, KIND.linen);
    body.add(U.sph, C(0x8a7a5a), TRS(-hip, 1.0, -0.24, 0.5, 0.66, 0.42));
    body.tv = 0;
  }
  if (L.item === 'satchel') satchel(body, hip, lod);
  if (L.item === 'rope') body.add(U.cyl6, C(0x8a7a5a), TRS(hip - 0.01, 0.8, 0.04, 0.18, 0.08, 0.18));
}
// A leather satchel hung at the hip from the belt: soft-sided, fuller below than at its mouth, its flap over the outer face
// held by a brass buckle, on two straps up to the belt. Rings [height, half its thickness out from the hip, half its width].
const SATCHEL = {
    rings: [
      [0.695, 0.012, 0.085],
      [0.708, 0.04, 0.122],
      [0.74, 0.055, 0.134],
      [0.83, 0.056, 0.136],
      [0.91, 0.046, 0.13],
      [0.938, 0.03, 0.124],
      [0.944, 0.004, 0.11],
    ],
    out: 0.05, // its middle stands this far out from the hip
    flap: 0.855, // the flap covers the outer face from this height up
    square: 0.45, // how square its corners are (1 a lozenge, towards 0 a box)
  },
  LEATHER = 0x5a4a34,
  BRASS = 0x9a8250;
function satchel(body, hip, lod) {
  const leather = C(LEATHER),
    buckle = C(BRASS),
    x = hip + SATCHEL.out,
    rings = SATCHEL.rings.map(([y, rx, rz]) => [y, rx, rz, x, 0, leather, BELT]), // it hangs from the belt, and swings on its bone
    top = rings[rings.length - 1][0],
    rounded = v => Math.sign(v) * Math.abs(v) ** SATCHEL.square;
  if (!lod) {
    body.tags.set(leather, garmentTag(0.3, KIND.leather));
    body.tags.set(buckle, garmentTag(0, KIND.plate));
  }
  loft(body, 0, 0, 0, rings, 16, {
    joined: true,
    lay: (p, a, r) => {
      p[0] = r[3] + rounded(Math.cos(a)) * r[1];
      p[2] = r[4] + rounded(Math.sin(a)) * r[2];
    },
    tint: (p, a) => (Math.cos(a) > 0.3 && p[1] > SATCHEL.flap ? 0.72 : 1), // the flap, a darker hide than the bag's
  });
  body.bone = BELT;
  body.box(x + 0.057, SATCHEL.flap + 0.012, 0, 0.01, 0.03, 0.026, buckle);
  for (const z of [-0.085, 0.085]) body.box(x + 0.035, (top + BELT_AT) / 2, z, 0.01, BELT_AT - top + 0.03, 0.022, leather); // over the flap's top, up to the belt
  body.bone = 0;
}
/**
 * A part on a bone, in the frame M: add puts a shape in it, rod a tube of rings along z ([z, half thickness, half width,
 * colour]), col a tube of rings along y starting at z.
 * @param {object} body - The figure's GB builder.
 * @param {number} bone - The bone it is skinned to.
 * @param {THREE.Matrix4} M - Its frame in the body.
 * @returns {{add: Function, rod: Function, col: Function}} The part, each method returning it again.
 */
function part(body, bone, M) {
  const along = M.clone().multiply(HORIZ),
    p = {
      add(geo, col, m) {
        body.bone = bone;
        body.M = M;
        body.add(geo, col, m);
        body.bone = 0;
        body.M = null;
        return p;
      },
      rod(rings, seg = 6) {
        body.M = along;
        loft(
          body,
          0,
          0,
          0,
          rings.map(r => [r[0], r[1], r[2], 0, 0, r[3], bone]),
          seg,
        );
        body.M = null;
        return p;
      },
      col(z, rings, seg = 4) {
        body.M = M;
        loft(
          body,
          0,
          0,
          z,
          rings.map(r => [r[0], r[1], r[2], 0, 0, r[3], bone]),
          seg,
        );
        body.M = null;
        return p;
      },
    };
  return p;
}
/**
 * A frame at a point (px, py, pz) whose z runs along (dx, dy, dz), its y square to that and to (fx, fy, fz).
 * @returns {THREE.Matrix4} The frame.
 */
function aimedFrame(px, py, pz, dx, dy, dz, fx, fy, fz) {
  const z = new THREE.Vector3(dx, dy, dz).normalize(),
    y = new THREE.Vector3().crossVectors(z, new THREE.Vector3(fx, fy, fz)).normalize(),
    x = new THREE.Vector3().crossVectors(y, z);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(px, py, pz);
}
function bladeParts(blades, p, item, R, hiltOnly, lod, dark, steel, leather) {
  // a hilt with pommel and guard, and a blade of diamond section with its edges in the plane of the knuckles
  const [len, wid, tint, guard, grip = ONE_HAND_GRIP, shape] = blades[item],
    col = tint === 'steel' ? steel : C(tint),
    back = grip - ONE_HAND_GRIP; // how much further the grip and pommel reach behind the hand than a one-handed sword's
  if (lod && hiltOnly) return;
  p.rod(
    lod
      ? [
          [-0.08 - back, 0.012, 0.012, dark],
          [0.05, 0.012, 0.014, dark],
        ]
      : [
          [-0.082 - back, 0.002, 0.002, dark],
          [-0.076 - back, 0.017, 0.017, dark],
          [-0.058 - back, 0.017, 0.017, dark],
          [-0.052 - back, R, R, leather],
          [0.046, R, R, leather],
          [0.05, 0.012, 0.014, dark],
        ],
  );
  if (guard && !lod) p.add(U.box, dark, TRS(0, -guard / 2, 0.056, 0.022, guard, 0.016));
  if (item === 'rapier' && !lod) p.add(U.sph, dark, TRS(0, 0, 0.05, 0.075, 0.075, 0.03));
  if (hiltOnly) return;
  if (shape) {
    p.rod(shape(len, wid, col, lod), 4);
    return;
  }
  p.rod(
    [
      [0.064, 0.0065, wid / 2, col],
      [0.064 + len * 0.72, 0.0055, wid * 0.46, col],
      [0.064 + len * 0.93, 0.004, wid * 0.3, col],
      [0.064 + len, 0.0005, 0.002, col],
    ],
    4,
  );
}
/**
 * A blade on its own, not in a hand: the same hilt and blade a figure carries, lying with the width of its blade and guard
 * across the ground it rests on.
 * @param {object} body - The GB builder it is built into, on bone 0.
 * @param {string} item - The blade's name in `blades`.
 * @param {number} radius - The grip's radius.
 * @param {number} fittings - The pommel's and guard's colour (hex).
 * @param {Object<string, Array>} [blades=FIGURE_BLADES] - The blades it is one of (createFigureBuilder's, with the world's own).
 */
function looseBlade(body, item, radius, fittings, blades = BLADES) {
  const frame = new THREE.Matrix4().makeRotationZ(Math.PI / 2);
  bladeParts(blades, part(body, 0, frame), item, radius, false, false, C(fittings), C(0xc3cbc8), C(0x69493d));
}
/**
 * Builds an unrigged staff, spear or crossbow from the same grip frame and parts as a figure's equipment.
 * The grip is the origin and +Z points towards the working end.
 * @param {object} body Geometry builder.
 * @param {'staff'|'spear'|'crossbow'} item
 * @param {{ radius?: number, wood?: number, steel?: number, iron?: number }} [options] Grip radius in metres and sRGB colours.
 */
function looseHeldGear(body, item, { radius = HOLD[item].r, wood = 0x675138, steel = 0x93938e, iron = 0x34322e } = {}) {
  heldInHand(part(body, 0, new THREE.Matrix4()), item, radius, C(wood), C(steel), C(iron));
}
// The things a person holds, and what they wear that a fighting pose draws.
function heldGear(fig) {
  const { body, L, lod, sx, trunk, hold } = fig,
    dark = C(0x2a2622),
    { wood, steel, leather, metal } = fig;
  const gripAt = (side, R) => [side * sx - side * (GRIP_U + R), SHOULDERS + GRIP_V + 0.95 * R, 0.004],
    inHand = (side, R, bone) => part(body, bone, new THREE.Matrix4().makeTranslation(...gripAt(side, R)));
  const blade = fig.kit.blades[L.item];
  const weapon = (p, R, hiltOnly) => {
    if (blade) {
      bladeParts(fig.kit.blades, p, L.item, R, hiltOnly, lod, dark, steel, leather);
    } else if (L.item === 'axe') {
      p.rod([
        [-0.15, 0.004, 0.004, wood],
        [-0.14, 0.016, 0.018, wood],
        [0.3, 0.015, 0.017, wood],
        [0.6, 0.016, 0.02, wood],
        [0.62, 0.003, 0.003, wood],
      ]);
      p.col(0.52, [
        [0.04, 0.004, 0.03, steel],
        [0.03, 0.019, 0.045, steel],
        [-0.03, 0.017, 0.05, steel],
        [-0.13, 0.007, 0.085, steel],
        [-0.185, 0.0008, 0.105, steel],
      ]);
    } else if (L.item === 'mace') {
      p.rod([
        [-0.12, 0.005, 0.005, wood],
        [-0.1, 0.015, 0.015, wood],
        [0.43, 0.017, 0.017, wood],
        [0.5, 0.025, 0.025, dark],
      ]);
      p.col(0.47, [
        [-0.055, 0.035, 0.055, steel],
        [-0.075, 0.065, 0.075, steel],
        [0.075, 0.065, 0.075, steel],
        [0.055, 0.035, 0.055, steel],
        [0, 0.02, 0.02, steel],
      ]);
    }
  };
  if (hold && hold.bow) bowGear(fig, hold.r, -(trunk.reach(BACK_AT[0], -1, 1, BACK_AT[1]) + (L.cloak ? 0.07 : 0.025)));
  else if (hold && hold.stow) {
    // where each hand's weapon lies put away, for drawing it out along its length (the world's own drawing of it): the frame of the
    // one put away (its grip's middle, z along the blade), and the middle of the hand's grip, in the body as built
    const stowed = (M, side) => ({ frame: M.toArray(), grip: gripAt(side, R) }),
      R = hold.r,
      hipX = trunk.at(BELT_AT).rx + 0.034, // off the hip at the belt,
      backZ = -(trunk.reach(BACK_AT[0], -1, 1, BACK_AT[1]) + (L.cloak ? 0.07 : 0.025)); // and behind the shoulder blades, over a cloak if one is worn
    weapon(inHand(1, R, ITEM_R), R, false);
    if (hold.both) weapon(inHand(-1, R, ITEM_L), R, false);
    if (hold.bare) {
      // carried bare: nothing is worn to put it in, and it never goes back
      fig.sheaths = null;
    } else if (hold.stow === 'hip') {
      // a scabbard at the left hip; the hilt shows in it until the sword is drawn
      const M = aimedFrame(-hipX, 1.045, 0.03, -0.1, -0.9, -0.42, 1, 0, 0),
        len = blade[0],
        wid = blade[1];
      part(body, BELT, M).rod(
        lod
          ? [
              [0.06, 0.011, wid / 2 + 0.007, leather],
              [0.064 + len + 0.01, 0.005, 0.007, leather],
            ]
          : [
              [0.06, 0.011, wid / 2 + 0.007, leather],
              [0.064 + len * 0.9, 0.009, wid * 0.4 + 0.006, leather],
              [0.064 + len + 0.004, 0.006, 0.008, metal],
              [0.064 + len + 0.016, 0.001, 0.001, metal],
            ],
      );
      if (!lod) part(body, BELT, M).add(U.box, leather, TRS(0.01, -0.012, 0.1, 0.03, 0.024, 0.05));
      weapon(part(body, STOWED, M), R, true);
      fig.sheaths = { kind: 'hip', mouth: SCABBARD_MOUTH, tip: SCABBARD_MOUTH + len, hands: [stowed(M, 1), null] };
    } else if (hold.stow === 'belt') {
      fig.sheaths = { kind: 'belt', mouth: SCABBARD_MOUTH, tip: SCABBARD_MOUTH + blade[0], hands: [null, null] };
      for (const sd of [-1, 1]) {
        // a sheath at each hip, each drawn from by the hand on its side
        const M = aimedFrame(sd * hipX, 1.03, 0.0, sd * 0.12, -0.95, -0.28, 1, 0, 0),
          len = blade[0],
          wid = blade[1];
        part(body, BELT, M).rod([
          [0.058, 0.01, wid / 2 + 0.006, leather],
          [0.064 + len * 0.85, 0.008, wid * 0.4 + 0.005, leather],
          [0.064 + len + 0.012, 0.001, 0.001, leather],
        ]);
        weapon(part(body, STOWED, M), R, true);
        fig.sheaths.hands[sd > 0 ? 0 : 1] = stowed(M, sd);
      }
    } else {
      const [x, y, out, dx, dy, cloaked, bare] = fig.kit.slings[L.item] || SLUNG,
        M = aimedFrame(x, y, out ? backZ + out : backZ, dx, dy, L.cloak ? cloaked : bare, 0, 0, 1);
      weapon(part(body, STOWED, M), R, false);
      fig.sheaths = { kind: 'back', mouth: 0, tip: 0, hands: [stowed(M, 1), null] };
    }
  } else if (hold && hold.r)
    heldInHand(inHand(1, hold.r, L.item === 'spear' ? ITEM_R : HAND_R), L.item, hold.r, wood, steel, dark); // a spear's shaft turns in the fist
  else if (hold && hold.flat)
    flatInHand(part(body, HAND_L, new THREE.Matrix4().makeTranslation(-sx + 0.017, SHOULDERS - 0.705, 0.004)), L.item);
}
// What the right hand holds by its grip, of radius R.
function heldInHand(p, it, R, wood, steel, dark) {
  if (it === 'staff')
    p.rod(
      [
        [-0.98, 0.006, 0.006, wood],
        [-0.96, 0.014, 0.014, wood],
        [-0.4, 0.019, 0.018, wood],
        [0, R, R, wood],
        [0.45, 0.02, 0.019, wood],
        [0.76, 0.021, 0.022, wood],
        [0.82, 0.032, 0.03, wood],
        [0.87, 0.027, 0.028, wood],
        [0.89, 0.004, 0.004, wood],
      ],
      7,
    );
  else if (it === 'spear') {
    p.rod([
      [-0.98, 0.005, 0.005, wood],
      [-0.96, 0.014, 0.014, wood],
      [0, R, R, wood],
      [1.1, 0.014, 0.014, wood],
      [1.12, 0.017, 0.017, dark],
      [1.17, 0.012, 0.012, dark],
    ]);
    p.rod(
      [
        [1.16, 0.004, 0.012, steel],
        [1.22, 0.007, 0.038, steel],
        [1.36, 0.004, 0.02, steel],
        [1.45, 0.0005, 0.001, steel],
      ],
      4,
    );
  } else if (it === 'cane') {
    const ebony = C(0x15151a),
      silver = C(0xb9bcc4);
    p.rod(
      [
        [-0.8, 0.004, 0.004, silver],
        [-0.785, 0.011, 0.011, silver],
        [-0.76, 0.011, 0.011, ebony],
        [0, R, R, ebony],
        [0.06, R, R, ebony],
        [0.066, 0.022, 0.022, silver],
        [0.09, 0.024, 0.024, silver],
        [0.108, 0.014, 0.014, silver],
        [0.112, 0.002, 0.002, silver],
      ],
      7,
    );
  } else if (it === 'crossbow') {
    p.rod([
      [-0.13, 0.004, 0.006, wood],
      [-0.12, 0.018, 0.03, wood],
      [-0.03, R, 0.024, wood],
      [0.04, R, 0.022, wood],
      [0.3, 0.017, 0.02, wood],
      [0.5, 0.015, 0.017, wood],
      [0.52, 0.003, 0.003, wood],
    ]);
    for (const sd of [-1, 1]) {
      p.add(U.box, dark, TRS(sd * 0.14, 0.006, 0.44, 0.3, 0.02, 0.032, sd * 0.28));
      p.add(U.box, C(0xb8ac90), TRS(sd * 0.135, 0.012, 0.335, 0.31, 0.005, 0.005, -sd * 0.52));
    }
    p.add(U.box, steel, TRS(0, 0.018, 0.2, 0.012, 0.008, 0.26));
  } else if (it === 'pipe') {
    p.rod([
      [-0.045, 0.006, 0.006, wood],
      [-0.03, 0.007, 0.007, wood],
      [0.07, 0.0045, 0.0045, dark],
      [0.105, 0.004, 0.003, dark],
      [0.11, 0.001, 0.001, dark],
    ]);
    p.add(U.cyl6, wood, TRS(0, 0.004, -0.045, 0.032, 0.05, 0.032, 0, Math.PI));
    p.add(U.cyl6, C(0x8a2a12), TRS(0, -0.047, -0.045, 0.022, 0.002, 0.022, 0, Math.PI));
  } else if (it === 'mug') {
    // a tankard: the hand goes through the handle, the bowl stands in front of the knuckles
    const pewter = C(0x7a6a52),
      bx = -(R + 0.024 + 0.05);
    p.rod([
      [-0.064, 0.004, 0.004, pewter],
      [-0.058, R, R, pewter],
      [0.058, R, R, pewter],
      [0.064, 0.004, 0.004, pewter],
    ]);
    for (const z of [-0.052, 0.052]) p.add(U.box, pewter, TRS(bx / 2, -0.008, z, -bx, 0.016, 0.014));
    p.add(U.cyl, pewter, TRS(bx, 0, -0.068, 0.1, 0.14, 0.1, 0, Math.PI / 2));
    p.add(U.cyl, dim(pewter, 1.25), TRS(bx, 0, 0.066, 0.106, 0.008, 0.106, 0, Math.PI / 2));
    p.add(U.cyl, C(0x2a1808), TRS(bx, 0, 0.0745, 0.086, 0.001, 0.086, 0, Math.PI / 2));
  }
}
// Things that lie against the open left palm: a tray with its cups, or a closed book.
function flatInHand(p, it) {
  const q = Math.PI / 2;
  if (it === 'tray') {
    const tin = C(0x8a8478),
      pewter = C(0x7a6a52);
    p.add(U.cyl16, tin, TRS(0, 0, 0, 0.4, 0.012, 0.4, 0, 0, -q));
    p.add(U.cyl16, dim(tin, 0.8), TRS(0.012, 0, 0, 0.36, 0.002, 0.36, 0, 0, -q));
    for (const [y, z, d, hgt] of [
      [0.09, 0.07, 0.085, 0.11],
      [-0.07, 0.09, 0.085, 0.11],
      [-0.04, -0.09, 0.085, 0.11],
      [0.08, -0.07, 0.1, 0.17],
    ]) {
      p.add(U.cyl, hgt > 0.12 ? C(0x6a4a30) : pewter, TRS(0.013, y, z, d, hgt, d, 0, 0, -q));
      p.add(U.cyl, C(0x2a1808), TRS(0.013 + hgt, y, z, d * 0.82, 0.001, d * 0.82, 0, 0, -q));
    }
  } else {
    // a closed book: boards, spine and the block of pages between them
    const boards = C(0x6a2a24),
      pages = C(0xcfc4a4);
    p.add(U.box, boards, TRS(0.004, -0.09, 0, 0.006, 0.18, 0.24));
    p.add(U.box, boards, TRS(0.046, -0.09, 0, 0.006, 0.18, 0.24));
    p.add(U.box, boards, TRS(0.025, -0.09, -0.117, 0.048, 0.18, 0.007));
    p.add(U.box, pages, TRS(0.025, -0.084, 0.0, 0.037, 0.168, 0.226));
  }
}

export {
  BLADES as FIGURE_BLADES,
  HOLD as FIGURE_HOLDS,
  SLINGS as FIGURE_SLINGS,
  HORIZ,
  aimedFrame,
  heldGear,
  looseBlade,
  looseHeldGear,
  part,
  wornItems,
};
