/**
 * The works of a cleft harbour (cleft-plan.js): a harbour without docks, cut into a cliff-top town. Its sheer sides are
 * worked into long pier ledges a little over the water, with mooring rings driven into the stone below them at high-tide
 * level and stairs built down the faces; a causeway with a parapet runs along each rim; and broad nets may span the cut from
 * rim to rim, carrying the plank platforms, huts and sheds of the people who live on them, with lines hanging to the water.
 *
 * {@link buildCleftHarbour} lays all of it into geometry builders in a town's frame as its kit builders take it (x = u,
 * z = -v; land-town-ground.js), reading the town's ground for the height of each rim, and returns the causeways as walkable
 * decks. Worker-safe; deterministic for a seed.
 * @module
 */

import * as THREE from 'three';
import { dim } from '../math/color.js';
import { mulberry32 } from '../math/random.js';
import { lerp } from '../math/scalar.js';
import { createCleft } from './cleft-plan.js';
import { creasedSheet } from './creased-sheet.js';
import { C as defaultColor, TRS as defaultTransform } from './primitives.js';

/** Defaults of a cleft harbour's works: metres, shares, counts and sRGB hex colours. */
export const CLEFT_HARBOUR_DEFAULTS = Object.freeze({
  /** Height of the pier ledges over the water. */
  ledgeHeight: 2.6,
  /** Height of the mooring rings over the water: the high-tide line, below the ledge's lip. */
  ringHeight: 1.7,
  /** Metres between rings along each face. */
  ringStep: 9,
  /** Width of the causeway along each rim (the town's ground is dug this far under it; land-town-ground.js). */
  causeway: 10,
  /** Height and thickness of the causeway's parapet over the cut. */
  parapet: 1.05,
  parapetThick: 0.55,
  /** Metres between the stairs down each face (none nearer an end than half of it). */
  stairStep: 110,
  /** A stair's width out from the face, its rise and its tread. */
  stairWidth: 1.5,
  stairRise: 0.24,
  stairTread: 0.3,
  /** Metres between the worked faces' columns along the cut. */
  faceStep: 3,
  /** Metres between the faces' tooled courses. */
  course: 2.4,
  /** How far beyond the rim the town's ground is read for the causeway's height. */
  topReach: 12,
  /** The worked faces' stone, course by course; the ledges', the causeway's paving and the parapet's. */
  faceTones: Object.freeze([0x55534d, 0x5d5a53, 0x504e49, 0x5a5850, 0x4c4a45]),
  weed: 0x3b4436, // the green-black weed on the faces below the high-tide line
  ledgeStone: 0x67645c,
  paving: 0x77736a,
  parapetStone: 0x625f58,
  ring: 0x2b2724,
  /** The nets: the share of the cut's length they span, from and to; metres between their ropes; a rope's radius; how far
   * the middle sags as a share of the span; and how far under the parapet's top they hang. */
  net: Object.freeze({ from: 0.04, to: 1, mesh: 4, rope: 0.07, sag: 0.1, drop: 0.4 }),
  rope: 0x5a4c3b,
  /** The platforms on the nets: how many, their seed, and their colours (plank, walls, roof). */
  huts: Object.freeze({ count: 0, seed: 1, plank: 0x6b5c49, walls: 0x7a7266, roof: 0x4a3f35, shedRoof: 0x6a5e4e }),
  /** Lines hanging from the nets to a little over the water. */
  lines: 0,
});

const UP = 0.999; // the least cosine of a crease the faces keep sharp: every turn of the worked stone reads
const DEEP = 1.5; // metres the faces run on below the bed, so no gap shows at their foot

let sharedRing = null;
const ringShape = () => (sharedRing ??= new THREE.TorusGeometry(0.24, 0.05, 5, 12));

