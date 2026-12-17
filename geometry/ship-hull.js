/**
 * A vessel's hull, from her spec and lines (ship-lines.js): a shell of strakes lofted through her stations with wales, weed
 * below the waterline and wear above it, keel, stem and sternpost, a rudder hung on its post, decks of planks, bulwarks with
 * timberheads and a cap rail, and the inside of an open boat (ribs, floor, thwarts). Builders: parts.hull and parts.deck take
 * timber, parts.iron small ironwork. Bow to -z, the waterline at y 0.
 * @module
 */
import * as THREE from 'three';
import { dim } from '../math/color.js';
import { createHash } from '../math/random.js';
import { lerp, sstep } from '../math/scalar.js';
import { C, TRS, createUnitShapes, stick } from './primitives.js';
import { sampleSurface as surf } from './sampled-surface.js';
import { shipStations as stations } from './ship-lines.js';

const TAR = [0.05, 0.045, 0.04],
  WEED = [0.06, 0.075, 0.035], // the growth on her bottom
  SLIME = [0.15, 0.18, 0.08], // the green band the water line leaves
  BLEACH = [0.4, 0.37, 0.32], // timber greyed by sun and salt, where hands and ropes wear it pale
  WET = 0.12, // metres over the water her planking is dark from wash and spray
  IRON = [0.07, 0.065, 0.06],
  PLANK = 0.24, // a deck plank's width
  STATIONS = 26, // the frames her shell is drawn through, bow to stern
  RIB_GAP = 0.42, // metres between an open boat's ribs
  BOARDS_OVER_BILGE = 0.03; // metres an open boat's bottom boards lie over her bottom
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/**
 * Makes the hull builder, with the seeded hash that shades each plank and the unit shapes its timbers are cut from.
 *
 * @param {object} [options]
 * @param {(x: number, y: number, salt: number) => number} [options.hash] - A seeded hash of whole numbers to [0, 1), as
 *   `createHash(seed)` makes (seed 0 if none is given).
 * @param {ReturnType<typeof createUnitShapes>} [options.shapes] - Unit shapes (`box`, `cyl6`, ...), as `createUnitShapes` makes.
 * @returns {{ buildHull: (parts: object, spec: object, lines: object) => void }} buildHull fills `parts.hull`, `parts.deck` and
 *   `parts.iron` (geometry builders) with the whole hull of a spec; `spec.far` builds the light hull seen from afar.
 */
