/**
 * One lock of hair, as plain numbers: its path from the root as it is combed, falls and lies on what it meets, and the narrow
 * ribbon drawn along it, across which the material (rendering/materials/person-strands.js) draws the single hairs.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { cross, unitInPlace } from '../../math/numbers/vectors.js';
import { headNear } from './head-near.js';

/**
 * How many locks one ribbon stands for at a place: the whole number told where hair lies thick over the next, and single locks along its edges, whose
 * ends are seen.
 *
 * @param {number} ribbon The look's own (person-hair.js, HairLook).
 * @param {number} thick How thick hair stands there, 0 to 1.
 * @returns {number}
 */
const manyOf = (ribbon, thick) => (ribbon > 1 ? Math.max(1, Math.round(lerp(1, ribbon, sstep(0.45, 0.95, thick)))) : 1);

/**
 * Whether a lock is left out because others hide it: where ribbons are drawn that stand for several, most of those deep under them are.
 *
 * @param {number} ribbon The look's own.
 * @param {number} layer How far out it lies among the others, 0 to 1.
 * @param {() => number} chance Gives the next number from 0 to 1.
 * @returns {boolean}
 */
const hiddenIn = (ribbon, layer, chance) => ribbon > 1 && layer < UNDER.layer && chance() > UNDER.kept;

/**
 * What a strand is to its material: a lock of many hairs, one that hangs together by its weight almost to its end, one whose hairs were trimmed and end nearly
 * together, or a single hair. A heavy or trimmed ribbon that stands for several locks holds their number too, added to its kind.
 */
const STRAND = { lock: 0, heavy: -1, trimmed: -100, single: 1 },
  SEEDS = 32000, // how many locks can be told from each other
  FULL = 1000, // along a ribbon, in its coordinate
  WIDTH = 100, // across it: half its breadth there, in hundredths of a millimetre, less than nothing on its one side
  ROOT_STEP = 9, // the first step of a long lock (millimetres)
  RISEN = 2.2, // how soon a lock comes up to such a surface where it is not said
  UNDER = { layer: 0.68, kept: 0.07 }, // up to how far out others hide a lock, and how many of those there are all the same
  LIE = 0.5, // the least a lock lies off the skin (millimetres)
  SETTLES = [45, -100], // heights between which hanging hair takes the side of the shoulder it falls to
  GATHERED = 34, // the step (millimetres) a fall's strength is told for: a lock of more points gathers as far as one of few
  WEIGHED = 0.42, // how much of its way outward long hair loses over such a step, once it hangs free of the head
  // light goes on through pale hair into the locks under it: how much less of its shade and its tones the palest lock has, and how light
  // (linear) that is. Dark hair takes it all; grey hair as unlike lock by lock as dark would be is a mottled cap.
  PALE = { clears: 0.62, shaded: 0.3, from: 0.03, to: 0.34 }; // (`shaded`: the first of the two, for the shade)

const _g = [0, 0, 0],
  _f = [0, 0, 0],
  _p = [0, 0, 0],
  _q = [0, 0, 0];
/**
 * Lays the path of a lock over the sculpted head, from its root.
 * @param {number[]} root
 * @param {object} way - `long`, `lift`, `bend`, `off` (how far off the head it lies at its end), `stands` (how far off it lies at a place, millimetres, instead of `off`: locks that all lie so are one combed surface), `rises` (how soon it has come up to that: at 1 only at its end, more the sooner), `segments`, `flow`, `aside`
 *   (radians it strays from the combed way), `wave`, `turns`, `phase`, `held` (kept on the head, toward `tie`), `level` (a
 *   height below which it is cut), `coil` and `pitch` (the breadth of its curl and the length of a turn, millimetres), `over`
 *   (shoulder-form.js, what it falls over), `falls` (where hanging hair
 *   gathers to: how far across and forward, and how strongly it is drawn there for each millimetre off it).
 * @returns {{ points: number[][], outs: number[][], rests: ?number[] }} `rests`: how far each point lies on what it fell over, 0 to 1.
 */
