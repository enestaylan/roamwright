/**
 * A chain round somebody's neck with a pendant on it (geometry/people/pendant-part.js). It lies on their own skin whatever they wear, over the shoulders beside the neck and
 * down the breast to a point, and bends with them; an open collar shows it and a shut one hides it.
 *
 * People have one by the word `pendant` of their look (figure-body.js):
 *
 * ```js
 * import { createPerson } from 'roamwright/rendering/people/person.js';
 *
 * createPerson({ person: {}, bare: true, pendant: { form: 'eagle', falls: 0.06 } }); // on the breastbone
 * createPerson({ person: {}, fem: true, pendant: { form: 'drop', high: 0.014, metal: 0xc9a13b, falls: 0.02, chain: { thick: 0.0009 } } }); // small, of gold, close to the throat
 * createPerson({ person: {}, pendant: { form: 'sun', high: 0.05, falls: 0.13, chain: { thick: 0.004, pitch: 0.007, metal: 0x4a4844 } } }); // large, on a coarse iron chain
 * ```
 *
 * @level part
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { cross, unit } from '../../math/numbers/vectors.js';
import { KIND, garmentTag } from '../bodies/garment-tags.js';
import { C } from '../builder/primitives.js';
import { chainAlong, linkShape } from '../shapes/chain-links.js';
import { armShare, shares } from './body-build.js';
import { pendant } from './pendant-part.js';
import { skinFollows } from './person-flesh.js';

const PIT = 1.452, // the height of the pit of the throat, metres of a body 1.8 m tall,
  NAPE = 1.525, // and of the nape's foot, where a chain lies behind
  SIDE = [0.07, 1.5], // where it passes over the shoulder beside the neck: how far out, and about how high
  LOWEST = 1.1, // the skin it may lie on ends here,
  HIGHEST = 1.6, // and there
  SKINS = 0.012, // how far apart the flesh of the neck and the body's own under it may be
  DEEP = 0.16, // how far out from within the body its skin is looked for, metres
  HALF = 28, // places on each half of the line
  EVENED = 6; // how often the line is evened, as a chain is drawn straight by its own weight

/**
 * The triangles of skin a chain can lie on, each as three points, with the place on the sculpted body it came from.
 * @param {{ net: { at: ArrayLike<number>, index: ArrayLike<number> }, build: object, neck?: { position: ArrayLike<number>, corners: ArrayLike<number> } }} skin As `addNeckChain` takes it.
 * @returns {Array<{ points: number[][], base: number[], middle: number[], reach: number }>} Also the middle of each, and the square of how far from it one may stand and still find it.
 */
function skinNear({ net, build, neck }) {
  const { fem } = build,
    near = [],
    of = (list, i) => [list[i * 3], list[i * 3 + 1], list[i * 3 + 2]],
    kept = new Map(),
    base = [],
    bones = [];
  for (let i = 0; i < net.at.length / 3; i++) {
    const [x, y, z] = of(net.at, i);
    if (y < LOWEST - 0.05 || y > HIGHEST + 0.05 || armShare(x, y, fem) > 0.5) continue;
    kept.set(i, bones.length);
    base.push(x, y, z);
    bones.push(shares(x, y, fem, true));
  }
  // from the sculpted pose straight to the bound one, as the skin itself goes (person-flesh.js)
  const at = build.hung(build.stood(build.shaped(base, true), bones), bones),
    add = (points, from) => {
      if (!points.every(([, y]) => y > LOWEST && y < HIGHEST)) return;
      const middle = [0, 1, 2].map(k => (points[0][k] + points[1][k] + points[2][k]) / 3),
        round = Math.max(...points.map(p => Math.hypot(...p.map((v, k) => v - middle[k]))));
      near.push({ points, base: from, middle, reach: (DEEP + round * 1.01) ** 2 });
    };
  for (let t = 0; t < net.index.length; t += 3) {
    const three = [0, 1, 2].map(k => kept.get(net.index[t + k]));
    if (three.some(i => i === undefined)) continue;
    add(three.map(i => of(at, i)), of(base, three[0])); // prettier-ignore
  }
  if (neck)
    for (let t = 0; t < neck.corners.length; t += 3) {
      const three = [0, 1, 2].map(k => of(neck.position, neck.corners[t + k]));
      if (Math.abs(three[0][0]) < 0.12) add(three, three[0]);
    }
  return near;
}

