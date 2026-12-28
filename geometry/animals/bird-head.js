/**
 * What a bird's head bears: the bill in its two jaws, the nostril, the eye in its ring of skin, and a hen's comb and wattles.
 *
 * @level part
 * @module
 */

import { dim as scaled } from '../../math/numbers/color.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { cross, mixed, unit } from '../../math/numbers/vectors.js';
import { BIRD_BONE } from './bird-frame.js';
import { BIRD_TAG } from './bird-mesh.js';

const DARK = [0.012, 0.01, 0.01],
  GAPE = 0.86; // where in the head the bill comes out of the feathers (0 the nape, 1 the face)

/**
 * Where the bill is and how it runs, for the frame's jaw and for whoever puts something in it.
 *
 * @returns {{ z: number, y: number, long: number }} The corner of the bill, and its length, metres.
 */
export function billOf(frame) {
  const { kind, nape } = frame,
    [long, , deep] = kind.head,
    { bill } = kind;
  return { z: nape[2] + long * GAPE, y: nape[1] - deep * 0.04, long: bill.length + long * (1 - GAPE) };
}

function drawBill(mesh, frame, plumage, rows, around) {
  const { bill } = frame.kind,
    { z, y, long } = billOf(frame),
    horn = plumage.horn,
    flat = bill.flat ?? 0,
    // how broad it is along it: to a point, or, as a duck's, broad to its rounded end
    broad = (t, power) => (flat ? lerp((1 - t) ** power, 1.08 * Math.sqrt(1 - sstep(0.72, 1.02, t) ** 2), flat) : (1 - t) ** power),
    upper = t => {
      // the ridge: level, then down over the tip
      const curve = t ** (2 + 1.6 * bill.hook),
        ridge = bill.depth * 0.56 * (1 - curve * (0.94 + bill.hook)) * (1 - 0.5 * flat * sstep(0.05, 0.6, t)),
        edge = -bill.depth * bill.hook * 0.62 * t ** 5 - bill.depth * 0.05 * Math.sin(t * 3.1);
      return {
        top: Math.max(ridge, edge + bill.depth * 0.03),
        edge,
        wide: (bill.width / 2) * broad(t, 0.62) * (1 + 0.1 * (1 - t)) + bill.depth * 0.012,
      };
    },
    lower = t => {
      const swell = bill.gonys * Math.exp(-(((t - 0.74) / 0.14) ** 2));
      return {
        top: -bill.depth * 0.05 * Math.sin(t * 3.1),
        edge: -bill.depth * (0.42 * (1 - 0.4 * flat) * (1 - t ** 2.1) + swell * 0.6) - bill.depth * 0.02,
        wide: (bill.width / 2) * 0.9 * broad(t, 0.66) + bill.depth * 0.01,
      };
    };
  for (const [half, reach, bone] of [
    [upper, 1, BIRD_BONE.head],
    [lower, 0.93, BIRD_BONE.jaw],
  ]) {
    const up = half === upper ? 1 : -1;
    let before = null;
    for (let i = 0; i <= rows; i++) {
      const t = i / rows,
        s = half(Math.min(t, 0.995)),
        ring = [],
        from = up > 0 ? s.edge : s.top,
        to = up > 0 ? s.top : s.edge;
      for (let j = 0; j <= around; j++) {
        const a = (j / around) * Math.PI,
          c = Math.cos(a),
          u = Math.sin(a) ** 0.8,
          p = [c * s.wide, y + lerp(from, to, u), z + long * reach * t],
          n = unit([c * 1.2, up * Math.sin(a), 0.25 + 0.6 * t * t]);
        let col = scaled(horn, 0.82 + 0.3 * u - 0.16 * t * (1 - u));
        if (plumage.cere && up > 0 && t > 0.12 && t < 0.4) col = mixed(col, plumage.cere, u);
        if (plumage.spot && up < 0 && t > 0.6 && t < 0.86) col = mixed(col, plumage.spot, sstep(0.3, 0.8, u));
        if (u < 0.05) col = scaled(col, 0.4); // the line where the jaws meet
        ring.push(mesh.point(p, n, col, BIRD_TAG.horn, bone));
      }
      if (before) {
        for (let j = 0; j < around; j++)
          up > 0
            ? mesh.square(before[j], before[j + 1], ring[j], ring[j + 1])
            : mesh.square(ring[j], ring[j + 1], before[j], before[j + 1]);
        // the inside of the jaw
        up > 0
          ? mesh.square(before[0], before[around], ring[0], ring[around])
          : mesh.square(ring[0], ring[around], before[0], before[around]);
      }
      before = ring;
    }
  }
  if (rows < 5) return;
  mesh.bothSides(
    () => {
      const t = plumage.cere ? 0.42 : 0.34,
        s = upper(t),
        p = [s.wide * 0.86, y + s.top * 0.52, z + long * t],
        size = frame.kind.bill.depth * 0.09;
      disc(mesh, p, unit([1, 0.5, 0.1]), [[1, size, 0]], () => DARK, BIRD_TAG.horn, 8, 2.1);
    },
    bone => bone,
  );
}

