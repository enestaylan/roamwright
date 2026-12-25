import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CLUSTER_ZOOM_STEP,
  createMapState,
  mapMaxZoom,
  mapMinZoom,
  panMap,
  showMapLayers,
  toggleMapLayer,
  zoomMap,
  zoomToCluster,
} from '../runtime/maps/map-state.js';
import { sheetMaxZoom, sheetMinZoom } from '../runtime/maps/map-view.js';
import { lineMissesView, paintLandSheet } from '../rendering/maps/map-land-sheet.js';
import { firstNames, landSwatches, mapLegendRow, mapLegendRows } from '../rendering/maps/map-legend.js';
import { paintMiniMap } from '../rendering/maps/map-mini.js';
import { createAtlasRelief, paintSpaceSheet } from '../rendering/maps/map-relief.js';
import { fitMapCanvas } from '../rendering/maps/map-input.js';
import { findLandAtAtlas } from '../runtime/maps/map-spot.js';
import { harbourDecks, landOverWater, roadHeadingNear } from '../rendering/maps/map-works.js';
import { createMapPanel } from '../rendering/maps/map-panel.js';

// A 2D context that only counts what is called, and measures text by its length; a gradient it makes takes stops.
function countingContext() {
  const calls = {};
  const gradient = { addColorStop() {} };
  return new Proxy(
    { calls, getTransform: () => ({}), measureText: text => ({ width: text.length * 6 }) },
    {
      get(target, key) {
        if (key in target) return target[key];
        return () => {
          calls[key] = (calls[key] ?? 0) + 1;
          return gradient;
        };
      },
      set: () => true,
    },
  );
}

test('map state drags the open sheet, and lets go of the world sheet zoom aim', () => {
  const state = createMapState({ worldX: 500, worldY: 300 });
  state.k = 2;
  state.dpr = 2;
  state.aim = [1, 1];
  panMap(state, 10, -4);
  assert.deepEqual([state.wx, state.wy, state.aim], [490, 304, null]);
  state.view = 'region';
  panMap(state, 4, 4);
  assert.deepEqual([state.cx, state.cz], [-4, -4]);
});

test('map state zooms the world sheet to what is picked, else to the visitor, and keeps that aim', () => {
  const state = createMapState({ worldX: 500, worldY: 300, worldZoom: 4 });
  const visitorOnWorld = () => [700, 200];
  zoomMap(state, 2, { visitorOnWorld });
  assert.deepEqual([state.wx, state.wy, state.wz], [700, 200, 2]);
  state.wx = 650; // held back by the sheet's edge
  zoomMap(state, 2, { visitorOnWorld });
  assert.deepEqual([state.wx, state.wz], [700, 4], 'the aim holds, the zoom stops at the furthest');
  zoomMap(state, 0.1);
  assert.equal(state.wz, 1);
  state.sel = { world: true, x: 50, z: 60 };
  zoomMap(state, 1.5, { visitorOnWorld });
  assert.deepEqual(state.aim, [50, 60]);
});

test('map state zooms the land sheet within its bounds, first to the visitor on that land', () => {
  const land = { id: 'a', size: 8000, x0: 0, z0: 0 };
  const state = createMapState({ view: 'region', land });
  state.w = 1200;
  state.h = 800;
  zoomMap(state, 2, { visitorOnLand: l => (l === land ? { x: 30, z: 40 } : null) });
  assert.deepEqual([state.cx, state.cz, state.zoom], [30, 40, 2]);
  zoomMap(state, 1000);
  assert.equal(state.zoom, mapMaxZoom(land));
  assert.equal(mapMaxZoom(land), sheetMaxZoom(8000));
  zoomMap(state, 1e-6);
  assert.equal(state.zoom, mapMinZoom(state));
  assert.equal(mapMinZoom(state), sheetMinZoom(1200, 800));
  state.zoom = 1;
  zoomToCluster(state, { wx: 5, wz: 6 });
  assert.deepEqual([state.cx, state.cz, state.zoom], [5, 6, CLUSTER_ZOOM_STEP]);
});

