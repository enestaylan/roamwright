/**
 * A map panel: a world sheet (an atlas of the known lands), the sheet of the land the visitor can fly, and a list of
 * places, behind three tabs; a canvas that pans, pinches, zooms and is tapped; a card for what was picked; and the
 * mini-map drawn while the panel is shut. The panel owns its record and its view and decides what each gesture does; the
 * world paints its sheets, names its places and says what a pick is, through hooks.
 * @module
 */
import { createMapState, panMap, zoomMap, zoomToCluster } from '../runtime/map-state.js';
import { frameMapSheet, pickMapHit } from '../runtime/map-view.js';
import { bindMapInput, fitMapCanvas } from './map-input.js';
import { paintMiniMap } from './map-mini.js';

const MINI_PERIOD = 0.12; // seconds between the mini-map's paints: a few times a second is enough for a sign that walks
const VIEWS = ['region', 'world', 'places'];

/**
 * Makes a map panel. It can be made before the page is laid out (so modules can share its record from the start) and
 * attached to its elements and the world's hooks once they exist.
 *
 * @param {object} [options]
 * @param {object} [options.state] The panel's record (`createMapState`); made with defaults when not given.
 * @param {{ w: number, h: number }} [options.worldSheet={ w: 1000, h: 1000 }] The world sheet's size, in its own units.
 * @param {object} [options.host=globalThis] Gives `requestAnimationFrame`, `devicePixelRatio` and what `fitMapCanvas` reads.
 * @returns {object} The panel: `state`, `view`, `attach`, `bind`, `setView`, `fit`, `open`, `opened`, `update`, `tap`, `select`,
 *   `zoom` and `dispose`.
 */
