/**
 * What stands on the page of a world: the edges of the view (`world-edges.js`: the column of buttons, the compass, the name of the place, the
 * quality, the numbers), its map, its search, its settings and its controls, each the engine's own unless its author says otherwise, all shut
 * until the visitor is in.
 *
 * ```js
 * const page = createWorldPage({ name: 'The valley', camera, places, roads, homes, spaces, visitor, land, sky, quality });
 * page.show(); // the visitor is in
 * page.update(1 / 60, sky.env.day); // each frame, and how light the day is
 * ```
 *
 * Every part takes `false` for none, an object for the engine's own by those options, or a function that makes another from what the engine's
 * own would have been given.
 *
 * @level page
 * @need a page with map, search, settings and controls, all at once
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { checkWholeRows } from '../../runtime/kinds/check-rows.js';
import { checkOptions, partOf } from '../../runtime/kinds/check-options.js';
import { PAGE_KEYS, TOUCH_CONTROLS, WALK_AND_FLY_KEYS, createControlsPanel, createKeyGuide } from '../../runtime/pages/key-guide.js';
import { hasOnlyFingers } from '../../runtime/device/device.js';
import { PAGE_BASE_CSS } from '../../runtime/pages/page-base.js';
import { createKeyTable } from '../../runtime/pages/key-table.js';
import { pressButtons } from '../../runtime/pages/page-buttons.js';
import { createStepBack } from '../../runtime/pages/step-back.js';
import { addTabIcon } from '../../runtime/pages/tab-icon.js';
import { addPageStyle } from '../../runtime/pages/page-theme.js';
import { hudButtons } from '../../runtime/visitor/hud-buttons.js';
import { createSettings, daySettings, qualitySetting } from '../../runtime/pages/settings-panel.js';
import { createWorldSearch } from '../../runtime/search/world-search-page.js';
import { kindEntries } from '../../runtime/search/world-search.js';
import { createWorldWiki } from '../../runtime/wiki/world-wiki.js';
import { ROAD_WIDTH } from './world-land.js';
import { PLACE_FIELDS, PLACE_KINDS } from '../maps/place-kinds.js';
import { createWorldMap } from '../maps/world-map.js';
import { joinWorldEdges, layWorldEdges } from './world-edges.js';
import { knownPlaces } from './world-places.js';
import { PAGE_PARTS, WORLD_PARTS } from './world-parts.js';

/**
 * A canvas that fills the page, for a world whose page has none.
 *
 * @param {Document} doc The page.
 * @param {string} name What it is called to one who hears the page read.
 * @returns {HTMLCanvasElement}
 */
export function newCanvas(doc, name) {
  const canvas = doc.createElement('canvas');
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', name);
  doc.body.append(canvas);
  return canvas;
}

/**
 * Lays the ground of the page, before anything stands on it: no scrolling, the safe edges, the world's canvas from edge to edge.
 *
 * @param {Document} doc
 */
export function layPageGround(doc) {
  addPageStyle(doc, 'pg-style', PAGE_BASE_CSS);
  addTabIcon(doc);
}

const NEAREST_REACH = 90, // metres from the middle of the small map to its rim, at the least and at the most
  FARTHEST_REACH = 400;

/** The words of the page that no part of it has by itself. */
export const PAGE_WORDS = Object.freeze({
  map: 'Map',
  numbers: PAGE_KEYS.numbers[1],
  sound: 'Sound',
  road: 'Road',
  film: 'Film',
  person: 'Person',
  people: 'People',
  house: 'House',
  machine: 'Machine',
  wiki: 'Wiki',
});

