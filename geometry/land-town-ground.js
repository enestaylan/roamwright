/**
 * A walled town's ground, in the town's own frame: `u` along its front (a port's waterfront), `v` inland from it.
 *
 * {@link townFrame} turns world coordinates into that frame; {@link townMask} says how far a place lies in or about a
 * town, for a land that shapes its coast differently there; and {@link createTownGround} shapes the ground itself. A port
 * has deep water dug off its quay, a level apron behind it, streets climbing inland (steadily, or in terraces where its
 * plan gives tiers), a hill if its plan has one and a terrace under its keep. An inland town stands on the land as it lies. Outside the walls are the paved aprons before
 * the gates, the tracks worn out from them and the grounds beaten bare beside them, which the land's colours read from the
 * site record the ground writes into. A port may have a cleft harbour cut through its ground in place of a quay (`cleft`,
 * cleft-plan.js), and a port walled to an outline may lay its ground only inside it (`outlineGround`), so the country beside
 * it keeps its own shape. Plain arithmetic over seeded noise, the same on a page and in a worker.
 * @module
 */

import { clamp, lerp, sstep } from '../math/scalar.js';
import { createCanalGround } from './canal-plan.js';
import { createCleft } from './cleft-plan.js';
import { insideOutline, outsideOutline } from './town-plan.js';

const TIER_STEP = 12; // metres a terrace's riser takes, where the plan does not say
const HILL_TOP = 0.74, // the share of its radius a town hill's level top covers, where the plan does not say
  HILL_SKIRT = 5; // and the height in metres of the low skirt about its foot

// Where a port's water's edge lies along v at u, on its `waterline`: straight between the points, level beyond the ends.
function edgeAt(line, u) {
  if (u <= line[0][0]) return line[0][1];
  for (let i = 1; i < line.length; i++) {
    const [u1, v1] = line[i];
    if (u <= u1) {
      const [u0, v0] = line[i - 1];
      return v0 + ((v1 - v0) * (u - u0)) / (u1 - u0 || 1);
    }
  }
  return line[line.length - 1][1];
}

// How far a terraced town's ground has climbed at depth v: the sum of the steps behind it.
function tiersAt(tiers, v) {
  let up = 0;
  for (const tier of tiers) {
    const half = (tier.w ?? TIER_STEP) / 2;
    up += tier.h * sstep(tier.v - half, tier.v + half, v);
  }
  return up;
}

