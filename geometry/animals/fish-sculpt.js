/**
 * A great fish's trunk, head and jaw as one skin (creature-field.js): the trunk in sections from tail to snout, the lower jaw hung open
 * on its hinge so that lips and mouth are a true opening its bone can shut, the hollow of the throat behind, sockets and gill slits.
 *
 * A fish is measured in halves of its length: its snout at z = 1, the tips of its tail at -1, its middle line at y = 0.
 *
 * @level part
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { createBodyStore } from './creature-body.js';
import { createCreatureField } from '../bodies/creature-field.js';

/** The two bones of a fish that is sculpted: 0 its body, 1 its jaw (`JAW`). */
const BODY = 0,
  JAW = 1;

/**
 * A point [y, z] turned about the jaw's hinge as far as the skin is sculpted open.
 *
 * @param {number} [share=1] How much of the way.
 * @returns {[number, number]} The point.
 */
function hung({ hinge, open }, y, z, share = 1) {
  const a = open * share,
    c = Math.cos(a),
    s = Math.sin(a),
    dy = y - hinge[0],
    dz = z - hinge[1];
  return [hinge[0] + dy * c - dz * s, hinge[1] + dy * s + dz * c];
}

/**
 * A row of sections read at one place: [y, up, down, half-width] there.
 *
 * @param {number} z The place along the body.
 */
function sectionAt(sections, z) {
  let i = 1;
  while (i < sections.length - 1 && sections[i][0] < z) i++;
  const a = sections[i - 1],
    b = sections[i],
    t = clamp((z - a[0]) / (b[0] - a[0] || 1), 0, 1);
  return [1, 2, 3, 4].map(k => lerp(a[k], b[k], t));
}

/**
 * The point of the flank at a height, and the way out of it, in the upright plane across the body.
 *
 * @param {object} form A row of the fish kinds.
 * @param {number} z
 * @param {number} y
 * @returns {{ x: number, out: number[] }} How far out it is, and the unit way.
 */
function flankAt(form, z, y) {
  const [mid, up, down, wide] = sectionAt(form.sections, z),
    rise = y > mid ? up : down,
    k = clamp((y - mid) / rise, -0.999, 0.999),
    x = wide * Math.sqrt(1 - k * k),
    n = [x / (wide * wide), (y - mid) / (rise * rise)],
    l = Math.hypot(n[0], n[1]) || 1;
  return { x, out: [n[0] / l, n[1] / l, 0] };
}

function partsOf(form) {
  const { sections, jaw, mouth, eye, gills = [], swells = [] } = form,
    parts = [
      {
        loft: sections.map(([z, y, up, down, wide, above = 2.1, below = 2.1]) => [y, z, up, down, wide, above, below]),
        k: 0.03,
        bone: BODY,
      },
      ...swells.map(s => ({ ...s, bone: BODY })),
      {
        loft: jaw.sections.map(([z, y, up, down, wide]) => [...hung(jaw, y, z), up, down, wide, 2.6, 2.2]),
        k: jaw.melt ?? 0.02,
        bone: JAW,
      },
      // the throat: a hollow running back between the palate and the jaw
      {
        loft: mouth.map(([z, y, up, down, wide]) => [...hung(jaw, y, z, 0.5), up, down, wide, 2.4, 2.4]),
        cut: true,
        k: 0.012,
      },
    ];
  // the brow swells round the eye, which sits in a shallow cup
  const { x } = flankAt(form, eye.z, eye.y),
    at = [x - eye.r * 0.35, eye.y, eye.z];
  parts.push(
    { swell: at, r: [eye.r * 3, eye.r * 2.6, eye.r * 3], by: eye.r * 0.35 },
    { ball: [at[0] + eye.r * 0.35, at[1], at[2]], r: [eye.r * 1.02, eye.r * 1.0, eye.r * 1.12], cut: true, k: eye.r * 0.5 },
  );
  for (const n of form.nostrils ?? []) parts.push({ ball: n, r: [0.007, 0.005, 0.009], cut: true, k: 0.006 });
  // the flap before each slit stands a little proud of the one behind
  for (const { z, low, high, lean = 0.02, proud = 0.005 } of gills) {
    const y = (low + high) / 2,
      { x } = flankAt(form, z + 0.02, y);
    parts.push({ swell: [x, y, z + 0.014 - lean], r: [0.05, (high - low) * 0.62, 0.02], by: proud });
  }
  return parts;
}

/** @param {object} form A row of geometry/animals/fish-breeds.js. */
function fishPlan(form) {
  const { jaw, eye, gills = [] } = form,
    field = createCreatureField(partsOf(form), { axes: 3 }),
    face = jaw.hinge[1] - 0.06,
    slits = gills.length > 1 ? [gills.at(-1).z - 0.05, gills[0].z + 0.02] : [0, 0],
    { x } = flankAt(form, eye.z, eye.y),
    toEye = (a, b, c) => Math.hypot(a - x, b - eye.y, c - eye.z);
  return {
    field,
    landmarks: { eye: [x - eye.r * 0.2, eye.y, eye.z] },
    bones: 2,
    mirror: b => b,
    spacing: {
      x: () => 0.0085,
      y: () => 0.0085,
      z: z => (z > face ? 0.0085 : z > slits[0] && z < slits[1] ? 0.008 : lerp(0.016, 0.0085, sstep(face - 0.1, face, z))),
    },
    supple: (a, b, z) => (z > face - 0.05 ? 0.01 : 0.02),
    fine: (a, b, z) => (z > slits[0] && z < slits[1] ? 0.003 : z > face ? 0.002 : 0.006),
    care: (a, b, z) =>
      Math.max(
        z > face ? 5 : 1,
        z > slits[0] && z < slits[1] && Math.abs(b) < 0.12 ? 5 : 0,
        90 * sstep(eye.r * 3.2, eye.r * 1.6, toEye(a, b, z)),
      ),
  };
}

/** The sculpted body of a form of fish at a level of detail (0 far, 1 middle, 2 near), made once and kept. */
const bodyOf = createBodyStore({
  plan: fishPlan,
  key: form => form.id,
  triangles: [900, 5000, 15000],
  coarse: [1.9, 1],
});

export { BODY, JAW, bodyOf, flankAt, hung, sectionAt };
