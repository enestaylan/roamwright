/**
 * What people keep against the front of the house they live in: firewood under the window, a bench, pots of herbs, jars, a
 * broom, a ladder hung along the wall, baskets. Chosen from the house's own rolls (`windowDress`), a front never like its
 * neighbour's and nothing drawn from the house's random stream. Small parts of a house: near the viewer only. Worker-safe.
 *
 * @level part
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';

const SALT = 230, // the first of the rolls a doorstep reads (window-dress.js's DRESS_SALT ends far below)
  SLOPE = 0.75, // metres: a house whose footing goes deeper stands on a slope, where things on the ground would hang in the air
  LEAF = [0.075, 0.15, 0.04],
  WOOD = [0.2, 0.145, 0.095],
  CLAY = [0.36, 0.17, 0.09],
  WICKER = [0.3, 0.215, 0.11];
/** The share of a front's bays that have something standing in them, and what, by how the people build: timber lands and dry ones. */
export const DOORSTEP = Object.freeze({
  share: 0.64,
  timber: Object.freeze(['logs', 'bench', 'pots', 'logs', 'broom', 'baskets', 'pots', 'ladder', 'crates']),
  dry: Object.freeze(['jars', 'pots', 'bench', 'baskets', 'brush', 'jars', 'ladder', 'mats']),
});

/**
 * A plant's leaves as leaves: a spray of small folded blades about a point, some of them its flowers.
 * @param {object} builder - The builder (a kit's `cloth`).
 * @param {Function} at - Gives the point [x, y, z] from (across, up, out), metres from the plant's foot.
 * @param {number} radius - The plant's reach, metres.
 * @param {object} options
 * @param {(i: number) => number} options.roll - Its rolls, 0..1.
 * @param {number[]} [options.flower] - Its flowers' colour, linear; none without.
 * @param {number} [options.blades] - How many leaves: the fewer, the broader, so that the plant is as full. A street has thousands.
 */
export function leafSpray(builder, at, radius, { roll, flower, blades = Math.round(6 + 8 * Math.min(1, radius / 0.3)) }) {
  const broad = Math.sqrt((9 + 16 * Math.min(1, radius / 0.3)) / blades);
  for (let i = 0; i < blades; i++) {
    const a = (i * 2.4 + roll(i)) % TAU,
      up = 0.15 + 1.1 * ((i * 0.618) % 1),
      reach = radius * (0.55 + 0.5 * roll(i + 7)),
      bloom = flower && i % 4 === 1,
      long = radius * (bloom ? 0.3 : 0.56) * Math.min(1.25, broad),
      c = Math.cos(a) * Math.cos(up),
      s = Math.sin(a) * Math.cos(up),
      root = [c * (reach - long), Math.sin(up) * (reach - long) + radius * 0.2, s * (reach - long)],
      tip = [c * reach, Math.sin(up) * reach + radius * (bloom ? 0.3 : 0.1), s * reach],
      half = 0.34 * Math.max(1, broad / 1.1),
      wide = [-Math.sin(a) * long * half, 0, Math.cos(a) * long * half],
      mid = [0, 1, 2].map(k => (root[k] + tip[k]) / 2 + (k === 1 ? long * 0.18 : 0)),
      [p, q, l, m] = [root, tip, mid.map((v, k) => v + wide[k]), mid.map((v, k) => v - wide[k])].map(v => at(...v)),
      // a leaf passes light: both its faces are lit as the plant's round outside is
      o = at(0, 0, 0),
      n0 = [q[0] - o[0], q[1] - o[1] + radius * 0.5, q[2] - o[2]],
      len = Math.hypot(...n0) || 1,
      n = n0.map(v => v / len),
      colour = bloom ? dim(flower, 0.8 + 0.4 * roll(i + 3)) : dim(LEAF, 0.6 + 0.9 * roll(i + 5) * up);
    for (const v of [p, l, q, p, q, m, p, q, l, p, m, q]) builder.raw(v[0], v[1], v[2], n[0], n[1], n[2], colour[0], colour[1], colour[2]);
  }
}

/**
 * Builds the doorstep things of a house kit, bound to its unit shapes.
 * @param {object} o
 * @param {object} o.U - The unit shapes.
 * @returns {{ doorstep: Function }} `doorstep(kit, dress, put, { bay, u, width, timber, dry, found })` puts what stands in one
 *   bay of the house's front, if anything does: `bay` its number (the rolls' place), `u` its middle and `width` its breadth along
 *   the wall in metres, `timber` the house's timber colour, `dry` for people who live by jars and mats, `found` the depth of the
 *   house's footing (nothing stands on a slope).
 */