// How far out along a way from a place within the body its skin is, with its triangle; null where there is none. Where the neck's own
// flesh lies over the body's it is the upper of the two, and never what is met further on: a jaw, an ear.
function outermost(near, [fx, fy, fz], [wx, wy, wz]) {
  const met = [];
  for (const triangle of near) {
    const { middle, reach } = triangle;
    if ((middle[0] - fx) ** 2 + (middle[1] - fy) ** 2 + (middle[2] - fz) ** 2 > reach) continue;
    const [[ax, ay, az], [bx, by, bz], [cx, cy, cz]] = triangle.points,
      [ex, ey, ez] = [bx - ax, by - ay, bz - az],
      [gx, gy, gz] = [cx - ax, cy - ay, cz - az],
      px = wy * gz - wz * gy,
      py = wz * gx - wx * gz,
      pz = wx * gy - wy * gx,
      det = ex * px + ey * py + ez * pz;
    if (Math.abs(det) < 1e-12) continue;
    const [sx, sy, sz] = [fx - ax, fy - ay, fz - az],
      u = (sx * px + sy * py + sz * pz) / det;
    if (u < -0.001 || u > 1.001) continue;
    const qx = sy * ez - sz * ey,
      qy = sz * ex - sx * ez,
      qz = sx * ey - sy * ex,
      v = (wx * qx + wy * qy + wz * qz) / det,
      t = (gx * qx + gy * qy + gz * qz) / det;
    if (v < -0.001 || u + v > 1.001 || t < 0 || t > DEEP) continue;
    met.push({ far: t, base: triangle.base });
  }
  if (!met.length) return null;
  const first = Math.min(...met.map(({ far }) => far));
  return met.reduce((best, hit) => (hit.far <= first + SKINS && (!best || hit.far > best.far) ? hit : best), null);
}

// From where within the body the skin is looked for, and which way: forward at the pendant, up beside the neck, and back at the nape.
function lookFrom(t, side, low) {
  const before = Math.min(1, t * 2),
    behind = Math.max(0, t * 2 - 1),
    turn = sstep(0.62, 1, before) * (Math.PI / 2) + behind * (Math.PI / 2) * 0.9,
    out = SIDE[0] * (t < 0.5 ? before : Math.cos((behind * Math.PI) / 2));
  return {
    from: [side * out, lerp(lerp(low, SIDE[1], before) - 0.05 * Math.sin(turn), NAPE, behind ** 2), lerp(0, -0.035, before)],
    way: unit([side * 0.25 * Math.sin(turn) * (1 - behind), Math.sin(turn), Math.cos(turn)]),
  };
}

/**
 * The line a chain lies in, from the pendant round the neck and back to it.
 *
 * @param {ReturnType<typeof skinNear>} near The skin.
 * @param {number} low How high the pendant hangs, metres.
 * @param {number} off How far the chain's middle is from the skin.
 * @returns {{ at: number[], base: number[] }[]} The places, the first and the last the same.
 */
function lineOn(near, low, off) {
  const half = side =>
      Array.from({ length: HALF + 1 }, (_, i) => lookFrom(i / HALF, side, low)).map(({ from, way }) => {
        const hit = outermost(near, from, way);
        return hit && { at: from.map((v, k) => v + way[k] * (hit.far + off)), base: hit.base, from, way };
      }),
    ring = [...half(1), ...half(-1).reverse().slice(1)].filter(Boolean);
  for (let round = 0; round < EVENED; round++) {
    const was = ring.map(({ at }) => at);
    ring.forEach((place, i) => {
      if (!i || i === ring.length - 1) return;
      const even = was[i].map((v, k) => (v * 2 + was[i - 1][k] + was[i + 1][k]) / 4),
        inside = place.from.reduce((sum, v, k) => sum + (even[k] - v) * place.way[k], 0),
        // it may stand off a hollow, and never sinks into the skin
        hit = outermost(near, even.map((v, k) => v - inside * place.way[k]), place.way); // prettier-ignore
      place.at = hit && hit.far + off > inside ? even.map((v, k) => v + place.way[k] * (hit.far + off - inside)) : even;
    });
  }
  return ring;
}