// Rings about a point facing n: [share of the radius, radius, how far out], coloured ring by ring.
function disc(mesh, at, n, rings, colour, tag, around, long = 1) {
  const ahead = unit(cross([0, 1, 0], n)), // forward along the head for the side +x
    up = unit(cross(n, ahead)),
    bone = BIRD_BONE.head,
    middle = mesh.point(
      at.map((v, k) => v + n[k] * (rings.height ?? 0)),
      n,
      colour(0),
      tag,
      bone,
    );
  let before = null;
  rings.forEach(([, radius, out, leans = 0, own = tag], i) => {
    const ring = [];
    for (let j = 0; j < around; j++) {
      const a = (j / around) * Math.PI * 2,
        c = Math.cos(a) * radius * long,
        s = Math.sin(a) * radius;
      ring.push(
        mesh.point(
          at.map((v, k) => v + ahead[k] * c + up[k] * s + n[k] * out),
          unit(n.map((v, k) => v + (ahead[k] * Math.cos(a) + up[k] * Math.sin(a)) * leans)),
          colour(i + 1),
          own,
          bone,
        ),
      );
    }
    for (let j = 0; j < around; j++) {
      const k = (j + 1) % around;
      if (before) mesh.square(ring[j], ring[k], before[j], before[k]);
      else mesh.triangle(middle, ring[j], ring[k]);
    }
    before = ring;
  });
}

const EYE_AT = 0.36; // along the head
function eyeAt({ kind }, shape, size) {
  const angle = 0.3,
    n0 = shape.normal(EYE_AT, angle),
    n = unit([n0[0], n0[1] * 0.5, n0[2] * 0.5]);
  // (a bare face lies over the feathers: the eye stands as much further out)
  return { n, centre: shape.point(EYE_AT, angle).map((v, k) => v - n[k] * size * (kind.comb ? -0.06 : 0.18)) };
}

function drawEye(mesh, frame, shape, plumage, around) {
  const { kind } = frame,
    size = kind.head[2] * (kind.eye ?? 0.19),
    at = EYE_AT,
    { n, centre } = eyeAt(frame, shape, size),
    ring = plumage.ring ?? scaled(plumage.body(at, 0, 0.5), 0.42),
    // the round of the eye: pupil, iris, the dark rim under the lids, then the lids themselves
    rings = [
      [0.5, size * 0.52, size * 0.47, 0.45, BIRD_TAG.eye],
      [0.5, size * 0.56, size * 0.45, 0.5, BIRD_TAG.eye],
      [0.9, size * 0.88, size * 0.26, 0.9, BIRD_TAG.eye],
      [1, size * 0.98, size * 0.18, 0.4, BIRD_TAG.horn],
      [1.1, size * 1.12, size * 0.26, 0.2, BIRD_TAG.horn],
      [1.3, size * 1.34, size * 0.02, 0.7, BIRD_TAG.horn],
    ],
    colours = [DARK, DARK, plumage.iris, scaled(plumage.iris, 0.7), DARK, ring, scaled(ring, 0.8)];
  rings.height = size * 0.56;
  mesh.bothSides(
    () => disc(mesh, centre, n, rings, i => colours[i], BIRD_TAG.eye, around),
    bone => bone,
  );
}

