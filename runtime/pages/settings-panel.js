/**
 * A world's settings, whole: a panel whose rows are data. A row is a switch, a slider, a choice or a button; it asks the world what
 * holds now and tells it what the visitor set. The rows most worlds have (the hour, whether time passes, the quality, the sound) are
 * made by one call each.
 *
 * ```js
 * let volume = 0.6;
 * const settings = createSettings({
 *   key: 'KeyO',
 *   rows: [
 *     { name: 'Sound', kind: 'slider', min: 0, max: 1, step: 0.05, get: () => volume, set: value => (volume = value) },
 *     { name: 'Names over places', note: 'Written over every house.', kind: 'switch', start: true, keep: 'names' },
 *   ],
 * });
 * settings.value('Names over places'); // true, until the visitor switches it off
 * ```
 *
 * A row with `keep` is remembered in the browser until the visitor changes it, and set again when the page opens.
 *
 * @level page
 * @need settings: a list of options that the visitor sets and the world remembers
 * @module
 */
import { checkRows } from '../kinds/check-rows.js';
import { formatDayClock } from './hud-frame.js';
import { addPageStyle, pageElement, themed } from './page-theme.js';
import { createPanelFrame } from './panel-frame.js';

/** The rows' style, put into the page once. */
export const SETTINGS_CSS = `
.st-list {
  padding: 12px 18px 18px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  color: ${themed('soft')};
  font-size: 13px;
  line-height: 1.5;
}
.st-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 11px 0;
  border-bottom: 1px solid color-mix(in srgb, ${themed('line')} 45%, transparent);
}
.st-row[hidden],
.st-row small:empty {
  display: none;
}
.st-row > span {
  min-width: 0;
}
.st-row b {
  display: block;
  color: ${themed('text')};
  font-weight: 600;
  font-size: 14px;
}
.st-row small {
  display: block;
  margin-top: 2px;
  color: ${themed('dim')};
  font-size: 12px;
}
.st-row input[type='checkbox'] {
  appearance: none;
  -webkit-appearance: none;
  flex: none;
  position: relative;
  width: 44px;
  height: 26px;
  margin: 0;
  border-radius: 999px;
  background: rgba(159, 176, 171, 0.25);
  transition: background 0.2s;
  cursor: pointer;
}
.st-row input[type='checkbox']::after {
  content: '';
  position: absolute;
  left: 3px;
  top: 3px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: ${themed('text')};
  transition: transform 0.2s;
}
.st-row input[type='checkbox']:checked {
  background: ${themed('accent')};
}
.st-row input[type='checkbox']:checked::after {
  transform: translateX(18px);
  background: ${themed('ink')};
}
.st-row input[type='range'] {
  flex: 0 1 220px;
  min-width: 110px;
  accent-color: ${themed('accent')};
}
.st-row select,
.st-row button {
  flex: none;
  padding: 7px 10px;
  border-radius: 8px;
  border: 1px solid ${themed('line')};
  background: ${themed('field')};
  color: ${themed('text')};
  font: inherit;
}
.st-row button {
  cursor: pointer;
}
.st-row :disabled {
  opacity: 0.55;
  cursor: default;
}
`;

const KINDS = ['switch', 'slider', 'choice', 'button'];

/** What the browser keeps for a world: each row's value as JSON under `<name>:<row>`. */
function keptValues(host, name) {
  const keyOf = id => `${name}:${id}`;
  return {
    read(id) {
      try {
        return JSON.parse(host.localStorage.getItem(keyOf(id))) ?? undefined;
      } catch {
        return undefined; // no storage, or not ours
      }
    },
    write(id, value) {
      try {
        host.localStorage.setItem(keyOf(id), JSON.stringify(value));
      } catch {
        // no storage: it holds for this page
      }
    },
  };
}

const asked = value => (typeof value === 'function' ? value() : value);

/**
 * Makes a row's control: the element, `show(value)`, and how it is read.
 */
function makeControl(doc, row) {
  const make = (tag, given, ...children) => pageElement(doc, tag, { 'aria-label': row.name, ...given }, ...children);
  if (row.kind === 'button') return { element: make('button', { type: 'button', textContent: row.button ?? row.name }), show() {} };
  if (row.kind === 'switch') {
    const element = make('input', { type: 'checkbox' });
    return { element, event: 'change', read: () => element.checked, show: value => (element.checked = !!value) };
  }
  if (row.kind === 'slider') {
    const element = make('input', { type: 'range', min: row.min ?? 0, max: row.max ?? 1, step: row.step ?? 0.01 });
    return { element, event: 'input', read: () => Number(element.value), show: value => (element.value = value) };
  }
  const element = make('select');
  const keyOf = choice => String(choice.value ?? ''); // as the page's own markup would name it, for a tool or a test to read
  let choices = [],
    written = '';
  return {
    element,
    event: 'change',
    read: () => choices.find(choice => keyOf(choice) === element.value).value,
    show(value) {
      choices = asked(row.choices).map(choice => (typeof choice === 'object' ? choice : { value: choice, name: String(choice) }));
      const now = JSON.stringify(choices);
      // an open list is not taken from under the visitor's finger for nothing
      if (now !== written)
        element.replaceChildren(...choices.map(choice => pageElement(doc, 'option', { value: keyOf(choice), textContent: choice.name })));
      written = now;
      element.value = keyOf(choices.find(choice => choice.value === value) ?? choices[0]);
    },
  };
}

