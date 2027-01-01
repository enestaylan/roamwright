/**
 * A world's map, whole: the sheet of its land that is dragged, pinched and tapped, a card for whatever was picked with a way there, a
 * legend whose rows are switches, a list of places found by name, and a small round map in the corner that turns with the visitor.
 * A world gives it its land, its places and its visitor.
 *
 * ```js
 * const map = createWorldMap({
 *   land: { name: 'Low Haven', ground: (x, z) => Math.sin(x / 60) * 4 + 3, waterLevel: 0, x0: -300, z0: -300, size: 600 },
 *   places: [{ name: 'The Old Mill', kind: 'landmark', x: 40, z: -20, desc: 'It grinds for the whole shore.' }],
 *   visitor: () => ({ x: 0, z: 0, yaw: 0 }),
 *   travel: ({ x, z }) => console.log('to', x, z),
 * });
 * map.update(seconds); // once a frame
 * ```
 *
 * M opens and shuts it; the arrows move the sheet, + and - zoom, 0 shows all, Space goes to what is picked, Esc closes. `visitor` may be what `createWalkAndFly`
 * gave: then the ways lead there by themselves, in flight.
 *
 * A world of several lands gives an `atlas`, a sheet on which they all lie, as a tab of its own; every rule the map works out by itself
 * can be replaced through `hooks`.
 *
 * @level page
 * @need a map with search, legend, ways to every place and a small one in the corner
 * @cost One sheet of at most 512 x 512 points, painted while loading; the small map eight times a second; the open one each frame.
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { addPageStyle, pageElement } from '../../runtime/pages/page-theme.js';
import { checkOptions } from '../../runtime/kinds/check-options.js';
import { checkRows } from '../../runtime/kinds/check-rows.js';
import { createMapState, showMapLayers } from '../../runtime/maps/map-state.js';
import { leadsThere, pickOfMark, pickOfPlace, wayWords, zoomOn } from '../../runtime/maps/map-picks.js';
import { formatSpotCard, isOnLand } from '../../runtime/maps/map-spot.js';
import { createPanelFrame } from '../../runtime/pages/panel-frame.js';
import { drawMapGlyph } from './map-glyphs.js';
import { MAP_LAND_COLOURS, makeMapLand } from './map-land.js';
import { MAP_LINE_COLOURS, paintLandSheet } from './map-land-sheet.js';
import { bindLegendSwitches, drawLegendGlyphs, firstNames, landSwatches, mapLegendRows, markLegendSwitches } from './map-legend.js';
import { createPlaceList } from './map-list.js';
import { createStageView } from '../../runtime/pages/stage-view.js';
import { createMapPanel } from './map-panel.js';
import { createMapWarmer } from './map-warmer.js';
import { WORLD_MAP_CSS } from './world-map-style.js';
import { PLACE_KINDS } from './place-kinds.js';

/** What the map says, each word to be replaced by a world's own. */
export const WORLD_MAP_WORDS = Object.freeze({
  title: 'Map',
  world: 'The world',
  land: 'This land',
  places: 'Places',
  placesSub: 'Find a place and go there, or see it on the map.',
  legend: 'Legend',
  open: 'Open the map (M)',
  zoomIn: 'Zoom in (+)',
  zoomOut: 'Zoom out (-)',
  zoomFit: 'Show all (0)',
  close: 'Close',
  go: 'Fly here',
  scene: 'Go to this scene',
  goKey: 'Space',
  read: 'Read about it',
  here: 'you are here',
  water: 'Water',
});

/** The legend's rows of a land's sheet; a row whose land has nothing of its kind is left out. */
export const LAND_LEGEND = Object.freeze([
  { id: 'terrain', label: 'Ground', group: 'Land' },
  { id: 'rivers', label: 'Rivers', group: 'Land' },
  { id: 'roads', label: 'Roads', group: 'Land' },
  { id: 'regions', label: 'Countries', group: 'Land' },
  { id: 'cities', label: 'Towns and houses', group: 'Places' },
  { id: 'landmarks', label: 'Landmarks', group: 'Places' },
  { id: 'enter', label: 'You can go inside', group: 'Places' },
  { id: 'player', label: 'You', group: 'Places' },
]);

