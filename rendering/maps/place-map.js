/**
 * A small map in an article: the land round a place, or the way of a journey, with what lies there named and linked. It is a picture of the
 * world's own land, painted once by the parts the large map is painted by, and the same stands under it in words.
 *
 * ```js
 * import { createPlaceMap } from 'roamwright/rendering/maps/place-map.js';
 *
 * createPlaceMap({
 *   root: document.body,
 *   land: { ground: (x, z) => Math.sin(x / 60) * 4 + 3, waterLevel: 0, x0: -300, z0: -300, size: 600 },
 *   nodes: [
 *     { id: 'mill', name: 'The Old Mill', place: { x: 40, z: -20 } },
 *     { id: 'inn', name: 'The Inn', place: { x: -30, z: 35 } },
 *   ],
 *   chosen: 'mill', // the place it is of; `links: [{ from: 'inn', to: 'mill' }]` draws a journey
 * });
 * ```
 *
 * In a wiki it is a row under an article, `...placeMapFigure({ land, chosen: article.name })`: every article that has a `place` with `x` and `z`
 * may be on it. Where the world has a large map already, `land: () => map.state.land` shares its sheet. A sheet of the world's own, such as an
 * atlas of several lands, is given as `paint`, with its `bounds` and `whereOf`.
 *
 * @module
 * @level page
 * @need a small map of a place or a journey, in an article
 * @cost One picture, painted when it is shown; the land's sheet of at most 512 x 512 points is made once for all of them.
 */

import { FIGURE_STYLE } from '../../runtime/graph/figure-style.js';
import { journeyHtml } from '../../runtime/graph/timeline-markup.js';
import { escapeHtml } from '../../runtime/pages/html-text.js';
import { isWork, overFrames } from '../../runtime/frames/in-steps.js';
import { WAY_WORDS, nearPlaces, placeOfNode, wayBetween } from '../../runtime/maps/near-places.js';
import { createPageDrawing } from '../../runtime/pages/page-drawing.js';
import { reachPath } from '../../runtime/pages/page-drawing-markup.js';
import { figureOf } from '../../runtime/wiki/wiki-figure.js';
import { makeMapLand } from './map-land.js';
import { paintLandSheet } from './map-land-sheet.js';

const SHAPE = 0.56; // how high it is for its width,
const LOWEST = 230; // but never lower than this, in pixels,
const HIGHEST = 380; // nor higher,
const SCREEN_PART = 0.6; // nor more than this of the screen's shorter side: a phone shows it whole
const SHARPEST = 3; // pixels of the canvas to one of the page
const ROOM = 1.3; // what is shown reaches this much further than what has to be in view
const NEIGHBOURS = 6; // places shown round one,
const EVERYWHERE = 60; // and on a map of the whole land
const FEWEST = 3; // neighbours that are in view, where a land has as many
const CLOSEST = 0.06; // of the land's side: no closer than this from the middle to the nearer edge,
const WIDEST = 0.5; // and no further out
const LONE = 0.2; // for a place with nothing near it
const PRESSED = 34; // pixels across a mark that a press finds, as the stylesheet has it;
const LEAST_PRESSED = 8; // fewer where another mark is near, so that each opens its own page
const WAY = { color: '#ffcf8a', under: 'rgba(30,18,8,.75)', width: 2.6, edge: 2.4, dash: [8, 6] };
const ALL_LAYERS = { terrain: true, rivers: true, roads: true, cities: true, landmarks: true, regions: true, enter: true };

/** The words of a small map, in English; those of its ways are `WAY_WORDS`. */
export const PLACE_MAP_WORDS = Object.freeze({
  map: (/** @type {string} */ name) => (name ? `A map round ${name}` : 'A map of the way'),
  near: 'What lies near',
  stops: 'Stop by stop',
  waiting: 'Drawing the map…',
  failed: 'The map could not be drawn.',
});

/**
 * @typedef {object} PlaceMapOptions
 * @property {{ id: string, name: string, place?: { x: number, z: number, kind?: string } }[]} nodes The places: `place` in metres, x to the
 *   east and z to the south, its `kind` one of the map's (`city`, `landmark`, `district`, `region`), a landmark unless given.
 * @property {string} [chosen] The id or the name of the place it is of, which stands in the middle under a pin.
 * @property {{ from: string, to: string, says?: string, line?: number[][] }[]} [links] The ways of a journey between places, by id or name, in
 *   the order they were gone: they are drawn, and all of them are in view. `line` gives a way its corners `[x, z]`.
 * @property {number} [within] How far it shows from the middle to the nearer edge, in metres; as far as the nearest places unless given.
 * @property {number} [most] How many places are on it beside the chosen one, the nearest first: 6, or 60 of a whole land.
 * @property {(node: object) => { x: number, z: number } | null} [whereOf] Where a node lies on the sheet; its `place` unless given.
 * @property {(node: object) => string} [reach] The attributes of a link to a node: to its `path` unless given.
 * @property {Partial<typeof PLACE_MAP_WORDS & typeof import('../../runtime/maps/near-places.js').WAY_WORDS>} [words]
 */

