/**
 * Hair as one closed body in place of locks: a beard with its moustache, or the hair of a head, each a single shut surface with no gap in it and nothing standing off it.
 * What it is made of is told by the surface alone: fibre lines run over it as it is combed (geometry/shapes/fibre-lines.js), and the material
 * (rendering/materials/whole-hair.js) draws fine grooves, tones and a sheen along them. Where the hair thins out on the skin it lies on it as short stubble, and
 * ends without an edge. Any look has it by its word `whole`; the cut, the beard's `shape` and the moustache's row mean what they mean for locks.
 *
 * A body is two skins that meet without a seam: the head's own, raised by as much as the hair stands off it, and for what hangs free or stands
 * out farther a skin round the solid it fills. Millimetres of the sculpted head, as head-form.js. Plain numbers, so that a worker can grow it.
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { cross, unitInPlace } from '../../math/numbers/vectors.js';
import { CHEST, HEAD_BONES } from '../bodies/figure-bones.js';
import { fibreLines } from '../shapes/fibre-lines.js';
import { fieldSkin } from '../shapes/field-skin.js';
import { beard, scalp } from './hair-cuts.js';
import { LIE, STRAND } from './hair-ribbon.js';
import { withNeck } from './hair-roots.js';
import { headNear } from './head-near.js';
import { jawShare } from './person-head.js';

const CHIN = -118, // the underside of the chin,
  JAW = -92, //   the height the edge of the jaw runs at beside it,
  FRONT = 88, //   how far forward the chin stands,
  HALF = 58, //   and half the breadth between the angles of the jaw
  CELL = 3, // how broad the faces of a body are (millimetres)
  WIDEST = 37, //   and how many of them a body reaches to each side,
  MANY = 1024, //   which are fewer than this any way
  FLOWS = 11, // over how many millimetres one form goes over into another
  END = 52, // how high the rounded end of a hanging beard is,
  RISES = 58, //   over how many millimetres it comes to its breadth from above,
  THINS = 0.5, //   and how much of its depth it has lost there
  SOLID = { cheek: [3.5, 14], front: [1.4, 5] }, // from how far off the skin hair hides it whatever its roots are, to where it does wholly: later on the cheeks, where it thins out
  CLIPS = [16, 4], // between which lengths hair goes over from lying in long lines to standing short (millimetres),
  KINDS = 100, //   and in how many steps it is told
  SUNK = 2.2, // how far the raised skin rises where the body goes on over it: it stays under it
  LIPS = { at: [0, -80], half: [33, 15], flows: 10 }, // what stays bare round the mouth
  LIES = -12, // how far a beard sinks into the round form that stands for the chest: it lies nearer to it than long hair does
  BEHIND = -0.25, // from how far a face looks back its fibres are counted the other way
  BESIDE = 5, // how far beside a moustache single hairs of it stand on the skin (millimetres),
  LOWER = [-125, -200], // below which heights a beard begins to stay behind when the head turns, for it lies on the chest
  CLOSED = 26, // over how many millimetres inside its line the hair of a head rises to its full height
  ROUND = [-16, -8, 0, 8, 16].map(a => [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)]), // and how far round the head it is told from (degrees)
  SHUT = { reach: 7, least: 0.35 }, // how far about it a place is looked round for what stands over it, and the least light left there
  ACROSS = 100, // the hundredths of a millimetre `across` is kept in, and the parts of one `along` is
  ALONG = 50,
  MOST = 32000;

/** The line a moustache lies along on one side, from under the nose out past the corner of the mouth and down beside it: across and up, and half its thickness there. */
const LINE = [
  [2, -58, 4.4],
  [9, -61.5, 6.4],
  [20, -65.5, 6.6],
  [31, -71, 6.8],
  [40, -80, 7.6],
  [45, -93, 8.4],
  [47, -108, 8.4],
];

