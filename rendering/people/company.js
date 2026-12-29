/**
 * The people somebody stands with: they are set down about them, each facing the middle of all, are given what they hold, and talk (motion/people/people-talking.js).
 *
 * ```js
 * import { gather } from 'roamwright/rendering/people/company.js';
 * import { createPerson } from 'roamwright/rendering/people/person.js';
 *
 * const hands = { grip: true, leftGrip: true },
 *   [guide, one, other] = [4, 5, 6].map(seed => createPerson({ seed, ...hands }));
 * guide.group.position.set(3, 0, 2); // where the first of them stands and faces is kept
 * const talk = gather(guide, [
 *   { person: one, at: [-0.7, 0.9], holds: { right: 'cup' } }, // metres to their left (or under 0 their right) and ahead of them
 *   { person: other, at: [0.6, 1], holds: { left: ['telephone', { colour: 0x2b3a55 }] }, rests: ['pocket', 'hang'] },
 * ]);
 * // each frame: talk.update(seconds, { visitor: camera.position });
 * ```
 *
 * @level whole
 * @need a guide, a teacher or a keeper with a few people about them who talk with them
 * @module
 */
import { createTalk } from '../../motion/people/people-talking.js';
import { holdInHand } from './held-in-hand.js';

const ON_HAND = ['right', 'left'];

/**
 * Gives somebody what their hands are told to hold.
 *
 * @param {import('./person.js').Person} person
 * @param {{ right?: string | [string, object] | object, left?: object }} [holds] For each hand the name of a thing (`'cup'`, `'telephone'`, or `'strap'`, that of the pack they wear), with its words where they are told, or what
 *   `holdInHand` gave back.
 * @returns {Object<string, object>} For `createStandingHands`.
 */
export function giveHands(person, holds = {}) {
  const given = {};
  for (const hand of ON_HAND) {
    const told = holds[hand];
    if (!told) continue;
    const [thing, words] = Array.isArray(told) ? told : [told];
    given[hand] = thing.object ? thing : thing === 'strap' ? { name: 'strap' } : holdInHand(person, thing, { hand, ...words });
  }
  return given;
}

const hasBeenGiven = holds => !!holds && Object.values(holds).every(thing => !!thing?.name);

/**
 * Sets people down about somebody and has them talk.
 *
 * @param {import('./person.js').Person} person Who stands there already.
 * @param {({ person: import('./person.js').Person, at: [number, number], turn?: number } & import('../../motion/people/people-talking.js').Talker)[]} others Who stands with them: `at`, metres to the side of their left hand and ahead of them;
 *   `turn`, radians by which they stand turned from the middle of all; and what a `Talker` is told, with `holds` as `giveHands` takes it.
 * @param {object} [options] Those of `createTalk`, `as` and `groundAt`.
 * @param {object} [options.as] What a `Talker` is told of the one they stand about; what it `holds` they have already, as `giveHands` gives it.
 * @param {(x: number, z: number) => number} [options.groundAt] How high the ground is where each of them stands; all as high as the first without it.
 * @returns {ReturnType<typeof createTalk>} The talk.
 */
export function gather(person, others, { as = {}, groundAt, ...talk } = {}) {
  const { position, rotation } = person.group,
    [cos, sin] = [Math.cos(rotation.y), Math.sin(rotation.y)],
    middle = others.reduce((sum, { at }) => sum.map((v, k) => v + at[k] / (others.length + 1)), [0, 0]);
  const members = others.map(({ at: [x, z], turn = 0, holds, ...own }) => {
    const { group } = own.person;
    group.position.set(position.x + x * cos + z * sin, position.y, position.z - x * sin + z * cos);
    if (groundAt) group.position.y = groundAt(group.position.x, group.position.z);
    group.rotation.y = rotation.y + Math.atan2(middle[0] - x, middle[1] - z) + turn;
    group.updateMatrixWorld(true);
    return { ...own, holds: hasBeenGiven(holds) ? holds : giveHands(own.person, holds) };
  });
  return createTalk([{ ...as, person }, ...members], talk);
}