/**
 * @typedef {object} PlaceMapTold What a painter of the world's own is told, and may tell.
 * @property {{ x: number, z: number, name: string } | null} pick The place in the middle, whose pin the painter draws (`paintMapPick`).
 * @property {{ x: number, y: number, node: object }[]} spots Empty: a painter that marks places by itself puts them here, in pixels of the
 *   canvas, and those can be pressed. Left empty, the nearest places can be.
 */

const nodeBy = (nodes, key) => nodes.find(({ id }) => id === key) ?? nodes.find(({ name }) => name === key);

// The ways of a journey as they lie, `[[x, z], ...]`: those whose two ends have a place
function waysOf({ nodes, links = [], whereOf = placeOfNode }) {
  return links.flatMap(link => {
    const ends = [link.from, link.to].map(key => nodeBy(nodes, key)),
      places = ends.map(node => node && whereOf(node));
    if (!places[0] || !places[1]) return [];
    const [from, to] = places;
    return [{ link, ends, from, to, line: link.line ?? [[from.x, from.z], [to.x, to.z]] }]; // prettier-ignore
  });
}

/**
 * What a small map shows and from where to where: the numbers alone, for a drawing of one's own.
 *
 * @param {PlaceMapOptions & { bounds: { x0: number, z0: number, width: number, depth: number }, width: number, height: number }} options
 *   And: `bounds`, the sheet's edges in metres; `width` and `height`, the picture's size in pixels.
 * @returns {{ x0: number, z0: number, k: number, chosen: object | null, at: { x: number, z: number } | null,
 *   others: { node: object, at: { x: number, z: number } }[], ways: object[] }} `x0` and `z0`: its corner in metres; `k`: pixels to a metre;
 *   `at`: where the chosen place lies; `others`: the places on it beside that one.
 */
export function layOutPlaceMap({ nodes, chosen, links, within, most, whereOf = placeOfNode, bounds, width, height }) {
  const ways = waysOf({ nodes, links, whereOf }),
    it = chosen === undefined ? null : (nodeBy(nodes, chosen) ?? null),
    at = it && whereOf(it),
    side = Math.min(bounds.width, bounds.depth);
  let middle = at,
    others,
    k;
  if (ways.length) {
    const points = ways.flatMap(({ line }) => line),
      [xs, zs] = [0, 1].map(axis => points.map(point => point[axis])),
      spanOf = list => Math.max(2 * CLOSEST * side, (Math.max(...list) - Math.min(...list)) * ROOM),
      middleOf = list => (Math.max(...list) + Math.min(...list)) / 2;
    middle = { x: middleOf(xs), z: middleOf(zs) };
    k = within ? height / 2 / within : Math.min(width / spanOf(xs), height / spanOf(zs));
    others = [...new Set(ways.flatMap(({ ends }) => ends))].filter(node => node !== it).map(node => ({ node, at: whereOf(node) }));
  } else {
    middle ??= { x: bounds.x0 + bounds.width / 2, z: bounds.z0 + bounds.depth / 2 };
    others = nearPlaces({ nodes, at: middle, apart: [it], most: most ?? (at ? NEIGHBOURS : EVERYWHERE), whereOf });
    const far = others[Math.min(at ? FEWEST : Infinity, others.length) - 1]?.distance, // of a whole land, the furthest
      reach = within ?? Math.min(WIDEST * side, Math.max(CLOSEST * side, far ? far * ROOM : LONE * side));
    k = Math.max(height / 2 / reach, width / bounds.width); // it never shows more than there is, from side to side
  }
  // inside the sheet, where that is larger than what is shown
  const corner = (centre, from, whole, shown) =>
    shown >= whole ? from + (whole - shown) / 2 : Math.min(Math.max(centre - shown / 2, from), from + whole - shown);
  return {
    x0: corner(middle.x, bounds.x0, bounds.width, width / k),
    z0: corner(middle.z, bounds.z0, bounds.depth, height / k),
    k,
    chosen: at ? it : null,
    at,
    others,
    ways,
  };
}

