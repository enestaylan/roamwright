/**
 * What was built on a land, drawn on its sheet: walls and towers, gates, quays, piers and moles, bridges and fords, the
 * stepped walls of a city's tiers, streets, and an arc of storm walling a land in. A world gathers these from what its
 * builders made (so the map and the world agree) and hands them in as a record.
 *
 * ```js
 * const roads = [{ fine: [[0, 0], [10, 0], [20, 0], [30, 5]] }];
 * console.log(roadHeadingNear(roads, 10, 2)); // the way the road runs there, for a ford or a bridge drawn over it
 * ```
 *
 * @level page
 * @need walls, quays, bridges and streets on a land's sheet
 * @module
 */
import { TAU, sstep } from '../../math/numbers/scalar.js';
import { MAP_COLORS } from './map-glyphs.js';
import { turnAlongLine } from './map-labels.js';

const WALL_INK = '#1f1810',
  HALO = 'rgba(243,236,217,.55)', // a light edge, so dark stonework reads on dark ground too
  NAME_INK = 'rgba(243,236,217,.92)',
  WATER_INK = '#a9d3ea',
  NAMES_FROM = 0.45; // CSS pixels to a metre from which gates, tier walls and streets are named

// A box on the ground, hx by hz about (x, z) and turned by its cosine and sine, drawn no smaller than `least` metres either way.
function box(context, sheet, x, z, hx, hz, cos, sin, least, grow = 0) {
  const a = Math.max(hx, least) + grow,
    b = Math.max(hz, least) + grow;
  context.setTransform(cos * sheet.k, -sin * sheet.k, sin * sheet.k, cos * sheet.k, sheet.X(x), sheet.Z(z));
  context.fillRect(-a, -b, a * 2, b * 2);
}
function line(g, T, pts) {
  g.beginPath();
  for (const p of pts) g.lineTo(T.X(p[0]), T.Z(p[1]));
}
// Stone drawn twice: a light edge, then the dark body.
function inked(context, T, width, ink, draw) {
  context.strokeStyle = HALO;
  context.lineWidth = width + 1.6 * T.u;
  draw();
  context.stroke();
  context.strokeStyle = ink;
  context.lineWidth = width;
  context.stroke();
}
function paintStorm(context, sheet, storm) {
  const cx = sheet.X(storm.x),
    cz = sheet.Z(storm.z);
  context.lineCap = 'butt';
  context.strokeStyle = 'rgba(226,196,138,.2)';
  context.lineWidth = storm.width * sheet.k;
  context.beginPath();
  context.arc(cx, cz, storm.r * sheet.k, -storm.sweep, storm.sweep);
  context.stroke();
  context.lineCap = 'round';
  context.lineWidth = Math.max(1.1 * sheet.u, (storm.width * sheet.k) / 14);
  for (let i = 0; i < 5; i++) {
    // five torn curtains, one behind another, as the wall is built
    context.strokeStyle = `rgba(238,212,158,${0.62 - 0.07 * i})`;
    context.setLineDash([(11 + 5 * i) * sheet.u, (5 + 2 * i) * sheet.u]);
    context.lineDashOffset = i * 7 * sheet.u;
    context.beginPath();
    context.arc(cx, cz, (storm.r + (i / 4 - 0.5) * storm.width) * sheet.k, -storm.sweep, storm.sweep);
    context.stroke();
  }
  context.setLineDash([]);
}
function paintWater(context, sheet, works) {
  context.lineCap = 'butt';
  context.lineJoin = 'round';
  for (const q of works.quays)
    inked(context, sheet, Math.max(1.5 * sheet.u, 2.2 * sheet.k), MAP_COLORS.stone, () => line(context, sheet, q));
  const transform = context.getTransform();
  for (const pass of [0, 1]) {
    context.fillStyle = pass ? MAP_COLORS.stone : WALL_INK;
    for (const d of works.decks)
      if (sheet.sees(d.x, d.z, d.hx + d.hz))
        box(context, sheet, d.x, d.z, d.hx, d.hz, d.c, d.s, 0.8 * sheet.ppu, pass ? 0 : 0.7 * sheet.ppu);
    for (const b of works.bridges) box(context, sheet, b.x, b.z, b.len / 2, b.hw, b.dx, -b.dz, 1.6 * sheet.ppu, pass ? 0 : 0.8 * sheet.ppu);
  }
  context.setTransform(transform);
  context.strokeStyle = '#f3ecd9';
  context.lineWidth = 1.5 * sheet.u;
  context.lineCap = 'round';
  context.setLineDash([0.1, 3.4 * sheet.u]);
  for (const ford of works.fords) {
    // a ford: two rows of stones across the river, either side of the road
    for (const side of [-1, 1]) {
      const off = side * Math.max(5, 3.2 * sheet.ppu),
        ox = ford.x - ford.dz * off,
        oz = ford.z + ford.dx * off;
      context.beginPath();
      context.moveTo(sheet.X(ox - (ford.dx * ford.len) / 2), sheet.Z(oz - (ford.dz * ford.len) / 2));
      context.lineTo(sheet.X(ox + (ford.dx * ford.len) / 2), sheet.Z(oz + (ford.dz * ford.len) / 2));
      context.stroke();
    }
  }
  context.setLineDash([]);
}
function paintWalls(context, sheet, works) {
  const ppm = sheet.k / sheet.u,
    great = b => b.hz >= 1 || b.hx - b.hz < 0.5, // a city's wall or a tower of it; the rest are the walls of courts, estates and gardens
    small = sstep(0.5, 0.8, ppm),
    before = context.getTransform();
  context.lineCap = 'butt';
  context.lineJoin = 'round';
  for (const t of works.tiers) {
    if (t.pts.length < 2 || ppm < 0.2) continue;
    inked(context, sheet, Math.max(1.3 * sheet.u, 1.6 * sheet.k), '#4a3d2e', () => line(context, sheet, t.pts));
  }
  for (const pass of [0, 1]) {
    context.fillStyle = pass ? WALL_INK : HALO;
    for (const wall of works.walls) {
      const big = great(wall);
      if ((!big && small === 0) || !sheet.sees(wall.x, wall.z, wall.hx + wall.hz)) continue;
      context.globalAlpha = big ? sstep(0.04, 0.09, ppm) : small;
      box(
        context,
        sheet,
        wall.x,
        wall.z,
        wall.hx,
        wall.hz,
        Math.cos(wall.rot),
        Math.sin(wall.rot),
        (big ? 0.7 : 0.4) * sheet.ppu,
        pass ? 0 : 0.7 * sheet.ppu,
      );
    }
  }
  context.setTransform(before);
  context.globalAlpha = 1;
  for (const gate of works.gates) {
    if (ppm < 0.15) break;
    // the way through: a light bar across the wall's line
    const x = sheet.X(gate.x),
      y = sheet.Z(gate.z),
      half = Math.max(4 * sheet.k, 3 * sheet.u);
    context.strokeStyle = '#f3ecd9';
    context.lineWidth = Math.max(1.6 * sheet.u, 3 * sheet.k);
    context.beginPath();
    context.moveTo(x - gate.uz * half, y + gate.ux * half);
    context.lineTo(x + gate.uz * half, y - gate.ux * half);
    context.stroke();
  }
}
// Writes a line's name along it at its middle, if the line is long enough on the sheet to carry it.
function nameAlong(sheet, names, fine, name, color) {
  const px = 9.5 * sheet.u,
    i = fine.length >> 1,
    a = fine[Math.max(0, i - 3)],
    b = fine[Math.min(fine.length - 1, i + 3)];
  let len = 0;
  for (let q = 1; q < fine.length; q++) len += Math.hypot(fine[q][0] - fine[q - 1][0], fine[q][1] - fine[q - 1][1]);
  if (len * sheet.k < name.length * px * 0.75 || !sheet.sees(fine[i][0], fine[i][1], 0)) return;
  names.on(name, sheet.X(fine[i][0]), sheet.Z(fine[i][1]), px, {
    italic: true,
    color,
    turn: turnAlongLine(sheet.X(a[0]), sheet.Z(a[1]), sheet.X(b[0]), sheet.Z(b[1])),
  });
}

