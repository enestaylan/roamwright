/**
 * HTML renderer for person, glossary-term and place encyclopedia pages with interactive `[[link]]`
 * buttons, faction accent colours, portrait chips, scene cross-references, and a place's way there.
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
 * @param {string} [options.placesLabel='Places'] Back-button label and default kicker of a place's page.
 * @param {(entry: object) => string} [options.getPlaceKicker] A place page's kicker (its kind, where it lies).
 * @param {(entry: object) => Array<{ n: number, title: string }>} [options.getScenesAt] The scenes played at a place.
 * @param {string} [options.scenesHereLabel='Scenes here'] Footer heading of a place's scenes.
 * @param {(entry: object) => Array<{ kind: string, name: string, id?: string }>} [options.entryLinks] What a place's article
 *   names (`createArticleCatalog`'s `entryLinks`), shown under it as one row: a person as a portrait chip.
 * @param {string} [options.namedHereLabel='Named here'] Footer heading of what a place's article names.
 * @param {string} [options.travelLabel='Go there'] A place page's button that travels to the place (`data-travel` holds the
 *   place's own address, `entry.path`).
 * @param {(entry: object) => boolean} [options.hasMapSpot] True when a place can be shown on the world's map (a button with
 *   `data-map` holding the place's address).
 * @param {string} [options.mapLabel='Show on the map'] That button's label.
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
  placesLabel = 'Places',
  getPlaceKicker = () => placesLabel,
  getScenesAt = () => [],
  scenesHereLabel = 'Scenes here',
  entryLinks = () => [],
  namedHereLabel = 'Named here',
  travelLabel = 'Go there',
  hasMapSpot = () => false,
  mapLabel = 'Show on the map',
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

  const sceneButton = ev => `<button class="wscene" data-scene="${ev.n}"><i>${formatSceneMark(ev)}</i>${escapeHtml(ev.title)}</button>`;
  const footer = (label, items) => (items.length ? `<footer><b>${label}</b><div class="prow">${items.join('')}</div></footer>` : '');
  // What a place's article names, one button each: a person with a page as their chip, anything else by its name.
  const namedButton = target =>
    target.kind === 'person' && target.id && getCharacters()[target.id]
      ? renderPersonChip(target.id)
      : `<button class="wnamed k-${target.kind}" data-go="${escapeHtml(target.name)}">${escapeHtml(target.name)}</button>`;

  // The kicker, the line under the name and the way back: a person's, a term's or a place's.
  function headOf(entry, character, faction) {
    if (entry.kind === 'person') return { kicker: getSubtitle(character, faction.label), line: character.role, back: peopleLabel };
    if (entry.kind === 'place') return { kicker: getPlaceKicker(entry), line: '', back: placesLabel };
    return {
      kicker: entry.section.title + (entry.book ? ' · ' + bookTitles[entry.book] : ''),
      line: entry.also ? alsoPrefix + entry.also : '',
      back: entry.section.title,
    };
  }

  function renderEntryPage(entry) {
    const characters = getCharacters();
    const factions = getFactions();
    const character = entry.kind !== 'place' && entry.id && characters[entry.id];
    const faction = character && factions[character.faction];
    const { kicker, line, back } = headOf(entry, character, faction);
    const face = character ? renderPortrait(entry.id, character.name) : '';
    const place = entry.kind === 'place';
    const acts = place
      ? `<span class="wacts"><button class="btn sm" data-travel="${escapeHtml(entry.path)}">${travelLabel}</button>${
          hasMapSpot(entry) ? `<button class="btn sm" data-map="${escapeHtml(entry.path)}">${mapLabel}</button>` : ''
        }</span>`
      : character && hasWorldActor(entry.id)
        ? `<button class="btn sm" data-find="${entry.id}">${findLabel}</button>`
        : '';

    let html = `<article class="wpage${place ? ' wplace' : ''}"${faction ? ` style="--c:${faction.color}"` : ''}>
    <button class="wback" data-back>‹ ${escapeHtml(back)}</button>
    <div class="whead">${face}<div><small>${escapeHtml(kicker)}</small><h3>${escapeHtml(entry.name)}</h3>${line ? `<p>${escapeHtml(line)}</p>` : ''}</div>${acts}</div>
    <p class="wlede">${renderParagraph(entry.lede)}</p>`;

    for (const section of entry.sections) {
      html += `<section>${section.title ? `<h4>${escapeHtml(section.title)}</h4>` : ''}${section.paras.map(p => `<p>${renderParagraph(p)}</p>`).join('')}</section>`;
    }
    if (!entry.sections.length) html += `<p class="wsoon">${emptyNotice}</p>`;

    if (place) {
      html += footer(scenesHereLabel, getScenesAt(entry).map(sceneButton));
      html += footer(namedHereLabel, entryLinks(entry).map(namedButton));
      return html + '</article>';
    }
    const ids = entry.kind === 'person' ? idsOf(entry.name) : [];
    const scenes = getEvents().filter(ev => ids.some(id => ev.who.includes(id)));
    const who = entry.kind === 'term' ? entry.who.filter(id => characters[id] && id !== entry.id) : [];
    html += footer(seenInLabel, scenes.map(sceneButton));
    html += footer(peopleLabel, who.map(renderPersonChip));
    return html + '</article>';
  }

  return { renderParagraph, renderPersonChip, renderEntryPage };
}
