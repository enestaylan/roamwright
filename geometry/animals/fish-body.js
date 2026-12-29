/**
 * The whole of a fish: its skin with its colours, its fins on their rays, eyes, barbels and teeth, and the skeleton they follow. A great
 * one (geometry/animals/fish-breeds.js: a row with a `jaw`) is sculpted and moves by bones; a small one is one light loft with scales drawn on
 * it, for a shoal that a shader bends (rendering/animals/fish-shoal.js). Both come one length long, snout to +z, about the middle of their length.
 *
 * ```js
 * const [far, near] = atOnce(fishWork(SHARK));
 * const shape = geometryOf(near);
 * ```
 *
 * @level whole
 * @need a shark, a catfish or a shoal's fish, with its fins and its colours
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { JAW, bodyOf, flankAt, hung, sectionAt } from './fish-sculpt.js';
import { HideBuilder, eased } from './hide-builder.js';
import { blend, mottle, shade } from './hide-colours.js';
import { HIDE, PUPIL } from './hide-tags.js';
import { C } from '../builder/primitives.js';

const HALF = 0.5, // a form's measures are halves of the length
  FAR = 0,
  FEELER = 2; // bones to a long barbel

/** The bones a great fish has, in the order its skin names them. */
function bonesOf(form) {
  const names = form.spine.map((_, i) => 'spine' + i);
  names.push('jaw', 'finL', 'finR');
  if (form.barbels) for (const side of 'LR') for (let i = 0; i < FEELER; i++) names.push('feeler' + side + i);
  return names;
}
const finOf = form => form.fins.find(f => f.paired === 'fin');
const middle = points => [0, 1, 2].map(k => points.reduce((sum, p) => sum + p[k], 0) / points.length);

/**
 * The joints of a great fish at rest: { name: [[x, y, z], parent] }, for `createJointedFigure`.
 *
 * @param {object} form A row of the fish kinds.
 * @returns {object} The joints by name.
 */
export function fishJoints(form) {
  const joints = {},
    at = p => p.map(v => v * HALF);
  form.spine.forEach((z, i) => (joints['spine' + i] = [at([0, 0, z]), i ? 'spine' + (i - 1) : null]));
  joints.jaw = [at([0, ...form.jaw.hinge]), 'spine0'];
  const root = middle(finOf(form).root);
  for (const [name, side] of [
    ['finL', -1],
    ['finR', 1],
  ])
    joints[name] = [at([root[0] * side, root[1], root[2]]), 'spine0'];
  if (form.barbels) {
    const long = form.barbels[0];
    for (const [name, side] of [
      ['feelerL', -1],
      ['feelerR', 1],
    ]) {
      const points = [long.from, long.to[1]];
      for (let i = 0; i < FEELER; i++)
        joints[name + i] = [at([points[i][0] * side, points[i][1], points[i][2]]), i ? name + (i - 1) : 'spine0'];
    }
  }
  return joints;
}

/** The two bones of the back a place along the body follows, and the first one's share. */
function backAt(spine, z) {
  let i = 0;
  while (i + 1 < spine.length && z < spine[i + 1]) i++;
  if (i === 0 && z > spine[0]) return [0, 0, 1];
  const next = spine[i + 1] ?? spine[i] - 0.14,
    t = clamp((spine[i] - z) / (spine[i] - next), 0, 1);
  if (t < 0.5) return [i, Math.max(0, i - 1), 0.5 + t];
  return [i, Math.min(spine.length - 1, i + 1), 1.5 - t];
}

/**
 * A fin: rows along its root from the leading end to the trailing one, each run out to its edge.
 * @param {HideBuilder} builder
 * @param {object} fin { root, edge, rays, steps, thick, lens }: `root` and `edge` are lines of points matched by their share of the way along; a fin
 *   with rays is one membrane, a fleshy one has two faces, thickest at its root or, a `lens`, midway.
 */
