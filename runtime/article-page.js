/**
 * HTML renderer for person and glossary-term encyclopedia pages with interactive `[[link]]`
 * buttons, faction accent colours, portrait chips, and scene cross-references.
 * Worker-safe: produces plain HTML strings with no DOM or Three.js dependencies.
 * @module
 */

import { ARTICLE_LINK } from './articles.js';

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

/**
 * Escapes `&`, `<`, `>`, and `"` for safe HTML text and double-quoted attribute insertion.
 *
 * @param {unknown} text Value coerced to string and escaped.
 * @returns {string}
 */
export function escapeHtml(text) {
  return String(text).replace(/[&<>"]/g, ch => HTML_ESCAPES[ch]);
}

/**
 * Renders a paragraph with resolved `[[Target]]` / `[[Target|Shown]]` tokens turned into
 * `<button class="wlink k-<kind>" data-go="...">` elements; unresolved names remain plain text.
 *
 * @param {string} text Raw paragraph text.
 * @param {(name: string) => ({ kind: string } | null | undefined)} resolveLink Link target resolver.
 * @returns {string}
 */
export function renderArticleParagraph(text, resolveLink) {
  return escapeHtml(text).replace(ARTICLE_LINK, (_m, name, shown) => {
    const target = resolveLink(name);
    return target ? `<button class="wlink k-${target.kind}" data-go="${escapeHtml(name)}">${shown ?? name}</button>` : (shown ?? name);
  });
}

/**
 * Creates an HTML article-page renderer for entries returned by `createArticleCatalog`.
 *
 * @param {object} options
 * @param {(name: string) => ({ kind: string } | null | undefined)} options.resolveLink Resolves `[[link]]` targets.
 * @param {() => Record<string, { name: string, faction: string, role?: string, race?: string }>} options.getCharacters
 *   Returns the world's character definitions keyed by id.
 * @param {() => Record<string, { label: string, color: string }>} options.getFactions
 *   Returns the faction styles keyed by faction id.
 * @param {() => Array<{ n: number, title: string, who: string[] }>} [options.getEvents]
 *   Returns the world's scene/event list for "Seen in" footers.
 * @param {Record<string | number, string>} [options.bookTitles={}] Maps optional `entry.book` keys to display titles.
 * @param {(character: object, factionLabel: string) => string} [options.getSubtitle] Formats a person's header kicker.
 * @param {(id: string, name: string, small?: number) => string} [options.renderPortrait] Returns portrait HTML (small=1 for chips).
 * @param {(id: string) => boolean} [options.hasWorldActor] True when a character can be located in the 3D world ("Find" button).
 * @param {(ev: object) => string} [options.formatSceneMark] Formats a scene badge label.
 * @param {string} [options.peopleLabel='People'] Back-button and footer heading label for people.
 * @param {string} [options.alsoPrefix='Also called '] Prefix shown before alternate names on term pages.
 * @param {string} [options.seenInLabel='Seen in'] Footer heading label for scenes featuring a person.
 * @param {string} [options.findLabel='Find'] Button label for locating a character in the world.
 * @param {string} [options.emptyNotice='A longer article is still being written.'] Fallback notice when an entry has no sections.
 * @returns {{ renderParagraph: (text: string) => string, renderPersonChip: (id: string) => string, renderEntryPage: (entry: object) => string }}
 */
export function createArticlePageRenderer({
  resolveLink,
  getCharacters,
  getFactions,
  getEvents = () => [],
  bookTitles = {},
  getSubtitle = (character, label) => [character.race, label].filter(Boolean).join(' · '),
  renderPortrait = () => '',
  hasWorldActor = () => false,
  formatSceneMark = ev => String(ev.n ?? ''),
  peopleLabel = 'People',
  alsoPrefix = 'Also called ',
  seenInLabel = 'Seen in',
  findLabel = 'Find',
  emptyNotice = 'A longer article is still being written.',
}) {
  const renderParagraph = text => renderArticleParagraph(text, resolveLink);

  function renderPersonChip(id) {
    const characters = getCharacters();
    const factions = getFactions();
    const character = characters[id];
    return `<button data-actor="${id}" style="--c:${factions[character.faction].color}">${renderPortrait(id, character.name, 1)}${escapeHtml(character.name)}</button>`;
  }

  function idsOf(name) {
    const characters = getCharacters();
    return Object.keys(characters).filter(id => characters[id].name === name);
  }

  function renderEntryPage(entry) {
    const characters = getCharacters();
    const factions = getFactions();
    const character = entry.id && characters[entry.id];
    const faction = character && factions[character.faction];
    const kicker =
      entry.kind === 'person'
        ? getSubtitle(character, faction.label)
        : entry.section.title + (entry.book ? ' · ' + bookTitles[entry.book] : '');
    const line = entry.kind === 'person' ? character.role : entry.also ? alsoPrefix + entry.also : '';
    const face = character ? renderPortrait(entry.id, character.name) : '';
    const find = character && hasWorldActor(entry.id) ? `<button class="btn sm" data-find="${entry.id}">${findLabel}</button>` : '';
    const back = entry.kind === 'person' ? peopleLabel : entry.section.title;

    let html = `<article class="wpage"${faction ? ` style="--c:${faction.color}"` : ''}>
    <button class="wback" data-back>‹ ${escapeHtml(back)}</button>
    <div class="whead">${face}<div><small>${escapeHtml(kicker)}</small><h3>${escapeHtml(entry.name)}</h3>${line ? `<p>${escapeHtml(line)}</p>` : ''}</div>${find}</div>
    <p class="wlede">${renderParagraph(entry.lede)}</p>`;

    for (const section of entry.sections) {
      html += `<section>${section.title ? `<h4>${escapeHtml(section.title)}</h4>` : ''}${section.paras.map(p => `<p>${renderParagraph(p)}</p>`).join('')}</section>`;
    }
    if (!entry.sections.length) html += `<p class="wsoon">${emptyNotice}</p>`;

    const ids = entry.kind === 'person' ? idsOf(entry.name) : [];
    const scenes = getEvents().filter(ev => ids.some(id => ev.who.includes(id)));
    const who = entry.kind === 'term' ? entry.who.filter(id => characters[id] && id !== entry.id) : [];

    if (scenes.length) {
      html += `<footer><b>${seenInLabel}</b><div class="prow">${scenes.map(ev => `<button class="wscene" data-scene="${ev.n}"><i>${formatSceneMark(ev)}</i>${escapeHtml(ev.title)}</button>`).join('')}</div></footer>`;
    }
    if (who.length) {
      html += `<footer><b>${peopleLabel}</b><div class="prow">${who.map(renderPersonChip).join('')}</div></footer>`;
    }
    return html + '</article>';
  }

  return { renderParagraph, renderPersonChip, renderEntryPage };
}
