// A palm as a shape to instance, near and far: a ringed trunk, the stubs of old fronds and a head of arching fronds. Worker-safe.
import * as THREE from 'three';
import { TAU } from '../math/scalar.js';
import { GB } from './builder.js';
import { indexParts } from './index-parts.js';
import { C, TRS, stick } from './primitives.js';

// The unit shapes a palm is made of, made once on first use and shared by every palm: a length of trunk (open, tapering), a
// stub of an old frond (a four-sided cone) and a cluster of fruit.
let unitShapes = null;
const shapes = () =>
  (unitShapes ??= {
    stub: new THREE.ConeGeometry(0.5, 1, 4, 1, true).translate(0, 0.5, 0),
    trunk: new THREE.CylinderGeometry(0.34, 0.5, 1, 6, 1, true).translate(0, 0.5, 0),
    fruit: new THREE.IcosahedronGeometry(0.5, 0),
  });

/**
 * The date palm: the default form of {@link palmParts}. An 8 m trunk with a slight lean in seven rings of alternating brown,
 * eight stubs of old fronds under the crown, seventeen fronds in three tiers (the standing heart, the spreading middle and the
 * oldest, hanging lowest and yellowing) and a cluster of dates. Colours are sRGB hex, each varied by its `jitter`; a tier's
 * `rise` (radians up from level at the crown), `bend` (radians it turns down along its length) and `length` (metres) are each
 * the least, a share of the stream's draw added (`riseJitter` either way, `bendJitter`, `lengthJitter`).
 */
export const DATE_PALM = Object.freeze({
  height: 8,
  lean: 0.09,
  rings: 7,
  trunkRadius: 0.42,
  ringTaper: 0.02, // metres a ring is narrower than the one under it
  trunkColors: [0x5a4a38, 0x6a5a44],
  trunkJitter: 0.08,
  stubs: 8,
  stubColor: 0x7a6444,
  stubJitter: 0.12,
  fronds: 17,
  tiers: [
    { rise: 1.15, bend: 1.5, length: 3.1, color: 0x60782f },
    { rise: 0.6, bend: 1.9, length: 4.1, color: 0x566a30 },
    { rise: 0.1, bend: 1.6, length: 3.8, color: 0x7c7c40 },
  ],
  riseJitter: 0.3,
  bendJitter: 0.4,
  lengthJitter: 0.6,
  frondJitter: 0.1,
  fruitColor: 0x8a6a34,
  fruitJitter: 0.1,
  farFrond: [3, 1.4], // a far palm's frond: its lengths, and how many times a near one's width
});

// One frond of a palm into the builder: a spine that rises from the crown at `rise` radians, bends over and hangs, with a blade
// of leaflets falling away on either side of it, widest a third of the way out and running to a point; in `lengths` lengths,
// each `wide` times its width.
function palmFrond(builder, top, yaw, rise, bend, length, color, lengths = 6, wide = 1, pinnate = false) {
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    station = [];
  let out = 0.15,
    up = 0;
  for (let i = 0; i <= lengths; i++) {
    const t = i / lengths,
      w = wide * 0.62 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.9)) ** 0.7,
      a = rise - bend * t;
    station.push({ out, up, w, shade: 0.72 + 0.4 * t });
    out += (Math.cos(a) * length) / lengths;
    up += (Math.sin(a) * length) / lengths;
  }
  const P = (q, side) => [
    top[0] + cy * q.out - sy * side * q.w,
    top[1] + q.up - Math.abs(side) * q.w * 0.5,
    top[2] + sy * q.out + cy * side * q.w,
  ];
  for (let i = 0; i < lengths; i++)
    for (const side of [-1, 1]) {
      if (pinnate) {
        // A narrow blade sweeps towards the following station. The open wedges between blades admit light.
        const base = station[i],
          next = station[i + 1],
          tip = station[Math.min(i + 2, lengths)];
        const root = P(base, 0),
          edge = P(tip, side),
          end = P(next, 0);
        const blade = side < 0 ? [root, end, edge] : [root, edge, end];
        for (const point of blade) {
          const shade = point === edge ? tip.shade * 1.12 : base.shade * 0.9;
          builder.raw(...point, 0, 1, 0, color[0] * shade, color[1] * shade, color[2] * shade);
        }
        continue;
      }
      const p = station[i],
        q = station[i + 1],
        quad = [P(p, 0), P(p, side), P(q, side), P(p, 0), P(q, side), P(q, 0)];
      for (let k = 0; k < 6; k++) {
        const shade = k === 0 || k === 1 || k === 3 ? p.shade : q.shade;
        builder.raw(quad[k][0], quad[k][1], quad[k][2], 0, 1, 0, color[0] * shade, color[1] * shade, color[2] * shade);
      }
    }
}

/**
 * Adds a fallen pinnate frond centred on the builder's ground origin, its midrib pointing along local +z.
 * Each pair of dry leaflets folds out from the raised rib and tapers back towards the tip.
 * @param {GB} builder - Static vertex-colour batch in the leaf's frame.
 * @param {number} length - Length of the leaf in metres.
 * @param {number} halfWidth - Greatest distance of a leaflet tip from the midrib, in metres.
 * @param {number[]} color - Linear RGB of the dry leaf.
 */
