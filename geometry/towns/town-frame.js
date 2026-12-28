/**
 * A town's own frame on a land: `u` along its front, `v` inland from it, the frame of each of its gates, and how far a place lies in or
 * about the town. Plain arithmetic, the same on a page and in a worker.
 *
 * ```js
 * const plan = { yaw: 0.3, half: 160, depth: 220, quayHalf: 90, quay: 3, rise: 10, gates: [] },
 *   frame = townFrame({ id: 'port', x: 400, z: -200, water: 0, plan });
 * const [x, z] = frame.world(0, 80); // eighty metres inland of the middle of its front
 * ```
 *
 * @level part
 * @need a town's own directions on a land: along its front, inland from it, out of its gates
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { outsideOutline } from './town-plan.js';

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
 * @property {{ side: 'back' | 'front' | 'left' | 'right', u?: number, v?: number, at?: [number, number], out?: [number, number], tracks?: import('./gate-tracks.js').GateTrack[] }[]} gates - Each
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
 *   it stand; {@link geometry/towns/land-town-ground!TOWN_GROUND_SHAPE TOWN_GROUND_SHAPE}).
 * @property {boolean | { near?: number, far?: number }} [outlineGround] - A port walled to an outline lays its ground and its
 *   mask only about the outline: whole within `near` metres of it (40) and gone at `far` (150), its harbour dug only off the
 *   outline's open legs, and the aprons, tracks and grounds of its gates laid where its gates stand (a gate's `at` and `out`,
 *   as gateFrame reads them). Without it a port levels its frame's whole rectangle.
 * @property {{ pts: [number, number][], half: number, depth: number }[]} [ditches] - A port's dry ditches before its walls: each
 *   dug `depth` metres down along its [u, v] points, its floor level across the inner half of its `half` width and its sides
 *   rising steeply to the rim (a bridge over it is the town's to build).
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
  const cos = Math.cos(plan.yaw),
    sin = Math.sin(plan.yaw);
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
    u: (x, z) => (x - ox) * cos - (z - oz) * sin,
    v: (x, z) => -(x - ox) * sin - (z - oz) * cos,
    world: (u, v) => [ox + u * cos - v * sin, oz - u * sin - v * cos],
  };
}

/**
 * A gate in the middle of each of a town's four walls, as a plan's `gates` tells them: for an inland town, whose ways come from every side.
 * @param {number} depth - Metres from its front wall to its back wall.
 * @returns {{ side: string, u?: number, v?: number }[]}
 */
export const gateInEachWall = depth => [
  { side: 'front', u: 0 },
  { side: 'back', u: 0 },
  { side: 'left', v: depth / 2 },
  { side: 'right', v: depth / 2 },
];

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

/**
 * The ground before a gate of a town: the places so far out along its road and to the road's side, on the land.
 * @param {{ plan: TownPlan, world: (u: number, v: number) => number[] }} frame - The town's frame (`townFrame`).
 * @param {object} gate - One of its plan's gates, as `gateFrame` takes it.
 * @returns {{ at: (along: number, across: number) => number[], openSide: number }} `at` gives the ground `[x, z]` so many metres out from
 *   the gate and to the road's side; `openSide` is the side, 1 or -1, away from a walled compound of the plan (`compound`), 0 where both are open.
 */
export function gateApproach(frame, gate) {
  const { u, v, out } = gateFrame(frame.plan, gate),
    side = [-out[1], out[0]],
    { compound } = frame.plan;
  return {
    at: (along, across) => frame.world(u + out[0] * along + side[0] * across, v + out[1] * along + side[1] * across),
    openSide: compound ? -Math.sign(side[0] * (compound.u - u) + side[1] * (compound.v - v)) || 1 : 0,
  };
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
  let mask = 0;
  for (const frame of frames) {
    const plan = frame.plan,
      v = frame.v(x, z),
      front = plan.inland ? -near : TOWN_MASK_FRONT.port,
      fade = plan.inland ? far - near : 200;
    if (plan.outline && (plan.inland || plan.outlineGround)) {
      // a port walled to an outline keeps its rectangle's mask, which reaches out over its harbour, unless it lays its ground
      // only about its outline
      const u = frame.u(x, z),
        b = frame.outlineBounds;
      if (b && (b.left - u >= far || u - b.right >= far || b.front - v >= far || v - b.back >= far)) continue;
      mask = Math.max(mask, sstep(far, near, outsideOutline(plan, u, v, far)));
      continue;
    }
    mask = Math.max(
      mask,
      sstep(plan.half + far, plan.half + near, Math.abs(frame.u(x, z))) *
        sstep(plan.depth + far, plan.depth + near, v) *
        sstep(front - fade, front, v),
    );
  }
  return mask;
}