export function createShipHull({ hash = createHash(), shapes = createUnitShapes() } = {}) {
  // What a strake of her side looks like at a height: tarred and grown with weed below the water, a green band at the
  // waterline and a dark wet band over it, greyed by the weather the higher it stands, each plank its own shade, scraped
  // pale where fenders rub; `lap` is the tarred seam between strakes. A spec's `weather` (1 when not given) scales the greying
  // and the scrapes: a hull of a wood black through, which sun and salt cannot pale, gives a small one.
  function plankColour(spec, tone, k, butt, y, lap) {
    const wear = 0.93 + 0.12 * hash(k, butt, 211),
      weather = spec.weather ?? 1,
      [p0, p1, paint] = spec.paint ?? [-1, -1, 0],
      painted = spec.strakes - 1 - k >= p0 && spec.strakes - 1 - k <= p1,
      weathered = mix(tone, BLEACH, (0.18 + 0.22 * sstep(0, spec.strakes, k)) * weather);
    let c;
    if (y < -0.06) c = mix(mix(tone, TAR, 0.55), WEED, 0.35 + 0.4 * sstep(-0.1, -1.2, y));
    else if (y < 0.1) c = mix(SLIME, tone, sstep(-0.06, 0.1, y) * 0.6);
    else c = dim(painted ? mix(C(paint), BLEACH, 0.12) : weathered, 0.72 + 0.28 * sstep(0.1, WET + 0.3, y));
    c = lap ? mix(c, TAR, 0.45) : dim(c, wear);
    return y > 0.1 && y < 0.6 && hash(butt, k, 219) < 0.25 ? mix(c, BLEACH, 0.3 * weather) : c; // scrapes where she has lain against quays
  }

  // Her shell: both sides lofted through the stations, two rows to a strake (the plank's face and its lapped or caulked edge).
  function shell(gb, spec, lines) {
    const zs = stations(lines, spec.far ? 8 : STATIONS),
      S = spec.far ? 3 : spec.strakes,
      clinker = spec.build === 'clinker' && !spec.far,
      edge = clinker ? 0.78 : 0.94, // where a strake's lapped or caulked edge begins
      thick = clinker ? 0.012 * spec.beam : 0, // how far a lapped strake stands out from the one under it
      rows = spec.far ? S : S * 2,
      vOf = j => (spec.far ? j / S : (Math.floor(j / 2) + (j % 2) * edge) / S),
      tone = C(spec.hull);
    for (const side of [1, -1]) {
      const at = (cu, cv) => {
        const i = Math.round(cu * (zs.length - 1)),
          j = Math.round(cv * rows),
          [x, y, z] = lines.frame(zs[i], vOf(j)),
          out = clinker && j % 2 === 0 && j > 0 && j < rows ? thick : 0;
        return [side * (x + out), y, z];
      };
      const colour = (cu, cv) => {
        const i = Math.floor(cu * (zs.length - 1)),
          j = Math.floor(cv * rows),
          k = spec.far ? j * Math.round(spec.strakes / S) : j >> 1,
          z = (zs[i] + zs[Math.min(zs.length - 1, i + 1)]) / 2,
          y = lines.frame(z, (vOf(j) + vOf(j + 1)) / 2)[1];
        return plankColour(spec, tone, k, Math.floor((i + k * 2) / 4), y, !spec.far && j % 2 === 1);
      };
      surf(gb, zs.length - 1, rows, at, colour, { flip: side < 0 });
    }
  }

  // The transom: boards across her stern between the last stations, matching the shell's strake steps so clinker laps and
  // curved hull lines close watertight at the corners, with the master's windows where she has a cabin aft.
  function transom(gb, spec, lines) {
    const { L } = lines,
      tone = C(spec.hull),
      S = spec.far ? 3 : spec.strakes,
      clinker = spec.build === 'clinker' && !spec.far,
      edge = clinker ? 0.78 : 0.94,
      thick = clinker ? 0.012 * spec.beam : 0,
      rows = spec.far ? S : S * 2,
      vOf = j => (spec.far ? j / S : (Math.floor(j / 2) + (j % 2) * edge) / S),
      corner = j => {
        const p = lines.frame(L, vOf(j)),
          out = clinker && j % 2 === 0 && j > 0 && j < rows ? thick : 0;
        return [p[0] + out, p[1], p[2]];
      };
    for (let j = 0; j < rows; j++) {
      const a = corner(j),
        d = corner(j + 1),
        k = spec.far ? j : j >> 1,
        c = dim(a[1] < 0 ? mix(tone, TAR, 0.6) : mix(tone, BLEACH, 0.15 * (spec.weather ?? 1)), 0.8 + 0.25 * hash(k, 9, 213));
      quad(gb, [a[0], a[1], a[2]], [d[0], d[1], d[2]], [-d[0], d[1], d[2]], [-a[0], a[1], a[2]], c);
    }
    if (!spec.windows || spec.far) return;
    const sill = lines.deck(L) - 1.5,
      z = lines.frame(L, lines.uAt(L, sill))[2] + 0.03,
      frameTone = dim(tone, 0.75);
    for (let k = -2; k <= 2; k++) {
      gb.box(k * 0.82, sill, z, 0.6, 0.85, 0.05, [0.03, 0.035, 0.04]);
      gb.box(k * 0.82, sill - 0.08, z + 0.03, 0.72, 0.08, 0.09, frameTone);
      gb.box(k * 0.82, sill + 0.85, z + 0.03, 0.72, 0.08, 0.09, frameTone);
      gb.box(k * 0.82, sill + 0.4, z + 0.03, 0.6, 0.03, 0.03, frameTone);
      gb.box(k * 0.82, sill, z + 0.03, 0.03, 0.85, 0.03, frameTone);
    }
  }

  // The way three corners turn, as a unit vector, or null where they lie on one line and have no face.
  function facing(a, b, c) {
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2],
      nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx,
      l = Math.hypot(nx, ny, nz);
    return l < 1e-9 ? null : [nx / l, ny / l, nz / l];
  }

  // A quad between four points, facing as one board turns with its whole outline (a face that bends a little across its
  // diagonal keeps one shade). Where the outline gives no turn (the transom's bottom row, whose fourth corner is its first
  // again along the keel) its first triangle's turn stands in, and a triangle with no area is left out rather than drawn with
  // no normal.
  function quad(gb, a, b, c, d, col) {
    const n = facing(a, b, d) ?? facing(a, b, c);
    if (!n) return;
    for (const [p, q] of [
      [b, c],
      [c, d],
    ])
      if (facing(a, p, q)) for (const v of [a, p, q]) gb.raw(v[0], v[1], v[2], n[0], n[1], n[2], col[0], col[1], col[2]);
  }

  // A run of timber along her side at height y over the water (a wale), or along the rail (u given), standing `out` proud.
  function alongSide(gb, lines, from, to, place, size, col, out = 0.04) {
    const zs = stations(lines, STATIONS).filter(z => z >= from && z <= to);
    for (const side of [1, -1])
      for (let i = 0; i < zs.length - 1; i++) {
        const p = place(zs[i]),
          q = place(zs[i + 1]);
        if (Math.abs(p[1] - q[1]) > 0.3) continue; // where a rail steps, the timber stops
        stick(gb, [side * (p[0] + out), p[1], p[2]], [side * (q[0] + out), q[1], q[2]], size, col, shapes.box);
      }
  }

  const RUDDER_POINTS = 6; // points up the sternpost that the blade's leading edge follows
  // A rudder blade in one piece, as a shipwright cuts it from planks edge-joined and trimmed: its leading edge straight down the
  // sternpost (between heights k0 and k1 on it, set a hand's breadth aft of it), its trailing edge narrowing from `span` metres at
  // the foot to under half that at the head, its foot rounded off, and its edges eased. `thick` is its thickness in metres.
  // Built on its side in the frame's (z, y) plane and stood up across x.
  function rudderBlade(lines, L, k0, k1, span, thick) {
    const lead = [];
    for (let i = 0; i <= RUDDER_POINTS; i++) {
      const [, y, z] = lines.frame(L, lerp(k0, k1, i / RUDDER_POINTS));
      lead.push([z + 0.08, y]);
    }
    const width = t => span * (1 - 0.55 * t),
      foot = Math.min(0.35 * span, 0.3 * (lead[RUDDER_POINTS][1] - lead[0][1])), // how far up the trailing edge the foot's curve reaches
      shape = new THREE.Shape();
    shape.moveTo(lead[0][0], lead[0][1]);
    for (let i = 1; i <= RUDDER_POINTS; i++) shape.lineTo(lead[i][0], lead[i][1]);
    const [headZ, headY] = lead[RUDDER_POINTS],
      [footZ, footY] = lead[0];
    shape.lineTo(headZ + width(1), headY);
    shape.lineTo(footZ + width(0), footY + foot);
    shape.quadraticCurveTo(footZ + width(0), footY, footZ + width(0) - foot, footY);
    shape.closePath();
    const bevel = thick * 0.3;
    return new THREE.ExtrudeGeometry(shape, {
      depth: thick - 2 * bevel,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: Math.min(bevel, 0.03),
      bevelSegments: 1,
      curveSegments: 5,
    })
      .translate(0, 0, -(thick - 2 * bevel) / 2)
      .rotateY(-Math.PI / 2);
  }

  // Keel, stem and sternpost, the wales, and the rudder hung on the sternpost with its pintles.
  function backbone(parts, spec, lines) {
    const { hull, iron } = parts,
      { L } = lines,
      heft = spec.beam / 4, // a boat's timbers are as much lighter as she is narrower
      post = dim(C(spec.hull), 0.78);
    const profile = (zFrom, zTo, n) => {
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const z = lerp(zFrom, zTo, i / n);
        pts.push(lines.frame(z, 0));
      }
      return pts;
    };
    // the keel and the forefoot sweeping up into the stem, which stands proud of the rail as a stem-head
    const bow = [...profile(L * 0.2, -L, 8)];
    for (let i = 1; i <= 6; i++) bow.push(lines.frame(-L, i / 6, lines.top(-L) + 0.35 * heft * (i === 6 ? 1 : 0)));
    for (let i = 0; i < bow.length - 1; i++) stick(hull, bow[i], bow[i + 1], 0.2 * heft + 0.03, post, shapes.box);
    const stern = [...profile(L * 0.2, L, 6)];
    for (let i = 1; i <= 6; i++) stern.push(lines.frame(L, i / 6, lines.top(L) + (lines.pointed ? 0.25 * heft : -0.05)));
    for (let i = 0; i < stern.length - 1; i++) stick(hull, stern[i], stern[i + 1], 0.2 * heft + 0.03, post, shapes.box);
    if (spec.far) return;
    for (const y of spec.wales ?? [])
      alongSide(hull, lines, -L, L, z => lines.frame(z, lines.uAt(z, y)), 0.17, mix(C(spec.hull), TAR, 0.5), 0.06); // wales are tarred
    if ((spec.gear ?? []).includes('steering')) return; // she steers by oars on her quarters (ship-fittings.js)
    // the rudder: a blade hung behind the sternpost from the keel to over the water, wider at its foot
    const k0 = lines.uAt(L, lines.keel(L) + 0.05),
      k1 = lines.uAt(L, Math.min(lines.top(L) - 0.2, 0.55 + spec.rail * 0.4));
    hull.add(rudderBlade(lines, L, k0, k1, Math.max(0.45, spec.beam * 0.32), 0.1 * heft + 0.05), dim(C(spec.hull), 0.85), TRS(0, 0, 0));
    for (const t of [0.15, 0.5, 0.85]) {
      const [, y, z] = lines.frame(L, lerp(k0, k1, t));
      iron.add(shapes.box, IRON, TRS(0, y, z + 0.12, 0.14 * heft + 0.06, 0.06, 0.5));
    }
  }

  // A deck plank's run from z0 to z1 at x, in the pieces left where an open hatch is cut through it.
  function cutByHatch(spec, x, z0, z1) {
    const [hz, hw, hl, open] = spec.hatch ?? [];
    if (!open || Math.abs(x) > hw + 0.1 || z1 < hz - hl || z0 > hz + hl) return [[z0, z1]];
    return [
      [z0, hz - hl],
      [hz + hl, z1],
    ].filter(([a, b]) => b - a > 0.05);
  }

  // The decks, plank by plank fore and aft, each cut to her side; under an open hatch the beams that carry them.
  function decks(gb, spec, lines) {
    const { L } = lines,
      tone = C(spec.deckTone),
      fore = Math.max(-L + 0.3, lines.fore[0]),
      aft = Math.min(L - 0.05, lines.aft[0]);
    for (const [z0, z1] of [
      [-L + 0.3, fore],
      [fore, aft],
      [aft, L - 0.05],
    ]) {
      if (z1 - z0 < 0.3) continue;
      const y = lines.deck((z0 + z1) / 2),
        beam = lines.inner(0, y);
      for (let x = -beam + PLANK / 2; x < beam; x += PLANK) {
        let from = null,
          to = null;
        for (let z = z0; z <= z1 + 1e-6; z += 0.05)
          if (lines.inner(z, y) - 0.1 > Math.abs(x)) {
            from ??= z;
            to = z;
          }
        if (from === null || to - from < 0.3) continue;
        const k = 0.82 + 0.3 * hash(Math.round(x * 31), Math.round(z0), 214);
        for (const [a, b] of cutByHatch(spec, x, from, to)) gb.box(x, y - 0.09, (a + b) / 2, PLANK, 0.09, b - a, dim(tone, k)); // laid close: the seams show in the planks' shades
      }
      if (z0 < -L + 0.5) foredeck(gb, lines, y, dim(tone, 0.8));
      // the margin plank along her side, which the deck planks' ends are let into
      alongSide(gb, lines, z0, z1, z => [lines.inner(z, y) - 0.12, y - 0.11, z], 0.22, dim(tone, 0.8), 0);
    }
    for (const [brk, openings] of [
      [fore, spec.fore?.[2]],
      [aft, spec.aft?.[2]],
    ])
      if (Math.abs(brk) < L - 0.5) bulkhead(gb, spec, lines, brk, openings);
  }

  // Where a deck steps up to a forecastle or quarterdeck, the boarded front between the two, with its openings (a door into
  // the space under the upper deck, or a gangway with steps up to it) and a breast rail along the upper deck's edge.
  // Without it the open hold shows the water through her shell.
  function bulkhead(gb, spec, lines, z, openings = [[0, 0.45, 1.8]]) {
    const low = Math.min(lines.deck(z - 0.01), lines.deck(z + 0.01)),
      high = Math.max(lines.deck(z - 0.01), lines.deck(z + 0.01));
    if (high - low < 0.2) return;
    const tone = mix(C(spec.hull), BLEACH, 0.2 * (spec.weather ?? 1)),
      toWaist = z < 0 ? 1 : -1,
      face = z + toWaist * 0.04,
      reach = y => lines.inner(face, y) - 0.04,
      half = Math.max(reach(low), reach(high)),
      within = x => openings.find(([at, w]) => Math.abs(x - at) < w);
    for (let x = -half + PLANK / 2; x < half; x += PLANK) {
      let top = high;
      while (top > low && reach(top) < Math.abs(x) + PLANK / 2) top -= 0.05; // her sides draw in as they rise
      const gap = within(x),
        shade = 0.8 + 0.25 * hash(Math.round(x * 17), Math.round(z), 226);
      if (top - low < 0.1 || (gap && !gap[2])) continue; // a gangway stands open
      if (gap) {
        const head = low + Math.min(gap[2], high - low - 0.12);
        if (!gap[3]) gb.box(x, low - 0.12, face, PLANK - 0.012, head - low + 0.12, 0.07, dim(tone, 0.62)); // the door's boards, unless it stands open
        gb.box(x, head, face, PLANK - 0.012, top - head, 0.07, dim(tone, shade));
      } else gb.box(x, low - 0.12, face, PLANK - 0.012, top - low + 0.12, 0.07, dim(tone, shade));
    }
    const rail = high + 0.95;
    for (const [at, w, door] of openings) {
      if (door) {
        const head = low + Math.min(door, high - low - 0.12);
        gb.box(at, head, face + toWaist * 0.03, w * 2 + 0.16, 0.1, 0.08, dim(tone, 0.6)); // the door's head
        for (const s of [-1, 1]) gb.box(at + s * (w + 0.04), low, face + toWaist * 0.03, 0.1, head - low, 0.1, dim(tone, 0.7)); // its posts
        continue;
      }
      // a flight of steps up from the waist, the highest against the bulkhead
      const n = Math.max(2, Math.round((high - low) / 0.28)),
        tread = 0.27;
      for (let k = 0; k < n; k++)
        gb.box(
          at,
          low,
          face + toWaist * (n - k - 0.5) * tread,
          w * 2 - 0.1,
          ((k + 1) / n) * (high - low),
          tread,
          dim(tone, 0.85 + 0.15 * (k % 2)),
        );
    }
    const ends = [-half, ...openings.filter(o => !o[2]).flatMap(([at, w]) => [at - w, at + w]), half].sort((p, q) => p - q);
    for (let i = 0; i < ends.length - 1; i += 2) {
      const x0 = ends[i],
        x1 = ends[i + 1];
      if (x1 - x0 < 0.2) continue;
      gb.box((x0 + x1) / 2, rail, z, x1 - x0, 0.08, 0.12, mix(tone, BLEACH, 0.3 * (spec.weather ?? 1))); // the breast rail, broken where a gangway comes up
      const posts = Math.max(1, Math.round((x1 - x0) / 0.8));
      for (let k = 0; k <= posts; k++) gb.box(lerp(x0 + 0.05, x1 - 0.05, k / posts), high, z, 0.08, rail - high, 0.08, dim(tone, 0.85)); // its stanchions
    }
  }

  // The deck right forward, where her sides lean out to the stem: one sheet out to the planking, so no water shows at the bow.
  function foredeck(gb, lines, y, tone) {
    const { L } = lines,
      n = 6;
    surf(
      gb,
      n,
      1,
      (cu, cv) => {
        const z = lerp(-L, -L * 0.55, cu),
          [x, , zz] = lines.frame(z, lines.uAt(z, y));
        return [lerp(x, -x, cv) * 0.97, y - 0.004, zz];
      },
      tone,
    );
  }

  // Bulwarks: their inner face from deck to rail, timberheads standing up inside them, the cap rail, scuppers at the deck.
  function bulwarks(parts, spec, lines) {
    const { hull } = parts,
      { L } = lines,
      tone = C(spec.hull),
      zs = stations(lines, STATIONS);
    for (let i = 0; i < zs.length - 1; i++) {
      const z0 = zs[i],
        z1 = zs[i + 1];
      if (z1 - z0 < 0.01) continue;
      const zm = (z0 + z1) / 2,
        d0 = lines.deck(zm),
        inner = dim(mix(tone, BLEACH, 0.15 * (spec.weather ?? 1)), 0.85 + 0.2 * hash(i, 3, 212));
      for (const s of [-1, 1]) {
        // the inner face follows her side as it leans out at the ends: from just under the deck to the rail
        const within = (z, u, dy) => {
            const [x, y, zz] = lines.frame(z, u);
            return [s * Math.max(0, x - 0.07), y + dy, zz];
          },
          p0 = within(z0, lines.uAt(z0, d0 - 0.12), 0),
          p1 = within(z1, lines.uAt(z1, d0 - 0.12), 0),
          q0 = within(z0, 1, -0.02),
          q1 = within(z1, 1, -0.02);
        if (s > 0) quad(hull, p0, p1, q1, q0, inner);
        else quad(hull, p0, q0, q1, p1, inner);
        if (i % 2 === 0 && Math.abs(zm) < L - 0.6)
          hull.box(p0[0] - s * 0.07, d0, zm, 0.13, lines.top(zm) - d0 + 0.06, 0.13, dim(tone, 0.85)); // a timberhead
        if (i % 3 === 1 && Math.abs(zm) < L * 0.7) {
          const [x] = lines.frame(zm, lines.uAt(zm, d0 + 0.04));
          hull.box(s * (x + 0.005), d0 - 0.02, zm, 0.03, 0.08, 0.2, dim(tone, 0.3)); // a scupper
        }
      }
    }
    alongSide(
      hull,
      lines,
      -L,
      L,
      z => lines.frame(z, 1),
      0.13 * Math.min(1, spec.rail),
      mix(tone, BLEACH, 0.35 * (spec.weather ?? 1)),
      -0.03,
    ); // the cap rail, worn pale by hands
  }

  // The bottom of an open boat at height y, from stem to stern and out to her planking: her shell is drawn from outside only,
  // so without it the water's surface shows inside her, in her ends and between her bottom boards.
  function bilge(gb, lines, zs, y, tone) {
    surf(
      gb,
      zs.length - 1,
      1,
      (cu, cv) => {
        const z = zs[Math.round(cu * (zs.length - 1))],
          [x, , zz] = lines.frame(z, lines.uAt(z, y));
        return [lerp(x, -x, cv) * 0.97, y, zz];
      },
      tone,
    );
  }

  // An open boat's inside: her planking seen from within, ribs across it, bottom boards, thwarts, and the gunwale over all.
  function openBoat(parts, spec, lines) {
    const { hull } = parts,
      { L } = lines,
      zs = stations(lines, STATIONS),
      light = dim(C(spec.hull), 1.12),
      rows = spec.strakes;
    for (const side of [1, -1])
      surf(
        hull,
        zs.length - 1,
        rows,
        (cu, cv) => {
          const [x, y, z] = lines.frame(zs[Math.round(cu * (zs.length - 1))], cv);
          return [side * Math.max(0, x - 0.025), y + 0.015, z];
        },
        (cu, cv) => dim(light, 0.82 + 0.24 * hash(Math.floor(cv * rows), Math.floor(cu * 6), 220)),
        { flip: side > 0 },
      );
    const rib = dim(light, 0.7);
    for (let z = -L * 0.82; z <= L * 0.84; z += RIB_GAP) {
      let last = null;
      for (let u = 0.05; u <= 1.0001; u += 0.19) {
        const [x, y, zz] = lines.frame(z, u),
          p = [Math.max(0, x - 0.05), y + 0.02, zz];
        if (last) for (const s of [1, -1]) stick(hull, [s * last[0], last[1], last[2]], [s * p[0], p[1], p[2]], 0.045, rib, shapes.box);
        last = p;
      }
    }
    const floor = spec.waist + 0.04;
    bilge(hull, lines, zs, floor - BOARDS_OVER_BILGE, dim(C(spec.deckTone), 0.5));
    for (let x = -0.5; x <= 0.5; x += 0.25) {
      const reach = lines.inner(0, floor);
      if (Math.abs(x) * spec.beam > reach) continue;
      hull.box(x * spec.beam * 0.9, floor, 0, 0.2, 0.03, L * 1.15, dim(C(spec.deckTone), 0.85 + 0.2 * hash(Math.round(x * 8), 2, 221)));
    }
    const seat = spec.waist + spec.rail * 0.55;
    for (const t of spec.thwarts ?? []) {
      const z = t * L,
        w = lines.inner(z, seat) * 2 + 0.06;
      hull.box(0, seat, z, w, 0.04, 0.24, dim(light, 0.9));
      for (const s of [-1, 1]) hull.box(s * (w / 2 - 0.05), seat - 0.18, z, 0.06, 0.18, 0.06, rib); // the thwart's knees
    }
    alongSide(hull, lines, -L * 0.96, L * 0.96, z => lines.frame(z, 1), 0.06, mix(C(spec.hull), BLEACH, 0.35), -0.01);
  }

  // The whole hull of a spec into the kit's parts.
  function buildHull(parts, spec, lines) {
    shell(parts.hull, spec, lines);
    if (!lines.pointed) transom(parts.hull, spec, lines);
    backbone(parts, spec, lines);
    if (spec.far) {
      // a far hull's deck is one sheet at the deck's height, stepping with it
      const zs = stations(lines, 8),
        tone = C(spec.deckTone);
      surf(
        parts.deck,
        zs.length - 1,
        1,
        (cu, cv) => {
          // out to the shell itself, which is drawn from outside only: a margin left inside it shows the water
          const z = zs[Math.round(cu * (zs.length - 1))],
            y = lines.deck(z) + (spec.open ? 0.05 : 0),
            [x, , zz] = lines.frame(z, lines.uAt(z, y));
          return [lerp(x, -x, cv) * 0.97, y, zz];
        },
        tone,
      );
      return;
    }
    if (spec.open) openBoat(parts, spec, lines);
    else {
      decks(parts.deck, spec, lines);
      bulwarks(parts, spec, lines);
    }
  }

  return { buildHull };
}

export { IRON, TAR };