/**
 * How much of a beard's hair stands at a place: it thins out to nothing behind the jaw, and before the ear goes over into that of the temple.
 *
 * @param {number} y How high the place is on the sculpted head, millimetres.
 * @param {number} z How far forward.
 * @returns {number} 0 to 1.
 */
const toEar = (y, z) => lerp(sstep(-4, 30, z), sstep(10, 24, z), sstep(-72, -46, y));

// 0 on the lips, 1 off them.
const bared = (x, y, z) => (z > 60 ? sstep(0.8, 1.15, Math.hypot(x / LIPS.half[0], (y - LIPS.at[1] - 4) / (LIPS.half[1] - 5))) : 1);

const smooth = (a, b, over) => {
  const h = Math.max(0, over - Math.abs(a - b)) / over;
  return Math.min(a, b) - (h * h * over) / 4;
};

// The solid of a moustache: how far a place is from it. A string of balls whose size and place go over into each other, flattened on the face.
function moustacheField({ wide = 1, sweep = 0, over = 7, full = 8, parted = 1, falls = 0 }) {
  const size = full / 8,
    knots = LINE.slice(0, falls > 0.3 ? LINE.length : LINE.length - 2).map(([x, y, r], i, all) => {
      const s = i / (all.length - 1),
        across = x <= 9 ? x : 9 + (x - 9) * wide,
        up = y - 0.12 * over + sweep * (falls > 0.3 ? sstep(8, 33, x) : s * s),
        half = r * lerp(1, size, 0.5) * (i === 0 ? lerp(1.5, 0.8, parted) : 1) * (i === all.length - 1 && falls <= 0.3 ? 0.4 : 1);
      let z = 130;
      for (let k = 0; k < 24; k++) z -= Math.max(-6, headNear.distance(across, up, z) - half * 0.12) * 0.85;
      return [across, up, z, half];
    });
  const field = (x, y, z) => {
    let least = 1e3;
    for (let i = 0; i < knots.length - 1; i++) {
      const [a, b] = [knots[i], knots[i + 1]],
        [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
      least = Math.min(least, Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy, z - a[2] - t * dz) - lerp(a[3], b[3], t));
    }
    return least;
  };
  // which way its hair runs beside a place
  const combed = (x, y, z, out) => {
    let least = 1e3;
    out.fill(0);
    for (let i = 0; i < knots.length - 1; i++) {
      const [a, b] = [knots[i], knots[i + 1]],
        d = [0, 1, 2].map(k => b[k] - a[k]),
        t = clamp(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2), 0, 1),
        far = Math.hypot(x - a[0] - t * d[0], y - a[1] - t * d[1], z - a[2] - t * d[2]),
        near = Math.exp(-((far / 7) ** 2));
      least = Math.min(least, far);
      unitInPlace(d);
      for (let k = 0; k < 3; k++) out[k] += d[k] * near;
    }
    // the hair of its upper lip hangs a little across the line, over the lip
    out[1] -= 0.45 * Math.hypot(...out) * sstep(34, 10, x);
    return out;
  };
  return { field, combed };
}