/**
 * A small map in words: the nearest places and which way they lie, or a journey stop by stop. It stands under the picture, and by itself on a
 * page a build writes.
 *
 * @param {PlaceMapOptions} options
 * @returns {string} HTML; '' where nothing has a place.
 */
export function placeMapHtml({ nodes, chosen, links, most = NEIGHBOURS, whereOf = placeOfNode, reach = reachPath, words }) {
  const ways = waysOf({ nodes, links, whereOf });
  if (ways.length)
    return journeyHtml({
      ...{ nodes, reach },
      links: ways.map(({ link, ends, from, to }) => ({
        ...{ ...link, from: ends[0].id, to: ends[1].id },
        says: [link.says, wayBetween(from, to, words)].filter(Boolean).join(' · '),
      })),
    });
  const it = chosen === undefined ? null : nodeBy(nodes, chosen),
    at = it && whereOf(it);
  if (!at) return '';
  const row = ({ node, at: there }) => {
    const to = reach(node),
      name = escapeHtml(node.name);
    return `<li>${to ? `<a ${to}>${name}</a>` : name} <small>${escapeHtml(wayBetween(at, there, words))}</small></li>`;
  };
  const near = nearPlaces({ nodes, at, apart: [it], most, whereOf });
  return near.length ? `<ul>${near.map(row).join('')}</ul>` : '';
}

const made = new WeakMap(); // the land with its sheet, by what the world gave: painted once for every small map of it

// The land to paint: one that has its sheet, or one made of what the world says of it
function landOf(given, host) {
  const land = typeof given === 'function' ? given() : given;
  if (!land) throw new Error('createPlaceMap: there is no land to show: give `land`, or `paint` with `bounds`');
  if (land.base) return land;
  if (!made.has(land)) made.set(land, makeMapLand(land, { places: [], host }));
  return made.get(land);
}

const nextFrame = host => new Promise(done => host.requestAnimationFrame(done));

/**
 * Puts a small map in an element.
 *
 * @param {PlaceMapOptions & {
 *   root: HTMLElement,
 *   land?: object | (() => object),
 *   paint?: (context: CanvasRenderingContext2D, view: object, told: PlaceMapTold) => (void | Iterator<unknown> | Promise<unknown>),
 *   bounds?: { x0: number, z0: number, width: number, depth: number },
 *   ready?: () => (Promise<unknown> | null),
 *   sheet?: object,
 *   hasList?: boolean,
 *   theme?: Partial<typeof import('../../runtime/pages/page-theme.js').PAGE_THEME>,
 *   host?: object,
 * }} options And:
 *   `root`, the element;
 *   `land`, the land as `makeMapLand` takes it, or one that has its sheet already, or what gives either;
 *   `paint`, a painter of the world's own in place of the land's sheet, at once, in steps over the frames, or as a promise: the view has its
 *   corner `x0`, `z0`, `k` pixels to a metre, `w`, `h` in pixels and `u` pixels to one of the page; `bounds`, the edges of what it can paint;
 *   `ready`, what has to be here before it can be painted: its promise, or null once it is;
 *   `sheet`, more for `paintLandSheet`: marks, works, glyphs, a font;
 *   `hasList`, whether the same stands under it in words (true);
 *   `theme`, its colours and typefaces; `host`, the window.
 * @returns {import('../../runtime/pages/page-drawing.js').PageDrawing & { painted: () => Promise<void> }} `painted`: when the picture stands.
 */
