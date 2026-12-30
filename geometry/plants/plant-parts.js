/**
 * What every small plant is built of: blades, stalks, leaves, petals and wood, each a few triangles in the shape of the thing
 * itself, written into one vertex layout that `rendering/plants/plant-material.js` draws. Leaves are never pictures on cards, so a plant
 * has an outline at any distance, casts a leaf's shadow and does not shimmer. Worker-safe.
 *
 * To a vertex: `position` (a blade's and a stalk's on their middle line), `normal`, `color` (four bytes: the square roots of the
 * part's own linear colour, and the share of it the plant's place tints) and `aPlant`:
 * - x, z: how far the vertex stands off the middle line, in metres: along x and z for a blade; for a stalk, which is round and so
 *   always seen as broad as it is, x alone, to the viewer's right;
 * - then the part's number (a whole number: each part takes its own shade, and is dry or not) plus the light that reaches the
 *   vertex, 0 in the shade at the plant's foot to under 1 at its tips;
 * - then how it goes with the wind, `1 + limber + loose`, below zero for a stalk. The whole part of what follows the 1 is how limber
 *   the plant is, in `LIMBER_STEPS`ths of a blade of grass: it bends as one from its root, so that what touches moves together. The
 *   fraction is how far the vertex swings by itself about the foot of its own part, in `LOOSE_MOST`s of a metre: nothing at the foot.
 *
 * ```js
 * const plant = createPlantShape();
 * plant.stalk([[0, 0, 0], [0.02, 0.3, 0], [0.06, 0.55, 0]], [0.012, 0.01, 0.004], { colour: [0.08, 0.16, 0.04] });
 * const shape = plant.geometry(0.55); // by the height of its tallest
 * ```
 *
 * @level matter
 * @need a small plant of my own, made of blades, stalks and leaves
 * @module
 */
import * as THREE from 'three';
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp, lerp, TAU } from '../../math/numbers/scalar.js';
import { cross, moved, unit } from '../../math/numbers/vectors.js';

/** The part numbers from this one on are the stalks of a tuft, of which a place shows only a share (`aGrow.y`). */
export const STALK_PARTS = 128;
/** The part number of what the wind has piled: its x is turned to run downwind wherever the plant stands and however it is turned. */
export const DRIFT_PART = 127;
/** Its light at its crest and at its rim, by which the shader knows how far out a point of it lies. */
export const DRIFT_LIGHT = Object.freeze([0.62, 0.5]);
/**
 * The part numbers of a crown's leaf mass, which the shader draws as leaves (`rendering/plants/plant-material.js`). `MASS_PART` is a spray:
 * a flat patch out of which it cuts the leaves of a round cluster. `DARK_MASS_PART` is the crown's shaded inside, whose gaps are not
 * cut out. Their `off` says where on the patch a corner lies, in lengths of a leaf from its middle, plus `SPRAY_APART` times a
 * number of the spray's own along x and its radius, a whole number of leaves, along y. Under nought along x its leaves are sprigs of needles.
 */
export const MASS_PART = 125;
/** The part number of a crown's shaded inside, drawn whole (see `MASS_PART`). */
export const DARK_MASS_PART = 126;
/** What a spray's own number is multiplied by within `off` (see `MASS_PART`). */
export const SPRAY_APART = 64;
/** Instances to a step of an attribute that every instance of a mesh shares. */
export const SHARED_BY_ALL = 1 << 30;
/** Steps from what never bends to a blade of grass, in which `aPlant.w` holds how limber a plant is. */
export const LIMBER_STEPS = 100;
/** The metres a vertex may swing by itself, at the most (`aPlant.w`'s fraction is a share of it). */
export const LOOSE_MOST = 0.25;
const BLADE_LOOSE = 0.11, // of its length, how far a blade's point and a leaf's swing by themselves on the most limber plant
  LEAF_LOOSE = 0.16,
  PETAL_SLACK = 0.4; // petals are held by their cup
const MOST_LOOSE = 0.99, // a whole one would read as the next step of limberness
  MOST_LIGHT = 0.99; // a light of 1 would read as the next part's number
const FOOT_LIGHT = 0.4; // of a broadened plant's foot beside its tips
const TINTED = 1; // how much of a part's colour its place tints, unless told

/**
 * The unit direction of a heading and a tilt.
 * @param {number} heading - Round the upright, radians.
 * @param {number} tilt - From the upright, radians.
 * @returns {number[]} x, y, z.
 */
