/**
 * An eye in its socket: a dark wet ball sunk in the hollow the skull's field leaves for it, and over it two lids that cover it above and below. The
 * opening is an almond: a slit drawn down towards the nose at its inner corner, rounder at its outer one, the upper lid the fuller arch. Each lid has a
 * wet black margin with a thickness of its own, a crease, and a fold of skin that runs out into the face, lying on the body's own field and wearing the
 * coat that grows there, so that nothing shows where the eye ends and the head begins. The pupil is a disc, a slit, or the long level bar of a grazing animal
 * (creature-iris.js). Given bones for them, the ball turns in its socket and the upper lid comes down over it: the lid is a part of a sphere that turns
 * about the line through the two corners of the eye ({@link lidHinge}), its fold drawn after it.
 *
 * @level part
 * @module
 */

import { lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { BONE } from '../../motion/animals/quadruped-rig.js';
import { reachSkin } from './creature-drape.js';
import { deepIris, plainIris } from './creature-iris.js';

/**
 * @typedef {object} SocketEye In the lengths of the builder's frame.
 * @property {number[]} at The ball's middle.
 * @property {number} r Its radius.
 * @property {number[]} face The unit way it looks.
 * @property {number[]} up A unit direction towards the brow, square to `face`.
 * @property {number} side 1 or -1: which way across, along up x face, its outer corner is.
 * @property {number[]} open [half-width, height of the upper lid's edge, depth of the lower's], in the ball's radii.
 * @property {number} reach How far out from the ball's middle the lids run into the face, in its radii: past the socket's own edge.
 * @property {number} [sink] How far under the skin their outermost edge is, in radii (0.02): more on a face of deep hollows.
 * @property {number} [inset] How much less than `reach` they run out on the inner corner's side, as a share of it (0): on a face that turns away there.
 * @property {number} [under] How far down they run, as a share of `reach` (1): less where the cheek rises close under the eye.
 * @property {number} [settle] How far the lids' last roll takes the light of the skin it runs into, 0 (as it lies itself) to 1.
 * @property {number} [brim] How thick the lids' wet margins are (1).
 * @property {number} [soft] How softly the lids pass from the ball on to the face, in radii (0: with a crease).
 * @property {number} [plunge] How deep a settled eye's lids go down at the inner corner, 0 to 1 (1).
 * @property {number} [tilt] How far the outer corner is raised, radians.
 * @property {number} [droop] How far the inner corner is drawn down, in the ball's radii (0.1).
 * @property {number} [hood] How heavy the fold over the upper lid is: 1 as in cattle and horses, 0 none.
 * @property {number} iris The iris's radius, in the ball's radii: what is outside it is the ball's own dark edge.
 * @property {number[]} irisColour
 * @property {[number, number]} pupil Half its width and half its height, in the ball's radii.
 * @property {number} [level] How far the pupil is turned from the line across the opening towards `up`, radians: a grazing beast's bar lies level, whatever
 *   the slope of the lids (`levelOf`); without it a slit stands along `up` and a bar lies along the lids.
 * @property {number[]} [pupilColour] The pupil's colour (black).
 * @property {(p: number[], n: number[]) => number[]} skin The coat at a point of the head and the way out of it there: [r, g, b, tag].
 * @property {object} field The body's field (creature-field.js), which the lids run out on to.
 * @property {number[]} edge The colour of the lids' margins.
 * @property {number[]} [rim] The colour of the eyeball's outer rim beyond the iris (defaults to the iris's darkened edge).
 * @property {number | number[]} wet The tag or hide chart of the ball, and
 * @property {number | number[]} margin of the margins.
 * @property {number} [deep] How far the middle of the iris lies behind the clear front of the ball, in radii; a plain iris lies on it.
 * @property {number} [night] How wide the pupil of a deep one opens in the dark, as a share of the iris (0.8).
 * @property {number[]} [thirdLid] The colour of the third lid, which shows as a small fold at the inner corner; none if not given.
 * @property {number} bone
 * @property {number} [ballBone] The bone the ball turns with, and
 * @property {number} [lidBone] the one that brings the upper lid down; both are `bone` where they are not given.
 * @property {number} [limb] The crowd limb index when writing into a `HideBuilder`.
 * @property {number} segments Points round it.
 * @property {number[]} [glint] The colour of a small light caught high on the ball, which shows the eye where no lamp or sun does.
 * @property {number} [lashes] How long the upper lid's lashes are, in the ball's radii; none if not given.
 * @property {number} [lashTo] How far round from the outer corner they grow, as a share of the half circle (0.84).
 * @property {number} [lashTag] Their tag, the margins' if not given.
 */
const LASHES = 38,
  SUNK = 0.4, // how far behind the ball's middle the way out to the skin is felt for, in radii
  // The lids from the ball out: how far each ring is on its way from the opening's edge to the rim, how far it stands off the ball's middle in
  // radii (the upper lid's, the lower's), how much of the coat's colour it has against the margin's, how light it is, and how far the upper one goes with
  // the lid as it shuts.
  LIDS = [
    [0, 1.0, 1.0, 0, 1, 1],
    [0.015, 1.1, 1.06, 0, 1.6, 1],
    [0.09, 1.15, 1.09, 0.25, 0.9, 1],
    [0.24, 1.15, 1.08, 0.85, 0.95, 0.94],
    [0.4, 1.08, 1.05, 1, 0.62, 0.55],
    [0.6, 1.2, 1.08, 1, 1, 0.1],
    [1, 0.6, 0.6, 1, 1, 0],
  ],
  HUGS = 0.8, // where soft lids have a ring more, which lies on the face itself,
  // and their lower one keeps to the ball on its way there, so that no step is left to throw a shadow
  SOFT_LIDS = [
    ...LIDS.slice(0, 4),
    [0.4, 1.08, 1.02, 1, 0.62, 0.55],
    [0.6, 1.2, 0.99, 1, 1, 0.1],
    [HUGS, 0.8, 0.8, 1, 1, 0.03],
    LIDS.at(-1),
  ],
  INNER = 1.1, // how much further out than the outer corner the inner one is
  FOLD = { from: 0.7, out: 1.012, bulge: 0.05, rows: 6 }; // the third lid: how far round to the inner corner it begins (radians to either side), how far out it lies

/**
 * @param {import('../builder/builder.js').GB} builder
 * @param {SocketEye} options
 */
function socketEye(builder, options) {
  const { at, r: radius, face, up, side, open, reach, edge, bone, segments: n } = options,
    { field, skin, droop = 0.1, hood = 1, sink = 0.02, inset = 0, settle = 0, soft = 0, brim = 1, plunge = 1, under = 1 } = options,
    across = [up[1] * face[2] - up[2] * face[1], up[2] * face[0] - up[0] * face[2], up[0] * face[1] - up[1] * face[0]].map(v => v * side),
    cosTilt = Math.cos(options.tilt ?? 0),
    sinTilt = Math.sin(options.tilt ?? 0),
    // a unit way out from the ball's middle, (u, v) across and up it
    wayAt = (u, v) => {
      const a = u * cosTilt - v * sinTilt,
        b = u * sinTilt + v * cosTilt,
        f = Math.sqrt(Math.max(0, 1 - a * a - b * b));
      return [0, 1, 2].map(c => across[c] * a + up[c] * b + face[c] * f);
    },
    ball = (u, v, size) => {
      const way = wayAt(u, v);
      return [...at.map((c, i) => c + way[i] * radius * size), ...way];
    },
    // a corner: [place and normal, colour, tag, how far it goes with the lid]; what is the ball's turns with it
    put = (q, col, tag, share = 0, ballOwn = false) => {
      const own = ballOwn ? (options.ballBone ?? bone) : bone;
      if (builder.point)
        return builder.index.push(
          builder.point([q[0], q[1], q[2]], [q[3], q[4], q[5]], col, tag, [own, 0, 1], options.limb ?? builder.leg),
        );
      builder.tv = tag;
      if (share && options.lidBone !== undefined)
        builder.raw(q[0], q[1], q[2], q[3], q[4], q[5], col[0], col[1], col[2], options.lidBone, own, share);
      else builder.raw(q[0], q[1], q[2], q[3], q[4], q[5], col[0], col[1], col[2], own, own, 1);
    },
    // two rings of n corners joined, each corner [place and normal, colour, tag]
    join = (inner, outer, ballOwn = false) => {
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n,
          tri = [inner[j], outer[j], outer[k], inner[j], outer[k], inner[k]];
        for (const i of side > 0 ? [0, 1, 2, 3, 4, 5] : [0, 2, 1, 3, 5, 4]) put(tri[i][0], tri[i][1], tri[i][2], tri[i][3], ballOwn);
      }
    },
    round = make => Array.from({ length: n }, (_, j) => make((j / n) * TAU)),
    [wide, high, low] = open;
  (options.deep ? deepIris : plainIris)(options, { ball, join: (inner, outer) => join(inner, outer, true), segments: n });

  // the edge of the lids at the angle a round the eye, the outer corner at 0 and the inner one, a slit drawn down to the nose, half way round
  const lidAt = a => {
      const c = Math.cos(a),
        s = Math.sin(a),
        inner = sstep(0.1, 1, -c),
        arch = Math.abs(s) ** lerp(0.95, 1.75, inner);
      return [wide * c * (1 + (INNER - 1) * inner), (s > 0 ? high * (1 - 0.14 * c) : -low * (1 + 0.12 * c)) * arch - droop * inner * inner];
    },
    // a point of the lids (u, v) across and up from the ball's middle: on a ball `size` radii wide, or on the face where that stands further out
    over = (u, v, size, lift) => {
      const a = u * cosTilt - v * sinTilt,
        b = u * sinTilt + v * cosTilt,
        from = at.map((c, i) => c + (across[i] * a + up[i] * b - face[i] * SUNK) * radius),
        skinned = reachSkin(field, from, face, 4 * radius) / radius - SUNK + lift,
        round = Math.sqrt(Math.max(0, size * size - a * a - b * b)),
        near = soft && Math.max(0, soft - Math.abs(skinned - round)),
        h = Math.max(skinned, round) + (near && (near * near) / (4 * soft));
      return from.map((c, i) => c + face[i] * (h + SUNK) * radius);
    },
    rings = soft ? SOFT_LIDS : LIDS,
    lids = rings.map(([k, upper, lower, coated, light, goes]) =>
      round(a => {
        const [u, v] = lidAt(a),
          sin = Math.sin(a),
          // at the inner corner the face is a ridge and its net lies under the field: settled, the lids end deeper there
          inner = settle * plunge * sstep(sin > 0 ? -0.1 : 0.2, 0.85, -Math.cos(a)),
          above = sstep(-0.35, 0.5, sin),
          on = k > 0.2 ? k : k * brim,
          gu = lerp(u, reach * Math.cos(a) * (1 - inset * Math.max(0, -Math.cos(a))), on),
          gv = lerp(v, reach * (sin < 0 ? under : 1) * sin * (1 - inset * Math.max(0, -Math.cos(a))), on),
          size = 1 + (lerp(lower, upper, above) - 1) * lerp(1, hood, k > 0.3 ? above : 0) * (k > 0.2 ? 1 : brim),
          p =
            k < 0.2
              ? ball(gu, gv, size).slice(0, 3)
              : over(gu, gv, size, k === HUGS ? 0.004 : k < 1 ? 0.03 - (k > 0.5 ? 0.42 : 0.1) * inner : -sink - 0.7 * inner),
          coat = coated ? skin(p, face) : null,
          shade = lerp(1, light, k > 0.3 && k < 0.5 ? lerp(0.45, 1, above * hood) * (1 - Math.min(1, inner)) : 1),
          col = coat ? edge.map((e, i) => lerp(e, coat[i], coated) * shade) : edge.map(e => e * shade);
        return [p, col, coated > 0.5 ? coat[3] : options.margin, sin > 0 ? goes * (k > 0.2 ? sstep(0, 0.3, sin) : 1) : 0];
      }),
    ),
    // each corner's normal from the rings beside it, so that the lids' rolls and the crease are lit as they lie
    normals = lids.map((ring, i) =>
      ring.map((_, j) => {
        const a = lids[Math.max(0, i - 1)][j][0],
          b = lids[Math.min(lids.length - 1, i + 1)][j][0],
          c = ring[(j + n - 1) % n][0],
          d = ring[(j + 1) % n][0],
          out = b.map((v, k) => v - a[k]),
          on = d.map((v, k) => (v - c[k]) * side),
          m = [out[1] * on[2] - out[2] * on[1], out[2] * on[0] - out[0] * on[2], out[0] * on[1] - out[1] * on[0]],
          l = Math.hypot(...m) || 1;
        return m.map(v => v / l);
      }),
    );
  for (const [j, corner] of lids[lids.length - 1].entries()) fieldNormal(field, corner[0], radius * 0.2, normals[lids.length - 1][j]);
  if (settle) {
    const own = [0, 0, 0];
    for (let i = LIDS.length - 2; i < lids.length - 1; i++)
      for (const [j, corner] of lids[i].entries()) {
        const n = normals[i][j];
        fieldNormal(field, corner[0], radius * 0.2, own);
        for (let c = 0; c < 3; c++) n[c] = lerp(n[c], own[c], settle);
      }
  }
  lids.forEach((ring, i) => ring.forEach((corner, j) => (corner[0] = [...corner[0], ...normals[i][j]])));
  for (let i = 1; i < lids.length; i++) join(lids[i - 1], lids[i]);
  if (options.thirdLid) thirdLid(options, { lidAt, ball, put, side });
  if (options.lashes) lashes(options, { lidAt, ball, across, put });
}