/**
 * A town's plan, in metres in its own frame.
 * @typedef {object} TownPlan
 * @property {number} yaw - The frame's turn about Y, in radians.
 * @property {number} half - Half the town's width along `u`.
 * @property {number} depth - Its depth along `v`.
 * @property {boolean} [inland] - Stands on the land as it lies, with no quay, unless graded to `streetY`.
 * @property {number} [streetY] - Inland street elevation in metres before tiers. The grade blends out beyond the
 *   perimeter and down to a river or lake bank. Existing submerged ground stays below the water.
 * @property {{ u: number, v: number, ru: number, rv: number, depth: number }[]} [sinks] - Depressions in the
 *   street grade, with elliptical radii and depth measured in metres. The rim joins the street at its own slope.
 * @property {{ pts: [number, number][], width: number, cutY?: number, overdig?: number }[]} [canals] - Inland canals.
 *   Where `cutY` is given, excavate to that level beneath the canal lining. Extend the cut `overdig` metres
 *   (default 0) into each bank and end wall to leave room for the ground mesh's sloping triangles.
 * @property {{ side: 'back' | 'front' | 'left' | 'right', u?: number, v?: number, at?: [number, number], out?: [number, number], tracks?: GateTrack[] }[]} gates - Each
 *   gate's wall, and where along it; an outline town gives each gate's exact place `at` and its unit way out `out`. A gate
 *   may give its own worn `tracks`, branching off the way out where the land has a road to leave; without them the
 *   shape's `trackFan` fans from the gate itself.
 * @property {{ a: [number, number], b: [number, number], gate?: string }[]} [outline] - An irregular wall instead of the frame's
 *   rectangle: its legs in order round the town, each naming the gate's `side` it carries. Nothing is built or paved outside it.
 * @property {boolean} [roundTowers] - Round towers and arched gates on a wall that is otherwise the ordinary curtain.
 * @property {number} [quayHalf] - Half the quay's length (a port).
 * @property {number} [quay] - Height of the quay (a port).
 * @property {number} [rise] - Metres the streets climb from the quay to the back wall (a port).
 * @property {number} [quayApron=54] - Metres of level apron behind a port's quay edge before its streets begin to climb.
 * @property {[number, number][]} [waterline] - A port's water's edge where it is not the straight line `v = 0`: [u, v] points
 *   in order along `u`, the edge straight between them and level with the end ones beyond them (a quay stepped forward and back).
 * @property {{ slope: number, keep?: [number, number] }} [shore] - A low shore in place of a quay wall: the ground falls to the
 *   water over `slope` metres and the bed shelves gently off it, except along `keep` ([u0, u1]), where a landing keeps its quay.
 * @property {{ v: number, h: number, w?: number }[]} [tiers] - A town built up its slope in terraces instead of a steady
 *   rise: at each depth `v` the ground steps up `h` metres over `w` (12 if not given), level between the steps.
 * @property {string} [lake] - The lake a port stands on, where it is not the sea: its harbour is of that water.
 * @property {TownHill} [hill] - A hill inside the walls.
 * @property {TownHill[]} [hills] - More hills inside the walls, each shaped as `hill` (a town grown together from several, each
 *   round a rise of its own).
 * @property {{ u: number, v: number, w: number, d: number, terrace?: number }} [keep] - The keep's rectangle, and the height of the terrace under it.
 * @property {{ u: number, v: number, w: number, d: number }} [parade] - A parade ground, white with dust (`site.chalk`).
 * @property {import('./cleft-plan.js').CleftSpec} [cleft] - A cleft harbour cut through a port's ground: the water let in
 *   along its line to its `depth`, its sides sheer at the rim (the ground dug a little past the rim, where the works built over
 *   it stand; {@link TOWN_GROUND_SHAPE}).
 * @property {boolean | { near?: number, far?: number }} [outlineGround] - A port walled to an outline lays its ground and its
 *   mask only about the outline: whole within `near` metres of it (40) and gone at `far` (150), its harbour dug only off the
 *   outline's open legs, and the aprons, tracks and grounds of its gates laid where its gates stand (a gate's `at` and `out`,
 *   as gateFrame reads them). Without it a port levels its frame's whole rectangle.
 * @property {{ pts: [number, number][], half: number, depth: number }[]} [ditches] - A port's dry ditches before its walls: each
 *   dug `depth` metres down along its [u, v] points, its floor level across the inner half of its `half` width and its sides
 *   rising steeply to the rim (a bridge over it is the town's to build).
 */

/**
 * A track worn off a gate's way out: it leaves the way `from` metres out of the gate, bending away from it over about `bend`
 * metres (it meets the way along it, as a path meets a road) until it runs at `bearing` radians off straight out (positive to
 * the left of the way out, as the shape's `trackFan` turns), and fades out `reach` metres from the gate.
 * @typedef {object} GateTrack
 * @property {number} bearing - Radians off straight out, once it has bent away.
 * @property {number} [from=0] - Metres out of the gate where it leaves the way.
 * @property {number} [bend=0] - Metres over which it bends away from the way.
 * @property {number} [reach] - Metres out of the gate where it has faded (the shape's `trackReach`).
 */