export function createPlaceMap({ root, land, paint, bounds, ready, sheet = {}, hasList = true, theme, host = globalThis, ...options }) {
  const say = { ...PLACE_MAP_WORDS, ...WAY_WORDS, ...options.words },
    { reach = reachPath } = options,
    title = say.map(nodeBy(options.nodes, options.chosen)?.name ?? '');
  let turn = 0, // of the drawing that is wanted: one that is waited for may be shut or drawn anew meanwhile
    painting = Promise.resolve();

  function paintLand(context, view, { others, chosen, at, ways }) {
    const locations = others.map(({ node, at: there }) => ({
      ...{ name: node.name, x: there.x, z: there.z },
      kind: node.place?.kind ?? 'landmark',
      iso: true, // named, however far out
      enter: node.place?.enter,
    }));
    paintLandSheet(
      context,
      { ...view, land: Object.create(view.land, { locations: { value: locations } }) },
      {
        ...{ layers: ALL_LAYERS, hits: [], plots: place => place.plots, unit: say.unit, ...sheet },
        selection: at && { x: at.x, z: at.z, name: chosen.name },
        paintWorks: (...what) => (sheet.paintWorks?.(...what), drawWays(context, view, ways)),
      },
    );
  }

  async function paintNow(box, width, height, wanted) {
    await ready?.();
    await nextFrame(host); // the article is shown first
    if (wanted !== turn) return;
    const isOwn = !!paint,
      spots = [],
      ground = isOwn ? null : landOf(land, host),
      layout = layOutPlaceMap({
        ...options,
        ...{ width, height, bounds: bounds ?? { x0: ground.x0, z0: ground.z0, width: ground.size, depth: ground.size } },
      }),
      { x0, z0, k, at, chosen, others, ways } = layout,
      u = Math.min(SHARPEST, Math.max(1, host.devicePixelRatio || 1)),
      canvas = box.querySelector('canvas'),
      context = canvas.getContext('2d'),
      view = { ...{ land: ground, x0, z0, k: k * u, u }, w: Math.round(width * u), h: Math.round(height * u) };
    Object.assign(canvas, { width: view.w, height: view.h });
    if (isOwn) {
      const work = paint(context, view, { pick: at && { x: at.x, z: at.z, name: chosen.name }, spots });
      await (isWork(work) ? overFrames(work) : work);
      if (wanted !== turn) return;
      drawWays(context, view, ways);
    } else paintLand(context, view, layout);
    box.querySelector('p').remove();
    // a real link over each place, for the pointer, the keyboard and a screen reader alike
    const drawn = spots.length
      ? spots.map(({ node, x, y }) => ({ node, x: x / u, y: y / u }))
      : others.map(({ node, at: there }) => ({ node, x: (there.x - x0) * k, y: (there.z - z0) * k }));
    const links = drawn
      .map(spot => ({ ...spot, to: reach(spot.node) }))
      .filter(({ to, x, y }) => to && x >= 0 && y >= 0 && x <= width && y <= height)
      .map(({ node, to, x, y }, i, all) => {
        const name = escapeHtml(node.name),
          room = Math.min(...all.filter((_, other) => other !== i).map(other => Math.hypot(other.x - x, other.y - y))),
          size = room < PRESSED ? `;--size:${Math.max(LEAST_PRESSED, Math.floor(room))}px` : '';
        return `<a ${to} style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px${size}" aria-label="${name}" title="${name}"></a>`;
      });
    box.insertAdjacentHTML('beforeend', links.join(''));
  }

  const words = hasList ? placeMapHtml(options) : '',
    drawing = createPageDrawing({
      ...{ root, theme, host, style: FIGURE_STYLE },
      draw: width =>
        `<div class="rwf-map" style="height:${heightFor(width, host)}px"><canvas role="img" aria-label="${escapeHtml(title)}"></canvas>` +
        `<p>${escapeHtml(say.waiting)}</p></div>`,
      more: words ? { name: options.links ? say.stops : say.near, html: words } : null,
      onDraw(element, width) {
        const box = element.querySelector('.rwf-map'),
          wanted = ++turn;
        painting = paintNow(box, width, heightFor(width, host), wanted).catch(error => {
          if (wanted !== turn) return;
          box.querySelector('p').textContent = say.failed;
          host.console?.error(error);
        });
      },
    });
  return {
    ...drawing,
    painted: () => painting,
    destroy() {
      turn++;
      drawing.destroy();
    },
  };
}

function heightFor(width, { innerWidth = Infinity, innerHeight = Infinity }) {
  const highest = Math.min(HIGHEST, Math.max(LOWEST, SCREEN_PART * Math.min(innerWidth, innerHeight)));
  return Math.round(Math.min(highest, Math.max(LOWEST, width * SHAPE)));
}

// The ways of a journey: a broken pale line over a dark one
function drawWays(context, { x0, z0, k, u }, ways) {
  if (!ways.length) return;
  context.save();
  context.beginPath();
  for (const { line } of ways) line.forEach(([x, z], i) => context[i ? 'lineTo' : 'moveTo']((x - x0) * k, (z - z0) * k));
  context.lineCap = context.lineJoin = 'round';
  context.strokeStyle = WAY.under;
  context.lineWidth = (WAY.width + WAY.edge) * u;
  context.stroke();
  context.setLineDash(WAY.dash.map(length => length * u));
  context.strokeStyle = WAY.color;
  context.lineWidth = WAY.width * u;
  context.stroke();
  context.restore();
}

/**
 * A small map as a part of a wiki: `placeMapFigure({ land, chosen: name })` in a row under an article, `placeMapFigure({ land, links })` for a
 * journey, or `placeMapFigure({ land, most: 40 })` as a list of a tab, of the articles that have a `place`.
 */
export const placeMapFigure = figureOf({ create: createPlaceMap, html: placeMapHtml, style: FIGURE_STYLE });
