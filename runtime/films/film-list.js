/**
 * The list of a world's films, or of whatever else is watched or gone to: filed under groups that fold away, found by any word of them, each
 * with its place, what happens in it, and a button to watch it or go there.
 *
 * ```js
 * const list = createFilmList({
 *   films: [{ id: 'race', name: 'The boat race', where: 'The harbour', group: 'Summer', text: 'Two crews and one buoy.' }],
 *   watch: film => console.log(film.name),
 * });
 * list.draw();
 * ```
 *
 * It stands in a panel's frame (`runtime/pages/panel-frame.js`), the search beside the heading, or in an element of the page's own.
 *
 * @level page
 * @need a list of films to watch, by their groups
 * @module
 */
import { checkRows } from '../kinds/check-rows.js';
import { escapeHtml } from '../pages/html-text.js';
import { addPageStyle, pageElement, themed } from '../pages/page-theme.js';

const KEPT_ABOVE = 60; // pixels of the list left in sight over the film it is opened at

/** The words of the list. `{n}` is how many are shown, `{all}` how many there are. */
export const FILM_LIST_WORDS = Object.freeze({
  find: 'Find a film, a place, a person…',
  findLabel: 'Find a film',
  count: '{n} films',
  found: '{n} of {all} films',
  none: 'No film has those words',
  next: 'Suggested next',
  about: 'What happens',
  watch: 'Watch',
  go: 'Go there',
  failed: 'The stories did not arrive. Try again.',
});

/** The style of the list, put into the page once. The buttons stand beside the names, not at a wide page's far edge; on a low page they stand side by side. */
export const FILM_LIST_CSS = `
.fl-find {
  margin-top: 8px;
}
.fl-find input {
  width: min(300px, 100%);
  box-sizing: border-box;
  padding: 6px 14px;
  border: 1px solid ${themed('line')};
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.04);
  color: ${themed('text')};
  font: 13px ${themed('font')};
}
.fl-body {
  overflow-y: auto;
  min-height: 0;
  padding: 12px 18px 18px;
  -webkit-overflow-scrolling: touch;
}
.fl-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  line-height: normal;
}
.fl-list li {
  display: grid;
  grid-template-columns: var(--fl-mark, 82px) minmax(0, 400px) auto;
  justify-content: start;
  gap: 10px;
  align-items: start;
  padding: 11px 0;
  border-bottom: 1px solid color-mix(in srgb, ${themed('line')} 45%, transparent);
}
.fl-list li.fl-group {
  display: block;
  padding: 16px 0 6px;
  font: italic 400 17px/1.2 ${themed('display')};
  color: ${themed('accent')};
  border-bottom-color: ${themed('line')};
}
.fl-group button {
  all: unset;
  cursor: pointer;
  display: flex;
  align-items: baseline;
  gap: 10px;
  width: 100%;
}
.fl-group button:focus-visible {
  outline: 1px solid ${themed('accent')};
  outline-offset: 3px;
}
.fl-group button::before {
  content: '▾';
  content: '▾' / ''; /* no word for a screen reader, which hears that the group is folded */
  font: normal 400 13px/1 ${themed('display')};
  transition: transform 0.15s;
}
.fl-group button[aria-expanded='false']::before {
  transform: rotate(-90deg);
}
.fl-mark {
  font: 400 17px/1.45 ${themed('display')};
  color: ${themed('dim')};
  text-align: right;
  white-space: nowrap;
}
.fl-film {
  min-width: 0;
}
.fl-film b {
  display: block;
  font: 400 17px/1.25 ${themed('display')};
}
.fl-film small {
  display: block;
  margin-top: 2px;
  color: ${themed('dim')};
  font-size: 12px;
}
.fl-film summary {
  margin-top: 6px;
  padding: 4px 0;
  font-size: 12px;
  color: ${themed('accent')};
  cursor: pointer;
}
.fl-film p {
  margin: 4px 0 0;
  font-size: 13px;
  line-height: 1.5;
  color: ${themed('soft')};
  text-wrap: pretty;
}
.fl-next {
  display: block;
  margin-top: 3px;
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
}
.fl-next,
.fl-is-next .fl-mark {
  color: ${themed('warm')};
}
.fl-acts {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.fl-acts button {
  padding: 6px 12px;
  border: 1px solid ${themed('accent')};
  border-radius: 999px;
  background: ${themed('button')};
  color: ${themed('text')};
  font: 600 12px ${themed('font')};
  letter-spacing: 0.05em;
  white-space: nowrap;
  cursor: pointer;
}
.fl-acts button:hover {
  background: ${themed('lit')};
}
.fl-acts [data-go] {
  background: transparent;
  border-color: ${themed('line')};
}
@media (pointer: coarse) {
  .fl-find input {
    font-size: 16px; /* below that a phone zooms the page when the field takes the focus */
  }
}
@container page (max-height: 480px) {
  .fl-find {
    flex: 1;
    min-width: 0;
    margin: 0 0 0 14px;
  }
  .fl-find input {
    width: auto; /* as wide as the browser makes a field */
  }
  .fl-acts {
    flex-direction: row;
    align-items: center;
  }
}
`;