/**
 * A hill of a town's plan, in metres in its frame: its top level `h` metres up within `top` of `r` of its middle (u, v), its
 * flank falling from there to the streets at `r`, and a low skirt `skirt` metres high about its foot out to 2.1 `r`. A broad
 * rise a town has grown over takes a small `top` and no skirt, so its flanks are gentle enough to build on.
 * @typedef {object} TownHill
 * @property {number} u - Its middle along the front.
 * @property {number} v - Its middle inland.
 * @property {number} h - Its top's height over the streets.
 * @property {number} r - Its radius to the foot of its flank.
 * @property {number} [top=0.74] - The share of `r` its level top covers.
 * @property {number} [skirt=5] - The height of the low skirt about its foot.
 * @property {HillScarp} [scarp] - A line across the hill beyond which it stands lower, so a rock face can stand in the step.
 */

/**
 * A scarp across a town hill, in its frame: past the line through `at` square to `out` (a unit direction), the hill keeps only
 * `keep` of its height, falling to it over `run` metres. The step it leaves is for a cliff to stand in (the land's cells are
 * too coarse for a sheer face), with the hill's own lower flank running up to its foot.
 * @typedef {object} HillScarp
 * @property {[number, number]} at - A point (u, v) on the line.
 * @property {[number, number]} out - The way across the line to the lower side.
 * @property {number} keep - The share of the hill's height kept past it.
 * @property {number} run - Metres over which the hill falls to that.
 */

/**
 * A town's frame.
 * @typedef {object} TownFrame
 * @property {string} id - The town's name in its land's data.
 * @property {TownPlan} plan - Its plan.
 * @property {{left:number, right:number, front:number, back:number}} [outlineBounds] - Extents of the wall in town coordinates.
 * @property {number} yaw - The frame's turn.
 * @property {number} x - World X of the frame's origin (the middle of its front).
 * @property {number} z - World Z of the frame's origin.
 * @property {number} water - The level of the water its quay is on.
 * @property {(x: number, z: number) => number} u - A world place's distance along the front.
 * @property {(x: number, z: number) => number} v - A world place's distance inland.
 * @property {(u: number, v: number) => [number, number]} world - A place of the frame as world [x, z].
 */

/**
 * Make a town's frame.
 * @param {object} town
 * @param {string} town.id - The town's name.
 * @param {TownPlan} town.plan - Its plan.
 * @param {number} town.x - World X of the middle of its front.
 * @param {number} town.z - World Z of the middle of its front.
 * @param {number} town.water - The level of the water its quay is on.
 * @returns {TownFrame}
 */
export function townFrame({ id, plan, x: ox, z: oz, water }) {
  const c = Math.cos(plan.yaw),
    s = Math.sin(plan.yaw);
  // Both the broad grading mask and the narrow worn strip sample the whole
  // land. Most samples are well beyond even the most distant wall.
  let outlineBounds;
  if (plan.outline) {
    const us = plan.outline.flatMap(({ a, b }) => [a[0], b[0]]),
      vs = plan.outline.flatMap(({ a, b }) => [a[1], b[1]]);
    outlineBounds = { left: Math.min(...us), right: Math.max(...us), front: Math.min(...vs), back: Math.max(...vs) };
  }
  return {
    id,
    plan,
    outlineBounds,
    yaw: plan.yaw,
    x: ox,
    z: oz,
    water,
    u: (x, z) => (x - ox) * c - (z - oz) * s,
    v: (x, z) => -(x - ox) * s - (z - oz) * c,
    world: (u, v) => [ox + u * c - v * s, oz - u * s - v * c],
  };
}

/**
 * Where a gate of a town's plan stands and which way leads out of it, in the town's frame: in its back wall, its left or
 * right wall, or (an inland town's) its front wall.
 * @param {TownPlan} plan - The town's plan.
 * @param {{ side: string, u?: number, v?: number, at?: [number, number], out?: [number, number] }} gate - One of its gates; `at` and `out` give an exact place and outward direction for an outline town.
 * @returns {{ u: number, v: number, out: [number, number] }} The gate's place, and the unit way out of it along (u, v).
 */
