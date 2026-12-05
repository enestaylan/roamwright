import {
  bearingOf,
  bindLegendSwitches,
  createAtlasRelief,
  createCompassStrip,
  createMapLabelSet,
  createMapPanel,
  createMapState,
  createNoise,
  createWhereabouts,
  distanceText,
  drawLegendGlyphs,
  drawMapCompass,
  drawMapGlyph,
  drawMapLabel,
  formatSpotCard,
  mapLegendRows,
  mulberry32,
  paintLandSheet,
  paintMapPick,
  paintMapVisitor,
  paintMiniMap,
  paintTerrainSheet,
  rectUnionOutline,
  roundedDistance,
  showMapLayers,
  spacedCaps,
} from 'roamwright';
import { spacedCurve } from 'roamwright/math/curve.js';
import { clamp, sstep } from 'roamwright/math/scalar.js';
import { readSeed } from './stage.js';

const seed = readSeed(42);
const random = mulberry32(seed);
const noise = createNoise(seed);

const byId = id => document.getElementById(id);
const canvas = byId('sheet');
const miniCanvas = byId('mini');
const [whereLine, pickCard, pickName, pickKind, pickDesc] = ['where-line', 'pick-card', 'pick-name', 'pick-kind', 'pick-desc'].map(byId);
const pairs = flat => Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2], flat[i * 2 + 1]]);

const SHEET_W = 1600;
const SHEET_H = 1000;
const LAND_SIZE = 2000;
const STRIDE = 192;
// The layers the land's sheet shows, and the rows of its legend that switch them.
const LAND_LAYERS = ['terrain', 'rivers', 'roads', 'cities', 'landmarks', 'enter', 'regions', 'scenes', 'player', 'waypoint'];
const LEGEND_ROWS = [
  { id: 'rivers', label: 'Rivers', group: 'The land' },
  { id: 'roads', label: 'Roads', group: 'The land' },
  { id: 'regions', label: 'Regions', group: 'The land' },
  { id: 'cities', label: 'Towns', group: 'Places' },
  { id: 'landmarks', label: 'Landmarks', group: 'Places' },
  { id: 'scenes', label: 'Events', group: 'Places' },
  { id: 'waypoint', label: 'Way to Ridgekeep', group: 'You' },
];
// Where the visitor is led: the watchtower on the northern crest.
const waypoint = { x: 240, z: -180 };

// Generate a seeded western continent and eastern archipelago with bays and peninsulas.
function makeIslandPoly(cx, cy, rx, ry, sides, lobeAmp = 0.28, phase = 0) {
  const poly = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const lobe = 1 + lobeAmp * Math.sin(a * 2 + phase) + 0.14 * Math.cos(a * 3 - phase * 0.7);
    const warp = (0.76 + 0.36 * noise.fbm(Math.cos(a) * 1.6 + cx * 0.01, Math.sin(a) * 1.6 + cy * 0.01, 3, 19)) * lobe;
    poly.push([cx + Math.cos(a) * rx * warp, cy + Math.sin(a) * ry * warp]);
  }
  return poly;
}

const westPoly = makeIslandPoly(440, 490, 310, 240, 18, 0.24, 0.4);
const eastPoly = makeIslandPoly(1145, 490, 275, 245, 16, 0.22, -0.8);
const islePoly = makeIslandPoly(830, 755, 108, 66, 11, 0.18, 1.1);

const frameBox = { x: 960, y: 290, side: 360 };
const frameOutline = rectUnionOutline([frameBox]);

const atlasRelief = createAtlasRelief({
  sheetWidth: SHEET_W,
  sheetHeight: SHEET_H,
  seed: seed * 17 + 4411,
  lands: [{ poly: westPoly }, { poly: eastPoly }, { poly: islePoly }],
  relief: [
    {
      k: 'range',
      pts: pairs([280, 360 + (random() - 0.5) * 40, 430, 430 + (random() - 0.5) * 40, 560, 560 + (random() - 0.5) * 30]),
      w: 28,
      size: 6,
    },
    {
      k: 'range',
      pts: pairs([1020, 350 + (random() - 0.5) * 30, 1180, 410 + (random() - 0.5) * 30, 1280, 520 + (random() - 0.5) * 30]),
      w: 22,
      size: 5.5,
    },
    { k: 'forest', at: [390, 570], r: [95, 75], turn: 0.25 },
    { k: 'forest', at: [1090, 540], r: [85, 65], turn: -0.3 },
    { k: 'desert', at: [570, 390], r: [88, 62], turn: -0.2 },
    { k: 'plateau', at: [1220, 580], r: [52, 34], turn: 0.35 },
    { k: 'water', at: [1135, 470], r: [32, 22], turn: 0.1 },
  ],
  rivers: [pairs([420, 440, 480, 500, 540, 560, 620, 620, 690, 660]), pairs([1150, 390, 1135, 470, 1080, 540, 1010, 610])],
  routes: [
    { n: 'Eastbound Merchant Passage', book: 1, pts: pairs([690, 640, 835, 665, 980, 585]) },
    { n: 'Northern Trade Run', book: 2, pts: pairs([660, 360, 810, 285, 985, 360]) },
  ],
});

