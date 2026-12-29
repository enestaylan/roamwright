/**
 * The eyes of a person's near head (person-head.js): the ball with its clear dome, the lids' edges and the wet line along them,
 * the red flesh at the inner corner, and how the upper lid turns to shut. Every sheet closes on its neighbour, so no lid leaves a
 * gap at any turn.
 *
 * ```js
 * const turned = lidShare(0.5); // how far the lid has come when the eye is half shut
 * ```
 *
 * @level part
 * @need eyes that blink with the lid drawn over the ball
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { HEAD, HEAD_BONES } from '../bodies/figure-bones.js';
import { FLESH } from './flesh-mesh.js';
import { addSheet, mirrored } from './flesh-sheet.js';
import { EYE } from './head-form.js';
import { lidEdge } from './head-mesh-folds.js';

/** How far the upper lids turn about the eyes to close (radians). */
const SHUT = 0.74;
const FINE = 10000, // the eye's own coordinate, in shares of its ball
  BYTE = 255,
  LINED = 0.45, // how dark the upper lid's edge is, where the lashes stand in it
  FORWARD = 1.1, // how much the lower lid's edge is lit as if it looked forward: it looks up, and light from behind the head would lie on it as a bright line
  // how high over the pupil the edge of the upper lid lies at rest (millimetres; the iris reaches 6), where along it that is measured, and
  // between which shares of its whole way it is found there
  AT_REST = { open: 3.5, along: 0.47, least: 0, most: 0.6 };

// How much of the lids' turning each place of the upper lid takes, by its share t along the lid: as much as brings its edge down
// to the lower lid's.
const lidTurn = [];
for (let i = 0; i <= 40; i++) {
  const [, up, front] = lidEdge(clamp(i / 40, 0.001, 0.999), 1),
    low = lidEdge(clamp(i / 40, 0.001, 0.999), -1)[1],
    y = up - EYE.at[1],
    z = front - EYE.at[2],
    turned = y * Math.cos(SHUT) - z * Math.sin(SHUT);
  lidTurn.push(clamp((low + 0.1 - up) / Math.min(-0.01, turned - y), 0, 1));
}
/**
 * How far down the upper lid's skin has moved at a share of its closing: the lid is drawn over the ball, and does not turn with it
 * evenly.
 *
 * @param {number} t How far the eye is shut, 0 to 1.
 * @returns {number} The share of its turn, 0 to 1.
 */
const lidShare = t => {
  const s = clamp(t, 0, 1) * 40,
    i = Math.min(39, Math.floor(s));
  return lerp(lidTurn[i], lidTurn[i + 1], s - i);
};

const CORNEA = [0.496, 0.653], // half the iris's breadth, and the round of the clear dome over it, in shares of the ball
  BALL_RINGS = [0, 0.09, 0.18, 0.27, 0.36, 0.44, 0.5, 0.56, 0.64, 0.78, 0.98, 1.22, 1.5],
  BALL_SEGMENTS = 28;
/**
 * The outline of the ball, with its clear dome, at an angle from its line of sight.
 *
 * @param {number} polar The angle, radians.
 * @returns {number[]} How far out it is, in shares of the ball, and which way it faces there (radians from the line of sight).
 */
function ballAt(polar) {
  const [iris, dome] = CORNEA,
    limbus = Math.asin(iris),
    middle = Math.cos(limbus) - Math.sqrt(dome * dome - iris * iris);
  if (polar >= limbus * 1.12) return [1, polar];
  const s = Math.sin(polar),
    c = Math.cos(polar),
    r = middle * c + Math.sqrt(Math.max(0, dome * dome - middle * middle * s * s)),
    on = sstep(limbus * 1.12, limbus * 0.9, polar);
  return [lerp(1, r, on), lerp(polar, Math.asin(clamp((r * s) / dome, -1, 1)), on)];
}

const forward = ([x, y, z]) => {
  const l = Math.hypot(x, y, z + FORWARD);
  return [x / l, y / l, (z + FORWARD) / l];
};

// The whites of a dark people's eyes are not so bright, nor the flesh about them.
const whitesOf = skin => lerp(0.5, 1, sstep(0.01, 0.3, skin[1]));

/**
 * The lids' edges, whose skin turns in to the ball, the wet line between, and the corner's red flesh.
 *
 * @param {Function} add Adds a point of the lids to the face's mesh.
 * @param {-1 | 1} side Left or right.
 * @param {object} o
 * @param {object} o.mesh The head's mesh.
 * @param {object} o.warp The person's own shape of face.
 * @param {object} o.person Who it is: their skin and their eyes' colour.
 */
