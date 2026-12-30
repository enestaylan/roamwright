/**
 * The sheet of a land that can be flown: painted from its baked ground, with its rivers and roads, the footprints of its
 * buildings, what a world built on it, its places, its scene marks gathered where they crowd, the people in it, and the
 * visitor. The mini-map is the same sheet, close in and bare.
 *
 * ```js
 * const view = { x0: 0, z0: 0, k: 2, w: 600, h: 400 }; // its corner in metres, pixels to a metre, and its size
 * console.log(lineMissesView(view, [900, 900, 950, 990], 4)); // true: a road out there paints nothing on it
 * ```
 *
 * @level page
 * @need the sheet of one land: its ground, roads, houses, places and people, at any zoom
 * @module
 */
import { TAU, sstep } from '../../math/numbers/scalar.js';
import { clusterMapPoints } from '../../runtime/maps/map-view.js';
import { DEFAULT_MAP_FONT, drawMapGlyph } from './map-glyphs.js';
import { paintFloor } from './map-floor.js';
import { drawMapNote, drawMapScaleBar } from './map-furniture.js';
import { createMapLabelSet, spacedCaps } from './map-labels.js';
import { keepOffPick, paintMapPick, paintMapVisitor } from './map-signs.js';

const MINI_NAMED = 0.72; // of the mini-map's radius: a name further out would be cut by its rim
const INK = '#f3ecd9';
const ZOOM_BOX = { width: 50, height: 134 }; // three buttons at the top right, in CSS pixels
const BEARING = { inset: 15, arrow: 5, name: 11, small: 9, gap: 10 }; // CSS pixels, inside the rim
const SMALL_NAME = 11.5; // the height of a district's and a landmark's name, in the sheet's units

const SHEET_CSS = 600, // the sheet's width in CSS pixels at which a zoom is the zoom that data such as a place's `zoom` speaks of
  HOUSES_FROM = 0.5, // CSS pixels to a metre from which every building is drawn as its footprint
  DISTRICTS_FROM = 2.4, // zooms from which the smaller names are written
  LANDMARKS_FROM = 2.6,
  FEW_PLACES = 8, // a land with no more is named whole at every zoom: there is room
  TITLES_FROM = 1.8,
  ROAD_UNDER_WIDTH = 3.2, // a road's dark under-stroke, in CSS pixels; the dashed centre line over it is 1.5
  ROAD_OVER_WIDTH = 1.5,
  CLUSTER_PX = 19, // marks closer than this on the sheet are drawn as one counted mark
  STROKE_REACH = 5, // a stroke reaches five times its width from its points at most (a miter join spikes ten half-widths)
  SHEET_GROUND = '#0b1114',
  ADRIFT_NAME = '#c2cdf0', // the name of what does not stand still, unless its `look` says another
  STREET_STROKES = [
    ['kerb', 1.4],
    ['street', 0],
  ];

/** The colours of the ways and rivers drawn over a sheet, of the dark edge beside each way, of the floor of a house one stands in, and of the places' names and the
 * edge round their letters, as CSS writes them; `name` and `halo` are `null` for the usual light names on a dark edge. */
export const MAP_LINE_COLOURS = Object.freeze({
  river: '#5a9cc4',
  street: '#e6dcc0',
  kerb: 'rgba(40,32,22,.55)',
  road: '#ecd9a8',
  verge: 'rgba(30,22,14,.8)',
  floor: '#ddd8cb',
  wall: '#3a3834',
  stair: '#a9a294',
  name: null,
  halo: null,
});

// The scale bar's view when it stands above a page's footer, set in place each paint.
const LIFTED = { w: 0, h: 0, k: 1, u: 1 };

