/**
 * What was built on a land, drawn on its sheet: walls and towers, gates, quays, piers and moles, bridges and fords, the
 * stepped walls of a city's tiers, streets, and an arc of storm walling a land in. A world gathers these from what its
 * builders made (so the map and the world agree) and hands them in as a record.
 * @module
 */
import { TAU, sstep } from '../math/scalar.js';
import { MAP_COLORS } from './map-glyphs.js';
import { turnAlongLine } from './map-labels.js';

const WALL_INK = '#1f1810',
  HALO = 'rgba(243,236,217,.55)', // a light edge, so dark stonework reads on dark ground too
  NAME_INK = 'rgba(243,236,217,.92)',
  WATER_INK = '#a9d3ea',
  NAMES_FROM = 0.45; // CSS pixels to a metre from which gates, tier walls and streets are named

// A box on the ground, hx by hz about (x, z) and turned by its cosine and sine, drawn no smaller than `least` metres either way.
function box(g, T, x, z, hx, hz, cos, sin, least, grow = 0) {
  const a = Math.max(hx, least) + grow,
    b = Math.max(hz, least) + grow;
  g.setTransform(cos * T.k, -sin * T.k, sin * T.k, cos * T.k, T.X(x), T.Z(z));
  g.fillRect(-a, -b, a * 2, b * 2);
}
function line(g, T, pts) {
  g.beginPath();
  for (const p of pts) g.lineTo(T.X(p[0]), T.Z(p[1]));
}
// Stone drawn twice: a light edge, then the dark body.
function inked(g, T, width, ink, draw) {
  g.strokeStyle = HALO;
  g.lineWidth = width + 1.6 * T.u;
  draw();
  g.stroke();
  g.strokeStyle = ink;
  g.lineWidth = width;
  g.stroke();
}
function paintStorm(g, T, q) {
  const cx = T.X(q.x),
    cz = T.Z(q.z);
  g.lineCap = 'butt';
  g.strokeStyle = 'rgba(226,196,138,.2)';
  g.lineWidth = q.width * T.k;
  g.beginPath();
  g.arc(cx, cz, q.r * T.k, -q.sweep, q.sweep);
  g.stroke();
  g.lineCap = 'round';
  g.lineWidth = Math.max(1.1 * T.u, (q.width * T.k) / 14);
  for (let i = 0; i < 5; i++) {
    // five torn curtains, one behind another, as the wall is built
    g.strokeStyle = `rgba(238,212,158,${0.62 - 0.07 * i})`;
    g.setLineDash([(11 + 5 * i) * T.u, (5 + 2 * i) * T.u]);
    g.lineDashOffset = i * 7 * T.u;
    g.beginPath();
    g.arc(cx, cz, (q.r + (i / 4 - 0.5) * q.width) * T.k, -q.sweep, q.sweep);
    g.stroke();
  }
  g.setLineDash([]);
}
function paintWater(g, T, W) {
  g.lineCap = 'butt';
  g.lineJoin = 'round';
  for (const q of W.quays) inked(g, T, Math.max(1.5 * T.u, 2.2 * T.k), MAP_COLORS.stone, () => line(g, T, q));
  const tf = g.getTransform();
  for (const pass of [0, 1]) {
    g.fillStyle = pass ? MAP_COLORS.stone : WALL_INK;
    for (const d of W.decks)
      if (T.sees(d.x, d.z, d.hx + d.hz)) box(g, T, d.x, d.z, d.hx, d.hz, d.c, d.s, 0.8 * T.ppu, pass ? 0 : 0.7 * T.ppu);
    for (const b of W.bridges) box(g, T, b.x, b.z, b.len / 2, b.hw, b.dx, -b.dz, 1.6 * T.ppu, pass ? 0 : 0.8 * T.ppu);
  }
  g.setTransform(tf);
  g.strokeStyle = '#f3ecd9';
  g.lineWidth = 1.5 * T.u;
  g.lineCap = 'round';
  g.setLineDash([0.1, 3.4 * T.u]);
  for (const f of W.fords) {
    // a ford: two rows of stones across the river, either side of the road
    for (const side of [-1, 1]) {
      const off = side * Math.max(5, 3.2 * T.ppu),
        ox = f.x - f.dz * off,
        oz = f.z + f.dx * off;
      g.beginPath();
      g.moveTo(T.X(ox - (f.dx * f.len) / 2), T.Z(oz - (f.dz * f.len) / 2));
      g.lineTo(T.X(ox + (f.dx * f.len) / 2), T.Z(oz + (f.dz * f.len) / 2));
      g.stroke();
    }
  }
  g.setLineDash([]);
}
function paintWalls(g, T, W) {
  const ppm = T.k / T.u,
    great = b => b.hz >= 1 || b.hx - b.hz < 0.5, // a city's wall or a tower of it; the rest are the walls of courts, estates and gardens
    small = sstep(0.5, 0.8, ppm),
    tf = g.getTransform();
  g.lineCap = 'butt';
  g.lineJoin = 'round';
  for (const t of W.tiers) {
    if (t.pts.length < 2 || ppm < 0.2) continue;
    inked(g, T, Math.max(1.3 * T.u, 1.6 * T.k), '#4a3d2e', () => line(g, T, t.pts));
  }
  for (const pass of [0, 1]) {
    g.fillStyle = pass ? WALL_INK : HALO;
    for (const b of W.walls) {
      const big = great(b);
      if ((!big && small === 0) || !T.sees(b.x, b.z, b.hx + b.hz)) continue;
      g.globalAlpha = big ? sstep(0.04, 0.09, ppm) : small;
      box(g, T, b.x, b.z, b.hx, b.hz, Math.cos(b.rot), Math.sin(b.rot), (big ? 0.7 : 0.4) * T.ppu, pass ? 0 : 0.7 * T.ppu);
    }
  }
  g.setTransform(tf);
  g.globalAlpha = 1;
  for (const gate of W.gates) {
    if (ppm < 0.15) break;
    // the way through: a light bar across the wall's line
    const x = T.X(gate.x),
      y = T.Z(gate.z),
      half = Math.max(4 * T.k, 3 * T.u);
    g.strokeStyle = '#f3ecd9';
    g.lineWidth = Math.max(1.6 * T.u, 3 * T.k);
    g.beginPath();
    g.moveTo(x - gate.uz * half, y + gate.ux * half);
    g.lineTo(x + gate.uz * half, y - gate.ux * half);
    g.stroke();
  }
}
// Writes a line's name along it at its middle, if the line is long enough on the sheet to carry it.
function nameAlong(T, names, fine, name, color) {
  const px = 9.5 * T.u,
    i = fine.length >> 1,
    a = fine[Math.max(0, i - 3)],
    b = fine[Math.min(fine.length - 1, i + 3)];
  let len = 0;
  for (let q = 1; q < fine.length; q++) len += Math.hypot(fine[q][0] - fine[q - 1][0], fine[q][1] - fine[q - 1][1]);
  if (len * T.k < name.length * px * 0.75 || !T.sees(fine[i][0], fine[i][1], 0)) return;
  names.on(name, T.X(fine[i][0]), T.Z(fine[i][1]), px, {
    italic: true,
    color,
    turn: turnAlongLine(T.X(a[0]), T.Z(a[1]), T.X(b[0]), T.Z(b[1])),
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
 * @param {CanvasRenderingContext2D} g
 * @param {object} works The record above.
 * @param {object} T The sheet's scale (see `paintLandSheet`).
 * @param {Record<string, boolean>} layers The layers shown: `quays`, `walls` and the storm's.
 * @param {object} [options]
 * @param {string} [options.stormLayer='storm'] The layer that shows the storm.
 */
export function paintMapWorks(g, works, T, layers, { stormLayer = 'storm' } = {}) {
  if (layers[stormLayer] && works.storm) paintStorm(g, T, works.storm);
  if (layers.quays) paintWater(g, T, works);
  if (layers.walls) paintWalls(g, T, works);
}

/**
 * Writes the names of what was built where there is room: the storm, gates, tier walls and streets, then the land's
 * rivers and chosen roads along their lines.
 *
 * @param {object} works The record of {@link paintMapWorks}.
 * @param {{ locations: { name: string }[], rivers: { fine: number[][], name?: string }[], roads: { fine: number[][], name?: string }[] }} land
 *   The land: a gate that shares a place's name is not named twice.
 * @param {object} T The sheet's scale (see `paintLandSheet`).
 * @param {Record<string, boolean>} layers The layers shown: `walls`, `regions` (rivers' and roads' names) and the storm's.
 * @param {object} names The sheet's label set (`createMapLabelSet`).
 * @param {object} [options]
 * @param {string} [options.stormLayer='storm'] The layer that shows the storm.
 * @param {(road: object) => boolean} [options.roadNamed] Whether a road is named along its line (none by default).
 */
export function nameMapWorks(works, land, T, layers, names, { stormLayer = 'storm', roadNamed = () => false } = {}) {
  const W = works,
    ppm = T.k / T.u,
    along = (name, a, b) =>
      names.on(name, T.X((a[0] + b[0]) / 2), T.Z((a[1] + b[1]) / 2), 9.5 * T.u, {
        italic: true,
        color: NAME_INK,
        turn: turnAlongLine(T.X(a[0]), T.Z(a[1]), T.X(b[0]), T.Z(b[1])),
      });
  if (layers[stormLayer] && W.storm)
    names.on(W.storm.name, T.X(W.storm.x + W.storm.r), T.Z(W.storm.z), 11.5 * T.u, {
      italic: true,
      color: '#f0dcae',
      turn: -Math.PI / 2,
    });
  if (layers.walls && ppm >= NAMES_FROM) {
    for (const gate of W.gates)
      if (gate.name && !land.locations.some(l => l.name === gate.name))
        names.beside(gate.name, T.X(gate.x), T.Z(gate.z), 10.5 * T.u, { color: NAME_INK, gap: 13 });
    for (const t of W.tiers) if (t.name && t.pts.length > 8) along(t.name, t.pts[(t.pts.length >> 1) - 4], t.pts[(t.pts.length >> 1) + 4]);
    for (const s of W.streets) along(s.name, s.a, s.b);
  }
  if (!layers.regions) return;
  for (const r of land.rivers) if (r.name) nameAlong(T, names, r.fine, r.name, WATER_INK);
  for (const r of land.roads) if (roadNamed(r)) nameAlong(T, names, r.fine, r.name, NAME_INK);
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
    bd = Infinity;
  for (const r of roads)
    for (let i = 1; i < r.fine.length - 1; i++) {
      const d = (r.fine[i][0] - x) ** 2 + (r.fine[i][1] - z) ** 2;
      if (d < bd) {
        bd = d;
        best = [r.fine[i - 1], r.fine[i + 1]];
      }
    }
  if (!best) return null;
  const dx = best[1][0] - best[0][0],
    dz = best[1][1] - best[0][1],
    l = Math.hypot(dx, dz);
  return { dx: dx / l, dz: dz / l };
}
