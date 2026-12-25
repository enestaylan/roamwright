/**
 * Any machine by its kind's name (a great bow, a crane, one of the world's own) as a part of a larger recipe, standing still: so a wall names the
 * engines on it, and a quay its cranes, beside their stones. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { placedMachine } from 'roamwright/geometry/machines/placed-machine.js';
 * import { LOOSED } from 'roamwright/motion/machines/machine-work.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * placedMachine(into, { kind: 'ballista', up: 6, row: 3, gap: 12, state: LOOSED, told: { detail: 1 } });
 * ```
 *
 * @level whole
 * @need an engine on a wall or a crane on a quay in a building's own recipe
 * @module
 */
import { inFrame, jointAt } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { buildMachine } from './machine-kinds.js';

/**
 * The machine `kind`, told what `buildMachine` takes in `told` and how it stands in `state`, its foot on the joint and its front to +z. `solid`,
 * `[wide, deep]`, stops a walker.
 */
export const placedMachine = placedPart('placedMachine', { kind: ['crane'], told: [{}], state: [null], solid: [null] }, (into, own) => {
  const { kind, told, state, solid, seed } = own;
  inFrame(into, own, () => buildMachine(into.kit ?? into, kind, { seed, ...told }, { state }));
  return { solids: solid ? [{ ...jointAt(own, 0), wide: solid[0], deep: solid[1] }] : [] };
});
