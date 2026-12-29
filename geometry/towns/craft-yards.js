/**
 * The yards of a waterside town's crafts, each built round its own origin: a slipway running down into the water with a hull in frame
 * on its keel blocks, squared timber stacked to season, round logs piled, a saw trestle with a baulk on it, a raft of logs afloat, and
 * a rack hung with split fish or hides to dry. Each is built into a set of geometry builders named as a house kit's (`wood`, `stone`,
 * `trim`, `cloth`); where it stands and how it is turned are the caller's (a kit frame, or a builder's matrix). Worker-safe: no DOM,
 * no WebGL.
 *
 * ```js
 * const yards = createCraftYards(),
 *   parts = { wood: new GB(), stone: new GB(), trim: new GB(), cloth: new GB() };
 * yards.hullInFrame(parts, mulberry32(4), { length: 12 }); // a ship half built
 * ```
 *
 * @level place
 * @need a boatyard, a timber yard, a tannery's racks or a raft of logs
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { pickR } from '../../math/numbers/random.js';
import { hungCloth } from '../cloth/hung-cloth.js';
import { C, TRS, defaultUnitShapes, stick } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

/**
 * Default colours of the yards, sRGB hex: fresh-cut and weathered timber, the tarred ways a hull slides down, cut log ends,
 * the slip's stone, hemp lashings, sawdust, and the browns of fish and hides drying.
 */
export const CRAFT_YARD_COLOURS = Object.freeze({
  fresh: 0xa8744e,
  seasoned: 0x86684c,
  bark: 0x5a4636,
  tarred: 0x3e342a,
  cut: 0xc89a6a,
  stone: 0x9a907e,
  hemp: 0x9a8662,
  sawdust: 0xd2b088,
  fish: Object.freeze([0x8c7a60, 0x9a8a72, 0x7a6a54, 0xa69478]),
  hides: Object.freeze([0x8a6a4a, 0x9c7c58, 0x6e5440, 0xb09470]),
});

const SLIP = { width: 8, length: 36, drop: 4.2, slab: 0.7, ways: 0.4, waysApart: 2.6 }, // metres
  HULL = { length: 24, beam: 6.2, depth: 3.1, sheer: 0.8, blocks: 0.9, frameGap: 1.1, planked: 0.5 }, // metres; planked: share of its depth
  BAULK = 0.36, // metres: the side of a squared baulk of seasoning timber
  STICKER = 0.06; // metres: the battens laid across between its layers, so the air goes through

/**
 * The yards' parts, bound to a world's unit shapes and colours.
 * @param {object} [o]
 * @param {object} [o.shapes] - The unit shapes (`createUnitShapes`): `box`, `cyl`, `cyl16` and `pyr` are used.
 * @param {object} [o.colours] - Colours to use in place of {@link CRAFT_YARD_COLOURS}'s, by the same names.
 * @returns {{
 *   slipway: Function, hullInFrame: Function, timberStack: Function, logPile: Function, sawTrestle: Function,
 *   logRaft: Function, dryingRack: Function,
 * }} Each `(B, random, options)` builds one part into the builders `B` round its origin; see each for its frame.
 */