function layLock(root, way) {
  const {
      long,
      lift,
      bend,
      off,
      stands = null,
      segments,
      flow,
      aside = 0,
      wave = 0,
      turns = 1,
      phase = 0,
      held = false,
      tie = null,
      level = -Infinity,
      coil = 0,
      over = null,
      falls = null,
    } = way,
    point = root.slice(),
    n = [0, 0, 0],
    points = [root.slice()],
    outs = [],
    moved = new Set(); // the points that had to give way to what it falls over
  headNear.gradient(point[0], point[1], point[2], n);
  outs.push(n.slice());
  // a long lock leaves its root by a short first step, so that it is whole and lies as it is combed at once
  const first = Math.min(long / segments, ROOT_STEP),
    after = segments > 1 ? (long - first) / (segments - 1) : first,
    direction = [0, 0, 0],
    comb = q => {
      flow(q, _f);
      // drawn back to a tie, it leaves the brow as it is combed, or it would part over the middle of it
      const drawn = tie ? 1 - 0.85 * sstep(-10, 70, q[2]) * sstep(20, 70, q[1]) : 0;
      if (tie) for (let k = 0; k < 3; k++) _f[k] = lerp(_f[k], tie[k] - q[k], drawn);
      const into = _f[0] * n[0] + _f[1] * n[1] + _f[2] * n[2];
      for (let k = 0; k < 3; k++) _f[k] -= n[k] * into;
      unitInPlace(_f);
      if (aside) {
        const side = cross(n, _f);
        for (let k = 0; k < 3; k++) _f[k] = _f[k] * Math.cos(aside) + side[k] * Math.sin(aside);
      }
      return _f;
    };
  comb(point);
  for (let k = 0; k < 3; k++) direction[k] = _f[k] * Math.cos(lift) + n[k] * Math.sin(lift);
  for (let segment = 1; segment <= segments; segment++) {
    const t = segment / segments,
      step = segment === 1 ? first : after,
      near = headNear.distance(point[0], point[1], point[2]) < off + 6;
    if (near) {
      comb(point);
      // it is bent to the way the hair is combed, never folded back on itself where that turns about (over the whorl of a crown)
      const along = direction[0] * _f[0] + direction[1] * _f[1] + direction[2] * _f[2],
        pull = held ? 0.8 : 0.55 * sstep(-0.3, 0.5, along);
      for (let k = 0; k < 3; k++) direction[k] = lerp(direction[k], _f[k], pull);
    }
    direction[1] -= bend * (near ? 0.25 : 0.62);
    if (falls) {
      // hanging free it loses its way sideways; one that still rises keeps it, or it would stand up from the head like a wire
      if (!near && direction[1] < 0) for (const k of [0, 2]) direction[k] *= (1 - WEIGHED) ** (step / GATHERED);
      const drawn = falls[2] * (step / GATHERED) * sstep(SETTLES[0], SETTLES[1], point[1]);
      direction[0] += drawn * (falls[0] - point[0]);
      direction[2] += drawn * (falls[1] - point[2]);
    }
    unitInPlace(direction);
    const wind = wave * Math.sin(phase + t * turns * Math.PI * 2),
      rise = wave * 0.7 * Math.cos(phase * 1.7 + t * turns * Math.PI * 2),
      side = cross(n, direction);
    for (let k = 0; k < 3; k++) point[k] += (direction[k] + side[k] * wind + n[k] * rise) * step;
    if (point[1] < level) point[1] = level;
    if (over?.(point, off * 0.6)) moved.add(segment);
    const least = LIE + (stands ? stands(point) * Math.min(1, t * (way.rises ?? RISEN)) : (off - LIE) * Math.min(1, t * 2.2)),
      deep = least - headNear.distance(point[0], point[1], point[2]);
    headNear.gradient(point[0], point[1], point[2], n);
    if (deep > 0 || ((held || stands) && deep < 0)) for (let k = 0; k < 3; k++) point[k] += n[k] * deep;
    const before = points[segment - 1];
    for (let k = 0; k < 3; k++) direction[k] = point[k] - before[k];
    unitInPlace(direction);
    points.push(point.slice());
    outs.push(n.slice());
  }
  if (moved.size) easeOver(points, moved, p => over(p, off * 0.6));
  if (coil) wind(points, outs, coil, way.pitch, phase);
  return { points, outs, rests: moved.size ? restsOf(points.length, Math.min(...moved)) : null };
}

/**
 * Cuts a lock across where it hangs below a height, as scissors do: it ends there, where `level` lays what is left of it along the line.
 * @param {{ points: number[][], outs: number[][], rests: ?number[] }} path As `layLock` gives it; changed in place.
 * @param {number} height Millimetres, as the head is modelled.
 * @returns {boolean} Whether any of it is left.
 */
function cutAcross(path, height) {
  const { points, rests } = path,
    past = points.findIndex(([, y]) => y < height);
  if (past < 0) return true;
  if (past === 0) return false;
  const [above, below] = [points[past - 1], points[past]],
    share = (above[1] - height) / (above[1] - below[1]);
  points[past] = above.map((v, k) => v + (below[k] - v) * share);
  points.length = path.outs.length = past + 1;
  if (rests) rests.length = past + 1;
  return true;
}

// From where a lock first meets the shoulder it lies on it, and below that hangs from there.
const restsOf = (count, first) => Array.from({ length: count }, (_, i) => sstep(first - 2, first + 0.5, i));