// The solid of a beard that hangs: at each height a rounded slab as broad and deep as its shape says, shut at the top within the jaw and round at its end.
function hangingField(long, { swell = 1.1, narrow = 0.62, round = 2.6, forward = 16, tuck = 0.35, deep = 52 }) {
  const low = CHIN - long,
    // it is full to the sides from higher up than at the chin, where the skin under the lip shows
    topAt = x => lerp(CHIN + 22, JAW + 44, sstep(12, 50, Math.abs(x))),
    ends = Math.min(END, long * 0.6),
    halfAt = y =>
      HALF * lerp(swell, narrow, clamp((JAW - 12 - y) / (JAW - 12 - low), 0, 1) ** 1.25) * lerp(0.9, 1, sstep(JAW + 8, JAW - 24, y)),
    frontAt = y => {
      const fallen = clamp((JAW - y) / (JAW - low), 0, 1);
      return FRONT + 5 + forward * sstep(0, 0.42, fallen) - tuck * forward * sstep(0.5, 1, fallen);
    },
    deepAt = y => deep * lerp(1, 1 - THINS, clamp((CHIN - y) / long, 0, 1)),
    shape = clamp(round, 2, 4),
    field = (x, y, z) => {
      const top = topAt(x),
        h =
          y < low + ends
            ? Math.sqrt(Math.max(0, 1 - ((low + ends - y) / ends) ** 2))
            : y > top - RISES
              ? Math.sqrt(Math.max(0, 1 - ((y - top + RISES) / RISES) ** 2))
              : 1,
        [half, thick] = [halfAt(y) * Math.max(0.05, h), (deepAt(y) / 2) * Math.max(0.05, h)],
        middle = frontAt(y) - deepAt(y) / 2 - 7 * (x / HALF) ** 2,
        [u, v] = [Math.abs(x) / half, Math.abs(z - middle) / thick],
        q = (u ** shape + v ** shape) ** (1 / shape),
        // how far off, by the narrower of the ways there
        slab = (q - 1) * lerp(thick, half, u / Math.max(1e-6, u + v));
      return Math.max(slab, low - y, y - top);
    };
  return { low, field, halfAt, frontAt };
}

// Lays the points of a skin, with its fibres, into a mesh of hair as parts of a body that no share of the locks leaves out.
function layBody(grown, { at, index, root }, { cover, short, shade, combed, bones, colour, over, turned }) {
  const { mesh, warp, set } = grown,
    count = at.length / 3,
    { across, along } = fibreLines(at, index, combed, turned),
    points = new Float64Array(count * 3),
    normals = new Float64Array(count * 3),
    place = [0, 0, 0],
    made = [0, 0, 0],
    way = [0, 0, 0],
    under = [0, 0, 0],
    held = [];
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) place[k] = at[i * 3 + k];
    over?.(place, LIES);
    warp(place, made);
    for (let k = 0; k < 3; k++) points[i * 3 + k] = made[k];
  }
  const corner = (t, k) => [0, 1, 2].map(c => points[index[t + k] * 3 + c]);
  for (let t = 0; t < index.length; t += 3) {
    const a = corner(t, 0),
      n = cross(
        corner(t, 1).map((v, k) => v - a[k]),
        corner(t, 2).map((v, k) => v - a[k]),
      );
    for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) normals[index[t + c] * 3 + k] += n[k];
  }
  const first = mesh.count,
    kept = v => clamp(v, -MOST, MOST);
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) {
      place[k] = at[i * 3 + k];
      made[k] = points[i * 3 + k];
    }
    // the place on the skin it stands over: known for the head's own skin, looked for under a body
    rootUnder(place, under);
    if (root) for (let k = 0; k < 3; k++) under[k] = root[i * 3 + k];
    const far = Math.hypot(place[0] - under[0], place[1] - under[1], place[2] - under[2]);
    combed(place, way);
    const n = unitInPlace([normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]]),
      off = way[0] * n[0] + way[1] * n[1] + way[2] * n[2],
      run = unitInPlace(way.map((v, k) => v - n[k] * off));
    held.length = 0;
    bones(place, held, under);
    mesh.add(
      set(made, [0, 0, 0]),
      n,
      colour,
      kept(across[i] * ACROSS),
      kept(along[i] * ALONG),
      shade(place, n) * 255,
      cover(under, far, place) * 1000,
      { run, kind: STRAND.whole + Math.round(short(under, far) * KINDS) },
      held,
    );
  }
  for (let t = 0; t < index.length; t += 3) mesh.triangle(first + index[t], first + index[t + 1], first + index[t + 2]);
}