const KIND_ORDER = Object.keys(PLACE_KINDS); // a town first, then what is named for itself
const NAMED_WHOLE = 40; // a land with no more landmarks has them all named on its whole sheet, where there is room
const KIND_GLYPH = { city: 'cities', landmark: 'landmarks', district: 'regions', region: 'regions' };
const CORNERS = ['top right', 'top left', 'bottom right', 'bottom left']; // where the small map may stand
const ROUND_IT = 1.25; // how much more than a place the open map first shows
const NIGHT_SHEET = 0.45; // how bright the small map is at night, of its brightness by day
const FIT_ICON = 'M2.5 6.5V3.5a1 1 0 0 1 1-1h3M11.5 2.5h3a1 1 0 0 1 1 1v3M15.5 11.5v3a1 1 0 0 1-1 1h-3M6.5 15.5h-3a1 1 0 0 1-1-1v-3';
const KEYS = {
  Equal: 'zoomIn',
  NumpadAdd: 'zoomIn',
  Minus: 'zoomOut',
  NumpadSubtract: 'zoomOut',
  Digit0: 'zoomFit',
  Numpad0: 'zoomFit',
  Space: 'go',
};
const PAN_KEYS = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }, // the way each moves the paper
  PAN_STEP = 0.12; // of the sheet's shorter side, at each press or repeat of a key

// Which rows of the legend a land has something for.
const landHas = (land, places) => ({
  rivers: land.rivers.length > 0,
  roads: land.roads.length > 0 || !!land.streets,
  regions: places.some(place => place.kind === 'region'),
  cities: land.plots.length > 0 || places.some(place => place.kind === 'city' || place.kind === 'district'),
  landmarks: places.some(place => place.kind === 'landmark'),
  enter: places.some(place => place.enter),
});

/** Lays the map's elements into its frame. */
function layMap(doc, frame, say, { atlas, mini, mount, credits }) {
  const make = (tag, given, ...children) => pageElement(doc, tag, given, ...children),
    button = (textContent, given) => make('button', { type: 'button', textContent, ...given }),
    fit = button('', { title: say.zoomFit, 'aria-label': say.zoomFit });
  fit.innerHTML = `<svg viewBox="0 0 18 18" aria-hidden="true"><path d="${FIT_ICON}" /></svg>`;
  const tabs = { world: button(say.world, { hidden: !atlas }), region: button(say.land), places: button(say.places) },
    canvas = make('canvas', { className: 'wm-sheet' }),
    zoom = {
      zoomIn: button('+', { title: say.zoomIn, 'aria-label': say.zoomIn }),
      zoomOut: button('−', { title: say.zoomOut, 'aria-label': say.zoomOut }),
      zoomFit: fit,
    },
    card = {
      close: button('×', { className: 'wm-shut', 'aria-label': say.close }),
      name: make('b'),
      kind: make('small'),
      desc: make('p'),
      go: button(say.go, { className: 'wm-button' }),
      read: button(say.read, { className: 'wm-button wm-quiet', hidden: true }),
    };
  card.root = make(
    'div',
    { className: 'wm-card', hidden: true },
    card.close,
    card.name,
    card.kind,
    card.desc,
    card.go,
    make('kbd', { className: 'wm-key', textContent: say.goKey, 'aria-hidden': 'true' }),
    card.read,
  );
  const box = make('div', { className: 'wm-box' }, canvas, make('div', { className: 'wm-zoom' }, ...Object.values(zoom)), card.root),
    list = make('div', { className: 'wm-list', hidden: true }),
    legends = {
      region: make('div', { className: 'wm-legend', role: 'region', 'aria-label': say.legend }),
      world: make('div', { className: 'wm-legend', role: 'region', 'aria-label': say.legend, hidden: true }),
    };
  const told = credits.map(({ text, url }) =>
    url ? make('a', { textContent: text, href: url, target: '_blank', rel: 'noopener' }) : make('span', { textContent: text }),
  );
  frame.body.append(
    make('div', { className: 'wm-tabs' }, tabs.world, tabs.region, tabs.places),
    make('div', { className: 'wm-body' }, box, list, legends.region, legends.world),
    ...(told.length ? [make('p', { className: 'wm-credits' }, ...told)] : []),
  );
  const isPlaced = mini && !mini.getContext && mini !== true,
    { corner = 'top right', size } = isPlaced ? checkOptions('createWorldMap, mini', mini, ['corner', 'size']) : {};
  if (!CORNERS.includes(corner)) throw new TypeError(`createWorldMap, mini: corner is one of ${CORNERS.join(', ')} (it is ${corner})`);
  let small = mini === true || isPlaced ? null : mini || undefined;
  if (small === null) {
    const beside = corner
      .split(' ')
      .filter(side => side === 'left' || side === 'bottom')
      .map(side => ` wm-${side}`);
    small = make('canvas', {
      className: `wm-mini${beside.join('')}`,
      ...{ tabIndex: 0, title: say.open, role: 'button', 'aria-label': say.open },
    });
    if (size) small.style.setProperty('--wm-mini', `${size}px`);
    mount.append(small);
  }
  return { panel: frame.element, title: frame.title, sub: frame.sub, tabs, canvas, box, list, legends, card, mini: small, ...zoom };
}

