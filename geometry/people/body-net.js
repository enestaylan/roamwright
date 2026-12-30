/**
 * The skins of the body's forms (body-form.js) as meshes of even triangles, both sides together, at any spacing: what a person's
 * own body is moved from and what their clothes are cut out of. Each is made once and kept.
 *
 * @level part
 * @module
 */
import { atOnce } from '../../runtime/frames/in-steps.js';
import { bodyForm } from './body-form.js';
import { keptOnce } from '../../runtime/workers/kept-once.js';
import { creatureNet, latticeLines, settle } from '../bodies/creature-net.js';
import { madeAhead, netAsText, netFromText } from './garment-data.js';
import { relax, turnEdges } from '../meshes/mesh-even.js';

/** Metres between the points of the body that a person seen near by is made from: whoever asks for this one shares it. */
const NEAR_NET = 0.018;
const ROUNDS = 4, // times the net is evened
  FINE = 0.35; // of the spacing: the smallest feature the skin shows

// Both sides from the one drawn, the points of the middle plane shared.
function bothSides({ position: places, normal: normals, middle, index }) {
  const half = middle.length,
    other = new Uint32Array(half);
  let count = half;
  for (let i = 0; i < half; i++) other[i] = middle[i] ? i : count++;
  const at = new Float64Array(count * 3),
    normal = new Float64Array(count * 3),
    corners = new Uint32Array(index.length * 2);
  at.set(places);
  normal.set(normals);
  for (let i = 0; i < half; i++) {
    if (other[i] === i) continue;
    const [a, b] = [i * 3, other[i] * 3];
    at[b] = -places[a];
    at[b + 1] = places[a + 1];
    at[b + 2] = places[a + 2];
    normal[b] = -normals[a];
    normal[b + 1] = normals[a + 1];
    normal[b + 2] = normals[a + 2];
  }
  corners.set(index);
  for (let t = 0; t < index.length; t += 3) {
    corners[index.length + t] = other[index[t]];
    corners[index.length + t + 1] = other[index[t + 2]];
    corners[index.length + t + 2] = other[index[t + 1]];
  }
  return { at, normal, index: corners };
}

// The half of a form's mesh on the side x > 0.
function* drawn(form, fem, spacing) {
  const field = bodyForm(form, fem),
    [, x1, y0, y1, z0, z1] = field.box,
    even = () => spacing,
    net = yield* creatureNet(field, {
      x: latticeLines(-spacing / 2, x1 + spacing * 2, even),
      y: latticeLines(y0 - spacing * 2, y1 + spacing * 2, even),
      z: latticeLines(z0 - spacing * 2, z1 + spacing * 2, even),
    }),
    fine = () => spacing * FINE;
  net.normal = new Float64Array(net.position.length);
  yield* settle(field, net, spacing, fine);
  for (let i = 0; i < ROUNDS; i++) {
    turnEdges(net.position, net.index);
    relax(net.position, net.normal, net.index, net.middle);
    yield* settle(field, net, spacing, fine);
  }
  return net;
}

/**
 * The mesh of a form.
 * @param {'body'|'legs'|'gown'|'straight'|'bell'} form
 * @param {0|1} fem
 * @param {number} spacing - Metres between its points, about.
 * @returns {{ at: Float64Array, normal: Float64Array, index: Uint32Array }} Kept: not to be written to.
 */
function bodyNet(form, fem, spacing) {
  const name = netName(form, fem, spacing);
  return keptOnce(name, () => {
    const text = madeAhead(name);
    return bothSides(text ? netFromText(text) : halfNet(form, fem, spacing));
  });
}
/**
 * What tells one mesh from every other.
 *
 * @param {string} form The form's name.
 * @param {number} spacing Metres between its points.
 * @param {0 | 1} fem 0 for a man's body, 1 for a woman's.
 * @returns {string} The name.
 */
const netName = (form, fem, spacing) => `net ${form} ${fem} ${spacing}`;

const halfNet = (form, fem, spacing) => atOnce(drawn(form, fem, spacing));

/**
 * The mesh of a form made now and written down (garment-data.js), to be kept by its netName.
 *
 * @param {number} spacing Metres between its points.
 * @param {0 | 1} fem 0 for a man's body, 1 for a woman's.
 */
const netAhead = (form, fem, spacing) => netAsText(halfNet(form, fem, spacing));

export { NEAR_NET, bodyNet, netAhead, netName };