/**
 * Paints what was built on a land onto its sheet.
 *
 * `works` holds, in metres: `walls` (`{ x, z, hx, hz, rot }`, half sizes and turn), `decks` (piers and moles: `{ x, z,
 * hx, hz, c, s }`, half sizes and the cosine and sine of their turn), `quays` (lines of `[x, z]`), `gates` (`{ x, z, ux,
 * uz, name }`, `u` a pace along the wall), `bridges` (`{ x, z, dx, dz, len, hw }`), `fords` (`{ x, z, dx, dz, len }`, the
 * road's heading), `tiers` (stepped walls inside a city: `{ pts, name }`), `streets` (`{ a, b, name }`), and `storm` (an arc
 * walling a land in: `{ x, z, r, width, sweep, name }`), each list possibly empty and `storm` optional.
 *
 * @param {CanvasRenderingContext2D} context
 * @param {object} works The record above.
 * @param {object} sheet The sheet's scale (see `paintLandSheet`).
 * @param {Record<string, boolean>} layers The layers shown: `quays`, `walls` and the storm's.
 * @param {object} [options]
 * @param {string} [options.stormLayer='storm'] The layer that shows the storm.
 */
export function paintMapWorks(context, works, sheet, layers, { stormLayer = 'storm' } = {}) {
  if (layers[stormLayer] && works.storm) paintStorm(context, sheet, works.storm);
  if (layers.quays) paintWater(context, sheet, works);
  if (layers.walls) paintWalls(context, sheet, works);
}

