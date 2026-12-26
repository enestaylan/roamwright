/**
 * An arch of bones that twist together as they climb and meet at its crown, heaped at its feet: a gate of the dead, a hall of tusks, a bridge's
 * end in a charnel land. Its bones go into a sink one by one, so that a world draws them as copies (`createRemains`) or into one mesh.
 * `archLine` says where along it a thing stands: a face that looks out of it, a lamp, a hanging; `archSeat` how a thing lies on it: a body, a vine.
 *
 * ```js
 * import { archLine, buildBoneArch } from 'roamwright/geometry/props/bone-arch.js';
 * import { createRemains } from 'roamwright/geometry/props/remains.js';
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 *
 * const bones = createRemains(), shape = { radius: 2.5, spring: 3.7 };
 * buildBoneArch(bones, { ...shape, random: mulberry32(7) });
 * const { long, at } = archLine(shape), crown = at(long / 2, 0.6, 0); // [x, y, z] metres
 * ```
 *
 * @level whole
 * @need an arch or a gate of bones, bundles of them twisted round one another
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { GeometryBuilder } from '../builder/builder.js';
import { C, TRS } from '../builder/primitives.js';
import { stoneShape } from '../stones/stones.js';
import { longBone } from './skeleton-parts.js';

const BONES = 3; // shapes of bone
let shapes;
// A bone one metre long about the origin, along x, by how it bends; and the lumps between them.
function boneShapes() {
  if (shapes) return shapes;
  const bone = (seed, knobs, thick, bends) => {
    const into = new GeometryBuilder();
    longBone(into, { long: 1, thick, knobs, bends, bones: 0xffffff, seed, detail: 1 });
    const geometry = into.build();
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    return geometry.translate(0, -(min.y + max.y) / 2, 0);
  };
  shapes = {
    long: Array.from({ length: BONES }, (_, i) => bone(11 + i * 7, 1.7, 0.16, 0.05 * i)),
    short: bone(5, 1.35, 0.5, 0),
    lump: stoneShape('boulder', { seed: 41, family: 3, stands: 0 }),
  };
  return shapes;
}

/**
 * The line an arch runs along: up its left side, over its crown and down its right.
 *
 * @param {{ radius?: number, spring?: number }} [shape] Metres: half its opening, and how high its sides stand straight.
 * @returns {{ long: number, at: (s: number, out?: number, depth?: number) => number[] }} How long it is, and the place `s` metres along it,
 *   `out` metres outside the line and `depth` towards +z.
 */
export function archLine({ radius = 2.5, spring = 3.7 } = {}) {
  const half = spring + (Math.PI * radius) / 2;
  return {
    long: 2 * half,
    at(s, out = 0, depth = 0) {
      const up = Math.min(s, 2 * half - s),
        angle = Math.max(0, up - spring) / radius,
        r = radius + out;
      return [(s < half ? -1 : 1) * r * Math.cos(angle), Math.min(up, spring) + r * Math.sin(angle), depth];
    },
  };
}

/**
 * Where a thing lies on the skin of an arch: a body, a vine, a carving. Its y runs along the arch, its z looks out of it.
 *
 * @param {{ radius?: number, spring?: number }} shape The arch's, as `archLine` takes it.
 * @param {object} spot
 * @param {number} spot.s Metres along it from its left foot.
 * @param {number} [spot.around=0] Which side of it: radians, 0 on its outer edge, a quarter turn toward +z.
 * @param {number} [spot.out=0.6] How far from the arch's middle line, metres.
 * @param {number} [spot.askew=0] How far it is turned aside in the skin, radians: a half turn lies head down.
 * @returns {Matrix4}
 */
export function archSeat(shape, { s, around = 0, out = 0.6, askew = 0 }) {
  const { at } = archLine(shape),
    middle = new Vector3(...at(s)),
    place = new Vector3(...at(s, out * Math.cos(around), out * Math.sin(around))),
    outward = place.clone().sub(middle).normalize(),
    along = new Vector3(...at(s + 0.05)).sub(new Vector3(...at(s - 0.05)));
  along.addScaledVector(outward, -along.dot(outward)).normalize().applyAxisAngle(outward, askew);
  return new Matrix4().makeBasis(along.clone().cross(outward), along, outward).setPosition(place);
}