test('map state switches layers on and flips them', () => {
  const state = createMapState();
  showMapLayers(state, ['roads', 'rivers']);
  assert.equal(toggleMapLayer(state, 'roads'), false);
  assert.deepEqual(state.layers, { roads: false, rivers: true });
});

test('a line is culled only when its stroke cannot reach the view', () => {
  const view = { x0: 0, z0: 0, k: 1, w: 100, h: 100 };
  assert.equal(lineMissesView(view, [-50, 10, -20, 20], 10), true);
  assert.equal(lineMissesView(view, [-50, 10, -5, 20], 10), false);
  assert.equal(lineMissesView(view, [10, 120, 20, 140], 30), false);
});

test('legend rows group under headings and swatches read the ground once per patch, water once', () => {
  assert.equal(
    mapLegendRow('div', 'roads', 'Roads', 'North way'),
    '<div class="lg" data-layer="roads"><canvas width="48" height="48" data-glyph="roads"></canvas><span>Roads<small>North way</small></span></div>',
  );
  const html = mapLegendRows(
    [
      { id: 'a', label: 'A', group: 'One' },
      { id: 'b', label: 'B', group: 'One' },
      { id: 'c', label: 'C', group: 'Two', note: 'n' },
    ],
    'button',
  );
  assert.equal(html.match(/<h4>/g).length, 2);
  assert.match(html, /<small>n<\/small>/);
  assert.equal(firstNames([{ name: 'a' }, {}, { name: 'b' }, { name: 'c' }, { name: 'd' }]), 'a, b, c, …');

  const land = { stride: 33, size: 320, x0: 0, z0: 0, depth: k => (k % 33 < 10 ? 1 : -1) };
  let reads = 0;
  const shade = (k, out) => {
    reads++;
    out[0] = out[1] = out[2] = 90;
    return out;
  };
  const swatches = landSwatches(
    land,
    [
      { x: 20, z: 160, name: 'Bay' },
      { x: 25, z: 40, name: 'Cove' },
      { x: 250, z: 160, name: 'Upland' },
      { x: 251, z: 161, name: 'Too near' },
    ],
    shade,
    { water: 'Sea' },
  );
  assert.equal(swatches.match(/<span>/g).length, 2, 'the second water and the place beside the upland are passed over');
  assert.match(swatches, /rgb\(90,90,90\)"><\/i>Sea/);
  assert.equal(reads, 2 * 81);
});

test('works helpers find harbour decks over water by a shore, and a road heading', () => {
  const land = { stride: 101, size: 1000, x0: -500, z0: -500, depth: k => (k % 101 > 50 ? 2 : -1) };
  assert.equal(landOverWater(land, 100, 0), true);
  assert.equal(landOverWater(land, -100, 0), false);
  assert.equal(landOverWater(land, 900, 0), false, 'off the grid');
  const decks = harbourDecks(land, [
    { x: 20, z: 0 },
    { x: 300, z: 0 },
    { x: -20, z: 0 },
  ]);
  assert.deepEqual(
    decks.map(d => d.x),
    [20],
  );
  const heading = roadHeadingNear(
    [
      {
        fine: [
          [0, 0],
          [10, 0],
          [20, 0],
        ],
      },
    ],
    9,
    3,
  );
  assert.deepEqual(heading, { dx: 1, dz: 0 });
  assert.equal(roadHeadingNear([], 9, 3), null, 'no road, no heading');
  assert.equal(
    roadHeadingNear(
      [
        {
          fine: [
            [0, 0],
            [10, 0],
          ],
        },
      ],
      9,
      3,
    ),
    null,
    'a road too short to bend through',
  );
});

test('the mini-map frames the land about the visitor at twice the density, pins a far waypoint to its rim, and notes a place with no land', () => {
  const canvas = { clientWidth: 118, width: 0, height: 0, getContext: () => countingContext() };
  const view = { land: null, x0: 0, z0: 0, k: 1, w: 0, h: 0, u: 1, mini: false };
  const painted = [],
    glyphs = [];
  const options = {
    centre: { x: 100, z: -40, yaw: 0.5 },
    land: { id: 'a' },
    paintSheet: (g, v) => painted.push(v),
    drawGlyph: (g, id, x, y, scale) => glyphs.push([id, x, y, scale]),
    host: { devicePixelRatio: 1 },
  };
  // 118 CSS pixels at 2 metres to a pixel: 236 metres from the visitor to the rim, and as many canvas pixels, twice the width.
  const rim = paintMiniMap(canvas, view, { ...options, waypoint: { x: 100 + 3 * 236, z: -40 } });
  assert.deepEqual([canvas.width, canvas.height, rim], [236, 236, 236]);
  assert.deepEqual([view.x0, view.z0, view.k, view.w, view.h, view.mini], [-136, -276, 0.5, 236, 236, true]);
  assert.equal(painted.length, 1, 'the land is painted once, into the view the mini-map framed');
  assert.equal(painted[0], view);
  const round = glyph => glyph.map(v => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v));
  assert.deepEqual(round(glyphs[0]), ['waypoint', 224.2, 118, 1.7], 'a waypoint three rims off is pinned at nine tenths of the rim');
  paintMiniMap(canvas, view, { ...options, waypoint: { x: 150, z: -40 } });
  assert.deepEqual(round(glyphs[1]), ['waypoint', 143, 118, 1.7], 'a waypoint within the rim is drawn where it lies');
  paintMiniMap(canvas, view, { ...options, waypoint: { x: 100, z: -40 + 23.6 } });
  assert.deepEqual(round(glyphs[2]), ['waypoint', 118, 129.8, 1.7], 'a tenth of a rim south is a tenth of the radius down the sheet');
  const noted = countingContext(),
    paintedBefore = painted.length;
  const indoorCanvas = { clientWidth: 0, width: 0, height: 0, getContext: () => noted };
  const notedRim = paintMiniMap(indoorCanvas, view, { ...options, note: 'indoors' });
  assert.deepEqual([indoorCanvas.width, painted.length, notedRim], [236, paintedBefore, 236], 'a note paints no land');
  assert.deepEqual([noted.calls.fillText, noted.calls.strokeText], [1, undefined], 'the note is written, and no north mark with it');
  paintMiniMap(canvas, view, { ...options, host: { devicePixelRatio: 3 } });
  assert.equal(canvas.width, 354, 'a three-density screen has three canvas pixels to a CSS pixel');
  const fresh = { ...canvas, clientWidth: 100, width: 300, height: 150 }; // as a browser makes one
  paintMiniMap(fresh, view, { ...options, host: { devicePixelRatio: 3 } });
  assert.deepEqual([fresh.width, fresh.height], [300, 300], 'a new canvas that is as wide as it should be is made as high too');
  assert.equal(paintMiniMap(canvas, view, { ...options, land: { ...options.land, size: 900, reach: 90 } }), 90, 'a land may say how far');
});

