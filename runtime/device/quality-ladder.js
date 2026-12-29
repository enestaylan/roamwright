/**
 * The levels between two quality presets, one small step of the picture at a time: what is hardly seen and costs much goes first, and
 * comes back last.
 *
 * ```js
 * const glow = { name: 'glow', settings: [{ glow: 1 }, { glow: 0.5 }], down: [{ card: 0.4, loss: 0.3 }] },
 *   grass = { name: 'grass', settings: [{ grass: 42 }, { grass: 14 }], down: [{ card: 0.3, loss: 3.3 }] },
 *   ladder = createQualityLadder({ steps: [glow, grass] });
 * ladder.figuresOf('medium+card1'); // { glow: 0.5, grass: 42 }: the glow is the first to go
 * ```
 *
 * @level part
 * @need levels of quality between Medium and High, one small part of the picture at a time
 * @module
 */
import { LEVELS, presetOf } from './quality-store.js';

const LEAST_LOSS = 0.1, // a loss under this is not told from none
  LEAST_GAIN = 0.05, // milliseconds: nor is a gain under this
  OTHER_SIDE = 0.25; // what a gain counts for on the side that is not the slow one
const SIDES = ['card', 'script'];

/**
 * What every level is drawn with: a preset's own figures, and for a ladder's level its figures laid over those of the preset it stands on.
 *
 * @param {Record<string, object>} presets The figures of each preset, by name.
 * @param {ReturnType<typeof createQualityLadder> | null} [ladder] None on a device that has the presets alone.
 * @param {(figures: object, level: string) => object} [also] More that follows from a ladder's figures at a level.
 * @returns {(level: string) => object} The same object at every ask.
 */
export function createLevelFigures(presets, ladder, also = () => ({})) {
  const levels = new Map(Object.entries(presets));
  for (const level of ladder?.names ?? []) {
    const figures = ladder.figuresOf(level);
    if (!levels.has(level)) levels.set(level, { ...presets[presetOf(level)], ...figures, ...also(figures, level) });
  }
  return level => levels.get(level);
}

/**
 * Makes the ladder of a world from its steps: the parts of its picture, each with its settings from the fullest to the least, and what
 * every step down gains and loses, as `tools/quality-table.cjs` measures it. {@link runtime/device/quality-fit!createQualityFit |
 * createQualityFit} walks it.
 *
 * - Going up from the lower preset, what gives the eye most for its cost comes first. Coming down is the same way back.
 * - There are two orders, for a device whose graphics card is the slow side and for one where the script is. They meet at the presets.
 * - Light and whatever else builds shaders anew (`shades`) cannot change while a visitor looks on. It has no level of its own: it belongs to
 *   the next level up, and is drawn by a page that opens there. So does a step that gains nothing that could be told, and one that is given up
 *   last of all (`last`): it goes only at the lower preset itself, whatever it costs, and is the first to come back.
 *
 * ```js
 * const ladder = createQualityLadder({
 *   steps: [
 *     { name: 'mirror', words: 'reflections', settings: [{ mirror: true }, { mirror: false }], down: [{ card: 0.5, script: 0.4, loss: 0.8 }] },
 *     { name: 'grass', settings: [{ grass: 42 }, { grass: 14 }], down: [{ card: 0.3, script: 0.3, loss: 3.3 }] },
 *   ],
 *   frame: { card: 1.7, script: 2.4 },
 * });
 * ladder.orders.card; // ['low', 'medium', 'medium+card1', 'high']
 * ladder.figuresOf('medium+card1'); // { mirror: false, grass: 42 }
 * ```
 *
 * @param {object} options
 * @param {Array<{ name: string, words?: string, shades?: boolean, settings: object[],
 *   down?: Array<{ card?: number, script?: number, memory?: number, loss?: number, last?: boolean }> }>} options.steps `settings`: the figures of each
 *   setting, the fullest first. `down`: for each step from one setting to the next, the milliseconds of the card and of the script it
 *   gains, the megabytes it frees and what the eye loses by it. `words`: the step's name to a visitor.
 * @param {Record<string, number>} [options.from={}] The setting of each step at the lower preset; a step not named has its least there.
 * @param {Record<string, number>} [options.to={}] The setting of each step at the upper preset; a step not named has its fullest there.
 * @param {{ card: number, script: number }} [options.frame] What a frame costs at the lower preset, on the device `down` was measured on.
 *   Without it nothing is reckoned beforehand, and levels are tried one by one.
 * @param {string[]} [options.order=[]] Steps to give back first, by name, whatever was measured; the rest follow by worth.
 * @param {Record<string, number>} [options.pin={}] Steps that keep a setting at both presets and between them.
 * @param {number} [options.opensWithin=Infinity] A page opens on no level that holds more megabytes than this above the lower preset.
 * @param {string} [options.preset='medium'] The lower preset, one of `presets`; the ladder ends at the next one.
 * @param {string[]} [options.presets=LEVELS] The presets, the lowest first.
 * @returns {{ orders: { card: string[], script: string[] }, names: string[], placeOf: (level: string) => Record<string, number> | null, figuresOf: (level: string) => object | null,
 *   timesOf: (from: string, to: string, idle?: string[]) => { card: number, script: number } | null,
 *   mayOpen: (level: string) => boolean, reduced: (level: string) => string[] }} `orders`: every level from the lowest, for each side.
 *   `placeOf`, `figuresOf`: the settings and figures of a level, null for a preset off the ladder. `timesOf`: how many times what `from`
 *   costs `to` is reckoned to cost, the steps that are `idle` in this place left out, or null where it is not known. `reduced`: what a level
 *   has at less than the upper preset, in words, the most missed first.
 * @throws {TypeError} In one line, for a step or a setting that is not there.
 */