// The third lid: a wet fold in the inner corner of the eye, from the edge of the lids there to an edge of its own, which bows out over the iris.
function thirdLid({ thirdLid: colour, wet }, { lidAt, ball, put, side }) {
  const rim = i => lidAt(Math.PI - FOLD.from + (2 * FOLD.from * i) / FOLD.rows),
    [a, b] = [rim(0), rim(FOLD.rows)],
    free = i => {
      const t = i / FOLD.rows;
      return [lerp(a[0], b[0], t) + FOLD.bulge * Math.sin(Math.PI * t), lerp(a[1], b[1], t)];
    },
    pale = colour.map(c => c * 1.5),
    corner = ([u, v], size, col) => [ball(u, v, size), col, wet];
  for (let i = 0; i < FOLD.rows; i++) {
    const quad = [
      corner(free(i), FOLD.out, pale),
      corner(rim(i), FOLD.out + 0.02, colour),
      corner(rim(i + 1), FOLD.out + 0.02, colour),
      corner(free(i + 1), FOLD.out, pale),
    ];
    for (const k of side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) put(...quad[k]);
  }
}

/**
 * How far the level line across an eye is turned from the line across its opening: the `level` of a pupil that lies level with the head at rest.
 *
 * @param {{ face: number[], up: number[], side: number }} o The eye, as `socketEye` takes it, in a frame whose y is upward.
 * @returns {number} Radians, towards `up` at the outer corner.
 */