export function createCraftYards({ shapes = defaultUnitShapes(), colours = {} } = {}) {
  const palette = { ...CRAFT_YARD_COLOURS, ...colours };

  // A slab of `width` and `thick` whose top runs from (y0, z0) to (y1, z1) in the y-z plane, centred on x.
  function slab(b, x, y0, z0, y1, z1, width, thick, col) {
    const along = Math.hypot(y1 - y0, z1 - z0),
      pitch = Math.atan2(y0 - y1, z1 - z0);
    b.box(x, (y0 + y1) / 2 - thick * Math.cos(pitch), (z0 + z1) / 2 - thick * Math.sin(pitch), width, thick, along, col, 0, pitch);
  }

  /**
   * A hull in frame, as a yard has her before she is planked up: her keel, stem and sternpost, her ribs, ribbands along them and
   * her lower strakes planked. Built in her own frame: the keel's foot along +z from her stern (z = 0) to her bow (z = `length`),
   * on y = 0, her beam across x. `place(x, y, z)` turns each point of that frame into the builders' (a slipway tilts her down
   * its slope); with none she is built as she is.
   * @param {object} kit - The builders: `wood` (her timbers and planking), `trim` (ribbands).
   * @param {() => number} random - Seeded randomness, for the timber's tint.
   * @param {object} [options]
   * @param {number} [options.length] - Metres, stern to bow.
   * @param {number} [options.beam] - Metres across at her widest.
   * @param {number} [options.depth] - Metres from keel to sheer amidships.
   * @param {number} [options.sheer] - Metres her sheer rises at either end over its height amidships.
   * @param {number} [options.planked] - The share of her depth planked up so far.
   * @param {(x: number, y: number, z: number) => number[]} [options.place] - Her frame to the builders'.
   * @returns {{ halfBreadth: (t: number) => number, side: (t: number, v: number) => number[] }} Her half-breadth at a share
   *   `t` of her length from the stern, and a point of her starboard side there at a share `v` of the way from keel to sheer, both
   *   in her own frame.
   */
  function hullInFrame(kit, random, options = {}) {
    const { length, beam, depth, sheer, planked } = { ...HULL, ...options },
      place = options.place ?? ((x, y, z) => [x, y, z]),
      fresh = C(palette.fresh, 0.06, random),
      halfBreadth = t => (beam / 2) * Math.pow(Math.sin(Math.PI * Math.min(Math.max(t, 0), 1)), 0.6),
      sheerAt = t => depth + sheer * (2 * t - 1) * (2 * t - 1),
      // a point of her starboard side: her floor rising off the keel to the turn of the bilge, then her side up to the sheer
      side = (t, v) => [halfBreadth(t) * Math.pow(Math.sin((v * Math.PI) / 2), 0.7), sheerAt(t) * Math.pow(v, 1.4), t * length],
      at = (p, sx = 1) => place(sx * p[0], p[1], p[2]),
      timber = (a, b, size, col) => stick(kit.wood, a, b, size, col, shapes.box);
    // keel, stem and sternpost: the stem rakes forward and the post aft as they rise to the sheer
    timber(at([0, -0.25, 0]), at([0, -0.25, length]), 0.42, dim(fresh, 0.82));
    timber(at([0, 0, length]), at([0, sheerAt(1) + 0.4, length + 1.4]), 0.34, dim(fresh, 0.9));
    timber(at([0, 0, 0]), at([0, sheerAt(0) + 0.3, -0.7]), 0.34, dim(fresh, 0.9));
    // her ribs, a pair to a station, each from the keel up her side in five lengths, and the floor across them at the keel
    const stations = Math.max(4, Math.round((length * 0.86) / HULL.frameGap)),
      RIB = 5;
    for (let k = 0; k <= stations; k++) {
      const t = 0.07 + (0.86 * k) / stations,
        col = dim(fresh, 0.9 + random() * 0.16);
      for (const sx of [-1, 1]) for (let j = 0; j < RIB; j++) timber(at(side(t, j / RIB), sx), at(side(t, (j + 1) / RIB), sx), 0.2, col);
      timber(at(side(t, 0.18), -1), at(side(t, 0.18)), 0.18, dim(col, 0.9));
    }
    // ribbands along the ribs at the sheer and halfway up, fair from stem to sternpost
    const RUN = 16;
    for (const v of [0.72, 1])
      for (const sx of [-1, 1])
        for (let k = 0; k < RUN; k++)
          stick(
            kit.trim,
            at(side(0.04 + (0.92 * k) / RUN, v), sx),
            at(side(0.04 + (0.92 * (k + 1)) / RUN, v), sx),
            0.14,
            fresh,
            shapes.box,
          );
    // the strakes planked so far, each a shade apart, and inside them the planks' backs
    const plank = (u, v) => dim(fresh, 0.86 + 0.14 * ((Math.floor(v * 4 * planked * 6) % 2) + 0.2 * Math.sin(u * 40))),
      back = dim(fresh, 0.62);
    for (const sx of [-1, 1])
      sampleSurface(kit.wood, 24, 4, (u, v) => at(side(0.02 + u * 0.96, v * planked), sx), plank, { flip: sx < 0, back });
    return { halfBreadth, side };
  }

  /**
   * A slipway: a ramp of dressed stone from the yard's ground down into the water, two tarred ground-ways along it, posts at its
   * head, and (where `hull` is given) a hull in frame on keel blocks over the ways, shored up either side. Its head is at the
   * origin on y = 0; it runs down along +z, `drop` metres over `length`, its foot under the water.
   * @param {object} kit - The builders: `stone` (the ramp), `wood` (ways, posts, blocks, shores and the hull), `trim`.
   * @param {() => number} random - Seeded randomness.
   * @param {object} [options]
   * @param {number} [options.width] - Metres across the ramp.
   * @param {number} [options.length] - Metres along it, head to foot.
   * @param {number} [options.drop] - Metres its foot lies below its head.
   * @param {number} [options.bed] - Metres of masonry under the ramp's face, down to the ground where a beach falls away faster than it.
   * @param {object|false} [options.hull] - The hull on it (`hullInFrame`'s options), or none.
   * @returns {{ pitch: number }} The ramp's slope, in radians below level.
   */
  function slipway(kit, random, options = {}) {
    const { width, length, drop, bed = SLIP.slab } = { ...SLIP, ...options },
      pitch = Math.atan2(drop, length),
      down = z => -z * Math.tan(pitch), // the ramp's top at z
      stone = C(options.stone ?? palette.stone, 0.05, random),
      tarred = C(palette.tarred, 0.08, random),
      post = C(palette.seasoned, 0.1, random);
    // the ramp in courses, each a shade of the next, and its kerbs either side
    const COURSES = 6;
    for (let i = 0; i < COURSES; i++) {
      const z0 = (length * i) / COURSES,
        z1 = (length * (i + 1)) / COURSES;
      slab(kit.stone, 0, down(z0), z0, down(z1), z1, width, bed, dim(stone, 0.92 + 0.1 * (i % 2)));
      for (const sx of [-1, 1])
        slab(kit.stone, (sx * (width + 0.6)) / 2, down(z0) + 0.25, z0, down(z1) + 0.25, z1, 0.6, bed + 0.25, dim(stone, 0.85));
    }
    // the ground-ways the cradle slides on, and the posts at the head of the slip
    for (const sx of [-1, 1]) {
      slab(kit.wood, (sx * SLIP.waysApart) / 2, 0.2, -0.5, down(length) + 0.2, length, SLIP.ways, 0.2, tarred);
      kit.wood.box((sx * width) / 2 + sx * 0.6, -0.3, -1.2, 0.36, 2.4, 0.36, post);
    }
    if (!options.hull) return { pitch };
    // the hull: her keel along the slope on blocks over the ways, her stern to the head of the slip, her bow to the water
    const boat = { ...HULL, ...options.hull },
      start = (length - boat.length) * 0.35,
      cos = Math.cos(pitch),
      sin = Math.sin(pitch),
      lift = boat.blocks + 0.46, // the keel's foot sits on the blocks' tops
      place = (x, y, z) => [x, down(start) + lift + y * cos - z * sin, start + y * sin + z * cos];
    const hull = hullInFrame(kit, random, { ...boat, place });
    // keel blocks, a stack of short baulks under her keel every few metres, and shores from the ramp to her side
    const blockCol = dim(post, 0.85);
    for (let z = 1.5; z < boat.length - 1; z += 3) {
      const [, , zz] = place(0, 0, z);
      for (let k = 0; k < 3; k++)
        kit.wood.box(0, down(zz) + k * (boat.blocks / 3), zz, 1.3 - k * 0.15, boat.blocks / 3 - 0.02, 0.36, blockCol, (k % 2) * 0.1);
    }
    for (const t of [0.22, 0.45, 0.68])
      for (const sx of [-1, 1]) {
        const [px, py, pz] = hull.side(t, 0.5),
          top = place(sx * (px + 0.08), py, pz),
          foot = [sx * (px + 1.9), down(top[2]), top[2]];
        stick(kit.wood, foot, top, 0.18, dim(post, 0.95 + random() * 0.1), shapes.box);
      }
    return { pitch };
  }

  /**
   * Squared timber stacked to season: layers of baulks laid side by side with a hand's gap, battens across between the layers,
   * all on two sleepers. Centred on the origin on y = 0, its baulks along z.
   * @param {object} kit - The builders: `wood`.
   * @param {() => number} random - Seeded randomness.
   * @param {object} [o]
   * @param {number} [o.length] - Metres to a baulk.
   * @param {number} [o.layers] - How many layers.
   * @param {number} [o.across] - Baulks to a layer.
   * @returns {{ height: number, width: number }} Metres to its top, and across it.
   */
  function timberStack(kit, random, { length = 7, layers = 5, across = 6 } = {}) {
    const gap = 0.08,
      width = across * (BAULK + gap) - gap,
      base = C(palette.seasoned, 0.08, random);
    for (const z of [-length * 0.32, length * 0.32]) kit.wood.box(0, 0, z, width + 0.4, 0.22, 0.3, dim(base, 0.7));
    let y = 0.22;
    for (let layer = 0; layer < layers; layer++) {
      for (let i = 0; i < across - (layer === layers - 1 && random() < 0.6 ? 2 : 0); i++)
        kit.wood.box(
          -width / 2 + BAULK / 2 + i * (BAULK + gap),
          y,
          (random() - 0.5) * 0.4,
          BAULK,
          BAULK,
          length - random() * 0.5,
          dim(base, 0.88 + random() * 0.24),
        );
      y += BAULK;
      if (layer < layers - 1) {
        for (const z of [-length * 0.36, 0, length * 0.36]) kit.wood.box(0, y, z, width, STICKER, 0.08, dim(base, 1.1));
        y += STICKER;
      }
    }
    return { height: y, width };
  }

  /**
   * Round logs piled as they came off the raft or the cart: a pyramid of rows along z, chocked at the foot, their cut ends
   * pale. Centred on the origin on y = 0.
   * @param {object} kit - The builders: `wood`.
   * @param {() => number} random - Seeded randomness.
   * @param {object} [o]
   * @param {number} [o.length] - Metres to a log.
   * @param {number} [o.rows] - Logs in its bottom row; each row above has one fewer.
   * @param {number} [o.girth] - Metres across a log.
   * @returns {{ height: number }} Metres to its top.
   */
  function logPile(kit, random, { length = 9, rows = 4, girth = 0.62 } = {}) {
    const bark = C(palette.bark, 0.08, random),
      cut = C(palette.cut, 0.08, random);
    let y = 0;
    for (let r = 0; r < rows; r++) {
      const n = rows - r;
      for (let i = 0; i < n; i++) {
        const thickness = girth * (0.85 + random() * 0.3),
          x = (i - (n - 1) / 2) * girth,
          z = (random() - 0.5) * 0.6,
          cy = y + thickness / 2,
          long = length * (0.9 + random() * 0.1);
        kit.wood.add(shapes.cyl, dim(bark, 0.85 + random() * 0.3), TRS(x, cy, z - long / 2, thickness, long, thickness, 0, Math.PI / 2));
        for (const s of [-1, 1])
          kit.wood.add(
            shapes.cyl,
            dim(cut, 0.9 + random() * 0.2),
            TRS(x, cy, z + (s * long) / 2 - 0.01, thickness * 0.92, 0.02, thickness * 0.92, 0, Math.PI / 2),
          );
      }
      y += girth * 0.86;
    }
    const half = (rows * girth) / 2 + 0.2;
    for (const sx of [-1, 1]) kit.wood.box(sx * half, 0, 0, 0.3, 0.4, 0.5, dim(bark, 1.2), 0, 0, sx * 0.3); // chocks
    return { height: y + girth * 0.14 };
  }

  /**
   * A saw trestle: two trestles high enough for the pit-man to stand under, a squared baulk across them half sawn down its
   * length, the long saw standing in the cut, sawdust heaped below. Centred on the origin on y = 0, the baulk along z.
   * @param {object} kit - The builders: `wood`, `trim` (the saw), `stone` (the sawdust).
   * @param {() => number} random - Seeded randomness.
   * @param {object} [o]
   * @param {number} [o.length] - Metres to the baulk.
   * @param {number} [o.height] - Metres to the trestles' tops.
   * @returns {{ height: number }} Metres to the baulk's top.
   */
  function sawTrestle(kit, random, { length = 6, height = 1.9 } = {}) {
    const tim = C(palette.seasoned, 0.08, random),
      fresh = C(palette.fresh, 0.06, random);
    for (const z of [-length * 0.3, length * 0.3]) {
      for (const sx of [-1, 1]) {
        stick(kit.wood, [sx * 0.9, 0, z - 0.4], [sx * 0.3, height, z], 0.14, tim, shapes.box);
        stick(kit.wood, [sx * 0.9, 0, z + 0.4], [sx * 0.3, height, z], 0.14, tim, shapes.box);
      }
      kit.wood.box(0, height, z, 1.0, 0.16, 0.22, dim(tim, 0.9));
    }
    const top = height + 0.16 + 0.42;
    kit.wood.box(0, height + 0.16, 0, 0.42, 0.42, length, fresh);
    kit.wood.box(0, top, length * 0.12, 0.012, 0.02, length * 0.6, dim(fresh, 0.5)); // the kerf down its middle
    // the long saw upright in the cut, its tillers top and bottom
    const saw = [0.3, 0.3, 0.32];
    kit.trim.box(0, height - 1.2, length * 0.05, 0.01, 2.6, 0.24, saw);
    kit.trim.box(0, top + 1.3, length * 0.05, 0.5, 0.06, 0.06, tim);
    kit.trim.box(0, height - 1.25, length * 0.05, 0.5, 0.06, 0.06, tim);
    kit.stone.add(shapes.sph, C(palette.sawdust, 0.06, random), TRS(0, -0.25, 0, 2.2, 0.6, length * 0.55));
    return { height: top };
  }

  /**
   * A raft of logs afloat: logs side by side along z, lashed under two poles laid across them, riding about half under. Its
   * middle on the origin, y = 0 the water's face.
   * @param {object} kit - The builders: `wood`, `trim` (lashings).
   * @param {() => number} random - Seeded randomness.
   * @param {object} [o]
   * @param {number} [o.length] - Metres to a log.
   * @param {number} [o.logs] - How many side by side.
   * @param {number} [o.girth] - Metres across a log.
   * @returns {{ width: number }} Metres across it.
   */
  function logRaft(kit, random, { length = 12, logs = 9, girth = 0.6 } = {}) {
    const bark = C(palette.bark, 0.08, random),
      cut = C(palette.cut, 0.1, random),
      hemp = C(palette.hemp, 0.08, random),
      width = logs * girth;
    for (let i = 0; i < logs; i++) {
      const d = girth * (0.88 + random() * 0.24),
        x = -width / 2 + girth / 2 + i * girth,
        z = (random() - 0.5) * 1.2,
        long = length * (0.88 + random() * 0.12);
      kit.wood.add(shapes.cyl, dim(bark, 0.8 + random() * 0.3), TRS(x, -d * 0.12, z - long / 2, d, long, d, 0, Math.PI / 2));
      kit.wood.add(shapes.cyl, cut, TRS(x, -d * 0.12, z + long / 2 - 0.01, d * 0.9, 0.02, d * 0.9, 0, Math.PI / 2));
    }
    for (const z of [-length * 0.36, length * 0.36]) {
      kit.wood.add(shapes.cyl, dim(bark, 1.1), TRS(-width / 2 - 0.3, girth * 0.42, z, 0.24, width + 0.6, 0.24, 0, 0, -Math.PI / 2));
      for (let i = 0; i < logs; i += 2) kit.trim.box(-width / 2 + girth / 2 + i * girth, girth * 0.2, z, 0.1, 0.38, 0.3, hemp);
    }
    return { width };
  }

  /**
   * A drying rack: pairs of posts along x, two rails between them, and split fish hung by their tails along the rails, or hides
   * stretched over them. Its middle on the origin on y = 0.
   * @param {object} kit - The builders: `wood`, `cloth` (what hangs on it).
   * @param {() => number} random - Seeded randomness.
   * @param {object} [o]
   * @param {number} [o.length] - Metres along it.
   * @param {'fish'|'hides'} [o.hung] - What dries on it.
   * @param {number} [o.full] - The share of its rails hung.
   * @returns {{ height: number, hung: number }} Metres to its top rail, and how many fish or hides hang on it.
   */
  function dryingRack(kit, random, { length = 8, hung = 'fish', full = 0.8 } = {}) {
    const tim = C(palette.seasoned, 0.12, random),
      bays = Math.max(1, Math.round(length / 2.6)),
      rails = [1.25, 2.0];
    let count = 0;
    for (let i = 0; i <= bays; i++) {
      const x = -length / 2 + (i * length) / bays;
      for (const z of [-0.5, 0.5])
        stick(kit.wood, [x, -0.2, z], [x + (random() - 0.5) * 0.1, rails[1] + 0.15, z * 0.9], 0.11, dim(tim, 0.9 + random() * 0.2));
    }
    for (const y of rails)
      for (const z of [-0.5, 0.5])
        kit.wood.add(shapes.cyl, tim, TRS(-length / 2 - 0.2, y, z, 0.07, length + 0.4, 0.07, 0, 0, -Math.PI / 2));
    if (hung === 'hides') {
      for (let i = 0; i < bays; i++) {
        if (random() > full) continue;
        const x = -length / 2 + ((i + 0.5) * length) / bays,
          w = (length / bays) * 0.8;
        const h = 1.0 + random() * 0.3,
          color = C(pickR(random, palette.hides), 0.1, random);
        // heavy as a wet hide is: it stirs where cloth would swing
        hungCloth(kit.cloth, { x, y: rails[0] - 0.9 + h, z: 0.5 + (random() - 0.5) * 0.1, w, h, color, seed: h % 1, weight: 0.3 });
        count++;
      }
      return { height: rails[1], hung: count };
    }
    for (const y of rails)
      for (const z of [-0.5, 0.5])
        for (let x = -length / 2 + 0.2; x < length / 2 - 0.1; x += 0.24) {
          if (random() > full) continue;
          const long = 0.36 + random() * 0.14;
          // a split fish, tail up at the rail, flattened across the rail's line
          kit.cloth.add(
            shapes.pyr,
            C(pickR(random, palette.fish), 0.1, random),
            TRS(x, y - 0.02, z, 0.16, long, 0.035, (random() - 0.5) * 0.3, 0, Math.PI),
          );
          count++;
        }
    return { height: rails[1], hung: count };
  }

  return { slipway, hullInFrame, timberStack, logPile, sawTrestle, logRaft, dryingRack };
}
