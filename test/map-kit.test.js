import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import {
  clampViewCenter,
  clusterMapPoints,
  fitMapDimensions,
  frameMapSheet,
  pickMapHit,
  rectUnionOutline,
  sheetMaxZoom,
  sheetMinZoom,
} from '../runtime/maps/map-view.js';
import { COMPASS_WINDS, describeMapSpot, findLandAtAtlas, formatSpotCard, isOnLand, landOffCentre } from '../runtime/maps/map-spot.js';
import {
  brokenCoast,
  buildAtlasMarks,
  rangePeaks,
  routeLength,
  routeMidpoint,
  scatterReliefMarks,
  shadeTerrainPixel,
} from '../runtime/maps/map-relief.js';
import { createMapLabelSet, spacedCaps, turnAlongLine } from '../rendering/maps/map-labels.js';

test('map view framing clamps centre and computes scale for cover and whole modes', () => {
  assert.equal(clampViewCenter(10, 200, 0, 100), 50);
  assert.equal(clampViewCenter(5, 40, 0, 100), 20);
  assert.equal(clampViewCenter(95, 40, 0, 100), 80);

  const view = {};
  const [mx, mz] = frameMapSheet(view, {
    cx: 0,
    cz: 0,
    zoom: 1,
    originX: 0,
    originZ: 0,
    sheetWidth: 2000,
    sheetHeight: 1300,
    canvasWidth: 1000,
    canvasHeight: 650,
    dpr: 2,
    whole: true,
  });
  assert.equal(view.k, 0.5);
  assert.equal(mx, 1000);
  assert.equal(mz, 650);
  assert.equal(view.x0, 0);
  assert.equal(view.z0, 0);
  assert.equal(view.mini, false);

  const dims = fitMapDimensions({
    stacked: true,
    parentWidth: 400,
    boxWidth: 300,
    boxHeight: 500,
    viewportHeight: 600,
    devicePixelRatio: 3,
  });
  assert.equal(dims.cssWidth, 400);
  assert.equal(dims.cssHeight, 312);
  assert.equal(dims.dpr, 2);
  assert.equal(dims.pixelWidth, 800);
  assert.equal(dims.pixelHeight, 624);

  assert.equal(sheetMinZoom(1000, 500), 0.5);
  assert.equal(sheetMaxZoom(2000), 9);
  assert.equal(sheetMaxZoom(8000), 20);
});

test('hit picking, marker clustering, and orthogonal frame outlines', () => {
  const hit = pickMapHit(
    [
      { x: 100, y: 100, r: 10, id: 'a' },
      { x: 112, y: 100, r: 10, id: 'b' },
    ],
    109,
    100,
    1,
    8,
  );
  assert.equal(hit.id, 'b');
  assert.equal(pickMapHit([{ x: 100, y: 100, r: 5 }], 200, 200, 1, 8), null);

  const clusters = clusterMapPoints(
    [
      { x: 0, z: 0 },
      { x: 4, z: 3 },
      { x: 100, z: 100 },
    ],
    x => x,
    z => z,
    15,
  );
  assert.equal(clusters.length, 2);
  assert.equal(clusters[0].list.length, 2);
  assert.equal(clusters[0].wx, 2);

  // Two overlapping squares produce one outer perimeter (no interior shared segments).
  const segs = rectUnionOutline([
    { x: 0, y: 0, side: 100 },
    { x: 50, y: 0, side: 100 },
  ]);
  assert.equal(segs.length, 16); // 4 edges of the 150x100 merged rectangle
});

test('map spot locates lands and describes bearings relative to named places', () => {
  const landA = {
    id: 'isle',
    name: 'Harbour Isle',
    x0: -500,
    z0: -500,
    size: 1000,
    fromAtlas: (x, y) => [(x - 100) * 10, (y - 100) * 10],
  };
  const landB = {
    id: 'bay',
    name: 'Outer Bay',
    x0: -500,
    z0: -500,
    size: 1000,
    fromAtlas: (x, y) => [(x - 130) * 10, (y - 100) * 10],
  };
  assert.equal(isOnLand(landA, 0, 0), true);
  assert.equal(isOnLand(landA, 600, 0), false);
  assert.equal(landOffCentre(landA, 0, 0), 0);
  assert.equal(findLandAtAtlas([landA, landB], 105, 100), landA);
  assert.equal(findLandAtAtlas([landA, landB], 135, 100), landB);
  assert.equal(findLandAtAtlas([landA, landB], 900, 900), null);

  const named = [{ name: 'Porthaven', x: 0, z: 0 }];
  const near = describeMapSpot({ land: landA, x: 5, z: -5, namedPlaces: named });
  assert.equal(near.where, 'near Porthaven');
  const north = describeMapSpot({ land: landA, x: 0, z: -200, namedPlaces: named });
  assert.equal(north.where, 'north of Porthaven');
  const card = formatSpotCard({ land: landA, x: 200, z: 0, at: { x: 200, z: 0 }, namedPlaces: named });
  assert.equal(card.name, 'East of Porthaven');
  assert.equal(COMPASS_WINDS.length, 8);
});

