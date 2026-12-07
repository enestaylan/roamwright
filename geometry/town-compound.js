/**
 * Circular self-contained town compounds: a perimeter wall and gate around inward-facing houses, an open hub and an optional
 * well pool. The lots join the ordinary town-house pipeline; the wall and well use the same town-frame builders and colliders.
 * @module
 */

import { C as defaultColor, createUnitShapes, TRS as defaultTransform } from './primitives.js';

const DEFAULT_GATE = 4.5;
const DEFAULT_WALL_HEIGHT = 2.6;

function gateAngle(camp) {
  return camp.gate ?? Math.PI;
}

/**
 * Places house lots around the inside of every `plan.town.camps` circle. Each camp is `{ id, u, v, r, gate?, district? }`;
 * `gate` is the bearing of its entrance (0 east, PI west). A camp and its gate leave the hub and the way in open.
 * @param {object} plan - Town plan from `layTown`.
 * @param {() => number} rng - Seeded random generator.
 * @returns {Array<object>} Ordinary lots for `townLots`, with depth axes pointing towards the hub.
 */
export function compoundLots(plan, rng) {
  const lots = [];
  for (const camp of plan.town.camps ?? []) {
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

  function well(K, camp, rng) {
    const y = K.Y(camp.u, camp.v),
      sand = color(0x8b8068, 0.04, rng),
      rim = color(0x9a9382, 0.04, rng),
      water = color(0x486467);
    // A shallow sandpit, a low stone kerb and water below its lip, rather than a fountain in the private ground.
    K.grey.add(shapes.cyl16, sand, transform(camp.u, y - 0.12, -camp.v, 7, 0.16, 7));
    K.grey.add(shapes.cyl16, water, transform(camp.u, y + 0.04, -camp.v, 3.1, 0.05, 3.1));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      K.stone.box(camp.u + Math.cos(a) * 1.7, y + 0.04, -(camp.v + Math.sin(a) * 1.7), 0.85, 0.46, 0.55, rim, a);
    }
    K.solid(camp.u, camp.v, 1.9, 1.9);
  }

  function compoundWall(K, camp, rng) {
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
        low = Math.min(K.Y(au, av), K.Y(bu, bv), K.Y(u, v)) - 0.6,
        top = Math.max(K.Y(au, av), K.Y(bu, bv)) + height;
      K.stone.box(u, low, -v, length + 0.18, top - low, 0.72, col, yaw);
      K.stone.box(u, top, -v, length + 0.22, 0.18, 0.88, col, yaw);
      K.solid(u, v, length / 2 + 0.1, 0.36, yaw);
    }
    for (const side of [-1, 1]) {
      const a = gate + (side * gateWidth) / camp.r,
        u = camp.u + Math.cos(a) * camp.r,
        v = camp.v + Math.sin(a) * camp.r,
        y = K.Y(u, v);
      K.grey.box(u, y - 0.4, -v, 1.15, height + 0.8, 1.15, col);
      K.solid(u, v, 0.58, 0.58);
    }
    if (camp.well) well(K, camp, rng);
  }

  function townCompounds(K, rng, plan) {
    for (const camp of plan.town.camps ?? []) compoundWall(K, camp, rng);
  }

  return { townCompounds };
}