function levelOf({ face, up, side }) {
  const across = [up[1] * face[2] - up[2] * face[1], up[2] * face[0] - up[0] * face[2], up[0] * face[1] - up[1] * face[0]].map(
      v => v * side,
    ),
    flat = [face[2] * side, 0, -face[0] * side],
    along = v => flat[0] * v[0] + flat[2] * v[2];
  return Math.atan2(along(up), along(across));
}

/**
 * What an upper lid turns about to shut: the line through the two corners of the eye.
 *
 * @param {SocketEye} o The eye, as `socketEye` takes it: `at`, `r`, `face`, `up`, `side`, `open`, `tilt` and `droop` are read.
 * @returns {{ at: number[], axis: number[], shut: number }} A point of the line, its unit direction, and how far round it the lid turns to meet the
 *   lower one, radians.
 */
function lidHinge({ at, r, face, up, side, open: [wide, high, low], tilt = 0, droop = 0.1 }) {
  const across = [up[1] * face[2] - up[2] * face[1], up[2] * face[0] - up[0] * face[2], up[0] * face[1] - up[1] * face[0]].map(
      v => v * side,
    ),
    lean = tilt + Math.atan2(droop, wide * (1 + INNER)), // the inner corner is drawn down
    axis = [0, 1, 2].map(c => side * (across[c] * Math.cos(lean) + up[c] * Math.sin(lean)));
  return { at: at.map((c, i) => c - up[i] * droop * 0.5 * r), axis, shut: Math.asin(high) + Math.asin(low) };
}