function checkSettings(rows) {
  checkRows('createSettings', 'rows', rows, { name: 'text', kind: KINDS });
  rows.forEach((row, i) => {
    const one = fields => checkRows(`createSettings: rows[${i}]`, 'row', [row], fields);
    if (row.kind === 'button') one({ press: 'function' });
    if (row.get || (row.start === undefined && row.kind !== 'button')) one({ get: 'function' });
    if (row.get && row.kind !== 'button') one({ set: 'function' });
    if (row.kind === 'choice' && !(typeof row.choices === 'function' || row.choices?.length))
      throw new TypeError(`createSettings: rows[${i}] ("${row.name}") has no choices: give a list of words or of { value, name }`);
  });
}

/**
 * Puts a settings panel into the page, shut.
 *
 * @param {object} options
 * @param {ReadonlyArray<{ name: string, kind: 'switch' | 'slider' | 'choice' | 'button', id?: string, note?: string | ((value: any) => string),
 *   get?: () => any, set?: (value: any) => void, start?: any, keep?: string, fixed?: () => string | boolean, min?: number, max?: number,
 *   step?: number, choices?: any, button?: string, press?: () => void }>} options.rows The settings, in order. `name` is what the visitor
 *   reads, `note` the smaller line under it, or a function of the value that writes one. The world's value is asked for by `get` and told by
 *   `set`; a row without `get` holds its own, from `start`, and may still have a `set` to hear of it. `keep` remembers it under that name.
 *   `fixed` says that it cannot be set just now, by `true` or by the reason, which takes the note's place. A `slider` has `min`, `max` and
 *   `step`; a `choice` its `choices`, words or `{ value, name }`, or a function that gives them; a `button` its words `button` and `press`.
 * @param {string} [options.title='Settings'] Its heading.
 * @param {string} [options.sub=''] A line under the heading.
 * @param {string|null} [options.key=null] The key that opens and shuts it, as `KeyboardEvent.code` writes it.
 * @param {string} [options.world='world'] The world's name in the browser's storage, before the name of what is kept.
 * @param {(id: string, value: any) => void} [options.onChange] Called after the visitor set a row.
 * @param {object} [options.frame] A panel of the page's own, in place of `createPanelFrame`'s: `{ body, isOpen, open, close, dispose }`; it
 *   calls `sync()` when it opens.
 * @param {() => boolean} [options.mayOpen] Whether the key opens it just now.
 * @param {HTMLElement} [options.mount] What it is put into; the page's body unless given.
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {{ frame: object, element: HTMLElement, value: (id: string) => any, set: (id: string, value: any) => void, sync: () => void,
 *   open: () => void, close: () => void, toggle: () => void, isOpen: () => boolean, dispose: () => void }} `value` and `set` go by a row's `id`,
 *   its name unless given; `sync` writes anew what the world says, for a value that changed by itself while the panel is open.
 */
export function createSettings({
  rows,
  title = 'Settings',
  sub = '',
  key = null,
  world = 'world',
  onChange = () => {},
  frame = null,
  mayOpen = () => true,
  host = globalThis,
  mount = host.document.body,
}) {
  checkSettings(rows);
  const doc = host.document,
    kept = keptValues(host, world);
  addPageStyle(doc, 'st-style', SETTINGS_CSS);
  const list = pageElement(doc, 'div', { className: 'st-list' });
  const lines = new Map(
    rows.map(row => {
      const id = row.id ?? row.name,
        control = makeControl(doc, row),
        note = pageElement(doc, 'small'),
        // a switch is pressed on its whole row; the others by themselves
        element = pageElement(
          doc,
          row.kind === 'switch' ? 'label' : 'div',
          { className: 'st-row', data: { row: id } },
          pageElement(doc, 'span', {}, pageElement(doc, 'b', { textContent: row.name }), note),
          control.element,
        );
      let held = row.start;
      const line = {
        get: () => (row.get ? row.get() : held),
        put(value) {
          held = value;
          row.set?.(value);
        },
        sync() {
          const value = line.get(),
            fixed = row.fixed?.() || false;
          control.show(value);
          control.element.disabled = !!fixed;
          note.textContent = typeof fixed === 'string' ? fixed : ((typeof row.note === 'function' ? row.note(value) : row.note) ?? '');
        },
        set(value) {
          line.put(value);
          if (row.keep) kept.write(row.keep, value);
          line.sync();
          onChange(id, value);
        },
      };
      if (row.kind === 'button') control.element.addEventListener('click', () => row.press());
      else control.element.addEventListener(control.event, () => line.set(control.read()));
      const before = row.keep ? kept.read(row.keep) : undefined;
      if (before !== undefined) line.put(before);
      list.append(element);
      return [id, line];
    }),
  );
  const lineOf = id => {
    const line = lines.get(id);
    if (!line) throw new TypeError(`createSettings: there is no row "${id}", only: ${[...lines.keys()].join(', ')}`);
    return line;
  };
  const sync = () => {
    for (const line of lines.values()) line.sync();
  };
  frame ??= createPanelFrame({ title, sub, key, mayOpen, onOpen: sync, host, mount });
  frame.body.append(list);
  sync();
  return {
    frame,
    element: list,
    value: id => lineOf(id).get(),
    set: (id, value) => lineOf(id).set(value),
    sync,
    open: () => frame.open(),
    close: () => frame.close(),
    toggle: () => (frame.isOpen() ? frame.close() : frame.open()),
    isOpen: () => frame.isOpen(),
    dispose() {
      frame.dispose?.();
      list.remove();
    },
  };
}

