/**
 * The column of buttons at the left of the view, the same in every world: each with its sign, its key and its words, in one order. A world names
 * those it has something for.
 *
 * ```js
 * hudButtons({ has: ['map', 'search', 'settings', 'fly'] }).map(row => row.id); // ['b-map', 'b-search', 'b-settings', 'b-fly']
 * hudButtons({ has: ['wiki'], names: { wiki: 'Wiki: the people of the town' } })[0].name;
 * ```
 *
 * @level page
 * @need the same buttons at the left of every world
 * @module
 */
import { PAGE_ICONS } from '../pages/page-buttons.js';

/** Each button by its name, from the top down: a row of `PAGE_BUTTON_FIELDS`. `only` tells where it stands; `second` is its sign at night, or muted. */
export const HUD_BUTTONS = /* @__PURE__ */ Object.freeze({
  events: { name: 'Events', key: 'J', icon: PAGE_ICONS.list },
  map: { name: 'Map', key: 'M', icon: PAGE_ICONS.map },
  search: { name: 'Search the world', key: '/', icon: PAGE_ICONS.search },
  wiki: { name: 'Wiki', key: 'P', label: 'Wiki', letter: 'W' },
  graph: { name: 'Graph', key: 'G', label: 'Graph', icon: PAGE_ICONS.graph },
  settings: { name: 'Settings', key: 'O', icon: PAGE_ICONS.settings },
  time: { name: 'Day or night', key: 'N', label: 'Switch between day and night', icon: PAGE_ICONS.day, second: PAGE_ICONS.night },
  fly: { name: 'Fly mode', key: 'F', label: 'Toggle fly mode', icon: PAGE_ICONS.fly },
  metrics: { name: 'Performance numbers', key: 'F3', label: 'Show performance numbers', icon: PAGE_ICONS.numbers },
  full: { name: 'Full screen', icon: PAGE_ICONS.fullScreen, only: 'desk' }, // a phone fills its screen by itself
  sound: { name: 'Sound on or off', label: 'Mute or unmute the sound', icon: PAGE_ICONS.sound, second: PAGE_ICONS.muted, on: 'muted' },
  controls: { name: 'Controls', label: 'How to move and look', icon: PAGE_ICONS.phone, only: 'touch' },
});

/**
 * The rows of the column.
 *
 * @param {object} [options]
 * @param {Iterable<string>} [options.has] Which of {@link HUD_BUTTONS} the world has something for; all unless given. They stand in the engine's order.
 * @param {Partial<Record<keyof typeof HUD_BUTTONS, string>>} [options.names={}] What a pointer shows of them, in place of the engine's words.
 * @param {ReadonlyArray<string>} [options.without=[]] Those of the engine's that are left out all the same.
 * @param {ReadonlyArray<object>} [options.buttons=[]] More, of the world's own, under the engine's: rows of `PAGE_BUTTON_FIELDS`, each with `press`, what it
 *   does.
 * @returns {object[]} Each with its element's `id`: `b-` before its name, `b-own-1` and on for the world's own without one.
 * @throws {TypeError} In one line, for a button that is not there.
 */
export function hudButtons({ has = Object.keys(HUD_BUTTONS), names = {}, without = [], buttons = [] } = {}) {
  const asked = new Set(has),
    wrong = [...asked, ...without, ...Object.keys(names)].find(name => !Object.hasOwn(HUD_BUTTONS, name));
  if (wrong) throw new TypeError(`hudButtons: there is no button "${wrong}", only: ${Object.keys(HUD_BUTTONS).join(', ')}`);
  return [
    ...Object.entries(HUD_BUTTONS)
      .filter(([name]) => asked.has(name) && !without.includes(name))
      .map(([name, row]) => ({ id: `b-${name}`, ...row, ...(names[name] && { name: names[name] }) })),
    ...buttons.map((row, i) => ({ id: `b-own-${i + 1}`, ...row })),
  ];
}