/**
 * Scrolls `scroller` so that `row` in it stands a little below its top.
 *
 * @param {HTMLElement} scroller
 * @param {HTMLElement} row
 * @param {number} [above=60] Pixels left in sight above it.
 */
export function scrollToRow(scroller, row, above = KEPT_ABOVE) {
  let top = 0;
  for (let el = row; el && el !== scroller.offsetParent; el = el.offsetParent) top += el.offsetTop;
  scroller.scrollTop = top - scroller.offsetTop - above;
}

/**
 * Makes the list, empty until it is drawn.
 *
 * @param {object} options
 * @param {ReadonlyArray<object> | (() => ReadonlyArray<object>)} options.films Rows in the order they are shown: `id`, `name`; if there are any,
 *   `where` it plays, a short `mark` before it (its number), the `group` it is filed under (those of a group follow one another), and `text`,
 *   what happens in it, which the search reads too.
 * @param {(film: object) => void} options.watch
 * @param {(film: object) => void} [options.go] Goes to its place without playing it; without it there is no such button.
 * @param {() => { next?: string, at?: string }} [options.whereNow] The film that is suggested next, and the one the list opens at.
 * @param {(film: object) => string} [options.textOf] What happens in it, where that is not in its row.
 * @param {{ areHere: () => boolean, fetch: () => Promise<any>, onWait?: (isWaiting: boolean) => void }} [options.texts] For texts that are
 *   fetched when first asked for, by a search or by a film's summary; `onWait` shows the wait.
 * @param {(error: Error) => void} [options.onFail] The texts did not come; the list says so itself.
 * @param {{ head: HTMLElement, body: HTMLElement }} [options.frame] A panel's frame: the search and the count go into its head.
 * @param {HTMLElement} [options.mount] What it is put into where it has no frame; the page's body unless given.
 * @param {Partial<typeof FILM_LIST_WORDS>} [options.words]
 * @param {Document} [options.doc]
 * @returns {{ element: HTMLElement, field: HTMLInputElement, draw: () => void, say: (text: string) => void }} `draw` writes the list and
 *   brings the film of now into sight, each time it opens; `say` puts a line where the count stands.
 * @throws {TypeError} For a row without its id or its name.
 */