/**
 * Hangs the eyeballs and the upper lids of a beast on their bones (motion/animals/quadruped-rig.js).
 *
 * @param {number[][]} joints Its joints by the numbers of `BONE`, written into: those of a head without such eyes lie on the head's.
 * @param {{ at: number[], lid: object, look?: number[] }[] | null | undefined} eyes The left one and the right one: the ball's middle, `lidHinge`'s hinge and,
 *   for eyes at the sides of a head, the way each looks.
 * @param {(place: number[]) => number[]} place Where a point of the builder's frame is among the joints.
 * @returns {object[] | undefined} What `setEyes` (motion/animals/creature-eyes.js) turns them by: each lid's hinge, and `look`.
 */
function hangEyes(joints, eyes, place) {
  for (let i = 0; i < 2; i++) {
    joints[BONE.eyeL + i] = eyes ? place(eyes[i].at) : joints[BONE.head];
    joints[BONE.lidL + i] = eyes ? place(eyes[i].lid.at) : joints[BONE.head];
  }
  return eyes?.map(({ lid, look }) => ({ ...lid, look }));
}

// The way out of a field at a point, written into `out`.
function fieldNormal(field, [x, y, z], h, out) {
  const g = [
      field.at(x + h, y, z) - field.at(x - h, y, z),
      field.at(x, y + h, z) - field.at(x, y - h, z),
      field.at(x, y, z + h) - field.at(x, y, z - h),
    ],
    l = Math.hypot(...g) || 1;
  for (let c = 0; c < 3; c++) out[c] = g[c] / l;
}

