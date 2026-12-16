/**
 * The sheet of a land that can be flown: painted from its baked ground, with its rivers and roads, the footprints of its
 * buildings, what a world built on it, its places, its scene marks gathered where they crowd, the people in it, and the
 * visitor. The mini-map is the same sheet, close in and bare.
 * @module
 */
import { TAU, sstep } from '../math/scalar.js';
import { clusterMapPoints } from '../runtime/map-view.js';
import { DEFAULT_MAP_FONT, drawMapGlyph, drawMapNote, drawMapScaleBar } from './map-glyphs.js';
import { createMapLabelSet, spacedCaps } from './map-labels.js';
import { paintMapPick, paintMapVisitor } from './map-signs.js';

const SHEET_CSS = 600, // the sheet's width in CSS pixels at which a zoom is the zoom that data such as a place's `zoom` speaks of
  HOUSES_FROM = 0.5, // CSS pixels to a metre from which every building is drawn as its footprint
  DISTRICTS_FROM = 2.4, // zooms from which the smaller names are written
  LANDMARKS_FROM = 2.6,
  TITLES_FROM = 1.8,
  ROAD_UNDER_WIDTH = 3.2, // a road's dark under-stroke, in CSS pixels; the dashed centre line over it is 1.5
  ROAD_OVER_WIDTH = 1.5,
  CLUSTER_PX = 19, // marks closer than this on the sheet are drawn as one counted mark
  STROKE_REACH = 5, // a stroke reaches five times its width from its points at most (a miter join spikes ten half-widths)
  SHEET_GROUND = '#0b1114';
// The scale bar's view when it stands above a page's footer, set in place each paint.
const LIFTED = { w: 0, h: 0, k: 1, u: 1 };

// Close in, every building is drawn as its footprint, so streets, squares and blocks can be read.
function paintPlots(g, plots, T) {
  const ppm = T.k / T.u,
    tf = g.getTransform();
  g.globalAlpha = sstep(HOUSES_FROM, HOUSES_FROM * 1.5, ppm);
  g.lineWidth = Math.max(0.5, 0.12 * T.k);
  g.strokeStyle = 'rgba(20,14,8,.9)';
  for (const b of plots) {
    if (!T.sees(b.x, b.z, 12)) continue;
    const cs = Math.cos(b.r) * T.k,
      sn = Math.sin(b.r) * T.k;
    g.setTransform(cs, -sn, sn, cs, T.X(b.x), T.Z(b.z));
    g.fillStyle = b.f;
    g.beginPath();
    if (b.c) g.ellipse(0, 0, b.w / 2, b.d / 2, 0, 0, TAU);
    else g.rect(-b.w / 2, -b.d / 2, b.w, b.d);
    g.fill();
    if (ppm >= 0.9) g.stroke();
  }
  g.setTransform(tf);
  g.globalAlpha = 1;
}

