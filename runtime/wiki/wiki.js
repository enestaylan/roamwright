/**
 * A wiki for a world, in one call: articles of the world's own kinds with links between them, lists, a search by near spelling, an address for
 * each article, and a way from an article to its place. It lies over the world until it is shut.
 *
 * ```js
 * import { createWiki } from 'roamwright/runtime/wiki/wiki.js';
 *
 * const wiki = createWiki({
 *   kinds: [{ id: 'person', name: 'Person', plural: 'People', faces: true }, { id: 'place', name: 'Place', plural: 'Places' }],
 *   articles: [
 *     { name: 'Ada Moss', kind: 'person', lede: 'Keeps the [[Mill]] turning.', facts: { Born: '1961' } },
 *     { name: 'Mill', kind: 'place', lede: 'By the weir.', text: 'Bought by [[Ada Moss]] in 1990.', place: { x: 40, z: -12 } },
 *   ],
 *   travel: article => console.log('to', article.place), // sets the visitor down there
 * });
 * wiki.open(); // the first list; `wiki.open('wiki/person/ada-moss')` opens an article, as the page's address `#wiki/person/ada-moss` does
 * ```
 *
 * What it knows is runtime/wiki/wiki-catalog.js, what it is drawn from runtime/wiki/wiki-markup.js, each to be had alone. What a click does, what
 * is shown under an article, its words, its look and each of its parts are the world's to change.
 *
 * @module
 * @level page
 * @need a wiki of a world: its people, places and things, linked both ways
 */

import { addPageStyle, applyPageTheme } from '../pages/page-theme.js';
import { escapeHtml } from '../pages/html-text.js';
import { createWikiAddress } from './wiki-address.js';
import { createWikiCatalog } from './wiki-catalog.js';
import { groupsByTab, listPath, listsOf, tabsOf } from './wiki-lists.js';
import { createWikiParts } from './wiki-markup.js';
import { WIKI_CSS } from './wiki-style.js';
import { WIKI_WORDS } from './wiki-words.js';

/**
 * Makes a wiki.
 *
 * @param {object} options What `createWikiCatalog` takes (`kinds`, `articles`, `load`, `targets`, …), what `createWikiParts` takes (`parts`,
 *   `actions`, `rows`, `show`, …), and:
 * @param {import('./wiki-catalog.js').WikiCatalog} [options.catalog] A catalog made before, in place of `kinds` and `articles`.
 * @param {Record<string, import('./wiki-lists.js').WikiList[] | (() => import('./wiki-lists.js').WikiList[])>} [options.lists] The lists of a tab
 *   by its kind, for a catalog that is made apart from its page.
 * @param {HTMLElement} [options.root] The element it fills. Left out, it is a sheet of its own over the page, shut until it is opened.
 * @param {(article: object) => void} [options.travel] Takes the visitor to an article that has a `place`.
 * @param {(article: object) => void} [options.showOnMap] Shows an article that has a `place` on the map.
 * @param {(path: string, event: Event) => void} [options.follow] Follows a link that leads out of the wiki (one of the `targets`); left out,
 *   the browser does.
 * @param {import('./wiki-address.js').WikiAddress | false} [options.address] A router of the world's own; `false`: the address bar is let be.
 * @param {string} [options.base] The site's path, for plain addresses in place of `#…` (see runtime/wiki/wiki-address.js).
 * @param {() => Promise<any> | null} [options.ready] What has to be here before a list can be drawn (ledes that are fetched later): its
 *   promise, or null once it is.
 * @param {(waiting: boolean) => void} [options.onWait] Told when something is waited for, and when it has come: for a loading bar.
 * @param {(error: Error) => void} [options.onFail] Told of a fetch that failed. The page says so itself.
 * @param {(body: HTMLElement) => void} [options.onDraw] Told when the page is drawn: to fill in pictures that are made here.
 * @param {(draw: () => void) => void} [options.openPanel] For a wiki in a panel of the world's: opens the panel if it is shut, and draws.
 * @param {() => void} [options.closePanel] The same one's: shuts that panel, when the reader presses ×. Without it a wiki in a `root` has no ×.
 * @param {() => void} [options.onClose] Told when its own sheet is shut.
 * @param {Partial<typeof import('../pages/page-theme.js').PAGE_THEME>} [options.theme] Its colours, typefaces and sizes.
 * @param {Partial<typeof WIKI_WORDS>} [options.words] Its words, in the world's language.
 * @param {string} [options.language] That language's code, for the browser and for screen readers.
 * @param {object} [options.host=globalThis] Has the `document`, `location` and `history`.
 * @returns {Wiki}
 */
