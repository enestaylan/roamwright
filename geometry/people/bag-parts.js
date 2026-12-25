/**
 * What hangs from a belt: a pouch, and a satchel with its flap and buckle. Each hangs from the joint it is given, its front along +z.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { pouch } from 'roamwright/geometry/people/bag-parts.js';
 *
 * pouch(new GeometryBuilder(), { colour: 0x7a4a2a, form: [0.14, 0.12, 0.05] });
 * ```
 *
 * @level part
 * @need a pouch or a satchel at a belt
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { KIND, garmentTag } from '../bodies/garment-tags.js';
import { definePart, inFrame, jointAt } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { loft } from './figure-sculpt.js';
import { AS_LAID } from './laid-sheet.js';
import { dim, softBox } from './soft-bag.js';
import { boundTo } from './worn-bones.js';

const LEATHER = 0x5a4a34,
  BRASS = 0x9a8250,
  FLAP = { long: 0.42, over: 1.05, out: 0.004, dark: 0.84 }, // of a pouch: how much of its height its flap covers, how much broader and further out it is, and how dark
  LOOPS = { apart: 0.52, wide: 0.02, thick: 0.004 }, // the two loops it hangs by
  // Soft-sided, fuller below than at its mouth, its flap over the outer face held by a brass buckle, on two straps up to the belt. Rings, in metres
  // down from the belt: [height, half its thickness, half its width].
  SATCHEL = {
    rings: [
      [-0.335, 0.012, 0.085],
      [-0.322, 0.04, 0.122],
      [-0.29, 0.055, 0.134],
      [-0.2, 0.056, 0.136],
      [-0.12, 0.046, 0.13],
      [-0.092, 0.03, 0.124],
      [-0.086, 0.004, 0.11],
      [-0.085, 0.0004, 0.108],
    ],
    out: 0.05, // its middle stands this far out from the hip
    flap: -0.175, // the flap covers the outer face from this height up
    square: 0.45, // how square its corners are (1 a lozenge, towards 0 a box)
  },
  STRAPS = [
    [0.048, -0.105],
    [0.003, 0.02],
  ], // where its two straps are sewn into it, and where they end at the belt: how far out, and how high
  // the satchel's rings are laid out with its front along +x
  FRONT_ON = new Matrix4().makeBasis(new Vector3(0, 0, 1), new Vector3(0, 1, 0), new Vector3(-1, 0, 0));

const colourOf = colour => (Array.isArray(colour) ? colour : C(colour));

/**
 * A pouch on two loops. `form` is how broad, high and deep it is, and `size` how many times as large all of it; `drop` how far its top hangs under the belt's middle; `stuff` what it is made
 * of, a name of `KIND` (garment-tags.js); `flap` its flap's colour, and `button` that of what holds it, 0 for none.
 *
 * Joints: `front`, out of its flap, and `bottom`, where something may hang.
 */
const pouch = definePart(
  'pouch',
  {
    colour: [LEATHER],
    flap: [null],
    button: [BRASS],
    form: [[0.12, 0.11, 0.045]],
    size: [1, 0.2, 60, 'times'],
    drop: [0.03, 0, 1, 'm'],
    stuff: ['leather'],
  },
  (into, own) => {
    const [wide, high, deep] = own.form,
      { size } = own,
      frame = (own.at ?? new Matrix4()).clone().scale(new Vector3(size, size, size)),
      colour = colourOf(own.colour),
      flap = own.flap === null ? dim(colour, FLAP.dark) : colourOf(own.flap),
      tag = garmentTag(0.2, KIND[own.stuff]),
      far = own.detail > 0,
      on = { body: into, build: AS_LAID, far },
      box = (top, tall, k, out, tint) =>
        softBox(on, {
          middle: [0, top - tall / 2, deep / 2 + out],
          size: [(wide / 2) * k, tall / 2, deep / 2],
          out: [0, 0, 1],
          colour: tint,
          tag,
          sag: k > 1 ? 0 : 0.18,
        });
    boundTo(into, { at: frame, moves: new Map(), rest: own.bone }, () => {
      box(-own.drop, high, 1, 0, colour);
      if (far) return;
      const closes = -own.drop - high * FLAP.long;
      box(-own.drop + FLAP.out, high * FLAP.long, FLAP.over, FLAP.out, flap);
      into.tv = tag;
      for (const side of [-1, 1])
        into.box((side * wide * LOOPS.apart) / 2, -own.drop - 0.012, LOOPS.thick, LOOPS.wide, own.drop + 0.034, LOOPS.thick, flap);
      if (own.button) {
        into.tv = garmentTag(0, KIND.plate);
        into.box(0, closes + 0.008, deep + FLAP.out * 2, 0.014, 0.014, 0.005, colourOf(own.button));
      }
    });
    return {
      front: jointAt(own, (deep + FLAP.out) * size, wide * size, high * size),
      bottom: jointAt(own, (deep / 2) * size, wide * size, deep * size, new Matrix4().setPosition(0, (-own.drop - high) * size, 0)),
    };
  },
);

/**
 * A satchel of hide with a flap and a buckle, on two straps up to the belt. `colour` is its hide's, `buckle` its metal's; `size` is times the
 * common one's. `clear` is how far out from the belt it hangs, where skirts or hips stand out below that.
 *
 * Joints: `front`, out of its flap.
 */
const satchel = definePart(
  'satchel',
  { colour: [LEATHER], buckle: [BRASS], size: [1, 0.2, 60, 'times'], clear: [0, 0, 1, 'm'] },
  (into, own) => {
    const { bone, detail, size } = own,
      leather = colourOf(own.colour),
      hide = garmentTag(0.3, KIND.leather),
      { rings, flap, square } = SATCHEL,
      out = SATCHEL.out + own.clear / size,
      rounded = v => Math.sign(v) * Math.abs(v) ** square,
      frame = (own.at ?? new Matrix4()).clone().multiply(FRONT_ON),
      was = into.tv;
    if (size !== 1) frame.scale(new Vector3(size, size, size));
    inFrame(into, { at: frame, bone }, () => {
      if (!detail) into.tv = hide;
      loft(
        into,
        0,
        0,
        0,
        rings.map(([y, rx, rz]) => [y, rx, rz, out, 0, leather, bone]),
        16,
        {
          joined: true,
          lay: (p, a, r) => {
            p[0] = r[3] + rounded(Math.cos(a)) * r[1];
            p[2] = r[4] + rounded(Math.sin(a)) * r[2];
          },
          tint: (p, a) => (Math.cos(a) > 0.3 && p[1] > flap ? 0.72 : 1), // the flap, a darker hide than the bag's
        },
      );
      into.bone = bone;
      if (!detail) into.tv = garmentTag(0, KIND.plate);
      into.box(out + 0.057, flap + 0.012, 0, 0.01, 0.03, 0.026, colourOf(own.buckle));
      if (!detail) into.tv = hide;
      const [[inset, y], [toX, toY]] = STRAPS,
        x = inset + own.clear / size;
      for (const z of [-0.085, 0.085])
        into.box(x, y, z, 0.008, Math.hypot(toX - x, toY - y), 0.022, leather, 0, 0, Math.atan2(x - toX, toY - y));
    });
    into.tv = was;
    return { front: jointAt(own, (out + 0.057) * size, 0.27 * size, 0.24 * size) };
  },
);

export { pouch, satchel };
