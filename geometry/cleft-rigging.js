/**
 * The rigging of a cleft harbour (cleft-harbour.js): broad nets slung from rim to rim over the water, and the people who live
 * on them. Heavy hawsers cross the cut square to it at even intervals, each sagging in one curve from rim to rim, with ropes
 * along both rims between them; the net between two hawsers is a sheet ({@link netSheets}) that droops further, most in the
 * middle of the cut, to be drawn with a net texture rather than built cord by cord. On the hawsers lie plank platforms with huts
 * of weathered boards under roofs of hides, or lean-to sheds; slack sway-lines run down from the hawsers to the mooring rings in
 * the faces below them, and a few lines hang straight down to the water.
 *
 * {@link netPlan} works out where every knot hangs (the same for building and for a scene that hangs things on the net);
 * {@link buildRigging} builds it into one geometry builder. Worker-safe; deterministic for a seed.
 * @module
 */

import * as THREE from 'three';
import { dim } from '../math/color.js';
import { lerp } from '../math/scalar.js';

const ROPE_SIDES = 3; // a rope's sides: three read as round from any side at a rope's width
const LINE_PIECES = 8; // straight pieces along a slack line's curve
const HUT_TILT = 0.18; // radians: the most a platform leans with the net under it

// A rope from a to b ([x, y, z]) of radius r: a prism without ends, which reads as a round line from any side.
function rope(builder, a, b, r, colour) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2],
    len = Math.hypot(dx, dy, dz) || 1,
    tx = dx / len,
    ty = dy / len,
    tz = dz / len;
  // two ways across the rope: one level, one the other way round it
  let px = -tz,
    pz = tx,
    pl = Math.hypot(px, pz);
  if (pl < 1e-6) ((px = 1), (pz = 0), (pl = 1));
  px /= pl;
  pz /= pl;
  const qx = ty * pz,
    qy = tz * px - tx * pz,
    qz = -ty * px;
  for (let k = 0; k < ROPE_SIDES; k++) {
    const t0 = (k / ROPE_SIDES) * Math.PI * 2,
      t1 = ((k + 1) / ROPE_SIDES) * Math.PI * 2,
      n0 = [Math.cos(t0) * px + Math.sin(t0) * qx, Math.sin(t0) * qy, Math.cos(t0) * pz + Math.sin(t0) * qz],
      n1 = [Math.cos(t1) * px + Math.sin(t1) * qx, Math.sin(t1) * qy, Math.cos(t1) * pz + Math.sin(t1) * qz];
    for (const [p, n] of [
      [a, n0],
      [b, n0],
      [b, n1],
      [a, n0],
      [b, n1],
      [a, n1],
    ])
      builder.raw(p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r, n[0], n[1], n[2], ...colour);
  }
}

// A slack line from a to b sagging `sag` metres at its middle below the straight chord, in LINE_PIECES straight pieces.
function slackLine(builder, a, b, sag, r, colour) {
  let last = a;
  for (let k = 1; k <= LINE_PIECES; k++) {
    const t = k / LINE_PIECES,
      p = [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)];
    rope(builder, last, p, r, colour);
    last = p;
  }
}

/**
 * Where a cleft's nets hang: the rims' points paired across the cut about every `mesh` metres along it, where both rims stand
 * high enough over the water, and each crossing's knots from its left rim to its right. A crossing a low rim leaves out ends a
 * sweep of net, and the next begins a new one. In each sweep every `hawser`-th crossing from its first is a hawser that sags
 * only with the span, so the hawsers stand evenly; a sweep ends at its last hawser. The net between two hawsers droops further,
 * most in the middle of the cut.
 * @param {import('./cleft-plan.js').Cleft} cleft - The cleft.
 * @param {object} o - The harbour's look (cleft-harbour.js, its defaults under it).
 * @param {import('./cleft-plan.js').CleftEdgePoint[]} rimEdge - The rim, a point every `faceStep` metres.
 * @param {number[]} tops - The ground's height behind each rim point.
 * @param {number} ledgeTop - The ledges' top.
 * @returns {{ rows: { a: number, b: number, along: number, sweep: number, hawser: boolean, knots: number[][] }[], across: number }}
 *   Each crossing (`a` and `b` its rim points' indices) with its knots [x, y, z] in the kit's space (x = u, z = -v), and how
 *   many pieces a crossing is cut into.
 */