// The head's own skin where hair grows, each side of its faces halved `finer` times, and raised by `raised`.
function raisedSkin(head, zone, raised, finer) {
  const { at, normal, index } = head.mesh,
    points = [],
    ways = [],
    numbers = new Map(),
    pointOf = (a, b) => {
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      if (numbers.has(key)) return numbers.get(key);
      for (let k = 0; k < 3; k++) {
        points.push((points[a * 3 + k] + points[b * 3 + k]) / 2);
        ways.push((ways[a * 3 + k] + ways[b * 3 + k]) / 2);
      }
      numbers.set(key, points.length / 3 - 1);
      return points.length / 3 - 1;
    },
    own = new Map(),
    first = i => {
      if (!own.has(i)) {
        own.set(i, points.length / 3);
        for (let k = 0; k < 3; k++) {
          points.push(at[i * 3 + k]);
          ways.push(normal[i * 3 + k]);
        }
      }
      return own.get(i);
    };
  let faces = [];
  const grows = i => zone(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]) > 0.02;
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]],
      middle = [0, 1, 2].map(k => (at[a * 3 + k] + at[b * 3 + k] + at[c * 3 + k]) / 3);
    if (grows(a) || grows(b) || grows(c) || zone(...middle) > 0.02) faces.push(first(a), first(b), first(c));
  }
  for (let round = 0; round < finer; round++) {
    const next = [];
    for (let t = 0; t < faces.length; t += 3) {
      const [a, b, c] = [faces[t], faces[t + 1], faces[t + 2]],
        [ab, bc, ca] = [pointOf(a, b), pointOf(b, c), pointOf(c, a)];
      next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    }
    faces = next;
  }
  const root = points.slice();
  for (let i = 0; i < points.length; i += 3) {
    const n = unitInPlace([ways[i], ways[i + 1], ways[i + 2]]),
      up = raised(points[i], points[i + 1], points[i + 2]);
    for (let k = 0; k < 3; k++) points[i + k] += n[k] * up;
  }
  return { at: points, index: faces, root };
}

// A skin without the faces `keep` says no to, and without the points only those had.
function trimmed({ at, index, root }, keep) {
  const wanted = [];
  for (let i = 0; i < at.length; i += 3) wanted.push(keep(at[i], at[i + 1], at[i + 2]));
  const numbers = new Map(),
    out = { at: [], index: [], root: root && [] };
  for (let t = 0; t < index.length; t += 3) {
    if (!wanted[index[t]] && !wanted[index[t + 1]] && !wanted[index[t + 2]]) continue;
    for (let k = 0; k < 3; k++) {
      const i = index[t + k];
      if (!numbers.has(i)) {
        numbers.set(i, out.at.length / 3);
        out.at.push(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]);
        if (root) out.root.push(root[i * 3], root[i * 3 + 1], root[i * 3 + 2]);
      }
      out.index.push(numbers.get(i));
    }
  }
  return out;
}

const _n = [0, 0, 0];
// The place on the skin a point of a body stands over.
function rootUnder([x, y, z], out) {
  const far = headNear.distance(x, y, z);
  headNear.gradient(x, y, z, _n);
  out[0] = x - _n[0] * far;
  out[1] = y - _n[1] * far;
  out[2] = z - _n[2] * far;
  return far;
}

/**
 * Grows a beard and a moustache as one body; either may be missing.
 *
 * @param {object} grown What it goes into (person-hair.js, growPersonHair).
 * @param {object} head The person's near head: its `mesh`.
 * @param {import('./person-hair.js').HairLook} look
 * @param {object} worn
 * @param {object | null} worn.kind The beard's row (hair-cuts.js, `BEARDS`).
 * @param {import('./facial-hair.js').Moustache | null} worn.lip The moustache's.
 * @param {(x: number, y: number, z: number) => number} worn.thin How much of its hair a place of the cheeks has (facial-hair.js, `stubbled`).
 */
