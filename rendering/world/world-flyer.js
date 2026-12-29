/**
 * The bird a world's visitor is while they fly: its call is heard in the world's own sound, and whoever is near sees it.
 *
 * ```js
 * const world = { sound: null, bird: null, visitor: null };
 * birdIn(world, about => about, { parent: 'group' })({ input: { fly: true } }).parent; // 'group': what `createVisitorBird` would be given
 * flyerIn(world); // null: nobody flies
 * ```
 *
 * @level page
 * @need small birds and people that see the visitor as a bird of prey
 * @module
 */

/**
 * @param {{ sound: ?object }} world The world, whose `sound` may come later.
 * @param {(options: object) => object} make Makes the bird: `createVisitorBird`, or a world's own.
 * @param {object} given What it is given besides: its `parent`.
 * @returns {(about: object) => object} The `bird` of `createWalkAndFly`.
 */
export const birdIn = (world, make, given) => about =>
  make({
    ...about,
    ...given,
    onCall: () => world.sound?.yelp?.(1),
  });

/**
 * Where the people and the small birds of a world see the visitor as a bird of prey: the `feared` of `createBirdFlock`.
 * @param {{ bird: ?{ isShown: () => boolean }, visitor: ?{ player: object } }} world
 * @returns {{ x: number, y: number, z: number } | null} The bird's place, or null while none is seen.
 */
export const flyerIn = world => (world.bird?.isShown() ? world.visitor.player : null);