export function gateFrame(plan, gate) {
  if (gate.at) return { u: gate.at[0], v: gate.at[1], out: gate.out };
  if (gate.side === 'back') return { u: gate.u, v: plan.depth, out: [0, 1] };
  if (gate.side === 'front') return { u: gate.u, v: 0, out: [0, -1] };
  const s = gate.side === 'left' ? -1 : 1;
  return { u: s * plan.half, v: gate.v, out: [s, 0] };
}

/** Metres of `v` from which a port's mask fades out before its front, over 200 m, out over its harbour (an inland town's fades
 * from its mask's `near` reach before its front, over the rest of its reach). */
export const TOWN_MASK_FRONT = { port: -220 };

/** Metres beyond a town's walls within which its mask is whole (`near`) and at which it is gone (`far`). */
export const TOWN_MASK_REACH = Object.freeze({ near: 60, far: 260 });

/**
 * How far a place lies in or about any of a land's towns: 1 within `reach.near` (60 m) of its walls, falling to 0 at `reach.far`
 * (260 m), and before a port's quay out over its harbour. An inland town walled to an outline is measured from its outline
 * instead of its rectangle. A narrower reach marks only the foot of the walls (an inland town's front fades over the same reach; a port's
 * harbour keeps its own).
 * @param {TownFrame[]} frames - The land's towns.
 * @param {number} x - World X.
 * @param {number} z - World Z.
 * @param {{ near: number, far: number }} [reach=TOWN_MASK_REACH] - Metres out from the walls where the mask is whole and gone.
 * @returns {number} 0 to 1.
 */
export function townMask(frames, x, z, reach = TOWN_MASK_REACH) {
  const { near, far } = reach;
  let m = 0;
  for (const f of frames) {
    const p = f.plan,
      v = f.v(x, z),
      front = p.inland ? -near : TOWN_MASK_FRONT.port,
      fade = p.inland ? far - near : 200;
    if (p.outline && (p.inland || p.outlineGround)) {
      // a port walled to an outline keeps its rectangle's mask, which reaches out over its harbour, unless it lays its ground
      // only about its outline
      const u = f.u(x, z),
        b = f.outlineBounds;
      if (b && (b.left - u >= far || u - b.right >= far || b.front - v >= far || v - b.back >= far)) continue;
      m = Math.max(m, sstep(far, near, outsideOutline(p, u, v, far)));
      continue;
    }
    m = Math.max(
      m,
      sstep(p.half + far, p.half + near, Math.abs(f.u(x, z))) * sstep(p.depth + far, p.depth + near, v) * sstep(front - fade, front, v),
    );
  }
  return m;
}

/** The shape of the ground about a town's gates and quay, in metres unless said. */
export const TOWN_GROUND_SHAPE = {
  /** A gate's paved apron runs this far out from the threshold. */
  apron: 24,
  /** A gate's worn tracks run this far out before they fade into the land. */
  trackReach: 170,
  /** The bearings, in radians off straight out, of the tracks that fan out from a gate. */
  trackFan: [-0.6, 0.04, 0.55],
  /** The harbour off a quay is dug this far under its water. */
  harbourDepth: 6.05,
  /** A low shore's bed falls this many metres for each metre out from the water's edge. */
  shoreShelf: 0.06,
  /** A cleft harbour is dug to its bed this far beyond its rim, under the works along its edge, */
  cleftDig: 4,
  /** and climbs back to the town's ground over this much more. */
  cleftRise: 6,
  /** An outline port's ground is whole within this far of its outline, */
  outlineNear: 40,
  /** and gone this far from it. */
  outlineFar: 150,
  /** A ground's wear fades into the land round it over this much. */
  yardEdge: 5,
};

/**
 * @typedef {object} TownGround
 * @property {(frame: TownFrame, x: number, z: number, h: number) => number} groundAt - A town's ground at a world place over
 * land of height `h`; the land beyond its reach is returned as it was. Writes into the site record what lies there:
 * `paved`, `track`, `yard` and `chalk` (each raised to how far the place is that, 0 to 1), and `water` (the level of a
 * lake's harbour where one is dug).
 */