function growWholeBeard(grown, head, look, { kind, lip, thin }) {
  const shape = kind?.shape ?? {},
    { cheek = 13, begins = -34 } = shape,
    long = (kind?.long ?? 0) * (look.beardLength ?? 1),
    hangs = kind?.shape ? hangingField(long, shape) : null,
    line = lip ? moustacheField({ ...lip, sweep: lip.sweep ?? 0 }) : null,
    chin = { ...kind?.parts, ...(lip && { lip: 0 }) },
    grows = (x, y, z) =>
      Math.max(
        kind ? beard(x, y, z, chin) * thin(x, y, z) * toEar(y, z) : 0,
        lip
          ? Math.max(
              beard(x, y, z, { cheek: 0, lip: 1, chin: 0 }),
              z > 34 ? sstep(BESIDE, -3, line.field(Math.abs(x), y, z)) * bared(x, y, z) : 0,
            )
          : 0,
      ),
    // how far the hair stands off the skin where it does not hang: from stubble on the cheek to the depth of the jaw's
    stands = (x, y, z) => {
      const grown_ = sstep(begins, JAW - 8, y - 0.3 * Math.max(0, 40 - z)) ** 1.5,
        deep = Math.min(kind?.full ?? 6, long * 0.4);
      return kind
        ? beard(x, y, z, chin) *
            toEar(y, z) *
            sstep(-6, 54, z) *
            lerp(Math.min(cheek, long) * 0.12, deep, grown_ * lerp(1, 0.5 * sstep(-92, -118, y), sstep(50, 76, z)))
        : 0;
    },
    field = (x, y, z) => {
      const ax = Math.abs(x),
        skin = headNear.distance(ax, y, z);
      let out = skin > 26 ? skin - 12 : skin - stands(ax, y, z);
      if (hangs) out = smooth(out, hangs.field(ax, y, z), FLOWS * 1.6);
      if (z > 40) {
        const mouth = (Math.hypot((ax - LIPS.at[0]) / LIPS.half[0], (y - LIPS.at[1]) / LIPS.half[1]) - 1) * LIPS.half[1];
        out = -smooth(-out, mouth, LIPS.flows);
      }
      if (line && z > 34 && y > -122) out = smooth(out, line.field(ax, y, z), FLOWS * 0.6);
      return out;
    },
    box = { from: [-WIDEST * CELL, (hangs?.low ?? -128) - CELL * 2, -12], to: [WIDEST * CELL, -44, 152], step: CELL };
  // both sides are alike in form: one is reckoned
  const row = new Map(),
    halved = (x, y, z) => {
      const key =
          (Math.round(Math.abs(x) / CELL) * MANY + Math.round((y - box.from[1]) / CELL)) * MANY + Math.round((z - box.from[2]) / CELL),
        found = row.get(key);
      if (found !== undefined) return found;
      const v = field(x, y, z);
      row.set(key, v);
      return v;
    };
  const body = trimmed(fieldSkin(halved, box), (x, y, z) => headNear.distance(x, y, z) > SOLID.front[0]),
    low = trimmed(
      raisedSkin(head, grows, (x, y, z) => LIE + Math.min(SUNK, stands(x, y, z)), 1),
      (x, y, z) => field(x, y, z) > -7,
    ),
    combed = ([x, y, z], out) => {
      const side = x < 0 ? -1 : 1,
        ax = Math.abs(x);
      // from the ear the hair of the cheek runs down and a little forward; what hangs follows the outline of the whole
      out[0] = -0.1 * x * sstep(CHIN, CHIN - 120, y);
      out[1] = -50;
      out[2] = 10 * sstep(60, 20, z) * sstep(-130, -90, y);
      if (hangs) out[0] += 12 * (hangs.halfAt(y - 6) - hangs.halfAt(y)) * (x / hangs.halfAt(y)) * 0.6;
      if (!line || z < 30 || y < -128) return;
      const near = sstep(9, -2, line.field(ax, y, z));
      if (near <= 0) return;
      const way = line.combed(ax, y, z, [0, 0, 0]),
        l = Math.hypot(...way) || 1;
      out[0] = lerp(out[0], (side * way[0] * 50) / l, near);
      out[1] = lerp(out[1], (way[1] * 50) / l, near);
      out[2] = lerp(out[2], (way[2] * 50) / l, near);
    },
    look_ = {
      colour: look.beardColour ?? look.moustacheColour ?? look.colour,
      combed,
      turned: n => n[2] < BEHIND,
      over: look.over,
      cover: (root, far, p) => {
        const side = sstep(36, 52, Math.abs(p[0])) * (line ? sstep(0, 4, line.field(Math.abs(p[0]), p[1], p[2])) : 1),
          [from, to] = SOLID.front.map((v, k) => lerp(v, SOLID.cheek[k], side));
        return lerp(grows(...root), 1, sstep(from, to, far));
      },
      short: (root, far) => sstep(10, 2, far) * sstep(40, 54, Math.abs(root[0])),
      shade: (p, n) => {
        const free = field(p[0] + n[0] * SHUT.reach, p[1] + n[1] * SHUT.reach, p[2] + n[2] * SHUT.reach) / SHUT.reach;
        return lerp(SHUT.least, 1, clamp(free, 0, 1));
      },
      bones: (p, held, root) => {
        const lies = 0.55 * sstep(LOWER[0], LOWER[1], p[1]),
          // what hangs from the chin goes with it, from however far below
          jaw = jawShare(Math.abs(p[0]), clamp(p[1], -112, 0), Math.max(p[2], 40)) * sstep(-10, 30, p[2]);
        if (lies > 0.01) held.push(CHEST, lies);
        if (jaw > 0.01) held.push(HEAD_BONES.jaw, jaw * (1 - lies));
        withNeck([root[0], Math.max(root[1], -120), Math.max(root[2], 30)], held, (1 - jaw) * (1 - lies));
      },
    };
  layBody(grown, low, look_);
  layBody(grown, body, look_);
}