export function createDoorstep({ U: shapes }) {
  const things = {
    // split logs stacked under the eaves, their ends to the street
    logs(kit, put, u, w, roll) {
      const wide = Math.min(w, 0.8 + 0.7 * roll(1)),
        rows = 3 + ((roll(2) * 1.8) | 0),
        n = Math.floor(wide / 0.2);
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < n - (j % 2); i++) {
          const k = j * 9 + i;
          if (j === rows - 1 && roll(k + 20) < 0.45) continue; // the top row half burnt already
          const x = u + (i + 0.5 + (j % 2) * 0.5 - n / 2) * 0.2,
            r = 0.155 + 0.06 * roll(k + 40),
            y = 0.1 + j * 0.167,
            c = dim(WOOD, 0.75 + 0.6 * roll(k + 60));
          put(kit.trim, shapes.cyl6, c, x, y, 0.02 + 0.05 * roll(k + 80), r, 0.4, r, k, Math.PI / 2);
        }
    },
    bench(kit, put, u, w, roll, timber) {
      const wide = Math.min(w, 1.0 + 0.5 * roll(1)),
        c = dim(timber, 1.5 + 0.7 * roll(2));
      put(kit.trim, shapes.box, c, u, 0.4, 0.26, wide, 0.06, 0.3);
      for (const sg of [-1, 1]) put(kit.trim, shapes.box, dim(c, 0.8), u + sg * (wide / 2 - 0.16), -0.15, 0.26, 0.08, 0.56, 0.26);
      if (roll(3) < 0.5) pot(kit, put, u + (roll(4) - 0.5) * wide * 0.6, 0.46, 0.24, 0.16, roll, 5);
    },
    pots(kit, put, u, w, roll) {
      const n = 2 + ((roll(1) * 2.6) | 0);
      for (let i = 0; i < n; i++)
        pot(
          kit,
          put,
          u + ((i + 0.5) / n - 0.5) * Math.min(w, n * 0.42),
          -0.02,
          0.2 + 0.12 * roll(i + 2),
          0.2 + 0.14 * roll(i + 9),
          roll,
          i * 11 + 13,
        );
    },
    jars(kit, put, u, w, roll) {
      const n = 1 + ((roll(1) * 2.6) | 0);
      for (let i = 0; i < n; i++) {
        const s = 0.55 + 0.4 * roll(i + 2),
          x = u + ((i + 0.5) / n - 0.5) * Math.min(w, n * 0.62),
          c = dim(CLAY, 0.8 + 0.6 * roll(i + 5)),
          out = 0.32 + 0.08 * roll(i + 8);
        put(kit.cloth, shapes.sph, c, x, 0.36 * s, out, 0.6 * s, 0.82 * s, 0.6 * s);
        put(kit.cloth, shapes.taper, dim(c, 0.9), x, 0.7 * s, out, 0.3 * s, 0.24 * s, 0.3 * s);
      }
    },
    baskets(kit, put, u, w, roll) {
      for (let i = 0; i < 2; i++) {
        const size = 0.3 + 0.14 * roll(i + 1),
          x = u + (i - 0.5) * 0.56 + 0.1 * (roll(i + 12) - 0.5),
          out = 0.24 + 0.14 * roll(i + 14),
          tall = size * (0.5 + 0.35 * roll(i + 16)),
          colour = dim(WICKER, 0.32 + 0.3 * roll(i + 3));
        // woven hoops, each a little wider than the one under it, to a thick rim, and what is in it heaped over
        for (let k = 0; k < 3; k++)
          put(
            kit.cloth,
            shapes.cyl,
            dim(colour, k % 2 ? 0.8 : 1),
            x,
            (tall * k) / 3 - 0.02,
            out,
            size * (0.78 + 0.09 * k),
            tall / 3 + 0.02,
            size * (0.78 + 0.09 * k),
          );
        put(kit.cloth, shapes.cyl, dim(colour, 0.66), x, tall - 0.03, out, size * 1.06, 0.04, size * 1.06);
        put(
          kit.cloth,
          shapes.cone,
          [[0.13, 0.085, 0.035], dim(LEAF, 0.8), [0.17, 0.05, 0.03], [0.22, 0.19, 0.13]][(roll(i + 9) * 4) | 0],
          x,
          tall,
          out,
          size * 0.86,
          size * 0.34,
          size * 0.86,
        );
      }
    },
    broom(kit, put, u, w, roll) {
      const x = u + (roll(1) - 0.5) * w * 0.6,
        lean = 0.1 + 0.1 * roll(2);
      put(kit.trim, shapes.cyl6, dim(WOOD, 1.3), x, 0.3, 0.26, 0.035, 1.25, 0.035, lean, -0.14);
      put(kit.cloth, shapes.taper, dim(WICKER, 0.9), x + 0.03, 0.0, 0.29, 0.24, 0.42, 0.13, lean, -0.14);
      pot(kit, put, x + 0.45, -0.02, 0.24, 0.0, roll, 17);
    },
    // a ladder hung on its pegs along the wall, or laid along its foot
    ladder(kit, put, u, w, roll, timber) {
      const long = Math.min(w, 2.0 + roll(1)),
        y = 0.12,
        c = dim(timber, 1.4);
      for (const k of [0, 1]) put(kit.trim, shapes.box, c, u, y + k * 0.36, 0.09, long, 0.055, 0.06);
      const n = Math.floor(long / 0.32);
      for (let i = 0; i < n; i++)
        put(kit.trim, shapes.box, dim(c, 0.85), u + ((i + 0.5) / n - 0.5) * long, y + 0.03, 0.09, 0.035, 0.36, 0.035);
    },
    crates(kit, put, u, w, roll) {
      for (let i = 0; i < 2; i++) {
        const s = 0.42 + 0.16 * roll(i + 1),
          c = dim(WOOD, 0.9 + 0.7 * roll(i + 4)),
          x = i ? u + 0.05 : u - 0.12,
          y = i ? 0.46 + 0.16 * roll(1) - 0.05 : -0.05;
        put(kit.trim, shapes.box, c, x, y, 0.34, s * 1.2, s, s, (roll(i + 7) - 0.5) * 0.06);
        for (const k of [0.18, 0.78])
          put(kit.trim, shapes.box, dim(c, 0.7), x, y + k * s, 0.34, s * 1.23, 0.05, s * 1.04, (roll(i + 7) - 0.5) * 0.06);
      }
    },
    // brushwood for the oven, a bundle on a bundle
    brush(kit, put, u, w, roll) {
      for (let i = 0; i < 26; i++) {
        const y = 0.04 + 0.4 * roll(i) * (1 - Math.abs(roll(i + 30) - 0.5)),
          long = Math.min(w, 0.9 + 0.6 * roll(i + 60));
        put(
          kit.trim,
          shapes.box,
          dim(WOOD, 0.7 + 0.9 * roll(i + 90)),
          u + (roll(i + 30) - 0.5) * 0.25,
          y,
          0.1 + 0.34 * roll(i + 120),
          long,
          0.025,
          0.025,
          (roll(i + 150) - 0.5) * 0.3,
        );
      }
    },
    // rolled mats stood in the corner of the bay
    mats(kit, put, u, w, roll) {
      for (let i = 0; i < 3; i++)
        put(
          kit.cloth,
          shapes.cyl,
          dim(WICKER, 0.9 + 0.7 * roll(i + 1)),
          u + (i - 1) * 0.21,
          -0.05,
          0.2 + 0.04 * i,
          0.17 + 0.05 * roll(i + 4),
          1.0 + 0.5 * roll(i + 7),
          0.17 + 0.05 * roll(i + 4),
          (roll(i + 10) - 0.5) * 0.14,
          -0.09,
        );
    },
  };
  // A clay pot `d` across, and a plant `r` round in it (0: empty).
  function pot(kit, put, u, y, d, r, roll, salt) {
    const out = 0.2 + 0.12 * roll(salt),
      c = dim(CLAY, 0.75 + 0.7 * roll(salt + 1));
    put(kit.cloth, shapes.taper, c, u, y + d * 0.95, out, d, d * 0.95, d, 0, Math.PI); // turned over: wide at its rim
    if (r > 0)
      leafSpray(kit.cloth, (a, up, o) => put.point(u + a, y + d * 0.85 + up, out + o), r, {
        roll: i => roll(salt + 2 + i),
        flower:
          roll(salt + 60) < 0.4
            ? [
                [0.5, 0.09, 0.07],
                [0.62, 0.44, 0.08],
                [0.6, 0.56, 0.5],
              ][(roll(salt + 61) * 3) | 0]
            : null,
      });
  }

  function doorstep(kit, dress, put, { bay, u, width, timber, dry = false, found = 0 }) {
    if (kit.lean || found > SLOPE || width < 1) return;
    const kinds = dry ? DOORSTEP.dry : DOORSTEP.timber;
    if (dress.fraction(0, 0, bay, SALT) >= DOORSTEP.share) return;
    const kind = kinds[(dress.fraction(0, 0, bay, SALT + 1) * kinds.length) | 0];
    things[kind](
      kit,
      put,
      u + (dress.fraction(0, 0, bay, SALT + 2) - 0.5) * Math.max(0, width - 1.4),
      width,
      i => dress.fraction(0, 1 + (i >> 5), bay, SALT + 3 + (i & 31)),
      timber,
    );
  }

  return { doorstep };
}
