/**
 * The record a map panel keeps, and the rules that move it: which view is open, where each sheet is centred and how far it
 * is zoomed, what is picked, and which layers are shown. Plain data, so a world's tests and tools can read it.
 *
 * ```js
 * const map = Object.assign(createMapState({ view: 'region', land: { id: 'haven', x0: -200, z0: -200, size: 400 } }), { w: 600, h: 400 });
 * showMapLayers(map, ['roads', 'cities']);
 * zoomMap(map, 1.6);
 * panMap(map, 30, 0);
 * console.log(map.zoom, map.cx, toggleMapLayer(map, 'roads')); // the last: false, they are hidden now
 * ```
 *
 * Worker-safe: imports neither the DOM nor Three.js.
 * @level page
 * @need a map's place, zoom and layers as plain data
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { sheetMaxZoom, sheetMinZoom } from './map-view.js';

/** How far the world sheet zooms in by default: far enough to read a city's districts on a land's frame. */
export const DEFAULT_WORLD_ZOOM = 24;
/** How much a tap on a counted mark zooms the land sheet in, so its marks part. */
export const CLUSTER_ZOOM_STEP = 2.4;
// A zoom this close to 1 counts as fully out: the first step in from there goes to what was picked or to the visitor.
const ZOOMED_OUT = 1.001;

/**
 * Makes the one record a map panel, its painters and its mini-map share.
 *
 * Fields: `view` (`'world'` the atlas, `'region'` a land's own sheet, `'places'` a list); `land` (the land the region
 * sheet shows); `wx`, `wy`, `wz` (the world sheet's centre in its own units and its zoom); `aim` (where the world sheet
 * is being zoomed in to, kept from step to step); `cx`, `cz`, `zoom` (the land sheet's centre in metres and its zoom);
 * `w`, `h`, `dpr` (the canvas in pixels, and pixels to a CSS pixel); `k` (pixels to a sheet unit of the sheet last
 * framed); `hits` (what can be tapped on the sheet last painted); `sel` (what is picked); `layers` (layer id to shown);
 * `miniT` (seconds to the mini-map's next paint); `worldZoom` (the world sheet's furthest zoom).
 *
 * @param {object} [options]
 * @param {'world'|'region'|'places'} [options.view='world'] The view the panel opens on.
 * @param {object|null} [options.land=null] The land the region sheet shows (its `id`, `size`, `x0`, `z0`).
 * @param {number} [options.worldX=0] The world sheet's first centre, in sheet units.
 * @param {number} [options.worldY=0]
 * @param {number} [options.worldZoom=DEFAULT_WORLD_ZOOM] How far the world sheet zooms in.
 * @returns {object} The panel's record.
 */
export function createMapState({ view = 'world', land = null, worldX = 0, worldY = 0, worldZoom = DEFAULT_WORLD_ZOOM } = {}) {
  return {
    view,
    land,
    wz: 1,
    aim: null,
    wx: worldX,
    wy: worldY,
    zoom: 1,
    cx: 0,
    cz: 0,
    w: 600,
    h: 600,
    dpr: 1,
    k: 1,
    hits: [],
    sel: null,
    layers: {},
    miniT: 0,
    worldZoom,
  };
}

/**
 * Moves the open sheet by a drag of (dx, dy) CSS pixels. A drag of the world sheet lets go of its zoom aim.
 *
 * @param {object} state The record from {@link createMapState}.
 * @param {number} dx Drag across, in CSS pixels.
 * @param {number} dy Drag down, in CSS pixels.
 */
export function panMap(state, dx, dy) {
  const step = state.dpr / state.k;
  if (state.view === 'world') {
    state.aim = null;
    state.wx -= dx * step;
    state.wy -= dy * step;
  } else {
    state.cx -= dx * step;
    state.cz -= dy * step;
  }
}

/**
 * The least zoom of a land sheet: the whole square sheet fits the canvas.
 *
 * @param {object} state The record from {@link createMapState}.
 * @returns {number}
 */
export function mapMinZoom(state) {
  return sheetMinZoom(state.w, state.h);
}

/**
 * The greatest useful zoom of a land sheet.
 *
 * @param {{ size: number }} land The land, its side in metres.
 * @returns {number}
 */