// Close in, every building is drawn as its footprint, so streets, squares and blocks can be read.
function paintPlots(context, plots, sheet) {
  const ppm = sheet.k / sheet.u,
    before = context.getTransform();
  context.globalAlpha = sstep(HOUSES_FROM, HOUSES_FROM * 1.5, ppm);
  context.lineWidth = Math.max(0.5, 0.12 * sheet.k);
  context.strokeStyle = 'rgba(20,14,8,.9)';
  for (const plot of plots) {
    if (plot.outline) {
      paintOutline(context, plot, sheet, ppm);
      continue;
    }
    if (!sheet.sees(plot.x, plot.z, 12)) continue;
    const cs = Math.cos(plot.r) * sheet.k,
      sn = Math.sin(plot.r) * sheet.k;
    context.setTransform(cs, -sn, sn, cs, sheet.X(plot.x), sheet.Z(plot.z));
    context.fillStyle = plot.f;
    context.beginPath();
    if (plot.c) context.ellipse(0, 0, plot.w / 2, plot.d / 2, 0, 0, TAU);
    else context.rect(-plot.w / 2, -plot.d / 2, plot.w, plot.d);
    context.fill();
    if (ppm >= 0.9) context.stroke();
  }
  context.setTransform(before);
  context.globalAlpha = 1;
}
// A building given by its outline, `[[x, z], ...]` in metres. The transform left by a building before it is put back first.
function paintOutline(context, plot, sheet, ppm) {
  const [x, z] = plot.outline[0];
  if (!sheet.sees(x, z, plot.reach ?? 40)) return;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.fillStyle = plot.f;
  context.beginPath();
  for (const [px, pz] of plot.outline) context.lineTo(sheet.X(px), sheet.Z(pz));
  context.closePath();
  context.fill();
  if (ppm >= 0.9) context.stroke();
}

// The bounds of a road's or a river's points (`[x0, z0, x1, z1]`, metres), found the first time a view asks whether the
// line reaches it. The lines are the data's own objects, so the map holds no more of them than the data does.
const LINE_BOUNDS = new WeakMap();
function lineBounds(line) {
  let bounds = LINE_BOUNDS.get(line);
  if (bounds) return bounds;
  const pts = line.fine;
  let x0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    z1 = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const x = pts[i][0],
      z = pts[i][1];
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  LINE_BOUNDS.set(line, (bounds = [x0, z0, x1, z1]));
  return bounds;
}

/**
 * Whether a line lying within `bounds` can put nothing on a view's canvas with a stroke reaching `metres` from its points.
 *
 * @param {{ x0: number, z0: number, k: number, w: number, h: number }} view The view: its corner in metres, pixels to a
 *   metre and its size in pixels.
 * @param {number[]} bounds `[x0, z0, x1, z1]` in metres.
 * @param {number} metres How far the stroke reaches from the line's points.
 * @returns {boolean}
 */
export function lineMissesView(view, bounds, metres) {
  return (
    bounds[2] < view.x0 - metres ||
    bounds[0] > view.x0 + view.w / view.k + metres ||
    bounds[3] < view.z0 - metres ||
    bounds[1] > view.z0 + view.h / view.k + metres
  );
}

function paintLines(context, land, sheet, layers, v, colours) {
  const path = pts => {
    context.beginPath();
    for (let i = 0; i < pts.length; i += 2) context.lineTo(sheet.X(pts[i][0]), sheet.Z(pts[i][1]));
  };
  // The mini-map shows a few hundred metres of a land whose lines run for miles: a line that cannot reach its window,
  // stroke included, is not stroked at all.
  if (layers.rivers || v.mini) {
    context.strokeStyle = colours.river;
    context.lineCap = 'round';
    for (const river of land.rivers) {
      const width = Math.max(1.3 * sheet.u, river.w * sheet.k * 0.8);
      if (v.mini && lineMissesView(v, lineBounds(river), (STROKE_REACH * width) / sheet.k)) continue;
      context.lineWidth = width;
      path(river.fine);
      context.stroke();
    }
  }
  if (land.streets && (layers.roads || v.mini)) {
    // a town's streets as they lie, at their own width: a kerb's dark edge under a pale way
    for (const [style, over] of STREET_STROKES) {
      context.strokeStyle = colours[style];
      context.lineCap = 'round';
      for (const street of land.streets) {
        context.lineWidth = Math.max(1.2 * sheet.u, street.w * sheet.k) + over * sheet.u;
        path(street.fine);
        context.stroke();
      }
    }
  }
  if (layers.roads || v.mini) {
    const reach = (STROKE_REACH * ROAD_UNDER_WIDTH * sheet.u) / sheet.k; // metres a road's wider stroke reaches from its points
    for (const r of land.roads) {
      if (v.mini && lineMissesView(v, lineBounds(r), reach)) continue;
      path(r.fine);
      context.strokeStyle = colours.verge;
      context.lineWidth = ROAD_UNDER_WIDTH * sheet.u;
      context.setLineDash([]);
      context.stroke();
      context.strokeStyle = colours.road;
      context.lineWidth = ROAD_OVER_WIDTH * sheet.u;
      context.setLineDash([5 * sheet.u, 3.5 * sheet.u]);
      context.stroke();
    }
    context.setLineDash([]);
  }
}

