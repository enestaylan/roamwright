/**
 * Circular self-contained town compounds: a perimeter wall and gate around inward-facing houses, an open hub and an optional
 * well pool. The lots join the ordinary town-house pipeline; the wall and well use the same town-frame builders and colliders.
 *
 * ```js
 * const plan = { yaw: 0, half: 100, depth: 200, wall: 0xb0a088, gates: [] },
 *   town = createCityFortification().cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
 * const camp = { id: 'camp', u: 0, v: 60, r: 34, gate: 0 };
 * const laid = layTown({ ...plan, town: { margin: 6, kept: [], squares: [], streets: [], camps: [camp], districts: [{ id: 'home', u0: -90, u1: 90, v0: 6, v1: 190, lanes: 8, alleys: 6, lane: 4 }] } }, mulberry32(4));
 * const lots = compoundLots(laid, mulberry32(5)); // where its houses stand
 * createTownCompounds().townCompounds(town, mulberry32(7), laid);
 * ```
 *
 * @level place
 * @need a round compound with its own wall, gate and well, its houses facing inwards
 * @module
 */

import { C as defaultColor, createUnitShapes, TRS as defaultTransform } from '../builder/primitives.js';

const DEFAULT_GATE = 4.5;
const DEFAULT_WALL_HEIGHT = 2.6;
const WALL_HALF = 0.36; // half the wall's thickness, metres
// A terrace: the ring of houses with their backs on a camp's wall, a lot's back corners this far inside the wall's inner face,
// its depth TERRACE_DEPTH where the camp gives none, and its front near TERRACE_WIDTH wide.
const TERRACE_BACK = 0.15,
  TERRACE_DEPTH = 8,
  TERRACE_WIDTH = 8;

function gateAngle(camp) {
  return camp.gate ?? Math.PI;
}

/**
 * A terraced camp's ring: one lot to each arc of the circle but the gate's, every lot `terraceDepth` deep with its back
 * corners against the wall and its front corners touching its neighbours'. No random number is drawn.
 * @param {object} plan - Town plan from `layTown`.
 * @param {object} camp - The camp.
 * @returns {Array<object>} Its lots, in order round the circle from the gate; each notes its neighbours in the ring
 *   (`ring: [the lot before, the lot after]`, their offsets in this list, null at the gate) and has a blank back.
 */
function terraceLots(plan, camp) {
  const depth = camp.terraceDepth ?? TERRACE_DEPTH,
    gate = gateAngle(camp),
    inner = camp.r - WALL_HALF - TERRACE_BACK, // the radius the back corners reach
    gateWidth = camp.gateWidth ?? DEFAULT_GATE,
    // the passage the ring leaves at the gate: as wide at the lots' fronts as the gate's opening, and no narrower than it at the wall
    front0 = inner - depth,
    gap = Math.max(gateWidth / camp.r, Math.asin(Math.min(1, gateWidth / front0))),
    arc = Math.PI * 2 - gap * 2,
    count = Math.max(3, Math.round((arc * front0) / TERRACE_WIDTH)),
    step = arc / count,
    // the width that makes the fronts touch, the back's radius it leaves, and the width again from the fronts' new radius
    width0 = 2 * front0 * Math.tan(step / 2),
    back = Math.sqrt(inner * inner - (width0 / 2) ** 2),
    width = 2 * (back - depth) * Math.tan(step / 2),
    middle = back - depth / 2,
    lots = [];
  for (let i = 0; i < count; i++) {
    const angle = gate + gap + (i + 0.5) * step;
    lots.push({
      u: camp.u + Math.cos(angle) * middle,
      v: camp.v + Math.sin(angle) * middle,
      w: width,
      d: depth,
      du: -Math.cos(angle),
      dv: -Math.sin(angle),
      faces: 'court',
      compound: true,
      terrace: true,
      blankBack: true,
      ring: [i > 0 ? -1 : null, i < count - 1 ? 1 : null],
      district: camp.district ?? plan.town.districts[0]?.id,
      camp: camp.id,
    });
  }
  return lots;
}

/**
 * Places house lots around the inside of every `plan.town.camps` circle. Each camp is `{ id, u, v, r, gate?, district?,
 * terrace?, terraceDepth? }`; `gate` is the bearing of its entrance (0 east, PI west). A camp and its gate leave the hub and
 * the way in open. A camp with `terrace` lays one continuous curved terrace instead of houses apart: lots touching all
 * round but at the gate, `terraceDepth` metres deep (8 if not given) with their blank backs on the wall.
 * @param {object} plan - Town plan from `layTown`.
 * @param {() => number} rng - Seeded random generator (a terrace draws nothing from it).
 * @returns {Array<object>} Ordinary lots for `townLots`, with depth axes pointing towards the hub.
 */
