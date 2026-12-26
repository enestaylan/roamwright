/**
 * A map panel: a world sheet (an atlas of the known lands), the sheet of the land the visitor can fly, and a list of
 * places, behind three tabs; a canvas that pans, pinches, zooms and is tapped; a card for what was picked; and the
 * mini-map drawn while the panel is shut. The panel owns its record and its view and decides what each gesture does; the
 * world paints its sheets, names its places and says what a pick is, through hooks.
 *
 * ```js
 * const map = createMapPanel({ worldSheet: { w: 2000, h: 1300 }, firstView: 'region' });
 * map.state.layers.roads = true; // its record: which sheet, where, how near, what is picked and what is shown
 * console.log(map.view, map.state.zoom);
 * ```
 *
 * @level page
 * @need a map in a panel, panned, pinched and tapped, with a small one beside the world
 * @module
 */
import { atOnce, frame as pageFrame, isWork, overFrames } from '../../runtime/frames/in-steps.js';
import { createMapState, panMap, resetMapView, zoomMap, zoomToCluster } from '../../runtime/maps/map-state.js';
import { zoomOn } from '../../runtime/maps/map-picks.js';
import { fitMapDimensions, frameMapSheet, pickMapHit } from '../../runtime/maps/map-view.js';
import { bindMapInput, fitMapCanvas } from './map-input.js';
import { paintMiniMap } from './map-mini.js';
import { createStrokeSettler } from './stroke-settler.js';

const MINI_PERIOD = 0.12; // seconds between the mini-map's paints: a few times a second is enough for a sign that walks
const NAMES_A_REST = 16, // names of the closed sheet drawn in one go; each go copies the sheet, so they are few
  PRIME_MS = 3; // of a frame's sixteen: how long the closed sheet's painting may hold the page while a world is drawn
const VIEWS = ['region', 'world', 'places'];

/**
 * Makes a map panel. It can be made before the page is laid out (so modules can share its record from the start) and
 * attached to its elements and the world's hooks once they exist.
 *
 * @param {object} [options]
 * @param {object} [options.state] The panel's record (`createMapState`); made with defaults when not given.
 * @param {{ w: number, h: number }} [options.worldSheet={ w: 1000, h: 1000 }] The world sheet's size, in its own units.
 * @param {'world'|'region'} [options.firstView='world'] The sheet it opens on; a world of one land has no world sheet.
 * @param {object} [options.host=globalThis] Gives `requestAnimationFrame`, `devicePixelRatio` and what `fitMapCanvas` reads.
 * @returns {object} The panel: `state`, `view`, `attach`, `bind`, `setView`, `fit`, `predictWorldView`, `open`, `opened`, `update`, `tap`, `select`,
 *   `zoom`, `resetView` and `dispose`; `showWorld(x, y, zoom)` opens the world's sheet about a point of it, and `showLand(land, place, zoom)` a
 *   land's about a place (`{ x, z, kind }`), as near as its kind is looked at unless `zoom` says.
 */