// The ridge over the eye of a bird of prey: it stands out as a roof, lowest towards the bill, and shades the eye.
function drawBrow(mesh, frame, shape, plumage, steps) {
  const { kind } = frame,
    size = kind.head[2] * (kind.eye ?? 0.19),
    { n, centre } = eyeAt(frame, shape, size),
    ahead = unit(cross([0, 1, 0], n)),
    up = unit(cross(n, ahead)),
    colour = plumage.body(0.5, 0.2, 0.4),
    // from under the lid out to the lip, over it, and back into the crown: up and out from the eye's middle, in its radii
    section = [
      [0.72, 0.1, -0.9],
      [0.66, 1.12, -0.5],
      [0.86, 1.2, 0.4],
      [1.5, 0.45, 0.9],
      [2.1, -0.35, 1],
    ];
  mesh.bothSides(
    () => {
      let before = null;
      for (let i = 0; i <= steps; i++) {
        const along = lerp(-1.75, 1.9, i / steps),
          full = Math.cos((along / 2) * 1.45) * kind.brow,
          row = section.map(([high, out, faces], j) =>
            mesh.point(
              centre.map(
                (v, k) =>
                  v +
                  size *
                    (ahead[k] * along * 0.95 +
                      up[k] * (high - 0.17 * along - 0.1 * along * along) +
                      n[k] * (out * full - 0.55 * (1 - full) - 0.12 * along * along)),
              ),
              unit(n.map((v, k) => v * (1 - Math.abs(faces) * 0.6) + up[k] * faces)),
              scaled(colour, j < 2 ? 0.45 : 0.95),
              BIRD_TAG.feather,
              BIRD_BONE.head,
            ),
          );
        if (before) for (let j = 1; j < row.length; j++) mesh.square(before[j - 1], before[j], row[j - 1], row[j]);
        before = row;
      }
    },
    bone => bone,
  );
}