function finBlade(builder, fin, { side = 1, color, wet, bones, far }) {
  const { root, edge, rays = 0, thick = 0.0035, steps = 4 } = fin,
    count = Math.max(2, Math.round((edge.length - 1) * (far ? 1 : steps))),
    across = far ? (fin.lens ? 2 : 1) : 4,
    line = (points, u) => {
      const at = u * (points.length - 1),
        i = Math.min(points.length - 2, Math.floor(at));
      return points[i].map((v, k) => lerp(v, points[i + 1][k], at - i));
    },
    fine = eased(edge, far ? 1 : 4),
    rows = [];
  for (let r = 0; r <= count; r++) {
    const u = r / count,
      from = line(root, u),
      to = line(fine, u);
    rows.push(Array.from({ length: across + 1 }, (_, c) => from.map((v, k) => lerp(v, to[k], c / across) * (k ? 1 : side) * HALF)));
  }
  const lay = rays ? 'grid' : 'blade';
  builder[lay](rows, {
    thick: (r, c) =>
      thick * HALF * (fin.lens ? Math.sin(Math.PI * c) : Math.sqrt(Math.max(0, 1 - c)) * Math.min(1, 6 * Math.min(r, 1 - r))),
    flip: side < 0,
    color: (r, c) => color(c / across, r / count),
    hide: (r, c) => (rays ? [(r / count) * rays, c / across, HIDE.rays, wet] : [30, 0.12, HIDE.slick, wet * 0.8]),
    bones: (r, c, at) => bones(at[2] / HALF, c / across),
  });
}

/** Whether a point of the skin lies inside the lips, 0 to 1. */
function insideMouth(form, x, y, z, ny) {
  const { mouth, jaw } = form;
  if (!mouth || z < mouth[0][0] || z > mouth.at(-1)[0]) return 0;
  const [mid, up, down, wide] = sectionAt(mouth, z),
    [cy] = hung(jaw, mid, z, 0.5),
    gap = (z - jaw.hinge[1]) * Math.tan(jaw.open / 2) + Math.max(up, down) + 0.012,
    level = Math.abs(y - cy) / Math.max(gap, 0.02),
    towards = (cy - y) * ny > 0 ? 1 : 0;
  return (
    towards * sstep(1.15, 0.9, level) * sstep(0.98, 0.84, Math.abs(x) / wide) * sstep(mouth.at(-1)[0] - 0.035, mouth.at(-1)[0] - 0.09, z)
  );
}

/** What colour a great fish is at a place, by its kind of marks. */
function painter(form, colours) {
  const back = C(colours.back),
    flank = C(colours.flank),
    belly = C(colours.belly),
    flesh = C(colours.mouth),
    { count, much, wet } = form.hide,
    marbled = form.marks === 'marbled';
  return (x, y, z, nx, ny, nz, open) => {
    const [mid, up, down] = sectionAt(form.sections, z),
      v = clamp((y - mid) / (y > mid ? up : down), -1.4, 1.4),
      wave = mottle(z * 7 + 20, y * 9, Math.abs(x) * 9) - 0.5;
    let col = marbled
      ? blend(belly, flank, sstep(-0.85, -0.2, v + 0.7 * wave))
      : blend(belly, flank, sstep(-0.42, -0.12, v + 0.22 * wave + 0.12 * Math.sin(z * 9)));
    col = blend(col, back, sstep(marbled ? -0.25 : -0.05, 0.75, v + 0.8 * wave));
    if (marbled) {
      const blot = mottle(z * 17 + 3, y * 21 + 7, x * 17 + 5) * 0.62 + mottle(z * 41, y * 43 + 11, x * 41) * 0.38;
      col = blend(col, back, 0.85 * sstep(0.5, 0.64, blot) * sstep(-1.35, -0.45, v));
      col = blend(col, shade(flank, 1.5), 0.55 * sstep(0.44, 0.32, blot) * sstep(-0.6, 0.1, v));
    }
    // the chin and lips of a marbled one are clouded, and a shark's tail is dark to its root
    const chin = marbled ? sstep(0.7, 0.9, z) * sstep(-0.4, -0.9, v) : 0;
    if (chin) col = blend(col, shade(flank, 1.1), chin * (0.35 + 0.6 * sstep(0.35, 0.6, mottle(z * 23, x * 21, y * 30))));
    if (!marbled) col = blend(col, back, sstep(-0.42, -0.56, z));
    const inside = insideMouth(form, x, y, z, ny);
    col = blend(col, flesh, inside);
    // the back of the throat is a dark place, and so is a gill's slit
    const deep = inside * sstep(form.jaw.hinge[1] + 0.12, form.jaw.hinge[1] - 0.04, z);
    return {
      color: shade(col, lerp(0.3, 1, clamp(open * 1.25, 0, 1)) * (1 - 0.86 * deep)),
      hide: [count, inside > 0.5 ? 0.1 : much, HIDE.slick, inside > 0.5 ? 0.95 : wet],
    };
  };
}