export function fallenPalmFrond(builder, length, halfWidth, color) {
  const pairs = 15;
  const station = t => {
    const spread = Math.sin(Math.PI * (0.045 + t * 0.955)) ** 0.8;
    return { x: halfWidth * 0.15 * Math.sin(t * Math.PI * 1.4), y: 0.035 + spread * 0.08, z: (t - 0.5) * length, spread };
  };
  const vertex = (x, y, z, shade) => builder.raw(x, y, z, 0, 1, 0, color[0] * shade, color[1] * shade, color[2] * shade);
  let base = station(0);
  for (let i = 0; i < pairs; i++) {
    const t = i / pairs,
      next = station((i + 1) / pairs);
    const rib = 0.003 + 0.009 * (1 - t),
      tipRib = rib - 0.009 / pairs;
    // A pale continuous midrib holds the blades even where a pair has torn away.
    vertex(base.x - rib, base.y, base.z, 1.3);
    vertex(next.x - tipRib, next.y, next.z, 1.3);
    vertex(next.x + tipRib, next.y, next.z, 1.1);
    vertex(base.x - rib, base.y, base.z, 1.3);
    vertex(next.x + tipRib, next.y, next.z, 1.1);
    vertex(base.x + rib, base.y, base.z, 1.1);
    for (const side of [-1, 1]) {
      const curl = 0.83 + 0.17 * Math.sin(i * 3.7 + side * length);
      const tip = [base.x + side * halfWidth * base.spread * curl, 0.025 + 0.045 * curl, base.z + length * 0.18 * base.spread];
      vertex(base.x, base.y, base.z, 0.96);
      if (side < 0) vertex(...tip, 0.7 + 0.2 * curl);
      vertex(base.x + (next.x - base.x) * 0.74, base.y + (next.y - base.y) * 0.74, base.z + (next.z - base.z) * 0.74, 1.04);
      if (side > 0) vertex(...tip, 0.85 + 0.15 * curl);
    }
    base = next;
  }
}

/**
 * A palm's indexed parts (position, normal, colour, index), its foot at the origin and its lean towards +x. Near: the ringed
 * trunk, the stubs, every frond in six lengths and the fruit (544 triangles for the date palm). Far, where a ring of the trunk and
 * a leaflet are thinner than a pixel: the trunk in one length and every other frond in `farFrond` lengths and that much wider, so
 * the crown's outline holds (120). The same stream gives the same palm near and far.
 * @param {() => number} random - The stream it is grown from (`mulberry32`).
 * @param {object} [options]
 * @param {boolean} [options.pinnate=false] - Separate near leaflets for a crown seen overhead, at the same triangle count.
 * @param {boolean} [options.far=false] - The far version.
 * @param {boolean} [options.compact=true] - Colours as bytes, as a card takes them; in floats (to read on the page, as an
 *   impostor atlas does) when false.
 * @param {typeof DATE_PALM} [options.form=DATE_PALM] - The palm's form.
 * @returns {object} The builder's parts, indexed.
 */
export function palmParts(random, { far = false, compact = true, form = DATE_PALM, pinnate = false } = {}) {
  const { trunk, stub, fruit } = shapes(),
    b = new GB(),
    h = form.height,
    lean = form.lean,
    rings = far ? 1 : form.rings;
  for (let k = 0; k < rings; k++)
    b.add(
      trunk,
      C(form.trunkColors[k % 2], form.trunkJitter, random),
      TRS(
        (Math.sin(lean) * (k * h)) / rings,
        (k * h) / rings,
        0,
        form.trunkRadius - k * form.ringTaper,
        h / rings + 0.04, // each ring a little longer than its share, so the rings overlap
        form.trunkRadius - k * form.ringTaper,
        0,
        0,
        -lean,
      ),
    );
  const top = [Math.sin(lean) * h, h, 0];
  for (let k = 0; k < (far ? 0 : form.stubs); k++) {
    const a = (k / form.stubs) * TAU;
    stick(
      b,
      [top[0], top[1] - 0.5, top[2]],
      [top[0] + Math.cos(a) * 0.5, top[1] - 0.1, top[2] + Math.sin(a) * 0.5],
      0.14,
      C(form.stubColor, form.stubJitter, random),
      stub,
    );
  }
  const tiers = form.tiers.length;
  for (let k = 0; k < form.fronds; k++) {
    const tier = form.tiers[k % tiers], // the first the standing heart, the last the oldest, hanging lowest
      yaw = (k / form.fronds) * TAU * tiers + random() * 0.5,
      rise = tier.rise + (random() - 0.5) * form.riseJitter,
      bend = tier.bend + random() * form.bendJitter,
      length = tier.length + random() * form.lengthJitter,
      color = C(tier.color, form.frondJitter, random);
    if (!far) palmFrond(b, top, yaw, rise, bend, length, color, pinnate ? 12 : 6, 1, pinnate);
    else if (k % 2 === 0) palmFrond(b, top, yaw, rise, bend, length, color, ...form.farFrond);
  }
  if (!far) b.add(fruit, C(form.fruitColor, form.fruitJitter, random), TRS(top[0] + 0.3, top[1] - 0.55, top[2] + 0.2, 0.5, 0.9, 0.5));
  return indexParts(b.parts(compact));
}