export function createQualityLadder({
  steps,
  from = {},
  to = {},
  frame,
  order = [],
  pin = {},
  opensWithin = Infinity,
  preset = 'medium',
  presets = LEVELS,
}) {
  const names = steps.map(step => step.name),
    upper = presets[presets.indexOf(preset) + 1];
  function check(place) {
    for (const [name, setting] of Object.entries(place)) {
      const step = steps[names.indexOf(name)];
      if (!step) throw new TypeError(`createQualityLadder: there is no step "${name}", only: ${names.join(', ')}`);
      if (!step.settings[setting]) throw new TypeError(`createQualityLadder: the step "${name}" has no setting ${setting}`);
    }
    return place;
  }
  check(from);
  check(to);
  check(pin);
  check(Object.fromEntries(order.map(name => [name, 0])));
  const bottom = steps.map(({ name, settings }) => pin[name] ?? from[name] ?? settings.length - 1),
    top = steps.map(({ name }) => pin[name] ?? to[name] ?? 0),
    places = new Map([
      [preset, bottom],
      [upper, top],
    ]);

  const downOf = (i, setting) => steps[i].down?.[setting] ?? {};
  // The sum of what the step loses, or gains, between two of its settings.
  function between(i, fuller, lesser, read) {
    let sum = 0;
    for (let setting = fuller; setting < lesser; setting++) sum += Math.max(0, read(downOf(i, setting)) ?? 0);
    return sum;
  }
  const lossOf = (i, fuller, lesser) => between(i, fuller, lesser, down => down.loss);
  // What the eye gains for each millisecond by giving a step back. A dear setting may stand before a good one: the best of the next few counts.
  function worthOf(i, setting, side) {
    const first = order.indexOf(names[i]);
    if (first >= 0 || downOf(i, setting - 1).last) return Infinity;
    let best = 0;
    for (let to = setting - 1; to >= top[i]; to--) {
      const cost = between(i, to, setting, ({ card = 0, script = 0 }) =>
        side === 'card' ? card + OTHER_SIDE * script : script + OTHER_SIDE * card,
      );
      best = Math.max(best, Math.max(LEAST_LOSS, lossOf(i, to, setting)) / Math.max(LEAST_GAIN, cost));
    }
    return best;
  }
  const isTold = ({ card, script }) => (card ?? Infinity) >= LEAST_GAIN || (script ?? Infinity) >= LEAST_GAIN; // what was never measured counts

  function climb(side) {
    const found = [];
    let place = bottom;
    for (;;) {
      let next = -1,
        worth = 0;
      for (let i = 0; i < steps.length; i++) {
        if (place[i] <= top[i]) continue;
        const own = worthOf(i, place[i], side),
          before = own === Infinity && worth === Infinity && order.indexOf(names[i]) < order.indexOf(names[next]);
        if (next < 0 || own > worth || before) {
          next = i;
          worth = own;
        }
      }
      if (next < 0) return found;
      const setting = place[next] - 1,
        rides = steps[next].shades || downOf(next, setting).last || !isTold(downOf(next, setting));
      place = place.map((own, i) => (i === next ? setting : own));
      if (!rides) found.push(place);
    }
  }
  const orders = {};
  for (const side of SIDES) {
    const climbed = climb(side);
    climbed.pop(); // the last one is the upper preset itself
    const levels = climbed.map((_, i) => `${preset}+${side}${i + 1}`);
    levels.forEach((level, i) => places.set(level, climbed[i]));
    orders[side] = presets.flatMap(each => (each === preset ? [each, ...levels] : [each]));
  }

  const placeOf = level => {
    const place = places.get(level);
    return place ? Object.fromEntries(place.map((setting, i) => [names[i], setting])) : null;
  };
  // What a level costs above the lower preset, the steps idle in this place left out.
  const above = (place, read, idle = []) =>
    place.reduce((sum, setting, i) => (idle.includes(names[i]) ? sum : sum + between(i, setting, bottom[i], read)), 0);
  const memoryOf = level => above(places.get(level) ?? bottom, down => down.memory);
  return {
    orders,
    names: presets.flatMap(each =>
      each === preset ? [each, ...[...orders.card, ...orders.script].filter(level => presetOf(level) !== level)] : [each],
    ),
    placeOf,
    figuresOf: level => (places.has(level) ? Object.assign({}, ...steps.map((step, i) => step.settings[places.get(level)[i]])) : null),
    timesOf(level, to, idle) {
      const now = places.get(level),
        then = places.get(to);
      if (!frame || !now || !then) return null;
      const times = side => (frame[side] + above(then, down => down[side], idle)) / (frame[side] + above(now, down => down[side], idle));
      return { card: times('card'), script: times('script') };
    },
    mayOpen: level => memoryOf(level) <= opensWithin,
    reduced(level) {
      const place = places.get(level) ?? bottom;
      return steps
        .map(({ name, words = name }, i) => ({ words, loss: lossOf(i, top[i], place[i]), isLess: place[i] > top[i] }))
        .filter(({ isLess }) => isLess)
        .sort((one, other) => other.loss - one.loss)
        .map(({ words }) => words);
    },
  };
}
