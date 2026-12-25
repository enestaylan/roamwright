/**
 * The parts a wiki's page is drawn from, each a function that gives HTML: a face, a chip, a link, a card, a row under an article, an article.
 * They are made of each other, so a world that gives one of its own has it everywhere, and what it does not name stays as it is:
 *
 * ```js
 * import { createWikiCatalog } from 'roamwright/runtime/wiki/wiki-catalog.js';
 * import { createWikiParts } from 'roamwright/runtime/wiki/wiki-markup.js';
 *
 * const catalog = createWikiCatalog({
 *   kinds: [{ id: 'ship', name: 'Ship', faces: true }],
 *   articles: [{ name: 'Far Lantern', kind: 'ship', lede: 'Left the ring in 61.4.' }],
 * });
 * const part = createWikiParts({ catalog, parts: { face: (ship, { small }) => `<i class="hull" data-small="${small}"></i>` } });
 * part.card(catalog.of('Far Lantern')); // a card with that hull on it
 * ```
 *
 * Every link is a real one: it can be opened in a tab, followed by the keyboard and read by a crawler. `data-open` tells the page that it is
 * its own. Nothing here touches a document.
 *
 * @module
 * @level page
 * @need a card, a link or an article of a wiki in a page of my own
 */

import { ARTICLE_LINK } from '../pages/articles.js';
import { escapeHtml } from '../pages/html-text.js';
import { factsOf } from './wiki-catalog.js';
import { itemsOf, listPath } from './wiki-lists.js';
import { WIKI_WORDS } from './wiki-words.js';

/**
 * @typedef {object} WikiParts The parts by name; any of them may be a world's own.
 * @property {(article: object, look: { small?: boolean, name?: string }) => string} face A picture of it, or its first letter; '' for none.
 * @property {(text: string) => string} text A line of text, its links made.
 * @property {(target: object) => string} reach The attributes of a link to it, for a drawing of the world's own (`<a ${part.reach(target)}>`).
 * @property {(target: object, words?: string) => string} link A link in a text.
 * @property {(target: object, look?: { name?: string }) => string} chip An article or a target by its name, as a small button.
 * @property {(article: object, item?: import('./wiki-lists.js').WikiItem) => string} card An article in a list.
 * @property {(article: object, item?: import('./wiki-lists.js').WikiItem) => string} story A face beside what is said of it.
 * @property {(group: import('./wiki-lists.js').WikiGroup) => string} group A heading and its articles.
 * @property {(article: object) => string} facts Its facts in two columns.
 * @property {(row: WikiRow) => string} row A named row under an article.
 * @property {(figure: import('./wiki-figure.js').WikiFigure) => string} figure A drawing in a row or as a list: a family tree, a timeline, a chart.
 * @property {(article: object) => string} actions What can be done from it.
 * @property {(article: object) => string} article The whole page of it.
 */

/**
 * @typedef {object} WikiRow A row under an article.
 * @property {string} name Its name.
 * @property {(string | { name: string, path: string, kind?: string, mark?: string })[]} [items] Articles by id or name, or targets; `mark` stands
 *   before a name, small.
 * @property {{ from: string, says: string, to: string, source?: string }[]} [sentences] Ties between two articles, each read as a sentence.
 * @property {string[]} [lines] Plain text.
 * @property {import('./wiki-figure.js').WikiFigure['draw']} [draw] Draws something in it, as markup: a row may be a figure
 *   (`{ name: 'Family', ...treeFigure({ links }) }`).
 * @property {import('./wiki-figure.js').WikiFigure['mount']} [mount] Puts something living in it.
 * @property {import('./wiki-figure.js').WikiFigure['styles']} [styles] The stylesheets of what it draws.
 */

/**
 * @typedef {object} WikiAction What can be done from an article.
 * @property {string} name What its button says.
 * @property {(article: object) => void} run Does it.
 * @property {(article: object) => boolean} [when] Whether it can be done from this one (always, when left out).
 * @property {boolean} [onCard] Whether the article's card has it too.
 */

/**
 * Makes the parts.
 *
 * @param {object} options
 * @param {import('./wiki-catalog.js').WikiCatalog} options.catalog The articles.
 * @param {Partial<WikiParts>} [options.parts={}] A world's own parts, in place of these.
 * @param {Partial<typeof WIKI_WORDS>} [options.words] A world's own words.
 * @param {(path: string) => string} [options.href] The address of a page as a link has it.
 * @param {WikiAction[]} [options.actions=[]] What can be done from an article.
 * @param {(article: object) => (WikiRow | false | null)[]} [options.rows] More rows under an article, before the ones made here; one that is not a row
 *   is left out, so that a row may be `isInn && { … }`.
 * @param {Partial<Record<'facts' | 'links' | 'backlinks' | 'sources', boolean | ((article: object) => boolean)>>} [options.show={}] What is shown
 *   under an article: all of it, but for what is said to be `false` here.
 * @param {number} [options.rowLength=24] The most of a row that stands open; the rest is folded.
 * @param {number} [options.heading=2] The level of an article's title among the page's headings, and what is under it one lower: 1 where the
 *   article is the page.
 * @returns {WikiParts}
 */
