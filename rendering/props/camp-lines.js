/**
 * An army's camp in a world's own props: its tents in a few looks, its cookfires, some of them brighter and seen from farther off, its woodpiles and gate
 * fires, and the bank with its posts and stakes round a fortified one. Laid out by `buildArmyCamp` and put into the parts of a camp (`createCampPart`).
 *
 * ```js
 * import { createCampLines } from 'roamwright/rendering/props/camp-lines.js';
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 *
 * // the props are a world's own: `cookfire` and `woodpile` build into the camp's part, `earth` and `timber` draw its bank and posts, `stakes` its stakes
 * const lines = createCampLines({ cookfire, woodpile, earth: material, timber: material, stakes: drawStakes }),
 *   works = lines.worksOf(part), // the camp's part, with its `bank`, `posts` and `stakes`
 *   at = { x0: 0, z0: 0, Y: groundAt, ry: 0, world: (x, z) => [x, z] }; // the camp's place in the world
 * lines.rampart(works, { at, camp: { width: 60, depth: 40 }, gates: ['front'], random: mulberry32(7) }); // the bank round a fortified camp
 * await lines.raiseWorks(works, part.group, async () => {});
 * ```
 *
 * @level place
 * @need an army's camp with its lines of tents, its cookfires and its rampart, in props of my own
 * @module
 */
import { GB } from '../../geometry/builder/builder.js';
import { C } from '../../geometry/builder/primitives.js';
import { buildArmyCamp } from '../../geometry/towns/camp-layout.js';
import { buildCampRampart, routeCampLooks } from '../../geometry/towns/camp-primitives.js';

/**
 * @param {object} props
 * @param {Function} props.cookfire Builds a cookfire into a kit.
 * @param {Function} props.woodpile Builds a pile of firewood.
 * @param {import('three').Material} props.earth Draws the bank.
 * @param {import('three').Material} props.timber Draws the posts in it.
 * @param {(part: object, stakes: object[], group: import('three').Object3D) => void} props.stakes Draws the stakes, `stakeInstances` with a material.
 */
export function createCampLines({ cookfire, woodpile, earth, timber, stakes: drawStakes }) {
  return {
    /**
     * Lays the camp.
     *
     * @param {{ at: object, open: (x: number, z: number, room: number) => boolean }} ground The camp's ground: its frame, and whether a place is free.
     * @param {object} told What `buildArmyCamp` takes besides, and:
     * @param {object} told.part The part of the camp its props are put in.
     * @param {object} [told.tents] The part its tents and cookfires are put in, when it is another.
     * @param {object} [told.fires] The part its fires burn in, when it is another.
     * @param {number} told.looks How many looks its tents share.
     * @param {number | null} [told.room=2] The clear metres a tent needs round it; null: none asked.
     * @param {number | null} [told.fireRoom=null] The same for a cookfire's flame.
     * @param {number} told.farFire How far off its brightest fires are seen, one cookfire in `farEvery` and the gate's.
     * @param {number} told.farEvery
     * @param {number} [told.smokeEvery=1] One cookfire in so many smokes.
     * @returns {object} Its folk, as `buildArmyCamp` gives them.
     */
    layCamp(
      { at, open },
      { part, tents = part, fires = part, looks, room = 2, fireRoom = null, farFire, farEvery, smokeEvery = 1, ...layout },
    ) {
      const tentLooks = routeCampLooks(cookfire, looks),
        clear = (x, z, r) => r === null || open(x - at.x0, z - at.z0, r);
      let lit = 0;
      return buildArmyCamp({
        spot: at,
        kit: part,
        placeKit: (_, x, y, z, ...rest) => clear(x, z, room) && tentLooks(tents, x, y, z, ...rest),
        buildCookfire: cookfire,
        onFire(x, _y, z, size, smoke) {
          if (!clear(x, z, fireRoom)) return;
          const n = lit++;
          fires.fire(x - at.x0, z - at.z0, size, n % smokeEvery ? 0 : smoke, n % farEvery ? undefined : farFire);
        },
        color: C,
        onGateFire: (x, z) => fires.fire(x, z, 0.6, 1, farFire),
        onWoodpile: (x, z) => part.put(x, z, 0, woodpile),
        ...layout,
      });
    },

    /**
     * The builders of a camp's earthworks beside the part they belong to.
     *
     * @param {object} part
     * @returns {object} The part, with `bank`, `posts` and `stakes`.
     */
    worksOf: part => ({ ...part, bank: new GB(), posts: new GB(), stakes: [] }),

    /**
     * Shapes the rampart round a camp once its works are raised.
     *
     * @param {object} works What `worksOf` gives.
     * @param {object} told
     * @param {object} told.at The frame of the camp's place.
     * @param {object} told.camp The camp: its place, its turn, its width and depth in metres.
     * @param {string[]} told.gates The sides it opens on.
     * @param {() => number} told.random
     * @param {(x: number, z: number) => boolean} [told.keep] Whether the bank may stand at a point of the world.
     */
    rampart(works, { at, camp, gates, random, keep }) {
      const { bank, posts, stakes } = works;
      works.whenRaised(() =>
        buildCampRampart({
          ...{ bank, wood: posts, spot: at, random, ...camp, gates, keep, color: C },
          stakes: (...stake) => stakes.push(...stake),
        }),
      );
    },

    /**
     * Draws the works' bank, posts and stakes, a breath between them.
     *
     * @param {object} works
     * @param {import('three').Object3D} group
     * @param {() => Promise<void>} breathe
     * @returns {Promise<void>} When all of them stand.
     */
    async raiseWorks(works, group, breathe) {
      works.bank.mesh(earth, group);
      await breathe();
      works.posts.mesh(timber, group);
      await breathe();
      drawStakes(works, works.stakes.splice(0), group);
    },
  };
}
