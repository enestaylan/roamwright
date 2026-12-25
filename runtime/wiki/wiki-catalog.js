/**
 * What a wiki knows, apart from how it is drawn: its articles by kind, the links between them both ways, their search and a check that
 * names every dead link. It works without a document: in Node, in a worker, for the static pages, for a graph.
 *
 * The world names its own kinds and fields. An article is plain data; only `name` and `kind` are asked for:
 *
 * ```js
 * import { createWikiCatalog } from 'roamwright/runtime/wiki/wiki-catalog.js';
 *
 * const catalog = createWikiCatalog({
 *   kinds: [{ id: 'street', name: 'Street', plural: 'Streets' }, { id: 'shop', name: 'Shop', plural: 'Shops' }],
 *   articles: [
 *     { name: 'Mill Lane', kind: 'street', lede: 'Runs down to the river.', text: 'It ends at the [[Corner Bakery|bakery]].' },
 *     { name: 'Corner Bakery', kind: 'shop', lede: 'Bread since 1931.', also: ['The Bakery'], facts: { Opens: '6:00' } },
 *   ],
 * });
 * catalog.links(catalog.find('wiki/street/mill-lane')); // the bakery
 * catalog.search('bakry'); // the bakery, by near spelling
 * catalog.check(); // [], or a line for each dead link
 * ```
 *
 * @module
 * @level page
 * @need what is written of a name, what links to it and which links are dead
 */

import { ARTICLE_LINK, parseArticle, plainArticleSections } from '../pages/articles.js';
import { fuzzyScore, searchWords } from '../search/search.js';
import { slugify } from '../pages/site-addresses.js';

/**
 * @typedef {object} WikiKind A kind of article, named by the world.
 * @property {string} id Its id, which an article's `kind` names.
 * @property {string} name What one of them is called.
 * @property {string} [plural] What its list is called (its `name` when left out).
 * @property {string} [intro] A line over its list.
 * @property {string} [color] The colour its articles are marked in.
 * @property {string} [at] The folder of its articles' addresses (`wiki/<id>` when left out).
 * @property {string} [tab] The kind whose tab its articles belong to (its own when left out); a kind in another's tab has none of its own.
 * @property {boolean} [faces] Whether its articles show a face: the `portrait`, else the first letter.
 * @property {import('./wiki-lists.js').WikiList[] | (() => import('./wiki-lists.js').WikiList[])} [lists] What its tab shows, when that is not one
 *   list of all its articles.
 */

/**
 * @typedef {object} WikiArticle An article. A world may add fields of its own for the parts it draws itself.
 * @property {string} name Its title.
 * @property {string} kind The id of its kind.
 * @property {string} [id] What the world calls it by (its name as an address has it, when left out).
 * @property {string[]} [keys] More ids of the same thing, for a world that keeps it under several.
 * @property {string} [lede] What it is, in a sentence or two: on its card and over its text.
 * @property {string} [text] The article, unless it comes with `load`: paragraphs with a blank line between, `## ` before a heading and links
 *   as `[[Name]]` or `[[Name|other words]]`.
 * @property {string[] | string} [also] Its other names (a string is split at its commas).
 * @property {string} [line] A line under its name (its other names when left out).
 * @property {string} [tag] A small mark on its card: a volume, a year, a state.
 * @property {string} [kicker] The words over its name (its kind and its tag when left out).
 * @property {Record<string, string> | [string, string][]} [facts] Facts in two columns; links are followed in them too.
 * @property {string} [portrait] A picture's address.
 * @property {string} [color] The colour it is marked in (its kind's when left out).
 * @property {object} [place] Where it is, as the world's `travel` reads it.
 * @property {number | number[]} [at] When it was, in the world's own reckoning, for a timeline (runtime/graph/timeline.js).
 * @property {number | number[]} [until] When it ended, if it lasted.
 * @property {number} [value] How much it is, for a chart (runtime/graph/chart.js).
 * @property {string[]} [sources] Where it is told.
 * @property {string[]} [people] Names or ids of articles shown as chips on its card.
 * @property {string} [keywords] More words the search finds it by.
 * @property {string} [path] The address it is read at (`<its kind's folder>/<name>` when left out).
 */

const listOf = names => (typeof names === 'string' ? names.split(/,\s*/) : (names ?? [])).filter(Boolean);

/**
 * Makes a catalog.
 *
 * @param {object} options
 * @param {WikiKind[]} options.kinds The kinds, in the order of their tabs.
 * @param {WikiArticle[] | (() => WikiArticle[])} options.articles The articles, or what gives them when they are first asked for.
 * @param {() => Promise<any>} [options.load] Fetches the texts, once, when the first article is opened (again only after it failed), as
 *   a table of texts by article id. Left out: every article has its `text`.
 * @param {(article: WikiArticle, texts: any) => string | undefined} [options.textOf] An article's text in what `load` gave.
 * @param {{ name: string, path: string, kind?: string, also?: string[] | string }[] | (() => object[])} [options.targets=[]] What else
 *   a link may lead to: a scene, a place of the map, a page of the site.
 * @param {(name: string) => string} [options.slug] Writes a name as an address does.
 * @param {string[]} [options.mayLead=['the']] Words that a link may leave off the front of a name, or add to it.
 * @returns {WikiCatalog}
 */
