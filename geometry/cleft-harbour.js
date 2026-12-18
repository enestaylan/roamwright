/**
 * The works of a cleft harbour (cleft-plan.js): a harbour without docks, cut into a cliff-top town. Its sheer sides are
 * worked into long pier ledges a little over the water, with mooring rings driven into the stone below them at high-tide
 * level and stairs built down the faces; above the ledges the faces are the fissure's own rock, broken in and out and banded
 * in beds, dressed flat only where a stair is cut along them; a causeway with a parapet runs along each rim; and broad nets
 * may span the cut from rim to rim, carrying the plank platforms, huts and sheds of the people who live on them
 * (cleft-rigging.js).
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
import { buildRigging, netPlan } from './cleft-rigging.js';
import { creasedSheet, defaultRockNoise } from './creased-sheet.js';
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
  /** Metres between the faces' columns along the cut. */
  faceStep: 3,
  /** Metres between the rows of the faces above the ledges. */
  course: 2.4,
  /** How far each point of the faces above the ledges is broken in or out, and how far whole buttresses of rock stand out or
   * fall back, metres (both fading to nothing at the ledge and at the rim); 0 for faces dressed flat. */
  jag: 0.8,
  bulge: 2,
  /** How fast the faces' breaking changes with height (against 0.15 along the cut): low, and the rock is fluted in upright
   * ribs; high, and it is broken in ledges. */
  grain: 0.5,
  /** The beds' mean thickness, metres; how far they climb for each metre along the cut; and how far the harder beds (one in
   * three) stand out of the face. */
  bed: 2.6,
  dip: 0.012,
  hardBed: 0.45,
  /** How far beyond the rim the town's ground is read for the causeway's height. */
  topReach: 12,
  /** The faces' beds of stone in turn; the ledges', the causeway's paving and the parapet's. */
  faceTones: Object.freeze([0x55534d, 0x5d5a53, 0x504e49, 0x5a5850, 0x4c4a45]),
  weed: 0x3b4436, // the green-black weed on the faces below the high-tide line
  ledgeStone: 0x67645c,
  paving: 0x77736a,
  parapetStone: 0x625f58,
  ring: 0x2b2724,
  /** The nets: the share of the cut's length they span, from and to; metres between their knots; the net's cord's radius and
   * the hawsers'; one crossing in `hawser` a hawser; how far the middle sags as a share of the span, and how much further the
   * net droops between two hawsers, metres; and how far under the parapet's top the nets are tied. */
  net: Object.freeze({ from: 0.04, to: 1, mesh: 4, rope: 0.07, hawserRope: 0.12, hawser: 3, sag: 0.1, droop: 0.8, drop: 0.4 }),
  rope: 0x5a4c3b,
  /** The platforms on the nets: how many, their seed, and their colours (planks and boards, which mix, the huts' hides, the
   * sheds' roofing planks). */
  huts: Object.freeze({ count: 0, seed: 1, plank: 0x6b5c49, walls: 0x7a7266, roof: 0x4a3f35, shedRoof: 0x6a5e4e }),
  /** Lines from the nets: slack sway-lines to the rings, and one in three hanging to a little over the water. */
  lines: 0,
});

const DRESSED = 0.5; // the least cosine of a crease the faces keep sharp: the worked ledges' corners read, the rock's breaks soften
const DEEP = 1.5; // metres the faces run on below the bed, so no gap shows at their foot
const RELIEF_EASE = 0.6; // how quickly the faces' breaking grows from the ledge and the rim toward the face's middle

let sharedRing = null;
const ringShape = () => (sharedRing ??= new THREE.TorusGeometry(0.24, 0.05, 5, 12));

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
 * @returns {ReturnType<typeof netPlan>} Each crossing of the nets with its knots [x, y, z] in the kit's space (x = u, z = -v),
 *   from the cut's mouth to its apex, each from its left rim to its right (cleft-rigging.js); no rows for a `net` of null.
 */