/**
 * Writes the names of what was built where there is room: the storm, gates, tier walls and streets, then the land's
 * rivers and chosen roads along their lines.
 *
 * @param {object} works The record of {@link paintMapWorks}.
 * @param {object} options
 * @param {{ locations: { name: string }[], rivers: { fine: number[][], name?: string }[], roads: { fine: number[][], name?: string }[] }} options.land
 *   The land: a gate that shares a place's name is not named twice.
 * @param {object} options.sheet The sheet's scale (see `paintLandSheet`).
 * @param {Record<string, boolean>} options.layers The layers shown: `walls`, `regions` (rivers' and roads' names) and the storm's.
 * @param {object} options.names The sheet's label set (`createMapLabelSet`).
 * @param {string} [options.stormLayer='storm'] The layer that shows the storm.
 * @param {(road: object) => boolean} [options.roadNamed] Whether a road is named along its line (none by default).
 */
export function nameMapWorks(works, { land, sheet, layers, names, stormLayer = 'storm', roadNamed = () => false }) {
  const kept = works,
    ppm = sheet.k / sheet.u,
    along = (name, a, b) =>
      names.on(name, sheet.X((a[0] + b[0]) / 2), sheet.Z((a[1] + b[1]) / 2), 9.5 * sheet.u, {
        italic: true,
        color: NAME_INK,
        turn: turnAlongLine(sheet.X(a[0]), sheet.Z(a[1]), sheet.X(b[0]), sheet.Z(b[1])),
      });
  if (layers[stormLayer] && kept.storm)
    names.on(kept.storm.name, sheet.X(kept.storm.x + kept.storm.r), sheet.Z(kept.storm.z), 11.5 * sheet.u, {
      italic: true,
      color: '#f0dcae',
      turn: -Math.PI / 2,
    });
  if (layers.walls && ppm >= NAMES_FROM) {
    for (const gate of kept.gates)
      if (gate.name && !land.locations.some(l => l.name === gate.name))
        names.beside(gate.name, sheet.X(gate.x), sheet.Z(gate.z), 10.5 * sheet.u, { color: NAME_INK, gap: 13 });
    for (const t of kept.tiers)
      if (t.name && t.pts.length > 8) along(t.name, t.pts[(t.pts.length >> 1) - 4], t.pts[(t.pts.length >> 1) + 4]);
    for (const s of kept.streets) along(s.name, s.a, s.b);
  }
  if (!layers.regions) return;
  for (const r of land.rivers) if (r.name) nameAlong(sheet, names, r.fine, r.name, WATER_INK);
  for (const r of land.roads) if (roadNamed(r)) nameAlong(sheet, names, r.fine, r.name, NAME_INK);
}

/**
 * Whether a point of a land lies under water, by its baked depth grid (`stride` points a side over `size` metres from
 * `x0`, `z0`; `depth(index)` metres of water there).
 *
 * @param {{ stride: number, size: number, x0: number, z0: number, depth: (index: number) => number }} land
 * @param {number} x
 * @param {number} z
 * @returns {boolean}
 */
export function landOverWater(land, x, z) {
  const n = land.stride,
    f = (n - 1) / land.size,
    i = Math.round((x - land.x0) * f),
    j = Math.round((z - land.z0) * f);
  return i >= 0 && j >= 0 && i < n && j < n && land.depth(j * n + i) > 0;
}

/**
 * The decks that stand in the water off a shore: piers, moles and quays, not a boat out at sea.
 *
 * @param {object} land The land (see {@link landOverWater}).
 * @param {{ x: number, z: number }[]} decks Every deck of the land.
 * @param {number} [shoreReach=70] Metres within which land must lie for a deck over water to count.
 * @returns {object[]}
 */
export function harbourDecks(land, decks, shoreReach = 70) {
  const byShore = d => {
    for (let a = 0; a < TAU; a += TAU / 8)
      for (const r of [shoreReach / 2, shoreReach]) if (!landOverWater(land, d.x + Math.cos(a) * r, d.z + Math.sin(a) * r)) return true;
    return false;
  };
  return decks.filter(d => landOverWater(land, d.x, d.z) && byShore(d));
}

/**
 * The heading of the road that passes nearest (x, z), as a unit vector; null where no road has three points to bend through.
 *
 * @param {{ fine: number[][] }[]} roads
 * @param {number} x
 * @param {number} z
 * @returns {{ dx: number, dz: number }|null}
 */
export function roadHeadingNear(roads, x, z) {
  let best = null,
    least = Infinity;
  for (const road of roads)
    for (let i = 1; i < road.fine.length - 1; i++) {
      const d = (road.fine[i][0] - x) ** 2 + (road.fine[i][1] - z) ** 2;
      if (d < least) {
        least = d;
        best = [road.fine[i - 1], road.fine[i + 1]];
      }
    }
  if (!best) return null;
  const dx = best[1][0] - best[0][0],
    dz = best[1][1] - best[0][1],
    l = Math.hypot(dx, dz);
  return { dx: dx / l, dz: dz / l };
}