export function mapMaxZoom(land) {
  return sheetMaxZoom(land.size);
}

/**
 * Zooms the open sheet by `factor`, within its bounds. Zooming in from fully out goes to what is picked, or else to the
 * visitor. On the world sheet that aim is kept from step to step: far out the view cannot be centred on a place near the
 * sheet's edge, and each step in would otherwise start from where the last one was held back to.
 *
 * @param {object} state The record from {@link createMapState}.
 * @param {number} factor Over 1 zooms in, under 1 out.
 * @param {object} [options]
 * @param {() => ([number, number]|null)} [options.visitorOnWorld] Where the visitor is on the world sheet, if anywhere;
 *   asked only when a first step in needs it.
 * @param {(land: object) => ({ x: number, z: number }|null)} [options.visitorOnLand] Where the visitor stands on a land,
 *   if they are in it.
 */
export function zoomMap(state, factor, { visitorOnWorld = () => null, visitorOnLand = () => null } = {}) {
  if (state.view === 'world') {
    if (state.wz <= ZOOMED_OUT && factor > 1) state.aim = state.sel?.world ? [state.sel.x, state.sel.z] : visitorOnWorld();
    if (factor > 1 && state.aim) [state.wx, state.wy] = state.aim;
    state.wz = clamp(state.wz * factor, 1, state.worldZoom);
    return;
  }
  if (state.zoom <= ZOOMED_OUT && factor > 1) {
    const target = state.sel && !state.sel.world && state.sel.x !== undefined ? state.sel : visitorOnLand(state.land);
    if (target) {
      state.cx = target.x;
      state.cz = target.z;
    }
  }
  state.zoom = clamp(state.zoom * factor, mapMinZoom(state), mapMaxZoom(state.land));
}

/**
 * Returns the open sheet to its initial zoom and centre: the whole world sheet centred on `(worldX, worldY)` with no
 * zoom aim, or the land sheet at zoom 1 centred on the visitor (or the land's centre when no visitor stands in it).
 *
 * @param {object} state The record from {@link createMapState}.
 * @param {object} [options]
 * @param {number} [options.worldX=0] The world sheet's initial horizontal centre, in sheet units.
 * @param {number} [options.worldY=0] The world sheet's initial vertical centre, in sheet units.
 * @param {{ x: number, z: number }|null} [options.visitor=null] Where the visitor stands on the land, if they are in it.
 */
export function resetMapView(state, { worldX = 0, worldY = 0, visitor = null } = {}) {
  if (state.view === 'world') {
    state.wz = 1;
    state.wx = worldX;
    state.wy = worldY;
    state.aim = null;
    return;
  }
  state.zoom = 1;
  if (visitor) {
    state.cx = visitor.x;
    state.cz = visitor.z;
  } else if (state.land) {
    state.cx = state.land.x0 + state.land.size / 2;
    state.cz = state.land.z0 + state.land.size / 2;
  }
}

/**
 * Zooms the land sheet in on a counted mark until its marks part, centred on it.
 *
 * @param {object} state The record from {@link createMapState}.
 * @param {{ wx: number, wz: number }} cluster The counted mark, its centre in metres (from `clusterMapPoints`).
 * @param {number} [step=CLUSTER_ZOOM_STEP] How much it zooms in.
 */
export function zoomToCluster(state, cluster, step = CLUSTER_ZOOM_STEP) {
  state.zoom = clamp(state.zoom * step, mapMinZoom(state), mapMaxZoom(state.land));
  state.cx = cluster.wx;
  state.cz = cluster.wz;
}

/**
 * Switches every layer named on, keeping any switched off already named.
 *
 * @param {object} state The record from {@link createMapState}.
 * @param {Iterable<string>} ids Layer ids.
 */
export function showMapLayers(state, ids) {
  for (const id of ids) state.layers[id] = true;
}

/**
 * Flips one layer, and returns whether it is now shown.
 *
 * @param {object} state The record from {@link createMapState}.
 * @param {string} id Layer id.
 * @returns {boolean}
 */
export function toggleMapLayer(state, id) {
  state.layers[id] = !state.layers[id];
  return state.layers[id];
}