export function netPlan(cleft, o, rimEdge, tops, ledgeTop) {
  const { from, to, mesh, sag, drop, droop, hawser } = o.net,
    left = [],
    right = [];
  for (let i = 0; i < rimEdge.length; i++) {
    const p = rimEdge[i];
    if (p.side > 0) left.push(i);
    else if (p.side < 0) right.push(i);
  }
  right.reverse();
  const crossings = [];
  let sweep = 0,
    broken = false;
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    const a = rimEdge[left[i]];
    if (a.along < from * cleft.length || a.along > to * cleft.length) continue;
    const ya = tops[left[i]] + o.parapet - drop,
      yb = tops[right[i]] + o.parapet - drop;
    if (Math.min(ya, yb) < ledgeTop + 6) {
      broken = crossings.length > 0; // no net where the rims stand low over the water
      continue;
    }
    const last = crossings[crossings.length - 1];
    if (last && !broken && a.along - last.along < mesh) continue;
    if (broken) sweep++;
    broken = false;
    crossings.push({ a: left[i], b: right[i], ya, yb, along: a.along, sweep });
  }
  const spanOf = c => Math.hypot(rimEdge[c.b].u - rimEdge[c.a].u, rimEdge[c.b].v - rimEdge[c.a].v),
    across = Math.max(2, Math.round(Math.max(0, ...crossings.map(spanOf)) / mesh));
  // each crossing's place in its sweep: a hawser where the count from the sweep's start comes round, and at its two ends
  const rows = crossings.map((c, k) => {
    let start = k,
      end = k;
    while (start > 0 && crossings[start - 1].sweep === c.sweep) start--;
    while (end + 1 < crossings.length && crossings[end + 1].sweep === c.sweep) end++;
    const step = (k - start) % hawser,
      isHawser = step === 0,
      // the share of the way from the hawser before to the next: the net droops most halfway between them
      between = step / hawser,
      a = rimEdge[c.a],
      b = rimEdge[c.b],
      span = spanOf(c),
      knots = [];
    for (let j = 0; j <= across; j++) {
      const t = j / across,
        middle = 4 * t * (1 - t);
      knots.push([
        lerp(a.u, b.u, t),
        lerp(c.ya, c.yb, t) - span * sag * middle - droop * Math.sin(Math.PI * between) * middle ** 0.6,
        -lerp(a.v, b.v, t),
      ]);
    }
    return {
      a: c.a,
      b: c.b,
      along: c.along,
      sweep: c.sweep,
      hawser: isHawser,
      knots,
      last: start + Math.floor((end - start) / hawser) * hawser,
    };
  });
  // each sweep ends at its last hawser, and a sweep of one hawser carries no net
  const kept = rows.filter((row, k) => k <= row.last);
  return {
    rows: kept.filter(row => kept.some(other => other.sweep === row.sweep && other !== row)).map(({ last: _last, ...row }) => row),
    across,
  };
}

/**
 * The sheets of net between each sweep's hawsers: for every sweep a grid through its rows' knots, with each point's distance
 * in metres across the cut along its row (`u`) and along the cut from the sweep's first row (`v`), so a net texture can be laid
 * on it at its own mesh. Positions are as the knots give them (a caller may move the knots into its world first).
 * @param {{ rows: { sweep: number, knots: number[][] }[] }} plan - A net plan ({@link netPlan}), its knots in any one space.
 * @returns {{ position: Float32Array, uv: Float32Array, index: Uint32Array }[]} One grid of triangles per sweep.
 */
