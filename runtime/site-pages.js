/**
 * Site page catalog, slugification, inter-page link graph, fast tab-title lookup, and
 * path-to-land resolution for explorable worlds and their static-site generator.
 * Worker-safe: world data, copy, and article helpers enter via parameters.
 * @module
 */

import { placeArticlePath } from './articles.js';
import { decodeRouteSegment } from './url-router.js';

/**
 * Converts a display name into a clean lowercase URL slug, stripping diacritics and apostrophes.
 *
 * @param {string} text Display name (e.g. `"Harbour's Edge"` -> `"harbours-edge"`).
 * @returns {string}
 */
export function slugify(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const escapeHtml = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * The card a page of the site shows over its title: the landing page's links to the site's sections, or a page's name,
 * text and related pages. The static site writes it into each page; an unpublished build, served as it is, has the
 * landing page fill its own (it is the same markup either way).
 *
 * @param {{ path: string, name?: string, section?: string, text?: string, desc?: string,
 *   links: Array<{ label: string, items: Array<{ path: string, name: string }> }> }} page A page of `sitePages()`.
 * @param {{ base: string, siteName: string }} options `base`: the site's path, ending in `/`.
 * @returns {string} The `<section id="t-route">` element's HTML.
 */
export function pageCard(page, { base, siteName }) {
  const links = page.links
    .map(
      g =>
        `<p><b>${escapeHtml(g.label)}</b> ${g.items.map(i => `<a href="${base}${i.path ? i.path + '/' : ''}">${escapeHtml(i.name)}</a>`).join(' · ')}</p>`,
    )
    .join('');
  if (!page.path) return `<section id="t-route" class="t-index"><nav aria-label="Pages">${links}</nav></section>`;
  return (
    `<section id="t-route"><span>${escapeHtml(page.section ?? siteName)}</span><h1>${escapeHtml(page.name)}</h1><p>${escapeHtml(page.text ?? page.desc)}</p>` +
    (links ? `<nav aria-label="Related pages">${links}</nav>` : '') +
    '</section>'
  );
}

const hasPage = character => !!(character?.name && character.desc);
const uniqueByPath = items => items.filter((item, index) => items.findIndex(other => other.path === item.path) === index);

/**
 * Creates the page-list, link-graph, title-map, and space/path-to-land helpers for a world.
 *
 * @param {object} options
 * @param {string} options.site Short site name appended to page titles (`"<Name> · <site>"`).
 * @param {string} options.siteTitle Title of the root landing page.
 * @param {string | (() => string)} options.siteDesc Description of the root landing page (or getter).
 * @param {string | (() => string)} [options.eventsDesc=''] Description of the `/events` index page.
 * @param {string | (() => string)} [options.mapDesc=''] Description of the `/map` index page.
 * @param {string} [options.settingsDesc='Adjust display, sound and quality.'] Description of `/settings`.
 * @param {string} [options.controlsDesc='How to move, fly and interact with the world.'] Description of `/controls`.
 * @param {() => Array<object>} options.getEvents Returns all world scenes/events.
 * @param {() => string[]} [options.getEventOrder] Returns ordered scene ids (defaults to `getEvents()` order).
 * @param {() => Record<string, object>} options.getCharacters Returns character definitions keyed by id.
 * @param {() => Array<object>} options.getLocations Returns named locations in flyable lands and spaces.
 * @param {() => Record<string, { x: number, z: number }>} [options.getPlaces] Returns world anchor coordinates by key.
 * @param {() => Array<object>} [options.getVisions] Returns standalone non-flyable spaces/visions.
 * @param {() => Array<object>} [options.getAtlasPlaces] Returns atlas entries used to name standalone spaces.
 * @param {() => Array<{ id: string, title: string, intro: string, terms: Array<[string, string, object?]> }>} [options.getWiki]
 *   Returns glossary sections and term tuples.
 * @param {() => string} [options.getPeopleIntro] Returns introductory copy for the People/Wiki index page.
 * @param {(path: string) => object | null} [options.findEntry] Optional lazy article lookup (for full page text/links).
 * @param {(entry: object) => Array<{ path: string, name: string }>} [options.entryLinks] Extracts outgoing links from an article.
 * @param {(entry: object) => string} [options.entryText] Flattens an article to plain text.
 * @param {string[]} [options.lands=['world']] Ordered list of flyable land ids.
 * @param {Record<string, string>} [options.setHosts={}] Maps standalone space ids to their host land id.
 * @param {(space: string) => string} [options.fallbackHost] Resolves unmapped space ids to a host land id.
 * @param {string} [options.defaultLand='world'] Fallback land when a route names no specific land.
 * @param {number} [options.nearbyLimit=8] Maximum number of nearby-place links per location page.
 * @param {Array<{ path: string, name: string, desc?: string | (() => string) }>} [options.sections=[]] More sections of the
 *   site a world adds after Events, Map and People (a graph of its knowledge, a timeline): each joins the landing page's
 *   Explore line, and is a page of its own with its title and description.
 * @returns {{ slug: (s: string) => string, visionName: (id: string) => string,
 *   scenePath: (ev: object) => string, placePath: (loc: object) => string,
 *   visionPath: (id: string) => string, personPath: (c: object) => string,
 *   placeOf: (key: string) => object | undefined, sceneWhere: (ev: object) => { path: string, name: string } | false | undefined,
 *   sitePages: (includeArticles?: boolean) => Array<object>, homePage: () => object,
 *   landOfSpace: (space: string) => string, landOfPath: (path: string) => string,
 *   titleMap: () => Map<string, string>, pageTitle: (path: string) => string }}
 */
export function createSitePages({
  site,
  siteTitle,
  siteDesc,
  eventsDesc = '',
  mapDesc = '',
  settingsDesc = 'Adjust the world’s display, sound and quality.',
  controlsDesc = 'How to move, fly and interact with the world.',
  getEvents,
  getEventOrder = null,
  getCharacters,
  getLocations,
  getPlaces = () => ({}),
  getVisions = () => [],
  getAtlasPlaces = () => [],
  getWiki = () => [],
  getPeopleIntro = () => '',
  findEntry = null,
  entryLinks = () => [],
  entryText = () => '',
  lands = ['world'],
  setHosts = {},
  fallbackHost = () => lands[0] ?? 'world',
  defaultLand = lands[0] ?? 'world',
  nearbyLimit = 8,
  sections = [],
}) {
  const slug = slugify;
  const readText = v => (typeof v === 'function' ? v() : v);

  function visionName(id) {
    return getAtlasPlaces().find(p => p.vision === id)?.n ?? getVisions().find(v => v.id === id)?.title ?? id;
  }

  const scenePath = ev => 'scene/' + slug(ev.title);
  const placePath = loc => 'location/' + slug(loc.name);
  const visionPath = id => 'location/' + slug(visionName(id));
  const personPath = c => 'person/' + slug(c.name);

  function orderedEvents() {
    const events = getEvents();
    if (!getEventOrder) return events;
    return getEventOrder()
      .map(id => events.find(e => e.id === id))
      .filter(Boolean);
  }

  function placeOf(key) {
    if (!key) return undefined;
    const root = key.split('.')[0];
    const locations = getLocations();
    // An offset landmark can share its town's anchor; prefer the place at the anchor itself.
    return locations.find(l => l.desc && (l.id === root || (l.at === key && !l.off))) ?? locations.find(l => l.desc && l.at === key);
  }

  function sceneWhere(ev) {
    if (!ev.at) return getVisions().some(v => v.id === ev.space) && { path: visionPath(ev.space), name: visionName(ev.space) };
    const loc = placeOf(ev.at);
    return loc && { path: placePath(loc), name: loc.name };
  }

  function castOf(ev) {
    const chars = getCharacters();
    return ev.who.filter(id => hasPage(chars[id]));
  }

  function personLink(id) {
    const c = getCharacters()[id];
    return { path: personPath(c), name: c.name };
  }

  const sceneLink = ev => ({ path: scenePath(ev), name: ev.title });

  function homesOf(character) {
    const list = Array.isArray(character.home) ? character.home : character.home ? [character.home] : [];
    return list.map(h => placeOf(h.at)).filter(Boolean);
  }

  function placeAt(loc) {
    const anchor = getPlaces()[loc.at];
    return anchor && { x: anchor.x + (loc.off?.[0] ?? 0), z: anchor.z + (loc.off?.[1] ?? 0) };
  }

  // the landing page alone: its links to the site's sections, without reading any other page
  function homePage() {
    const explore = [
      { path: 'events', name: 'Events' },
      { path: 'map', name: 'Map' },
      { path: 'wiki', name: 'People' },
      ...sections.map(({ path, name }) => ({ path, name })),
    ];
    return { path: '', title: siteTitle, desc: readText(siteDesc), links: [{ label: 'Explore', items: explore }] };
  }

  function sitePages(includeArticles = true) {
    const scenes = orderedEvents();
    const characters = getCharacters();
    const locations = getLocations();
    const visions = getVisions();
    const wiki = getWiki();
    const people = Object.entries(characters).filter(([, c]) => hasPage(c));
    const places = [
      ...visions.map(v => ({ path: visionPath(v.id), name: visionName(v.id) })),
      ...locations.filter(l => l.name && l.desc).map(l => ({ path: placePath(l), name: l.name })),
    ];
    const pages = [homePage()];
    const add = (section, path, name, desc, links = [], text = null) =>
      pages.push({ path, name, section, title: `${name} · ${site}`, desc, text, links: links.filter(g => g.items.length) });

    add(null, 'events', 'Events', readText(eventsDesc), [{ label: 'Scenes', items: scenes.map(sceneLink) }]);
    add(null, 'map', 'Map', readText(mapDesc), [{ label: 'Places', items: places }]);
    add(null, 'wiki', 'People', getPeopleIntro(), [
      { label: 'Wiki', items: wiki.map(w => ({ path: 'wiki/' + w.id, name: w.title })) },
      { label: 'People', items: people.map(([id]) => personLink(id)) },
    ]);
    for (const section of sections) add(null, section.path, section.name, readText(section.desc ?? ''));
    add(null, 'settings', 'Settings', settingsDesc);
    add(null, 'controls', 'Controls', controlsDesc);

    for (const w of wiki) {
      const terms = w.terms.map(([term]) => ({ path: `wiki/${w.id}/${slug(term)}`, name: term }));
      add('Wiki', 'wiki/' + w.id, w.title, w.intro, [{ label: w.title, items: terms }]);
      for (const [term, text] of w.terms) {
        const path = `wiki/${w.id}/${slug(term)}`;
        const entry = includeArticles && findEntry ? findEntry(path) : null;
        add(
          w.title,
          path,
          term,
          text,
          [
            { label: 'Named here', items: entry ? entryLinks(entry) : [] },
            { label: w.title, items: [{ path: 'wiki/' + w.id, name: w.title }, ...terms] },
          ],
          entry ? entryText(entry) : null,
        );
      }
    }

    for (const ev of scenes) {
      const where = sceneWhere(ev);
      add(
        'Scenes',
        scenePath(ev),
        ev.title,
        `${ev.where}. ${ev.narration?.[0] ?? ''}`.trim(),
        [
          { label: 'Where', items: where ? [where] : [] },
          { label: 'Who', items: castOf(ev).map(personLink) },
        ],
        (ev.narration ?? []).join(' '),
      );
    }

    const nearby = loc => {
      const at = placeAt(loc);
      return locations
        .filter(o => o !== loc && o.name && o.desc && placeAt(o) && o.space === loc.space)
        .map(o => ({
          o,
          d:
            (o.at === loc.at || o.id === loc.at || o.at === loc.id ? 0 : 1e6) +
            (at ? Math.hypot(placeAt(o).x - at.x, placeAt(o).z - at.z) : 0),
        }))
        .sort((p, q) => p.d - q.d)
        .slice(0, nearbyLimit)
        .map(({ o }) => ({ path: placePath(o), name: o.name }));
    };

    const atPlace = (match, loc) => [
      { label: 'Scenes here', items: scenes.filter(match).map(sceneLink) },
      {
        label: 'People here',
        items: uniqueByPath([
          ...scenes.filter(match).flatMap(castOf).map(personLink),
          ...(loc ? people.filter(([, c]) => homesOf(c).includes(loc)).map(([id]) => personLink(id)) : []),
        ]),
      },
      { label: 'Nearby', items: loc ? nearby(loc) : [] },
    ];

    // A place page reads like a term's: its article's text, and the pages the article names.
    const placePage = (path, name, desc, links) => {
      const entry = includeArticles && findEntry ? findEntry(path) : null;
      add(
        'Places',
        path,
        name,
        desc,
        [...links, { label: 'Named here', items: entry ? entryLinks(entry) : [] }],
        entry?.sections.length ? entryText(entry) : null,
      );
    };

    for (const v of visions)
      placePage(
        visionPath(v.id),
        visionName(v.id),
        v.desc,
        atPlace(e => e.space === v.id),
      );

    for (const loc of locations) {
      if (loc.name && loc.desc)
        placePage(
          placePath(loc),
          loc.name,
          loc.desc,
          atPlace(e => e.at && placeOf(e.at) === loc, loc),
        );
    }

    for (const [id, c] of people) {
      const seen = scenes.filter(e => e.who.includes(id));
      const entry = includeArticles && findEntry ? findEntry(personPath(c)) : null;
      add(
        'People',
        personPath(c),
        c.name,
        c.role && !c.desc.includes(c.role) ? `${c.role}. ${c.desc}` : c.desc,
        [
          { label: 'Seen in', items: seen.map(sceneLink) },
          {
            label: 'Found at',
            items: uniqueByPath(
              [...homesOf(c), ...seen.map(sceneWhere).filter(Boolean)].map(l => (l.path ? l : { path: placePath(l), name: l.name })),
            ),
          },
          { label: 'Named here', items: entry ? entryLinks(entry) : [] },
        ],
        entry?.sections.length ? entryText(entry) : null,
      );
    }

    const seenPaths = new Set();
    return pages.filter(p => !seenPaths.has(p.path) && seenPaths.add(p.path));
  }

  function landOfSpace(space) {
    return lands.includes(space) ? space : (setHosts[space] ?? fallbackHost(space));
  }

  function landOfPath(path) {
    const [kind, name = ''] = (path || '').split('/').filter(Boolean);
    const id = slug(decodeRouteSegment(name));
    const is = text => text && [id, 'the-' + id].includes(slug(text));
    let land = defaultLand;
    if (kind === 'scene') {
      land = getEvents().find(e => is(e.id) || is(e.title))?.space ?? land;
    } else if (kind === 'location' || kind === 'place') {
      const vision = getVisions().find(v => is(v.id) || is(v.title) || is(visionName(v.id)));
      land = vision?.space ?? vision?.id ?? getLocations().find(l => is(l.id) || is(l.name))?.space ?? land;
    }
    return landOfSpace(land);
  }

  function titleMap() {
    const titles = new Map([['', siteTitle]]);
    const add = (path, name) => titles.has(path) || titles.set(path, `${name} · ${site}`);
    add('events', 'Events');
    add('map', 'Map');
    add('wiki', 'People');
    for (const section of sections) add(section.path, section.name);
    add('controls', 'Controls');
    add('settings', 'Settings');
    for (const w of getWiki()) {
      add('wiki/' + w.id, w.title);
      for (const [term] of w.terms) add(`wiki/${w.id}/${slug(term)}`, term);
    }
    for (const ev of orderedEvents()) add(scenePath(ev), ev.title);
    for (const v of getVisions()) add(visionPath(v.id), visionName(v.id));
    for (const l of getLocations()) if (l.name && l.desc) add(placePath(l), l.name);
    // a place's article, read in the encyclopedia, has its place's title
    for (const v of getVisions()) add(placeArticlePath(visionPath(v.id)), visionName(v.id));
    for (const l of getLocations()) if (l.name && l.desc) add(placeArticlePath(placePath(l)), l.name);
    for (const c of Object.values(getCharacters())) if (hasPage(c)) add(personPath(c), c.name);
    return titles;
  }

  let cachedTitles = null;
  function pageTitle(path) {
    cachedTitles ??= titleMap();
    return cachedTitles.get(path) ?? siteTitle;
  }

  return {
    slug,
    visionName,
    scenePath,
    placePath,
    visionPath,
    personPath,
    placeOf,
    sceneWhere,
    sitePages,
    homePage,
    landOfSpace,
    landOfPath,
    titleMap,
    pageTitle,
  };
}