// Bake a procedural island heightfield for the Terrain sheet and Parchment views.
const heights = new Float32Array(STRIDE * STRIDE);
const colors = new Uint8Array(STRIDE * STRIDE * 3);
for (let j = 0; j < STRIDE; j++) {
  for (let i = 0; i < STRIDE; i++) {
    const nx = (i / (STRIDE - 1)) * 2 - 1;
    const nz = (j / (STRIDE - 1)) * 2 - 1;
    const radial = Math.hypot(nx * 1.05, nz * 1.15);
    const shape = 1 - sstep(0.42, 0.94, radial + 0.16 * noise.fbm(nx * 2.2, nz * 2.2, 3, 31));
    const ridge = 42 * noise.ridged(nx * 2.8, nz * 2.8, 4, 17);
    const h = -12 + shape * (24 + ridge + 14 * noise.fbm(nx * 3.4, nz * 3.4, 3, 5));
    const k = j * STRIDE + i;
    heights[k] = h;
    const meadow = sstep(2, 16, h);
    const rock = sstep(28, 46, h);
    colors[k * 3] = clamp(Math.round(196 * (1 - meadow) + 122 * meadow * (1 - rock) + 150 * rock), 0, 255);
    colors[k * 3 + 1] = clamp(Math.round(178 * (1 - meadow) + 142 * meadow * (1 - rock) + 146 * rock), 0, 255);
    colors[k * 3 + 2] = clamp(Math.round(132 * (1 - meadow) + 92 * meadow * (1 - rock) + 138 * rock), 0, 255);
  }
}

const land = {
  id: 'isle',
  name: 'Alder Reach',
  x0: -LAND_SIZE / 2,
  z0: -LAND_SIZE / 2,
  size: LAND_SIZE,
  stride: STRIDE,
  colors,
  depth: k => -heights[k],
  normal(k, out) {
    const i = k % STRIDE;
    const j = (k / STRIDE) | 0;
    const hL = heights[j * STRIDE + Math.max(0, i - 1)];
    const hR = heights[j * STRIDE + Math.min(STRIDE - 1, i + 1)];
    const hU = heights[Math.max(0, j - 1) * STRIDE + i];
    const hD = heights[Math.min(STRIDE - 1, j + 1) * STRIDE + i];
    const dx = (hL - hR) * 0.12;
    const dz = (hU - hD) * 0.12;
    const len = Math.hypot(dx, 1, dz);
    out[0] = dx / len;
    out[1] = 1 / len;
    out[2] = dz / len;
    return out;
  },
  toAtlas: (x, z) => [
    frameBox.x + ((x + LAND_SIZE / 2) / LAND_SIZE) * frameBox.side,
    frameBox.y + ((z + LAND_SIZE / 2) / LAND_SIZE) * frameBox.side,
  ],
  fromAtlas: (x, y) => [
    ((x - frameBox.x) / frameBox.side) * LAND_SIZE - LAND_SIZE / 2,
    ((y - frameBox.y) / frameBox.side) * LAND_SIZE - LAND_SIZE / 2,
  ],
};

const shadedSheet = paintTerrainSheet(land, true, { noise: noise.vnoise });
const parchmentSheet = paintTerrainSheet(land, false, { noise: noise.vnoise });

const atlasPlaces = [
  { n: 'Highhaven', x: 640, y: 610, k: 'cities', kind: 'Harbour city', desc: 'Walled trading port at the river mouth.' },
  { n: 'Cairnwatch', x: 350, y: 455, k: 'holy', kind: 'Sanctuary', desc: 'Stone citadel overlooking the western pass.' },
  { n: 'Alderford', x: 1090, y: 495, k: 'cities', kind: 'City', desc: 'Timber and stone town beside the central lake.' },
  { n: 'Saltmere', x: 1240, y: 435, k: 'town', kind: 'Town', desc: 'Quarry town below the eastern ridge.' },
  { n: 'South Beacon', x: 835, y: 745, k: 'enter', kind: 'Lighthouse', desc: 'Enterable stone tower guarding the channel.' },
  { n: 'Old Crossing', x: 520, y: 530, k: 'battle', kind: 'Historic ford', desc: 'Stone bridgehead across the valley river.' },
];