export const direction = (heading, tilt) => [Math.sin(heading) * Math.sin(tilt), Math.cos(tilt), Math.cos(heading) * Math.sin(tilt)];
/**
 * A plant's colour a little lighter or darker than its kind's, as no two leaves are one green.
 *
 * @param {number[]} color Linear.
 * @param {() => number} rng The plant's own draws; takes one.
 * @param {number} [least=0.84] The darkest it may be, as a share.
 * @param {number} [most=1.16] The lightest.
 * @returns {number[]} The colour, linear.
 */
export const varied = (color, rng, least = 0.84, most = 1.16) => dim(color, lerp(least, most, rng()));
/**
 * An sRGB colour as linear RGB.
 * @param {number} hex - 0xrrggbb.
 * @returns {number[]} Red, green and blue, 0 to 1.
 */
export const linear = hex => [16, 8, 0].map(shift => (((hex >> shift) & 255) / 255) ** 2.2);

/**
 * How limber a stem is, as `createPlantShape` asks: what it gives to a wind grows with how slender it is, and a wisp two hundred
 * times as long as it is thick goes with the air as a blade of grass does.
 * @param {number} height - Metres.
 * @param {number} girth - Half its thickness at the foot, metres.
 * @param {number} [stiff=1] - How much stiffer it is than a green stalk: wood, or a crown that holds itself up.
 * @returns {number} 0.04 to 1.
 */
export const limberOf = (height, girth, stiff = 1) => clamp((height / girth / (400 * stiff)) ** 1.3, 0.04, 1);

/**
 * Grows `kept` of a plant's `all` like parts, evenly out of them, each from a stream of its own: so the stems a far version keeps stand
 * where the near one's do.
 * @param {() => number} rng - The plant's own stream, of which one number is taken.
 * @param {number} all - How many the whole plant has.
 * @param {number} kept - How many of them to grow, rounded.
 * @param {(k: number, rng: () => number) => void} grow - Grows the part numbered `k` of `all`.
 */
export function eachPart(rng, all, kept, grow) {
  const base = Math.floor(rng() * 1e9),
    count = Math.min(all, Math.round(kept));
  for (let i = 0; i < count; i++) {
    const k = Math.floor((i * all) / count);
    grow(k, mulberry32(base + k * 7919));
  }
}

/**
 * An empty plant to write parts into.
 * @param {object} [o]
 * @param {number} [o.sway=1] - How limber it is: how far it goes with the wind, and gives way to a foot, as a share of what a blade
 *   of grass does. One to a plant, so that parts which touch move together; {@link limberOf} tells it from its height and girth.
 * @returns {object} `vertex`, `triangle`, `blade`, `stalk`, `leaf`, `lobedLeaf`, `tube` and `floret` write parts; `newPart()` gives the next
 *   part's number; `triangles()` counts; `geometry(tall)` makes the `BufferGeometry`, lighting each vertex that was given no
 *   light of its own by its height against `tall` (the plant's own height unless given).
 */