function eyelids(add, flesh, side, { mesh, warp, person, ball }) {
  const centre = warp(mirrored(EYE.at, side), [0, 0, 0]),
    { skin, warmth } = person,
    dim = (whitesOf(skin) * (person.eyeWhites ?? 1)) ** 2,
    rim = skin.map((v, k) => v * lerp(1, [1, 0.72, 0.68][k], 0.5 + 0.5 * warmth)),
    wet = skin.map((v, k) => lerp(v, [0.62, 0.3, 0.27][k] * dim, 0.5)),
    upper = mesh.loops.upperLid,
    lower = [upper[0], ...mesh.loops.lowerLid, upper[upper.length - 1]],
    onBall = (p, r) => {
      const d = p.map((v, k) => v - centre[k]),
        l = Math.hypot(...d);
      return d.map((v, k) => centre[k] + (v / l) * r);
    },
    shares = upper.map(i => mesh.share[i]);
  for (const [up, loop] of [
    [1, upper],
    [-1, lower],
  ]) {
    const last = loop.length - 1,
      rows = [0, 0.45, 1].map(inward =>
        shares.map((q, i) => {
          const at = [0, 1, 2].map(k => mesh.at[loop[i] * 3 + k]),
            [x, y, z] = i && i < last ? lidEdge(q, up, lerp(EYE.lid, EYE.ball, inward)) : [at[0], at[1], at[2] - 2 * inward],
            // the edge is rounded: its middle stands a little into the opening
            p = inward ? [x, y - up * 0.22 * Math.sin(Math.PI * inward * 0.7), z] : at;
          return mirrored(p, side);
        }),
      );
    addSheet(
      flesh,
      side * up > 0 ? rows : rows.map(r => r.slice().reverse()),
      (p, out) => {
        warp(p, out);
        return out;
      },
      (at, n, row, c) => {
        const i = side * up > 0 ? c : last - c,
          q = shares[i],
          bones = up > 0 ? [HEAD_BONES.lid, lidShare(q), HEAD, 1] : [HEAD, 1],
          // the ends of the inner row lie where the lids meet; between them it lies on the ball
          near = row === 2 ? Math.hypot(at[0] - centre[0], at[1] - centre[1]) < ball * 0.97 : false;
        add(
          near ? onBall(at, ball + 0.08) : at,
          up > 0 ? n : forward(n),
          row === 2 ? wet : up > 0 ? rim.map(v => v * LINED) : rim,
          0,
          row * 8,
          up > 0 ? 150 : 185,
          0,
          row === 2 ? FLESH.wet : FLESH.skin,
          bones,
        );
      },
    );
  }
  // the wet line, a thread of water lying along the lower lid on the ball
  const thread = [];
  for (let r = 0; r < 3; r++)
    thread.push(
      shares.slice(2, -2).map(q => {
        const inner = warp(mirrored(lidEdge(q, -1, EYE.ball), side), [0, 0, 0]);
        return onBall([inner[0], inner[1] + r * 0.32, inner[2]], ball + [0.42, 0.24, 0.03][r]);
      }),
    );
  addSheet(
    flesh,
    side > 0 ? thread.map(r => r.slice().reverse()) : thread,
    (p, out) => {
      for (let k = 0; k < 3; k++) out[k] = p[k];
      return out;
    },
    (at, n) => add(at, forward([n[0] * 0.5, 0.6, 0.4]), [0.27, 0.18, 0.16], 0, 0, 200, 0, FLESH.wet, [HEAD, 1]),
  );
  // the flesh behind the lids, from one to the other: red at the inner corner, where a small mound of it lies
  const ROWS = 7,
    back = Array.from({ length: ROWS }, (_, r) =>
      shares.map((q, i) => {
        const [a, b] = [upper[i], lower[i]].map(j => [0, 1, 2].map(k => mesh.at[j * 3 + k])),
          s = r / (ROWS - 1),
          mound = Math.exp(-(((q - 0.085) / 0.05) ** 2)) * Math.sin(Math.PI * s),
          p = [lerp(a[0], b[0], s), lerp(a[1], b[1], s) + 0.5 * (0.5 - s) * 2, lerp(a[2], b[2], s) - 1.7 + 1.9 * mound],
          // in the middle it lies behind the face of the ball
          round = EYE.ball ** 2 - (p[0] - EYE.at[0]) ** 2 - (p[1] - EYE.at[1]) ** 2;
        if (round > 0) p[2] = Math.min(p[2], EYE.at[2] + Math.sqrt(round) - 0.9);
        return mirrored(p, side);
      }),
    );
  // it stays behind the face of this person's own ball, however deep their eyes are set
  const behind = (p, out) => {
    warp(p, out);
    const face = (ball + 0.2) ** 2 - (out[0] - centre[0]) ** 2 - (out[1] - centre[1]) ** 2;
    if (face > 0) out[2] = Math.min(out[2], centre[2] + Math.sqrt(face) - 0.9);
    return out;
  };
  addSheet(flesh, side > 0 ? back : back.map(r => r.slice().reverse()), behind, (at, n, r, c) => {
    const q = shares[side > 0 ? c : shares.length - 1 - c],
      red = sstep(0.2, 0.08, q);
    add(at, n, [0.6 * dim, lerp(0.34, 0.2, red) * dim, lerp(0.3, 0.17, red) * dim], 0, 0, 190, 0, FLESH.wet, [HEAD, 1]);
  });
}