// A sight is beyond the sheet. Point to it from the middle of the current view. A tap still picks its lookout.
function paintBearings(context, places, sheet, names, hits, ink, placeOpen) {
  const { width, height, u } = sheet,
    round = !hits,
    cx = width / 2,
    cy = height / 2,
    margin = BEARING.inset * u,
    radius = BEARING.arrow * u;
  if (Math.min(cx, cy) <= margin) return;
  for (const loc of places) {
    if (!loc.sight || (placeOpen && !placeOpen(loc))) continue;
    const dx = sheet.X(loc.sight[0]) - cx,
      dy = sheet.Z(loc.sight[2]) - cy,
      distance = Math.hypot(dx, dy),
      extent = round ? distance / (cx - margin) : Math.max(Math.abs(dx) / (cx - margin), Math.abs(dy) / (cy - margin)),
      left = width - (ZOOM_BOX.width + BEARING.gap) * u,
      below = (ZOOM_BOX.height + BEARING.gap) * u;
    let fraction = 1 / Math.max(1, extent);
    // Stop on the same ray where it enters the corner reserved for the controls.
    if (!round && dx > 0 && cx + dx * fraction > left && cy + dy * fraction < below)
      fraction = Math.max(0, (left - cx) / dx, dy < 0 ? (below - cy) / dy : 0);
    const x = cx + dx * fraction,
      y = cy + dy * fraction;
    const label = names.beside(loc.name, x, y, (round ? BEARING.small : BEARING.name) * u, { gap: BEARING.gap, italic: true });
    if (!label) continue;
    context.save();
    context.translate(x, y);
    context.rotate(Math.atan2(dy, dx));
    context.beginPath();
    context.moveTo(radius, 0);
    context.lineTo(-radius, -radius);
    context.lineTo(-radius * 0.45, 0);
    context.lineTo(-radius, radius);
    context.closePath();
    context.fillStyle = ink ?? INK;
    context.fill();
    context.restore();
    names.keep(x, y, radius);
    if (hits) hits.push({ x, y, r: 12 * u, loc }, { x: label.x, y: label.y, r: 12 * u, loc });
  }
}