export function createMapPanel({
  state = createMapState(),
  worldSheet = { w: 1000, h: 1000 },
  firstView = 'world',
  host = globalThis,
} = {}) {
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
  let page = {};
  let hooks = {};
  let input = null;
  let fitted = false;
  let worldDirty = true;
  let lastWorldKey = '';
  const listeners = [];

  function markWorldDirty() {
    worldDirty = true;
  }

  function listen(target, type, handler) {
    if (!target) return;
    target.addEventListener(type, handler);
    listeners.push([target, type, handler]);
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
    markWorldDirty();
    const card = page.card ?? {};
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
    if (state.sel) markWorldDirty();
    state.sel = null;
    if (page.card?.root) page.card.root.hidden = true;
  }

  // Gives the canvas all the room the page has for it, and the land's legend its rows.
  function fit() {
    if (state.view === 'places') return;
    const dims = hooks.measure ? hooks.measure() : fitMapCanvas(page.canvas, page.box, { viewportHeight: hooks.viewportHeight, host });
    if (state.w !== dims.w || state.h !== dims.h || state.dpr !== dims.dpr) markWorldDirty();
    state.dpr = dims.dpr;
    state.w = dims.w;
    state.h = dims.h;
    fitted = true;
    if (state.view === 'region') hooks.regionLegend?.(state.land);
  }

  // Computes the world sheet's framed view for the current viewport without painting or showing a hidden panel.
  function predictWorldView() {
    const useLive = fitted && (hooks.isOpen?.() ?? false);
    let width = useLive ? state.w : 0;
    let height = useLive ? state.h : 0;
    let dpr = useLive ? state.dpr : 0;
    if (width <= 0 || height <= 0) {
      if (hooks.measure) {
        const dims = hooks.measure();
        width = dims.w;
        height = dims.h;
        dpr = dims.dpr;
      } else {
        const box = page.box;
        const parent = box?.parentNode;
        const panel = page.panel;
        if (!box || !parent) return null;
        const wasHidden = !!panel?.hidden;
        const prevVis = panel?.style?.visibility ?? '';
        const prevPtr = panel?.style?.pointerEvents ?? '';
        try {
          if (wasHidden) {
            panel.style.visibility = 'hidden';
            panel.style.pointerEvents = 'none';
            panel.hidden = false;
          }
          const stacked = host.getComputedStyle(parent).flexDirection === 'column';
          const dims = fitMapDimensions({
            stacked,
            parentWidth: parent.clientWidth,
            boxWidth: box.clientWidth,
            boxHeight: box.clientHeight,
            viewportHeight: hooks.viewportHeight ? hooks.viewportHeight() : host.innerHeight,
            devicePixelRatio: host.devicePixelRatio || 1,
          });
          width = dims.pixelWidth;
          height = dims.pixelHeight;
          dpr = dims.dpr;
        } finally {
          if (wasHidden) {
            panel.hidden = true;
            panel.style.visibility = prevVis;
            panel.style.pointerEvents = prevPtr;
          }
        }
      }
    }
    if (width <= 0 || height <= 0) return null;
    const predicted = { land: null, x0: 0, z0: 0, k: 1, w: 0, h: 0, u: 1, mini: false };
    frameMapSheet(predicted, {
      cx: state.wx,
      cz: state.wy,
      zoom: state.wz,
      originX: 0,
      originZ: 0,
      sheetWidth: worldSheet.w,
      sheetHeight: worldSheet.h,
      canvasWidth: width,
      canvasHeight: height,
      dpr,
      whole: true,
    });
    return predicted;
  }

  // Paints the world sheet, whichever way the world's hook does it: at once, or as work in steps, run here to its end.
  function paintWorldNow() {
    const work = hooks.paintWorld(page.canvas.getContext('2d'), view);
    if (isWork(work)) atOnce(work);
  }

  /**
   * Paints the world sheet into the closed map canvas ahead of its first opening, a few milliseconds a frame when the world's
   * `paintWorld` gives its work in steps, so that nothing on the page is held. Given up when the panel opens meanwhile.
   *
   * @param {object | null} targetView What `predictWorldView` gave.
   * @param {(() => Promise<unknown>)} [wait] What is waited for between two steps; the next frame unless given.
   * @returns {Promise<boolean>} Whether the sheet stands painted.
   */
  async function primeWorld(targetView, wait = pageFrame) {
    const mayPaint = () => !(hooks.isOpen?.() ?? false);
    if (!targetView || !mayPaint() || !page.canvas || !hooks.paintWorld) return false;
    if (targetView.w <= 0 || targetView.h <= 0) return false;
    const cssW = Math.round(targetView.w / (targetView.u || 1));
    const cssH = Math.round(targetView.h / (targetView.u || 1));
    if (page.canvas.style) {
      page.canvas.style.width = cssW + 'px';
      page.canvas.style.height = cssH + 'px';
    }
    if (page.canvas.width !== targetView.w) page.canvas.width = targetView.w;
    if (page.canvas.height !== targetView.h) page.canvas.height = targetView.h;
    const ctx = page.canvas.getContext('2d');
    if (!ctx) return false;
    const strokes = createStrokeSettler(page.canvas, host);
    let named = 0; // names written that are not drawn yet
    const settle = () => {
        strokes.settle();
        named = 0;
      },
      rest = () => {
        settle();
        return wait();
      };
    function* whileClosed(work) {
      while (mayPaint()) {
        const { done, value } = work.next();
        // names are quick to write and slow to draw: left until the rest, all of a sheet's came to 40 ms at once
        if ((named += value ?? 0) >= NAMES_A_REST) settle();
        if (done) return true;
        yield;
      }
      return false; // opened: the panel paints it itself, from the first stroke
    }
    try {
      markWorldDirty();
      const work = hooks.paintWorld(ctx, targetView);
      if (isWork(work) && !(await overFrames(whileClosed(work), { workMs: PRIME_MS, wait: rest }))) return false;
      settle();
    } finally {
      strokes.done();
    }
    Object.assign(view, targetView);
    state.k = targetView.k;
    state.w = targetView.w;
    state.h = targetView.h;
    state.dpr = targetView.u || 1;
    fitted = true;
    worldDirty = false;
    lastWorldKey = worldRenderKey();
    return true;
  }

  function applyView(v, scheduleFit) {
    const prev = state.view;
    state.view = v;
    closeCard();
    if (v !== 'world' || prev !== 'world') markWorldDirty();
    if (page.tabs) for (const id of VIEWS) page.tabs[id]?.classList.toggle('on', v === id);
    if (page.legends?.region) page.legends.region.hidden = v !== 'region';
    if (page.legends?.world) page.legends.world.hidden = v !== 'world';
    if (page.list) page.list.hidden = v !== 'places';
    if (page.box) page.box.hidden = v === 'places';
    const heading = hooks.describe?.(v, state.land);
    if (v === 'places') {
      if (heading && page.title) page.title.textContent = heading.title;
      if (heading && page.sub) page.sub.textContent = heading.sub;
      hooks.renderList?.();
      return;
    }
    if (scheduleFit && hooks.isOpen?.()) host.requestAnimationFrame(fit);
    if (heading?.regionTab !== undefined && page.tabs?.region) page.tabs.region.textContent = heading.regionTab;
    if (heading && page.title) page.title.textContent = heading.title;
    if (heading && page.sub) page.sub.textContent = heading.sub;
  }

  function setView(v) {
    applyView(v, true);
  }

  // The world's sheet about a point of it, in its own units.
  function showWorld(x, y, zoomTo) {
    setView('world');
    state.wz = zoomTo;
    state.wx = x;
    state.wy = y;
  }
  // A land's own sheet about a place of it, as near as such a place is looked at.
  function showLand(land, { x, z, kind }, zoomTo = zoomOn(kind)) {
    state.land = land;
    setView('region');
    state.zoom = zoomTo;
    state.cx = x;
    state.cz = z;
  }

  // The panel opens on its first sheet, whichever was open last; a land's own sheet shows the land the visitor is in and is centred
  // on them, or where the page says and as close (`openAt`: `{ x, z, zoom }`).
  function open() {
    const land = hooks.openLand?.() ?? null;
    if (land) {
      if (state.land !== land) {
        state.land = land;
        state.zoom = 1;
      }
      const at = hooks.openAt?.(land) ?? hooks.visitor();
      if (at) {
        state.cx = at.x;
        state.cz = at.z;
        if (at.zoom && state.zoom === 1) state.zoom = at.zoom; // not one the visitor has chosen
      }
    }
    applyView(firstView, false);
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
    markWorldDirty();
  }

  function resetView() {
    resetMapView(state, {
      worldX: worldSheet.w / 2,
      worldY: worldSheet.h / 2,
      visitor: hooks.visitorOnLand?.(state.land) ?? null,
    });
    markWorldDirty();
  }

  function worldRenderKey() {
    const at = hooks.visitorOnWorld?.();
    const v = hooks.visitor?.();
    const sel = state.sel;
    return [
      state.wx,
      state.wy,
      state.wz,
      state.w,
      state.h,
      state.dpr,
      at ? at[0] : '',
      at ? at[1] : '',
      v ? v.yaw : '',
      sel ? `${sel.world ? 1 : 0}:${sel.x}:${sel.z}:${sel.name ?? ''}` : '',
    ].join('|');
  }

  // Paints the open sheet each frame (skipping idle static world frames), or the mini-map a few times a second while shut.
  function update(dt) {
    const shown = hooks.isOpen?.() ?? false;
    if (shown && state.view === 'places') return;
    if (shown) {
      if (!fitted) {
        if (hooks.measure || (page.box && page.box.clientWidth > 0)) fit();
        else if (page.box) return;
      }
      if (state.w <= 0 || state.h <= 0) return;
      if (state.view === 'world') {
        const key = worldRenderKey();
        if (!worldDirty && key === lastWorldKey) return;
        [state.wx, state.wy] = frame(state.wx, state.wy, state.wz, 0, 0, worldSheet.w, worldSheet.h, true);
        paintWorldNow();
        worldDirty = false;
        lastWorldKey = worldRenderKey();
        return;
      }
      const land = (view.land = state.land);
      [state.cx, state.cz] = frame(state.cx, state.cz, state.zoom, land.x0, land.z0, land.size, land.size, false);
      hooks.paintRegion(page.canvas.getContext('2d'), view);
      return;
    }
    state.miniT -= dt;
    if (state.miniT > 0 || !page.mini || !(hooks.miniShown?.() ?? true)) return;
    state.miniT = MINI_PERIOD;
    const note = hooks.miniNote?.() ?? null;
    miniOptions.note = note;
    miniOptions.centre = hooks.visitor();
    miniOptions.land = note === null ? hooks.hereLand() : null;
    miniOptions.waypoint = note === null ? (hooks.waypoint?.() ?? null) : null;
    paintMiniMap(page.mini, view, miniOptions);
  }

  /**
   * Gives the panel its elements and the world's hooks. Nothing is bound yet, so it can be done before the page is laid
   * out; elements may be getters, read each time they are used. Elements left out are not used.
   *
   * @param {object} elements `panel` (optional outer panel container, for hidden size prediction), `canvas` and `box`
   *   (the sheet and its layout box), `mini` (the mini-map's canvas), `tabs` (`{ world, region, places }` buttons),
   *   `legends` (`{ world, region }`), `list` (the places' list), `title`, `sub`, `card` (`{ root, name, kind, desc, go, read, close }`:
   *   `read` opens the pick's article), `zoomIn`, `zoomOut`, `zoomFit`.
   * @param {object} worldHooks `isOpen()`, `describe(view, land)` (`{ title, sub, regionTab }`), `renderList()`,
   *   `regionLegend(land)`, `paintWorld(g, view)` (which may give back its painting as work in steps, `runtime/frames/in-steps.js`, a step saying how many names it has written),
   *   `paintRegion(g, view)` (also the mini-map's sheet, with `view.mini`),
   *   `openLand()` (the land the visitor can fly in, if any), `hereLand()`, `visitor()` (`{ x, z, yaw }`),
   *   `visitorOnWorld()`, `visitorOnLand(land)`, `waypoint()`, `miniShown()`, `miniNote()` (a name where there is no land
   *   to show, else null), `spot(view, land, x, z)`, `selectionOf(hit, land)`, `canGo(sel)`, `goLabel(sel)`, `go(sel)`,
   *   `canRead(sel)` and `read(sel)` (the pick's article, if it has one),
   *   `drawGlyph`, `font`, `viewportHeight()`, `measure()` (in place of fitting the canvas to its box), and `getPoint`,
   *   `getRect` for the pointer.
   */
  function attach(elements, worldHooks) {
    page = elements;
    hooks = worldHooks;
    if (hooks.visitorOnWorld) zoomOptions.visitorOnWorld = hooks.visitorOnWorld;
    if (hooks.visitorOnLand) zoomOptions.visitorOnLand = hooks.visitorOnLand;
    miniOptions.paintSheet = hooks.paintRegion;
    miniOptions.drawGlyph = hooks.drawGlyph;
    miniOptions.font = hooks.font;
  }

  // Binds the tabs, the canvas's gestures, the zoom buttons and the card's buttons.
  function bind() {
    for (const id of VIEWS) listen(page.tabs?.[id], 'click', () => setView(id));
    if (page.canvas)
      input = bindMapInput(page.canvas, {
        getPoint: hooks.getPoint,
        getRect: hooks.getRect,
        getSize: () => ({ w: state.w, h: state.h }),
        onPan: (dx, dy) => {
          panMap(state, dx, dy);
          markWorldDirty();
        },
        onZoom: zoom,
        onTap: tap,
      });
    listen(page.zoomIn, 'click', () => zoom(1.5));
    listen(page.zoomOut, 'click', () => zoom(1 / 1.5));
    listen(page.zoomFit, 'click', resetView);
    listen(page.card?.close, 'click', closeCard);
    listen(page.card?.go, 'click', () => {
      if (state.sel) hooks.go?.(state.sel);
    });
    listen(page.card?.read, 'click', () => {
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
    showWorld,
    showLand,
    fit,
    predictWorldView,
    primeWorld,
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
    resetView,
    /** Unbinds the gestures and buttons. */
    dispose() {
      input?.dispose();
      input = null;
      for (const [target, type, fn] of listeners) target.removeEventListener(type, fn);
      listeners.length = 0;
    },
  };
}
