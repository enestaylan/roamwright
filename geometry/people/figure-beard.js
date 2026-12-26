/**
 * A beard grown from the skin: the face's own surface, where a beard grows, pushed out by the length of the hair and hanging a
 * little, in strands. It follows the jaw and the corners of the mouth as the skin under it does.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { STRANDS } from './hair-tags.js';
import { CHANNELS, faceGrid, faceSculpt } from './face-grid.js';
import { POINT } from './hair-patch.js';
import { hairPatch } from './figure-hair-patch.js';
import { SEAM } from './head-lines.js';

/** How far into the ground where a beard grows its edge lies, in the face's own measure of it (0 to 1). */
const MILLIMETRE = 0.001,
  JAW_BONE = 12,
  BEARD_EDGE = 0.24, // how far into the ground where a beard grows its edge lies
  LIFT = 0.25, // millimetres the beard's edge stands off the skin
  GROWN = 0.5, // how far inside its edge (in the face's channel, which runs 0 to 1 over about 8 mm) a beard has its full length
  FULL = 1.32 * (1 - BEARD_EDGE), // the full length of a beard's hair, as a share of the length its kind names
  EDGE_RAG = 0.135, // how far its edge wanders in and out, in the same measure
  EDGE_SKIN = 0.55, // how much of the skin's colour shows through the thin hair at the edge
  MOUSTACHE_FALL = 0.42, // how far a moustache falls over the upper lip, a share of its length
  ROUND_JAW = 0.07, // metres from the head's upright axis to a jaw, about: an angle round it times this is a length across a beard
  // the grid a beard is drawn on: the lower face and under the jaw, without the rows of the lips' seam
  BEARD = faceGrid(
    [
      -116, -112, -107.5, -103, -98.5, -94, -89.5, -85, -80.5, -76.5, -73, -70.4, -68.4, -65.6, -62.8, -59.8, -56.6, -53.4, -50.4, -47, -43,
      -39, -34, -28.5, -22.5, -16, -9,
    ],
    [0, 4, 8, 12, 16, 20, 24.5, 29, 34, 39, 44, 49, 54, 59, 64, 68.5, 71.5],
    [84, 98, 115, 135, 157, 180],
    null,
    false,
  ),
  BEARD_LO = faceGrid(
    [-115, -106, -97, -88, -79, -70, -62, -54, -46, -37, -27, -16],
    [0, 8, 16, 24.5, 34, 46, 58, 68],
    [84, 110, 145, 180],
    null,
    false,
  ),
  BEARD_LIGHT = faceGrid([-115, -97, -79, -62, -46, -27, -16], [0, 16, 34, 58, 68], [110, 180], null, false); // the light figure's (lod 2)
// A beard by name: how long it grows (millimetres) on the cheeks and jaw, on the upper lip and on the chin, how far it hangs
// below the chin, whether it joins round the mouth, how much skin shows through it (thin), and how narrow a point it comes to
// on the chin (point, millimetres).
const BEARDS = {
  full: { cheek: 6, jaw: 10, lip: 4.4, chin: 12, hang: 5, ring: 1 },
  long: { cheek: 7, jaw: 12, lip: 4.6, chin: 14, hang: 34, ring: 1 },
  short: { cheek: 1.6, jaw: 2.4, lip: 1.8, chin: 2.8, hang: 0, ring: 1, thin: 0.35 },
  goatee: { cheek: 0, jaw: 0, lip: 3.8, chin: 8, hang: 9, ring: 0, point: 12 },
  moustache: { cheek: 0, jaw: 0, lip: 5, chin: 0, hang: 0, ring: 0 },
};

/**
 * The kind of beard a look names, or none.
 *
 * @param {object} L The look.
 * @param {Object<string, object>} own The world's own beards (createFigureBuilder, beards): each is grown as the one it says it is `like`.
 * @returns {object | null} The kind's row.
 */
