/**
 * The levels all the way from High to Low, one small step of the picture at a time: a ladder between each two presets
 * ({@link runtime/device/quality-ladder!createQualityLadder | createQualityLadder}), joined at Medium.
 *
 * ```js
 * import assert from 'node:assert/strict';
 * import { createWholeLadder } from 'roamwright/runtime/device/whole-ladder.js';
 *
 * const grass = { name: 'grass', settings: [{ grass: 42 }, { grass: 14 }, { grass: 5 }], down: [{ card: 0.3, loss: 3 }, { card: 0.2, loss: 2 }] },
 *   glow = { name: 'glow', settings: [{ glow: 1 }, { glow: 0.5 }], down: [{ card: 0.4, loss: 0.3 }] },
 *   people = { name: 'people', settings: [{ people: 1 }, { people: 0.5 }], down: [{ card: 1, loss: 5, last: true }] },
 *   lamps = { name: 'lamps', settings: [{ lamps: 1 }, { lamps: 0.5 }], down: [{ card: 0.3, loss: 1 }] },
 *   ladder = createWholeLadder({ steps: [grass, glow, people, lamps], medium: { grass: 1, people: 0, lamps: 0 } });
 * assert.deepEqual(ladder.orders.card, ['low', 'low+card1', 'medium', 'medium+card1', 'high']);
 * assert.deepEqual(ladder.figuresOf('low'), { grass: 5, glow: 0.5, people: 0.5, lamps: 0.5 }); // people go at Low itself, with the last step
 * ```
 *
 * @level part
 * @need small steps of quality all the way from High to Low
 * @module
 */
import { createQualityLadder } from './quality-ladder.js';
import { LEVELS, presetOf } from './quality-store.js';

const [LOW, MEDIUM] = LEVELS,
  LEAST_FRAME = 0.1; // the share of Medium's frame that Low costs at the least, whatever the steps are said to gain

/**
 * @param {object} options What `createQualityLadder` takes, but for `from`, `to`, `preset` and `presets`, and:
 * @param {object[]} options.steps The parts of the picture, each with its settings from High's to Low's.
 * @param {Record<string, number>} [options.medium={}] The setting of each step at Medium. A step not named has its last one there, and gives up nothing
 *   more below it.
 * @param {{ card: number, script: number }} [options.frame] What a frame costs at Medium. What it costs at Low follows from what the steps gain.
 * @returns {ReturnType<typeof createQualityLadder>} One ladder: its `orders` and `names` go from Low to High. `reduced` tells all that a level has at less than
 *   High.
 * @throws {TypeError} As `createQualityLadder`.
 */
export function createWholeLadder({ steps, medium = {}, frame, ...rest }) {
  const at = Object.fromEntries(steps.map(({ name, settings }) => [name, Math.min(medium[name] ?? Infinity, settings.length - 1)])),
    gained = side =>
      steps.reduce((sum, { name, down = [] }) => sum + down.slice(at[name]).reduce((all, one) => all + (one[side] ?? 0), 0), 0),
    least = side => Math.max(LEAST_FRAME * frame[side], frame[side] - gained(side)),
    upper = createQualityLadder({ ...rest, steps, frame, from: { ...medium, ...at } }),
    lower = createQualityLadder({
      ...{ ...rest, steps, to: at, preset: LOW, opensWithin: Infinity },
      ...(frame && { frame: { card: least('card'), script: least('script') } }),
    }),
    isBelow = level => presetOf(level) === LOW,
    of = level => (isBelow(level) ? lower : upper),
    joined = (low, up) => [...low.slice(0, low.indexOf(MEDIUM)), ...up.slice(up.indexOf(MEDIUM))];
  return {
    orders: { card: joined(lower.orders.card, upper.orders.card), script: joined(lower.orders.script, upper.orders.script) },
    names: joined(lower.names, upper.names),
    placeOf: level => of(level).placeOf(level),
    figuresOf: level => of(level).figuresOf(level),
    timesOf(from, to, idle) {
      if (isBelow(from) === isBelow(to)) return of(from).timesOf(from, to, idle);
      const first = of(from).timesOf(from, MEDIUM, idle),
        then = of(to).timesOf(MEDIUM, to, idle);
      return first && then && { card: first.card * then.card, script: first.script * then.script };
    },
    mayOpen: level => of(level).mayOpen(level),
    reduced: level => (isBelow(level) ? [...new Set([...lower.reduced(level), ...upper.reduced(MEDIUM)])] : upper.reduced(level)),
  };
}