/**
 * Builds it, its opening along x, its feet on y 0.
 *
 * @param {{ add: Function }} sink Where its pieces go: a builder, or `createRemains`.
 * @param {object} options
 * @param {number} [options.radius=2.5] Half its opening, metres.
 * @param {number} [options.spring=3.7] How high its sides stand before they bend.
 * @param {number} [options.thick=1.2] How thick it is, metres.
 * @param {number} [options.strands=19] Lines of bones that twist round it, `turns` radians in a metre.
 * @param {number} [options.turns=0.81]
 * @param {number} [options.bone=0.68] How long a bone in them is, metres.
 * @param {number} [options.packed=20] Lumps and short bones to a metre that fill it.
 * @param {number} [options.heap=59] Loose bones about each foot.
 * @param {(x: number, z: number) => number} [options.groundAt] The ground they lie on, by place; level if not said.
 * @param {number[]} [options.tones=[0xc8b9a1, 0x978876]] Of the bones, sRGB hex, the first two in three.
 * @param {number} [options.dark=0x6f6064] Of what is between them.
 * @param {() => number} options.random
 */
export function buildBoneArch(
  sink,
  {
    radius = 2.5,
    spring = 3.7,
    thick = 1.2,
    strands = 19,
    turns = 0.81,
    bone = 0.68,
    packed = 20,
    heap = 59,
    groundAt = () => 0,
    tones = [0xc8b9a1, 0x978876],
    dark = 0x6f6064,
    random,
  },
) {
  const { long, short, lump } = boneShapes(),
    { long: length, at } = archLine({ radius, spring }),
    round = thick / 2,
    [from, to, side, up] = Array.from({ length: 4 }, () => new Vector3()),
    frame = new Matrix4(),
    tone = i => C(tones[i % 3 ? 0 : 1], 0.29, random),
    lay = (start, end, girth, color, i) => {
      to.set(...end).sub(from.set(...start));
      const far = to.length();
      to.divideScalar(far);
      side.crossVectors(to, up.set(Math.sin(i), Math.cos(i), 0.3)).normalize();
      up.crossVectors(side, to);
      frame.makeBasis(to.multiplyScalar(far * 1.06), up.multiplyScalar(girth / 0.16), side.multiplyScalar(girth / 0.16));
      frame.setPosition(...start.map((value, k) => (value + end[k]) / 2));
      sink.add(long[i % BONES], color, frame);
    };
  for (let i = 0; i < packed * length; i++) {
    const s = ((i + random()) / (packed * length)) * length,
      a = i * 2.4,
      off = round * (i % 3 ? 0.58 : 0),
      size = round * lerp(0.8, 1.2, random()),
      [x, y, z] = at(s, off * Math.cos(a), off * Math.sin(a));
    if (i % 3)
      sink.add(short, tone(i), TRS(x, y, z, size * 0.9, size * 0.8, size * 0.8, random() * TAU, random() * TAU, random() * TAU)); // packed between the strands
    else sink.add(lump, C(dark, 0.18, random), TRS(x, y, z, round * 1.25, round * 1.5, round * 1.3, random() * TAU, random(), random()));
  }
  for (let i = 0; i < strands; i++) {
    const phase = (i * TAU) / strands,
      girth = round * (i % 3 ? 0.17 : 0.28),
      steps = Math.round(length / bone),
      out = round * lerp(0.9, 1.08, random());
    let last;
    for (let j = 0; j <= steps; j++) {
      const s = -0.15 + (Math.max(0, j - (j < steps ? (i % 4) / 4 : 0)) / steps) * (length + 0.3), // no two beside each other end at one height
        a = phase + s * turns + 0.41 * Math.sin(s * 1.74 + phase),
        r = out + random() * 0.13 * round,
        spot = at(s, r * Math.cos(a), r * Math.sin(a));
      if (last) lay(last, spot, girth, tone(i), i + j);
      last = spot;
    }
  }
  for (const hand of [-1, 1])
    for (let i = 0; i < heap; i++) {
      const a = TAU * random(),
        far = round * lerp(1.17, 2.7, random() ** 2),
        [u, v] = [hand * radius + far * Math.cos(a), far * Math.sin(a)],
        near = round * 0.82;
      lay(
        [hand * radius + near * Math.cos(a), random() * round, near * Math.sin(a)],
        [u, groundAt(u, v) + 0.03, v],
        lerp(0.05, 0.14, random()),
        tone(i),
        i,
      );
    }
}