/** What {@link qualitySetting} says, each word to be replaced by a world's own. */
export const QUALITY_WORDS = Object.freeze({
  name: 'Quality',
  note: suggested =>
    'Automatic follows what your device holds at 60 frames a second, and changes with it. A level you choose is kept in this browser until you ' +
    'change it. Ultra holds nothing back, however slow it is: the page loads again for it, and Automatic never takes it. Suggested for this ' +
    `device: ${suggested}.`,
  automatic: suggested => `Automatic (${suggested})`,
  reduced: parts => `Reduced now: ${parts.slice(0, 3).join(', ')}${parts.length > 3 ? ` and ${parts.length - 3} more` : ''}.`,
  chosen: level => `Quality: ${level}, kept until you change it`,
  followed: 'Quality follows your device',
  levels: Object.freeze({ low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra' }),
});

/**
 * The row for the quality: Automatic first, then each level. A level chosen by hand stays until the visitor changes it.
 *
 * @param {{ chosenQuality: () => string | null, chooseQuality: (level: string | null) => void, suggestedQuality: () => string,
 *   recommendedQuality?: () => string, reducedNow?: () => string[] }} quality What `createQualityFit` gives; null stands for Automatic, which
 *   is named by the level it draws with (`suggestedQuality`). The note names what would suit the device (`recommendedQuality`), which may be
 *   one that Automatic never takes. `reducedNow`: what the picture has at
 *   less than its fullest now, in words, the most missed first (`reduced` of `createQualityLadder`); the row then says so in one line.
 * @param {object} [options]
 * @param {Partial<typeof QUALITY_WORDS>} [options.words] `levels` may name others than low, medium and high.
 * @param {(text: string) => void} [options.tell] Shows the visitor a line after a choice, `chosen` or `followed` of the words.
 * @returns {object} A row for {@link createSettings}, by the id `quality`.
 */
export function qualitySetting(
  { chosenQuality, chooseQuality, suggestedQuality, recommendedQuality = suggestedQuality, reducedNow = () => [] },
  { words = {}, tell = () => {} } = {},
) {
  const say = { ...QUALITY_WORDS, ...words },
    wordOf = level => say.levels[level] ?? level,
    recommended = () => wordOf(recommendedQuality());
  return {
    id: 'quality',
    name: say.name,
    note() {
      const parts = reducedNow();
      return parts.length ? `${say.note(recommended())} ${say.reduced(parts)}` : say.note(recommended());
    },
    kind: 'choice',
    choices: () => [
      { value: null, name: say.automatic(wordOf(suggestedQuality())) },
      ...Object.entries(say.levels).map(([value, name]) => ({ value, name })),
    ],
    get: chosenQuality,
    set(level) {
      chooseQuality(level);
      tell(level ? say.chosen(wordOf(level)) : say.followed);
    },
  };
}

/**
 * The rows for the hour and for whether time passes.
 *
 * @param {object} day
 * @param {() => number} day.get The hour, from 0 to 1, midnight to midnight.
 * @param {(hour: number) => void} day.set
 * @param {() => boolean} [day.isPassing] Whether time passes; without it there is no such row.
 * @param {(passes: boolean) => void} [day.pass]
 * @param {() => string | boolean} [day.fixed] Whether the hour cannot be set here, by `true` or by the reason.
 * @param {{ hour?: string, pass?: string, passNote?: string }} [words]
 * @returns {object[]} Rows for {@link createSettings}, by the ids `hour` and `pass`.
 */
export function daySettings({ get, set, isPassing = null, pass = null, fixed = () => false }, words = {}) {
  const hour = {
    id: 'hour',
    name: words.hour ?? 'Time of day',
    kind: 'slider',
    min: 0,
    max: 0.998,
    step: 0.002,
    note: formatDayClock,
    fixed: () => {
      const why = fixed();
      return typeof why === 'string' ? `${formatDayClock(get())} · ${why}` : why;
    },
    get,
    set,
  };
  if (!isPassing) return [hour];
  const passing = {
    id: 'pass',
    name: words.pass ?? 'Let time pass',
    note: words.passNote ?? '',
    kind: 'switch',
    fixed: () => !!fixed(),
    get: isPassing,
    set: pass,
  };
  return [hour, passing];
}
