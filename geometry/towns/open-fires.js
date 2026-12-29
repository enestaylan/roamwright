/**
 * Fires in the open: a pot of pitch or of soup over burning logs, a brazier that a watch warms its hands at. Each is stood as one of the engine's things,
 * and gives the sites of its flames and its smoke for `createSiteEffects`; by night its light lies about it as a lamp's does. Worker-safe.
 *
 * ```js
 * import { planOpenFires, standOpenFires } from 'roamwright/geometry/towns/open-fires.js';
 *
 * const fires = [{ thing: 'cookfire', x: 4, z: 9, smoke: 1.4 }, { thing: 'brazier', x: -6, z: 2 }];
 * const lamps = planOpenFires(fires); // rows for `createWorld({ lamps: { list } })`
 * // in the world's `build`: effects.sites.push(...standOpenFires(fires, siteAt, { groundAt }));
 * ```
 *
 * @level place
 * @need a fire under a pot by a shore or a camp, a brazier at a gate, with its flames, smoke and light
 * @cost some six flames and a wisp of smoke at a time for each that is near
 * @module
 */
import { fireOnCoals } from '../../runtime/towns/effect-sites.js';
import { BRAZIER_COALS } from '../props/brazier-fire.js';
import { standOnGround } from '../props/on-ground.js';

/** What burns in the open: how high its flames begin over the ground and how broad its bed is, metres, and how far its light goes. */
export const OPEN_FIRES = Object.freeze({
  cookfire: { top: 0.14, wide: 0.8, reach: 13 },
  brazier: { ...BRAZIER_COALS, reach: 9 },
});
const LIT = 0.55; // metres over the flames' foot: where their light comes from

const kindOf = thing => {
  if (!Object.hasOwn(OPEN_FIRES, thing)) throw new Error(`open fires: there is none "${thing}": ${Object.keys(OPEN_FIRES).join(', ')}`);
  return OPEN_FIRES[thing];
};

/**
 * The light of each, as rows of a world's `lamps`.
 *
 * @param {{ thing: string, x: number, z: number, reach?: number }[]} fires Names of {@link OPEN_FIRES}; `reach`, metres its light goes, if other than usual.
 * @returns {{ x: number, z: number, up: number, reach: number }[]}
 */
export const planOpenFires = fires =>
  fires.map(({ thing, x, z, reach = kindOf(thing).reach }) => ({ x, z, up: kindOf(thing).top + LIT, reach }));

/**
 * Stands them.
 *
 * @param {{ thing: string, x: number, z: number, yaw?: number, smoke?: number, words?: object }[]} fires `smoke`: how thick a column rises, metres, none
 *   unless told; `words`, what the thing is told besides.
 * @param {(x: number, z: number) => object} siteAt The house kit's site for a place.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.groundAt The ground's height, metres.
 * @returns {object[]} The sites of their flames and smoke.
 */
export function standOpenFires(fires, siteAt, { groundAt }) {
  return fires.flatMap(({ thing, x, z, yaw = 0, smoke, words }) => {
    const { top, wide } = kindOf(thing),
      y = groundAt(x, z);
    standOnGround(siteAt(x, z), thing, { x, y, z, yaw, ...words });
    return [
      fireOnCoals({ x, y: y + top, z, wide }),
      ...(smoke ? [{ type: 'smoke', x, y: y + top + 0.5, z, size: smoke, rate: 7, dark: 1.3, thin: 0.5, thread: true }] : []),
    ];
  });
}