test('the land sheet leaves hits for places, a counted mark and a lone mark, and a bare mini-map', () => {
  const land = {
    id: 'a',
    x0: -500,
    z0: -500,
    size: 1000,
    base: {},
    rivers: [],
    roads: [],
    locations: [
      { kind: 'city', name: 'Town', x: 0, z: 0 },
      { kind: 'landmark', name: 'Tower', x: 200, z: 0 },
    ],
  };
  const marks = [
    { space: 'a', x: 100, z: 100, ev: { n: 1 } },
    { space: 'a', x: 101, z: 101, ev: { n: 2 } },
    { space: 'a', x: -300, z: -300, ev: { n: 3 } },
    { space: 'b', x: 0, z: 0, ev: { n: 4 } },
  ];
  const layers = { terrain: true, cities: true, landmarks: true, scenes: true, player: true };
  const hits = [];
  const view = { land, x0: -500, z0: -500, k: 1, w: 1000, h: 1000, u: 1, mini: false };
  const g = countingContext();
  paintLandSheet(g, view, { layers, hits, marks, here: true, visitor: { x: 0, z: 50, yaw: 0 } });
  assert.deepEqual(
    hits.map(h => (h.loc ? h.loc.name : h.cluster ? `${h.cluster.list.length} marks` : `mark ${h.ev.n}`)),
    ['Town', 'Tower', '2 marks', 'mark 3'],
  );
  const filteredHits = [];
  paintLandSheet(g, view, {
    layers,
    hits: filteredHits,
    marks,
    placeOpen: loc => loc.name !== 'Tower',
    here: true,
    visitor: { x: 0, z: 50, yaw: 0 },
  });
  assert.deepEqual(
    filteredHits.map(h => (h.loc ? h.loc.name : h.cluster ? `${h.cluster.list.length} marks` : `mark ${h.ev.n}`)),
    ['Town', '2 marks', 'mark 3'],
    'placeOpen omits hidden places from the sheet and its hits',
  );
  const mini = countingContext();
  paintLandSheet(mini, { ...view, mini: true }, { layers: {}, hits: [], marks });
  assert.equal(mini.calls.fillText ?? 0, 0, 'the mini-map writes no names');
});