// The bounds of a road's or a river's points (`[x0, z0, x1, z1]`, metres), found the first time a view asks whether the
// line reaches it. The lines are the data's own objects, so the map holds no more of them than the data does.
const LINE_BOUNDS = new WeakMap();
function lineBounds(line) {
  let b = LINE_BOUNDS.get(line);
  if (b) return b;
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
  LINE_BOUNDS.set(line, (b = [x0, z0, x1, z1]));
  return b;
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

function paintLines(g, land, T, L, v) {
  const path = pts => {
    g.beginPath();
    for (let i = 0; i < pts.length; i += 2) g.lineTo(T.X(pts[i][0]), T.Z(pts[i][1]));
  };
  // The mini-map shows a few hundred metres of a land whose lines run for miles: a line that cannot reach its window,
  // stroke included, is not stroked at all.
  if (L.rivers || v.mini) {
    g.strokeStyle = '#5a9cc4';
    g.lineCap = 'round';
    for (const r of land.rivers) {
      const width = Math.max(1.3 * T.u, r.w * T.k * 0.8);
      if (v.mini && lineMissesView(v, lineBounds(r), (STROKE_REACH * width) / T.k)) continue;
      g.lineWidth = width;
      path(r.fine);
      g.stroke();
    }
  }
  if (L.roads || v.mini) {
    const reach = (STROKE_REACH * ROAD_UNDER_WIDTH * T.u) / T.k; // metres a road's wider stroke reaches from its points
    for (const r of land.roads) {
      if (v.mini && lineMissesView(v, lineBounds(r), reach)) continue;
      path(r.fine);
      g.strokeStyle = 'rgba(30,22,14,.8)';
      g.lineWidth = ROAD_UNDER_WIDTH * T.u;
      g.setLineDash([]);
      g.stroke();
      g.strokeStyle = '#ecd9a8';
      g.lineWidth = ROAD_OVER_WIDTH * T.u;
      g.setLineDash([5 * T.u, 3.5 * T.u]);
      g.stroke();
    }
    g.setLineDash([]);
  }
}

// The places of the land: cities, districts, landmarks and regions, each a mark, a name where there is room, and somewhere
// to tap; then what the world adds of its own.
function paintPlaces(g, land, T, L, names, hits, zoom, o) {
  const at = loc => [T.X(loc.x), T.Z(loc.z)],
    picked = o.selection && o.selection.ref;
  for (const loc of land.locations) {
    if (!o.placeOpen(loc)) continue;
    const [x, y] = at(loc);
    if (loc.kind === 'city' && L.cities) {
      o.drawGlyph(g, 'cities', x, y, T.u * 1.15);
      names.beside(loc.name, x, y, 16 * T.u, { must: true });
      hits.push({ x, y, r: 16 * T.u, loc });
    } else if (loc.kind === 'landmark' && (L.landmarks || (loc.enter && L.enter))) {
      const door = loc.enter && L.enter; // a building that can be entered shines out among the landmarks
      o.drawGlyph(g, door ? 'enter' : 'landmarks', x, y, T.u * (door ? 1.05 : 0.9));
      hits.push({ x, y, r: 12 * T.u, loc });
      if (picked === loc) names.beside(loc.name, x, y, 11.5 * T.u, { must: true });
    }
  }
  if (L.regions)
    for (const loc of land.locations)
      if (o.placeOpen(loc) && loc.kind === 'region' && !(loc.zoom > zoom)) {
        const p = names.on(spacedCaps(loc.name), ...at(loc), 13 * T.u, { italic: true, color: 'rgba(243,236,217,.82)' });
        if (p) hits.push({ x: p.x, y: p.y, r: 26 * T.u, loc });
      }
  if (L.cities && zoom >= DISTRICTS_FROM)
    for (const loc of land.locations)
      if (o.placeOpen(loc) && loc.kind === 'district') {
        const p = names.on(loc.name, ...at(loc), 11.5 * T.u, { italic: true, color: 'rgba(243,236,217,.9)' });
        if (p) hits.push({ x: p.x, y: p.y, r: 20 * T.u, loc });
      }
  if (L.landmarks)
    for (const loc of land.locations)
      if (o.placeOpen(loc) && loc.kind === 'landmark' && loc !== picked && (zoom >= LANDMARKS_FROM || loc.iso))
        names.beside(loc.name, ...at(loc), 11.5 * T.u);
  o.paintPlaces?.(g, land, T, L, names, hits);
}

function paintMarks(g, clusters, T, names, hits, zoom, o) {
  for (const c of clusters) {
    const n = c.list.length,
      m = c.list[0];
    o.drawGlyph(g, 'scenes', c.x, c.y, T.u * (n > 1 ? 1.75 : 1.25));
    g.font = `600 ${(n > 1 ? 10.5 : 7.5) * T.u}px ${o.font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffd9a0';
    g.fillText(n > 1 ? String(n) : o.markLabel(m), c.x, c.y + 0.5 * T.u);
    if (n > 1) {
      // tapping a counted mark zooms in until its marks part
      names.beside(o.countLabel(n), c.x, c.y, 9.5 * T.u, { italic: true, color: '#ffd9a0', gap: 18 });
      hits.push({ x: c.x, y: c.y, r: 15 * T.u, cluster: c });
    } else {
      if (zoom >= TITLES_FROM) names.beside(o.markTitle(m), c.x, c.y, 10 * T.u, { italic: true, color: '#ffd9a0' });
      hits.push({ x: c.x, y: c.y, r: 12 * T.u, ev: m.ev, m });
    }
  }
}

// Where the visitor is, and the dashed line to the mark they are led to next.
function paintVisitor(g, T, L, names, o) {
  const nx = o.waypoint,
    px = T.X(o.visitor.x),
    py = T.Z(o.visitor.z);
  if (L.waypoint && nx) {
    g.strokeStyle = '#ffb25a';
    g.lineWidth = 1.5 * T.u;
    g.setLineDash([5 * T.u, 5 * T.u]);
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(T.X(nx.x), T.Z(nx.z));
    g.stroke();
    g.setLineDash([]);
    g.lineWidth = 1.6 * T.u;
    g.beginPath();
    g.arc(T.X(nx.x), T.Z(nx.z), 9 * T.u * (1.5 + 0.35 * Math.sin(o.elapsed * 4)), 0, TAU);
    g.stroke();
  }
  if (!L.player) return;
  paintMapVisitor(g, px, py, T.u, o.visitor.yaw);
  names.beside(o.hereLabel, px, py + 2 * T.u, 10.5 * T.u, { italic: true, color: '#ffffff', must: true, gap: -15 });
}

/**
 * Paints a land's sheet into a 2D context.
 *
 * The land gives `x0`, `z0`, `size` (its square in metres), `base` (its shaded sheet, a canvas; none while unbuilt),
 * optional `extras` (`{ base, flat?, x0, z0, size }[]`, surrounding or adjacent terrain sheets drawn beneath `base`),
 * `rivers` (`{ fine, w }`, points `[x, z]` and width in metres), `roads` (`{ fine }`), and `locations` (`{ x, z, name,
 * kind }`, kind one of `'city'`, `'landmark'` (with `enter` for a building that can be entered, `iso` for one named at any
 * zoom), `'region'` (with `zoom`, the zoom from which it is named) or `'district'`). Layers named in `layers` show:
 * `terrain`, `rivers`, `roads`, `cities`, `landmarks`, `enter`, `regions`, `scenes`, `player`, `waypoint`, and a figure's
 * glyph id.
 *
 * The hits it leaves are `{ x, y, r, loc }` for a place, `{ x, y, r, cluster }` for a counted mark (from
 * `clusterMapPoints`, list and centre in metres), and `{ x, y, r, ev, m }` for one mark.
 *
 * @param {CanvasRenderingContext2D} g
 * @param {object} view The view: `land`, `x0`, `z0` (its corner, in metres), `k` (pixels to a metre), `w`, `h` (pixels),
 *   `u` (pixels to a CSS pixel), and `mini` (the bare mini-map).
 * @param {object} options
 * @param {Record<string, boolean>} options.layers The layers shown.
 * @param {object[]} options.hits Filled with what can be tapped (emptied first); left alone on the mini-map.
 * @param {(g: CanvasRenderingContext2D, id: string, x: number, y: number, scale: number) => void} [options.drawGlyph]
 *   Draws a map glyph (`drawMapGlyph` by default).
 * @param {string} [options.font=DEFAULT_MAP_FONT]
 * @param {object|null} [options.selection] What is picked: its `x`, `z`, `name`, `world` (on the world sheet, so not here)
 *   and `ref` (the place, which is then named).
 * @param {string} [options.unbuilt=''] The note on a land whose ground is not built yet.
 * @param {(land: object) => HTMLCanvasElement} [options.plain] The land's sheet without its shading, shown while the
 *   `terrain` layer is off.
 * @param {(land: object) => object[]} [options.plots] The footprints of the land's buildings: `{ x, z, w, d, r, c, f }`
 *   (middle and size in metres, turn, `c` round, `f` fill).
 * @param {{ x: number, z: number, space: string, ev?: object }[]} [options.marks=[]] Marks of things to watch, each in a
 *   land by its `space` id.
 * @param {(mark: object) => boolean} [options.markOpen] Whether a mark shows on the sheet.
 * @param {(loc: object) => boolean} [options.placeOpen] Whether a place of `land.locations` shows on the sheet.
 * @param {(mark: object) => boolean} [options.markShown] Whether a mark shows on the mini-map.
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
 * @param {(g, land, T, layers) => void} [options.paintWorks] Paints what was built (see `paintMapWorks`). `T` is the sheet's
 *   scale: `k`, `u`, `ppu` (metres to a CSS pixel), `X(x)` and `Z(z)` (metres to pixels) and `sees(x, z, r)`.
 * @param {(land, T, layers, names) => void} [options.nameWorks] Names what was built, into the sheet's label set.
 * @param {(g, land, T, layers, names, hits) => void} [options.paintPlaces] Marks the world's own places after the others.
 * @param {number} [options.bottomInset=0] CSS pixels kept clear along the sheet's foot (a page's own footer over the
 *   canvas): the scale bar and the north arrow stand above them.
 */
export function paintLandSheet(g, view, options) {
  const {
    layers: L,
    hits,
    drawGlyph = drawMapGlyph,
    font = DEFAULT_MAP_FONT,
    selection = null,
    unbuilt = '',
    plain,
    plots,
    marks = [],
    markOpen = () => true,
    placeOpen = () => true,
    markShown = () => true,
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
    paintPlaces: paintOwnPlaces,
    bottomInset = 0,
  } = options;
  const { land, w, h, k, u, mini } = view,
    T = {
      k,
      u,
      ppu: u / k,
      X: x => (x - view.x0) * k,
      Z: z => (z - view.z0) * k,
      sees: (x, z, r) => x > view.x0 - r && x < view.x0 + w / k + r && z > view.z0 - r && z < view.z0 + h / k + r,
    };
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.fillStyle = SHEET_GROUND;
  g.fillRect(0, 0, w, h);
  if (!land.base) {
    drawMapNote(g, unbuilt, w, h, u, { font });
    return;
  }
  if (land.extras) {
    for (let i = 0; i < land.extras.length; i++) {
      const ex = land.extras[i],
        img = L.terrain || mini || !ex.flat ? ex.base : ex.flat;
      if (img) g.drawImage(img, T.X(ex.x0), T.Z(ex.z0), ex.size * k, ex.size * k);
    }
  }
  g.drawImage(L.terrain || mini || !plain ? land.base : plain(land), T.X(land.x0), T.Z(land.z0), land.size * k, land.size * k);
  paintLines(g, land, T, L, view);
  if (mini) {
    for (const m of marks) if (m.space === land.id && markShown(m)) drawGlyph(g, 'scenes', T.X(m.x), T.Z(m.z), u * 0.8);
    return;
  }
  const names = createMapLabelSet(g, w, h, u, { font }),
    zoom = ((k / u) * land.size) / SHEET_CSS, // the zoom this scale would be on a sheet of the usual size
    clusters = L.scenes
      ? clusterMapPoints(
          marks.filter(m => m.space === land.id && markOpen(m)),
          T.X,
          T.Z,
          CLUSTER_PX * T.u,
        )
      : [],
    o = {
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
      paintPlaces: paintOwnPlaces,
    };
  hits.length = 0;
  // names keep off the marks, the scale bar and the north arrow
  for (const c of clusters) names.keep(c.x, c.y, (c.list.length > 1 ? 15 : 11) * u); // a counted mark is drawn larger, with its glow
  for (const loc of land.locations)
    if (placeOpen(loc) && ((loc.kind === 'city' && L.cities) || (loc.kind === 'landmark' && L.landmarks)))
      names.keep(T.X(loc.x), T.Z(loc.z), 6 * u);
  if (here && L.player) names.keep(T.X(visitor.x), T.Z(visitor.z), 8 * u);
  const foot = h - bottomInset * u; // where the scale bar and north arrow stand
  names.keep(48 * u, foot - 14 * u, 48 * u);
  names.keep(w - 26 * u, foot - 30 * u, 22 * u);
  if (plots && L.cities && k / u >= HOUSES_FROM) paintPlots(g, plots(land), T);
  paintWorks?.(g, land, T, L);
  paintPlaces(g, land, T, L, names, hits, zoom, o);
  for (let i = 0; i < figures.length; i++) {
    const a = figures[i],
      glyph = figureGlyph(a, land);
    if (glyph && L[glyph]) drawGlyph(g, glyph, T.X(a.x), T.Z(a.z), u * 0.72);
  }
  paintMarks(g, clusters, T, names, hits, zoom, o);
  if (here) paintVisitor(g, T, L, names, o);
  nameWorks?.(land, T, L, names);
  if (bottomInset) {
    LIFTED.w = w;
    LIFTED.h = foot;
    LIFTED.k = k;
    LIFTED.u = u;
  }
  drawMapScaleBar(g, bottomInset ? LIFTED : view, { font });
  names.flush();
  if (selection && selection.x !== undefined && !selection.world)
    paintMapPick(g, T.X(selection.x), T.Z(selection.z), u, selection.name, { font });
}