const landPlaces = [
  { id: 'alderford', space: 'isle', kind: 'city', name: 'Alderford', x: -120, z: 60, desc: 'Market town on the sheltered cove.' },
  {
    id: 'ridgekeep',
    space: 'isle',
    kind: 'landmark',
    name: 'Ridgekeep',
    x: 240,
    z: -180,
    enter: true,
    iso: true, // out in the country: named at any zoom
    desc: 'Enterable stone watchtower on the northern crest.',
  },
  {
    id: 'oldmill',
    space: 'isle',
    kind: 'landmark',
    name: 'The Old Mill',
    x: -340,
    z: -160,
    iso: true,
    desc: 'Watermill at the head of the valley stream.',
  },
  {
    id: 'cove',
    space: 'isle',
    kind: 'region',
    name: 'Emerald Reach',
    x: 60,
    z: 290,
    desc: 'Broad coastal grassland facing the south strait.',
  },
];

const landMarkers = [
  { space: 'isle', x: -170, z: 190, n: 1, title: 'Harbour Fair' },
  { space: 'isle', x: -150, z: 205, n: 2, title: 'Timber Quay' },
  { space: 'isle', x: 210, z: -140, n: 3, title: 'Signal Fire' },
];

// The land's own lines, spaced evenly so its sheet can draw them as smooth strokes.
land.roads = [{ fine: spacedCurve(pairs([-340, -160, -210, -50, -120, 60, 80, -30, 240, -180]), 6) }];
land.rivers = [{ fine: spacedCurve(pairs([160, -420, 60, -210, -10, -40, -90, 120, -180, 390]), 6), w: 15, name: 'Alder Water' }];
land.locations = landPlaces;
land.base = shadedSheet;

const visitor = { x: -40, z: 120, yaw: 0.45 };
const HIGHHAVEN = { x: 640, z: 610, world: true, name: 'Highhaven', kind: 'Harbour city', desc: 'Walled trading port at the river mouth.' };
const state = createMapState({ land, worldX: SHEET_W * 0.5, worldY: SHEET_H * 0.5, worldZoom: 8 });
showMapLayers(state, LAND_LAYERS);
const panel = createMapPanel({ state, worldSheet: { w: SHEET_W, h: SHEET_H } });

const wb = createWhereabouts({
  getLocations: () => landPlaces,
  getSpace: () => ({ id: 'isle', flyable: true, name: 'Alder Reach' }),
});
const compass = createCompassStrip({
  getStrip: () => document.getElementById('compass-strip'),
  getContainer: () => document.getElementById('compass'),
  getLocations: () => landPlaces,
  getCamera: () => visitor,
  getWaypoint: () => ({ pos: waypoint, title: 'Ridgekeep' }),
  kindOf: wb.kindOf,
  placeOf(loc, out) {
    if (!wb.placeOf(loc)) return false;
    out.x = wb.placeAt.x;
    out.z = wb.placeAt.z;
    return true;
  },
  bearingOf,
  roundDistance: roundedDistance,
  formatDistance: distanceText,
});
compass.build();

const legend = byId('legend');
legend.innerHTML = mapLegendRows(LEGEND_ROWS, 'button');
drawLegendGlyphs(legend, drawMapGlyph);
bindLegendSwitches(legend, state.layers);

// The canvas fills the window, at the screen's density.
function measure() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(Math.max(1, window.innerWidth) * dpr);
  canvas.height = Math.round(Math.max(1, window.innerHeight) * dpr);
  return { w: canvas.width, h: canvas.height, dpr };
}
window.addEventListener('resize', () => panel.fit());