export function createPlantShape({ sway = 1 } = {}) {
  const position = [],
    normal = [],
    hue = [],
    plant = [],
    index = [];
  let parts = 0,
    top = 0;
  const newPart = () => parts++ % MASS_PART,
    limber = 1 + Math.round(clamp(sway, 0, 1) * LIMBER_STEPS),
    hangs = Math.sqrt(clamp(sway, 0, 1)); // a stiff plant's leaves are stiff too, but less so than its wood

  // `loose`: the metres it swings by itself, on the most limber plant
  function vertex(p, n, colour, { tint = TINTED, off = [0, 0], part = 0, light = NaN, stalk = false, loose = 0 } = {}) {
    position.push(p[0], p[1], p[2]);
    normal.push(n[0], n[1], n[2]);
    hue.push(colour[0], colour[1], colour[2], tint);
    plant.push(off[0], off[1], part, light, (stalk ? -1 : 1) * (limber + clamp((loose * hangs) / LOOSE_MOST, 0, MOST_LOOSE)));
    top = Math.max(top, p[1]);
    return position.length / 3 - 1;
  }
  const triangle = (a, b, c) => index.push(a, b, c);

  /**
   * A blade of grass or any strap of a leaf: from its foot it rises, then arches over to its point. `heading` is the way it
   * arches, `high` and `out` how far up and out its point stands, `width` its half-width where it is broadest, `bends` the
   * lengths it is bent in, `droop` how far its point hangs under its highest place, as a share of `high`; `slack`: how freely it
   * swings by itself, 0 for one that lies on the ground.
   */
  function blade({
    at,
    heading,
    high,
    out,
    width,
    bends = 2,
    droop = 0,
    colour,
    tipColour = colour,
    tint,
    part = newPart(),
    light,
    soft = 0.5,
    foot = 0.55,
    slack = 1,
  }) {
    const dx = Math.sin(heading),
      dz = Math.cos(heading),
      swing = BLADE_LOOSE * slack * Math.hypot(high, out),
      steep = 2 * (1 + Math.sqrt(droop)); // so that a drooping blade is highest on its way and ends `droop` below that
    let left = -1,
      right = -1;
    for (let k = 0; k <= bends; k++) {
      const t = k / bends,
        reach = out * t ** (droop ? 1.4 : 2),
        rise = high * (droop ? steep * t - ((steep * t) / 2) ** 2 : t + 0.18 * t * (1 - t)),
        spot = [at[0] + dx * reach, at[1] + rise, at[2] + dz * reach],
        // the upper face looks up and back over the crown, softened toward the sky so that a stand is lit as one surface
        face = Math.atan2(2 * out * t, high),
        n = [-dx * Math.cos(face) * soft, 1 - soft + Math.sin(face) * soft, -dz * Math.cos(face) * soft],
        hue = [0, 1, 2].map(i => lerp(colour[i], tipColour[i], t)),
        shone = light === undefined ? undefined : lerp(light[0], light[1], t),
        loose = swing * t * t;
      if (k === bends) {
        const tip = vertex(spot, unit(n), hue, { tint, part, light: shone, loose });
        triangle(left, right, tip);
        return spot;
      }
      const w = width * (foot + (1.5 - (foot - 0.55)) * t) * (1 - t ** 1.7),
        l = vertex(spot, unit(n), hue, { tint, part, light: shone, loose, off: [-dz * w, dx * w] }),
        r = vertex(spot, unit(n), hue, { tint, part, light: shone, loose, off: [dz * w, -dx * w] });
      if (k) {
        triangle(left, right, r);
        triangle(left, r, l);
      }
      left = l;
      right = r;
    }
  }

  /**
   * A round stalk through `points`, `widths` its half-widths at them (metres; 0 closes it to a point): two triangles a length,
   * turned to the viewer by the shader. An ear, a bud or a seed head is a stalk whose widths swell.
   */
  function stalk(points, widths, { colour, colours, tint, part = newPart(), light } = {}) {
    let left = -1,
      right = -1;
    points.forEach((p, k) => {
      const own = colours?.[k] ?? colour,
        w = widths[k],
        shone = Array.isArray(light) ? lerp(light[0], light[1], k / (points.length - 1)) : light,
        put = side => vertex(p, [0, 1, 0], own, { tint, part, light: shone, off: [side * w, 0], stalk: true }),
        l = put(-1),
        r = w > 0 ? put(1) : l;
      if (k) {
        if (left !== right) triangle(left, right, r);
        if (l !== r) triangle(left, r, l);
      }
      left = l;
      right = r;
    });
  }

  /**
   * A leaf or petal as it is: `at` its foot, `way` the way it points, `up` the way its face looks, `length`, `width` (its
   * half-width), `lengths` the pieces it is bent in (1: a lozenge of two triangles), `droop` how far its tip falls toward the
   * ground as a share of its length, `fold` how far its edges lift off its midrib as a share of its width, `widest` where along
   * it it is broadest. `outward`: a direction its light is blended toward by `soft`, for a leaf in a crown. `slack`: as a blade's.
   */
  function leaf({
    at,
    way,
    up = [0, 1, 0],
    length,
    width,
    lengths = 1,
    droop = 0,
    fold = 0,
    widest = 0.45,
    colour,
    tipColour = colour,
    tint,
    part = newPart(),
    light,
    outward = null,
    soft = 0.6,
    slack = 1,
  }) {
    const along = unit(way),
      side = unit(cross(up, along)),
      face = unit(cross(along, side)),
      n = outward ? unit([0, 1, 2].map(i => face[i] * (1 - soft) + outward[i] * soft)) : face,
      point = t => {
        const p = moved(at, along, length * t);
        p[1] -= droop * length * t * t;
        return p;
      },
      hueAt = t => [0, 1, 2].map(i => lerp(colour[i], tipColour[i], t)),
      put = (p, t) => vertex(p, n, hueAt(t), { tint, part, light, loose: LEAF_LOOSE * slack * length * t }),
      edges = t => {
        const p = point(t),
          w = width * (t < widest ? Math.sqrt(t / widest) : Math.sqrt(Math.max(0, 1 - ((t - widest) / (1 - widest)) ** 1.6)));
        return [-1, 1].map(s =>
          put(
            [0, 1, 2].map(i => p[i] + side[i] * s * w + face[i] * fold * w),
            t,
          ),
        );
      },
      foot = put(point(0), 0);
    let last = null;
    for (let k = 1; k <= lengths; k++) {
      const now = edges(lengths === 1 ? widest : widest * 0.7 + ((k - 1) / lengths) * (1 - widest * 0.4));
      if (last) {
        triangle(last[0], last[1], now[1]);
        triangle(last[0], now[1], now[0]);
      } else triangle(foot, now[1], now[0]);
      last = now;
    }
    const tip = put(point(1), 1);
    triangle(last[0], last[1], tip);
    return tip;
  }

  /**
   * A leaf cut into three points, as ivy's and the vine's: four triangles spread from its foot. `length` to its middle point,
   * `width` to a side one's (half across), `notch` how deep the cuts between go (0: none), `fold` how far its edges lift.
   */
  function lobedLeaf({
    at,
    way,
    up = [0, 1, 0],
    length,
    width,
    notch = 0.45,
    fold = 0,
    colour,
    tipColour = colour,
    tint,
    part = newPart(),
    light,
    outward = null,
    soft = 0.6,
  }) {
    const along = unit(way),
      side = unit(cross(up, along)),
      face = unit(cross(along, side)),
      n = outward ? unit([0, 1, 2].map(i => face[i] * (1 - soft) + outward[i] * soft)) : face,
      put = (far, across, own) =>
        vertex(
          [0, 1, 2].map(i => at[i] + along[i] * length * far + side[i] * width * across + face[i] * fold * width * Math.abs(across)),
          n,
          own,
          { tint, part, light, loose: LEAF_LOOSE * length * far },
        ),
      foot = put(0, 0, colour),
      tip = put(1, 0, tipColour);
    for (const s of [-1, 1]) {
      const lobe = put(0.36, s, tipColour),
        cut = put(0.62 - 0.12 * notch, s * (0.72 - 0.62 * notch), colour);
      triangle(foot, s > 0 ? lobe : cut, s > 0 ? cut : lobe);
      triangle(foot, s > 0 ? cut : tip, s > 0 ? tip : cut);
    }
    return tip;
  }

  /** Wood: a round limb of `sides` faces from `from` to `to`, `thick` and `endThick` metres thick at its ends (half across). */
  function tube(from, to, thick, endThick, { sides = 3, colour, endColour = colour, tint = 0, part = newPart(), light, endLight = light }) {
    const along = unit([to[0] - from[0], to[1] - from[1], to[2] - from[2]]),
      side = unit(Math.abs(along[1]) < 0.95 ? cross([0, 1, 0], along) : cross([1, 0, 0], along)),
      over = cross(along, side),
      ring = (p, r, own, shone) =>
        Array.from({ length: sides }, (_, k) => {
          const a = (k / sides) * Math.PI * 2,
            n = [0, 1, 2].map(i => side[i] * Math.cos(a) + over[i] * Math.sin(a));
          return vertex(moved(p, n, r), n, own, { tint, part, light: shone });
        }),
      a = ring(from, thick, colour, light),
      b = endThick > 0 ? ring(to, endThick, endColour, endLight) : [vertex(to, along, endColour, { tint, part, light: endLight })];
    for (let k = 0; k < sides; k++) {
      const next = (k + 1) % sides;
      if (endThick > 0) {
        triangle(a[k], a[next], b[next]);
        triangle(a[k], b[next], b[k]);
      } else triangle(a[k], a[next], b[0]);
    }
  }

  /**
   * A flower's head: `petals` leaves of `length` and `width` round `at`, facing `up`, lifted by `cup` radians off the flat, about
   * a heart of `heart` metres across its half; `tint`: how much of the petals' colour the plant's place tints.
   */
  function floret({
    at,
    up,
    petals,
    length,
    width,
    cup = 0,
    heart = 0,
    colour,
    tipColour,
    heartColour,
    turn = 0,
    lengths = 1,
    widest = 0.6,
    droop = 0,
    tint = 0,
    light = 0.9,
  }) {
    const side = unit(Math.abs(up[1]) < 0.95 ? cross([0, 1, 0], up) : cross([1, 0, 0], up)),
      over = cross(up, side),
      part = newPart(),
      ways = n => a => [0, 1, 2].map(i => (side[i] * Math.cos(a) + over[i] * Math.sin(a)) * Math.cos(n) + up[i] * Math.sin(n));
    for (let k = 0; k < petals; k++) {
      const way = ways(cup)(turn + (k / petals) * Math.PI * 2);
      leaf({
        at: moved(at, way, heart * 0.6),
        way,
        up,
        length,
        width,
        lengths,
        widest,
        droop,
        colour,
        tipColour,
        tint,
        part,
        light,
        outward: up,
        soft: 0.5,
        slack: PETAL_SLACK,
      });
    }
    if (heart > 0) {
      const middle = vertex(moved(at, up, heart * 0.5), up, heartColour, { tint: 0, part, light }),
        rim = Array.from({ length: 5 }, (_, k) =>
          vertex(
            moved(at, ways(0.1)((k / 5) * Math.PI * 2), heart),
            up,
            heartColour.map(v => v * 0.7),
            { tint: 0, part, light },
          ),
        );
      for (let k = 0; k < 5; k++) triangle(middle, rim[k], rim[(k + 1) % 5]);
    }
  }

  function geometry(tall = top) {
    const count = position.length / 3,
      colours = new Uint8Array(count * 4),
      plants = new Float32Array(count * 4),
      made = new THREE.BufferGeometry();
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) colours[i * 4 + k] = Math.round(Math.sqrt(clamp(hue[i * 4 + k], 0, 1)) * 255);
      colours[i * 4 + 3] = Math.round(clamp(hue[i * 4 + 3], 0, 1) * 255);
      const light = plant[i * 5 + 3],
        lit = light === undefined || Number.isNaN(light) ? position[i * 3 + 1] / tall : light;
      plants[i * 4] = plant[i * 5];
      plants[i * 4 + 1] = plant[i * 5 + 1];
      plants[i * 4 + 2] = plant[i * 5 + 2] + clamp(lit, 0, MOST_LIGHT);
      plants[i * 4 + 3] = plant[i * 5 + 4];
    }
    made.setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), 3));
    made.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normal), 3));
    made.setAttribute('color', new THREE.BufferAttribute(colours, 4, true));
    made.setAttribute('aPlant', new THREE.BufferAttribute(plants, 4));
    // what a patch gives each plant of its own (`rendering/plants/plant-material.js`): for one planted by itself, full grown and never fading
    made.setAttribute('aGrow', new THREE.InstancedBufferAttribute(new Float32Array([0, 1, 1, 0]), 4, false, SHARED_BY_ALL));
    made.setAttribute('aReach', new THREE.InstancedBufferAttribute(new Float32Array(2), 2, false, SHARED_BY_ALL));
    made.setIndex(new THREE.BufferAttribute(count > 65535 ? new Uint32Array(index) : new Uint16Array(index), 1));
    made.computeBoundingSphere();
    made.computeBoundingBox();
    return made;
  }
  return { blade, floret, geometry, leaf, lobedLeaf, newPart, stalk, triangle, triangles: () => index.length / 3, tube, vertex };
}