// The upper lid's lashes: out from its edge, then hanging over the ball, longest in the middle and to the back.
function lashes({ r: radius, face, up, edge, margin, lashTag = margin, lashTo = 0.84, lashes: long }, { lidAt, ball, across, put }) {
  for (let j = 0; j < LASHES; j++) {
    const t = (j + 0.5) / LASHES,
      a = lerp(0.12, lashTo, t) * Math.PI,
      own = ((j * 0.618) % 1) - 0.5,
      [u, v] = lidAt(a),
      root = ball(u, v + 0.03, 1.09),
      length = radius * long * (0.55 + 0.45 * Math.sin(a)) * (1 + 0.35 * own),
      fan = Math.cos(a) * 0.45 + 0.25 * own,
      point = (out, drop) => [0, 1, 2].map(c => root[c] + (face[c] * out - up[c] * drop + across[c] * fan * out) * length),
      half = [0, 1, 2].map(c => across[c] * radius * 0.022),
      mid = point(0.55, 0.12 + 0.12 * own),
      tip = point(0.85, 0.52 + 0.2 * own),
      wide = (p, k) => p.slice(0, 3).map((c, i) => c + half[i] * k);
    for (const point of [
      wide(root, -1),
      wide(root, 1),
      wide(mid, 0.8),
      wide(root, -1),
      wide(mid, 0.8),
      wide(mid, -0.8),
      wide(mid, -0.8),
      wide(mid, 0.8),
      tip,
    ])
      put([...point, ...up], edge, lashTag);
  }
}

export { hangEyes, levelOf, lidHinge, socketEye };