export function createMapPanel({ state = createMapState(), worldSheet = { w: 1000, h: 1000 }, host = globalThis } = {}) {
  // The view of the sheet last framed, which the painters read and a tap is placed by: one record for the panel and its
  // mini-map, set in place each frame.
  const view = { land: null, x0: 0, z0: 0, k: 1, w: 0, h: 0, u: 1, mini: false };
  const frameOptions = {
    cx: 0,
    cz: 0,
    zoom: 1,
    originX: 0,
    originZ: 0,
    sheetWidth: 0,
    sheetHeight: 0,
    canvasWidth: 0,
    canvasHeight: 0,
    dpr: 1,
    whole: false,
  };
  const miniOptions = { centre: null, land: null, note: null, paintSheet: null, waypoint: null, drawGlyph: undefined, font: undefined };
  const zoomOptions = { visitorOnWorld: () => null, visitorOnLand: () => null };
  let el = {};
  let hooks = {};
  let input = null;
  const listeners = [];

  function listen(target, type, fn) {
    if (!target) return;
    target.addEventListener(type, fn);
    listeners.push([target, type, fn]);
  }

  function frame(cx, cz, zoom, originX, originZ, sheetWidth, sheetHeight, whole) {
    frameOptions.cx = cx;
    frameOptions.cz = cz;
    frameOptions.zoom = zoom;
    frameOptions.originX = originX;
    frameOptions.originZ = originZ;
    frameOptions.sheetWidth = sheetWidth;
    frameOptions.sheetHeight = sheetHeight;
    frameOptions.canvasWidth = state.w;
    frameOptions.canvasHeight = state.h;
    frameOptions.dpr = state.dpr;
    frameOptions.whole = whole;
    const out = frameMapSheet(view, frameOptions);
    state.k = view.k;
    return out;
  }

  // Shows the card for what was picked, with its way there and its article if it has them; or puts the card away.
  function select(sel) {
    state.sel = sel;
    const card = el.card ?? {};
    if (card.root) card.root.hidden = !sel;
    if (!sel) return;
    if (card.name) card.name.textContent = sel.name;
    if (card.kind) card.kind.textContent = sel.kind;
    if (card.desc) {
      card.desc.textContent = sel.desc || '';
      card.desc.hidden = !sel.desc;
    }
    if (card.go) {
      card.go.hidden = !(hooks.canGo?.(sel) ?? false);
      card.go.textContent = hooks.goLabel?.(sel) ?? '';
    }
    if (card.read) card.read.hidden = !(hooks.canRead?.(sel) ?? false);
  }

  function closeCard() {
    state.sel = null;
    if (el.card?.root) el.card.root.hidden = true;
  }

  // Gives the canvas all the room the page has for it, and the land's legend its rows.
  function fit() {
    if (state.view === 'places') return;
    const dims = hooks.measure ? hooks.measure() : fitMapCanvas(el.canvas, el.box, { viewportHeight: hooks.viewportHeight, host });
    state.dpr = dims.dpr;
    state.w = dims.w;
    state.h = dims.h;
    if (state.view === 'region') hooks.regionLegend?.(state.land);
  }

  function setView(v) {
    state.view = v;
    closeCard();
    if (el.tabs) for (const id of VIEWS) el.tabs[id]?.classList.toggle('on', v === id);
    if (el.legends?.region) el.legends.region.hidden = v !== 'region';
    if (el.legends?.world) el.legends.world.hidden = v !== 'world';
    if (el.list) el.list.hidden = v !== 'places';
    if (el.box) el.box.hidden = v === 'places';
    const heading = hooks.describe?.(v, state.land);
    if (v === 'places') {
      if (heading && el.title) el.title.textContent = heading.title;
      if (heading && el.sub) el.sub.textContent = heading.sub;
      hooks.renderList?.();
      return;
    }
    if (hooks.isOpen?.()) host.requestAnimationFrame(fit);
    if (heading?.regionTab !== undefined && el.tabs?.region) el.tabs.region.textContent = heading.regionTab;
    if (heading && el.title) el.title.textContent = heading.title;
    if (heading && el.sub) el.sub.textContent = heading.sub;
  }

  // The panel opens on the world sheet, whichever was open last; the land's own sheet waits behind its tab, on the land
  // the visitor is in and centred on them.
  function open() {
    const land = hooks.openLand?.() ?? null;
    if (land) {
      if (state.land !== land) {
        state.land = land;
        state.zoom = 1;
      }
      const visitor = hooks.visitor();
      state.cx = visitor.x;
      state.cz = visitor.z;
    }
    setView('world');
    fit();
  }

  // A tap on the open sheet at canvas pixel (px, py): the mark nearest under it, a counted mark to zoom in on, or else
  // the spot of ground there.
  function tap(px, py) {
    const x = view.x0 + px / view.k,
      z = view.z0 + py / view.k,
      best = pickMapHit(state.hits, px, py, state.dpr);
    if (!best) {
      select(hooks.spot?.(state.view, state.land, x, z) ?? null);
      return;
    }
    if (best.cluster) {
      select(null);
      zoomToCluster(state, best.cluster);
      return;
    }
    select(hooks.selectionOf?.(best, state.land) ?? null);
  }

  function zoom(factor) {
    zoomMap(state, factor, zoomOptions);
  }

  // Paints the open sheet each frame, or the mini-map a few times a second while the panel is shut.
  function update(dt) {
    const shown = hooks.isOpen?.() ?? false;
    if (shown && state.view === 'places') return;
    if (shown && state.view === 'world') {
      [state.wx, state.wy] = frame(state.wx, state.wy, state.wz, 0, 0, worldSheet.w, worldSheet.h, true);
      hooks.paintWorld(el.canvas.getContext('2d'), view);
      return;
    }
    if (shown) {
      const land = (view.land = state.land);
      [state.cx, state.cz] = frame(state.cx, state.cz, state.zoom, land.x0, land.z0, land.size, land.size, false);
      hooks.paintRegion(el.canvas.getContext('2d'), view);
      return;
    }
    state.miniT -= dt;
    if (state.miniT > 0 || !el.mini || !(hooks.miniShown?.() ?? true)) return;
    state.miniT = MINI_PERIOD;
    const note = hooks.miniNote?.() ?? null;
    miniOptions.note = note;
    miniOptions.centre = hooks.visitor();
    miniOptions.land = note === null ? hooks.hereLand() : null;
    miniOptions.waypoint = note === null ? (hooks.waypoint?.() ?? null) : null;
    paintMiniMap(el.mini, view, miniOptions);
  }

  /**
   * Gives the panel its elements and the world's hooks. Nothing is bound yet, so it can be done before the page is laid
   * out; elements may be getters, read each time they are used. Elements left out are not used.
   *
   * @param {object} elements `canvas` and `box` (the sheet and its layout box), `mini` (the mini-map's canvas), `tabs`
   *   (`{ world, region, places }` buttons), `legends` (`{ world, region }`), `list` (the places' list), `title`, `sub`,
   *   `card` (`{ root, name, kind, desc, go, read, close }`: `read` opens the pick's article), `zoomIn`, `zoomOut`.
   * @param {object} worldHooks `isOpen()`, `describe(view, land)` (`{ title, sub, regionTab }`), `renderList()`,
   *   `regionLegend(land)`, `paintWorld(g, view)`, `paintRegion(g, view)` (also the mini-map's sheet, with `view.mini`),
   *   `openLand()` (the land the visitor can fly in, if any), `hereLand()`, `visitor()` (`{ x, z, yaw }`),
   *   `visitorOnWorld()`, `visitorOnLand(land)`, `waypoint()`, `miniShown()`, `miniNote()` (a name where there is no land
   *   to show, else null), `spot(view, land, x, z)`, `selectionOf(hit, land)`, `canGo(sel)`, `goLabel(sel)`, `go(sel)`,
   *   `canRead(sel)` and `read(sel)` (the pick's article, if it has one),
   *   `drawGlyph`, `font`, `viewportHeight()`, `measure()` (in place of fitting the canvas to its box), and `getPoint`,
   *   `getRect` for the pointer.
   */
  function attach(elements, worldHooks) {
    el = elements;
    hooks = worldHooks;
    if (hooks.visitorOnWorld) zoomOptions.visitorOnWorld = hooks.visitorOnWorld;
    if (hooks.visitorOnLand) zoomOptions.visitorOnLand = hooks.visitorOnLand;
    miniOptions.paintSheet = hooks.paintRegion;
    miniOptions.drawGlyph = hooks.drawGlyph;
    miniOptions.font = hooks.font;
  }

  // Binds the tabs, the canvas's gestures, the zoom buttons and the card's buttons.
  function bind() {
    for (const id of VIEWS) listen(el.tabs?.[id], 'click', () => setView(id));
    if (el.canvas)
      input = bindMapInput(el.canvas, {
        getPoint: hooks.getPoint,
        getRect: hooks.getRect,
        getSize: () => ({ w: state.w, h: state.h }),
        onPan: (dx, dy) => panMap(state, dx, dy),
        onZoom: zoom,
        onTap: tap,
      });
    listen(el.zoomIn, 'click', () => zoom(1.5));
    listen(el.zoomOut, 'click', () => zoom(1 / 1.5));
    listen(el.card?.close, 'click', closeCard);
    listen(el.card?.go, 'click', () => {
      if (state.sel) hooks.go?.(state.sel);
    });
    listen(el.card?.read, 'click', () => {
      if (state.sel) hooks.read?.(state.sel);
    });
  }

  return {
    state,
    view,
    attach,
    /** Binds the tabs, the canvas's gestures, the zoom buttons and the card's buttons, once the page is laid out. */
    bind,
    setView,
    fit,
    open,
    /** What the page does as the panel opens: no card, and the world sheet opened on the next frame, once laid out. */
    opened() {
      closeCard();
      host.requestAnimationFrame(open);
    },
    update,
    tap,
    select,
    zoom,
    /** Unbinds the gestures and buttons. */
    dispose() {
      input?.dispose();
      input = null;
      for (const [target, type, fn] of listeners) target.removeEventListener(type, fn);
      listeners.length = 0;
    },
  };
}