test('the panel picks a mark, zooms on a counted mark, offers a spot elsewhere, and paints the open sheet', () => {
  const land = { id: 'a', x0: 0, z0: 0, size: 1000 };
  const card = { root: { hidden: true }, name: {}, kind: {}, desc: {}, go: {} };
  const painted = [];
  const panel = createMapPanel({ state: createMapState({ view: 'region', land }), host: { requestAnimationFrame: fn => fn() } });
  const canvas = { getContext: () => ({}) };
  panel.attach(
    { canvas, card },
    {
      isOpen: () => true,
      measure: () => ({ w: 500, h: 500, dpr: 1 }),
      paintRegion: (g, v) => painted.push(['region', v.k]),
      paintWorld: (g, v) => painted.push(['world', v.k]),
      spot: (view, l, x, z) => ({ name: 'spot', kind: view, x, z }),
      selectionOf: hit => ({ name: hit.name, kind: 'Place' }),
      canGo: sel => sel.name !== 'spot',
      goLabel: () => 'Go',
    },
  );
  const { state } = panel;
  state.w = state.h = 500;
  panel.update(0.016);
  assert.deepEqual(painted, [['region', 0.5]]);
  state.hits.push({ x: 100, y: 100, r: 10, name: 'Hall' }, { x: 300, y: 300, r: 10, cluster: { wx: 600, wz: 610 } });
  panel.tap(101, 99);
  assert.deepEqual([state.sel.name, card.root.hidden, card.name.textContent, card.go.hidden], ['Hall', false, 'Hall', false]);
  panel.tap(300, 302);
  assert.deepEqual([state.sel, card.root.hidden, state.cx, state.cz, state.zoom], [null, true, 600, 610, CLUSTER_ZOOM_STEP]);
  panel.tap(20, 40);
  assert.deepEqual([state.sel.name, state.sel.x, state.sel.z, card.go.hidden], ['spot', 40, 80, true]);
  panel.setView('world');
  assert.equal(state.sel, null);
  panel.update(0.016);
  assert.equal(painted.at(-1)[0], 'world');
});

test("the card offers a pick's article where it has one, and reading it hands the pick to the world", () => {
  const button = () => {
    const el = { hidden: true, on: {} };
    el.addEventListener = (type, fn) => (el.on[type] = fn);
    el.removeEventListener = type => delete el.on[type];
    return el;
  };
  const card = { root: { hidden: true }, name: {}, kind: {}, desc: {}, go: button(), read: button(), close: button() };
  const read = [];
  const panel = createMapPanel({ host: { requestAnimationFrame: fn => fn() } });
  panel.attach({ card }, { canGo: () => true, goLabel: () => 'Go', canRead: sel => !!sel.page, read: sel => read.push(sel.page) });
  panel.bind();
  panel.select({ name: 'Hall', kind: 'Place', page: 'place/hall' });
  assert.equal(card.read.hidden, false);
  card.read.on.click();
  assert.deepEqual(read, ['place/hall']);
  panel.select({ name: 'spot', kind: 'Ground' });
  assert.equal(card.read.hidden, true, 'a spot of ground has no article');
  panel.dispose();
  assert.equal(card.read.on.click, undefined);
});