// A rope from a to b ([x, y, z]) of radius r: a three-sided prism without ends, which reads as a round line from any side.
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
    qz = -ty * px,
    corners = [0, 1, 2].map(k => {
      const t = (k / 3) * Math.PI * 2,
        c = Math.cos(t),
        s = Math.sin(t);
      return [c * px + s * qx, s * qy, c * pz + s * qz];
    });
  for (let k = 0; k < 3; k++) {
    const n0 = corners[k],
      n1 = corners[(k + 1) % 3],
      quad = [
        [a, n0],
        [b, n0],
        [b, n1],
        [a, n0],
        [b, n1],
        [a, n1],
      ];
    for (const [p, n] of quad) builder.raw(p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r, n[0], n[1], n[2], ...colour);
  }
}

// The edge loop's runs that stand on ground over the water: [from, to] index pairs, each the longest stretch of the loop
// whose ground lies `clear` metres or more over the water.
function standing(tops, clear) {
  const runs = [];
  let from = -1;
  for (let i = 0; i <= tops.length; i++) {
    const up = i < tops.length && tops[i] >= clear;
    if (up && from < 0) from = i;
    if (!up && from >= 0) {
      if (i - from > 1) runs.push([from, i - 1]);
      from = -1;
    }
  }
  return runs;
}

// Where a cleft's nets cross it: the rim's points paired across the cut about every `mesh` metres along it, where both rims
// stand high enough over the water; how many ropes run along them, and a knot's place [x, y, z] in the kit's space at `t`
// of a crossing from its left rim to its right, sagging in the middle.
function netSpans(cleft, o, rimEdge, tops, ledgeTop) {
  const { from, to, mesh, sag, drop } = o.net,
    left = [],
    right = [];
  for (let i = 0; i < rimEdge.length; i++) {
    const p = rimEdge[i];
    if (p.side > 0) left.push(i);
    else if (p.side < 0) right.push(i);
  }
  right.reverse();
  const crossings = [];
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    const a = rimEdge[left[i]],
      b = rimEdge[right[i]];
    if (a.along < from * cleft.length || a.along > to * cleft.length) continue;
    const ya = tops[left[i]] + o.parapet - drop,
      yb = tops[right[i]] + o.parapet - drop;
    if (Math.min(ya, yb) < ledgeTop + 6) continue; // no net where the rims stand low over the water
    crossings.push({ a, b, ya, yb, along: a.along });
  }
  const kept = [];
  for (const c of crossings) if (!kept.length || c.along - kept[kept.length - 1].along >= mesh) kept.push(c);
  const across = Math.max(2, Math.round(Math.max(...kept.map(c => Math.hypot(c.b.u - c.a.u, c.b.v - c.a.v)), 0) / mesh)),
    pointAt = (c, t) => {
      const span = Math.hypot(c.b.u - c.a.u, c.b.v - c.a.v);
      return [lerp(c.a.u, c.b.u, t), lerp(c.ya, c.yb, t) - span * sag * 4 * t * (1 - t), -lerp(c.a.v, c.b.v, t)];
    };
  return { kept, across, pointAt };
}

// The look's options with the defaults under them, `net` and `huts` merged with theirs.
function lookOf(look) {
  return {
    ...CLEFT_HARBOUR_DEFAULTS,
    ...look,
    net: look.net === null ? null : { ...CLEFT_HARBOUR_DEFAULTS.net, ...look.net },
    huts: { ...CLEFT_HARBOUR_DEFAULTS.huts, ...look.huts },
  };
}

/**
 * The knots of a cleft harbour's nets as buildCleftHarbour spans them, without building anything: for what a scene hangs on
 * them where the harbour was built elsewhere (in a worker, say).
 * @param {import('./cleft-plan.js').CleftSpec | import('./cleft-plan.js').Cleft} cut - The cleft (its spec, or one made).
 * @param {object} options
 * @param {(u: number, v: number) => number} options.ground - The town's ground at (u, v) of its frame, the cut dug.
 * @param {number} options.water - The water's level.
 * @param {Partial<typeof CLEFT_HARBOUR_DEFAULTS>} [options.look] - As buildCleftHarbour's.
 * @returns {number[][][]} A row of knots [x, y, z] in the kit's space (x = u, z = -v) for each rope across the cut, from its
 *   mouth to its apex, each from its left rim to its right; none for a `net` of null.
 */
