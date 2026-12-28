/**
 * Site page catalog, slugification, inter-page link graph, fast tab-title lookup, and
 * path-to-land resolution for explorable worlds and their static-site generator.
 *
 * ```js
 * const site = createSitePages({
 *   site: 'Haven',
 *   siteTitle: 'Haven, a shore to walk',
 *   siteDesc: 'Ten houses and a quay.',
 *   getEvents: () => [],
 *   getCharacters: () => ({}),
 *   getLocations: () => [{ id: 'mill', name: 'The Old Mill', kind: 'landmark', x: 40, z: -20, desc: 'It grinds for the whole shore.' }],
 *   lands: ['world'],
 *   defaultLand: 'world',
 * });
 * console.log(site.pageTitle('location/the-old-mill')); // 'The Old Mill · Haven'
 * ```
 *
 * Worker-safe: world data, copy, and article helpers enter via parameters.
 * @level page
 * @need a page of its own for every place, scene and person of a world
 * @module
 */

import { placeArticlePath } from '../pages/articles.js';
import { escapeHtml } from '../pages/html-text.js';
import { createSiteAddresses, slugify } from '../pages/site-addresses.js';

/**
 * The card a page of the site shows over its title: the landing page's links to the site's sections, or a page's way back,
 * name, text in its sections and related pages. The static site writes it into each page; an unpublished build, served as it is, has the
 * landing page fill its own (it is the same markup either way).
 *
 * @param {{ path: string, name?: string, section?: { name: string, path: string } | null, desc?: string,
 *   text?: Array<{ title: string | null, paras: string[] }> | null,
 *   heading?: string, links: Array<{ label: string, items: Array<{ path: string, name: string }>,
 *   groups?: Array<{ name: string, items: Array<{ path: string, name: string }> }> }> }} page A page of `sitePages()`. Links with `groups` are
 *   written group by group, each under a heading of its own.
 * @param {{ base: string, siteName: string }} options `base`: the site's path, ending in `/`.
 * @returns {string} The `<section id="t-route">` element's HTML.
 */
export function pageCard(page, { base, siteName }) {
  const link = ({ path, name }) => `<a href="${base}${path ? path + '/' : ''}">${escapeHtml(name)}</a>`;
  const row = items => items.map(link).join(' · ');
  const links = page.links
    .map(({ label, items, groups }) =>
      groups
        ? `<div class="tt-groups">${groups.map(({ name, items: own }) => `<h2>${escapeHtml(name)}</h2> <p>${row(own)}</p>`).join(' ')}</div>`
        : `<p><b>${escapeHtml(label)}</b> ${row(items)}</p>`,
    )
    .join('');
  if (!page.path) return `<section id="t-route" class="tt-card tt-index"><nav aria-label="Pages">${links}</nav></section>`;
  const way = [{ path: '', name: siteName }, ...(page.section ? [page.section] : [])].map(link).join(' · ');
  // a space between the parts: a page may run them on in one line
  const text = (page.text ?? [{ title: null, paras: [page.desc] }])
    .flatMap(({ title, paras }) => [
      ...(title ? [`<h2>${escapeHtml(title)}</h2>`] : []),
      ...paras.map(para => `<p>${escapeHtml(para)}</p>`),
    ])
    .join(' ');
  return (
    `<section id="t-route" class="tt-card"><span>${way}</span><h1>${escapeHtml(page.heading ?? page.name)}</h1><div class="tt-text">${text}</div>` +
    (links ? `<nav aria-label="Related pages">${links}</nav>` : '') +
    '</section>'
  );
}

const hasPage = character => !!character?.name && typeof character.desc === 'string'; // a text still to be fetched (held-back.js) is an empty one

function uniqueByPath(items) {
  const seen = new Set();
  return items.filter(({ path }) => !seen.has(path) && seen.add(path));
}

// How many of its section's other entries an entry's page leads to: those beside it in the list, which the section's own page has whole.
// All of them on every page would drown the entry's own words.
const BESIDE = 12;
const besideIn = (items, at) => {
  const from = Math.max(0, Math.min(at - BESIDE / 2, items.length - BESIDE - 1));
  return items.slice(from, from + BESIDE + 1);
};

