/**
 * A round column of worked earth or soft stone with helical incisions cut round it (a burial post, a carved pillar, a
 * twisted ritual shaft): one geometry, made once and drawn as many instances. The grooves are cut into the surface itself,
 * the vertices of each sitting inside the column and their normals following its walls, so they catch the light as a cut
 * does; the girth is irregular and a little swollen, the foot flared and darkened, and the top worn round or broken off.
 * Plain typed arrays, worker-safe.
 *
 * @level part
 * @need a carved pillar
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';

const TAU = Math.PI * 2;
const BREAK_REACH = 0.35; // metres under a broken rim over which the rows rise or fall to it
const SLOPE_STEP = 1e-3; // radians and metres: the step of the surface's slopes, read for its normals

/** Default shape of {@link incisedColumnArrays} (metres and shares of the radius). */
export const INCISED_COLUMN = Object.freeze({
  radius: 0.5, // metres
  height: 3, // metres, to the top's rim
  sides: 20, // base steps round the column, besides those each groove adds
  grooves: 2, // helical incisions, started evenly round the column
  pitch: 1.6, // metres a groove climbs in one turn
  grooveWidth: 0.07, // metres across a groove, measured square to its run
  grooveDepth: 0.03, // metres into the surface
  rowsPerTurn: 18, // rows of the surface for each turn of the grooves, so the faces follow them closely
  swell: 0.05, // share of the radius the column bellies out at its middle
  taper: 0.06, // share of the radius it narrows by at its top
  wobble: 0.035, // share of the radius its girth wanders by, round and up
  flare: 0.08, // share of the radius its foot spreads by
  footHeight: 0.3, // metres over which the foot spreads
  splash: 0.45, // metres of the foot darkened by the splash of the ground
  splashShade: 0.74, // the darkened foot's shade
  grooveShade: 0.62, // the shade at a groove's floor
  dome: 0.16, // metres the worn top rises over its rim
  broken: 0, // metres the rim of a broken top rises and falls by; 0 for a whole column with its worn top
  coreShade: 0.82, // the shade of a broken top's exposed core
  foot: false, // whether its foot is closed, for a column lying on its side rather than set into the ground
  seed: 1,
});

// How far a point lies from the nearest groove's middle, in its half-widths (0 at its floor, 1 at its lip), from its angle in
// the twisted frame (the angle less the turn the grooves have made at its height).
function grooveShare(twisted, shape, halfAngle) {
  let nearest = Infinity;
  for (let g = 0; g < shape.grooves; g++) {
    let a = (twisted - (g * TAU) / shape.grooves) % TAU;
    if (a > Math.PI) a -= TAU;
    if (a < -Math.PI) a += TAU;
    nearest = Math.min(nearest, Math.abs(a));
  }
  return nearest / halfAngle;
}

// The normals of the top's vertices (from `first` on), from the faces round each, weighted by their areas; the rim's vertices
// keep the shaft's.
function capNormals(position, normal, index, first) {
  for (let t = 0; t < index.length; t += 3) {
    const [a, second, third] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
    const ux = position[second] - position[a];
    const uy = position[second + 1] - position[a + 1];
    const uz = position[second + 2] - position[a + 2];
    const vx = position[third] - position[a];
    const vy = position[third + 1] - position[a + 1];
    const vz = position[third + 2] - position[a + 2];
    const fx = uy * vz - uz * vy;
    const fy = uz * vx - ux * vz;
    const fz = ux * vy - uy * vx;
    for (const v of [a, second, third])
      if (v >= first * 3) {
        normal[v] += fx;
        normal[v + 1] += fy;
        normal[v + 2] += fz;
      }
  }
  for (let v = first * 3; v < normal.length; v += 3) {
    const unit = 1 / (Math.hypot(normal[v], normal[v + 1], normal[v + 2]) || 1);
    normal[v] *= unit;
    normal[v + 1] *= unit;
    normal[v + 2] *= unit;
  }
}

/**
 * The arrays of one incised column standing on the origin, its axis up `+y`: position, normal and colour (a grey shade, to
 * be tinted by a vertex or instance colour) to each vertex, and the triangles' index. Its foot is open, to be set a little
 * into the ground, unless `foot` closes it.
 *
 * @param {Partial<typeof INCISED_COLUMN>} [options] - Overrides to {@link INCISED_COLUMN}.
 * @returns {{ position: Float32Array, normal: Float32Array, color: Float32Array, index: Uint16Array | Uint32Array }}
 * @example
 * ```js
 * import { incisedColumnArrays } from 'roamwright/geometry/towns/incised-column.js';
 * import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
 * const post = geometryOf(incisedColumnArrays({ height: 3.4, grooves: 3, seed: 7 }));
 * ```
 */
