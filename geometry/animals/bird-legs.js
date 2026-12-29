/**
 * A bird's legs: the thigh and shank in their feathers, the bare tarsus in its scales, three toes before and one behind with their joints and claws, and the webs of a
 * bird that swims.
 *
 * @level part
 * @module
 */

import { dim as scaled } from '../../math/numbers/color.js';
import { clamp, lerp, TAU } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { BIRD_BONE, sideBone } from './bird-frame.js';
import { BIRD_TAG, feather } from './bird-mesh.js';
import { ownOf } from './bird-plumage.js';

const HANGS = 0.52; // how long the feathers of the thigh are, of the body's half width

// Rings about a line, each [x, y, z, half across, half fore and aft], square to y or, for a toe, to the way it runs.
function tube(mesh, rows, around, colour, bindOf, tag, flat = null) {
  let before = null;
  rows.forEach((station, i) => {
    const prev = rows[Math.max(0, i - 1)],
      next = rows[Math.min(rows.length - 1, i + 1)],
      ring = [];
    for (let j = 0; j < around; j++) {
      const a = (j / around) * TAU,
        cos = Math.cos(a),
        u = Math.sin(a),
        narrowing = (prev[3] + prev[4] - next[3] - next[4]) / 2;
      let point, n;
      if (flat) {
        // along a toe: `flat` is the way it points in the ground's plane, its underside pressed flat
        const down = u < 0 ? 0.6 : 1,
          run = Math.hypot(next[0] - prev[0], next[2] - prev[2]) || 1;
        point = [station[0] + flat[2] * cos * station[3], station[1] + u * station[4] * down, station[2] - flat[0] * cos * station[3]];
        n = unit([flat[2] * cos + (flat[0] * narrowing) / run, u, -flat[0] * cos + (flat[2] * narrowing) / run]);
      } else {
        const run = Math.abs(next[1] - prev[1]) || 1;
        point = [station[0] + cos * station[3], station[1], station[2] + u * station[4]];
        n = unit([cos, -narrowing / run, u]);
      }
      const b = bindOf(i);
      ring.push(mesh.point(point, n, colour(i, a, n), tag(i), b[0], b[1], b[2]));
    }
    if (before) for (let j = 0; j < around; j++) mesh.square(before[j], before[(j + 1) % around], ring[j], ring[(j + 1) % around]);
    before = ring;
  });
}

const TOES = [
  [0.02, 1, 3], // turned out from straight ahead (radians), its length, its joints
  [0.44, 0.78, 3],
  [-0.4, 0.74, 2],
];

function drawToe(mesh, frame, plumage, bone, turn, long, joints, girth, detail) {
  const { foot, kind } = frame,
    way = [Math.sin(turn), 0, Math.cos(turn)],
    rows = [],
    claw = long * kind.claw,
    toe = long - claw,
    steps = detail > 1 ? joints * 3 : 2,
    at = l => [foot[0] + way[0] * l, 0, foot[2] + way[2] * l],
    add = (l, y, w, h) => {
      const p = at(l);
      rows.push([p[0], foot[1] + y, p[2], w, h]);
    };
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      // swollen at each joint, where the pads are
      swell = 1 + (detail > 1 ? 0.2 * Math.cos(t * joints * TAU) : 0),
      w = girth * lerp(1, 0.62, t) * swell;
    add(toe * t, w * 0.62, w, w * 0.95);
  }
  const base = girth * 0.5;
  for (const [t, y, w] of detail > 1
    ? [
        [0.3, 1.3, 0.85],
        [0.65, 1, 0.5],
        [1, 0.15, 0.06],
      ]
    : [[1, 0.2, 0.05]])
    add(toe + claw * t, base * y, base * w, base * w * 1.1);
  const horn = plumage.leg,
    nail = scaled(plumage.horn, 0.6);
  tube(
    mesh,
    rows,
    detail > 1 ? 7 : 3,
    (i, a) => (i > steps ? nail : scaled(horn, (0.8 + 0.25 * Math.max(0, Math.sin(a))) * (i % 2 ? 1.06 : 0.86))),
    () => [bone, bone, 1],
    () => BIRD_TAG.horn,
    way,
  );
}