test('paintSpaceSheet renders procedural ground, compact mini-maps zoom in, and findLandAtAtlas skips unframed sheets', () => {
  let imageData = null;
  const host = {
    document: {
      createElement() {
        return {
          width: 0,
          height: 0,
          getContext() {
            return {
              createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
              putImageData(img) {
                imageData = img;
              },
            };
          },
        };
      },
    },
  };
  const space = {
    ground: () => -20, // the visitor is underground but the chart still shows the surface
    mapGround: (x, z) => 2 - Math.hypot(x, z) * 0.05,
    mapTint: (_x, _z, h) => (h > 0 ? [180, 160, 120] : [80, 90, 95]),
    waterLevel: 0,
  };
  const canvas = paintSpaceSheet(space, true, { x0: -100, z0: -100, size: 200, stride: 16, host });
  assert.equal(canvas.width, 16);
  assert.equal(imageData.data.length, 16 * 16 * 4);
  // Centre pixel is above water (warm earth), corner pixel is underwater (blue-tinted).
  const mid = (8 * 16 + 8) * 4;
  assert.ok(imageData.data[mid] > imageData.data[mid + 2]);
  assert.ok(imageData.data[2] > imageData.data[0]);

  // Compact space scales mini-map radius down so the chart fills the dial.
  const view = {};
  const miniCanvas = { clientWidth: 118, width: 0, height: 0, getContext: () => countingContext() };
  const compactRim = paintMiniMap(miniCanvas, view, {
    centre: { x: 0, z: 0, yaw: 0 },
    land: { id: 'camp', size: 200 },
    paintSheet: () => {},
    host: { devicePixelRatio: 1 },
  });
  assert.equal(compactRim, 90);

  // findLandAtAtlas ignores sheets without fromAtlas.
  const hit = findLandAtAtlas(
    [
      { id: 'camp', x0: -100, z0: -100, size: 200 },
      { id: 'main', x0: 0, z0: 0, size: 100, fromAtlas: (x, y) => [x, y] },
    ],
    50,
    50,
  );
  assert.equal(hit.id, 'main');
});

test('the fit-to-screen control returns both sheets to their initial zoom and position', () => {
  const button = () => {
    const el = { on: {} };
    el.addEventListener = (type, fn) => (el.on[type] = fn);
    el.removeEventListener = type => delete el.on[type];
    return el;
  };
  const zoomFit = button();
  const land = { id: 'a', x0: -400, z0: -400, size: 800 };
  const state = createMapState({ view: 'world', land, worldX: 1000, worldY: 600 });
  const panel = createMapPanel({ state, worldSheet: { w: 2000, h: 1200 }, host: { requestAnimationFrame: fn => fn() } });
  panel.attach(
    { zoomFit },
    {
      visitorOnLand: l => (l === land ? { x: 120, z: -80 } : null),
    },
  );
  panel.bind();
  state.wz = 5;
  state.wx = 250;
  state.wy = 900;
  state.aim = [250, 900];
  zoomFit.on.click();
  assert.deepEqual([state.wz, state.wx, state.wy, state.aim], [1, 1000, 600, null]);

  state.view = 'region';
  state.zoom = 4;
  state.cx = 300;
  state.cz = 250;
  zoomFit.on.click();
  assert.deepEqual([state.zoom, state.cx, state.cz], [1, 120, -80]);

  state.land = { id: 'b', x0: 100, z0: 200, size: 600 };
  state.zoom = 3;
  state.cx = 500;
  state.cz = 700;
  zoomFit.on.click();
  assert.deepEqual([state.zoom, state.cx, state.cz], [1, 400, 500]);
  panel.dispose();
});