const NAMED = 'Named here';
// The longest title a search result shows whole, on a desk.
const TITLE_LETTERS = 65;
const capital = text => text.charAt(0).toUpperCase() + text.slice(1);
const tellsOfOne = page => ['term', 'scene', 'place', 'person'].includes(page.kind);

function groupBy(items, keyOf) {
  const groups = new Map();
  for (const item of items) {
    const key = keyOf(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return [...groups.values()].filter(group => group.length > 1);
}

// Pages of one name (a god among the people and in the glossary) lead to each other: first among the pages an article names,
// so that the card grows by no line, else on a line of their own.
function linkNamesakes(pages) {
  for (const namesakes of groupBy(pages.filter(tellsOfOne), page => slugify(page.name)))
    for (const page of namesakes) {
      const others = namesakes
        .filter(other => other !== page)
        .map(({ path, name, section }) => ({ path, name: `${name} (${section.name})` }));
      const named = page.links.find(({ label }) => label === NAMED);
      if (named) named.items = uniqueByPath([...others, ...named.items]);
      else page.links.push({ label: 'Also', items: others });
    }
}

// Pages that tell the very same (a place and the glossary's entry of it, the soldiers of one troop) name one address among them
// to be found: a place's or a person's own, before the glossary's. Two pages of one name tell the same when their articles do, whatever
// line stands over each (a god among the people and in the glossary).
function nameOneOfSame(pages) {
  const told = pages.filter(tellsOfOne),
    articleOf = ({ text }) => (text ?? []).filter(({ title }) => title);
  const nameOne = same => {
    const main = same.find(({ kind }) => kind !== 'term') ?? same[0];
    for (const page of same) if (page !== main) page.canonical = main.path;
  };
  groupBy(told, page => JSON.stringify([page.desc, page.text])).forEach(nameOne);
  const left = told.filter(page => !page.canonical && articleOf(page).length);
  groupBy(left, page => JSON.stringify([slugify(page.name), articleOf(page)])).forEach(nameOne);
  // whoever named a page that names another itself names that one
  const byPath = new Map(told.map(page => [page.path, page]));
  for (const page of told) while (byPath.get(page.canonical)?.canonical) page.canonical = byPath.get(page.canonical).canonical;
}

/**
 * Creates the page-list, link-graph, title-map, and space/path-to-land helpers for a world.
 *
 * @param {object} options
 * @param {string} options.site Short site name appended to page titles (`"<Name> · <site>"`).
 * @param {Record<string, string>} [options.titles={}] Whole titles, by the page's path (`{ map: 'Map of the coast' }`).
 * @param {Record<string, string>} [options.kindTitles={}] What follows a page's name in place of `site`, by the page's kind (`index`,
 *   `section`, `term`, `scene`, `place` or `person`): pages of one name are told apart (`{ person: 'Coastland character' }`).
 * @param {Record<string, string>} [options.names={}] What a list is called in links, by its path (`{ wiki: 'Encyclopaedia' }`): `events`, `map`
 *   and `wiki` are 'Events', 'Map' and 'People' when left out.
 * @param {Record<string, string>} [options.headings={}] The heading of a page where it says more than its name, by its path.
 * @param {{ scene?: (scene: object) => string, place?: (place: object) => string, person?: (character: object) => string }} [options.groupOf={}]
 *   Under which heading a scene, a place (a location or a vision) and a person stand in the list of all: a volume, a country, a company. A
 *   kind without it is listed in one row.
 * @param {Array<{ path: string, name: string }>} [options.explore=[]] Pages the landing page's Explore line leads to beside the lists.
 * @param {string} options.siteTitle Title of the root landing page.
 * @param {string | (() => string)} options.siteDesc Description of the root landing page (or getter).
 * @param {string | (() => string)} [options.eventsDesc=''] Description of the `/events` index page.
 * @param {string | (() => string)} [options.mapDesc=''] Description of the `/map` index page.
 * @param {string} [options.settingsDesc='Adjust the world’s display, sound and quality.'] Description of `/settings`.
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
 * @param {() => import('./wiki-catalog.js').WikiCatalog | null} [options.getCatalog] The wiki's articles (`createWikiCatalog`): a
 *   page is written with the text of the article at its address, and with links to what that names. It is asked when a page is written.
 * @param {(character: object) => string} [options.personName] A person's title: their `name`, unless it tells apart two of one name.
 * @param {number} [options.nearbyLimit=8] Maximum number of nearby-place links per location page.
 * @param {Array<{ path: string, name: string, desc?: string | (() => string) }>} [options.sections=[]] More sections of the
 *   site a world adds after Events, Map and People (a graph of its knowledge, a timeline): each joins the landing page's
 *   Explore line, and is a page of its own with its title and description.
 * @param {object} [options.where] The rest is what `createSiteAddresses` takes: `lands`, `setHosts`, `fallbackHost`, `defaultLand`,
 *   `outsideOf` and `movedScenes`.
 * @returns {import('../pages/site-addresses.js').SiteAddresses & {
 *   placeOf: (key: string) => object | undefined, sceneWhere: (ev: object) => { path: string, name: string } | false | undefined,
 *   sitePages: (includeArticles?: boolean) => Array<object>, homePage: () => object,
 *   titleMap: () => Map<string, string>, pageTitle: (path: string) => string }}
 */
export function createSitePages({
  site,
  titles = {},
  kindTitles = {},
  names = {},
  headings = {},
  groupOf = {},
  explore = [],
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
  getCatalog = () => null,
  personName = ({ name }) => name,
  nearbyLimit = 8,
  sections = [],
  ...where
}) {
  const addresses = createSiteAddresses({
    getEvents,
    getLocations,
    getVisions,
    getAtlasPlaces,
    personName,
    readingKinds: sections.map(({ path }) => path),
    ...where,
  });
  const { slug, visionName, scenePath, placePath, visionPath, personPath } = addresses;
  // A long name keeps the site's own after it if there is room, else it stands alone.
  function titleOf({ path, name, kind }) {
    if (titles[path]) return titles[path];
    const fits = [kindTitles[kind] ?? site, site].map(after => `${name} · ${after}`).find(title => title.length <= TITLE_LETTERS);
    return fits ?? name;
  }
  const listName = path => names[path] ?? { events: 'Events', map: 'Map', wiki: 'People' }[path];
  // The links of a list, each address once, in the order given, and by group where the world names one.
  function listed(label, entries, group) {
    const items = uniqueByPath(entries.map(({ item }) => item));
    if (!group) return { label, items };
    const groups = new Map(),
      left = new Set(items);
    for (const { item, of } of entries) {
      if (!left.has(item)) continue;
      const name = group(of) || label;
      if (!groups.has(name)) groups.set(name, { name, items: [] });
      groups.get(name).items.push(item);
    }
    return { label, items, groups: [...groups.values()] };
  }
  const readText = v => (typeof v === 'function' ? v() : v);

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
    return { path: personPath(c), name: personName(c) };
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
    const items = [...['events', 'map', 'wiki'].map(path => ({ path, name: listName(path) })), ...sections, ...explore];
    return {
      path: '',
      title: siteTitle,
      desc: readText(siteDesc),
      links: [{ label: 'Explore', items: items.map(({ path, name }) => ({ path, name })) }],
    };
  }

  function sitePages(includeArticles = true) {
    const scenes = orderedEvents();
    const characters = getCharacters();
    const locations = getLocations();
    const visions = getVisions();
    const wiki = getWiki();
    const people = Object.entries(characters).filter(([, c]) => hasPage(c));
    const places = [
      ...visions.map(v => ({ item: { path: visionPath(v.id), name: visionName(v.id) }, of: v })),
      ...locations.filter(l => l.name && l.desc).map(l => ({ item: { path: placePath(l), name: l.name }, of: l })),
    ];
    const pages = [homePage()];
    // The article a page is written with: its text in sections, and the pages it names (a place by its own page).
    const catalog = includeArticles ? getCatalog() : null;
    const readArticle = path => {
      const article = catalog?.find(path);
      const items = article ? catalog.links(article).map(({ place, path: to, name }) => ({ path: place?.path ?? to, name })) : [];
      const isMore = !!article && catalog.sections(article).length > 0; // a lede alone says no more than the page's description
      return { text: isMore ? catalog.plain(article) : null, named: { label: NAMED, items } };
    };
    // `section`: the list a page stands in, with the list's own page
    const add = (kind, section, path, name, desc, links = [], text = null) =>
      pages.push({
        path,
        name,
        ...(headings[path] && { heading: headings[path] }),
        kind,
        section,
        title: titleOf({ path, name, kind }),
        desc,
        text,
        links: links
          .map(group => ({ ...group, items: uniqueByPath(group.items).filter(item => item.path !== path) }))
          .filter(g => g.items.length),
      });
    const inWiki = { name: 'Wiki', path: 'wiki' },
      inScenes = { name: 'Scenes', path: 'events' },
      inPlaces = { name: 'Places', path: 'map' },
      inPeople = { name: 'People', path: 'wiki' };

    const sceneItems = scenes.map(ev => ({ item: sceneLink(ev), of: ev })),
      personItems = people.map(([id, person]) => ({ item: personLink(id), of: person }));
    add('index', null, 'events', listName('events'), readText(eventsDesc), [listed('Scenes', sceneItems, groupOf.scene)]);
    add('index', null, 'map', listName('map'), readText(mapDesc), [listed('Places', places, groupOf.place)]);
    add('index', null, 'wiki', listName('wiki'), getPeopleIntro(), [
      { label: 'Wiki', items: wiki.map(w => ({ path: 'wiki/' + w.id, name: w.title })) },
      listed('People', personItems, groupOf.person),
    ]);
    for (const section of sections) add('index', null, section.path, section.name, readText(section.desc ?? ''));
    add('index', null, 'settings', 'Settings', settingsDesc);
    add('index', null, 'controls', 'Controls', controlsDesc);

    for (const section of wiki) {
      const terms = section.terms.map(([term]) => ({ path: `wiki/${section.id}/${slug(term)}`, name: term }));
      const inSection = { name: section.title, path: 'wiki/' + section.id };
      add('section', inWiki, inSection.path, section.title, section.intro, [{ label: section.title, items: terms }]);
      for (const [at, [term, text]] of section.terms.entries()) {
        const path = `wiki/${section.id}/${slug(term)}`;
        const { text: written, named } = readArticle(path);
        add('term', inSection, path, term, text, [named, { label: section.title, items: [inSection, ...besideIn(terms, at)] }], written);
      }
    }

    for (const [i, scene] of scenes.entries()) {
      const where = sceneWhere(scene);
      add(
        'scene',
        inScenes,
        scenePath(scene),
        scene.title,
        `${scene.where}. ${scene.narration?.[0] ?? ''}`.trim(),
        [
          { label: 'Where', items: where ? [where] : [] },
          { label: 'Who', items: castOf(scene).map(personLink) },
          { label: 'Before and after', items: [scenes[i - 1], scenes[i + 1]].filter(Boolean).map(sceneLink) },
        ],
        scene.narration?.length ? [{ title: null, paras: scene.narration }] : null,
      );
    }

    // what every place page asks of all scenes, people and places, looked up once: a book adds hundreds of each
    const grouped = (list, keysOf) => {
      const groups = new Map();
      for (const item of list)
        for (const key of new Set(keysOf(item))) {
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push(item);
        }
      return groups;
    };
    const scenesIn = grouped(scenes, ev => [ev.space]);
    const scenesAt = grouped(scenes, ev => [ev.at && placeOf(ev.at)]);
    const peopleAt = grouped(people, ([, c]) => homesOf(c));
    const placedIn = grouped(
      locations.filter(o => o.name && o.desc && placeAt(o)).map(o => ({ o, at: placeAt(o) })),
      ({ o }) => [o.space],
    );

    const nearby = loc => {
      const at = placeAt(loc);
      return (placedIn.get(loc.space) ?? [])
        .filter(({ o }) => o !== loc)
        .map(({ o, at: there }) => ({
          o,
          d: (o.at === loc.at || o.id === loc.at || o.at === loc.id ? 0 : 1e6) + (at ? Math.hypot(there.x - at.x, there.z - at.z) : 0),
        }))
        .sort((p, q) => p.d - q.d)
        .slice(0, nearbyLimit)
        .map(({ o }) => ({ path: placePath(o), name: o.name }));
    };

    const atPlace = (here = [], loc = null) => [
      { label: 'Scenes here', items: here.map(sceneLink) },
      {
        label: 'People here',
        items: [...here.flatMap(castOf).map(personLink), ...(peopleAt.get(loc) ?? []).map(([id]) => personLink(id))],
      },
      { label: 'Nearby', items: loc ? nearby(loc) : [] },
    ];

    // A place page reads like a term's: its article's text, and the pages the article names.
    const placePage = (path, name, desc, links) => {
      const { text, named } = readArticle(placeArticlePath(path));
      add('place', inPlaces, path, name, desc, [...links, named], text);
    };

    for (const v of visions) placePage(visionPath(v.id), visionName(v.id), v.desc, atPlace(scenesIn.get(v.id)));

    for (const loc of locations) {
      if (loc.name && loc.desc) placePage(placePath(loc), loc.name, loc.desc, atPlace(scenesAt.get(loc), loc));
    }

    for (const [id, person] of people) {
      const seen = scenes.filter(e => e.who.includes(id));
      const { text, named } = readArticle(personPath(person));
      add(
        'person',
        inPeople,
        personPath(person),
        personName(person),
        capital(
          person.role && !person.desc.toLowerCase().includes(person.role.toLowerCase()) ? `${person.role}. ${person.desc}` : person.desc,
        ),
        [
          { label: 'Seen in', items: seen.map(sceneLink) },
          {
            label: 'Found at',
            items: [...homesOf(person), ...seen.map(sceneWhere).filter(Boolean)].map(l =>
              l.path ? l : { path: placePath(l), name: l.name },
            ),
          },
          named,
        ],
        text,
      );
    }

    const published = uniqueByPath(pages);
    linkNamesakes(published);
    if (includeArticles) nameOneOfSame(published); // without the texts all would seem the same
    return published;
  }

  function titleMap() {
    const titles = new Map([['', siteTitle]]);
    const add = (kind, path, name) => titles.has(path) || titles.set(path, titleOf({ path, name, kind }));
    for (const path of ['events', 'map', 'wiki']) add('index', path, listName(path));
    for (const section of sections) add('index', section.path, section.name);
    add('index', 'controls', 'Controls');
    add('index', 'settings', 'Settings');
    for (const w of getWiki()) {
      add('section', 'wiki/' + w.id, w.title);
      for (const [term] of w.terms) add('term', `wiki/${w.id}/${slug(term)}`, term);
    }
    for (const ev of orderedEvents()) add('scene', scenePath(ev), ev.title);
    for (const v of getVisions()) add('place', visionPath(v.id), visionName(v.id));
    for (const l of getLocations()) if (l.name && l.desc) add('place', placePath(l), l.name);
    // a place's article, read in the encyclopedia, has its place's title
    for (const v of getVisions()) add('place', placeArticlePath(visionPath(v.id)), visionName(v.id));
    for (const l of getLocations()) if (l.name && l.desc) add('place', placeArticlePath(placePath(l)), l.name);
    for (const c of Object.values(getCharacters())) if (hasPage(c)) add('person', personPath(c), personName(c));
    return titles;
  }

  let cachedTitles = null;
  function pageTitle(path) {
    cachedTitles ??= titleMap();
    return cachedTitles.get(path) ?? siteTitle;
  }

  return { ...addresses, placeOf, sceneWhere, sitePages, homePage, titleMap, pageTitle };
}