export function incisedColumnArrays(options = {}) {
  const shape = { ...INCISED_COLUMN, ...options };
  const { radius, height, grooves, pitch } = shape;
  const random = mulberry32(shape.seed);
  const waves = [2, 3, 5].map(k => ({ k, phase: random() * TAU, climb: (random() - 0.5) * 2.4, weight: 1 / k }));
  const breaks = [3, 5, 8].map(k => ({ k, phase: random() * TAU, weight: 1 / Math.sqrt(k) }));
  const wear = random() * TAU;
  const waveSum = waves.reduce((sum, w) => sum + w.weight, 0);
  const breakSum = breaks.reduce((sum, w) => sum + w.weight, 0);
  // A groove's half-width as an angle round the column at one height: a groove that climbs slowly crosses a long arc.
  const climb = Math.atan2(pitch, TAU * radius);
  const halfAngle = grooves ? shape.grooveWidth / (2 * radius * Math.sin(climb)) : 0;
  const turnAt = y => (grooves ? (TAU * y) / pitch : 0);

  // The radius at angle `a` and height `y`, before and with its grooves.
  const girth = (a, y) => {
    const t = Math.min(1, Math.max(0, y / height));
    let wander = 0;
    for (const w of waves) wander += Math.sin(w.k * a + w.phase + w.climb * y) * w.weight;
    const foot = Math.max(0, 1 - y / shape.footHeight);
    return (
      radius * (1 + shape.swell * Math.sin(Math.PI * t) - shape.taper * t + (shape.wobble * wander) / waveSum + shape.flare * foot * foot)
    );
  };
  const cut = (a, y) => {
    if (!grooves) return 0;
    const across = grooveShare(a - turnAt(y), shape, halfAngle);
    if (across >= 1) return 0;
    const wearAlong = 0.75 + 0.25 * Math.sin(y * 2.3 + wear); // the incisions worn shallower in places
    const floor = Math.cos((Math.PI / 2) * across);
    return shape.grooveDepth * wearAlong * floor * floor * Math.min(1, y / 0.2, (height - y) / 0.15);
  };
  const radiusAt = (a, y) => girth(a, y) - cut(a, y);
  const rimAt = a => {
    if (!shape.broken) return height;
    let jag = 0;
    for (const w of breaks) jag += Math.sin(w.k * a + w.phase) * w.weight;
    return height + (shape.broken * jag) / breakSum;
  };

  // The angles of the columns of vertices in the twisted frame: even steps, with each groove's lips, walls and floor added
  // and the even steps too near a groove left out.
  const angles = [];
  for (let i = 0; i < shape.sides; i++) {
    const a = (i / shape.sides) * TAU;
    if (!grooves || grooveShare(a, shape, halfAngle) >= 1.3) angles.push(a);
  }
  for (let g = 0; g < grooves; g++)
    for (const share of [-1, -0.5, 0, 0.5, 1]) angles.push(((((g * TAU) / grooves + share * halfAngle) % TAU) + TAU) % TAU);
  angles.sort((p, q) => p - q);
  angles.push(angles[0] + TAU); // the seam: the first column again, a turn on
  const columns = angles.length;

  const turns = grooves ? height / pitch : 0;
  const rows = Math.max(2, grooves ? Math.ceil(turns * shape.rowsPerTurn) : Math.ceil(height / 0.6));
  const capRings = [0.93, 0.74, 0.45, 0.18];
  const position = [];
  const normal = [];
  const color = [];

  // A vertex of the shaft at angle `a` (the true angle) and height `y`, shaped as at height `along` of a whole column (its own
  // column stretched to a broken rim): its normal from the surface's slopes round and up.
  const shaftVertex = (a, along, y, shade) => {
    const radius = radiusAt(a, along);
    const roundSlope = (radiusAt(a + SLOPE_STEP, along) - radiusAt(a - SLOPE_STEP, along)) / (2 * SLOPE_STEP);
    const upSlope = (radiusAt(a, along + SLOPE_STEP) - radiusAt(a, along - SLOPE_STEP)) / (2 * SLOPE_STEP);
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    // the tangents round, (roundSlope cos - radius sin, 0, roundSlope sin + radius cos), and up, (upSlope cos, 1, upSlope sin): their cross product points outward
    const ux = roundSlope * cos - radius * sin;
    const uz = roundSlope * sin + radius * cos;
    let nx = -uz;
    let ny = uz * upSlope * cos - ux * upSlope * sin;
    let nz = ux;
    // the cross product above is (round x up) with `round` turned toward -y; flip it outward if it points in
    if (nx * cos + nz * sin < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    const unit = 1 / Math.hypot(nx, ny, nz);
    position.push(radius * cos, y, radius * sin);
    normal.push(nx * unit, ny * unit, nz * unit);
    color.push(shade, shade, shade);
  };
  const shadeAt = (a, y) => {
    const across = grooves ? Math.min(1, grooveShare(a - turnAt(y), shape, halfAngle)) : 1;
    const groove = 1 - (1 - shape.grooveShade) * (1 - across) * (1 - across);
    const splash = y < shape.splash ? 1 - (1 - shape.splashShade) * (1 - y / shape.splash) : 1;
    const streak = 1 + 0.04 * Math.sin(7 * a + wear) * Math.min(1, y / height + 0.2); // rain streaks down from the top
    return groove * splash * streak;
  };

  // Each column of vertices climbs to the rim above its top: only its last rows rise or fall to a broken rim, so the rows
  // below stay level and none folds under another.
  const rimReach = along => Math.min(1, Math.max(0, (along - (height - BREAK_REACH)) / BREAK_REACH)) ** 2;
  const topTurn = turnAt(height);
  const rims = angles.map(a => rimAt(a + topTurn));
  for (let k = 0; k <= rows; k++) {
    const share = k / rows;
    const along = share * height;
    for (let j = 0; j < columns; j++) {
      const a = angles[j] + turnAt(along);
      shaftVertex(a, along, along + (rims[j] - height) * rimReach(along), shadeAt(a, along));
    }
  }
  // The top: rings closing to its middle, rising to a worn dome, or for a broken column sinking to a rough exposed core.
  // It starts from its own copy of the rim, so the edge stays sharp, and its normals are read from its faces once the
  // triangles are known.
  const capFirst = position.length / 3;
  const capShade = shape.broken ? shape.coreShade : 1.04;
  for (let j = 0; j < columns; j++) {
    const rim = (capFirst - columns + j) * 3;
    position.push(position[rim], position[rim + 1], position[rim + 2]);
    normal.push(0, 0, 0);
    color.push(capShade, capShade, capShade);
  }
  for (const [ring, inward] of capRings.map((ring, i) => [ring, (i + 1) / (capRings.length + 1)])) {
    for (let j = 0; j < columns; j++) {
      const rim = rims[j];
      const a = angles[j] + topTurn;
      const out = girth(a, Math.min(height, rim)) * ring;
      const rise = shape.broken ? -shape.broken * 0.6 * Math.sin(Math.PI * inward) : shape.dome * (1 - ring * ring);
      position.push(out * Math.cos(a), (shape.broken ? rim * (1 - inward) + height * inward : rim) + rise, out * Math.sin(a));
      normal.push(0, 0, 0);
      color.push(capShade, capShade, capShade);
    }
  }
  const middle = position.length / 3;
  position.push(0, height + (shape.broken ? -shape.broken * 0.3 : shape.dome), 0);
  normal.push(0, 0, 0);
  color.push(capShade, capShade, capShade);

  const index = [];
  const quads = (firstRing, ringCount) => {
    for (let k = firstRing; k < firstRing + ringCount; k++)
      for (let j = 0; j < columns - 1; j++) {
        const a = k * columns + j;
        const b = a + columns;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
  };
  quads(0, rows);
  quads(rows + 1, capRings.length);
  const lastRing = (rows + 1 + capRings.length) * columns;
  for (let j = 0; j < columns - 1; j++) index.push(lastRing + j, middle, lastRing + j + 1);
  capNormals(position, normal, index, capFirst);
  if (shape.foot) {
    // a flat foot of its own vertices, facing down, closing the bottom row
    const first = position.length / 3;
    for (let j = 0; j < columns; j++) {
      position.push(position[j * 3], 0, position[j * 3 + 2]);
      normal.push(0, -1, 0);
      color.push(shape.splashShade, shape.splashShade, shape.splashShade);
    }
    position.push(0, 0, 0);
    normal.push(0, -1, 0);
    color.push(shape.splashShade, shape.splashShade, shape.splashShade);
    for (let j = 0; j < columns - 1; j++) index.push(first + j, first + j + 1, first + columns);
  }

  const vertices = position.length / 3;
  return {
    position: new Float32Array(position),
    normal: new Float32Array(normal),
    color: new Float32Array(color),
    index: vertices < 65536 ? new Uint16Array(index) : new Uint32Array(index),
  };
}
