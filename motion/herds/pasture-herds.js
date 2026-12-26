/**
 * The herds of the pastures about a place, gathered into one crowd for each kind of beast: a herd inside a round pen's rails, one
 * spread in a wide ring about something, or beasts loose each at a spot of its own. Every beast is a crowd member at graze
 * (motion/herds/herd-graze.js, motion/herds/pen-flocks.js), for a crowd registry to draw. Arithmetic only, worker-safe.
 *
 * ```js
 * const [sheep] = pastureHerds([{ kind: 'sheep', x: 40, z: -10, radius: 12, count: 8 }]);
 * sheep.list; // the members of a crowd
 * ```
 *
 * @level place
 * @need beasts grazing in pens and about a village
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { grazeHerd } from './herd-graze.js';
import { penRound } from './pen-flocks.js';

/** How the beasts of a pasture are laid out when a caller gives nothing else (metres). */
export const PASTURE_DEFAULTS = Object.freeze({
  size: 1, // a beast's size against its build's,
  spread: 0.2, // and how much larger one may be
  rails: 1.4, // how far it keeps from a pen's rails,
  roam: 1.3, // goes to and fro inside them,
  loose: 1.6, // and goes from a spot of its own
  penLane: Object.freeze([2, 3]), // the ways through a herd in a pen
  ring: Object.freeze({ roam: 3.7, band: Object.freeze([3, 14]), lane: Object.freeze([6, 24]), glade: 46, open: 0.45 }), // and one spread in a ring
});

const far = (x, z, px, pz) => Math.hypot(px - x, pz - z);

function penHerd(random, { x, z, radius, count, young = 0 }, wants) {
  const within = radius - wants.rails - wants.roam;
  return grazeHerd(random, {
    ...{ count, x, z, radius, young, size: wants.size, spread: wants.spread, roam: wants.roam, open: 0, lane: wants.penLane },
    inside: (px, pz) => far(x, z, px, pz) < within,
  });
}

function ringHerd(random, { x, z, inner, outer, count, young = 0 }, wants) {
  return grazeHerd(random, {
    ...{ count, x, z, young, size: wants.size, spread: wants.spread, ...wants.ring },
    draw(next, out) {
      const a = next() * TAU,
        r = inner + (outer - inner) * next();
      out.x = x + Math.sin(a) * r;
      out.z = z + Math.cos(a) * r;
    },
    inside: (px, pz) => far(x, z, px, pz) > inner && far(x, z, px, pz) < outer,
  });
}

const looseBeasts = (random, { spots }, wants) =>
  spots.map(([x, z]) => penRound(random, [x, z, random() * TAU, wants.size + random() * wants.spread, 0], wants.loose));

/**
 * Lays out the herds of some pastures, those of one kind as one crowd.
 * @param {object[]} pastures Each with its `kind` (anything the caller tells its crowds apart by) and either `spots` (`[[x, z], ...]`,
 *   beasts loose), `{ x, z, inner, outer, count, young }` (a ring) or `{ x, z, radius, count, young }` (a pen).
 * @param {object} [options] What differs from `PASTURE_DEFAULTS`.
 * @returns {Array<{ kind: any, list: object[], x: number, z: number }>} Each crowd's members and their middle.
 */
export function pastureHerds(pastures, options = {}) {
  const wants = { ...PASTURE_DEFAULTS, ...options },
    kinds = new Map();
  for (const pasture of pastures) {
    if (!kinds.has(pasture.kind)) kinds.set(pasture.kind, []);
    kinds.get(pasture.kind).push(pasture);
  }
  return Array.from(kinds, ([kind, alike]) => {
    const [x0, z0] = alike[0].spots?.[0] ?? [alike[0].x, alike[0].z],
      random = mulberry32(Math.round(x0 * 7 + z0 * 3)),
      list = alike.flatMap(pasture => {
        const herdOf = pasture.spots ? looseBeasts : pasture.outer ? ringHerd : penHerd;
        return herdOf(random, pasture, wants);
      });
    return {
      kind,
      list,
      x: list.reduce((sum, beast) => sum + beast.ax, 0) / list.length,
      z: list.reduce((sum, beast) => sum + beast.az, 0) / list.length,
    };
  });
}
