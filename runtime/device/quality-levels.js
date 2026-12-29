/**
 * All the levels of quality of a world on the device it is shown on, in one table: what each draws with, the steps Automatic goes between
 * them, and the level this browser keeps.
 *
 * ```js
 * const boats = { name: 'boats', words: 'boats', settings: [{ boats: 40 }, { boats: 12 }], down: [{ card: 1, script: 0.2, loss: 2 }] },
 *   levels = createQualityLevels({ name: 'harbour', desk: { steps: [boats] }, whole: { ultra: { boats: 200 } } });
 * levels.figuresOf('medium'); // { boats: 12 }: what a level draws with
 * levels.store.keptChoice(); // the level a visitor picked on a former visit, or null
 * ```
 *
 * @level part
 * @need one table of what every level of quality draws with on each device
 * @module
 */
import { resolveDevicePresets } from './device-quality.js';
import { readDevice } from './device.js';
import { createLevelFigures } from './quality-ladder.js';
import { CHOICES, LEVELS, createQualityStore, lowerQualityLevel, presetOf } from './quality-store.js';
import { createWholeLadder } from './whole-ladder.js';

/**
 * @param {object} options
 * @param {string} options.name Under which the visitor's choice is kept in the browser.
 * @param {string | null} [options.opens=null] The level it opens on at a desk until the visitor chooses another, or Automatic; a phone opens on what suits it.
 * @param {object} options.desk The parts of the picture on a desk and a tablet, each with its settings from High's to Low's, as
 *   {@link runtime/device/whole-ladder!createWholeLadder | createWholeLadder} takes them (`steps`, `medium`, `frame`, `order` ...).
 * @param {object} [options.phone] The same on a phone, whose settings lie over the desk's; the desk's parts unless given.
 * @param {Record<string, object>} options.whole The levels that only the visitor's own choice takes, by name, each written out whole.
 * @param {object} [options.all] What Low, Medium and High have alike, under their parts.
 * @param {Record<string, object>} [options.levels] What a level has besides, by its name, over the desk's parts.
 * @param {Record<string, object>} [options.onPhone] The same on a phone, over the phone's parts.
 * @param {(figures: object, level: string) => object} [options.between] What a level between two presets has besides its parts.
 * @param {boolean} [options.inSteps=true] Whether Automatic goes between the presets one part at a time; the three presets alone without it.
 * @param {import('./device.js').Device} [options.device] What it is shown on; read from the browser unless given.
 * @param {{ get: (name: string) => string | null } | null} [options.query] The page's address, by which one visit may name its level (`?q=low`).
 * @param {() => number} [options.lostPages] How many pages in a row were lost while the world was raised. The next opens a level lower for each,
 *   on a phone and wherever a level of `whole` was picked.
 * @param {(lost: number) => void} [options.onLost] Told of them, where there were any.
 * @returns {object} `figuresOf(level)`; `presets` by name and `steps`, the parts here; `ladder` for `createQualityFit`, null without steps;
 *   `store`; `reduced(level)` in words; `start` and `full`, the places on the steps a tool begins at and measures against, and
 *   `figuresAt(place, under)`, what such a place draws with, over the preset `under`; `opensDirect()`, whether this page may open with its picture
 *   drawn straight on the canvas, which then has to be smooth itself: only a preset with `post` needs none.
 */
export function createQualityLevels({
  name,
  opens = null,
  desk,
  phone = desk,
  whole,
  all = {},
  levels = {},
  onPhone = {},
  between,
  inSteps = true,
  device = readDevice(),
  query = null,
  lostPages = () => 0,
  onLost = () => {},
}) {
  const isPhone = device.aim === 'performance',
    deskParts = createWholeLadder(desk),
    parts = isPhone ? createWholeLadder(phone) : deskParts,
    { steps } = isPhone ? phone : desk;
  const table = Object.fromEntries([
      ...LEVELS.map(each => [each, { ...all, ...deskParts.figuresOf(each), ...levels[each] }]),
      ...Object.keys(whole).map(each => [each, { ...whole[each], ...levels[each] }]),
    ]),
    overs = Object.fromEntries(
      Object.keys(table).map(each => [each, { ...(LEVELS.includes(each) && parts.figuresOf(each)), ...onPhone[each] }]),
    ),
    presets = resolveDevicePresets(table, device, overs),
    ladder = inSteps ? parts : null,
    store = createQualityStore(name, { device, query, levels: ladder?.names, byHand: Object.keys(whole), first: opens });

  // A phone that ran short while the world was raised lost its page, and so may any device that holds nothing back.
  const lost = isPhone || store.keptChoice() in whole ? lostPages() : 0;
  if (lost) onLost(lost);
  if (lost && !store.keptOnce()) {
    let to = store.keptChoice() ?? store.keptFit() ?? 'medium';
    for (let i = 0; i < lost; i++) to = lowerQualityLevel(to, CHOICES);
    store.keepOnce(to);
  }

  return {
    device,
    presets,
    steps,
    ladder,
    store,
    figuresOf: createLevelFigures(presets, ladder, between),
    reduced: level => parts.reduced(level),
    start: parts.placeOf(isPhone ? 'medium' : 'high'),
    full: parts.placeOf('high'),
    figuresAt: (place, under = 'high') =>
      Object.assign({}, presets[under], ...steps.map(({ name: part, settings }) => settings[place[part]])),
    opensDirect() {
      const kept = store.keptOnce() ?? store.keptChoice() ?? store.keptFit();
      return !(kept && presets[presetOf(kept)]?.post);
    },
  };
}
