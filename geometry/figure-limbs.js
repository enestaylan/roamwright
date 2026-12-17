/**
 * What a person's arms and legs share: how thick a limb is for a build, and the rings a limb is lofted through.
 * @module
 */
import { clamp, lerp } from '../math/scalar.js';

// What a person's arms and legs share (figure-arms.js, figure-legs.js): how thick a limb is for a build, the value a
// table gives at a height, and a ring turned out at an edge.

// How thick an arm or a leg is for a build `w`: a slight build thins the limbs by `k` of what it takes from the trunk, a heavy
// one thickens them almost as much as the trunk, or a broad body stands on a man's thin arms and legs; past a stout man's build
// (HEAVY) they thicken more slowly, or a giant's arms (w 1.8) grew 25 cm across, wider than any arm a body that size
// carries.
const HEAVY = 1.3,
  limbGirth = (w, k) => (w <= 1 ? 1 - k * (1 - w) : 1 + 0.85 * (Math.min(w, HEAVY) - 1) + 0.4 * Math.max(0, w - HEAVY));
// A starved body's limbs (`gaunt`, 0 to 1) are wasted to sticks: thinner by up to LIMB_WASTE.
const LIMB_WASTE = 0.2,
  armGirth = (w, fem, gaunt = 0) => (fem ? 0.86 : 1) * limbGirth(w, 0.22) * (1 - LIMB_WASTE * gaunt),
  legGirth = (w, fem, gaunt = 0) => (fem ? 0.94 : 1) * limbGirth(w, 0.2) * (1 - LIMB_WASTE * gaunt),
  // how much larger than a man's a build's hands are, as its forearm is: the hand is built at a man's size and its bone scaled
  // (figure-skeleton.js), or a giant had a man's hands at the end of his arms
  handGirth = w => limbGirth(w, 0.22);
// The height a table of [height, value] rows gives between its rows (the heights falling).
function along(table, y) {
  let i = 1;
  while (i < table.length - 1 && table[i][0] > y) i++;
  const [y0, v0] = table[i - 1],
    [y1, v1] = table[i];
  return lerp(v0, v1, clamp((y0 - y) / (y0 - y1), 0, 1));
}
// A ring like `ring` at the height y, standing `out` metres further off, in a colour: an edge turned out, a band's rim.
function edged(ring, y, out, colour) {
  const edge = ring.slice();
  edge[0] = y;
  edge[1] += out;
  edge[2] += out;
  edge[5] = colour;
  return edge;
}

export { along, armGirth, edged, handGirth, legGirth };