export function cleftNetKnots(cut, { ground, water, look = {} }) {
  const cleft = cut.measure ? cut : createCleft(cut),
    o = lookOf(look);
  if (!o.net) return [];
  const rimEdge = cleft.edge(cleft.ledge, o.faceStep),
    tops = rimEdge.map(p => ground(p.u + p.nu * o.topReach, p.v + p.nv * o.topReach)),
    { kept, across, pointAt } = netSpans(cleft, o, rimEdge, tops, water + o.ledgeHeight);
  return kept.map(c => Array.from({ length: across + 1 }, (_, j) => pointAt(c, j / across)));
}

/**
 * Builds a cleft harbour's works into geometry builders, in a town's frame (x = u, z = -v).
 * @param {{ face: object, stone: object, wood: object }} builders - Geometry builders (`add` and `raw`, as GeometryBuilder):
 *   `face` takes the worked rock of the sides, `stone` the ledges, causeways, parapets, stairs and rings, `wood` the nets,
 *   ropes and platforms with their huts.
 * @param {import('./cleft-plan.js').CleftSpec | import('./cleft-plan.js').Cleft} cut - The cleft (its spec, or one made).
 * @param {object} options
 * @param {(u: number, v: number) => number} options.ground - The town's ground at (u, v) of its frame, the cut dug.
 * @param {number} options.water - The water's level.
 * @param {Partial<typeof CLEFT_HARBOUR_DEFAULTS>} [options.look] - Changes to {@link CLEFT_HARBOUR_DEFAULTS}; `net` and
 *   `huts` merge with theirs. A `net` of null spans no net.
 * @param {(hex: number, jitter?: number, random?: () => number) => number[]} [options.color] - sRGB hex to linear colour (`C`).
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @returns {{ decks: { u: number, v: number, along: number, across: number, turn: number, y: number }[], huts: number }} The
 *   causeways as walkable decks, each a level rectangle at (u, v) of the frame, `along` and `across` its half-length and
 *   half-width, `turn` the angle its length makes from u towards v (the yaw of a box laid along it in the kit's space, x = u
 *   and z = -v); and how many platforms the nets carry.
 */