// A hen's comb, in points along the crown, her wattles under the jaw and the bare red skin of the face.
function drawComb(mesh, frame, shape, plumage) {
  const { kind } = frame,
    [long, wide, deep] = kind.head,
    red = plumage.comb,
    points = 5,
    steps = points * 2 + 2,
    rows = [];
  for (let i = 0; i <= steps; i++) {
    const at = lerp(0.02, 0.86, i / steps),
      s = shape.row(at),
      foot = [0, s.y + s.up * 0.86, s.z],
      tall = deep * kind.comb * (0.55 + 0.75 * Math.sin((i / steps) * Math.PI)) * (i % 2 ? 0.9 : 0.6);
    rows.push([foot, [0, foot[1] + tall, s.z - long * 0.1 * (i % 2)]]);
  }
  mesh.bothSides(
    () => {
      let before = null;
      for (const [foot, top] of rows) {
        const n = [1, 0.1, 0],
          row = [
            mesh.point([wide * 0.2, foot[1], foot[2]], n, scaled(red, 0.75), BIRD_TAG.horn, BIRD_BONE.head),
            mesh.point([wide * 0.13, lerp(foot[1], top[1], 0.55), foot[2]], n, red, BIRD_TAG.horn, BIRD_BONE.head),
            mesh.point([0, top[1], top[2]], unit([0.6, 1, 0]), scaled(red, 1.15), BIRD_TAG.horn, BIRD_BONE.head),
          ];
        if (before) for (let k = 0; k < 2; k++) mesh.square(row[k], row[k + 1], before[k], before[k + 1]);
        before = row;
      }
      // the wattle: a flat lobe that hangs from the lower jaw
      const section = shape.row(0.12),
        hang = deep * 1.15;
      let last = null;
      for (let i = 0; i <= 5; i++) {
        const t = i / 5,
          w = long * 0.17 * Math.sin(Math.PI * (0.18 + 0.82 * t)),
          y = section.y - section.down * 0.55 - hang * t,
          x = wide * (0.32 + 0.16 * Math.sin(t * 2)),
          row = [-1, 0, 1].map(k =>
            mesh.point(
              [x + (k ? 0 : wide * 0.12), y, section.z + k * w],
              unit([1, 0, k * 0.5]),
              scaled(red, 0.8 + 0.3 * t),
              BIRD_TAG.horn,
              BIRD_BONE.jaw,
            ),
          );
        if (last) for (let k = 0; k < 2; k++) mesh.square(last[k], last[k + 1], row[k], row[k + 1]);
        last = row;
      }
      // the bare face: it lies on the round of the head, and the eye stands out of it
      const around = 14,
        rings = [0, 0.45, 0.8, 1].map((r, i) =>
          Array.from({ length: around }, (_, j) => {
            const a = (j / around) * Math.PI * 2,
              ragged = i === 3 ? 1 + 0.08 * Math.sin(a * 5 + 1) : 1,
              at = 0.36 + Math.cos(a) * r * ragged * 0.2,
              angle = 0.12 + Math.sin(a) * r * ragged * 0.8,
              n = shape.normal(at, angle);
            return mesh.point(
              shape.point(at, angle).map((v, k) => v + n[k] * deep * (i === 3 ? -0.01 : 0.05)),
              n,
              scaled(red, 0.95 - 0.08 * i),
              BIRD_TAG.horn,
              BIRD_BONE.head,
            );
          }),
        );
      for (let i = 1; i < rings.length; i++)
        for (let j = 0; j < around; j++) {
          const k = (j + 1) % around;
          mesh.square(rings[i][j], rings[i][k], rings[i - 1][j], rings[i - 1][k]);
        }
    },
    bone => bone,
  );
}

/**
 * Draws them at a level of detail: 2 near, 1 middle, 0 far.
 *
 * @param {import('./bird-mesh.js').BirdMesh} mesh The bird's mesh so far; added to.
 * @param {object} frame Its measures (`birdFrame`).
 * @param {object} shape The outline of its body (`bodyShape`).
 * @param {object} plumage Its colours (`plumageOf`).
 */
export function drawHead(mesh, frame, shape, plumage, detail) {
  if (detail > 0) drawBill(mesh, frame, plumage, detail > 1 ? 11 : 3, detail > 1 ? 8 : 4);
  else drawFarBill(mesh, frame, plumage);
  if (detail > 0) drawEye(mesh, frame, shape, plumage, detail > 1 ? 16 : 6);
  if (frame.kind.brow && detail > 0) drawBrow(mesh, frame, shape, plumage, detail > 1 ? 10 : 4);
  if (frame.kind.comb && detail > 0) drawComb(mesh, frame, shape, plumage);
}

function drawFarBill(mesh, frame, plumage) {
  const { bill } = frame.kind,
    { z, y, long } = billOf(frame),
    p = (x, yy, n) => mesh.point([x, y + yy, z], n, plumage.horn, BIRD_TAG.horn, BIRD_BONE.head),
    a = p(0, bill.depth * 0.55, [0, 1, 0]),
    b = p(bill.width / 2, -bill.depth * 0.3, [1, 0, 0]),
    c = p(-bill.width / 2, -bill.depth * 0.3, [-1, 0, 0]),
    tip = mesh.point([0, y - bill.depth * bill.hook * 0.4, z + long], [0, 0, 1], plumage.horn, BIRD_TAG.horn, BIRD_BONE.head);
  mesh.triangle(a, tip, b);
  mesh.triangle(a, c, tip);
  mesh.triangle(b, tip, c);
}
