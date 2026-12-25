/**
 * Any thing by its kind's name (a stool, a bed, a cauldron, one of the world's own) as a part of a larger recipe, so that a house or a yard names
 * what stands in it beside its walls. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { placedThing } from 'roamwright/geometry/towns/placed-thing.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * placedThing(into, { kind: 'stool', aside: 0.8, pair: true, told: { high: 0.44, wood: 0x6b4a2c }, solid: [0.4, 0.4] });
 * ```
 *
 * @level whole
 * @need a stool, a bed or a jar standing in a house's own recipe
 * @module
 */
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { buildThing } from '../props/thing-kinds.js';
import { uprightJoint } from './house-parts.js';

// Its parts' joints, counted from where the thing itself is.
function jointsFrom(at, joints) {
  if (Array.isArray(joints)) return joints.map(joint => jointsFrom(at, joint));
  if (!joints || typeof joints !== 'object' || joints.isMatrix4) return joints;
  const moved = Object.fromEntries(Object.entries(joints).map(([name, joint]) => [name, jointsFrom(at, joint)]));
  if (joints.at?.isMatrix4) moved.at = at.clone().multiply(joints.at);
  return moved;
}

/**
 * The thing `kind`, told what `buildThing` takes in `told`, its foot on the joint and its front to +z. `solid`, `[wide, deep]`, stops a walker.
 * Joints: those of its own parts (`seat`, `back`).
 */
export const placedThing = placedPart('placedThing', { kind: ['stool'], told: [{}], solid: [null] }, (into, own) => {
  let joints;
  inFrame(into, own, () => (joints = buildThing(into.kit, own.kind, { seed: own.seed, ...own.told })));
  const [wide, deep] = own.solid ?? [];
  return { ...jointsFrom(own.at, joints), solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide, deep })] : [] };
});