export function buildCleftHarbour(builders, cut, { ground, water, look = {}, color = defaultColor, transform = defaultTransform }) {
  const cleft = cut.measure ? cut : createCleft(cut),
    o = lookOf(look),
    { face, stone, wood } = builders,
    rng = mulberry32(o.huts.seed * 7919 + 17),
    bed = water - cleft.depth - DEEP,
    ledgeTop = water + o.ledgeHeight,
    // the water's edge and the rim, one point of each to a column, the rim's height read beyond the dug ground behind it
    waterEdge = cleft.edge(0, o.faceStep),
    rimEdge = cleft.edge(cleft.ledge, o.faceStep),
    tops = rimEdge.map(p => ground(p.u + p.nu * o.topReach, p.v + p.nv * o.topReach)),
    decks = [];
  for (const [from, to] of standing(tops, ledgeTop + 2)) {
    worked(from, to);
    causeway(from, to);
    rings(from, to);
  }
  const huts = o.net ? nets() : 0;
  return { decks, huts };

  // The worked faces from the bed up to the ledge at the water's edge, the ledge's top back to the rim, and the face from the
  // ledge up to the rim; tooled in courses of the face's tones, weed below the high-tide line.
  function worked(from, to) {
    const upper = Math.max(1, Math.ceil((Math.max(...tops.slice(from, to + 1)) - ledgeTop) / o.course)),
      rows = [],
      tones = [],
      weed = color(o.weed),
      ledge = color(o.ledgeStone),
      tone = k => color(o.faceTones[k % o.faceTones.length]);
    const row = (pick, shade) => {
      const points = [],
        colours = [];
      for (let i = from; i <= to; i++) {
        const [u, v, y] = pick(i);
        points.push([u, y, -v]);
        colours.push(shade(i, y));
      }
      rows.push(points);
      tones.push(colours);
    };
    const at = (edge, i, y) => [edge[i].u, edge[i].v, y];
    row(
      i => at(waterEdge, i, bed),
      () => dim(weed, 0.6),
    );
    row(
      i => at(waterEdge, i, water + o.ringHeight),
      () => weed,
    );
    row(
      i => at(waterEdge, i, ledgeTop),
      () => ledge,
    );
    row(
      i => at(rimEdge, i, ledgeTop),
      () => dim(ledge, 0.9),
    );
    for (let k = 1; k <= upper; k++)
      row(
        i => at(rimEdge, i, lerp(ledgeTop, tops[i], k / upper)),
        i => dim(tone(k + ((i / 9) | 0)), 0.94 + 0.12 * ((i * 7 + k * 3) % 5) * 0.25),
      );
    creasedSheet(face, rows, tones, { crease: UP });
  }

  // The causeway along the rim: its paving from the rim back over the dug ground, its back face down into the ground, and
  // the parapet over the cut, broken where a stair comes up; its paving as walkable decks.
  function causeway(from, to) {
    const width = o.causeway,
      paving = color(o.paving),
      back = [],
      top = [],
      bottom = [];
    for (let i = from; i <= to; i++) {
      const p = rimEdge[i],
        y = tops[i];
      top.push([p.u, y, -p.v]);
      back.push([p.u + p.nu * width, y, -(p.v + p.nv * width)]);
      bottom.push([p.u + p.nu * width, y - width, -(p.v + p.nv * width)]);
    }
    const tones = r => r.map((_, k) => dim(paving, 0.92 + 0.08 * ((k * 5) % 3) * 0.5));
    creasedSheet(stone, [top, back, bottom], [tones(top), tones(back), tones(bottom).map(c => dim(c, 0.8))], { crease: UP, inside: true });
    const heads = stairs(from, to);
    const parapet = color(o.parapetStone);
    for (let i = from; i < to; i++) {
      const a = rimEdge[i],
        b = rimEdge[i + 1],
        mu = (a.u + b.u) / 2,
        mv = (a.v + b.v) / 2,
        len = Math.hypot(b.u - a.u, b.v - a.v),
        turn = Math.atan2(b.v - a.v, b.u - a.u), // a kit yaw (x = u, z = -v): the box's length along a to b
        y = (tops[i] + tops[i + 1]) / 2;
      if (len < 0.05) continue;
      decks.push({ u: mu + ((a.nu + b.nu) / 4) * width, v: mv + ((a.nv + b.nv) / 4) * width, along: len / 2, across: width / 2, turn, y });
      if (heads.some(h => h.side === a.side && Math.hypot(h.u - mu, h.v - mv) < o.stairWidth + 0.8)) continue; // a stair's head
      const pu = mu + ((a.nu + b.nu) / 2) * (o.parapetThick / 2),
        pv = mv + ((a.nv + b.nv) / 2) * (o.parapetThick / 2);
      stone.add(
        cubeShape(),
        dim(parapet, 0.94 + ((i * 13) % 7) * 0.02),
        transform(pu, y - 0.2, -pv, len + 0.06, o.parapet + 0.2, o.parapetThick, turn),
      );
    }
  }

  // Stairs built out from the upper faces, from the causeway down to the ledge, one about every `stairStep` metres along each
  // side and none nearer an end of the cut than half that. Returns where each comes up.
  function stairs(from, to) {
    const heads = [];
    for (let i = from; i < to; i++) {
      const p = rimEdge[i],
        q = rimEdge[i + 1];
      if (!p.side || q.side !== p.side || Math.floor(q.along / o.stairStep) === Math.floor(p.along / o.stairStep)) continue;
      if (p.along < o.stairStep / 2 || p.along > cleft.length - o.stairStep / 2) continue;
      if (flight(i, to)) heads.push({ u: p.u, v: p.v, side: p.side });
    }
    return heads;
  }

  // One flight down the face from rim point i, running on along the loop (into the cut on the left side, out of it on the
  // right), its steps' tops falling by `stairRise` from the causeway to the ledge. False where the side ends before it does.
  function flight(i, to) {
    const top = tops[i],
      steps = Math.max(1, Math.floor((top - ledgeTop) / o.stairRise)),
      stairStone = color(o.ledgeStone),
      side = rimEdge[i].side,
      length = steps * o.stairTread,
      places = [];
    // the rim walked from point i, a tread at a time, each step put between the two rim points it falls between
    let k = i,
      walked = 0;
    for (let s = 0; s < steps; s++) {
      const run = (s + 0.5) * o.stairTread;
      for (;;) {
        if (k + 1 > to || rimEdge[k + 1].side !== side) return false;
        const leg = Math.hypot(rimEdge[k + 1].u - rimEdge[k].u, rimEdge[k + 1].v - rimEdge[k].v);
        if (walked + leg >= run) {
          const t = leg > 0 ? (run - walked) / leg : 0,
            a = rimEdge[k],
            b = rimEdge[k + 1];
          places.push([lerp(a.u, b.u, t), lerp(a.v, b.v, t), lerp(a.nu, b.nu, t), lerp(a.nv, b.nv, t)]);
          break;
        }
        walked += leg;
        k++;
      }
    }
    if (places.length * o.stairTread < length - 1e-6) return false;
    places.forEach(([pu, pv, nu, nv], s) => {
      const y = top - (s + 1) * o.stairRise;
      // the step's tread along the face, its width out from it
      stone.add(
        cubeShape(),
        dim(stairStone, 0.9 + (s % 3) * 0.04),
        transform(
          pu - nu * (o.stairWidth / 2),
          y - 0.5,
          -(pv - nv * (o.stairWidth / 2)),
          o.stairTread + 0.04,
          o.stairRise + 0.5,
          o.stairWidth,
          Math.atan2(nu, -nv),
        ),
      );
    });
    return true;
  }

  // Iron rings in the face of each ledge at the high-tide line, one about every `ringStep` metres.
  function rings(from, to) {
    const iron = color(o.ring);
    let walked = o.ringStep / 2;
    for (let i = from; i <= to; i++) {
      const p = waterEdge[i];
      if (i > from) walked += Math.hypot(p.u - waterEdge[i - 1].u, p.v - waterEdge[i - 1].v);
      if (!p.side || walked < o.ringStep) continue;
      walked = 0;
      const yaw = Math.atan2(p.nu, -p.nv); // the ring flat to the face, its axis the face's normal
      stone.add(ringShape(), iron, transform(p.u - p.nu * 0.06, water + o.ringHeight, -(p.v - p.nv * 0.06), 1, 1, 1, yaw));
      stone.add(cubeShape(), iron, transform(p.u - p.nu * 0.04, water + o.ringHeight + 0.18, -(p.v - p.nv * 0.04), 0.1, 0.12, 0.1, yaw));
    }
  }

  // The nets from rim to rim, hung a little under the parapets' tops and sagging, ropes across and along; platforms with huts
  // and sheds laid on them, and lines hanging from them to the water. Returns how many platforms.
  function nets() {
    const { rope: radius } = o.net,
      ropeColour = color(o.rope),
      { kept, across, pointAt } = netSpans(cleft, o, rimEdge, tops, ledgeTop);
    kept.forEach((c, k) => {
      for (let j = 0; j < across; j++) rope(wood, pointAt(c, j / across), pointAt(c, (j + 1) / across), radius, ropeColour);
      if (k > 0)
        for (let j = 1; j < across; j++) rope(wood, pointAt(kept[k - 1], j / across), pointAt(c, j / across), radius * 0.8, ropeColour);
    });
    let platforms = 0;
    if (kept.length > 2)
      for (let h = 0; h < o.huts.count; h++) {
        const k = 1 + Math.floor(rng() * (kept.length - 2)),
          t = 0.22 + rng() * 0.56,
          c = kept[k],
          [x, y, z] = pointAt(c, t),
          turn = Math.atan2(c.b.v - c.a.v, c.b.u - c.a.u) + (rng() - 0.5) * 0.3;
        netHut(x, y, z, turn, rng() < 0.62);
        platforms++;
      }
    for (let l = 0; l < o.lines && kept.length > 2; l++) {
      const c = kept[1 + Math.floor(rng() * (kept.length - 2))],
        p = pointAt(c, 0.25 + rng() * 0.5);
      rope(wood, p, [p[0], water + 2.5 + rng() * 4, p[2]], radius * 0.7, ropeColour);
    }
    return platforms;
  }

  // A platform of planks lying level on the net, and on it a hut of grey boards under a roof of hides with an angled hood
  // over its flue, or a lean-to shed of planks open at its front.
  function netHut(x, y, z, turn, hut) {
    const { plank, walls, roof, shedRoof } = o.huts,
      w = hut ? 3.4 + rng() * 1.6 : 2.6 + rng() * 1.4,
      d = hut ? 3 + rng() * 1.4 : 2.2 + rng() * 1.2,
      h = hut ? 2.1 + rng() * 0.4 : 1.7 + rng() * 0.3,
      deck = y + 0.08,
      cos = Math.cos(turn),
      sin = Math.sin(turn),
      at = (along, out) => [x + along * cos + out * sin, z - along * sin + out * cos];
    wood.add(cubeShape(), color(plank, 0.08, rng), transform(x, deck, z, w + 1.2, 0.22, d + 1.2, turn));
    if (hut) {
      wood.add(cubeShape(), color(walls, 0.08, rng), transform(x, deck + 0.22, z, w, h, d, turn));
      const [dx, dz] = at(0, d / 2 + 0.01);
      wood.add(cubeShape(), dim(color(walls), 0.35), transform(dx, deck + 0.22, dz, 0.9, 1.6, 0.06, turn)); // the doorway
      wood.add(cubeShape(), color(roof, 0.1, rng), transform(x, deck + 0.22 + h + 0.12, z, w + 0.5, 0.16, d + 0.7, turn, 0.2));
      const [fx, fz] = at(w / 2 - 0.6, -d / 4);
      wood.add(cubeShape(), color(roof, 0.05, rng), transform(fx, deck + h + 0.2, fz, 0.42, 1.1, 0.42, turn, 0, 0.32));
      const [hx, hz] = at(w / 2 - 0.25, -d / 4);
      wood.add(cubeShape(), dim(color(roof), 0.8), transform(hx, deck + h + 1.2, hz, 0.7, 0.12, 0.62, turn, 0, 0.9)); // the hood
    } else {
      for (const side of [-1, 1]) {
        const [sx, sz] = at((side * w) / 2, 0);
        wood.add(cubeShape(), color(walls, 0.1, rng), transform(sx, deck + 0.22, sz, 0.12, h, d, turn));
      }
      const [bx, bz] = at(0, -d / 2);
      wood.add(cubeShape(), color(walls, 0.1, rng), transform(bx, deck + 0.22, bz, w, h, 0.12, turn));
      wood.add(cubeShape(), color(shedRoof, 0.1, rng), transform(x, deck + 0.22 + h - 0.1, z, w + 0.4, 0.12, d + 0.5, turn, -0.18));
    }
  }
}

let sharedCube = null;
const cubeShape = () => (sharedCube ??= new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
