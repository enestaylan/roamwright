/**
 * Plain-text encyclopedia article parser, link extractor, plain-text formatter, and lazy-loaded
 * article catalog for people, glossary terms and places. Worker-safe: world data and `[[link]]` resolvers
 * enter via parameters.
 * @module
 */

import { defaultSlug } from './url-router.js';

/** Matches inline wiki links written as `[[Target]]` or `[[Target|Shown words]]`. */
export const ARTICLE_LINK = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;

/**
 * The encyclopedia's address for a place's article: the place's own page (`location/<name>`, an address a world travels to)
 * under `wiki/`, which a world opens as a page to read. A world names no glossary section `location`.
 *
 * @param {string} placePath The place's page, `location/<name>`.
 * @returns {string} `wiki/location/<name>`.
 */
export function placeArticlePath(placePath) {
  return 'wiki/' + placePath;
}

/**
 * Splits plain-text article markup into sections of paragraphs.
 *
 * Lines starting with `## ` begin titled sections; paragraphs are separated by blank lines and
 * internal whitespace is collapsed to single spaces. Any text preceding the first heading is
 * returned as a section with `title: null`.
 *
 * @param {string} text Raw article markup.
 * @returns {Array<{ title: string | null, paras: string[] }>}
 */
export function parseArticle(text) {
  const sections = [];
  for (const chunk of text.trim().split(/^## /m)) {
    if (!chunk.trim()) continue;
    const titled = sections.length || text.trimStart().startsWith('## ');
    const [first, ...rest] = chunk.split('\n');
    const body = titled ? rest.join('\n') : chunk;
    sections.push({
      title: titled ? first.trim() : null,
      paras: body
        .split(/\n\s*\n/)
        .map(p => p.replace(/\s+/g, ' ').trim())
        .filter(Boolean),
    });
  }
  return sections;
}

/**
 * Strips `[[Target]]` / `[[Target|Shown]]` link syntax from a paragraph, keeping the displayed words.
 *
 * @param {string} para Paragraph text possibly containing wiki links.
 * @returns {string}
 */
export function plainArticleParagraph(para) {
  return para.replace(ARTICLE_LINK, (_m, name, shown) => shown ?? name);
}

/**
 * Flattens a parsed article entry (lede, section headings, and paragraphs) into plain text suitable
 * for static-site indexing or search snippets.
 *
 * @param {{ lede?: string, sections: Array<{ title: string | null, paras: string[] }> }} entry
 * @returns {string}
 */
export function formatArticleText(entry) {
  return [entry.lede, ...entry.sections.flatMap(s => [s.title ? s.title + '.' : '', ...s.paras.map(plainArticleParagraph)])]
    .filter(Boolean)
    .join(' ');
}

/**
 * Collects every resolved target linked from an entry's article sections, deduplicated by `path`
 * in order of first mention (excluding self-links back to `entry.path`).
 *
 * @param {{ path: string, sections: Array<{ title: string | null, paras: string[] }> }} entry
 * @param {(name: string) => ({ path: string } | null | undefined)} resolveLink
 * @returns {Array<{ path: string }>}
 */
export function collectArticleLinks(entry, resolveLink) {
  const seen = new Set([entry.path]);
  const out = [];
  for (const section of entry.sections) {
    for (const para of section.paras) {
      for (const [, name] of para.matchAll(ARTICLE_LINK)) {
        const target = resolveLink(name);
        if (target && !seen.has(target.path)) {
          seen.add(target.path);
          out.push(target);
        }
      }
    }
  }
  return out;
}

/**
 * Creates a lazy-loaded catalog of person, glossary-term and place articles backed by a caller-supplied
 * link resolver and world data accessors.
 *
 * A place page (`location/<name>`) carries its own article (`placeArticles`, by place id), else the
 * article of the glossary term its name resolves to: a place and a term of one name are one subject. Its article is read at
 * `wiki/location/<name>` (`placeArticlePath`), which `findEntry` takes too. Every entry's `article` is the address the
 * encyclopedia opens it at: a place's `wiki/location/<name>`, any other its `path`.
 *
 * @param {object} options
 * @param {() => Promise<{ personArticles: Record<string, string>, termArticles: Record<string, Record<string, string>>,
 *   placeArticles?: Record<string, string> }>} options.load
 *   Async loader returning `{ personArticles, termArticles, placeArticles }`. Invoked at most once.
 * @param {(name: string) => ({ kind: string, path: string, name: string, id?: string } | null | undefined)} options.resolveLink
 *   Resolves a link name or slug into a target descriptor.
 * @param {() => Record<string, { name?: string, desc?: string }>} options.getCharacters
 *   Returns the world's character table keyed by character id.
 * @param {() => Array<{ id: string, title: string, intro?: string, terms: Array<[string, string, object?]> }>} options.getSections
 *   Returns the glossary sections and their term tuples `[name, lede, meta]`.
 * @param {(segment: string) => ({ id: string, name: string, lede: string, kind?: string } | null | undefined)} [options.findPlace]
 *   Resolves the name segment of a `location/` path to the place its page shows (by id, display name, description and
 *   optional kind, which the entry carries as `placeKind`); without it no place has an article.
 * @param {(text: string) => string} [options.slug=defaultSlug] Slugifier matching route paths.
 * @returns {{ load: () => Promise<void>, hasLoaded: () => boolean,
 *   findEntry: (path: string) => object | null,
 *   entryText: (entry: object) => string,
 *   entryLinks: (entry: object) => Array<{ path: string }> }}
 */
export function createArticleCatalog({ load, resolveLink, getCharacters, getSections, findPlace = () => null, slug = defaultSlug }) {
  let texts = null;
  let fetching = null;

  function loadArticles() {
    fetching ??= Promise.resolve()
      .then(load)
      .then(module => {
        texts = module;
      });
    return fetching;
  }

  function hasLoaded() {
    return !!texts;
  }

  function personArticle(name) {
    for (const [id, character] of Object.entries(getCharacters())) {
      if (character.name === name && texts.personArticles[id]) return { id, text: texts.personArticles[id] };
    }
    return null;
  }

  function findEntry(path) {
    if (!texts) throw new Error('findEntry: the articles are not loaded (loadArticles)');
    const [kind, a, b] = path.split('/');
    if (kind === 'wiki' && a === 'location') return findEntry('location/' + (b ?? ''));
    if (kind === 'person') {
      const target = resolveLink(a ?? '');
      if (target?.kind !== 'person') return null;
      const character = getCharacters()[target.id];
      const art = personArticle(character.name);
      return {
        kind,
        path: target.path,
        article: target.path,
        name: character.name,
        id: art?.id ?? target.id,
        lede: character.desc,
        sections: art ? parseArticle(art.text) : [],
      };
    }
    if (kind === 'location') {
      const place = findPlace(a ?? '');
      if (!place) return null;
      const own = texts.placeArticles?.[place.id];
      const term = own ? null : resolveLink(place.name);
      const shared = term?.kind === 'term' ? findEntry(term.path) : null;
      const placePath = 'location/' + slug(place.name);
      return {
        kind: 'place',
        path: placePath,
        article: placeArticlePath(placePath),
        name: place.name,
        id: place.id,
        placeKind: place.kind,
        lede: place.lede,
        sections: own ? parseArticle(own) : (shared?.sections ?? []),
      };
    }
    if (kind !== 'wiki' || !b) return null;
    const section = getSections().find(s => s.id === a);
    const term = section?.terms.find(t => slug(t[0]) === b);
    if (!term) return null;
    const [name, lede, meta = {}] = term;
    const own = texts.termArticles[section.id]?.[b];
    const shared = own ? null : personArticle(name);
    return {
      kind: 'term',
      path,
      article: path,
      name,
      section,
      lede,
      also: meta.also,
      book: meta.book,
      who: meta.who ?? [],
      id: shared?.id,
      sections: parseArticle(own ?? shared?.text ?? ''),
    };
  }

  return {
    load: loadArticles,
    hasLoaded,
    findEntry,
    entryText: formatArticleText,
    entryLinks: entry => collectArticleLinks(entry, resolveLink),
  };
}