/**
 * A plant's geometry with its blades and stalks given their widths, for a kit that draws it with another material: a stalk
 * becomes a flat strip facing z.
 * @param {THREE.BufferGeometry} geometry - Made by {@link createPlantShape}.
 * @param {{ coloured?: boolean }} [options] - `coloured`: keep each part's colour, shaded from the foot up, as a linear RGB `color`.
 * @returns {THREE.BufferGeometry} With `position` and `normal` (and `color`), not indexed.
 */
export function broadened(geometry, { coloured = false } = {}) {
  const whole = geometry.clone();
  for (const name of ['aGrow', 'aReach']) whole.deleteAttribute(name);
  const made = whole.toNonIndexed(),
    { position, aPlant, color } = made.attributes,
    lit = new Float32Array(coloured ? position.count * 3 : 0);
  for (let i = 0; i < position.count; i++) {
    position.setX(i, position.getX(i) + aPlant.getX(i));
    if (aPlant.getW(i) > 0) position.setZ(i, position.getZ(i) + aPlant.getY(i));
    if (coloured) {
      const light = lerp(FOOT_LIGHT, 1.2, aPlant.getZ(i) % 1);
      for (let k = 0; k < 3; k++) lit[i * 3 + k] = color.getComponent(i, k) ** 2 * light;
    }
  }
  for (const name of Object.keys(made.attributes)) if (name !== 'position' && name !== 'normal') made.deleteAttribute(name);
  if (coloured) made.setAttribute('color', new THREE.BufferAttribute(lit, 3));
  return made;
}

/**
 * A place within a tuft, where one of its stalks stands.
 *
 * @param {() => number} rng Draws from 0 to 1.
 * @param {number} spread Metres from its middle.
 * @returns {number[]} `[x, 0, z]` from there.
 */
export function stalkFoot(rng, spread) {
  const angle = rng() * TAU,
    reach = Math.sqrt(rng()) * spread;
  return [Math.cos(angle) * reach, 0, Math.sin(angle) * reach];
}