export function createWiki(options) {
  return new Wiki(options);
}

const isPlainClick = event => !(event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);

/** A wiki's page; {@link createWiki} makes one. */
export class Wiki {
  /** @param {object} given What {@link createWiki} takes. */
  constructor(given) {
    const {
      catalog,
      root,
      travel,
      showOnMap,
      actions = [],
      address,
      base = null,
      words,
      theme,
      language,
      host = globalThis,
      ...options
    } = given;
    this._host = host;
    this._doc = host.document;
    this._options = options;
    this._say = { ...WIKI_WORDS, ...words };
    /** What it knows: a `WikiCatalog`. */
    this.catalog = catalog ?? createWikiCatalog(options);
    this._tabs = tabsOf(this.catalog);
    // What is shown: a tab and one of its lists, else an article or what a search finds.
    this._tab = this._tabs[0].id;
    this._list = null;
    this._article = null;
    this._query = '';
    this._isMissing = false;
    this._hadFocus = false; // the reader's focus stood in what is being replaced
    this._awaited = null; // the article whose text is on its way
    this._figures = []; // the living drawings of the page that is shown,
    this._mounted = []; // and what each put there
    this._isStep = false; // the next address is a new step for the browser's back button

    const hasPlace = article => !!article.place;
    this._actions = [
      ...(travel ? [{ name: this._say.travel, when: hasPlace, run: article => (this.close(), travel(article)) }] : []),
      ...(showOnMap ? [{ name: this._say.onMap, when: hasPlace, run: article => (this.close(), showOnMap(article)) }] : []),
      ...actions,
    ];
    this._address =
      address ??
      createWikiAddress({
        base,
        host,
        owns: path => this._owns(path),
        onMove: path => (path === null ? this.close() : this.open(path, { step: false })),
      });
    /** The parts it is drawn from: the ones made here, with the world's own among them. */
    this.part = createWikiParts({
      ...options,
      parts: { figure: figure => this._figureHtml(figure), ...options.parts },
      catalog: this.catalog,
      words,
      actions: this._actions,
      href: this._address ? this._address.href : undefined,
    });

    this._isSheet = !root;
    /** The element it is in. */
    this.element = root ?? this._makeSheet();
    addPageStyle(this._doc, 'rw-wiki-style', WIKI_CSS);
    applyPageTheme(this.element, theme);
    if (language) this.element.lang = language;
    this._build();
    const opened = this._address && this._address.current?.();
    if (opened) this.open(opened, { step: false }); // the page was opened at one of its addresses
  }

  _makeSheet() {
    const sheet = this._doc.createElement('section');
    sheet.className = 'rw-sheet';
    sheet.hidden = true;
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', this._say.title);
    sheet.addEventListener('keydown', event => {
      event.stopPropagation(); // keys pressed in the wiki are not the world's
      if (event.key === 'Escape') this.close();
    });
    this._doc.body.append(sheet);
    return sheet;
  }

