/**
 * What rows of data stand on a set, in one group of its own: houses and things together, made a few at a time so that frames can be drawn between them. For a scene's
 * set to show, to hide and to hang where it will.
 *
 * ```js
 * import { createStoodGroup } from 'roamwright/rendering/props/stood-group.js';
 *
 * const group = await createStoodGroup(set, { name: 'the camp', things: [{ kind: 'cookfire' }, { kind: 'stool', x: 1.6 }] }, breathe);
 * ```
 *
 * @level place
 * @need things and houses from rows of data in one group that is shown, hidden or moved as one
 * @module
 */
import { Group } from 'three';
import { standThings } from '../../geometry/props/things-on-set.js';

/**
 * Makes it. The caller hangs it somewhere, and keeps what the set found to stop a visitor (`set.solid`).
 *
 * @param {object} set What `createSetFrame` of runtime/loading/lazy-sets.js gives.
 * @param {object} made
 * @param {string} made.name What the group is called.
 * @param {object[]} [made.buildings] Rows for `raiseHouses`, and with them
 * @param {(set: object, rows: object[]) => unknown} [made.raiseHouses] what raises them with the world's own kit.
 * @param {object[]} [made.things] Rows for `standThings`, and
 * @param {number} [made.detail=1] how finely those are made.
 * @param {(group: Group, set: object) => unknown} [made.more] What else belongs in the group.
 * @param {number} [made.atOnce=12] How many things are made between two frames.
 * @param {() => Promise<unknown>} [breathe] Gives a frame back.
 * @returns {Promise<Group>} The group, hung nowhere yet.
 */
export async function createStoodGroup(
  set,
  { name, buildings = [], raiseHouses, things = [], detail = 1, more, atOnce = 12 },
  breathe = async () => {},
) {
  const group = new Group();
  group.name = name;
  for (const row of buildings) {
    raiseHouses(set, [row]);
    await breathe();
  }
  for (let k = 0; k < things.length; k += atOnce) {
    standThings(set, things.slice(k, k + atOnce), { detail });
    await breathe();
  }
  await more?.(group, set);
  await set.finishPaced(breathe, group, false);
  return group;
}
