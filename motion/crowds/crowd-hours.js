/**
 * The hours a crowd keeps, by names a world gives. A crowd keeps the hours it is registered with (`hours`, `''` for everybody's
 * own) and a member may keep another's besides, as those who sell and buy keep a market's. A world answers one question, what
 * share of those who keep the hours of a name has gone in by now, and a feast, a watch or a noon rest is one more name.
 *
 * ```js
 * const hours = createHoursAway(name => (name === 'market' ? 0.9 : 0)); // the share of each that is away now
 * hours.begin(); // each frame
 * const away = hours.awayOf('market');
 * ```
 *
 * @level place
 * @need a market that empties in the evening and guards who stay all night
 * @module
 */

/** The hours kept by those who play a part, where a member names none (`hours`) of its own. */
export const DEFAULT_ROLE_HOURS = Object.freeze({ sell: 'market', buy: 'market' });

/**
 * Creates the memory of a frame's shares: each name is asked for once a frame however many people keep its hours, and nothing is
 * allocated once every name has been met.
 *
 * @param {(hours: string) => number} getAwayShare The share, 0 to 1, of those who keep the hours so named who are indoors now.
 * @returns {{ begin: () => void, awayOf: (hours: string) => number }} `begin()` starts a frame; `awayOf(hours)` is the share in it.
 */
export function createHoursAway(getAwayShare) {
  const asked = new Map();
  let frame = 0;
  return {
    begin() {
      frame++;
    },
    awayOf(hours) {
      let answer = asked.get(hours);
      if (!answer) asked.set(hours, (answer = { frame: 0, share: 0 }));
      if (answer.frame !== frame) {
        answer.frame = frame;
        answer.share = getAwayShare(hours);
      }
      return answer.share;
    },
  };
}
