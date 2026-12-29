/**
 * Lower-body support while a figure works with its hands.
 *
 * ```js
 * const stays = supportFor('sit', 'write'); // null where the whole body has to change
 * ```
 *
 * @level matter
 * @need somebody who stays seated or kneeling while the hands do something
 * @module
 */

const hands = new Set(['talk', 'reach', 'point', 'cast', 'guard', 'strike', 'fold', 'aim', 'shoot', 'read', 'write', 'warm', 'carry']);

/**
 * Return the posture that can support a hand task, or null for a new whole-body pose.
 * @param {string} base - Current support or whole-body pose.
 * @param {string} task - Requested pose.
 * @param {unknown} [detail] - An explicit 'rise' frees the legs, including when lifting a load.
 * @returns {string|null} Support to retain.
 */
export function supportFor(base, task, detail) {
  if (detail === 'rise' || !hands.has(task)) return null;
  if (base === 'kneel' || base === 'crouch') return base;
  if (base === 'sit' || base === 'sittalk') return 'sit';
  if ((base === 'lie' || base === 'prone') && (task === 'talk' || task === 'reach' || task === 'point')) return base;
  return null;
}

/**
 * Apply a scripted pose to a figure. Successive gestures share the same support until
 * a whole-body cue or a step releases it. Grounded speakers keep their fall direction.
 * @param {object} a - Cast actor.
 * @param {string} pose - Next pose.
 * @param {unknown} [detail] - Fall direction ('forward'), wakefulness ('awake'), explicit rise ('rise'), or how one lies: 'curled' up
 *   on the side with the knees and hands drawn in, as the badly hurt and the cold do.
 */
export function setFigurePose(a, pose, detail) {
  const support = a.kind === 'human' && !a.mount ? supportFor(a.support || a.pose, pose, detail) : null;
  a.support = support;
  a.pose = pose;
  const down = support === 'prone' || support === 'lie';
  a.forward = down ? support === 'prone' || a.forward : detail === 'forward';
  a.awake = down || detail === 'awake';
  a.curled = down ? a.curled : pose === 'lie' && detail === 'curled';
}