export function createFilmList({
  films,
  watch,
  go = null,
  whereNow = () => ({}),
  textOf = film => film.text ?? '',
  texts = { areHere: () => true, fetch: () => Promise.resolve() },
  onFail = () => {},
  frame = null,
  words = {},
  doc = globalThis.document,
  mount = doc.body,
}) {
  addPageStyle(doc, 'fl-style', FILM_LIST_CSS);
  const say = { ...FILM_LIST_WORDS, ...words },
    make = (tag, given, ...children) => pageElement(doc, tag, given, ...children),
    field = make('input', {
      ...{ type: 'search', placeholder: say.find, autocomplete: 'off', spellcheck: false },
      'aria-label': say.findLabel,
    }),
    count = frame?.sub ?? make('p', {}),
    element = make('ol', { className: 'fl-list' }),
    scroller = make('div', { className: 'fl-body' }, element),
    finder = make('div', { className: 'fl-find' }, field),
    folded = new Set(), // the groups put away, for this visit; a search reads them all the same
    searched = new Map(); // what a search reads of each film, made when it is first asked for
  if (frame) frame.head.insertBefore(finder, count);
  else mount.append(finder, count);
  (frame?.body ?? mount).append(scroller);

  const rows = () => checkRows('createFilmList', 'films', typeof films === 'function' ? films() : films, { id: 'text', name: 'text' }),
    filmOf = button => rows().find(film => film.id === button.closest('li').dataset.film);

  function wordsOf(film) {
    if (!searched.has(film.id)) searched.set(film.id, [film.name, film.where, textOf(film)].join(' ').toLowerCase());
    return searched.get(film.id);
  }
  // Does what needs the films' texts, once they are here.
  function withTexts(then) {
    if (texts.areHere()) return void then();
    texts.onWait?.(true);
    texts
      .fetch()
      .then(then)
      .catch(error => {
        onFail(error);
        count.textContent = say.failed;
      })
      .finally(() => texts.onWait?.(false));
  }
  const filmLine = (film, next) =>
    `<li data-film="${escapeHtml(film.id)}"${film.id === next ? ' class="fl-is-next"' : ''}>` +
    `<span class="fl-mark">${escapeHtml(film.mark ?? '')}</span>` +
    `<div class="fl-film"><b>${escapeHtml(film.name)}</b><small>${escapeHtml(film.where ?? '')}</small>` +
    `${film.id === next ? `<span class="fl-next">${say.next}</span>` : ''}` +
    `<details><summary>${say.about}</summary></details></div>` +
    `<div class="fl-acts"><button type="button" data-watch>${say.watch}</button>` +
    `${go ? `<button type="button" data-go>${say.go}</button>` : ''}</div></li>`;

  function write() {
    const wanted = field.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (wanted.length && !texts.areHere()) return withTexts(write);
    const all = rows(),
      shown = wanted.length ? all.filter(film => wanted.every(word => wordsOf(film).includes(word))) : all,
      { next } = whereNow();
    let html = '',
      group;
    for (const film of shown) {
      const isShut = !wanted.length && folded.has(film.group);
      if (film.group !== group) {
        group = film.group;
        html += `<li class="fl-group"><button type="button" data-fold="${escapeHtml(group)}" aria-expanded="${!isShut}">${escapeHtml(group)}</button></li>`;
      }
      if (!isShut) html += filmLine(film, next);
    }
    element.innerHTML = html || `<li class="fl-group">${say.none}</li>`;
    count.textContent = (wanted.length ? say.found : say.count).replace('{n}', shown.length).replace('{all}', all.length);
  }

  field.addEventListener('input', write);
  field.addEventListener('keydown', event => event.code !== 'Escape' && event.stopPropagation()); // a word that is typed moves nobody
  // A summary is written when it is first opened. `toggle` does not rise, so it is heard on its way down.
  element.addEventListener(
    'toggle',
    ({ target }) => {
      if (!target.open || target.querySelector('p')) return;
      const film = filmOf(target);
      withTexts(() => target.querySelector('p') || target.append(make('p', { textContent: textOf(film) })));
    },
    true,
  );
  element.addEventListener('click', ({ target }) => {
    const fold = target.closest('[data-fold]')?.dataset.fold;
    if (fold !== undefined) {
      if (!folded.delete(fold)) folded.add(fold);
      write();
    } else if (target.closest('[data-watch]')) watch(filmOf(target));
    else if (target.closest('[data-go]')) go(filmOf(target));
  });

  return {
    element,
    field,
    say: text => void (count.textContent = text),
    draw() {
      write();
      const { next, at = next } = whereNow(),
        row = at && [...element.children].find(line => line.dataset.film === at);
      if (row) scrollToRow(scroller, row);
    },
  };
}
