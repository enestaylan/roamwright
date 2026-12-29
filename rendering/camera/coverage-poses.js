/**
 * Which close shot suits a pose: how near, how high and from which side one who sits, kneels, sleeps or fights is shown.
 *
 * ```js
 * const poses = Object.keys(DEFAULT_POSE_SHOTS);
 * ```
 *
 * @level matter
 * @need how near a camera goes to one who sits, kneels or lies
 * @module
 */

/**
 * Default mapping from actor pose names to automatic coverage shot kinds (`'close'`, `'full'`, or `'pair'`).
 */
export const DEFAULT_POSE_SHOTS = Object.freeze({
  talk: 'close',
  sittalk: 'close',
  point: 'close',
  reach: 'close',
  cast: 'close',
  carry: 'full',
  sit: 'close',
  cower: 'full',
  kneel: 'full',
  guard: 'full',
  strike: 'full',
  dead: 'full',
  aim: 'close',
  shoot: 'close',
  read: 'close',
  write: 'close',
  warm: 'close',
  embrace: 'pair',
  rest: 'full',
  crouch: 'full',
  crawl: 'full',
  climb: 'full',
  lie: 'full',
  prone: 'full',
  slump: 'full',
  wounded: 'full',
  suspended: 'full',
  bound: 'full',
  crucified: 'full',
  search: 'close',
  restrain: 'pair',
  lean: 'close',
});