/** The place of the skin nearest to a point, on the plane of its nearest vertex; `fits(vertex)` says which may serve. */
function onSkin({ position: points, normal: normals, open }, [x, y, z], fits) {
  let best = Infinity,
    at = 0;
  for (let i = 0, q = 0; i < open.length; i++, q += 3) {
    const d = (points[q] - x) ** 2 + (points[q + 1] - y) ** 2 + (points[q + 2] - z) ** 2;
    if (d < best && fits(q)) {
      best = d;
      at = q;
    }
  }
  const n = [normals[at], normals[at + 1], normals[at + 2]],
    off = (x - points[at]) * n[0] + (y - points[at + 1]) * n[1] + (z - points[at + 2]) * n[2];
  return { at: [x - n[0] * off, y - n[1] * off, z - n[2] * off], n };
}

/** The flank of a small fish, for the marks laid on it. */
const onFlank =
  form =>
  ([x, y, z]) => {
    const { x: wide, out } = flankAt(form, z, y),
      side = Math.sign(x);
    return { at: [wide * side, y, z], n: [out[0] * side, out[1], 0] };
  };

/** A gill's slit: a dark crescent lying on the flank behind the flap that covers it. `lay` finds the skin under a point. */
function gillSlit(builder, lay, form, { z, low, high, lean = 0.02, wide = 0.006 }, side, bones) {
  const rows = [];
  for (let i = 0; i <= 10; i++) {
    const u = i / 10,
      y = lerp(low, high, u),
      at = z - lean * Math.sin(Math.PI * u),
      half = wide * Math.sin(Math.PI * u) ** 0.6;
    rows.push(
      [-1, 0, 1].map(k => {
        const { x } = flankAt(form, at + k * half, y),
          { at: p, n } = lay([x * side, y, at + k * half]);
        return p.map((v, i) => (v + n[i] * 0.0016) * HALF);
      }),
    );
  }
  builder.grid(rows, {
    flip: side > 0,
    color: (r, c) => (c === 0 ? [0.03, 0.018, 0.016] : [0.012, 0.008, 0.008]),
    hide: () => [1, 0, HIDE.slick, 0.35],
    bones: () => bones(z),
  });
}

/** A flat pointed tooth standing at `at` towards `way`, `along` the gum. */
function tooth(b, at, way, along, wide, high, bone) {
  const out = unit([way[1] * along[2] - way[2] * along[1], way[2] * along[0] - way[0] * along[2], way[0] * along[1] - way[1] * along[0]]),
    P = (u, v, w) => [0, 1, 2].map(k => (at[k] + along[k] * wide * u + way[k] * high * v + out[k] * wide * w) * HALF),
    ivory = [0.72, 0.7, 0.6],
    rows = [0, 0.45, 1].map(v => {
      const s = v === 1 ? 0.02 : 1 - 0.62 * v;
      return [P(-0.5 * s, v, 0), P(0, v, 0.22 * s), P(0.5 * s, v, 0), P(0, v, -0.22 * s), P(-0.5 * s, v, 0)];
    });
  b.grid(rows, { round: true, color: () => ivory, hide: (r, c) => [c, r, HIDE.horn, 0.8], bones: () => [bone, 0, 1] });
}