export function cleftNet(cut, { ground, water, look = {} }) {
  const cleft = cut.measure ? cut : createCleft(cut),
    o = lookOf(look);
  if (!o.net) return { rows: [], across: 0 };
  const rimEdge = cleft.edge(cleft.ledge, o.faceStep),
    tops = rimEdge.map(p => ground(p.u + p.nu * o.topReach, p.v + p.nv * o.topReach));
  return netPlan(cleft, o, rimEdge, tops, water + o.ledgeHeight);
}

/**
 * Builds a cleft harbour's works into geometry builders, in a town's frame (x = u, z = -v).
 * @param {{ face: object, stone: object, wood: object }} builders - Geometry builders (`add` and `raw`, as GeometryBuilder):
 *   `face` takes the rock of the sides, `stone` the ledges, causeways, parapets, stairs and rings, `wood` the nets, ropes and
 *   platforms with their huts.
 * @param {import('./cleft-plan.js').CleftSpec | import('./cleft-plan.js').Cleft} cut - The cleft (its spec, or one made).
 * @param {object} options
 * @param {(u: number, v: number) => number} options.ground - The town's ground at (u, v) of its frame, the cut dug.
 * @param {number} options.water - The water's level.
 * @param {Partial<typeof CLEFT_HARBOUR_DEFAULTS>} [options.look] - Changes to {@link CLEFT_HARBOUR_DEFAULTS}; `net` and
 *   `huts` merge with theirs. A `net` of null spans no net.
 * @param {(x: number, z: number, salt: number) => number} [options.noise] - Value noise in [0, 1), for the faces' breaking.
 * @param {(hex: number, jitter?: number, random?: () => number) => number[]} [options.color] - sRGB hex to linear colour (`C`).
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @returns {{ decks: { u: number, v: number, along: number, across: number, turn: number, y: number }[], huts: number }} The
 *   causeways as walkable decks, each a level rectangle at (u, v) of the frame, `along` and `across` its half-length and
 *   half-width, `turn` the angle its length makes from u towards v (the yaw of a box laid along it in the kit's space, x = u
 *   and z = -v); and how many platforms the nets carry.
 */