export function netSheets({ rows }) {
  const sweeps = [];
  for (const row of rows) {
    const sweep = sweeps.at(-1)?.id === row.sweep ? sweeps.at(-1) : sweeps[sweeps.push({ id: row.sweep, rows: [] }) - 1];
    sweep.rows.push(row.knots);
  }
  return sweeps
    .filter(s => s.rows.length > 1)
    .map(({ rows: grid }) => {
      const width = grid[0].length,
        position = new Float32Array(grid.length * width * 3),
        uv = new Float32Array(grid.length * width * 2),
        index = new Uint32Array((grid.length - 1) * (width - 1) * 6);
      let along = 0,
        n = 0;
      grid.forEach((knots, r) => {
        if (r) {
          const mid = width >> 1;
          along += Math.hypot(...[0, 1, 2].map(c => knots[mid][c] - grid[r - 1][mid][c]));
        }
        let across = 0;
        knots.forEach((p, j) => {
          if (j) across += Math.hypot(...[0, 1, 2].map(c => p[c] - knots[j - 1][c]));
          const k = r * width + j;
          position.set(p, k * 3);
          uv[k * 2] = across;
          uv[k * 2 + 1] = along;
        });
        if (r)
          for (let j = 0; j + 1 < width; j++) {
            const a = (r - 1) * width + j,
              b = a + width;
            index.set([a, b, a + 1, a + 1, b, b + 1], n);
            n += 6;
          }
      });
      return { position, uv, index };
    });
}

/**
 * Builds a cleft harbour's nets, platforms, huts, sheds and lines into one geometry builder, in the kit's space.
 * @param {object} wood - A geometry builder (`add` and `raw`, as GeometryBuilder).
 * @param {ReturnType<typeof netPlan>} plan - The nets' knots.
 * @param {object} o - The harbour's look (cleft-harbour.js).
 * @param {object} at - What the lines are tied to: `waterEdge` (the cut's water line, point for point with the rim),
 *   `water` (its level) and `rng` (the harbour's seeded random numbers).
 * @param {(hex: number, jitter?: number, random?: () => number) => number[]} color - sRGB hex to linear colour.
 * @param {Function} transform - Transform matrix helper (TRS).
 * @returns {number} How many platforms the nets carry.
 */