/**
 * Make the ground of a land's towns.
 * @param {object} options
 * @param {(x: number, z: number, octaves: number, channel: number) => number} options.fbm - Seeded fractal noise, 0 to 1.
 * @param {(x: number, z: number, channel: number) => number} options.vnoise - Seeded value noise, 0 to 1.
 * @param {{ paved: number, track: number, yard: number, chalk: number, water: number }} options.site - The record of the place the land is working out, which the ground writes into.
 * @param {(frame: TownFrame, gate: number) => [number, number, number, number][]} [options.gateGrounds] - The grounds beaten
 * bare outside a town's gate number `gate`, each as metres [out from the gate, to the right of the way out, across the way, along it].
 * @param {Partial<typeof TOWN_GROUND_SHAPE>} [options.shape] - Changes to {@link TOWN_GROUND_SHAPE}.
 * @returns {TownGround}
 */
export function createTownGround({ fbm, vnoise, site, gateGrounds = () => [], shape = {} }) {
  const {
    apron: APRON,
    trackReach: TRACK_REACH,
    trackFan: TRACK_FAN,
    harbourDepth: HARBOUR_DEPTH,
    shoreShelf: SHORE_SHELF,
    yardEdge: YARD_EDGE,
    cleftDig: CLEFT_DIG,
    cleftRise: CLEFT_RISE,
    outlineNear: OUTLINE_NEAR,
    outlineFar: OUTLINE_FAR,
  } = { ...TOWN_GROUND_SHAPE, ...shape };
  // How far (u, v) lies outside a rectangle { u, v, w, d } of a city's frame, in metres; negative inside it.
  const outsideRect = (r, u, v) => Math.max(Math.abs(u - r.u) - r.w / 2, Math.abs(v - r.v) - r.d / 2);
  // Where a gate is and which way is out of it, in the town's frame, as [u, v, out along u, out along v] (gateFrame's, without its object).
  const GATE_AT = {
    back: (p, gate) => [gate.u, p.depth, 0, 1],
    front: (p, gate) => [gate.u, 0, 0, -1], // an inland town's
    left: (p, gate) => [-p.half, gate.v, -1, 0],
    right: (p, gate) => [p.half, gate.v, 1, 0],
  };
  // (an outline port that lays its ground about its outline, `outlineGround`, stands its gates where they say they are, `at`)
  const gateAt = (p, gate) =>
    p.outlineGround && gate.at
      ? [gate.at[0], gate.at[1], ...(gate.out ?? GATE_AT[gate.side](p, gate).slice(2))]
      : GATE_AT[gate.side](p, gate);
  // How far (u, v) of a town's frame lies on the paved apron before one of its gates: setts from the threshold out for a few
  // paces, as wide as the way through the gate and spreading a little, fading into the trodden earth beyond.
  function gateApron(p, gate, u, v) {
    const [gu, gv, ou, ov] = gateAt(p, gate),
      out = (u - gu) * ou + (v - gv) * ov,
      across = Math.abs((u - gu) * ov - (v - gv) * ou);
    if (out < -3 || out > APRON + 4) return 0;
    return sstep(APRON, APRON * 0.45, out) * sstep(6.5 + out * 0.25, 4 + out * 0.15, across);
  }
  // How far (u, v) lies on one of the tracks worn into the ground by feet, hooves and carts that fan out from a gate across
  // the land round the walls, each wandering a little, 0..1.
  function gateTracks(p, gate, u, v) {
    const [gu, gv, ou, ov] = gateAt(p, gate),
      out = (u - gu) * ou + (v - gv) * ov,
      across = (u - gu) * ov - (v - gv) * ou;
    if (gate.tracks) return ownTracks(gate.tracks, gu, gv, out, across);
    if (out < 8 || out > TRACK_REACH) return 0;
    let on = 0;
    TRACK_FAN.forEach((bearing, i) => {
      const wander = 7 * Math.sin(out * 0.027 + gu * 0.11 + gv * 0.07 + i * 2.1) * sstep(10, 60, out),
        off = Math.abs(across - out * Math.tan(bearing) - wander) * Math.cos(bearing);
      on = Math.max(on, sstep(5.5, 2, off)); // a band of trampled ground some paces wide, no narrower than the bake's spacing
    });
    return on * sstep(TRACK_REACH, TRACK_REACH * 0.55, out) * sstep(8, 22, out);
  }
  // How far a place `out` metres out of a gate at (gu, gv) and `across` the way lies on one of the gate's own tracks, 0..1:
  // each leaves the way where it says, bending off it so that it meets the way along it rather than at an angle.
  function ownTracks(tracks, gu, gv, out, across) {
    let on = 0;
    tracks.forEach(({ bearing, from = 0, bend = 0, reach = TRACK_REACH }, i) => {
      const run = out - from;
      if (run < 0 || out > reach) return;
      const away = (Math.tan(bearing) * run * run) / (run + bend || 1), // level with the way where it leaves, then at its bearing
        wander = 7 * Math.sin(out * 0.027 + gu * 0.11 + gv * 0.07 + i * 2.1) * sstep(10, 60, run),
        off = Math.abs(across - away - wander) * Math.cos(bearing),
        fade = sstep(reach, from + (reach - from) * 0.55, out) * sstep(from + 4, from + 16, out);
      on = Math.max(on, sstep(5.5, 2, off) * fade);
    });
    return on;
  }
  // How far (u, v) lies on one of the grounds outside a gate (`gateGrounds`): beaten bare by the
  // beasts and people that use it, its edge ragged, 0..1.
  function gateYards(yards, u, v) {
    let on = 0;
    for (let i = 0; i < yards.length; i += 4) {
      const past = Math.max(Math.abs(u - yards[i]) - yards[i + 2], Math.abs(v - yards[i + 1]) - yards[i + 3]);
      if (past < YARD_EDGE) on = Math.max(on, sstep(YARD_EDGE, -1, past + (vnoise(u * 0.21, v * 0.21, 363) - 0.5) * 4));
    }
    return on;
  }
  // A town's grounds as gateYards reads them, worked out once: the middle of each in the town's frame and half its reach along u
  // and along v, one after another (every point of the ground round a town asks them all).
  const yardsOf = new Map();
  function townYards(f) {
    if (yardsOf.has(f.plan)) return yardsOf.get(f.plan);
    const yards = [];
    f.plan.gates.forEach((gate, i) => {
      const [gu, gv, ou, ov] = gateAt(f.plan, gate);
      // `right` is to the right of the way out: (-ov, ou); a ground lies across the way by w and along it by d
      for (const [out, right, w, d] of gateGrounds(f, i))
        yards.push(gu + ou * out - ov * right, gv + ov * out + ou * right, (ou ? d : w) / 2, (ou ? w : d) / 2);
    });
    yardsOf.set(f.plan, Float64Array.from(yards));
    return yardsOf.get(f.plan);
  }
  // The town's own ground inside its walls, and outside them the aprons before its gates, the tracks worn from them and the
  // grounds beside them.
  function aboutTown(f, u, v, inside) {
    const p = f.plan;
    if (inside)
      site.paved = 1; // the town's own ground (its streets are its plan's)
    else {
      for (const gate of p.gates) {
        site.paved = Math.max(site.paved, gateApron(p, gate, u, v));
        site.track = Math.max(site.track, gateTracks(p, gate, u, v));
      }
      site.yard = Math.max(site.yard, gateYards(townYards(f), u, v));
    }
  }
  // A port's cleft, worked out once, and where the place being shaped lies about it.
  const cleftOf = new Map(),
    reach = { along: 0, across: 0, half: 0, rim: 0, outside: 0 };
  function cleftFor(p) {
    if (!cleftOf.has(p)) cleftOf.set(p, createCleft(p.cleft));
    return cleftOf.get(p);
  }
  // How far (u, v) lies cut away by a port's cleft, 0 to 1, with `reach` left measured.
  function cutBy(cleft, u, v) {
    cleft.measure(u, v, reach);
    return sstep(CLEFT_DIG + CLEFT_RISE, CLEFT_DIG, reach.outside);
  }
  // An outline port's reach along its front: the open legs' span along u, where its harbour is dug.
  const fronts = new Map();
  function frontOf(p) {
    if (!fronts.has(p)) {
      let u0 = Infinity,
        u1 = -Infinity;
      for (const leg of p.outline)
        if (leg.open) {
          u0 = Math.min(u0, leg.a[0], leg.b[0]);
          u1 = Math.max(u1, leg.a[0], leg.b[0]);
        }
      fronts.set(p, u0 <= u1 ? [u0, u1] : [-p.quayHalf, p.quayHalf]);
    }
    return fronts.get(p);
  }
  // How far along u a port's low shore runs (1) rather than the landing it keeps (0).
  const lowShore = (shore, u) => (shore.keep ? 1 - sstep(4, -4, Math.max(shore.keep[0] - u, u - shore.keep[1])) : 1);
  const canalGround = createCanalGround();
  // A city's ground: deep water off the quay, a level apron behind it, then the streets climbing inland, its hill if it has
  // one and the terrace its keep stands on if it has one; a parade ground is white with dust (site.chalk). An inland town stands
  // on the land as it lies, its walls and houses stepping with it: only what lies on its ground is the town's. A port's
  // `waterline` moves its water's edge off v = 0, and its `shore` lays a beach where a quay would stand.
  function groundAt(f, x, z, h) {
    const p = f.plan,
      u = f.u(x, z),
      v = f.v(x, z),
      au = Math.abs(u),
      byOutline = !p.inland && p.outline && p.outlineGround,
      beyond = byOutline ? Math.max(160, (p.outlineGround.far ?? OUTLINE_FAR) + 10) : 160;
    if (au > p.half + beyond || v > p.depth + beyond || v < (p.inland ? -160 : -260)) return h;
    if (p.inland) {
      aboutTown(f, u, v, au < p.half && v > 0 && v < p.depth && insideOutline(p, u, v));
      if (p.streetY != null) {
        const outside = p.outline ? outsideOutline(p, u, v) : Math.max(au - p.half, -v, v - p.depth),
          dry = site.water > f.water ? sstep(site.water, site.water + 0.9, h) : 1;
        let grade = p.streetY + (p.tiers ? tiersAt(p.tiers, v) : 0);
        if (p.sinks)
          for (const sink of p.sinks) {
            const du = u - sink.u,
              dv = v - sink.v;
            if (Math.abs(du) < sink.ru && Math.abs(dv) < sink.rv)
              grade -= sink.depth * sstep(1, 0.22, Math.hypot(du / sink.ru, dv / sink.rv));
          }
        h = lerp(h, grade, dry * sstep(OUTLINE_FAR, OUTLINE_NEAR, outside));
      }
      return p.canals ? canalGround(p.canals, u, v, h) : h;
    }
    const w = p.waterline ? v - edgeAt(p.waterline, u) : v, // metres inland of the water's edge
      low = p.shore ? lowShore(p.shore, u) : 0,
      cleft = p.cleft ? cleftFor(p) : null,
      cut = cleft ? cutBy(cleft, u, v) : 0,
      cutBed = cleft ? f.water - cleft.depth : 0;
    if (cut > 0 && p.lake) site.water = f.water; // a lake port's cleft is of the lake's water
    if (w < 0) {
      // along the front: off the quay, or off an outline port's open legs
      const front = byOutline ? sstep(70, 12, Math.max(frontOf(p)[0] - u, u - frontOf(p)[1])) : sstep(p.quayHalf + 70, p.quayHalf + 12, au),
        dug = sstep(-260, -170, v) * sstep(-1, -5, w) * front,
        bed = low
          ? lerp(f.water - HARBOUR_DEPTH, Math.max(f.water - HARBOUR_DEPTH, f.water - 0.5 + w * SHORE_SHELF), low)
          : f.water - HARBOUR_DEPTH;
      if (p.lake && dug > 0) site.water = f.water; // a lake's harbour is of the lake's water, wherever it is dug
      const harbour = Math.min(h, lerp(h, bed, dug)); // dug, never filled: where the sea is deeper off the quay a basin raised the bed into a pale rectangle
      return cut > 0 ? Math.min(harbour, lerp(harbour, cutBed, cut)) : harbour;
    }
    let g =
      lerp(p.quay - 1, p.quay + 0.15, clamp((w - (p.quayApron === undefined ? 44 : p.quayApron - 10)) / 12, 0, 1)) +
      (p.tiers ? tiersAt(p.tiers, v) : p.rise * sstep(60, p.depth, v));
    if (low) g = lerp(g, lerp(f.water - 0.5, g, sstep(-2, p.shore.slope, w)), low); // the beach rising from the water
    g += (fbm(x * 0.011, z * 0.011, 2, 361) - 0.5) * 1.6 * sstep(70, 130, v);
    if (p.hill) g += hillAt(p.hill, x, z, u, v);
    if (p.hills) for (const hill of p.hills) g += hillAt(hill, x, z, u, v);
    if (p.keep.terrace) g += p.keep.terrace * sstep(9, -1, outsideRect(p.keep, u, v));
    if (p.parade) site.chalk = Math.max(site.chalk, sstep(5, -5, outsideRect(p.parade, u, v)));
    if (cut > 0) g = lerp(g, cutBed, cut); // the cleft's sheer sides, dug a little past its rim
    aboutTown(f, u, v, au < p.half && v < p.depth && insideOutline(p, u, v) && !(low && w < p.shore.slope));
    if (byOutline) {
      const { near = OUTLINE_NEAR, far = OUTLINE_FAR } = p.outlineGround === true ? {} : p.outlineGround,
        laid = lerp(h, g, sstep(far, near, outsideOutline(p, u, v)));
      return p.ditches ? laid - ditchAt(p.ditches, u, v) : laid;
    }
    const laid = lerp(h, g, sstep(p.half + 150, p.half + 40, au) * sstep(p.depth + 150, p.depth + 40, v));
    return p.ditches ? laid - ditchAt(p.ditches, u, v) : laid;
  }

  // How high a hill of a port's plan raises (u, v): its level top, its flank, and the low skirt about its foot; its outline
  // roughened by noise so it does not read as a circle.
  function hillAt({ u: hu, v: hv, h, r, top = HILL_TOP, skirt = HILL_SKIRT, scarp }, x, z, u, v) {
    const hd = Math.hypot(u - hu, v - hv) * (0.9 + 0.2 * vnoise(x * 0.016, z * 0.016, 362));
    let rise = h * sstep(r, r * top, hd);
    if (scarp) {
      const past = (u - scarp.at[0]) * scarp.out[0] + (v - scarp.at[1]) * scarp.out[1];
      rise *= 1 - (1 - scarp.keep) * sstep(0, scarp.run, past);
    }
    return rise + skirt * sstep(r * 2.1, r, hd);
  }

  // How deep (u, v) lies dug by a port's ditches: their depth along their floors, rising up their sides to nothing at the rim.
  function ditchAt(ditches, u, v) {
    let dug = 0;
    for (const { pts, half, depth } of ditches)
      for (let i = 0; i + 1 < pts.length; i++) {
        const [au, av] = pts[i],
          [bu, bv] = pts[i + 1],
          du = bu - au,
          dv = bv - av,
          t = clamp(((u - au) * du + (v - av) * dv) / (du * du + dv * dv || 1), 0, 1),
          off = Math.hypot(u - au - du * t, v - av - dv * t);
        if (off < half) dug = Math.max(dug, depth * sstep(half, half * 0.55, off));
      }
    return dug;
  }

  return { groundAt };
}
