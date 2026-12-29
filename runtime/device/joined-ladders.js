/**
 * One way down through all the presets, from a ladder between each two of them: what `createQualityFit` walks where a device is brought from High
 * to Medium, and on to Low, by small steps.
 *
 * ```js
 * import assert from 'node:assert/strict';
 * import { joinLadders } from 'roamwright/runtime/device/joined-ladders.js';
 * import { createQualityLadder } from 'roamwright/runtime/device/quality-ladder.js';
 *
 * const step = (name, ...settings) => ({ name, settings: settings.map(share => ({ [name]: share })), down: [{ card: 1, loss: 1 }, { card: 1, loss: 2 }] }),
 *   upper = createQualityLadder({ steps: [step('glow', 4, 3, 2)] }),
 *   lower = createQualityLadder({ steps: [step('glow', 2, 1, 0)], preset: 'low' });
 * assert.deepEqual(joinLadders(lower, upper).orders.card, ['low', 'low+card1', 'medium', 'medium+card1', 'high']);
 * ```
 *
 * @level part
 * @need small steps of quality all the way from High to Low
 * @module
 */
import { LEVELS, presetOf } from './quality-store.js';

/**
 * Joins two ladders that meet at a preset. The upper one's lowest settings are the lower one's fullest.
 *
 * @param {ReturnType<typeof import('./quality-ladder.js').createQualityLadder>} lower
 * @param {ReturnType<typeof import('./quality-ladder.js').createQualityLadder>} upper
 * @param {object} [options]
 * @param {string} [options.meets='medium'] The preset at which they meet.
 * @param {string[]} [options.presets=LEVELS] The presets, the lowest first.
 * @returns {ReturnType<typeof import('./quality-ladder.js').createQualityLadder>} `placeOf` and `figuresOf` tell a level's by the ladder it stands on, and at the preset where they
 *   meet by both; `reduced` tells below it what both have given up.
 */
export function joinLadders(lower, upper, { meets = 'medium', presets = LEVELS } = {}) {
  const isBelow = level => presets.indexOf(presetOf(level)) < presets.indexOf(meets),
    of = level => (isBelow(level) ? lower : upper),
    joined = (low, up) => [...low.slice(0, low.indexOf(meets)), ...up.slice(up.indexOf(meets))],
    both = read => level => {
      const told = level === meets ? { ...lower[read](level), ...upper[read](level) } : of(level)[read](level);
      return told && Object.keys(told).length ? told : null;
    };
  return {
    orders: Object.fromEntries(Object.keys(upper.orders).map(side => [side, joined(lower.orders[side], upper.orders[side])])),
    names: joined(lower.names, upper.names),
    placeOf: both('placeOf'),
    figuresOf: both('figuresOf'),
    timesOf(from, to, idle) {
      if (isBelow(from) === isBelow(to)) return of(from).timesOf(from, to, idle);
      const first = of(from).timesOf(from, meets, idle),
        then = of(to).timesOf(meets, to, idle);
      return first && then && { card: first.card * then.card, script: first.script * then.script };
    },
    mayOpen: level => of(level).mayOpen(level),
    reduced: level => (isBelow(level) ? [...new Set([...upper.reduced(meets), ...lower.reduced(level)])] : upper.reduced(level)),
  };
}