const beardKind = (L, own) => (L.beard ? BEARDS[L.beard === 2 ? 'long' : (own[L.beard]?.like ?? L.beard)] || BEARDS.full : null);

// How far inside a beard of this kind a point of the face lies (x, y, z in millimetres; ch its channels from index c; 0 at the
// edge, below 0 outside it), how long the hair there is and how far it hangs (millimetres), and its shade: written into out.
// far: for a far body.
// How far inside each part of the beard: the cheeks and jaw, the upper lip, the chin; -1 where the beard grows none of it.
const part = (channel, length) => (length > 0 ? channel - BEARD_EDGE : -1);
function measure(kind, mouthX, x, y, z, channels, start, out, far) {
  const ax = Math.abs(x),
    round = Math.atan2(x, z),
    // a far beard's strands are in its form and its colour; a near one's are drawn by its material, and its form has only tufts
    strands = far
      ? Math.sin(round * 64 + y * 0.3) * 0.6 + Math.sin(round * 27 - y * 0.55) * 0.4
      : TUFTS * (Math.sin(round * 11 + y * 0.19) * 0.6 + Math.sin(round * 6 - y * 0.27) * 0.4),
    beside = kind.ring * sstep(-83, -76, y) * sstep(-60, -66, y) * Math.exp(-((ax - mouthX - 3) * (ax - mouthX - 3)) / 30), // down past the corners of the mouth
    cheekLength = lerp(kind.cheek, kind.jaw, sstep(-55, -95, y)),
    cheek = part(channels[start + 3], cheekLength),
    lip = part(channels[start + 5], kind.lip),
    chin = part(Math.max(channels[start + 6], beside) * (kind.point ? Math.exp(-(ax * ax) / (kind.point * kind.point)) : 1), kind.chin),
    // the edge wanders, as hair grows, in waves a little longer than the grid's cells so that they are not lost between them
    ragged = EDGE_RAG * (0.6 * Math.sin(round * 17 + y * 0.11 + 0.8) + 0.4 * Math.sin(round * 29 - y * 0.23 + 2.1)),
    inside = Math.max(cheek, lip, chin) + ragged,
    // hair is short at the edge and grows to its length inward; a moustache is longest where it falls over the lip
    length =
      FULL *
      (1 + 0.17 * strands) *
      Math.max(
        cheekLength * sstep(0, GROWN, cheek),
        kind.lip * sstep(0, GROWN, lip) * (0.55 + 0.45 * sstep(-51, SEAM + 4, y)),
        kind.chin * sstep(0, GROWN, chin),
      ),
    overLip =
      kind.lip * MOUSTACHE_FALL * sstep(SEAM + 9, SEAM + 1, y) * sstep(SEAM - 0.5, SEAM + 0.5, y) * sstep(mouthX + 6, mouthX - 2, ax);
  out.inside = inside;
  out.length = length;
  out.hang = 0.3 * length + kind.hang * sstep(-80, -108, y) * sstep(mouthX + 14, mouthX - 4, ax) * sstep(0, GROWN, inside) + overLip;
  // Short streaks follow the jaw down through the beard, broken where it turns under the chin.
  out.tone = 0.85 + 0.26 * strands + (far ? 0 : 0.11 * Math.sin(round * 32 + y * 0.09));
  out.sparse = 1 - sstep(0, GROWN, inside);
  return out;
}

const _m = { inside: 0, length: 0, hang: 0, tone: 0, sparse: 0 },
  _o = { x: 0, y: 0, z: 0 },
  _ch = new Float32Array(CHANNELS),
  EDGE_STEPS = 7,
  TUFTS = 0.45; // how uneven a near beard's length and tone are, of a far one's strands // halvings that find where the beard's edge crosses a side of the grid, on the face itself

/**
 * Grows the beard a look names, over the chin and the cheeks of a figure's head.
 *
 * @param {object} fig The figure being built.
 * @param {object} head Its head (`buildHead`).
 */