test('atlas relief generation and terrain pixel shading are deterministic', () => {
  const poly = [
    [100, 100],
    [300, 100],
    [300, 260],
    [100, 260],
  ];
  const coastA = brokenCoast({ poly }, mulberry32(42));
  const coastB = brokenCoast({ poly }, mulberry32(42));
  assert.deepEqual(coastA, coastB);
  assert.ok(coastA.length > poly.length);

  const peaks = [];
  rangePeaks(
    mulberry32(7),
    {
      pts: [
        [120, 140],
        [260, 180],
      ],
      w: 12,
    },
    peaks,
  );
  assert.ok(peaks.length > 0);

  const trees = [];
  scatterReliefMarks(mulberry32(9), { at: [200, 200], r: [25, 20] }, 6, 2, trees);
  assert.ok(trees.length > 0);

  assert.deepEqual(
    routeMidpoint([
      [0, 0],
      [50, 100],
      [100, 0],
    ]),
    [50, 50],
  );
  assert.equal(
    routeLength([
      [0, 0],
      [3, 4],
      [3, 14],
    ]),
    15,
  );

  const marks = buildAtlasMarks({
    lands: [{ poly }],
    relief: [
      {
        k: 'range',
        pts: [
          [120, 140],
          [260, 180],
        ],
        w: 10,
      },
      { k: 'forest', at: [180, 200], r: [20, 15] },
      { k: 'desert', at: [240, 220], r: [20, 15] },
    ],
    routes: [
      {
        pts: [
          [20, 20],
          [80, 90],
        ],
      },
    ],
    seed: 123,
  });
  assert.ok(marks.peaks.length > 0 && marks.trees.length > 0 && marks.dunes.length > 0);
  assert.equal(marks.routes.length, 1);

  const dry = [0, 0, 0];
  const wet = [0, 0, 0];
  const fakeLand = {
    stride: 4,
    colors: new Uint8Array(4 * 4 * 3).fill(180),
    normal: (_, out) => {
      out[0] = 0;
      out[1] = 1;
      out[2] = 0;
      return out;
    },
    depth: k => (k === 0 ? -1 : 4),
  };
  shadeTerrainPixel(fakeLand, 0, true, dry);
  shadeTerrainPixel(fakeLand, 1, true, wet);
  assert.ok(wet[2] > dry[2] * 0.5 && wet[0] < dry[0]);

  assert.equal(spacedCaps('north'), 'N O R T H');
  assert.ok(Math.abs(turnAlongLine(10, 0, 0, 0)) < 1e-9);
});

test('paintLandSheet draws optional surrounding extras beneath the main land sheet', async () => {
  const { paintLandSheet } = await import('../rendering/maps/map-land-sheet.js');
  const drawn = [];
  const g = new Proxy(
    {
      drawImage(img, x, y, w, h) {
        drawn.push({ img, x, y, w, h });
      },
      measureText: () => ({ width: 20 }),
    },
    {
      get(target, prop) {
        return prop in target ? target[prop] : () => {};
      },
    },
  );
  const outer = { id: 'outer' },
    outerFlat = { id: 'outer-flat' },
    beyond = { id: 'beyond' },
    main = { id: 'main' },
    mainFlat = { id: 'main-flat' };
  const land = {
    id: 'test',
    x0: 1000,
    z0: -500,
    size: 1000,
    base: main,
    extras: [
      { base: outer, flat: outerFlat, x0: 0, z0: -1500, size: 3000 },
      { base: beyond, x0: 500, z0: -500, size: 500 },
    ],
    rivers: [],
    roads: [],
    locations: [],
  };
  paintLandSheet(g, { land, x0: 800, z0: -500, k: 0.5, w: 200, h: 200, u: 2, mini: true }, { layers: { terrain: true }, hits: [] });
  assert.deepEqual(
    drawn.map(d => d.img.id),
    ['outer', 'beyond', 'main'],
    'mini-map draws outer, beyond, then main base in order',
  );
  assert.equal(drawn[1].x, (500 - 800) * 0.5);
  drawn.length = 0;
  paintLandSheet(
    g,
    { land, x0: 800, z0: -500, k: 0.5, w: 200, h: 200, u: 2, mini: false },
    { layers: { terrain: false }, hits: [], plain: () => mainFlat },
  );
  assert.deepEqual(
    drawn.map(d => d.img.id),
    ['outer-flat', 'beyond', 'main-flat'],
    'parchment mode uses flat extras where present',
  );
});