// A lock bends over a shoulder in one sweep: the points about the first that met it are drawn to between their neighbours.
const EASED = 3;
function easeOver(points, moved, over) {
  const last = points.length - 1;
  for (let round = 0; round < EASED; round++)
    for (let i = 2; i < last; i++) {
      if (!moved.has(i) && !moved.has(i + 1) && !moved.has(i - 1)) continue;
      for (let k = 0; k < 3; k++) points[i][k] = lerp(points[i][k], (points[i - 1][k] + points[i + 1][k]) / 2, 0.6);
      over(points[i]);
    }
}

// Winds a lock into a coil round its own path, closer at its root than at its end.
function wind(points, outs, coil, pitch, phase) {
  const middle = points.map(p => p.slice());
  let gone = 0;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [middle[i - 1], middle[Math.min(points.length - 1, i + 1)]],
      run = unitInPlace([b[0] - a[0], b[1] - a[1], b[2] - a[2]]),
      side = unitInPlace(cross(outs[i], run));
    gone += Math.hypot(...middle[i].map((v, k) => v - a[k]));
    const angle = phase + (gone / pitch) * Math.PI * 2,
      r = coil * Math.min(1, gone / 14);
    for (let k = 0; k < 3; k++) points[i][k] += side[k] * Math.cos(angle) * r + outs[i][k] * (1 + Math.sin(angle)) * r * 0.8;
  }
}

/**
 * Draws a lock as a ribbon into the mesh.
 *
 * @param {object} grown - The mesh, the person's warp and the way into the figure (growHair makes it), and `broad`, how many times as broad its locks are.
 * @param {{ points: number[][], outs: number[][] }} path
 * @param {object} o - `wide` half its breadth (millimetres), `colour`, `tone`, `turn` (radians its face is rolled), `seed`,
 * `bones(t, p, out, rest)` what it follows along it (`rest`: how far it lies on a shoulder there), `kind`, `shade(t)` how open to the
 * light it is along it, `rests` how far a lock lies on a shoulder at a point, `round` how far its
 *   edges turn away, `taper` whether it narrows to a point; `many` how many locks lying side by side one ribbon stands for (1 to 100): it is as many times as
 *   broad and has as many times the hairs drawn on it, for as many times fewer points. All of them are heavy.
 */
function drawLock(
  grown,
  { points, outs, rests },
  { wide, colour, tone = 1, turn = 0, seed, bones, kind = STRAND.lock, shade, round = 0.5, taper = 0.8, many = 1 },
) {
  const { mesh, warp, set, broad = 1 } = grown,
    last = points.length - 1,
    at = points.map(p => warp(p, [0, 0, 0])),
    held = [],
    pale = sstep(PALE.from, PALE.to, 0.3 * colour[0] + 0.59 * colour[1] + 0.11 * colour[2]),
    own = lerp(tone, 1, PALE.clears * pale);
  const stuff = kind === STRAND.trimmed ? kind - many : many > 1 ? STRAND.heavy * many : kind;
  mesh.locks.push(mesh.corners.length);
  let before = -1;
  for (let i = 0; i <= last; i++) {
    const t = i / last,
      [a, b] = [at[Math.max(0, i - 1)], at[Math.min(last, i + 1)]],
      run = unitInPlace([b[0] - a[0], b[1] - a[1], b[2] - a[2]]),
      out = outs[i],
      side = unitInPlace(cross(run, out)),
      face = cross(side, run),
      [c, s] = [Math.cos(turn), Math.sin(turn)],
      way = [0, 1, 2].map(k => side[k] * c + face[k] * s),
      top = [0, 1, 2].map(k => face[k] * c - side[k] * s),
      half = wide * many * broad * lerp(0.3, 1, Math.min(1, last > 6 ? i : t * 2.6)) * (1 - taper * t ** 1.7);
    // the lock is lit as part of the head it covers, not as a flat strip
    held.length = 0;
    bones(t, points[i], held, rests ? rests[i] : 0);
    const first = mesh.count;
    for (const k of [-1, 1]) {
      for (let q = 0; q < 3; q++) {
        _p[q] = at[i][q] + way[q] * half * k;
        _q[q] = top[q] * 0.45 + out[q] * 0.75 + way[q] * (round / many) * k;
      }
      mesh.add(
        set(_p, _g),
        unitInPlace(_q),
        colour.map(v => Math.min(1, v * own)),
        k * (1 + half * WIDTH),
        t * FULL,
        lerp(shade(t), 1, PALE.shaded * pale) * 255,
        seed,
        { run, kind: stuff },
        held,
      );
    }
    if (i) mesh.quad(before, before + 1, first + 1, first);
    before = first;
  }
}

export { LIE, RISEN, SEEDS, STRAND, cutAcross, drawLock, hiddenIn, layLock, manyOf };