export function createWikiParts({
  catalog,
  parts = {},
  words = {},
  href = path => '#' + path,
  actions = [],
  rows = () => [],
  show = {},
  rowLength = 24,
  heading = 2,
}) {
  const [TITLE, UNDER, LOW] = [heading, heading + 1, heading + 2].map(level => 'h' + level);
  const say = { ...WIKI_WORDS, ...words };
  const shows = (what, article) => (typeof show[what] === 'function' ? show[what](article) : show[what] !== false);
  const colorOf = target => target.color ?? catalog.kind(target.kind)?.color;
  const tint = target => (colorOf(target) ? ` style="--c:${escapeHtml(colorOf(target))}"` : '');
  const kindClass = target => (target.kind ? ' k-' + escapeHtml(target.kind) : '');
  const alsoOf = ({ names }) => (names.length > 1 ? say.also(names.slice(1).join(', ')) : '');
  const lineOf = article => article.line ?? alsoOf(article);

  /** @type {WikiParts} */
  const own = {
    reach: ({ path }) => `href="${escapeHtml(href(path))}" data-open="${escapeHtml(path)}"`,

    face(article, { small = false, name = article.name } = {}) {
      if (!article.portrait && !catalog.kind(article.kind)?.faces) return '';
      const look = `class="rw-face${small ? ' small' : ''}"${tint(article)}`;
      if (article.portrait) return `<img ${look} src="${escapeHtml(article.portrait)}" alt="">`;
      return `<span ${look} aria-hidden="true">${escapeHtml(name.match(/\p{L}|\p{N}/u)?.[0] ?? '·')}</span>`;
    },

    text(text) {
      let html = '',
        from = 0;
      for (const link of text.matchAll(ARTICLE_LINK)) {
        const target = catalog.resolve(link[1]);
        html +=
          escapeHtml(text.slice(from, link.index)) + (target ? part.link(target, link[2] ?? link[1]) : escapeHtml(link[2] ?? link[1]));
        from = link.index + link[0].length;
      }
      return html + escapeHtml(text.slice(from));
    },

    link: (target, words = target.name) => `<a class="rw-link${kindClass(target)}" ${part.reach(target)}>${escapeHtml(words)}</a>`,

    chip(target, { name = target.name } = {}) {
      const face = catalog.isArticle(target) ? part.face(target, { small: true, name }) : '',
        mark = target.mark ? `<i>${escapeHtml(target.mark)}</i>` : '';
      return `<a class="rw-chip${kindClass(target)}${face ? ' faced' : ''}"${tint(target)} ${part.reach(target)}>${face}${mark}${escapeHtml(name)}</a>`;
    },

    card(article, { name = article.name, line = lineOf(article), text = article.lede ?? '' } = {}) {
      const face = part.face(article, { name }),
        people = (article.people ?? []).map(who => catalog.of(who)).filter(Boolean);
      return (
        `<article class="rw-card${face ? ' faced' : ''}"${tint(article)}>${face}<div>` +
        `<${LOW}><a ${part.reach(article)}>${escapeHtml(name)}</a></${LOW}>${line ? `<small${line === alsoOf(article) ? ' class="also"' : ''}>${escapeHtml(line)}</small>` : ''}` +
        `${article.tag ? `<em>${escapeHtml(article.tag)}</em>` : ''}${text ? `<p>${part.text(text)}</p>` : ''}` +
        `${people.length ? `<div class="rw-chips">${people.map(who => part.chip(who)).join('')}</div>` : ''}</div>` +
        `${actionButtons(article, action => action.onCard)}</article>`
      );
    },

    story: (article, { name = article.name, text = article.lede ?? '' } = {}) =>
      `<article class="rw-story"${tint(article)}>${part.face(article, { name })}<div>` +
      `<${LOW}><a ${part.reach(article)}>${escapeHtml(name)}</a></${LOW}><p>${part.text(text)}</p></div></article>`,

    group(group) {
      const items = itemsOf(catalog, group),
        draw = { cards: part.card, stories: part.story, chips: part.chip }[group.as ?? 'cards'],
        holder = { cards: 'rw-cards', stories: 'rw-stories', chips: 'rw-chips' }[group.as ?? 'cards'];
      return (
        `<section class="rw-group">${group.name ? `<${UNDER}>${escapeHtml(group.name)}</${UNDER}>` : ''}` +
        `${group.note ? `<p class="rw-note">${escapeHtml(group.note)}</p>` : ''}` +
        `<div class="${holder}">${items.map(({ article, item }) => draw(article, item)).join('')}</div></section>`
      );
    },

    facts(article) {
      const facts = factsOf(article);
      if (!facts.length) return '';
      return `<dl class="rw-facts">${facts.map(([name, value]) => `<div><dt>${escapeHtml(name)}</dt><dd>${part.text(String(value))}</dd></div>`).join('')}</dl>`;
    },

    figure: figure => figure.draw?.(part, catalog) ?? '',

    row({ name, items = [], sentences = [], lines = [], ...figure }) {
      const chips = items
          .map(item => (typeof item === 'string' ? catalog.of(item) : item))
          .filter(Boolean)
          .map(item => part.chip(item)),
        told = sentences.map(tie => sentence(tie)).filter(Boolean);
      const drawing = figure.draw || figure.mount ? part.figure(figure) : '';
      if (!chips.length && !told.length && !lines.length && !drawing) return '';
      const rest = chips.splice(rowLength);
      return (
        `<section class="rw-row"><${LOW}>${escapeHtml(name)}</${LOW}>${drawing && `<div class="rw-figure">${drawing}</div>`}` +
        (chips.length ? `<div class="rw-chips">${chips.join('')}</div>` : '') +
        (rest.length
          ? `<details><summary>${escapeHtml(say.more(rest.length))}</summary><div class="rw-chips">${rest.join('')}</div></details>`
          : '') +
        (told.length ? `<ul class="rw-ties">${told.join('')}</ul>` : '') +
        (lines.length ? `<ul class="rw-lines">${lines.map(line => `<li>${part.text(line)}</li>`).join('')}</ul>` : '') +
        '</section>'
      );
    },

    actions: article => {
      const buttons = actionButtons(article, () => true);
      return buttons && `<div class="rw-actions">${buttons}</div>`;
    },

    article(article) {
      const kind = catalog.kind(article.kind),
        tab = catalog.kind(catalog.tabOf(article)),
        line = lineOf(article),
        sections = catalog.sections(article),
        kicker = article.kicker ?? [kind?.name, article.tag].filter(Boolean).join(' · ');
      const written = [
        ...rows(article).filter(Boolean),
        ...(shows('links', article) ? [{ name: say.links, items: catalog.links(article) }] : []),
        ...(shows('backlinks', article) ? [{ name: say.backlinks, items: catalog.backlinks(article) }] : []),
        ...(shows('sources', article) ? [{ name: say.sources, lines: article.sources ?? [] }] : []),
      ];
      return (
        `<article class="rw-article${kindClass(article)}"${tint(article)}>` +
        `<a class="rw-back" href="${escapeHtml(href(listPath(catalog, tab.id)))}" data-back>${escapeHtml(say.back(tab.plural))}</a>` +
        `<div class="rw-head">${part.face(article, {})}<div><small>${escapeHtml(kicker)}</small><${TITLE} tabindex="-1">${escapeHtml(article.name)}</${TITLE}>` +
        `${line ? `<p>${escapeHtml(line)}</p>` : ''}</div>${part.actions(article)}</div>` +
        (article.lede ? `<p class="rw-lede">${part.text(article.lede)}</p>` : '') +
        (shows('facts', article) ? part.facts(article) : '') +
        sections
          .map(
            ({ title, paras }) =>
              `<section>${title ? `<${UNDER}>${escapeHtml(title)}</${UNDER}>` : ''}${paras.map(para => `<p>${part.text(para)}</p>`).join('')}</section>`,
          )
          .join('') +
        (sections.length || factsOf(article).length ? '' : `<p class="rw-note">${escapeHtml(say.unwritten)}</p>`) +
        written.map(row => part.row(row)).join('') +
        '</article>'
      );
    },
  };
  const part = { ...own, ...parts };

  function actionButtons(article, wanted) {
    return actions
      .map((action, index) =>
        wanted(action) && (action.when?.(article) ?? true)
          ? `<button type="button" class="rw-button" data-action="${index}" data-of="${escapeHtml(article.path)}">${escapeHtml(action.name)}</button>`
          : '',
      )
      .join('');
  }

  function sentence({ from, says, to, source }) {
    const [one, other] = [catalog.of(from), catalog.of(to)];
    if (!one || !other) return '';
    return `<li>${part.chip(one)} ${escapeHtml(says)} ${part.chip(other)}${source ? ` <small>${escapeHtml(source)}</small>` : ''}</li>`;
  }

  return part;
}