// The places of the land: cities, districts, landmarks and regions, each a mark, a name where there is room, and somewhere
// to tap; then what the world adds of its own.
function paintPlaces(context, land, sheet, layers, names, hits, zoom, options) {
  const at = loc => [sheet.X(loc.x), sheet.Z(loc.z)],
    picked = options.selection && options.selection.ref,
    { colours } = options,
    named = land.locations.length <= FEW_PLACES;
  for (const loc of land.locations) {
    if (loc.sight || !options.placeOpen(loc)) continue;
    const [x, y] = at(loc);
    if (loc.kind === 'city' && layers.cities) {
      options.drawGlyph(context, 'cities', x, y, sheet.u * 1.15);
      names.beside(loc.name, x, y, 16 * sheet.u, { must: true });
      hits.push({ x, y, r: 16 * sheet.u, loc });
    } else if (loc.kind === 'landmark' && (layers.landmarks || (options.hasDoorway(loc) && layers.enter))) {
      const door = options.hasDoorway(loc) && layers.enter; // a building that can be entered shines out among the landmarks
      options.drawGlyph(context, door ? 'enter' : 'landmarks', x, y, sheet.u * (door ? 1.05 : 0.9));
      hits.push({ x, y, r: 12 * sheet.u, loc });
      if (picked === loc) names.beside(loc.name, x, y, SMALL_NAME * sheet.u, { must: true });
    }
  }
  if (layers.landmarks) paintBearings(context, land.locations, sheet, names, hits, colours.name, options.placeOpen);
  if (layers.regions)
    for (const loc of land.locations)
      if (options.placeOpen(loc) && loc.kind === 'region' && !(loc.zoom > zoom)) {
        const p = names.on(spacedCaps(loc.name), ...at(loc), 13 * sheet.u, {
          italic: true,
          color: colours.name ?? 'rgba(243,236,217,.82)',
        });
        if (p) hits.push({ x: p.x, y: p.y, r: 26 * sheet.u, loc });
      }
  if (layers.cities && (named || zoom >= DISTRICTS_FROM))
    for (const loc of land.locations)
      if (options.placeOpen(loc) && loc.kind === 'district') {
        const p = names.on(loc.name, ...at(loc), SMALL_NAME * sheet.u, { italic: true, color: colours.name ?? 'rgba(243,236,217,.9)' });
        if (p) hits.push({ x: p.x, y: p.y, r: 20 * sheet.u, loc });
      }
  if (layers.landmarks)
    for (const loc of land.locations)
      if (!loc.sight && options.placeOpen(loc) && loc.kind === 'landmark' && loc !== picked && (named || zoom >= LANDMARKS_FROM || loc.iso))
        names.beside(loc.name, ...at(loc), SMALL_NAME * sheet.u);
  for (const { glyph, loc, x, z, size = 1.5, look } of options.adrift(land, layers)) {
    const [px, py] = at({ x, z });
    options.drawGlyph(context, glyph, px, py, sheet.u * size);
    names.beside(loc.name, px, py, 12 * sheet.u, { italic: true, color: ADRIFT_NAME, gap: 19, ...look });
    hits.push({ x: px, y: py, r: 16 * sheet.u, loc });
  }
}

// The landmarks on the round mini-map: a sign for each in it, a name for each that has room for one.
function paintMiniPlaces(context, places, sheet, { width, drawGlyph, font }) {
  const names = createMapLabelSet(context, width, width, sheet.u, { font, reserved: [], round: true }),
    middle = width / 2;
  names.keep(middle, middle, 9 * sheet.u); // the visitor's own sign
  const near = places
    .filter(place => !place.sight && place.kind === 'landmark')
    .map(place => ({ name: place.name, x: sheet.X(place.x), y: sheet.Z(place.z) }))
    .map(place => ({ ...place, out: Math.hypot(place.x - middle, place.y - middle) / middle }))
    .filter(({ out }) => out < 1)
    .sort((a, b) => a.out - b.out);
  for (const { x, y } of near) {
    drawGlyph(context, 'landmarks', x, y, sheet.u * 0.8);
    names.keep(x, y, 5 * sheet.u);
  }
  for (const { name, x, y, out } of near) if (out < MINI_NAMED) names.beside(name, x, y, SMALL_NAME * sheet.u);
  paintBearings(context, places, sheet, names, null, INK);
  names.flush();
}