export function buildRigging(wood, plan, o, { waterEdge, water, rng }, color, transform) {
  const { rope: radius, hawserRope } = o.net,
    ropeColour = color(o.rope),
    cord = dim(ropeColour, 0.92),
    { rows, across } = plan;
  rows.forEach((row, k) => {
    const next = rows[k + 1],
      K = row.knots;
    // the hawsers across the cut (the net between them is a sheet: netSheets)
    if (row.hawser) for (let j = 0; j < across; j++) rope(wood, K[j], K[j + 1], hawserRope, ropeColour);
    if (!next || next.sweep !== row.sweep) return;
    const N = next.knots;
    // the net's edges tied along both rims
    rope(wood, K[0], N[0], hawserRope, ropeColour);
    rope(wood, K[across], N[across], hawserRope, ropeColour);
  });
  // the platforms lie on the hawsers, clear of each sweep's ends
  const beds = rows.filter((row, k) => row.hawser && rows[k - 1]?.sweep === row.sweep && rows[k + 1]?.sweep === row.sweep);
  let platforms = 0;
  if (beds.length)
    for (let h = 0; h < o.huts.count; h++) {
      const row = beds[Math.floor(rng() * beds.length)],
        t = 0.22 + rng() * 0.56,
        j = Math.min(across - 1, Math.floor(t * across)),
        f = t * across - j,
        p = row.knots[j],
        q = row.knots[j + 1],
        knot = [lerp(p[0], q[0], f), lerp(p[1], q[1], f), lerp(p[2], q[2], f)],
        run = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1,
        turn = Math.atan2(-(q[2] - p[2]), q[0] - p[0]) + (rng() - 0.5) * 0.3,
        tilt = Math.max(-HUT_TILT, Math.min(HUT_TILT, Math.atan((q[1] - p[1]) / run)));
      netHut(wood, knot, turn, tilt, rng() < 0.62, o.huts, rng, color, transform);
      platforms++;
    }
  // sway-lines from the net down to the rings in the faces, slack; one in three a line hanging straight to near the water
  const hawsers = rows.filter(row => row.hawser);
  for (let l = 0; l < o.lines && hawsers.length; l++) {
    // from a hawser, in its own crossing: a sway-line from near its end down to the ring below that end, or a line straight down
    const row = hawsers[Math.floor(rng() * hawsers.length)],
      leftEnd = rng() < 0.5,
      j = l % 3 === 2 ? 2 + Math.floor(rng() * (across - 3)) : leftEnd ? 1 : across - 1,
      knot = row.knots[j];
    if (l % 3 === 2) {
      const end = [knot[0], water + 2.5 + rng() * 4, knot[2]];
      rope(wood, knot, end, radius * 0.8, cord);
      wood.add(cube(), dim(ropeColour, 0.7), transform(end[0], end[1] - 0.35, end[2], 0.32, 0.35, 0.32, rng() * 3)); // its block
      continue;
    }
    const tie = waterEdge[j * 2 < across ? row.a : row.b],
      end = [tie.u, water + o.ringHeight, -tie.v],
      length = Math.hypot(end[0] - knot[0], end[1] - knot[1], end[2] - knot[2]);
    slackLine(wood, knot, end, length * (0.05 + rng() * 0.05), radius * 0.8, cord);
  }
  return platforms;
}

// Scratch for placing a hut's parts in its own frame.
const hutFrame = new THREE.Matrix4(),
  placed = new THREE.Matrix4(),
  hutTurn = new THREE.Euler(),
  hutTurned = new THREE.Quaternion(),
  hutAt = new THREE.Vector3(),
  ONE = new THREE.Vector3(1, 1, 1);

let sharedCube = null;
const cube = () => (sharedCube ??= new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));