function drawWebs(mesh, frame, plumage, bone, toe) {
  const { foot } = frame,
    colour = scaled(plumage.leg, 0.86),
    onFoot = (turn, l, y) =>
      mesh.point(
        [foot[0] + Math.sin(turn) * l, foot[1] + y, foot[2] + Math.cos(turn) * l],
        [0, 1, 0],
        colour,
        BIRD_TAG.horn,
        bone,
        bone,
        1,
        0.3,
      );
  for (const [turn, share] of TOES.slice(1).map(t => [t[0], t[1]])) {
    const root = onFoot(turn / 2, toe * 0.04, toe * 0.045),
      a = onFoot(TOES[0][0], toe * 0.86, toe * 0.02),
      b = onFoot(turn / 2, toe * 0.66, toe * 0.014),
      c = onFoot(turn, toe * share * 0.86, toe * 0.02);
    if (turn > 0) {
      mesh.triangle(root, a, b);
      mesh.triangle(root, b, c);
    } else {
      mesh.triangle(root, b, a);
      mesh.triangle(root, c, b);
    }
  }
}

// The middle and the half widths of a tube of rows [x, y, z, half width, half depth], the highest first, at a height.
function roundAt(rows, y) {
  let i = 0;
  while (i < rows.length - 2 && rows[i + 1][1] > y) i++;
  const share = clamp((rows[i][1] - y) / (rows[i][1] - rows[i + 1][1]), 0, 1);
  return rows[i].map((v, k) => lerp(v, rows[i + 1][k], share));
}

/**
 * The leg of a side at a level of detail: 2 near, 1 middle, 0 far.
 *
 * @param {import('./bird-mesh.js').BirdMesh} mesh The bird's mesh so far; added to.
 * @param {object} frame Its measures (`birdFrame`).
 * @param {object} plumage Its colours (`plumageOf`).
 * @returns {void}
 */