  _build() {
    const say = this._say;
    this.element.classList.add('rw-wiki');
    this.element.innerHTML =
      `<div class="rw-page"><div class="rw-top"><h2>${escapeHtml(say.title)}</h2><p></p>` +
      (this._isSheet || this._options.closePanel
        ? `<button type="button" class="rw-close" data-close aria-label="${escapeHtml(say.close)}">×</button>`
        : '') +
      `</div>` +
      `<nav class="rw-tabs" aria-label="${escapeHtml(say.kinds)}"></nav>` +
      `<div class="rw-find"><input type="search" placeholder="${escapeHtml(say.search)}" aria-label="${escapeHtml(say.search)}" autocomplete="off" spellcheck="false"></div>` +
      `<div class="rw-views" role="group" aria-label="${escapeHtml(say.lists)}"></div>` +
      `<div class="rw-body" tabindex="-1"></div><p class="rw-said" role="status"></p></div>`;
    const at = name => this.element.querySelector('.rw-' + name);
    this._input = this.element.querySelector('.rw-find input');
    this._at = { intro: this.element.querySelector('.rw-top p'), tabs: at('tabs'), views: at('views'), body: at('body'), said: at('said') };
    this.element.addEventListener('click', event => this._onClick(event));
    this._input.addEventListener('input', () => {
      this._awaited = null;
      this._query = this._input.value.trim();
      this.draw();
    });
    this._input.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !this._input.value) return; // the world's: it may shut the wiki
      event.stopPropagation(); // typing a word must not move the visitor
      if (event.key === 'Escape') this.search('');
    });
  }

  _owns(path) {
    return path === 'wiki' || this._tabs.some(({ id }) => path === 'wiki/' + id) || !!this.catalog.find(path);
  }

  /** @returns {string} The address of what is shown now: an article's, or a list's. */
  get path() {
    return this._article ? this._article.path : listPath(this.catalog, this._tab);
  }

  /** @returns {import('./wiki-catalog.js').WikiArticle | null} The article that is open, or null over a list or a search. */
  get article() {
    return this._article;
  }

  /**
   * Opens a page of the wiki: a list (`wiki`, `wiki/<kind>`) or an article, whose text is waited for behind words that say so. An address
   * there is no page at opens the lists, saying so.
   *
   * @param {string} [path='wiki'] The address.
   * @param {{ step?: boolean }} [options] `step`: whether the browser's back button undoes it (true by default).
   * @returns {boolean} Whether there is such a page.
   */
  open(path = 'wiki', { step = true } = {}) {
    const tab = path === 'wiki' ? this._tabs[0] : this._tabs.find(({ id }) => path === 'wiki/' + id),
      article = tab ? null : this.catalog.find(path);
    this._awaited = null;
    if (tab) return this._show({ tab: tab.id, step });
    if (!article) return this.missing();
    if (this.catalog.loaded) return this._show({ tab: this.catalog.tabOf(article), article, step });
    this._awaited = article;
    this._reveal();
    this.catalog.load().then(
      () => this._awaited === article && this.open(path, { step }), // unless another page was asked for meanwhile
      error => {
        if (this._awaited !== article) return;
        this._awaited = null;
        this._fail(error);
      },
    );
    return true;
  }

  /**
   * Shows the lists, saying that the page that was asked for is not there.
   *
   * @param {string} [tab] The kind whose list to show it over; else the one that was open.
   * @returns {false}
   */
  missing(tab = this._tab) {
    this._isMissing = true;
    this._show({ tab });
    return false;
  }

  /**
   * Shows what a search finds.
   *
   * @param {string} query What is looked for; empty for the list again.
   */
  search(query) {
    this._awaited = null;
    this._query = query.trim();
    this._input.value = query;
    this._reveal();
  }

  _show({ tab, article = null, step = false }) {
    if (tab !== this._tab) this._list = null;
    Object.assign(this, { _tab: tab, _article: article, _query: '', _isStep: step });
    this._input.value = '';
    this._reveal();
    return true;
  }

  // Draws, once whatever the wiki lies in is open.
  _reveal() {
    const { openPanel } = this._options;
    if (openPanel) return openPanel(() => this.draw());
    const wasShut = this._isSheet && this.element.hidden;
    if (wasShut) this.element.hidden = false;
    this.draw();
    if (wasShut) this._at.body.focus({ preventScroll: true });
  }

  /** Shuts its own sheet. A wiki in a panel of the world's is shut by the world. */
  close() {
    if (!this._isSheet || this.element.hidden) return;
    this.element.hidden = true;
    this._awaited = null;
    if (this._address) this._address.shown(null, false);
    this._options.onClose?.();
  }

  /**
   * Draws what is shown again, as when its pictures have come.
   *
   * @param {{ keepPlace?: boolean }} [options] `keepPlace`: the reader stays where they are.
   */
  draw({ keepPlace = false } = {}) {
    const { ready, onWait, onDraw } = this._options,
      { body, said } = this._at,
      waitFor = this._awaited ? this.catalog.load() : ready?.();
    this._drawTabs();
    this._hadFocus ||= body.contains(this._doc.activeElement); // kept over the wait, whose note takes the pressed link's place
    onWait?.(!!waitFor);
    if (waitFor) {
      this._at.intro.textContent = '';
      this._at.views.hidden = true;
      this._letGo();
      body.innerHTML = `<p class="rw-note">${escapeHtml(this._say.opening)}</p>`;
      if (!this._awaited)
        waitFor.then(
          () => this._awaited || this.draw(),
          error => this._fail(error),
        );
      return;
    }
    const top = body.scrollTop,
      isSearch = !!this._query,
      active = this._doc.activeElement,
      isFree = !active || active === this._doc.body || body.contains(active); // the reader has gone nowhere else meanwhile
    said.textContent = '';
    this._letGo();
    body.innerHTML = isSearch ? this._searchHtml() : this._article ? this.part.article(this._article) : this._listHtml();
    if (this._isMissing)
      body.insertAdjacentHTML('afterbegin', `<p class="rw-note apart" role="alert">${escapeHtml(this._say.missing)}</p>`);
    this._isMissing &&= keepPlace;
    for (const [i, { mount }] of this._figures.entries())
      this._mounted.push(mount(body.querySelector(`[data-figure="${i}"]`), this.part, this.catalog, this._host));
    this._at.views.hidden = isSearch || !!this._article || !this._at.views.childElementCount;
    this._at.intro.textContent = isSearch ? this._say.searched(this._query) : this.catalog.kind(this._tab).intro;
    body.scrollTop = keepPlace ? top : 0;
    if (this._hadFocus && isFree) (body.querySelector('h2') ?? body).focus({ preventScroll: true });
    this._hadFocus = false;
    onDraw?.(body);
    if (this._address && !isSearch) this._address.shown(this.path, this._isStep);
    this._isStep = false;
  }

  // A drawing: the living one is put in its place once the page round it stands
  _figureHtml(figure) {
    for (const { id, css } of figure.styles ?? []) addPageStyle(this._doc, id, css);
    if (!figure.mount) return figure.draw(this.part, this.catalog);
    return `<div class="rw-mount" data-figure="${this._figures.push(figure) - 1}"></div>`;
  }

  // What was put on the page goes with it
  _letGo() {
    for (const drawing of this._mounted) drawing?.destroy?.();
    this._mounted = [];
    this._figures = [];
  }

  _drawTabs() {
    this._at.tabs.innerHTML = this._tabs
      .map(({ id, plural }) => {
        const path = listPath(this.catalog, id),
          now = id === this._tab ? ' aria-current="page"' : '';
        return `<a href="${escapeHtml(this._address ? this._address.href(path) : '#' + path)}" data-tab="${escapeHtml(id)}"${now}>${escapeHtml(plural)}</a>`;
      })
      .join('');
  }

  _listHtml() {
    const lists = listsOf(this.catalog, this._tab, this._options.lists?.[this._tab]),
      list = lists.find(({ id }) => id === this._list) ?? lists[0];
    this._at.views.innerHTML =
      lists.length < 2
        ? ''
        : lists
            .map(
              ({ id, name }) =>
                `<button type="button" data-list="${escapeHtml(id)}" aria-pressed="${id === list.id}">${escapeHtml(name)}</button>`,
            )
            .join('');
    const note = list.note ? `<p class="rw-note apart">${escapeHtml(list.note)}</p>` : '';
    if (list.draw || list.mount) return note + this.part.figure(list);
    const groups = (typeof list.groups === 'function' ? list.groups() : list.groups).filter(group => group.items.length);
    return groups.length
      ? note + groups.map(group => this.part.group(group)).join('')
      : `<p class="rw-note">${escapeHtml(this._say.empty)}</p>`;
  }

  _searchHtml() {
    const found = this.catalog.search(this._query);
    this._at.said.textContent = this._say.found(found.length);
    if (!found.length) return `<p class="rw-note">${escapeHtml(this._say.nothing)}</p>`;
    return groupsByTab(this.catalog, found)
      .map(group => this.part.group(group))
      .join('');
  }

  _fail(error) {
    this._options.onWait?.(false);
    this._letGo();
    this._at.body.innerHTML = `<p class="rw-note" role="alert">${escapeHtml(this._say.failed)}</p>`;
    this._options.onFail?.(error);
  }

  _onClick(event) {
    const link = event.target.closest('[data-open],[data-tab],[data-list],[data-back],[data-action],[data-close]');
    if (!link || !isPlainClick(event)) return;
    const { open, tab, list, action, of } = link.dataset;
    if (open !== undefined) {
      const isOurs = !!this.catalog.find(open);
      if (!isOurs && !this._options.follow) return; // the browser's
      event.preventDefault();
      if (isOurs) this.open(open);
      else {
        this.close();
        this._options.follow(open, event);
      }
      return;
    }
    event.preventDefault();
    if (tab !== undefined) this.open('wiki/' + tab);
    else if (list !== undefined) {
      this._list = list;
      this.draw();
    } else if (action !== undefined) this._actions[action].run(this.catalog.find(of), event);
    else if ('back' in link.dataset) {
      if (!this._address || !this._address.back()) this.open('wiki/' + this._tab, { step: false });
    } else if (this._isSheet) this.close();
    else this._options.closePanel();
  }

  /** Takes it out of the page. */
  dispose() {
    if (this._address) this._address.dispose?.();
    if (this._isSheet) this.element.remove();
    else {
      this.element.innerHTML = '';
      this.element.classList.remove('rw-wiki');
    }
  }
}
