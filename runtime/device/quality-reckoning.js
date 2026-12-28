/**
 * What a level of quality is reckoned to cost on this device, and which one to go to from the one in use: the thinking of
 * runtime/device/quality-fit.js, which times the frames and makes the change.
 *
 * @level part
 * @module
 */
import { presetOf } from './quality-store.js';

/** The verdicts with room to spare, in a row, before the next preset up is tried … */
export const TRIAL_VERDICTS = 5;
/** … or the next level of a ladder, a small step, and whatever has held on this page before. */
export const LEVEL_VERDICTS = 2;
/** Milliseconds for which a drawn size that missed the target is not tried again: the miss may have been a passing load. */
export const CEILING_MS = 180000;

const HOLDS = 0.95, // what the preset above is reckoned to cost, from when it was last seen, may take of a frame to be tried
  // A card with little to do lowers its clock, and a light frame then takes it nearly as long as a heavy one. So a level is also tried on the
  // strength of verdicts with every frame shown in time: so many for the next of a ladder, and so many for a preset.
  LEVEL_STEADY_VERDICTS = 4,
  STEADY_VERDICTS = 8,
  MAY_HOLD = 1.25, // … unless what it is reckoned to cost is over so much of a frame
  STRIDE = 3, // where a card shows no room, a step back up that holds lets the next one go so many times as far
  EASED = 0.85, // a level that costs less than this share of what it cost when a late frame led to it has seen the load go
  HELPS = 0.97; // a level that is reckoned to cost more than this share of the one in use is no help to a frame that is late

/**
 * Reckons with what a fit has seen so far.
 *
 * @param {object} options
 * @param {object} options.fit What the fit keeps (`createQualityFit`): read, and what presets cost beside
 *   each other (`dearer`) and the next stride up (`stride`) written to it.
 * @param {object | null} options.ladder The levels between the presets.
 * @param {object} options.patience How long a level that missed is left alone ({@link runtime/device/quality-patience!createQualityPatience}).
 * @param {number} options.frameMs Milliseconds a frame may take.
 * @param {() => string[]} options.idle The ladder's steps with nothing to give up in this place.
 * @param {() => string} options.levelNow The level in use.
 * @param {() => readonly string[]} options.levelsNow Every level from the lowest, in the order that holds now.
 * @param {() => string} options.deviceQuality The preset guessed for the device.
 * @returns {object} `below` and `above`, the level to step to; `compared`, told each verdict; `isUnproven`, whether the level in use has not
 *   been seen to hold yet.
 */
export function createQualityReckoning({ fit, ladder, patience, frameMs, idle, levelNow, levelsNow, deviceQuality }) {
  // What levels[level] is reckoned to cost, from what the one in use does; null where a ladder does not say.
  function reckoned(level, { card, script }) {
    const levels = levelsNow();
    const times = ladder?.timesOf(levelNow(), levels[level], idle());
    return times ? Math.max(card * times.card, script * times.script) : null;
  }
  // The level to step down to: the one a step up came from that did not hold; else the one below, or on a ladder the first reckoned to hold,
  // as far as the preset it stands on. That preset itself where the level in use was reckoned so and did not hold.
  function below(at, cost) {
    const levels = levelsNow();
    const from = isUnproven() ? levels.indexOf(fit.rose) : -1;
    if (from >= 0 && from < at) return from;
    let to = at - 1;
    for (; to > 0 && presetOf(levels[to]) !== levels[to]; to--) {
      if (fit.fell && isUnproven()) continue;
      const then = reckoned(to, cost);
      if (then === null || then < Math.min(frameMs * HOLDS, cost.cost * HELPS)) break;
    }
    return Math.max(0, to);
  }
  // The level in use has not been seen to hold yet.
  const isUnproven = () => (fit.rose || fit.fell) && !fit.proven;
  // How many times what the preset below it costs levels[level] is believed to cost; 0 while not known.
  const timesDearer = (level, now) => (now < fit.dearer[level].until ? fit.dearer[level].times : 0);
  // What a preset costs beside the one below it, from the last verdict of the one left and the first of the one taken. Stepping up
  // it is seen. Stepping down it may be the load that went and not the preset, which would then look dear for good: the smaller of the two is
  // believed where one is known, nothing where it or a higher one had held before, and otherwise a guess that is forgotten after a while.
  function compared(at, cost, now) {
    const before = fit.before;
    fit.before = { at, cost };
    if (!before || Math.abs(before.at - at) !== 1 || !(before.cost > 0 && cost > 0)) return;
    if (at > before.at) {
      fit.dearer[at] = { times: cost / before.cost, until: Infinity };
      return;
    }
    const times = before.cost / cost,
      known = timesDearer(before.at, now);
    if (known) fit.dearer[before.at].times = Math.min(known, times);
    else if (before.at > fit.held) fit.dearer[before.at] = { times, until: now + CEILING_MS };
  }
  // The level to step up to now, or -1. What has held on this page comes back in strides, and the rest one level at a time. `read` is what a
  // frame was read to take, however long the frames waited for each other: it falls when a load goes, though every frame was in time before.
  function above(at, cost, read, now) {
    const levels = levelsNow();
    const next = at + 1;
    if (next > fit.top) return -1;
    const hasHeld = next <= fit.held,
      isStep = !!ladder?.timesOf(levelNow(), levels[next]) && patience.isFirst(),
      holds = then => then < frameMs * HOLDS,
      times = timesDearer(next, now),
      then = times ? cost.cost * times : reckoned(next, cost),
      hasRoom = fit.roomy >= (hasHeld || isStep ? LEVEL_VERDICTS : TRIAL_VERDICTS) && holds(then ?? 0);
    if (!hasRoom && !mayHold()) return -1;
    const hasEased = read < fit.loaded * EASED;
    if (fit.rose)
      fit.stride *= STRIDE; // the last step up has held: on, without a wait
    else if (now - fit.lateAt < patience.waits({ hasHeld, hasRoom, hasEased })) return -1;
    let to = next;
    const farthest = hasRoom && (hasEased || patience.isFirst()) ? fit.held : Math.min(fit.held, at + fit.stride);
    while (to < farthest && (!hasRoom || holds(reckoned(to + 1, cost) ?? Infinity))) to++;
    return to;

    // Every frame has been in time for long: may it be tried though no frame was cheap? One that this page has had, or that was guessed for
    // the device, where it is not known to be far too dear; or the next level of a ladder, which is a small step.
    function mayHold() {
      if (fit.steady < (hasHeld ? LEVEL_VERDICTS : isStep ? LEVEL_STEADY_VERDICTS : STEADY_VERDICTS)) return false;
      if (hasHeld && !fit.roomy) return true; // what was timed on a card at its low clock says nothing of it
      return then === null ? next <= Math.max(fit.held, levels.indexOf(deviceQuality())) : then < frameMs * MAY_HOLD;
    }
  }
  return { above, below, compared, isUnproven };
}