/**
 * Lays one on somebody.
 *
 * @param {import('../builder/builder.js').GeometryBuilder} body The builder of their body.
 * @param {object} skin What it lies on.
 * @param {{ at: ArrayLike<number>, index: ArrayLike<number> }} skin.net The sculpted body (garment-fit.js, the wearer's `net`).
 * @param {object} skin.build Their build (body-build.js).
 * @param {{ position: ArrayLike<number>, corners: ArrayLike<number> }} [skin.neck] The flesh of a head and its neck (flesh-mesh.js), which lies over the body's.
 * @param {object} told What the part `pendant` takes, and:
 * @param {number} [told.falls=0.03] How far under the pit of the throat the pendant hangs, metres of a body 1.8 m tall.
 * @param {{ thick?: number, pitch?: number, metal?: number }} [told.chain] The breadth of the chain, metres, 0.0015 if not told; from one link to the next; and its metal, the pendant's own
 *   if not told. Null for a pendant on no chain.
 * @returns {{ line: number[][], seat: Matrix4 } | null} Where the chain runs and where the pendant hangs; null where there was no skin to lie on.
 */
export function addNeckChain(body, { net, build, neck }, { falls = 0.03, chain = {}, ...own }) {
  const near = skinNear({ net, build, neck }),
    { metal = 0xb4b7bb, high = 0.028, deep = 0.005 } = own,
    { thick = 0.0015, pitch = thick * 1.2, metal: links = metal } = chain ?? {},
    low = PIT - falls,
    ring = lineOn(near, low, thick / 2),
    before = body.tv;
  if (ring.length < HALF) return null;
  const follows = ({ at, base }) => skinFollows(at, () => shares(base[0], base[1], build.fem, true)),
    // the pendant lies along the skin under its loop
    foot = outermost(near, [0, low - high, 0], [0, 0, 1]),
    top = ring[0].at,
    up = unit([0, high, foot ? Math.min(0, top[2] - foot.far) : 0]),
    out = unit(cross([1, 0, 0], up)),
    seat = new Matrix4().makeBasis(new Vector3(1, 0, 0), new Vector3(...up), new Vector3(...out));
  // what is widest there keeps its back off the skin: the breast is hollow in the middle
  const lift = Math.max(0, ...[-1, 0, 1].flatMap(side => [0.2, 0.6, 1].map(share => {
    const p = [side * high * 0.33, top[1] - up[1] * high * share, 0],
      hit = outermost(near, p, [0, 0, 1]);
    return hit ? (hit.far - (top[2] - up[2] * high * share)) * out[2] : 0;
  }))); // prettier-ignore
  seat.setPosition(...top.map((v, k) => v + out[k] * (lift + 0.0004)));
  body.tv = garmentTag(0, KIND.polished);
  const [bone] = follows(ring[0]);
  pendant(body, { backed: false, ...own, at: seat, bone, metal: { color: metal, of: 'polished' }, high, deep });
  if (chain) {
    const line = ring.map(({ at }) => at);
    layLinks(body, line, ring.map(follows), { pitch, thick, colour: C(links) });
  }
  body.tv = before;
  return { line: ring.map(({ at }) => at), seat };
}

// The links along a line, each on the bones of the place it lies at.
function layLinks(body, line, follows, { pitch, thick, colour }) {
  const shape = linkShape(0.42, 2),
    { position, normal } = shape.attributes,
    corners = Array.from(shape.index.array),
    corner = new Vector3(),
    n = new Vector3(),
    turned = new Matrix4();
  for (const place of chainAlong(line, { pitch, wide: thick * 0.36, thick: thick * 0.4 })) {
    const first = body.count / 3,
      middle = [place.elements[12], place.elements[13], place.elements[14]],
      nearest = line.reduce((best, at, i) => (apart(at, middle) < apart(line[best], middle) ? i : best), 0),
      bones = follows[nearest];
    turned.copy(place).invert().transpose();
    for (let i = 0; i < position.count; i++) {
      corner.fromBufferAttribute(position, i).applyMatrix4(place);
      n.fromBufferAttribute(normal, i).transformDirection(turned);
      body.raw(
        corner.x,
        corner.y,
        corner.z,
        n.x,
        n.y,
        n.z,
        ...colour,
        bones[0],
        bones[2] ?? bones[0],
        bones.length > 2 ? bones[1] / (bones[1] + bones[3]) : 1,
      );
    }
    body.triangles(first, corners);
  }
  shape.dispose();
}
const apart = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