test('createAtlasRelief warms via worker ImageBitmap, serves voyages without Path2D, and closes bitmap on miss/clear', async () => {
  let closed = 0;
  let terminated = 0;
  let revoked = 0;
  let posted = null;
  const fakeBitmap = {
    width: 400,
    height: 260,
    close() {
      closed++;
    },
  };
  class FakeWorker {
    constructor(url) {
      this.url = url;
    }
    postMessage(msg) {
      posted = msg;
      queueMicrotask(() => this.onmessage?.({ data: { key: msg.key, bitmap: fakeBitmap } }));
    }
    terminate() {
      terminated++;
    }
  }
  class FakePath2D {
    moveTo() {}
    lineTo() {}
    closePath() {}
  }
  const host = {
    Worker: FakeWorker,
    Blob: class FakeBlob {
      constructor(parts) {
        this.parts = parts;
      }
    },
    URL: {
      createObjectURL: () => 'blob:atlas-test',
      revokeObjectURL: () => revoked++,
    },
    OffscreenCanvas: function FakeOffscreenCanvas() {},
    Path2D: FakePath2D,
    document: {
      createElement() {
        return { width: 0, height: 0, getContext: () => countingContext() };
      },
    },
  };
  const relief = createAtlasRelief({
    sheetWidth: 1000,
    sheetHeight: 650,
    lands: [
      {
        poly: [
          [100, 100],
          [400, 100],
          [400, 300],
          [100, 300],
        ],
      },
    ],
    routes: [
      {
        n: 'Sea Way',
        pts: [
          [50, 50],
          [250, 250],
          [500, 250],
        ],
      },
    ],
    extraShapes: [{ kind: 'ellipse', fill: '#3f7f9e', x: 200, y: 200, rx: 20, ry: 12 }],
    host,
  });
  const view = { x0: 0, z0: 0, k: 0.4, w: 400, h: 260, u: 1 };
  const ok = await relief.warm(view);
  assert.equal(ok, true);
  assert.equal(terminated, 1);
  assert.equal(revoked, 1);
  assert.equal(posted.params.extraShapes.length, 1);
  assert.equal(relief.getCanvas(view), fakeBitmap, 'cache hit returns pre-rendered ImageBitmap');
  assert.equal(relief.getVoyages(view).length, 1, 'voyages read cached routes without building main-thread Path2D');

  // Cache miss on zoom closes the warmed bitmap and paints synchronously onto a canvas.
  const zoomed = { x0: 50, z0: 20, k: 1.2, w: 400, h: 260, u: 1 };
  const canvas = relief.getCanvas(zoomed);
  assert.equal(closed, 1, 'bitmap closed on cache miss');
  assert.equal(canvas.width, 400);

  relief.clearCache();
  assert.equal(canvas.width, 0, 'clearCache releases canvas backing store');
});

test('fitMapCanvas skips redundant size writes and mapPanel guards zero size, static world repaints, and hidden size prediction', async () => {
  let widthWrites = 0;
  let heightWrites = 0;
  let wVal = 0;
  let hVal = 0;
  const canvas = {
    style: {},
    get width() {
      return wVal;
    },
    set width(v) {
      widthWrites++;
      wVal = v;
    },
    get height() {
      return hVal;
    },
    set height(v) {
      heightWrites++;
      hVal = v;
    },
    getContext: () => ({}),
  };
  const parent = { clientWidth: 800 };
  const box = { clientWidth: 600, clientHeight: 400, parentNode: parent };
  const host = {
    devicePixelRatio: 2,
    innerHeight: 900,
    getComputedStyle: () => ({ flexDirection: 'row' }),
    requestAnimationFrame: fn => fn(),
  };
  fitMapCanvas(canvas, box, { host });
  fitMapCanvas(canvas, box, { host });
  assert.deepEqual([widthWrites, heightWrites, wVal, hVal], [1, 1, 1200, 800]);

  const panelEl = { hidden: true, style: {} };
  let worldPaints = 0;
  let rafCount = 0;
  const state = createMapState({ view: 'world', worldX: 500, worldY: 300 });
  const panel = createMapPanel({
    state,
    worldSheet: { w: 1000, h: 600 },
    host: {
      ...host,
      requestAnimationFrame: fn => {
        rafCount++;
        return fn();
      },
    },
  });
  panel.attach(
    { panel: panelEl, canvas, box },
    {
      isOpen: () => true,
      paintWorld: () => worldPaints++,
      visitor: () => ({ x: 0, z: 0, yaw: 0 }),
      visitorOnWorld: () => [500, 300],
    },
  );
  // Predict world view while panel is hidden; panel stays hidden afterward.
  let openNow = false;
  const panel2 = createMapPanel({
    state: createMapState({ view: 'world', worldX: 500, worldY: 300 }),
    worldSheet: { w: 1000, h: 600 },
    host: {
      ...host,
      requestAnimationFrame: fn => {
        rafCount++;
        return fn();
      },
    },
  });
  let primed = 0;
  panel2.attach(
    { panel: panelEl, canvas, box },
    {
      isOpen: () => openNow,
      paintWorld: () => primed++,
      visitor: () => ({ x: 0, z: 0, yaw: 0 }),
      visitorOnWorld: () => [500, 300],
    },
  );
  const predicted = panel2.predictWorldView();
  assert.equal(panelEl.hidden, true);
  assert.deepEqual([predicted.w, predicted.h, predicted.u], [1200, 800, 2]);
  assert.equal(await panel2.primeWorld(predicted), true);
  assert.equal(primed, 1);
  openNow = true;
  assert.equal(await panel2.primeWorld(predicted), false, 'primeWorld skips when panel is already open');
  panel2.open();
  panel2.update(0.016);
  assert.equal(primed, 1, 'opening after primeWorld with unchanged state skips redundant world repaint');
  panel2.zoom(1.5);
  panel2.update(0.016);
  assert.equal(primed, 2, 'zooming after primeWorld repaints immediately');

  // open() calls fit() once without scheduling a redundant rAF(fit).
  panel.open();
  assert.equal(rafCount, 0);

  // First update paints; repeated idle updates skip redundant static repaints; zoom marks dirty and repaints.
  panel.update(0.016);
  panel.update(0.016);
  panel.update(0.016);
  assert.equal(worldPaints, 1);
  panel.zoom(1.5);
  panel.update(0.016);
  assert.equal(worldPaints, 2);
});

