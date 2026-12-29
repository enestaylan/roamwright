/**
 * The bird a world's visitor is while they fly: its wings and its call are heard in the world's own sound, whoever is near sees it, and the page tells its keys.
 *
 * ```js
 * const world = { sound: null, bird: null, visitor: null };
 * birdIn(world, about => about, { name: 'valley' })({ fastest: 70 }).name; // 'valley': what `createVisitorBird` would be given
 * flyerIn(world); // null: nobody flies
 * ```
 *
 * @level page
 * @need small birds and people that see the visitor as a bird of prey
 * @module
 */
import { BIRD_KEYS } from '../../runtime/pages/key-guide.js';

/**
 * @param {{ sound: ?object }} world The world, whose `sound` may come later.
 * @param {(options: object) => object} make Makes the bird: `createVisitorBird`, or a world's own.
 * @param {object} given What it is given besides: its `parent` and the world's `name`.
 * @returns {(about: object) => object} The `bird` of `createWalkAndFly`.
 */
export const birdIn = (world, make, given) => about =>
  make({
    ...about,
    ...given,
    onStroke: strength => world.sound?.wing?.(strength),
    onCall: () => world.sound?.yelp?.(1),
  });

/**
 * Where the people and the small birds of a world see the visitor as a bird of prey: the `feared` of `createBirdFlock`.
 * @param {{ bird: ?{ isShown: () => boolean }, visitor: ?{ player: object } }} world
 * @returns {{ x: number, y: number, z: number } | null} The bird's place, or null while none is seen.
 */
export const flyerIn = world => (world.bird?.isShown() ? world.visitor.player : null);

/**
 * The keys the bird brings, for the corner of the page.
 * @param {{ bird: ?object }} world
 * @returns {readonly (readonly string[])[]} Rows of a key and its words; none in a world without a bird.
 */
export const flyerKeys = world => (world.bird ? BIRD_KEYS : []);