const PALE = 170, // of 255: ground this light takes dark names
  DARK_NAMES = { name: '#2c2720', halo: 'rgba(252,249,241,.9)' };
const namesOver = ({ low }) => (low && (low[0] + low[1] + low[2]) / 3 > PALE ? DARK_NAMES : null);

/**
 * Makes a world's map. Call it while the world loads: the land's sheet is painted here, unless it is to be painted later.
 *
 * @param {object} options
 * @param {object} [options.land] The land, as {@link rendering/maps/map-land!makeMapLand | makeMapLand} takes it: its name, its height function
 *   and square of ground, its water, roads, rivers and houses.
 * @param {object} [options.colours] Its colours: of its ground, water and houses, sRGB 0 to 255, over
 *   {@link rendering/maps/map-land!MAP_LAND_COLOURS | MAP_LAND_COLOURS}, and of its rivers and ways, as CSS writes them, over
 *   {@link rendering/maps/map-land-sheet!MAP_LINE_COLOURS | MAP_LINE_COLOURS}. On pale ground the names are dark unless `name` and `halo` say another.
 * @param {object} [options.spaces] The world's `createSpaces`: `land` then needs no height function and no size.
 * @param {{ name: string, x: number, z: number, kind?: string, desc?: string, enter?: boolean, group?: string }[]} [options.places=[]]
 *   `kind` one of {@link rendering/maps/place-kinds!PLACE_KINDS | PLACE_KINDS}, a landmark unless given; `enter` lights it as a door; `group` its heading in the list.
 * @param {object | (() => { x: number, z: number, yaw: number })} [options.visitor] Where the visitor is, or what `createWalkAndFly` gave.
 * @param {(at: { x: number, z: number }) => void} [options.foresee] Told what was picked: the visitor may go there in a moment.
 * @param {(to: { x: number, z: number, name: string, place: object | null }) => void} [options.travel] Takes the visitor there; the visitor's
 *   own `arrive` unless given. Without either, nothing offers a way.
 * @param {(place: object) => void} [options.read] Opens a place's article; without it there is no such button.
 * @param {(place: object) => boolean} [options.hasArticle] Whether a place has one: all have unless told.
 * @param {{ sheet: { w: number, h: number }, paint: Function, legend?: object[], intro?: string, warmRelief?: Function,
 *   warmLetters?: Function }} [options.atlas] The sheet of a world of several lands (`rendering/maps/map-world-sheet.js` paints one): its size in
 *   its own units, its painting `(context, view)`, its legend's rows and a line over them, and what readies it ahead of time.
 * @param {ReadonlyArray<object>} [options.legend=LAND_LEGEND] The rows of a land's legend, `{ id, label, group, note, only }`: `only` the
 *   id of the one land that has it.
 * @param {(land: object) => { heading: string, rows: object[] } | null} [options.legendMore] Rows after them, with their heading; each is
 *   switched on when its land's legend is first written.
 * @param {(land: object, index: number, out: number[]) => number[]} [options.shadeOf] The colour of a baked land's sheet at a point of its
 *   grid: with it the legend shows swatches of the ground.
 * @param {() => object[]} [options.groups] The list's groups (`rendering/maps/map-list.js`), in place of those by `group` or kind.
 * @param {object} [options.listWords] Over `PLACE_LIST_WORDS`.
 * @param {Partial<typeof WORLD_MAP_WORDS>} [options.words] What the map says, in the world's language.
 * @param {object} [options.sheet] More for {@link rendering/maps/map-land-sheet!paintLandSheet | paintLandSheet}: marks, figures, works, the floor one stands on.
 * @param {object} [options.hooks] Rules of `createMapPanel` in place of the map's own (`spot`, `selectionOf`, `go`, `hereLand` ...); `goTo`
 *   and `show` likewise for a row of the list.
 * @param {Function} [options.drawGlyph] Draws a glyph by its name, for a world with some of its own.
 * @param {string} [options.font] The sheets' letters.
 * @param {string|null} [options.key='KeyM'] The key that opens and shuts it, as `KeyboardEvent.code` writes it.
 * @param {boolean | { corner?: 'top right' | 'top left' | 'bottom right' | 'bottom left', size?: number } | HTMLCanvasElement} [options.mini=true] The
 *   small map: made, not made, made in another corner or as wide as so many pixels, or the page's own canvas. The page's style may set its
 *   width (`--wm-mini`) and how far from the page's top or foot it stands (`--wm-mini-top`).
 * @param {{ text: string, url?: string }[]} [options.credits=[]] Whose data the map is made of, told at the foot of the open map, as open data asks.
 * @param {object} [options.frame] A panel of the page's own, in place of `createPanelFrame`'s: `{ element, body, title, sub, isOpen, open,
 *   close }`.
 * @param {() => boolean} [options.mayOpen] Whether the key and the small map open it just now.
 * @param {boolean} [options.paintsLater=false] Whether the land's sheet waits for `paintAhead`, as on a page with more urgent things to do; it is painted at once where the map is drawn before.
 * @param {() => boolean} [options.mayWarm] Whether an atlas may be readied just now.
 * @param {object} [options.state] The map's record (`createMapState`) and `panel` (`createMapPanel`), where other modules share them.
 * @param {object} [options.panel]
 * @param {ReturnType<typeof import('../../runtime/pages/stage-view.js').createStageView>} [options.stage] The page as it is seen, on a phone that turns it on its side.
 * @param {HTMLElement} [options.mount]
 * @param {object} [options.host=globalThis]
 * @returns {{ element: HTMLElement, elements: object, state: object, panel: object, list: object, isOpen: () => boolean, open: () => void,
 *   close: () => void, toggle: () => void, opened: () => void, update: (seconds: number) => void, show: (place: object) => void, setDay: (day: number) => void,
 *   key: (event: KeyboardEvent) => boolean, resized: () => void, dispose: () => void }} `show` picks a place on its sheet; `setDay` tells it how light the day is, 0 to 1; `opened` is called
 *   by a page that opens a frame of its own; `paintAhead(breathe)` paints the land's sheet a step at a time, `breathe` waited for between two; `key` works a key pressed while it is open, for a page that hears them itself.
 */