/**
 * How far inside its line a place under the hair of a head lies.
 *
 * @param {object} cut
 * @param {number} over Over how many millimetres it goes from the line to well within.
 * @returns {(x: number, y: number, z: number) => number} 0 on the line, 1 well within. It is looked for round about the place as well: at a corner of the line it is near an edge from two sides.
 */
function insideOf(cut, over) {
  const inside = { ...cut, edge: over };
  return (x, y, z) => {
    let sum = 0;
    for (const [c, s] of ROUND) sum += scalp(x * c + z * s, y, z * c - x * s, inside);
    return sum / ROUND.length;
  };
}

/**
 * Grows the hair of a head as one body.
 *
 * @param {object} grown What it goes into.
 * @param {object} head The person's near head: its `mesh`.
 * @param {import('./person-hair.js').HairLook} look
 * @param {object} cut The cut they wear (hair-choice.js, `cutOf`).
 * @param {(t: number, p: number[], held: number[]) => void} bones What a place of the hair goes with.
 */
function growWholeHair(grown, head, look, cut, bones) {
  const volume = look.volume ?? 1,
    length = look.length ?? 1,
    zone = (x, y, z) => scalp(x, y, z, cut),
    insideAt = insideOf(cut, CLOSED),
    // it stands up in a round from its line, and lies as high as its cut lets it
    stands = (x, y, z) => {
      const long = cut.long(x, y, z) * length,
        full = cut.faded ? Math.min(cut.full, long * 0.42 * sstep(3, 26, long)) : Math.min(cut.full, long * 0.5),
        within = 1 - insideAt(x, y, z);
      return full * volume * (cut.swells?.(x, y, z) ?? 1) * Math.sqrt(Math.max(0, 1 - within ** 2.4));
    };
  layBody(
    grown,
    raisedSkin(head, zone, (x, y, z) => LIE + stands(x, y, z), 2),
    {
      colour: look.colour,
      combed: cut.flow,
      over: null,
      cover: root => zone(...root) * (cut.faded ? lerp(0.3, 1, sstep(0.02, 0.6, cut.faded(...root))) : 1),
      short: root => sstep(...CLIPS, cut.long(...root) * length),
      shade: () => 1,
      bones: (p, held) => bones(0, p, held),
    },
  );
}

export { growWholeBeard, growWholeHair, insideOf, toEar };