test('the closed world sheet is painted in steps, given up when the panel opens, and painted whole by an open one', async () => {
  let open = false,
    rests = 0,
    steps = 0;
  const context = {},
    canvas = { width: 0, height: 0, getContext: () => context },
    panel = createMapPanel({
      state: createMapState({ view: 'world', worldX: 500, worldY: 300 }),
      worldSheet: { w: 1000, h: 600 },
      host: {},
    });
  panel.attach(
    { canvas },
    {
      isOpen: () => open,
      measure: () => ({ w: 1000, h: 600, dpr: 1 }),
      visitor: () => ({ x: 0, z: 0, yaw: 0 }),
      *paintWorld() {
        for (let i = 0; i < 4; i++) {
          const until = performance.now() + 4;
          while (performance.now() < until); // longer than the page may be held
          steps++;
          yield;
        }
      },
    },
  );
  const rest = async () => void rests++;
  assert.equal(await panel.primeWorld(panel.predictWorldView(), rest), true);
  assert.deepEqual([steps, rests >= 3], [4, true], 'a rest between the steps');
  steps = 0;
  const opened = async () => void (open = true);
  assert.equal(await panel.primeWorld(panel.predictWorldView(), opened), false);
  assert.equal(steps, 1, 'given up at the first rest');
  panel.update(0.016);
  assert.equal(steps, 5, 'the open panel paints it whole');
});

test('the strokes of a closed sheet are drawn within the steps that make them, so that many names do not come to one held frame', async () => {
  let owed = 0,
    most = 0,
    rests = 0;
  class Canvas {
    getContext() {
      return {
        drawImage() {
          most = Math.max(most, owed);
          const until = performance.now() + owed / 4; // each name a quarter of a millisecond of the card's
          while (performance.now() < until);
          owed = 0;
        },
      };
    }
  }
  const panel = createMapPanel({
    state: createMapState({ view: 'world', worldX: 500, worldY: 300 }),
    worldSheet: { w: 1000, h: 600 },
    host: { OffscreenCanvas: Canvas },
  });
  panel.attach(
    { canvas: { width: 0, height: 0, getContext: () => ({}) } },
    {
      isOpen: () => false,
      measure: () => ({ w: 1000, h: 600, dpr: 1 }),
      visitor: () => ({ x: 0, z: 0, yaw: 0 }),
      *paintWorld() {
        for (let i = 0; i < 12; i++) {
          owed += 8;
          yield 8;
        }
      },
    },
  );
  assert.equal(await panel.primeWorld(panel.predictWorldView(), async () => void rests++), true);
  assert.deepEqual([most, rests >= 5], [16, true]);
});