function paintMarks(context, clusters, sheet, names, hits, zoom, options) {
  for (const cluster of clusters) {
    const n = cluster.list.length,
      mark = cluster.list[0];
    options.drawGlyph(context, 'scenes', cluster.x, cluster.y, sheet.u * (n > 1 ? 1.75 : 1.25));
    context.font = `600 ${(n > 1 ? 10.5 : 7.5) * sheet.u}px ${options.font}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#ffd9a0';
    context.fillText(n > 1 ? String(n) : options.markLabel(mark), cluster.x, cluster.y + 0.5 * sheet.u);
    if (n > 1) {
      // tapping a counted mark zooms in until its marks part
      names.beside(options.countLabel(n), cluster.x, cluster.y, 9.5 * sheet.u, { italic: true, color: '#ffd9a0', gap: 18 });
      hits.push({ x: cluster.x, y: cluster.y, r: 15 * sheet.u, cluster: cluster });
    } else {
      if (zoom >= TITLES_FROM)
        names.beside(options.markTitle(mark), cluster.x, cluster.y, 10 * sheet.u, { italic: true, color: '#ffd9a0' });
      hits.push({ x: cluster.x, y: cluster.y, r: 12 * sheet.u, ev: mark.ev, m: mark });
    }
  }
}

// Where the visitor is, and the dashed line to the mark they are led to next.
function paintVisitor(context, sheet, layers, names, options) {
  const nx = options.waypoint,
    px = sheet.X(options.visitor.x),
    py = sheet.Z(options.visitor.z);
  if (layers.waypoint && nx) {
    context.strokeStyle = '#ffb25a';
    context.lineWidth = 1.5 * sheet.u;
    context.setLineDash([5 * sheet.u, 5 * sheet.u]);
    context.beginPath();
    context.moveTo(px, py);
    context.lineTo(sheet.X(nx.x), sheet.Z(nx.z));
    context.stroke();
    context.setLineDash([]);
    context.lineWidth = 1.6 * sheet.u;
    context.beginPath();
    context.arc(sheet.X(nx.x), sheet.Z(nx.z), 9 * sheet.u * (1.5 + 0.35 * Math.sin(options.elapsed * 4)), 0, TAU);
    context.stroke();
  }
  if (!layers.player) return;
  paintMapVisitor(context, px, py, sheet.u, options.visitor.yaw);
  const color = options.colours.name ?? '#ffffff';
  names.beside(options.hereLabel, px, py + 2 * sheet.u, 10.5 * sheet.u, { italic: true, color, must: true, gap: -15 });
}

/**
 * Paints a land's sheet into a 2D context.
 *
 * The land gives `x0`, `z0`, `size` (its square in metres), `base` (its shaded sheet, a canvas; none while unbuilt),
 * optional `extras` (`{ base, flat?, x0, z0, size }[]`, surrounding or adjacent terrain sheets drawn beneath `base`),
 * `rivers` (`{ fine, w }`, points `[x, z]` and width in metres), `roads` (`{ fine }`), and `locations` (`{ x, z, name,
 * kind }`, kind one of `'city'`, `'landmark'` (with `enter` for a building that can be entered, `iso` for one named at any
 * zoom, or `sight: [x, y, z]` to show the bearing of a distant summit from the sheet's middle), `'region'` (with `zoom`, the zoom from which it is named) or `'district'`). Layers named in `layers` show:
 * `terrain`, `rivers`, `roads`, `cities`, `landmarks`, `enter`, `regions`, `scenes`, `player`, `waypoint`, and a figure's
 * glyph id.
 *
 * The hits it leaves are `{ x, y, r, loc }` for a place, `{ x, y, r, cluster }` for a counted mark (from
 * `clusterMapPoints`, list and centre in metres), and `{ x, y, r, ev, m }` for one mark.
 *
 * @param {CanvasRenderingContext2D} context
 * @param {object} view The view: `land`, `x0`, `z0` (its corner, in metres), `k` (pixels to a metre), `w`, `h` (pixels),
 *   `u` (pixels to a CSS pixel), and `mini` (the bare mini-map).
 *   A land may have `streets`, `{ fine, w }` like its roads, drawn at their own width.
 * @param {object} options
 * @param {Record<string, boolean>} options.layers The layers shown.
 * @param {object[]} options.hits Filled with what can be tapped (emptied first); left alone on the mini-map.
 * @param {(g: CanvasRenderingContext2D, id: string, x: number, y: number, scale: number) => void} [options.drawGlyph]
 *   Draws a map glyph (`drawMapGlyph` by default).
 * @param {string} [options.font=DEFAULT_MAP_FONT]
 * @param {string} [options.unit='m'] What the scale's lengths are said in.
 * @param {object|null} [options.selection] What is picked: its `x`, `z`, `name`, `world` (on the world sheet, so not here)
 *   and `ref` (the place, which is then named).
 * @param {string} [options.unbuilt=''] The note on a land whose ground is not built yet.
 * @param {(land: object) => object | null} [options.floor] The floor the visitor stands on, where that is in a house: as `sketchFloor`
 *   (geometry/premises/floor-sketch.js) gives it.
 * @param {(land: object) => HTMLCanvasElement} [options.plain] The land's sheet without its shading, shown while the
 *   `terrain` layer is off.
 * @param {(land: object) => object[]} [options.plots] The footprints of the land's buildings: `{ x, z, w, d, r, c, f }`
 *   (middle and size in metres, turn, `c` round, `f` fill), or `{ outline, reach, f }`: `[x, z]` points in metres and how far they
 *   reach from the first (40 unless told).
 * @param {{ x: number, z: number, space: string, ev?: object }[]} [options.marks=[]] Marks of things to watch, each in a
 *   land by its `space` id.
 * @param {(mark: object) => boolean} [options.markOpen] Whether a mark shows on the sheet.
 * @param {(loc: object) => boolean} [options.placeOpen] Whether a place of `land.locations` shows on the sheet.
 * @param {(loc: object) => boolean} [options.hasDoorway] Whether a place is marked as a building that can be entered: one with
 *   `enter`, unless a world keeps some shut.
 * @param {(mark: object) => boolean} [options.markShown] Whether a mark shows on the mini-map.
 * @param {boolean} [options.miniNames=false] Whether the mini-map shows the landmarks too, and names those well inside its rim.
 * @param {(mark: object) => string} [options.markLabel] The short label written in one mark.
 * @param {(mark: object) => string} [options.markTitle] The name written beside one mark, close in.
 * @param {(count: number) => string} [options.countLabel] The name beside a counted mark.
 * @param {object[]} [options.figures=[]] The people of the world.
 * @param {(figure: object, land: object) => (string|null)} [options.figureGlyph] The glyph (and layer) of a figure on this
 *   land, or null where it is not shown.
 * @param {boolean} [options.here=false] Whether the visitor is in this land.
 * @param {{ x: number, z: number, yaw: number }} [options.visitor] Where the visitor is, in metres, and their heading.
 * @param {{ x: number, z: number }|null} [options.waypoint] The mark the visitor is led to next, in this land.
 * @param {number} [options.elapsed=0] Seconds, for the waypoint's breathing ring.
 * @param {string} [options.hereLabel='you are here']
 * @param {(context, land, sheet, layers) => void} [options.paintWorks] Paints what was built (see `paintMapWorks`). `sheet` is the
 *   sheet's scale: `k`, `u`, `ppu` (metres to a CSS pixel), `X(x)` and `Z(z)` (metres to pixels) and `sees(x, z, r)`.
 * @param {(land, sheet, layers, names) => void} [options.nameWorks] Names what was built, into the sheet's label set.
 * @param {(land: object, layers: object) => Array<{ glyph: string, loc: object, x: number, z: number, size?: number, look?: object }>}
 *   [options.adrift] What does not stand still (a mountain in the air, an island adrift), where it is now, in metres; its place `loc` is
 *   named beside its glyph and picked by a tap.
 * @param {number} [options.bottomInset=0] CSS pixels kept clear along the sheet's foot (a page's own footer over the
 *   canvas): the scale bar and the north arrow stand above them.
 * @param {typeof MAP_LINE_COLOURS} [options.colours] The colours of its rivers and ways.
 */
export function paintLandSheet(context, view, options) {
  const {
    layers: layers,
    hits,
    drawGlyph = drawMapGlyph,
    font = DEFAULT_MAP_FONT,
    unit = 'm',
    selection = null,
    unbuilt = '',
    plain,
    plots,
    floor,
    marks = [],
    markOpen = () => true,
    placeOpen = () => true,
    hasDoorway = loc => !!loc.enter,
    markShown = () => true,
    miniNames = false,
    markLabel = () => '',
    markTitle = () => '',
    countLabel = n => `${n} marks`,
    figures = [],
    figureGlyph = () => null,
    here = false,
    visitor,
    waypoint = null,
    elapsed = 0,
    hereLabel = 'you are here',
    paintWorks,
    nameWorks,
    adrift = () => [],
    bottomInset = 0,
    colours = MAP_LINE_COLOURS,
  } = options;
  const { land, w: width, h: height, k, u, mini } = view,
    sheet = {
      k,
      u,
      width,
      height,
      ppu: u / k,
      X: x => (x - view.x0) * k,
      Z: z => (z - view.z0) * k,
      sees: (x, z, r) => x > view.x0 - r && x < view.x0 + width / k + r && z > view.z0 - r && z < view.z0 + height / k + r,
    };
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.fillStyle = SHEET_GROUND;
  context.fillRect(0, 0, width, height);
  if (!land.base) {
    drawMapNote(context, unbuilt, { width, height, u, font });
    return;
  }
  if (land.extras) {
    for (let i = 0; i < land.extras.length; i++) {
      const ex = land.extras[i],
        img = layers.terrain || mini || !ex.flat ? ex.base : ex.flat;
      if (img) context.drawImage(img, sheet.X(ex.x0), sheet.Z(ex.z0), ex.size * k, ex.size * k);
    }
  }
  context.drawImage(
    layers.terrain || mini || !plain ? land.base : plain(land),
    sheet.X(land.x0),
    sheet.Z(land.z0),
    land.size * k,
    land.size * k,
  );
  paintLines(context, land, sheet, layers, view, colours);
  const indoors = floor?.(land) ?? null;
  if (mini) {
    if (plots && k / u >= HOUSES_FROM) paintPlots(context, plots(land), sheet);
    if (indoors) paintFloor(context, indoors, sheet, colours);
    for (const m of marks) if (m.space === land.id && markShown(m)) drawGlyph(context, 'scenes', sheet.X(m.x), sheet.Z(m.z), u * 0.8);
    if (miniNames) paintMiniPlaces(context, land.locations.filter(placeOpen), sheet, { width, drawGlyph, font });
    return;
  }
  const reserved = [[width - ZOOM_BOX.width * u, 0, width, ZOOM_BOX.height * u]],
    names = createMapLabelSet(context, width, height, u, { font, ink: colours.name, halo: colours.halo ?? undefined, reserved }),
    zoom = ((k / u) * land.size) / SHEET_CSS, // the zoom this scale would be on a sheet of the usual size
    clusters = layers.scenes
      ? clusterMapPoints(
          marks.filter(m => m.space === land.id && markOpen(m)),
          sheet.X,
          sheet.Z,
          CLUSTER_PX * sheet.u,
        )
      : [],
    painting = {
      drawGlyph,
      font,
      selection,
      markLabel,
      markTitle,
      countLabel,
      visitor,
      waypoint,
      elapsed,
      hereLabel,
      placeOpen,
      hasDoorway,
      adrift,
      colours,
    };
  hits.length = 0;
  // names keep off the marks, the scale bar and the north arrow
  for (const c of clusters) names.keep(c.x, c.y, (c.list.length > 1 ? 15 : 11) * u); // a counted mark is drawn larger, with its glow
  for (const loc of land.locations)
    if (!loc.sight && placeOpen(loc) && ((loc.kind === 'city' && layers.cities) || (loc.kind === 'landmark' && layers.landmarks)))
      names.keep(sheet.X(loc.x), sheet.Z(loc.z), 6 * u);
  if (here && layers.player) names.keep(sheet.X(visitor.x), sheet.Z(visitor.z), 8 * u);
  const hasPick = selection !== null && selection.x !== undefined && !selection.world;
  if (hasPick) keepOffPick(names, sheet.X(selection.x), sheet.Z(selection.z), u, selection.name);
  const foot = height - bottomInset * u; // where the scale bar and north arrow stand
  names.keep(48 * u, foot - 14 * u, 48 * u);
  names.keep(width - 26 * u, foot - 30 * u, 22 * u);
  if (plots && layers.cities && k / u >= HOUSES_FROM) paintPlots(context, plots(land), sheet);
  if (indoors && layers.cities && k / u >= HOUSES_FROM) paintFloor(context, indoors, sheet, colours);
  paintWorks?.(context, land, sheet, layers);
  paintPlaces(context, land, sheet, layers, names, hits, zoom, painting);
  for (let i = 0; i < figures.length; i++) {
    const a = figures[i],
      glyph = figureGlyph(a, land);
    if (glyph && layers[glyph]) drawGlyph(context, glyph, sheet.X(a.x), sheet.Z(a.z), u * 0.72);
  }
  paintMarks(context, clusters, sheet, names, hits, zoom, painting);
  if (here) paintVisitor(context, sheet, layers, names, painting);
  nameWorks?.(land, sheet, layers, names);
  if (bottomInset) {
    LIFTED.w = width;
    LIFTED.h = foot;
    LIFTED.k = k;
    LIFTED.u = u;
  }
  drawMapScaleBar(context, bottomInset ? LIFTED : view, { font, unit });
  names.flush();
  if (hasPick) paintMapPick(context, sheet.X(selection.x), sheet.Z(selection.z), u, selection.name, { font });
}
