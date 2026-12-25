/**
 * A map's list of places: a card for each, in groups under headings, with a way there and a way to its mark on the sheet, and a field
 * that finds them by near spelling and half-typed words. `createWorldMap` holds one; it can stand in any panel of a page's own.
 *
 * ```js
 * const element = document.body.appendChild(document.createElement('div'));
 * const list = createPlaceList({
 *   element,
 *   groups: () => [{ title: 'By the water', places: [{ name: 'The Old Mill', kind: 'Mill', glyph: 'landmarks', go: 'Fly here' }] }],
 *   onGo: place => console.log('to', place.name),
 * });
 * list.render();
 * ```
 *
 * @level page
 * @need a list of a world's places, found by name, each with a way there
 * @module
 */
import { pageElement } from '../../runtime/pages/page-theme.js';
import { fuzzyScore, searchWords } from '../../runtime/search/search.js';
import { drawMapGlyph } from './map-glyphs.js';
import { drawLegendGlyphs } from './map-legend.js';

/** What the list says, each word to be replaced by a world's own. */
export const PLACE_LIST_WORDS = Object.freeze({
  find: 'Find a place',
  placeholder: 'Find a place…',
  enter: 'You can go inside',
  show: 'Show on the map',
});

const ARTICLE = /^the /i; // left out where names are sorted: "The Phoenix Inn" stands under P

/**
 * @typedef {object} PlaceRow
 * @property {string} name
 * @property {string} kind What it is, in a word or two.
 * @property {string} [desc] A sentence about it.
 * @property {string} [glyph='landmarks'] Its sign, as on the map.
 * @property {boolean} [enter=false] It can be gone into: the card is lit and says so.
 * @property {string} [note] A word more after its kind, not searched (how far it is).
 * @property {string|null} [go] The words of the button that leads there; without them there is no button.
 * @property {boolean} [shown=false] Whether the map has a mark of it to show.
 * @property {number} [order=0] Rows of a lesser number come first in their group; then by name.
 */

/**
 * @param {object} options
 * @param {HTMLElement} options.element What the list is written into; it scrolls.
 * @param {() => { title: string, places: PlaceRow[], part?: string, within?: string }[]} options.groups The groups, asked for at each
 *   {@link createPlaceList | render}: `part` files a group under a larger heading (a country), `within` under a second (an island).
 *   Groups of one heading stand together, where its first stands.
 * @param {(row: PlaceRow) => void} [options.onGo] A row's way there was pressed.
 * @param {(row: PlaceRow) => void} [options.onShow] Its mark was asked for.
 * @param {(context: CanvasRenderingContext2D, id: string, x: number, y: number, scale: number) => void} [options.drawGlyph]
 * @param {Partial<typeof PLACE_LIST_WORDS>} [options.words]
 * @returns {{ render: (query?: string) => void, find: (query: string) => void, dispose: () => void }} `render` writes the list anew from
 *   the top, `find` hides what does not match.
 */
export function createPlaceList({ element, groups, onGo = () => {}, onShow = () => {}, drawGlyph = drawMapGlyph, words = {} }) {
  const doc = element.ownerDocument,
    say = { ...PLACE_LIST_WORDS, ...words },
    make = (tag, given, ...children) => pageElement(doc, tag, given, ...children);
  let rows = [], // as they are numbered on their cards
    lists = [], // each group's heading, its cards and what is looked for in them
    sections = []; // the larger headings' sections, the inner before the outer

  function card(row) {
    const at = rows.push(row) - 1,
      button = (act, text) => make('button', { className: 'wm-button', type: 'button', data: { place: at, act }, textContent: text }),
      entered = row.enter ? ` · ${say.enter}` : '';
    return make(
      'div',
      { className: `wm-place${row.enter ? ' wm-enter' : ''}` },
      make('canvas', { width: 48, height: 48, data: { glyph: row.glyph ?? 'landmarks' } }),
      make(
        'div',
        {},
        make('b', { textContent: row.name }),
        make('small', { textContent: row.kind + entered + (row.note ? ` · ${row.note}` : '') }),
        make('p', { textContent: row.desc ?? '' }),
        make('div', { className: 'wm-acts' }, row.go ? button('go', row.go) : null, row.shown ? button('show', say.show) : null),
      ),
    );
  }
  function writeGroup({ title, places }, into, heading) {
    if (!places.length) return;
    const key = row => row.name.replace(ARTICLE, ''),
      sorted = places.toSorted((a, b) => (a.order ?? 0) - (b.order ?? 0) || key(a).localeCompare(key(b))),
      cards = sorted.map(row => ({
        element: card(row),
        name: searchWords(row.name),
        text: searchWords(`${row.kind}${row.enter ? ` · ${say.enter}` : ''} ${row.desc ?? ''}`),
      })),
      head = make(heading, { textContent: title }),
      grid = make('div', { className: 'wm-places' }, ...cards.map(each => each.element));
    into.append(head, grid);
    lists.push({ head, grid, cards });
  }
  const section = (title, heading, className) => make('section', { className }, make(heading, { textContent: title }));

  function render(query = '') {
    rows = [];
    lists = [];
    sections = [];
    const field = make('input', {
      className: 'wm-find',
      type: 'search',
      placeholder: say.placeholder,
      autocomplete: 'off',
      spellcheck: false,
      'aria-label': say.find,
    });
    field.addEventListener('input', () => find(field.value));
    const parts = new Map(),
      written = [];
    for (const group of groups()) {
      if (!group.places.length) continue;
      let into = null;
      if (group.part !== undefined) {
        if (!parts.has(group.part)) {
          const outer = { element: section(group.part, 'h3', 'wm-part'), inner: new Map() };
          parts.set(group.part, outer);
          written.push(outer.element);
        }
        into = parts.get(group.part);
        if (group.within !== undefined && !into.inner.has(group.within)) {
          const inner = section(group.within, 'h4', 'wm-within');
          into.inner.set(group.within, inner);
          into.element.append(inner);
          sections.push(inner);
        }
      }
      const inner = into?.inner.get(group.within),
        target = inner ?? into?.element ?? make('section', {});
      if (!into) written.push(target);
      writeGroup(group, target, inner ? 'h5' : 'h4');
    }
    sections.push(...written);
    element.replaceChildren(field, ...written);
    element.scrollTop = 0;
    drawLegendGlyphs(element, drawGlyph);
    if (!query) return;
    field.value = query;
    find(query);
  }

  // Shows the cards that match, the best first in each group; a group, and a section, with none left to show is hidden.
  function find(query) {
    const sought = searchWords(query);
    for (const { head, grid, cards } of lists) {
      let any = false;
      for (const each of cards) {
        const score = sought.length ? fuzzyScore(sought, each.name, each.text) : 1;
        each.element.hidden = !score;
        each.element.style.order = sought.length ? String(-Math.round(score * 10)) : '';
        any ||= score > 0;
      }
      head.hidden = grid.hidden = !any;
    }
    for (const each of sections) each.hidden = !each.querySelector('.wm-places:not([hidden])');
  }

  function onClick(event) {
    const button = event.target.closest?.('[data-place]');
    if (!button) return;
    const row = rows[+button.dataset.place];
    if (button.dataset.act === 'go') onGo(row);
    else onShow(row);
  }
  element.addEventListener('click', onClick);
  return {
    render,
    find,
    dispose() {
      element.removeEventListener('click', onClick);
      element.replaceChildren();
    },
  };
}