export function drawLeg(mesh, frame, plumage, side, detail) {
  const { kind, r: radius, knee, ankle, foot } = frame,
    shin = kind.tarsus * (kind.shin ?? 0.044),
    shank = sideBone(side, BIRD_BONE.shank),
    tarsus = sideBone(side, BIRD_BONE.tarsus),
    toes = sideBone(side, BIRD_BONE.toes),
    down = t => lerp(knee[1], ankle[1], t),
    // the feathered part: from inside the flank to above the heel, full above and narrowing
    thigh = [
      [-0.35, 0.44, 0.6],
      [-0.05, 0.46, 0.66],
      [0.25, 0.36, 0.52],
      [0.52, 0.24, 0.33],
      [0.76, 0.14, 0.18],
      [0.9, 0.07, 0.08],
    ].map(([t, w, d]) => [
      knee[0] - radius * 0.12 * (1 - t),
      down(t),
      knee[2],
      Math.max(shin * 1.3, w * radius),
      Math.max(shin * 1.3, d * radius),
    ]);
  tube(
    mesh,
    detail ? thigh : [thigh[1], thigh[3], thigh[5]],
    detail > 1 ? 14 : detail ? 8 : 4,
    (i, a, n) => plumage.body(2.6, Math.min(n[1], 0) - 0.3, ownOf(i, 51)),
    i => (detail && i < 2 ? [shank, BIRD_BONE.trunk, i ? 0.8 : 0.4] : [shank, shank, 1]),
    () => BIRD_TAG.feather,
  );
  if (detail > 1) {
    // and the feathers over it, hanging down
    for (let row = 0; row < 7; row++) {
      const t = 0.02 + row * 0.115,
        round = roundAt(thigh, down(t)),
        below = roundAt(thigh, down(t) - radius * HANGS), // where its tips lie: over the flesh, which would else come through them
        n = 11 - row;
      for (let j = 0; j < n; j++) {
        const own = ownOf(row, j + 60),
          a = ((j + 0.5 * (row % 2) + 0.3 * own) / n) * TAU,
          cos = Math.cos(a),
          u = Math.sin(a);
        feather(mesh, {
          path: t2 => ({
            p: [
              round[0] + cos * lerp(round[3], below[3], t2) * (1 + 0.12 * t2 - 0.06 * t2 * t2),
              down(t) - radius * HANGS * t2,
              round[2] + u * lerp(round[4], below[4], t2) * (1 + 0.12 * t2 - 0.06 * t2 * t2),
            ],
            n: unit([cos, -0.15, u]),
          }),
          half: Math.max(radius * 0.11, round[3] * 0.62),
          rows: 2,
          shaft: false,
          tip: 0.35,
          colour: t2 => plumage.contour(2.6, -0.4, own, t2),
          bind: { bone: shank },
        });
      }
    }
  }
  const heel = shin * 1.45,
    scales = detail > 1 ? 13 : detail ? 3 : 1,
    rows = [];
  // from under the feathers over the heel down to the foot
  if (detail) rows.push([ankle[0], down(0.8), ankle[2], shin * 1.15, shin * 1.2], [ankle[0], down(0.95), ankle[2], heel, heel * 1.1]);
  for (let i = 0; i <= scales; i++) {
    const t = i / scales,
      swell = t < 0.12 || t > 0.9 ? 1.3 : 1;
    rows.push([ankle[0], lerp(ankle[1], foot[1] + shin * 0.5, t), ankle[2], shin * swell, shin * swell * 1.18]);
  }
  tube(
    mesh,
    rows,
    detail > 1 ? 9 : detail ? 5 : 3,
    // broad scales down the front, the skin finer behind
    (i, a) =>
      kind.booted
        ? scaled(plumage.body(2.6, -0.4, ownOf(i, 52)), 1.1)
        : scaled(plumage.leg, (Math.sin(a) > 0.2 ? (i % 2 ? 1.1 : 0.8) : 0.82) * (0.92 + 0.12 * Math.cos(a))),
    i => (detail && i < 2 ? [shank, tarsus, i ? 0.6 : 1] : i === rows.length - 1 ? [tarsus, toes, 0.4] : [tarsus, tarsus, 1]),
    () => (kind.booted ? BIRD_TAG.feather : BIRD_TAG.horn),
  );
  if (!detail) return drawFarFoot(mesh, frame, plumage, toes);
  if (kind.booted && detail > 1) drawBoot(mesh, frame, plumage, side, shin);
  const girth = shin * (kind.webbed ? 0.72 : 0.86);
  for (const [turn, long, joints] of TOES) drawToe(mesh, frame, plumage, toes, turn, kind.toe * long, joints, girth, detail);
  if (kind.webbed) drawWebs(mesh, frame, plumage, toes, kind.toe);
  drawToe(mesh, frame, plumage, toes, Math.PI + 0.25, kind.toe * (kind.webbed ? 0.22 : 0.6), 1, girth * 0.92, detail);
}

// The feathers of a booted leg, from the heel down to the toes.
function drawBoot(mesh, { ankle, foot }, plumage, side, shin) {
  const rows = 7,
    around = 8,
    bone = sideBone(side, BIRD_BONE.tarsus),
    high = ankle[1] - foot[1];
  for (let row = 0; row < rows; row++)
    for (let j = 0; j < around; j++) {
      const own = ownOf(row + 20, j + 80),
        a = ((j + 0.5 * (row % 2) + 0.3 * own) / around) * TAU,
        n = [Math.cos(a), 0.1, Math.sin(a)],
        top = ankle[1] + shin * 0.8 - (high * 0.94 * row) / rows;
      feather(mesh, {
        path: t => {
          const off = shin * (1.25 + 0.35 * t);
          return { p: [ankle[0] + n[0] * off, top - high * 0.24 * t, ankle[2] + n[2] * off * 1.15], n };
        },
        half: shin * 0.62,
        rows: 2,
        shaft: false,
        tip: 0.35,
        colour: t => plumage.contour(2.6, -0.4, own, t),
        bind: { bone },
      });
    }
}

function drawFarFoot(mesh, frame, plumage, bone) {
  const { foot, kind } = frame,
    p = (x, z) => mesh.point([foot[0] + x, foot[1] + 0.001, foot[2] + z], [0, 1, 0], plumage.leg, BIRD_TAG.horn, bone),
    l = kind.toe;
  mesh.triangle(p(-l * 0.32, l * 0.7), p(l * 0.36, l * 0.7), p(0, -l * 0.35));
}