export function createWorldMap({
  land = null,
  colours = {},
  spaces = null,
  places = [],
  visitor = null,
  travel = null,
  foresee = null,
  read = null,
  hasArticle = () => true,
  atlas = null,
  legend = LAND_LEGEND,
  legendMore = () => null,
  shadeOf = null,
  groups = null,
  listWords = {},
  words = {},
  sheet = {},
  hooks = {},
  drawGlyph = drawMapGlyph,
  font,
  key = 'KeyM',
  mini = true,
  credits = [],
  mayOpen = () => true,
  mayWarm = () => true,
  paintsLater = false,
  host = globalThis,
  stage = createStageView(host),
  mount = host.document.body,
  frame = null,
  state = createMapState({ view: atlas ? 'world' : 'region' }),
  panel = createMapPanel({ state, worldSheet: atlas?.sheet, firstView: atlas ? 'world' : 'region', host }),
}) {
  const say = { ...WORLD_MAP_WORDS, ...words },
    doc = host.document;
  checkRows('createWorldMap', 'places', places, { name: 'text', x: 'number', z: 'number', 'kind?': Object.keys(PLACE_KINDS) });
  addPageStyle(doc, 'wm-style', WORLD_MAP_CSS);
  checkRows('createWorldMap', 'credits', credits, { text: 'text', 'url?': 'text' });
  checkOptions('createWorldMap, colours', colours, [...Object.keys(MAP_LAND_COLOURS), ...Object.keys(MAP_LINE_COLOURS)]);
  if (land) {
    const landmarks = places.filter(({ kind = 'landmark' }) => kind === 'landmark').length,
      known = places.map(place => ({ kind: 'landmark', ...(landmarks <= NAMED_WHOLE && { iso: true }), ...place })); // `iso`: named at every zoom
    state.land = makeMapLand(land, { places: known, spaces, colours, host });
    if (!paintsLater) void state.land.base;
  }
  const where = typeof visitor === 'function' ? visitor : () => visitor?.where() ?? null,
    leads = travel ?? (visitor?.arrive ? to => visitor.arrive(to) : null),
    ownFrame = frame === null;
  frame ??= createPanelFrame({
    title: say.title,
    size: 'wide',
    tabbed: true,
    key,
    mayOpen,
    onOpen: () => opened(),
    closeLabel: say.close,
    host,
    mount,
  });
  const elements = layMap(doc, frame, say, { atlas, mini, mount, credits });

  // What the sheet of a land asks; its layers and what can be tapped are the record's own.
  const asked = {
    layers: state.layers,
    hits: state.hits,
    drawGlyph,
    font,
    plain: at => at.plain(),
    plots: at => at.plots,
    hereLabel: say.here,
    miniNames: true,
    colours: { ...MAP_LINE_COLOURS, ...namesOver(colours), ...colours },
    ...sheet,
  };
  function paintRegion(context, view) {
    asked.selection = state.sel;
    asked.here = where() !== null && (hooks.isHere?.(view.land) ?? true);
    asked.visitor = where();
    paintLandSheet(context, view, asked);
  }

  // The card's subject: a place of a land.
  const subjectOf = place => pickOfPlace(place, state.land.id, place.what ?? PLACE_KINDS[place.kind]);
  // A visitor at the edge of a small place would have half of the open map empty: it opens on the place while they are near.
  function openOn({ middle, reach, size }) {
    const at = where();
    return middle && (!at || Math.hypot(at.x - middle.x, at.z - middle.z) < reach)
      ? { ...middle, zoom: clamp(size / (reach * 2 * ROUND_IT), 1, zoomOn()) }
      : at;
  }
  function goTo(place, at = place) {
    if (!leads) return;
    frame.close();
    const { name, go, vision, ref = null } = place;
    leads(place.world && !place.spot ? { name, go, vision, place: ref } : { x: at.x, z: at.z, name, place: ref });
  }
  function show(place) {
    panel.showLand(state.land, place);
    panel.select(subjectOf(place));
  }

  let written = ''; // the land whose legend stands there, and whether its ground was there to read
  function regionLegend(at) {
    const mark = at.id + (at.base ? ' built' : '');
    if (mark === written) return;
    written = mark;
    const has = land ? landHas(at, at.locations) : {},
      rows = legend.filter(row => (row.only === undefined || row.only === at.id) && has[row.id] !== false),
      note = row => (row.id === 'rivers' ? firstNames(at.rivers) : row.id === 'roads' ? firstNames(at.roads) : ''),
      ground =
        shadeOf && at.base && at.colors
          ? landSwatches(at, townsAndCountries(at), (k, rgb) => shadeOf(at, k, rgb), { water: say.water })
          : '',
      more = legendMore(at);
    for (const row of more?.rows ?? []) state.layers[row.id] ??= true; // on until the visitor switches it off
    elements.legends.region.innerHTML =
      mapLegendRows(rows, 'button', note, row => (row.id === 'terrain' ? ground : '')) +
      (more ? `<h4>${more.heading}</h4>${mapLegendRows(more.rows, 'button')}` : '');
    drawLegendGlyphs(elements.legends.region, drawGlyph);
    markLegendSwitches(elements.legends.region, state.layers);
  }

  const rules = {
    isOpen: frame.isOpen,
    describe: (view, at) =>
      view === 'places' ? { title: say.places, sub: say.placesSub } : { title: at?.title ?? say.title, sub: at?.sub ?? '' },
    renderList: () => list.render(),
    regionLegend,
    paintRegion,
    paintWorld: atlas?.paint,
    openLand: () => state.land,
    hereLand: () => state.land,
    openAt: openOn,
    visitor: where,
    visitorOnLand: where,
    miniShown: () => where() !== null,
    miniReach: () => asked.floor?.(state.land)?.reach, // in a house, its rooms
    spot: (view, at, x, z) =>
      view !== 'world' && isOnLand(at, x, z)
        ? formatSpotCard({ land: at, x, z, at: { x, z, land: at.id }, namedPlaces: at.locations.filter(isNamedSpot) })
        : null,
    selectionOf(hit) {
      const picked = hit.at ? pickOfMark(hit.at, (x, y) => rules.spot('world', state.land, x, y)) : hit.loc ? subjectOf(hit.loc) : null,
        at = picked?.spot ?? picked;
      if (foresee && Number.isFinite(at?.x) && !picked.world) foresee({ x: at.x, z: at.z }); // its card has the way there
      return picked;
    },
    canGo: picked => leads !== null && (!picked.world || leadsThere(picked)),
    goLabel: picked => wayWords(picked, { go: say.go, fly: say.fly ?? say.go, scene: say.scene }),
    go: picked => goTo(picked, picked.spot ?? picked),
    canRead: picked => read !== null && !!picked.ref && hasArticle(picked.ref),
    read: picked => read(picked.ref),
    drawGlyph,
    font,
    getPoint: stage.pointOf,
    getRect: stage.rectOf,
    ...hooks,
  };
  const warmer = atlas?.warmRelief
    ? createMapWarmer({
        panel,
        mayWarm: () => !frame.isOpen() && mayWarm(),
        warmRelief: atlas.warmRelief,
        warmLetters: atlas.warmLetters ?? (() => {}),
        host,
      })
    : null;
  if (warmer) {
    const { miniShown } = rules;
    rules.miniShown = () => {
      warmer.tend();
      return miniShown();
    };
  }
  panel.attach(elements, rules);

  // The list, by the places' own groups or their kinds.
  const ownGroups = () => {
    const named = new Map();
    for (const place of state.land.locations) {
      const title = place.group ?? `${PLACE_KINDS[place.kind]}s`;
      if (!named.has(title)) named.set(title, []);
      named.get(title).push({
        ...place,
        kind: place.what ?? PLACE_KINDS[place.kind],
        glyph: place.enter ? 'enter' : KIND_GLYPH[place.kind],
        go: leads && say.go,
        shown: true,
        order: KIND_ORDER.indexOf(place.kind),
        ref: place,
      });
    }
    return [...named].map(([title, held]) => ({ title, places: held }));
  };
  const list = createPlaceList({
    element: elements.list,
    groups: groups ?? ownGroups,
    onGo: row => (hooks.goTo ? hooks.goTo(row) : goTo(row)),
    onShow: row => (hooks.show ? hooks.show(row) : show(row.ref)),
    drawGlyph,
    words: listWords,
  });

  showMapLayers(
    state,
    legend.map(row => row.id),
  );
  bindLegendSwitches(elements.legends.region, state.layers);
  if (atlas?.legend) {
    elements.legends.world.innerHTML = `${atlas.intro ? `<p>${atlas.intro}</p>` : ''}${mapLegendRows(atlas.legend, 'div')}`;
    drawLegendGlyphs(elements.legends.world, drawGlyph);
  }
  panel.bind();
  panel.setView(state.view);

  function opened() {
    panel.opened();
  }
  // The keys of the open map; a field being written in keeps its own.
  function onKey(event) {
    const does = KEYS[event.code],
      way = PAN_KEYS[event.code];
    if ((!does && !way) || event.ctrlKey || event.metaKey || event.altKey || event.target?.closest?.('input')) return false;
    if (way) {
      if (state.view === 'places') return false; // the list scrolls by them
      event.preventDefault();
      const step = (PAN_STEP * Math.min(state.w, state.h)) / state.dpr;
      panel.pan(way[0] * step, way[1] * step);
      return true;
    }
    const button = does === 'go' ? elements.card.go : elements[does];
    if (state.view === 'places' || (does === 'go' && (elements.card.root.hidden || button.hidden))) return false;
    event.preventDefault();
    button.click();
    return true;
  }
  const open = () => mayOpen() && frame.open();
  const onMiniKey = event =>
    (event.code === 'Enter' || event.code === 'Space') && (event.preventDefault(), event.stopPropagation(), open());
  let lit = 1; // of the small map: it dims with the day, so that it does not glare at night
  function setDay(day) {
    const to = Math.round(day * 20) / 20;
    if (to === lit || !elements.mini) return;
    lit = to;
    elements.mini.style.filter = `brightness(${NIGHT_SHEET + (1 - NIGHT_SHEET) * to})`;
  }
  const resized = () => (frame.isOpen() ? panel.fit() : warmer?.renew());
  if (ownFrame) {
    frame.element.addEventListener('keydown', onKey);
    host.addEventListener('resize', resized);
  }
  elements.mini?.addEventListener('click', open);
  if (mini === true) elements.mini.addEventListener('keydown', onMiniKey);

  return {
    element: frame.element,
    elements,
    state,
    panel,
    list,
    warmer,
    paintAhead: async breathe => state.land?.paintAhead?.(breathe),
    isOpen: frame.isOpen,
    open: frame.open,
    close: frame.close,
    toggle: () => (frame.isOpen() ? frame.close() : frame.open()),
    opened,
    update: panel.update,
    show,
    setDay,
    key: onKey,
    resized,
    dispose() {
      panel.dispose();
      list.dispose();
      elements.mini?.removeEventListener('click', open);
      if (mini === true) elements.mini.remove();
      if (!ownFrame) return;
      host.removeEventListener('resize', resized);
      frame.dispose();
    },
  };
}

const townsAndCountries = land => land.locations.filter(place => place.kind === 'region' || place.kind === 'city');
const isNamedSpot = place => !place.sight && place.kind !== 'region';