export function buildCleftHarbour(
  builders,
  cut,
  { ground, water, look = {}, noise = defaultRockNoise(), color = defaultColor, transform = defaultTransform },
) {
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
    const flights = stairs(from, to);
    worked(from, to, flights);
    causeway(from, to, flights);
    for (const flight of flights) steps(flight);
    rings(from, to);
  }
  const huts = o.net ? buildRigging(wood, netPlan(cleft, o, rimEdge, tops, ledgeTop), o, { waterEdge, water, rng }, color, transform) : 0;
  return { decks, huts };

  // Which bed of the rock (y) is in at rim point i: the beds lie `bed` metres thick on average, thicker and thinner as the
  // noise has them, and climb slowly along the cut. Its whole part is the bed's number, from the water up.
  function bedAt(i, y) {
    const p = rimEdge[i];
    return (y - water) / o.bed + o.dip * p.along + 0.9 * noise(p.along * 0.012 + p.side * 31, 0.5, 817);
  }

  // How far the face stands back into the rock (positive) or out over the ledge (negative) at rim point i, a share f of the
  // way up from the ledge to the rim: buttresses and hollows, the face's breaking, and the harder beds standing proud; none at
  // the ledge or the rim, nor where a stair is cut (`dressed`).
  function relief(i, f, y, dressed) {
    if (dressed.has(i) || f <= 0 || f >= 1) return 0;
    const p = rimEdge[i],
      a = p.along + (p.side < 0 ? 977 : 0), // each side its own rock
      ease = Math.sin(Math.PI * f) ** RELIEF_EASE,
      bulge = (noise(a * 0.045, y * 0.05, 813) - 0.5) * 2 * o.bulge,
      jag = (noise(a * 0.15, y * o.grain, 811) - 0.5) * 2 * o.jag,
      hard = Math.floor(bedAt(i, y)) % 3 === 0 ? -o.hardBed : 0;
    return ease * (bulge + jag + hard);
  }

  // The faces from the bed up to the ledge at the water's edge, the ledge's top back to the rim, and the rock from the ledge
  // up to the rim in its beds, weed below the high-tide line.
  function worked(from, to, flights) {
    const upper = Math.max(1, Math.ceil((Math.max(...tops.slice(from, to + 1)) - ledgeTop) / o.course)),
      rows = [],
      tones = [],
      weed = color(o.weed),
      ledge = color(o.ledgeStone),
      dressed = new Set();
    for (const flight of flights) for (let i = flight.from - 1; i <= flight.to + 1; i++) dressed.add(i);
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
        i => {
          const p = rimEdge[i],
            y = lerp(ledgeTop, tops[i], k / upper),
            back = relief(i, k / upper, y, dressed);
          return [p.u + p.nu * back, p.v + p.nv * back, y];
        },
        (i, y) => {
          const p = rimEdge[i],
            tone = color(o.faceTones[Math.floor(bedAt(i, y)) % o.faceTones.length]),
            grain = 0.86 + 0.2 * noise(p.along * 0.21 + p.side * 13, y * 0.5, 812),
            damp = lerp(0.82, 1, Math.min(1, (y - ledgeTop) / 4)); // darker just over the ledge, where the spray reaches
          return dim(tone, grain * damp);
        },
      );
    creasedSheet(face, rows, tones, { crease: DRESSED });
  }

  // The causeway along the rim: its paving from the rim back over the dug ground, its back face down into the ground, and
  // the parapet over the cut, broken where a stair comes up; its paving as walkable decks.
  function causeway(from, to, flights) {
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
    creasedSheet(stone, [top, back, bottom], [tones(top), tones(back), tones(bottom).map(c => dim(c, 0.8))], {
      crease: 0.999,
      inside: true,
    });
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
      if (flights.some(h => h.side === a.side && Math.hypot(h.u - mu, h.v - mv) < o.stairWidth + 0.8)) continue; // a stair's head
      const pu = mu + ((a.nu + b.nu) / 2) * (o.parapetThick / 2),
        pv = mv + ((a.nv + b.nv) / 2) * (o.parapetThick / 2);
      stone.add(
        cubeShape(),
        dim(parapet, 0.94 + ((i * 13) % 7) * 0.02),
        transform(pu, y - 0.2, -pv, len + 0.06, o.parapet + 0.2, o.parapetThick, turn),
      );
    }
  }

  // The stairs cut down the faces from the causeway to the ledge, one about every `stairStep` metres along each side and none
  // nearer an end of the cut than half that: where each comes up, the rim points its flight runs along, and its steps.
  function stairs(from, to) {
    const flights = [];
    for (let i = from; i < to; i++) {
      const p = rimEdge[i],
        q = rimEdge[i + 1];
      if (!p.side || q.side !== p.side || Math.floor(q.along / o.stairStep) === Math.floor(p.along / o.stairStep)) continue;
      if (p.along < o.stairStep / 2 || p.along > cleft.length - o.stairStep / 2) continue;
      const flight = flightFrom(i, to);
      if (flight) flights.push(flight);
    }
    return flights;
  }

  // One flight down the face from rim point i, running on along the loop (into the cut on the left side, out of it on the
  // right), its steps' tops falling by `stairRise` from the causeway to the ledge. Null where the side ends before it does.
  function flightFrom(i, to) {
    const top = tops[i],
      count = Math.max(1, Math.floor((top - ledgeTop) / o.stairRise)),
      side = rimEdge[i].side,
      places = [];
    // the rim walked from point i, a tread at a time, each step put between the two rim points it falls between
    let k = i,
      walked = 0;
    for (let s = 0; s < count; s++) {
      const run = (s + 0.5) * o.stairTread;
      for (;;) {
        if (k + 1 > to || rimEdge[k + 1].side !== side) return null;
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
    return { u: rimEdge[i].u, v: rimEdge[i].v, side, top, from: i, to: k + 1, places };
  }

  // A flight's steps: each tread along the face, its width out from it.
  function steps({ top, places }) {
    const stairStone = color(o.ledgeStone);
    places.forEach(([pu, pv, nu, nv], s) => {
      const y = top - (s + 1) * o.stairRise;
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
}

let sharedCube = null;
const cubeShape = () => (sharedCube ??= new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