/**
 * The ball of an eye.
 *
 * @param {Function} add Adds a point to the face's mesh.
 * @param {object} flesh The mesh itself.
 * @param {-1 | 1} side Left or right.
 * @param {object} o
 * @param {Function} o.warp The person's own shape of face.
 * @param {object} o.person Who it is: their skin and their eyes' colour.
 * @param {number} o.ball Its radius (millimetres).
 */
function eyeball(add, flesh, side, { warp, person, ball }) {
  const centre = warp(mirrored(EYE.at, side), [0, 0, 0]),
    whites = whitesOf(person.skin) * (person.eyeWhites ?? 1),
    first = flesh.count,
    bone = HEAD_BONES.eye[side < 0 ? 0 : 1],
    tag = FLESH.eye + (person.slit ? 0.5 : 0);
  for (const polar of BALL_RINGS)
    for (let j = 0; j < BALL_SEGMENTS; j++) {
      const a = (j / BALL_SEGMENTS) * Math.PI * 2,
        [reach, faces] = ballAt(polar),
        way = [Math.sin(polar) * Math.cos(a), Math.sin(polar) * Math.sin(a), Math.cos(polar)],
        n = [Math.sin(faces) * Math.cos(a), Math.sin(faces) * Math.sin(a), Math.cos(faces)],
        // the upper lid and its lashes shade the ball under them, the corners lie deeper
        shade = 1 - 0.55 * sstep(-0.08, 0.36, way[1]) - 0.3 * sstep(0.45, 0.95, Math.abs(way[0])) - 0.18 * sstep(-0.2, -0.5, way[1]);
      add(
        way.map((v, k) => centre[k] + v * reach * ball),
        n,
        person.iris,
        way[0] * reach * FINE,
        way[1] * reach * FINE,
        clamp(shade, 0.1, 1) * whites * BYTE,
        side * BYTE,
        tag,
        [bone, 1],
      );
    }
  for (let r = 1; r < BALL_RINGS.length; r++)
    for (let j = 0; j < BALL_SEGMENTS; j++) {
      const k = (j + 1) % BALL_SEGMENTS,
        [a, b, c, d] = [(r - 1) * BALL_SEGMENTS + j, (r - 1) * BALL_SEGMENTS + k, r * BALL_SEGMENTS + k, r * BALL_SEGMENTS + j].map(
          i => first + i,
        );
      if (r > 1) flesh.triangle(a, c, b);
      flesh.triangle(a, d, c);
    }
}

/**
 * How far the lids are drawn down at rest from as they are sculpted, as the motion takes it (motion/people/biped-posture.js,
 * naturalEyelidClosure, which eases it): so far that their edge lies where this face has it.
 *
 * @param {object} person
 * @param {number} [person.open] How far this person's eyes are open.
 * @param {object} warp The person's own shape of face.
 * @returns {number} The share, 0 open to 1 shut.
 */
function lidsAtRest({ open = AT_REST.open }, warp) {
  const eye = warp(EYE.at, [0, 0, 0]),
    edge = warp(lidEdge(AT_REST.along, 1), [0, 0, 0]),
    [y, z] = [edge[1] - eye[1], edge[2] - eye[2]],
    takes = lidShare(AT_REST.along);
  let [low, high] = [AT_REST.least, AT_REST.most];
  for (let i = 0; i < 12; i++) {
    const raw = (low + high) / 2,
      turn = raw * raw * (3 - 2 * raw) * SHUT;
    if (lerp(y, y * Math.cos(turn) - z * Math.sin(turn), takes) > open) low = raw;
    else high = raw;
  }
  return high;
}

export { SHUT, ballAt, eyeball, eyelids, lidShare, lidsAtRest };