function* greatFish(form, detail, colours) {
  const body = bodyOf(form),
    skin = yield* body.skin(detail),
    builder = new HideBuilder(),
    names = bonesOf(form),
    bone = name => names.indexOf(name),
    paint = painter(form, colours),
    count = skin.open.length,
    far = detail === FAR;
  // the skin follows its jaw as it was sculpted, and otherwise the back, by how far along the body it lies
  const moved = { ...skin, skinIndex: new Uint8Array(count * 4), skinWeight: new Uint8Array(count * 4) };
  for (let i = 0; i < count; i++) {
    let jaw = 0;
    for (let k = 0; k < 4; k++) if (skin.skinIndex[i * 4 + k] === JAW) jaw += skin.skinWeight[i * 4 + k];
    const [p, q, share] = backAt(form.spine, skin.position[i * 3 + 2]),
      first = Math.round((255 - jaw) * share);
    moved.skinIndex.set([p, q, bone('jaw'), 0], i * 4);
    moved.skinWeight.set([first, 255 - jaw - first, jaw, 0], i * 4);
  }
  builder.sculpted(moved, paint, HALF);
  yield;
  const fin = C(colours.fin),
    wet = form.hide.wet;
  for (const f of form.fins)
    for (const side of f.paired ? [1, -1] : [1])
      finBlade(builder, f, {
        side,
        wet,
        far,
        color: (out, along) => blend(fin, shade(fin, 0.62), out * out + 0.2 * Math.sin(along * 40) * out),
        bones: f.paired === 'fin' ? (_, out) => [bone(side > 0 ? 'finR' : 'finL'), 0, sstep(-0.05, 0.3, out)] : z => backAt(form.spine, z),
      });
  yield;
  for (const side of [1, -1]) {
    const [ex, ey, ez] = body.landmarks.eye,
      { r, out, pupil } = form.eye;
    builder.eye({
      at: [ex * side * HALF, ey * HALF, ez * HALF],
      r: r * HALF,
      face: unit([side, 0.12, out]),
      iris: C(colours.iris),
      pupil: PUPIL[pupil],
      sides: far ? 6 : 16,
      rings: far ? 2 : 6,
      bones: [0, 0, 1],
    });
    if (!far)
      for (const slit of form.gills ?? [])
        gillSlit(
          builder,
          at => onSkin(skin, at, q => skin.position[q] * side > 0.02),
          form,
          slit,
          side,
          z => backAt(form.spine, z),
        );
    for (const [n, { from, to, thick, jaw }] of (form.barbels ?? []).entries()) {
      if (far && n) continue;
      const path = [from, ...to].map(([x, y, z]) => {
          const [hy, hz] = jaw ? hung(form.jaw, y, z) : [y, z];
          return [x * side, hy, hz];
        }),
        last = path.length - 1,
        base = shade(C(colours.flank), 0.9),
        feeler = bone('feeler' + (side > 0 ? 'R' : 'L') + 0);
      builder.loft(
        path.map((p, i) => [...p.map(v => v * HALF), ...Array(3).fill(lerp(thick, thick * 0.12, i / last) * HALF)]),
        {
          steps: far ? 1 : 5,
          sides: far ? 4 : 8,
          color: u => blend(base, shade(base, 0.55), u),
          hide: () => [60, 0.15, HIDE.slick, 0.9],
          bones: jaw
            ? () => [bone('jaw'), 0, 1]
            : u => [feeler + (u > 0.5 ? 1 : 0), u > 0.5 ? feeler : feeler + 1, u < 0.25 ? 1 : 0.5 + Math.abs(u - 0.5)],
        },
      );
    }
    if (form.teeth && !far) {
      const { count: n, high, wide } = form.teeth,
        gum = form.jaw.sections,
        jawed = q => skin.skinIndex[(q / 3) * 4] === JAW,
        from = gum[2][0],
        to = gum.at(-1)[0];
      for (const upper of [true, false])
        for (let i = 0; i < n; i++) {
          const a = ((i + 0.5) / n) * (Math.PI / 2),
            // along the edge of the gum: found on the skin itself, where it turns from the lip into the mouth
            place = t => {
              const z = lerp(from, to + (upper ? 0.02 : 0), Math.cos(t)),
                w = gum[2][4] * Math.sin(t) * (upper ? 0.95 : 0.84);
              if (upper) return onSkin(skin, [w * side, -0.05, z], q => skin.normal[q + 1] < -0.5 && !jawed(q)).at;
              const [cy, up] = sectionAt(gum, z);
              return onSkin(skin, [w * side, ...hung(form.jaw, cy + up, z)], q => skin.normal[q + 1] > 0.4 && jawed(q)).at;
            },
            at = place(a),
            next = place(a + 0.02),
            size = 1 - 0.55 * (i / n) ** 2;
          tooth(
            builder,
            at,
            unit([0, upper ? -1 : 1, upper ? 0.1 : 0.45]),
            unit(next.map((v, k) => v - at[k])),
            wide * size,
            high * size * (upper ? 1 : 0.8),
            upper ? 0 : bone('jaw'),
          );
        }
    }
  }
  return builder.parts();
}