export function createWikiCatalog(options) {
  return new WikiCatalog(options);
}

/** The articles of a wiki; {@link createWikiCatalog} makes one. */
export class WikiCatalog {
  /** @param {object} given What {@link createWikiCatalog} takes. */
  constructor(given) {
    const {
      kinds,
      articles,
      load = null,
      textOf = (article, texts) => article.text ?? texts?.[article.id],
      targets = [],
      slug = slugify,
      mayLead = ['the'],
    } = given;
    this.kinds = kinds.map(kind => ({ plural: kind.name, intro: '', at: 'wiki/' + kind.id, tab: kind.id, faces: false, ...kind }));
    this.slug = slug;
    this._kindById = new Map(this.kinds.map(kind => [kind.id, kind]));
    this._given = { articles, targets };
    this._load = load;
    this._textOf = textOf;
    this._mayLead = mayLead;
    this._texts = null;
    this._fetching = null;
    this._index = null;
    this._backlinks = null;
    this._searched = null;
  }

  /**
   * What the world said of a kind: its names, its colour, the folder of its articles.
   *
   * @param {string} id Its id.
   * @returns {WikiKind | undefined}
   */
  kind(id) {
    return this._kindById.get(id);
  }

  /** @returns {WikiArticle[]} Every article, as the catalog keeps it: what the world gave, with its `id`, `path` and `names` filled in. */
  get articles() {
    return this._made.articles;
  }

  // Made at the first question: every article, by its address, its id and its names.
  get _made() {
    if (this._index) return this._index;
    const { articles, targets } = this._given,
      given = typeof articles === 'function' ? articles() : articles,
      byPath = new Map(),
      byName = new Map(),
      byId = new Map(),
      repeats = [];
    const made = given.map(article => {
      const key = this.slug(article.name),
        path = article.path ?? `${this.kind(article.kind)?.at ?? 'wiki/' + article.kind}/${key}`;
      // it stands on what the world gave, whose fields may still be filled (a lede that is fetched later)
      return Object.assign(Object.create(article), {
        id: article.id ?? key,
        path,
        names: [article.name, ...listOf(article.also)],
      });
    });
    const take = (table, key, item) => key && !table.has(key) && table.set(key, item);
    const call = (item, name) => take(byName, this.slug(name), item);
    for (const article of made) {
      if (byPath.has(article.path)) repeats.push(article);
      take(byPath, article.path, article);
    }
    // a name goes to who bears it, before who is also called so; what is not an article comes after both
    for (const article of made) call(article, article.name);
    for (const article of made) for (const name of listOf(article.also)) call(article, name);
    for (const target of typeof targets === 'function' ? targets() : targets)
      for (const name of [target.name, ...listOf(target.also)]) call(target, name);
    for (const article of made) for (const id of [article.id, ...(article.keys ?? [])]) take(byId, this.slug(id), article);
    return (this._index = { articles: made, byPath, byName, byId, repeats });
  }

  /**
   * What a link's name leads to.
   *
   * @param {string} name An article's name, one of its other names or its id, or the name of a target.
   * @returns {WikiArticle | { name: string, path: string, kind?: string } | null} Null where nothing is called so.
   */
  resolve(name) {
    const { byId, byName } = this._made,
      key = this.slug(name);
    let found = byName.get(key);
    for (const word of this._mayLead)
      found ??= byName.get(`${word}-${key}`) ?? (key.startsWith(word + '-') ? byName.get(key.slice(word.length + 1)) : undefined);
    return found ?? byId.get(key) ?? null;
  }

  /**
   * The article at an address.
   *
   * @param {string} path The address, as the article has it.
   * @returns {WikiArticle | null}
   */
  find(path) {
    return this._made.byPath.get(path) ?? null;
  }

  /**
   * The article a world means.
   *
   * @param {string | WikiArticle} what Its id, a name of it, or the article itself.
   * @returns {WikiArticle | null} Null where there is none.
   */
  of(what) {
    if (typeof what !== 'string') return what ?? null;
    const found = this._made.byId.get(this.slug(what)) ?? this.resolve(what);
    return found && this.isArticle(found) ? found : null;
  }

  /**
   * Whether what a link leads to is an article of this wiki.
   *
   * @param {object} target What {@link WikiCatalog#resolve} gave.
   * @returns {boolean} False for one of the `targets`.
   */
  isArticle(target) {
    return !!target?.names;
  }

  /**
   * The articles of a kind.
   *
   * @param {string} id The kind's id.
   * @returns {WikiArticle[]} In the order they were given.
   */
  ofKind(id) {
    return this.articles.filter(article => article.kind === id);
  }

  /**
   * The tab an article belongs to.
   *
   * @param {WikiArticle} article The article.
   * @returns {string} The id of the kind whose tab it is.
   */
  tabOf(article) {
    return this.kind(article.kind)?.tab ?? article.kind;
  }