export function compoundLots(plan, rng) {
  const lots = [];
  for (const camp of plan.town.camps ?? []) {
    if (camp.terrace) {
      lots.push(...terraceLots(plan, camp));
      continue;
    }
    const count = Math.max(5, Math.round((Math.PI * 2 * (camp.r - 5)) / 11));
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2,
        fromGate = Math.atan2(Math.sin(angle - gateAngle(camp)), Math.cos(angle - gateAngle(camp)));
      if (Math.abs(fromGate) < (DEFAULT_GATE + 5) / camp.r) continue;
      const width = 7 + rng() * 3,
        depth = 7 + rng() * 3,
        radius = camp.r - depth * 0.55 - 1.2;
      lots.push({
        u: camp.u + Math.cos(angle) * radius,
        v: camp.v + Math.sin(angle) * radius,
        w: width,
        d: depth,
        du: -Math.cos(angle),
        dv: -Math.sin(angle),
        faces: 'court',
        compound: true,
        district: camp.district ?? plan.town.districts[0]?.id,
        camp: camp.id,
      });
    }
  }
  return lots;
}

/**
 * Creates circular compound walls and well pools bound to unit shapes, colour and transform helpers.
 * @param {object} [options]
 * @param {object} [options.shapes] - Unit shapes (`createUnitShapes`).
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @returns {{ townCompounds: (K: object, rng: () => number, plan: object) => void }}
 */
export function createTownCompounds(options = {}) {
  const shapes = options.shapes ?? createUnitShapes(),
    color = options.color ?? defaultColor,
    transform = options.transform ?? defaultTransform;

  function well(kit, camp, rng) {
    const y = kit.Y(camp.u, camp.v),
      sand = color(0x8b8068, 0.04, rng),
      rim = color(0x9a9382, 0.04, rng),
      water = color(0x486467);
    // A shallow sandpit, a low stone kerb and water below its lip, rather than a fountain in the private ground.
    kit.grey.add(shapes.cyl16, sand, transform(camp.u, y - 0.12, -camp.v, 7, 0.16, 7));
    kit.grey.add(shapes.cyl16, water, transform(camp.u, y + 0.04, -camp.v, 3.1, 0.05, 3.1));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      kit.stone.box(camp.u + Math.cos(a) * 1.7, y + 0.04, -(camp.v + Math.sin(a) * 1.7), 0.85, 0.46, 0.55, rim, a);
    }
    kit.solid(camp.u, camp.v, 1.9, 1.9);
  }

  function compoundWall(kit, camp, rng) {
    const segments = Math.max(16, Math.round(camp.r * 0.85)),
      gate = gateAngle(camp),
      height = camp.wall ?? DEFAULT_WALL_HEIGHT,
      gateWidth = camp.gateWidth ?? DEFAULT_GATE,
      col = color(camp.col ?? 0x918b7c, 0.05, rng);
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * Math.PI * 2,
        a1 = ((i + 1) / segments) * Math.PI * 2,
        mid = (a0 + a1) / 2,
        fromGate = Math.atan2(Math.sin(mid - gate), Math.cos(mid - gate));
      if (Math.abs(fromGate) < gateWidth / camp.r) continue;
      const au = camp.u + Math.cos(a0) * camp.r,
        av = camp.v + Math.sin(a0) * camp.r,
        bu = camp.u + Math.cos(a1) * camp.r,
        bv = camp.v + Math.sin(a1) * camp.r,
        u = (au + bu) / 2,
        v = (av + bv) / 2,
        length = Math.hypot(bu - au, bv - av),
        yaw = Math.atan2(bv - av, bu - au),
        low = Math.min(kit.Y(au, av), kit.Y(bu, bv), kit.Y(u, v)) - 0.6,
        top = Math.max(kit.Y(au, av), kit.Y(bu, bv)) + height;
      kit.stone.box(u, low, -v, length + 0.18, top - low, 0.72, col, yaw);
      kit.stone.box(u, top, -v, length + 0.22, 0.18, 0.88, col, yaw);
      kit.solid(u, v, length / 2 + 0.1, 0.36, yaw);
    }
    for (const side of [-1, 1]) {
      const a = gate + (side * gateWidth) / camp.r,
        u = camp.u + Math.cos(a) * camp.r,
        v = camp.v + Math.sin(a) * camp.r,
        y = kit.Y(u, v);
      kit.grey.box(u, y - 0.4, -v, 1.15, height + 0.8, 1.15, col);
      kit.solid(u, v, 0.58, 0.58);
    }
    if (camp.well) well(kit, camp, rng);
  }

  function townCompounds(K, rng, plan) {
    for (const camp of plan.town.camps ?? []) compoundWall(K, camp, rng);
  }

  return { townCompounds };
}