function growBeard(fig, head) {
  const { body, L, lod, hair, skin } = fig,
    { fn: face } = head,
    kind = beardKind(L, fig.kit.beards),
    grid = lod > 1 ? BEARD_LIGHT : lod ? BEARD_LO : BEARD,
    { rows, angles, nc: columnCount } = grid,
    { P: shellPoints, N: normals, CH: channels, idx } = faceSculpt(face, grid),
    count = shellPoints.length / 3,
    // the grid's points, then the points of the edge found between them: where each is on the face (mm), on the beard (m),
    // the skin's normal and the beard's, the shade and how thin the hair is
    at = [],
    grown = [],
    nor = [],
    gnor = [],
    shade = [],
    thin = [],
    deep = new Float32Array(count),
    mouthX = face.mouth.x / MILLIMETRE,
    tint = kind.thin ? hair.map((v, i) => lerp(v, skin[i], kind.thin)) : hair,
    bare = tint.map((v, i) => lerp(v, skin[i], EDGE_SKIN)),
    // keeps a point of the beard grown from the face at (x, y, z) mm with the skin's normal n, as measured into m
    keep = (x, y, z, nx, ny, nz, m) => {
      at.push(x, y, z);
      grown.push((x + nx * m.length) * MILLIMETRE, (y + ny * m.length - m.hang) * MILLIMETRE, (z + nz * m.length) * MILLIMETRE);
      nor.push(nx, ny, nz);
      shade.push(m.tone);
      thin.push(m.sparse);
    };
  for (let i = 0; i < count; i++) {
    const q = i * 3,
      x = shellPoints[q] / MILLIMETRE,
      y = shellPoints[q + 1] / MILLIMETRE,
      z = shellPoints[q + 2] / MILLIMETRE;
    measure(kind, mouthX, x, y, z, channels, i * CHANNELS, _m, lod);
    deep[i] = _m.inside;
    keep(x, y, z, normals[q], normals[q + 1], normals[q + 2], _m);
  }
  const tris = [];
  for (let t = 0; t < idx.length; t += 3)
    if (deep[idx[t]] > 0 || deep[idx[t + 1]] > 0 || deep[idx[t + 2]] > 0) tris.push(idx[t], idx[t + 1], idx[t + 2]);
  // the beard's own normals, from the grown surface
  for (let k = 0; k < count * 3; k++) gnor.push(0);
  for (let t = 0; t < tris.length; t += 3) {
    const a = tris[t] * 3,
      b = tris[t + 1] * 3,
      c = tris[t + 2] * 3,
      ux = grown[b] - grown[a],
      uy = grown[b + 1] - grown[a + 1],
      uz = grown[b + 2] - grown[a + 2],
      vx = grown[c] - grown[a],
      vy = grown[c + 1] - grown[a + 1],
      vz = grown[c + 2] - grown[a + 2];
    for (const p of [a, b, c]) {
      gnor[p] += uy * vz - uz * vy;
      gnor[p + 1] += uz * vx - ux * vz;
      gnor[p + 2] += ux * vy - uy * vx;
    }
  }
  // Where the edge crosses the side from grid point i (inside) to j (outside): found by halving on the face itself, which the
  // grid only samples, so that the edge follows the line the face draws for it rather than the grid's steps. Kept for the
  // triangle on the side's other side.
  const crossings = new Map(),
    cross = (i, j) => {
      const key = i < j ? i * count + j : j * count + i;
      let vertex = crossings.get(key);
      if (vertex !== undefined) return vertex;
      const ri = rows[(i / columnCount) | 0],
        rj = rows[(j / columnCount) | 0],
        ai = angles[i % columnCount],
        aj = angles[j % columnCount];
      let low = 0,
        high = 1,
        t = 0.5;
      for (let s = 0; s <= EDGE_STEPS; s++) {
        t = s < EDGE_STEPS ? (low + high) / 2 : low;
        face.point(lerp(ri, rj, t), lerp(ai, aj, t), _o, _ch);
        measure(kind, mouthX, _o.x / MILLIMETRE, _o.y / MILLIMETRE, _o.z / MILLIMETRE, _ch, 0, _m, lod);
        if (s < EDGE_STEPS) {
          if (_m.inside > 0) low = t;
          else high = t;
        }
      }
      const a = i * 3,
        next = j * 3;
      vertex = shade.length;
      keep(
        _o.x / MILLIMETRE,
        _o.y / MILLIMETRE,
        _o.z / MILLIMETRE,
        lerp(normals[a], normals[next], t),
        lerp(normals[a + 1], normals[next + 1], t),
        lerp(normals[a + 2], normals[next + 2], t),
        _m,
      );
      for (let k = 0; k < 3; k++) gnor.push(lerp(gnor[a + k], gnor[next + k], t));
      crossings.set(key, vertex);
      return vertex;
    };
  const v = [0, 0, 0, 0, 0, 0],
    binding = {},
    tone = [0, 0, 0],
    // a point of the beard, set in the figure (v), and its colour
    set = i => {
      const q = i * 3;
      const k = shade[i],
        few = thin[i], // toward the edge the hairs thin and the skin shows between them
        // a near beard is lit at its edge as the skin under it is, so that the edge is no line of light or shade
        turned = lod ? 0 : few,
        size = turned ? Math.hypot(gnor[q], gnor[q + 1], gnor[q + 2]) || 1 : 1;
      for (let c = 0; c < 3; c++) {
        v[c] = grown[q + c] + nor[q + c] * LIFT * MILLIMETRE;
        v[c + 3] = turned ? lerp(gnor[q + c] / size, nor[q + c], turned) : gnor[q + c];
      }
      head.place(v);
      for (let c = 0; c < 3; c++) tone[c] = lerp(tint[c], bare[c], few) * k;
    },
    put = i => {
      set(i);
      head.bones(at[i * 3], at[i * 3 + 1], at[i * 3 + 2], binding);
      body.raw(v[0], v[1], v[2], v[3], v[4], v[5], tone[0], tone[1], tone[2], binding.bone, binding.other, binding.weight);
      if (binding.jawShare > 0.004) body.third(JAW_BONE, binding.jawShare);
    };
  // a triangle across the beard's edge is cut where the edge crosses its sides
  const cut = [],
    poly = [];
  for (let t = 0; t < tris.length; t += 3) {
    poly.length = 0;
    for (let e = 0; e < 3; e++) {
      const i = tris[t + e],
        j = tris[t + ((e + 1) % 3)];
      if (deep[i] > 0) poly.push(i);
      if (deep[i] > 0 !== deep[j] > 0) poly.push(deep[i] > 0 ? cross(i, j) : cross(j, i));
    }
    for (let f = 1; f + 1 < poly.length; f++) cut.push(poly[0], poly[f], poly[f + 1]);
  }
  if (lod) {
    for (const i of cut) put(i);
    return;
  }
  // a near beard is a patch of hair, its strands running down the face: across them is round the jaw
  const points = new Float32Array(shade.length * POINT),
    bones = p => {
      const q = (p / POINT) * 3;
      head.bones(at[q], at[q + 1], at[q + 2], binding);
      bones.bone = binding.bone;
      bones.other = binding.other;
      bones.weight = binding.weight;
      bones.jaw = binding.jawShare;
    };
  for (let i = 0; i < shade.length; i++) {
    set(i);
    points.set(v, i * POINT);
    points.set(tone, i * POINT + 6);
    points[i * POINT + 9] = (Math.atan2(at[i * 3], at[i * 3 + 2]) * ROUND_JAW) / STRANDS.span;
  }
  hairPatch(body, points, cut, bones);
}

export { BEARD_EDGE, beardKind, growBeard };