/**
 * @param {object} options
 * @param {string} options.name The world's name.
 * @param {object} options.spaces A `createSpaces`.
 * @param {object | null} [options.visitor=null] A `createWalkAndFly`; without one the search needs a `travel` of its own to be there.
 * @param {((to: { name: string, x: number, z: number }) => void) | null} [options.arrive] Takes the visitor to what was found or picked, for the search, the map and the wiki; the visitor's own `arrive` unless given.
 * @param {{ groundAt: Function, seaLevel: number | null, size: number, map?: object }} options.land What `createWorldLand` gave; `map` goes over what `makeMapLand` is told.
 * @param {object[]} [options.places=[]] Rows of {@link rendering/maps/place-kinds!PLACE_FIELDS | PLACE_FIELDS}.
 * @param {{ line: number[][], name?: string }[]} [options.roads=[]]
 * @param {object[]} [options.homes=[]] What `planHomes` gave.
 * @param {object[]} [options.people=[]] Rows of `PERSON_FIELDS`: the search finds those who have a name.
 * @param {{ name: string, also?: string[], x: number, z: number }[]} [options.machines=[]] What `standWorldMachines` gave as `machines`: the search finds them.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds, where a page has more than one world: the search
 *   finds the houses and the people of each kind told with a `title`.
 * @param {object | null} [options.sky=null] A `createWorldSky`: the settings then have the hour.
 * @param {object | null} [options.quality=null] A `createWorldQuality`: the settings then have the picture.
 * @param {object | null} [options.sound=null] A `createWorldSound`: the settings then have the sound.
 * @param {object | null} [options.films=null] A `createWorldFilms`: the search then finds them.
 * @param {() => ({ isIn: () => boolean, leave: () => boolean } | null | undefined)} [options.indoors] The buildings one walks into (`standWorldPremises`): with nothing over the world,
 *   Esc and the button that then stands on the page take the visitor out of the one they are in.
 * @param {import('three').PerspectiveCamera} options.camera The visitor's: the compass turns with it.
 * @param {string} [options.id='world'] Under which the browser keeps what the visitor set.
 * @param {boolean | object | Function} [options.map] For `createWorldMap`.
 * @param {object | null} [options.title=null] The title that stands over it (`createWorldTitle`): the search opens over that too, and what is found there
 *   is gone to once the page is shown.
 * @param {boolean | object | Function} [options.search] For `createWorldSearch`; its `entries` are found besides the places.
 * @param {(at: { x: number, z: number }) => void} [options.foresee] Told where the visitor may go to in a moment, as the search and the map have it.
 * @param {object | Function} [options.wiki] For `createWorldWiki`: `kinds` and `articles`, and what else `createWiki` takes. None unless given.
 * @param {boolean | object | Function} [options.settings] For `createSettings`; its `rows` stand under the engine's own.
 * @param {boolean | object | Function} [options.controls] For `createControlsPanel`.
 * @param {boolean | object | Function} [options.guide] For `createKeyGuide`: the keys told in a corner, for those who have them.
 * @param {boolean | object | Function} [options.buttons] For `hudButtons`, the column at the left; a function gives its rows.
 * @param {ReturnType<typeof import('./world-stage.js').standOnStage> | null} [options.stage=null] The page on any device: the column then has full screen, and
 *   the map reads its pointers on a page that a phone has turned.
 * @param {{ measureMemory?: () => object, workerCount?: () => number }} [options.numbers={}] What the box of numbers tells besides the frames.
 * @param {Array<[string, string]>} [options.keys=[]] Keys of the world's own, told with the others.
 * @param {Array<[string, string]>} [options.touches=[]] What a finger does in this world besides walking and looking.
 * @param {Partial<typeof PAGE_WORDS>} [options.words]
 * @param {object} [options.host=globalThis] The browser's window.
 * @param {HTMLElement} [options.mount]
 * @returns {object} `element`, hidden until `show()`; `edges`, what stands round the view (`joinWorldEdges`), with `at(id)`, which finds a part of it; `keys`, all that are
 *   told, line by line; `map`, `search`, `settings`, `controls`, `guide` and `buttons`, the column, null where there is none; `mouseFreed()` for a mouse the browser gave back, which counts as Esc; `press(event)`, which says whether a key was the page's;
 *   `readOut(reading)` for the frame loop's `onReadout`; `update(seconds)`; `dispose()`.
 * @throws {TypeError} In one line, for a place or a part that is wrong.
 */
