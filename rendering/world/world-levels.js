/**
 * What of a world follows its level of quality: whoever raises a part of it says which steps of the ladder the part has something to give up for,
 * and is told each level from then on. A step that nothing in the view would feel is no answer to a slow frame, and Automatic passes it over.
 *
 * ```js
 * const levels = createWorldLevels();
 * levels.follow({ houses: true, mirror: () => isRaining }, ({ reach, mirror }) => town.setReach(reach));
 * levels.tell({ reach: 0.7, mirror: false }); // the level that was taken
 * levels.idle(); // ['people', 'crowd', 'mirror']: nobody walks here, and no street shines now
 * ```
 *
 * @level part
 * @need the houses, streets and people of a world follow its level of quality
 * @module
 */

/** The steps of `DESK_STEPS` and `PHONE_STEPS` that only some worlds have anything for. */
export const FOLLOWED_STEPS = Object.freeze(['people', 'crowd', 'houses', 'mirror']);

/**
 * @returns {{ follow: (parts: Record<string, boolean | (() => boolean)>, told: (level: object) => void, crowds?: () => object[]) => () => void, tell: (level: object) => void,
 *   idle: () => string[], crowds: () => object[] }} `follow`: `parts` by the names of the steps, each true or a function that says whether there is something to give up now;
 *   `told` gets the figures of the level (`QUALITY_LEVELS`), at once and at each change; `crowds`: whom it has in the streets (`createCrowdSystem`), for a tool that
 *   weighs what the eye loses; what comes back ends it. `crowds()`: those of all. `idle`: the steps of
 *   {@link FOLLOWED_STEPS}, and others that were followed, with nothing to give up now.
 */
export function createWorldLevels() {
  const followers = new Set();
  let now = null;
  const hasSome = part => (typeof part === 'function' ? part() : !!part);
  return {
    follow(parts, told, crowds = () => []) {
      const follower = { parts, told, crowds };
      followers.add(follower);
      if (now) told(now);
      return () => followers.delete(follower);
    },
    tell(level) {
      now = level;
      for (const { told } of followers) told(level);
    },
    crowds: () => [...followers].flatMap(({ crowds }) => crowds()),
    idle: () =>
      [...new Set([...FOLLOWED_STEPS, ...[...followers].flatMap(({ parts }) => Object.keys(parts))])].filter(
        name => ![...followers].some(({ parts }) => hasSome(parts[name])),
      ),
  };
}