// The atlas: its relief, the framed land that can be flown, the places of both continents and the visitor in the frame.
function paintAtlas(ctx, mv) {
  const X = x => (x - mv.x0) * mv.k;
  const Y = y => (y - mv.z0) * mv.k;
  const u = mv.u;
  state.hits.length = 0;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(atlasRelief.getCanvas(mv), 0, 0);

  // Framed explorable region overlay.
  ctx.fillStyle = 'rgba(98,230,203,.12)';
  ctx.fillRect(X(frameBox.x), Y(frameBox.y), frameBox.side * mv.k, frameBox.side * mv.k);
  ctx.strokeStyle = '#62e6cb';
  ctx.lineWidth = 1.8 * u;
  ctx.beginPath();
  for (let i = 0; i < frameOutline.length; i += 4) {
    ctx.moveTo(X(frameOutline[i]), Y(frameOutline[i + 1]));
    ctx.lineTo(X(frameOutline[i + 2]), Y(frameOutline[i + 3]));
  }
  ctx.stroke();

  const labels = createMapLabelSet(ctx, mv.w, mv.h, u);
  labels.on(spacedCaps('Westreach'), X(410), Y(485), 16 * u, { italic: true, must: true });
  labels.on(spacedCaps('East Isles'), X(1160), Y(690), 15 * u, { italic: true, must: true });
  labels.on('Alder Reach', X(frameBox.x + frameBox.side / 2), Y(frameBox.y) - 10 * u, 12 * u, { color: '#8ff0dc', must: true });

  for (const p of atlasPlaces) {
    const px = X(p.x);
    const py = Y(p.y);
    drawMapGlyph(ctx, p.k, px, py, u * (p.k === 'cities' ? 1.15 : 0.95));
    labels.keep(px, py, 8 * u);
    if (!(state.sel?.world && state.sel.name === p.n)) {
      labels.beside(p.n, px, py, (p.k === 'cities' ? 13 : 11) * u, { must: p.k === 'cities', gap: 13 });
    }
    state.hits.push({ x: px, y: py, r: 14 * u, sel: { x: p.x, z: p.y, world: true, name: p.n, kind: p.kind, desc: p.desc } });
  }

  const [vx, vy] = land.toAtlas(visitor.x, visitor.z);
  paintMapVisitor(ctx, X(vx), Y(vy), u, visitor.yaw);
  labels.keep(X(vx), Y(vy), 14 * u);
  labels.flush();
  drawMapCompass(ctx, mv.w - 30 * u, mv.h - 80 * u, u);
  drawMapLabel(ctx, 'not to scale', mv.w - 50 * u, mv.h - 76 * u, 10.5 * u, {
    italic: true,
    color: 'rgba(243,236,217,.65)',
    align: 'right',
  });
  if (state.sel?.world) paintMapPick(ctx, X(state.sel.x), Y(state.sel.z), u, state.sel.name);
}

// The land's own sheet (the engine's, with its places, events, roads and visitor), and the same sheet bare for the mini-map.
const sheet = {
  layers: state.layers,
  hits: state.hits,
  selection: null,
  plain: () => parchmentSheet,
  marks: landMarkers,
  markLabel: m => String(m.n),
  markTitle: m => m.title,
  countLabel: n => `${n} events`,
  here: true,
  visitor,
  waypoint,
  elapsed: 0,
  bottomInset: 118, // the page's caption and view buttons
};
function paintLand(ctx, mv) {
  sheet.selection = state.sel;
  sheet.elapsed = performance.now() / 1000;
  paintLandSheet(ctx, mv, sheet);
}

panel.attach(
  { canvas, card: { root: pickCard, name: pickName, kind: pickKind, desc: pickDesc } },
  {
    isOpen: () => true,
    measure,
    paintWorld: paintAtlas,
    paintRegion: paintLand,
    visitor: () => visitor,
    visitorOnWorld: () => land.toAtlas(visitor.x, visitor.z),
    visitorOnLand: () => visitor,
    spot(view, sheetLand, x, z) {
      if (view !== 'world') return formatSpotCard({ land, x, z, at: { x, z, world: false }, namedPlaces: landPlaces });
      const [lx, lz] = land.fromAtlas(x, z);
      return formatSpotCard({ land, x: lx, z: lz, at: { x, z, world: true }, namedPlaces: landPlaces });
    },
    selectionOf: hit =>
      hit.sel ??
      (hit.loc
        ? { x: hit.loc.x, z: hit.loc.z, name: hit.loc.name, kind: hit.loc.kind, desc: hit.loc.desc, ref: hit.loc }
        : { x: hit.m.x, z: hit.m.z, name: hit.m.title, kind: 'Event', desc: 'A gathering on the island.' }),
  },
);
panel.bind();
panel.fit();
panel.select(HIGHHAVEN);

for (const btn of document.querySelectorAll('[data-view]')) {
  btn.addEventListener('click', () => {
    const view = btn.dataset.view;
    for (const other of document.querySelectorAll('[data-view]')) other.setAttribute('aria-pressed', String(other === btn));
    state.layers.terrain = view !== 'parchment';
    panel.setView(view === 'atlas' ? 'world' : 'region');
    legend.hidden = view === 'atlas';
    // the atlas opens on its harbour city picked; a land sheet with nothing picked, so its places read clear
    if (view === 'atlas') panel.select(HIGHHAVEN);
  });
}

// The mini-map in the corner, a few times a second: the bare sheet about the visitor, north up.
const miniView = { land, x0: 0, z0: 0, k: 1, w: 0, h: 0, u: 2, mini: true };
const miniOptions = { centre: visitor, land, paintSheet: paintLand, waypoint };
let miniWait = 0;

let last = performance.now();
function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  visitor.yaw = 0.45 + Math.sin(now * 0.00035) * 0.65;
  compass.update(dt);
  if (wb.update(visitor.x, visitor.z) || !whereLine.textContent) {
    whereLine.textContent = wb.where.way ? `${wb.where.name} · ${wb.where.way}` : wb.where.name;
  }
  panel.update(dt);
  miniWait -= dt;
  if (miniWait <= 0) {
    miniWait = 0.12;
    paintMiniMap(miniCanvas, miniView, miniOptions);
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