export function createWorldPage({
  name,
  spaces,
  visitor = null,
  foresee = null,
  arrive = visitor?.arrive ? to => visitor.arrive(to) : null,
  land,
  places = [],
  roads = [],
  homes = [],
  people = [],
  machines = [],
  kinds,
  sky = null,
  quality = null,
  sound = null,
  films = null,
  indoors = () => null,
  camera,
  stage = null,
  title = null,
  numbers = {},
  id = 'world',
  keys = [],
  touches = [],
  words = {},
  host = globalThis,
  mount = host.document.body,
  ...parts
}) {
  checkOptions('createWorldPage', parts, PAGE_PARTS);
  checkWholeRows('createWorldPage', 'places', places, PLACE_FIELDS);
  const doc = host.document,
    say = { ...PAGE_WORDS, ...words },
    element = doc.createElement('div'),
    onPage = { host, mount: element },
    mayOpen = () => !element.hidden && !films?.isPlaying() && !wiki?.isOpen?.(),
    own = (part, make) => partOf('createWorldPage', part, parts[part], make, WORLD_PARTS[part].options),
    more = (part, list) => parts[part]?.[list] ?? [], // an author's rows stand beside the engine's, not in their stead
    known = knownPlaces({ places, roads, road: say.road }),
    whoIsKnown = people.filter(person => person.name).map(({ name: called, x, z }) => ({ name: called, kind: say.person, x, z })),
    // each kind of the world's own that stands somewhere, found by its title and led to one after another
    standing = (family, kind, rows, word) =>
      kindEntries(family, {
        kinds,
        kind,
        spotsOf: called => rows.filter(row => row[word] === called).map(({ x, z }) => ({ x, z })),
      }).filter(({ spots }) => spots.length);
  let isShown = false;
  element.hidden = true;
  mount.append(element);

  const rows = [
    ...(quality?.chooseQuality ? [qualitySetting(quality, { tell: text => edges.say(text) })] : []),
    ...(sky?.setHour
      ? daySettings({
          get: () => sky.getHour() / 24,
          set: hour => sky.setHour(hour * 24),
          isPassing: sky.isPassing,
          pass: sky.letPass,
        })
      : []),
    ...(sound?.mute ? [{ id: 'sound', name: say.sound, kind: 'switch', get: () => !sound.muted, set: on => sound.mute(!on) }] : []),
    ...more('settings', 'rows'),
  ];
  const goes = parts.wiki || films || arrive || parts.search?.travel || typeof parts.search === 'function', // else nothing found could be gone to
    hasSettings = parts.settings !== false && (rows.length > 0 || typeof parts.settings === 'function'),
    there = {
      map: parts.map !== false,
      search: !!goes && parts.search !== false,
      wiki: !!parts.wiki,
      settings: hasSettings,
      time: !!sky?.turnTo,
      fly: !!visitor,
      metrics: true,
      full: !!stage,
      sound: !!sound?.mute,
      controls: parts.controls !== false,
    },
    column = own('buttons', hudButtons)?.({ has: Object.keys(there).filter(each => there[each]) }) ?? null,
    laid = layWorldEdges({ doc, mount: element, buttons: (column ?? []).map(({ press: _press, ...row }) => row) }),
    { at } = laid;
  if (!there.map || parts.map?.mini === false) {
    at('minimap').hidden = true;
    laid.element.style.setProperty('--hd-map', '0px');
  }
  const wiki =
    (parts.wiki &&
      own(
        'wiki',
        createWorldWiki,
      )?.({
        ...{ site: name, host, mayOpen },
        places: [...known, ...whoIsKnown],
        ...(arrive && { travel: arrive }),
        ...(parts.map !== false && { showOnMap: place => (map.open(), map.show(place)) }),
      })) ||
    null;
  const map =
    own(
      'map',
      createWorldMap,
    )?.({
      ...onPage,
      ...{ mayOpen, foresee, paintsLater: true },
      ...(parts.map?.mini === undefined && { mini: at('minimap') }),
      ...(stage && { stage: stage.view }),
      land: {
        name,
        streets: roads.map(road => ({ ...road, width: road.width ?? ROAD_WIDTH })),
        houses: homes,
        ...extentOf(roads, homes),
        ground: land.groundAt,
        size: land.size,
        x0: -land.size / 2,
        z0: -land.size / 2,
        ...(land.seaLevel !== null && { waterLevel: land.seaLevel }),
        ...land.map,
      },
      spaces,
      visitor,
      ...(arrive && { travel: arrive }),
      places: known,
      ...(wiki?.has && { read: place => void wiki.open(place.name), hasArticle: place => wiki.has(place.name) }),
    }) ?? null;

  const kindNames = new Map((parts.wiki?.kinds ?? []).map(kind => [kind.id, kind.name]));
  const entries = [
    ...known.map(({ kind, what, line: _line, ...place }) => findable({ ...place, kind: what ?? PLACE_KINDS[kind] })),
    ...whoIsKnown,
    ...standing('house', say.house, homes, 'form'),
    ...standing('people', say.people, people, 'kind'),
    // a crane is looked for whoever made its kind: each by its own name
    ...machines.map(({ name: called, also = [], x, z }) => ({ name: called, aliases: also, kind: say.machine, x, z })),
    ...(films?.films ?? []).map(film => ({ name: film.name, kind: say.film, x: film.x, z: film.z })),
    ...(wiki?.articles ?? []).map(({ name: called, also, kind, place }) => ({
      ...{ name: called, aliases: also ?? [], kind: `${say.wiki}: ${kindNames.get(kind)}`, isArticle: true },
      ...{ x: place?.x ?? 0, z: place?.z ?? 0 },
    })),
    ...more('search', 'entries').map(findable),
  ];
  // Whatever is found is gone to: an article is opened, a film played, a place arrived at, by the author's own way where there is one.
  function travel(to, way = arrive ?? (() => {})) {
    if (to.entry.isArticle) return void wiki.open(to.name) ?? false;
    return films && to.entry.kind === say.film ? void films.play(to.name) : way(to);
  }
  // What was found while the title still stood is gone to when the visitor is in.
  let cameIn;
  const isIn = new Promise(resolve => (cameIn = resolve)),
    onArrival = async to => {
      if (!isShown) await isIn;
      return travel(to, parts.search?.travel);
    };
  const search =
    (there.search &&
      own('search', given => createWorldSearch({ ...given, entries, travel: onArrival }))?.({
        ...onPage,
        mayOpen: () => mayOpen() || !!title?.over(),
        over: () => title?.over() ?? null,
        onClose: () => title?.searchClosed(),
        entries,
        visitor,
        button: at('b-search') ?? false,
        travel: to => travel(to),
        foresee,
      })) ||
    null;
  title?.joinSearch(search);

  const settings =
    hasSettings && own('settings', given => createSettings({ ...given, rows }))?.({ ...onPage, mayOpen, key: 'KeyO', world: id, rows });

  const told = [
      ...(visitor ? WALK_AND_FLY_KEYS : []),
      ...keys,
      ...(wiki ? [PAGE_KEYS.wiki] : []),
      ...(map ? [PAGE_KEYS.map] : []),
      ...(search ? [PAGE_KEYS.search] : []),
      ...(settings ? [PAGE_KEYS.settings] : []),
      ['F3', say.numbers],
    ],
    controls =
      own(
        'controls',
        createControlsPanel,
      )?.({ ...onPage, mayOpen, controls: hasOnlyFingers(host) ? [...TOUCH_CONTROLS, ...touches] : told }) ?? null,
    guide = own('guide', createKeyGuide)?.({ doc, root: at('keys'), corner: false, keys: told }) ?? null,
    edges = joinWorldEdges(laid, {
      ...{ spaces, camera, places: known, visitor, sky, quality, sound, frame: stage?.frame ?? null, host },
      ...numbers,
    }),
    all = { wiki, map, search, settings: settings || null, controls, guide, buttons: column ? { element: at('btns') } : null };

  // ── What the keys and the buttons do ──
  const opened = () => [search, map, settings, controls, wiki].find(panel => panel?.isOpen?.()),
    isOver = () => !!opened(),
    leave = () => !!indoors()?.leave(),
    // what Esc puts away, the topmost first, and then the building
    back = createStepBack({
      steps: [() => isOver() && (opened().close(), true), byKey => byKey && leave()],
      isFreeing: () => !element.hidden && !isOver() && !films?.isPlaying(),
      host,
    }),
    turnDay = () => void edges.day?.toggle(),
    fly = () => void edges.fly?.toggle(),
    keysOfPage = createKeyTable({
      now: () => (element.hidden ? 'title' : isOver() ? 'panel' : 'world'),
      rows: [
        { key: 'F3', does: edges.numbers.toggle },
        ...(edges.day ? [{ key: 'KeyN', in: 'world panel', does: turnDay }] : []),
        ...(edges.fly ? [{ key: 'KeyF', in: 'world', does: fly }] : []),
        { key: 'Escape', in: 'world panel', does: () => back.step() },
      ],
    }),
    // what is switched (the day, the flight, the numbers, the sound, the whole screen) hears its own
    presses = {
      'b-map': () => map.toggle(),
      'b-wiki': () => wiki.open(),
      'b-settings': () => settings.toggle(),
      'b-controls': () => controls.toggle(),
      'b-leave': leave,
    };
  pressButtons(at, {
    ...presses,
    ...Object.fromEntries((column ?? []).filter(({ press }) => press).map(({ id: row, press }) => [row, press])),
    ...(settings && { quality: presses['b-settings'] }),
  });
  if (visitor?.touch) laid.element.append(...visitor.touch);
  if (!hasOnlyFingers(host)) edges.numbers.toggle();
  const heard = event => void keysOfPage.press(event);
  if (!visitor) host.addEventListener('keydown', heard); // else the visitor's controls ask `press` first

  return {
    element,
    keys: told,
    edges: { ...edges, at },
    ...all,
    press: keysOfPage.press,
    mouseFreed: back.mouseFreed,
    readOut(reading) {
      if (quality) edges.tellQuality(quality.getName());
      edges.readOut(reading);
    },
    show() {
      element.hidden = laid.element.hidden = false;
      if (!isShown) wiki?.openAddress?.();
      isShown = true;
      cameIn();
    },
    hide() {
      element.hidden = true;
    },
    update(seconds, day = 1) {
      if (element.hidden) return;
      edges.update(seconds);
      at('b-leave').hidden = !indoors()?.isIn();
      map?.setDay?.(day);
      map?.update?.(seconds);
    },
    dispose() {
      for (const part of Object.values(all)) part?.dispose?.();
      edges.dispose();
      host.removeEventListener('keydown', heard);
      element.remove();
    },
  };
}

// A place whose name is in another language is found by what the page calls it as well.
const findable = ({ called, ...entry }) => (called ? { ...entry, aliases: [called, ...(entry.aliases ?? [])] } : entry);

// The middle of what is built, and how far the small map shows, in metres: it fills most of it, whether that is a street or a town.
function extentOf(roads, homes) {
  const points = [...roads.flatMap(({ line }) => line), ...homes.map(({ x, z }) => [x, z])];
  if (!points.length) return {};
  const [[west, east], [north, south]] = [0, 1].map(axis => {
    const along = points.map(point => point[axis]);
    return [Math.min(...along), Math.max(...along)];
  });
  return {
    reach: clamp(Math.max(east - west, south - north), NEAREST_REACH, FARTHEST_REACH),
    middle: { x: (west + east) / 2, z: (north + south) / 2 },
  };
}
