/**
 * A long low tent over pairs of half-arches that stop short of meeting: bent poles, bone or whale rib, with worn cloth laid from
 * one to the next, a peak over the gap, one end closed and the other open.
 *
 * ```js
 * buildRibbedTent({ wood: into, cloth: into }, mulberry32(4), { length: 12, width: 7 });
 * ```
 *
 * @level whole
 * @need a long tent of worn cloth over bent poles or whale ribs
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { pickR } from '../../math/numbers/random.js';
import { C, createUnitShapes, stick, TRS } from '../builder/primitives.js';

const STEPS = 10; // parts of a half-arch, foot to tip
const THICK = 0.05; // metres: the cloth
const OVER = 0.06; // metres the cloth lies over the ribs

/**
 * Builds one along z, its open end at +z, its middle at the origin.
 *
 * @param {{ wood: object, cloth: object }} builders The geometry builders its ribs and its cloth go into.
 * @param {() => number} random Its random stream.
 * @param {object} tent Metres.
 * @param {number} tent.length Along z.
 * @param {number} tent.width Of what it stands on, such as the walls of a foundation: its feet are 0.4 m inside either edge.
 * @param {number} [tent.foot=1.2] The height its ribs spring from, such as a low wall's top.
 * @param {number[]} [tent.rise=[3.6, 1.4]] How high the ribs rise over their feet at the ends, and how much more in the middle.
 * @param {number} [tent.between=2.6] About how far one pair of ribs stands from the next.
 * @param {number} [tent.reach=0.86] How much of a quarter circle a half-arch goes through: 1 and the two meet.
 * @param {number} [tent.peak=0.35] How high the cloth stands over the gap.
 * @param {number} [tent.torn=0.06] The share of its cloth that is gone, 0 to 1.
 * @param {number} [tent.hangings=0.6] The share of ribs with a cloth hung inside by them.
 * @param {number} [tent.hem=-0.4] The height the closed end's cloth hangs down to.
 * @param {number[]} [tent.cloth] Its colours, sRGB hex, drawn for each piece.
 * @param {number[]} [tent.fading=[0.42, 0.3]] How bright the roof's cloth is beside its hangings: the least, and how much more by
 * chance.
 * @param {number} [tent.rib=0xd8ccb0] The ribs' colour.
 * @param {object} [tent.shapes] The unit shapes (`createUnitShapes`).
 */
export function buildRibbedTent({ wood, cloth }, random, tent) {
  const {
      length,
      width,
      foot = 1.2,
      rise = [3.6, 1.4],
      between = 2.6,
      reach = 0.86,
      peak = 0.35,
      torn = 0.06,
      hangings = 0.6,
      hem = -0.4,
      cloth: colours = [0xb8a78a, 0xa89674, 0xc4b69a],
      fading = [0.42, 0.3],
      rib = 0xd8ccb0,
      shapes = createUnitShapes(),
    } = tent,
    ribs = Math.max(2, Math.round(length / between)),
    ribColour = C(rib, 0.06, random),
    half = width / 2 - 0.4;
  const zOf = pair => -length / 2 + 1 + (pair * (length - 2)) / (ribs - 1),
    riseOf = pair => rise[0] + Math.sin((pair / (ribs - 1)) * Math.PI) * rise[1],
    // a point of a half-arch, so many steps up from its foot: how far out from the middle, and how high
    turned = step => (step / STEPS) * (Math.PI / 2) * reach,
    outAt = step => half * Math.cos(turned(step)),
    highAt = (pair, step) => foot + riseOf(pair) * Math.sin(turned(step)),
    faded = () => dim(C(pickR(random, colours), 0.1, random), fading[0] + fading[1] * random()),
    edge = outAt(STEPS);

  for (let pair = 0; pair < ribs; pair++) {
    const z = zOf(pair);
    for (const side of [-1, 1])
      for (let step = 2; step <= STEPS; step += 2) {
        const from = [side * outAt(step - 2), highAt(pair, step - 2), z],
          to = [side * outAt(step), highAt(pair, step), z];
        stick(wood, from, to, 0.09, ribColour);
      }
    if (random() < hangings) {
      const hung = C(pickR(random, colours), 0.08, random),
        side = random() < 0.5 ? -1 : 1,
        place = TRS(side * (width / 2 - 1.4), 2.6 + riseOf(pair) * 0.4, z + 1.3, 0.04, 2.6, 2.4, 0, 0, side * 0.6);
      cloth.add(shapes.box, hung, place);
    }
  }

  // from each pair of ribs to the next, a strip of cloth up either side and a peak over the gap
  for (let pair = 0; pair + 1 < ribs; pair++) {
    const middle = (zOf(pair) + zOf(pair + 1)) / 2,
      apart = zOf(pair + 1) - zOf(pair);
    for (const side of [-1, 1])
      for (let step = 1; step <= STEPS; step++) {
        if (random() < torn) continue;
        const x0 = side * outAt(step - 1),
          x1 = side * outAt(step),
          low = (highAt(pair, step - 1) + highAt(pair + 1, step - 1)) / 2,
          high = (highAt(pair, step) + highAt(pair + 1, step)) / 2,
          climb = (highAt(pair + 1, step - 1) + highAt(pair + 1, step) - highAt(pair, step - 1) - highAt(pair, step)) / 2,
          size = [Math.hypot(x1 - x0, high - low) + 0.04, THICK, Math.hypot(apart, climb) + 0.04],
          lean = [0, -Math.atan2(climb, apart), Math.atan2(high - low, x1 - x0)];
        cloth.add(shapes.box, faded(), TRS((x0 + x1) / 2, (low + high) / 2 + OVER, middle, ...size, ...lean));
      }
    const top = (highAt(pair, STEPS) + highAt(pair + 1, STEPS)) / 2 + OVER;
    for (const side of [-1, 1]) {
      const size = [Math.hypot(edge, peak) + 0.06, THICK, apart + 0.04];
      cloth.add(shapes.box, faded(), TRS((side * edge) / 2, top + peak / 2, middle, ...size, 0, 0, Math.atan2(-side * peak, edge)));
    }
  }

  // the closed end: the same cloth hung from the first pair of ribs down to the hem
  const end = zOf(0) - OVER;
  for (const side of [-1, 1]) {
    for (let step = 1; step <= STEPS; step++) {
      const x0 = side * outAt(step - 1),
        x1 = side * outAt(step),
        high = (highAt(0, step - 1) + highAt(0, step)) / 2 - hem;
      cloth.add(shapes.box, faded(), TRS((x0 + x1) / 2, hem, end, Math.abs(x1 - x0) + 0.04, high, THICK));
    }
    cloth.add(shapes.box, faded(), TRS((side * edge) / 2, hem, end, edge + 0.04, highAt(0, STEPS) + peak / 2 - hem, THICK));
  }
}