test('a name that must be written lies over a mark before over another name', () => {
  const drawn = [];
  const ctx = { font: '', measureText: text => ({ width: text.length * 6 }) };
  const names = createMapLabelSet(ctx, 600, 400, 1, {
    reserved: [],
    drawLabel: (g, text, x, y, px, italic, color, align) => drawn.push({ text, x, y, px, align }),
  });
  const cities = ['Delft', 'Hamilton', 'Santa Ana', 'Lisbon', 'Porto Novo'];
  cities.forEach((name, i) => names.keep(300 + i * 9, 200 + (i % 2) * 7, 12));
  cities.forEach((name, i) => names.beside(name, 300 + i * 9, 200 + (i % 2) * 7, 10, { gap: 12, must: true }));
  names.flush();
  assert.equal(drawn.length, cities.length);
  const boxes = drawn.map(({ text, x, y, px, align }) => {
    const w = text.length * 6,
      x0 = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
    return [x0, y - px / 2, x0 + w, y + px / 2];
  });
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const [a, b] = [boxes[i], boxes[j]];
      assert.ok(a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1], `${cities[i]} and ${cities[j]}`);
    }
});

test('a name that must be written stays beside its own mark while no other name is in the way', () => {
  const drawn = [];
  const ctx = { font: '', measureText: text => ({ width: text.length * 6 }) };
  const names = createMapLabelSet(ctx, 600, 400, 1, { reserved: [], drawLabel: (g, text, x, y) => drawn.push({ text, x, y }) });
  for (let dx = -60; dx <= 60; dx += 20) for (let dy = -30; dy <= 30; dy += 10) names.keep(300 + dx, 200 + dy, 4); // marks on every side
  names.beside('Southampton', 300, 200, 10, { gap: 12, must: true });
  names.flush();
  assert.ok(Math.abs(drawn[0].y - 200) <= 12 * 1.9 && Math.abs(drawn[0].x - 300) <= 12, JSON.stringify(drawn[0]));
});

test('on a round sheet a name takes the side that lies within the circle, and one with no such side is left out', () => {
  const ctx = { measureText: text => ({ width: text.length * 6 }) },
    placed = [];
  for (const round of [false, true]) {
    const names = createMapLabelSet(ctx, 200, 200, 1, { reserved: [], round, drawLabel() {} });
    placed.push([names.beside('The old gate', 160, 60, 10, { gap: 12 }), names.beside('The recruiting booth', 100, 4, 10, { gap: 12 })]);
  }
  const [[square], [turned, atRim]] = placed;
  assert.ok(square, 'a square sheet has room for it');
  assert.ok(Math.hypot(Math.abs(turned.x - 100) + 36, turned.y - 100) <= 100, JSON.stringify(turned));
  assert.equal(atRim, null);
});

test('a distant sight has a bearing on each map, picked on the large one at the rim', async () => {
  const { paintLandSheet } = await import('../rendering/maps/map-land-sheet.js'),
    ridge = { name: 'Ridge', x: 0, z: 0, sight: [3100, 240, 0], kind: 'landmark' },
    land = { base: {}, x0: -200, z0: -200, size: 400, locations: [ridge], roads: [], rivers: [] },
    hits = [],
    labels = [],
    pen = new Proxy(
      { measureText: () => ({ width: 30 }), fillText: text => labels.push(text) },
      {
        get: (ctx, key) => ctx[key] ?? (() => {}),
      },
    );
  for (const mini of [true, false]) {
    labels.length = 0;
    paintLandSheet(
      pen,
      { land, x0: -100, z0: -100, k: 1, w: 200, h: 200, u: 1, mini },
      { layers: { terrain: true, landmarks: true }, hits, miniNames: true },
    );
    assert.ok(labels.includes('Ridge'));
    if (mini) assert.equal(hits.length, 0);
    else assert.ok(hits.some(({ x, y, loc }) => x > 125 && x <= 145 && y === 100 && loc === ridge));
  }
  // The same view on a dense phone display, with a bearing across the third zoom button.
  for (const u of [1, 3]) {
    ridge.sight = [3000, 240, -500];
    hits.length = 0;
    paintLandSheet(pen, { land, x0: -380, z0: -167, k: u, w: 760 * u, h: 334 * u, u }, { layers: { landmarks: true }, hits });
    assert.equal(hits.length, 2);
    for (const mark of hits) assert.ok(mark.x <= 710 * u || mark.y >= 134 * u);
    const [arrow] = hits;
    assert.ok(arrow.x >= 690 * u);
    assert.ok(Math.abs((arrow.y - 167 * u) * 6 + (arrow.x - 380 * u)) < 1e-6);
  }
});

test('a crowded rim has diagonal room for a bearing but never writes over an obstacle', () => {
  const pen = { measureText: () => ({ width: 50 }) },
    label = reserved => createMapLabelSet(pen, 200, 100, 1, { reserved }).beside('Summit', 100, 15, 11, { gap: 10, rim: true });
  const at = label([
    [0, 0, 100, 100],
    [100, 0, 200, 23],
  ]);
  assert.ok(at && at.x > 100 && at.y > 23);
  assert.equal(label([[0, 0, 200, 100]]), null);
});
