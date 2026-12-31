/**
 * What the shrubs of a place bar, as the round `blocks` that ways on foot are laid round and that nobody stops in (foot-net.js): each as broad as its kind grows it, a clipped piece of a hedge along
 * its whole length, so that whoever waits beside a bed has it beside them and not about their knees.
 *
 * ```js
 * import { SHRUBS } from 'roamwright/geometry/plants/shrub-kinds.js';
 * import { blocksOfPlants } from 'roamwright/motion/towns/plant-blocks.js';
 *
 * blocksOfPlants([{ name: 'clipped', x: 4, z: 2, size: 1.1, turn: 0.4 }, { name: 'thicket', x: 9, z: 3 }], { kinds: SHRUBS }); // `blocks` of `createPlacePeople` and `doorGroups`
 * ```
 *
 * @level part
 * @need people who stand and walk beside hedges and beds, and never in them
 * @module
 */
import { blocksOf } from './foot-blocks.js';

const LOW = 0.35, // metres: over what is no higher than this one steps
  CLOSE = 0.88, // how far out, as a share of its breadth, a crown is too close to push into
  HERB = 0.3; // half the breadth of what has no crown of its own, metres

/**
 * @param {{ name: string, x: number, z: number, size?: number, turn?: number }[]} plants What grows there: the name of its kind, its place, how many times as large as grown (1), and how it is turned, radians.
 * @param {object} o
 * @param {Record<string, { crown: number[], build?: string }>} o.kinds The kinds by name (`SHRUBS`); one that is not among them is a herb, slim and passed close by.
 * @param {number} [o.room=0.24] Metres kept from the leaves, half somebody's breadth.
 * @returns {{ x: number, z: number, r: number }[]} One round for a shrub, a row of them along a piece of hedge. What one steps over bars nobody.
 */
export function blocksOfPlants(plants, { kinds, room = 0.24 }) {
  return plants.flatMap(({ name, x, z, size = 1, turn = 0 }) => {
    const kind = Object.hasOwn(kinds, name) ? kinds[name] : null;
    if (!kind) return [{ x, z, r: HERB + room }];
    const [wide, high, deep] = kind.crown.map(part => part * size);
    if (high < LOW) return [];
    const [hx, hz] = [wide * CLOSE, deep * CLOSE];
    if (kind.build === 'box') return blocksOf([{ x, z, hx, hz, rot: turn }], { heightAt: () => 0, room });
    return [{ x, z, r: (hx + hz) / 2 + room }];
  });
}