  /** @returns {boolean} Whether the texts are here: always, for a wiki that has no `load`. */
  get loaded() {
    return !this._load || this._texts !== null;
  }

  /**
   * Fetches the texts, once; a fetch that failed is made again when it is next asked for.
   *
   * @returns {Promise<void>} Kept once they are here.
   */
  load() {
    if (this.loaded) return Promise.resolve();
    this._fetching ??= Promise.resolve()
      .then(this._load)
      .then(
        texts => void (this._texts = texts),
        error => {
          this._fetching = null;
          throw error;
        },
      );
    return this._fetching;
  }

  /**
   * An article's text as it was written.
   *
   * @param {WikiArticle} article The article.
   * @returns {string} Empty where it has none.
   */
  source(article) {
    if (!this.loaded) throw new Error(`the text of '${article.name}' is asked for before it is loaded`);
    return this._textOf(article, this._texts) ?? '';
  }

  /**
   * An article's text in sections.
   *
   * @param {WikiArticle} article The article.
   * @returns {{ title: string | null, paras: string[] }[]} Each a title (null before the first heading) and its paragraphs.
   */
  sections(article) {
    return parseArticle(this.source(article));
  }

  /**
   * All that is written in an article, without the reader's markup: for a page, an index or a search engine.
   *
   * @param {WikiArticle} article The article.
   * @returns {{ title: string | null, paras: string[] }[]} Its sections, the lede first, the links by the words they show.
   */
  plain(article) {
    return plainArticleSections({ lede: article.lede, sections: this.sections(article) });
  }

  // The names an article links to, in its lede, its text and its facts.
  *_linkNames(article) {
    for (const [, name] of `${article.lede ?? ''}\n${this.source(article)}`.matchAll(ARTICLE_LINK)) yield name;
    for (const [, value] of factsOf(article)) for (const [, name] of String(value).matchAll(ARTICLE_LINK)) yield name;
  }

  /**
   * What an article links to, each once, in the order it names them.
   *
   * @param {WikiArticle} article The article.
   * @returns {object[]} Articles and targets.
   */
  links(article) {
    const found = new Map();
    for (const name of this._linkNames(article)) {
      const target = this.resolve(name);
      if (target && target.path !== article.path) found.set(target.path, target);
    }
    return [...found.values()];
  }

  /**
   * The articles that link to an article. Worked out for all of them at the first question.
   *
   * @param {WikiArticle} article The article.
   * @returns {WikiArticle[]} In the order they were given.
   */
  backlinks(article) {
    if (!this._backlinks) {
      this._backlinks = new Map();
      for (const from of this.articles)
        for (const { path } of this.links(from)) {
          if (!this._backlinks.has(path)) this._backlinks.set(path, []);
          this._backlinks.get(path).push(from);
        }
    }
    return this._backlinks.get(article.path) ?? [];
  }

  /**
   * Finds articles by near spelling in their names, and by the words of their ledes.
   *
   * @param {string} query What is looked for: every word of it has to be met.
   * @param {object} [options]
   * @param {number} [options.limit=Infinity] The most to give back.
   * @returns {WikiArticle[]} The best first.
   */
  search(query, { limit = Infinity } = {}) {
    const words = searchWords(query);
    if (!words.length) return [];
    this._searched ??= this.articles.map(article => ({
      article,
      names: searchWords([...article.names, article.keywords, article.line].filter(Boolean).join(' ')),
      lede: ' ' + searchWords(article.lede ?? '').join(' '),
    }));
    const found = [];
    for (const { article, names, lede } of this._searched) {
      let score = 0;
      for (const word of words) {
        const met = fuzzyScore([word], names, []) || (lede.includes((word.length < 3 ? ' ' : '') + word) ? 1 : 0);
        if (!met) {
          score = 0;
          break;
        }
        score += met;
      }
      if (score) found.push({ article, score });
    }
    found.sort((one, other) => other.score - one.score);
    return found.slice(0, limit).map(({ article }) => article);
  }

  /**
   * Looks for what is wrong with the articles, so that a build or a test can refuse it. The texts have to be loaded.
   *
   * @returns {{ article: string, problem: string }[]} Empty when all is well.
   */
  check() {
    const problems = [],
      say = (article, problem) => problems.push({ article: article.name, problem });
    for (const article of this._made.repeats) say(article, `a second article at ${article.path}`);
    for (const article of this.articles) {
      if (!this.kind(article.kind)) say(article, `no kind '${article.kind}'`);
      if (!article.lede && !this.source(article)) say(article, 'nothing is written in it');
      for (const name of new Set(this._linkNames(article))) if (!this.resolve(name)) say(article, `a dead link to '${name}'`);
      for (const name of article.people ?? []) if (!this.of(name)) say(article, `nobody is called '${name}'`);
    }
    return problems;
  }
}

/**
 * An article's facts as pairs, however the world wrote them.
 *
 * @param {WikiArticle} article The article.
 * @returns {[string, string][]} Each a name and what is so.
 */
export function factsOf(article) {
  const { facts } = article;
  return Array.isArray(facts) ? facts : Object.entries(facts ?? {});
}