/**
 * The work of making a great fish: its far and its near skin, as arrays for `geometryOf`.
 * @param {object} form A row of geometry/animals/fish-breeds.js.
 * @param {object} [colours] sRGB hex colours of its own over the breed's.
 * @returns {Generator<void, [object, object]>}
 */
export function* fishWork(form, colours) {
  const worn = { ...form.colours, ...colours };
  return [yield* greatFish(form, FAR, worn), yield* greatFish(form, 2, worn)];
}
/**
 * `fishWork` done at once: its far skin, then its near one.
 *
 * @param {object} form A row of the fish kinds.
 * @param {object} colours Linear colours over the kind's own.
 */
export const fishAtOnce = (form, colours) => atOnce(fishWork(form, colours));

/**
 * A small fish as one light skin, one length long, to be bent by a shader: nothing but arithmetic.
 *
 * @param {object} form A row of geometry/animals/fish-breeds.js with `scales`.
 * @param {boolean} [far] A few triangles for a fish that is a glint.
 * @param {object} colours Linear colours over the kind's own.
 * @returns {object} Its arrays, for `geometryOf`.
 */
export function smallFish(form, far = false, colours = {}) {
  const builder = new HideBuilder(),
    paint = { ...form.colours, ...colours },
    back = C(paint.back),
    flank = C(paint.flank),
    belly = C(paint.belly),
    fin = C(paint.fin),
    [round, along] = form.scales;
  builder.loft(
    form.sections.map(([z, y, up, down, wide]) => [0, y * HALF, z * HALF, wide * HALF, up * HALF, down * HALF]),
    {
      steps: far ? 1 : 3,
      sides: far ? 5 : 16,
      square: 1.85,
      color: (u, a, at) => {
        const v = Math.sin(a * Math.PI * 2),
          z = at[2] / HALF;
        const side = blend(blend(belly, flank, sstep(-0.9, -0.35, v)), back, sstep(0.25, 0.62, v + 0.12 * Math.sin(z * 30)));
        return z > form.head ? blend(side, back, 0.25 + 0.2 * v) : side;
      },
      hide: (u, a, at) => {
        const z = at[2] / HALF;
        return z > form.head ? [90, 0.12, HIDE.slick, 0.9] : [a * round, ((form.head - z) / (form.head + 0.7)) * along, HIDE.scales, 1.75];
      },
    },
  );
  for (const f of far ? form.fins.filter(f => !f.paired && f.root.length > 2) : form.fins)
    for (const side of f.paired ? [1, -1] : [1])
      finBlade(
        builder,
        { steps: 2, thick: 0.004, ...f },
        { side, wet: 0.7, far, color: out => blend(fin, shade(fin, 1.35), out), bones: () => [0, 0, 1] },
      );
  if (!far)
    for (const side of [1, -1]) {
      const { z, y, r: radius } = form.eye,
        { x } = flankAt(form, z, y);
      gillSlit(builder, onFlank(form), form, form.gills[0], side, () => [0, 0, 1]);
      // the line of the mouth
      const lip = [0, 0.25, 0.5, 0.75, 1].map(u => {
        const at = lerp(form.mouth, 0.992, u),
          [mid] = sectionAt(form.sections, at);
        return [-1, 1].map(k => {
          const height = mid - 0.012 * (1 - u) + k * 0.0035 * (1 - u * 0.5),
            p = flankAt(form, at, height);
          return [(p.x + 0.0016) * side * HALF, height * HALF, at * HALF];
        });
      });
      builder.grid(lip, { flip: side < 0, color: () => [0.02, 0.018, 0.016], hide: () => [1, 0, HIDE.slick, 0.3], bones: () => [0, 0, 1] });
      builder.eye({
        at: [(x - radius * 0.45) * side * HALF, y * HALF, z * HALF],
        r: radius * HALF,
        face: unit([side, 0.05, 0.12]),
        iris: C(paint.iris),
        rings: 3,
        sides: 10,
      });
    }
  return builder.parts({ skinned: false });
}