// A platform of driftwood planks on two bearers lying on the net at `knot`, across the cut along `turn` and leaning with the net
// by `tilt`; on it a hut of weathered boards under a roof of hides with an angled hood over its flue, or a lean-to shed of
// boards open at its front. In the hut's frame x runs across the cut, y up and z along it, its door to +z.
function netHut(wood, knot, turn, tilt, hut, look, rng, color, transform) {
  const { plank, walls, roof, shedRoof } = look,
    w = hut ? 3.4 + rng() * 1.6 : 2.6 + rng() * 1.4,
    d = hut ? 3 + rng() * 1.4 : 2.2 + rng() * 1.2,
    h = hut ? 2.1 + rng() * 0.4 : 1.7 + rng() * 0.3,
    drift = () => color(rng() < 0.5 ? plank : walls, 0.14, rng), // each board its own weathering
    hide = () => color(roof, 0.16, rng);
  hutTurn.set(0, turn, tilt, 'YXZ');
  hutFrame.compose(hutAt.set(knot[0], knot[1] + 0.2, knot[2]), hutTurned.setFromEuler(hutTurn), ONE);
  const put = (x, y, z, sx, sy, sz, colour, ry = 0, rx = 0, rz = 0) =>
    wood.add(cube(), colour, placed.multiplyMatrices(hutFrame, transform(x, y, z, sx, sy, sz, ry, rx, rz)));
  // the bearers along the cut, and the planks across them, each its own length and a little askew
  for (const s of [-1, 1]) put(s * (w / 2 - 0.2), -0.22, 0, 0.24, 0.22, d + 1.6, drift());
  const deck = d + 1.2,
    boards = Math.max(4, Math.round(deck / 0.6));
  for (let i = 0; i < boards; i++)
    put(
      (rng() - 0.5) * 0.4,
      0,
      -deck / 2 + ((i + 0.5) * deck) / boards,
      w + 0.9 + rng() * 0.7,
      0.1,
      deck / boards - 0.06,
      drift(),
      (rng() - 0.5) * 0.06,
    );
  const floor = 0.1;
  if (hut) {
    // the walls in panels of boards, each leaning its own way a little; posts at the corners standing proud of them
    const panel = (cx, cz, len, alongX) => {
      const n = Math.max(2, Math.round(len / 1.4));
      for (let i = 0; i < n; i++) {
        const at = -len / 2 + ((i + 0.5) * len) / n,
          lean = (rng() - 0.5) * 0.05,
          tall = h * (0.95 + rng() * 0.06);
        if (alongX) put(cx + at, floor, cz, len / n + 0.04, tall, 0.1, drift(), 0, lean);
        else put(cx, floor, cz + at, 0.1, tall, len / n + 0.04, drift(), 0, 0, lean);
      }
    };
    panel(0, -d / 2, w, true);
    panel(0, d / 2, w, true);
    panel(-w / 2, 0, d, false);
    panel(w / 2, 0, d, false);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put((sx * w) / 2, floor, (sz * d) / 2, 0.16, h + 0.25, 0.16, drift());
    put(0, floor, d / 2 + 0.06, 0.9, 1.6, 0.04, dim(color(walls), 0.3)); // the doorway
    // the roof: hides over a ridge pole, each slope two hides along the hut and two down it, the lower steeper as they sag
    const pitch = 0.36,
      ridge = floor + h + (w / 2) * Math.tan(pitch) * 0.85;
    put(0, ridge - 0.05, 0, 0.14, 0.12, d + 0.9, drift());
    for (const s of [-1, 1])
      for (const [share, slope] of [
        [0.25, pitch * 0.85],
        [0.72, pitch * 1.25],
      ])
        for (const sz of [-1, 1]) {
          const x = s * (w / 2 + 0.4) * share,
            y = ridge - Math.tan(pitch) * Math.abs(x) - 0.04;
          put(x, y, (sz * (d + 0.8)) / 4 + (rng() - 0.5) * 0.2, (w / 2 + 0.5) * 0.55, 0.06, (d + 0.8) / 2 + 0.15, hide(), 0, 0, -s * slope);
        }
    // the flue at the back, and its hood angled off the wind
    put(w / 4, ridge - 0.5, -d / 4, 0.42, 1.2, 0.42, dim(hide(), 0.85));
    put(w / 4 + 0.1, ridge + 0.75, -d / 4, 0.7, 0.1, 0.62, dim(hide(), 0.8), 0, 0, 0.9);
  } else {
    // the back wall of boards standing to ragged heights, a board or two at each side, and planks laid down from the back
    const n = Math.max(3, Math.round(w / 0.55));
    for (let i = 0; i < n; i++)
      put(-w / 2 + ((i + 0.5) * w) / n, floor, -d / 2, w / n - 0.03, h * (0.86 + rng() * 0.2), 0.1, drift(), 0, (rng() - 0.5) * 0.06);
    for (const s of [-1, 1])
      for (let i = 0; i < 2; i++) put((s * w) / 2, floor, -d / 2 + ((i + 0.5) * d) / 2, 0.1, h * (0.92 - i * 0.16), d / 2 + 0.03, drift());
    const fall = 0.22;
    for (let i = 0; i < n; i++)
      put(
        -w / 2 + ((i + 0.5) * w) / n + (rng() - 0.5) * 0.08,
        floor + h * 0.82,
        0.1 + (rng() - 0.5) * 0.3,
        w / n - 0.08,
        0.06,
        d + 0.4 + rng() * 0.4,
        color(shedRoof, 0.14, rng),
        0,
        fall,
      );
  }
}
