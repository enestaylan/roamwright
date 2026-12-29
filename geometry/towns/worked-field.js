/**
 * Static geometry for a partly tilled and irrigated field. Worker-safe.
 *
 * ```js
 * const field = createWorkedField({ bounds: { x0: 0, x1: 22, z0: 0, z1: 5 }, spacing: 1.4, frontAt: () => 16, earthTones: [0x887350, 0x967b56], furrowTone: 0x574331 });
 * field.buildRidges(into, { Y: groundAt }, mulberry32(61));
 * ```
 *
 * @level place
 * @need a field half ploughed, with its furrows, clods and wet ground
 * @module
 */
import { atOnce, inBreaths } from '../../runtime/frames/in-steps.js';
import * as THREE from 'three';
import { TAU } from '../../math/numbers/scalar.js';
import { C as defaultColor, TRS as defaultTransform, stick } from '../builder/primitives.js';

const RUN = [2.4, 5], // metres of ridge heaped in one go, overlapping the last by OVERLAP, and the share of runs left as a gap
  OVERLAP = [0.35, 0.8],
  GAP = 0.04,
  RIDGE_H = [0.18, 0.32], // metres high, and wide as a share of the furrow: each bank of a row meets the next row's
  RIDGE_W = [0.9, 1.08],
  FLOOR = [5, 0.07, 1.35], // length and height in metres, width as a share of the row spacing
  WOBBLE = 0.12, // metres a run strays across its row
  SKEW = 0.04,
  CRUST_CELL = 8.4, // metres between the patches of the crust, laid on a grid so that together they keep to the field's edges
  WALL_STONE = [0.42, 0.7], // metres long, a stone of the field wall; two courses of them, each this high
  COURSE = 0.3,
  STONE_TALL = 0.71, // height of the unit rock and distance from its centre to its foot
  STONE_FOOT = 0.3;

// A heap of earth a metre long, wide and high, as a hoe draws it up: rounded across, its crest falling away to nothing at either
// end; its foot is open, on the ground. 48 triangles.
const CREST = 0.75; // under 1 the crest is fuller and rounder than a parabola's
let moundShape = null;
function mound() {
  if (moundShape) return moundShape;
  const ACROSS = [-0.5, -0.36, -0.19, 0, 0.19, 0.36, 0.5],
    STATIONS = [
      [-0.5, 0, 0.6], // along, the crest's height and the width there, as shares of the whole
      [-0.41, 0.72, 0.9],
      [0, 1, 1],
      [0.39, 0.8, 0.92],
      [0.5, 0, 0.6],
    ],
    pos = [],
    idx = [];
  for (const [z, h, w] of STATIONS) for (const u of ACROSS) pos.push(u * w, h * Math.pow(Math.max(0, 1 - 4 * u * u), CREST), z);
  const n = ACROSS.length;
  for (let j = 0; j + 1 < STATIONS.length; j++)
    for (let i = 0; i + 1 < n; i++) {
      const a = j * n + i,
        b = a + n;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  moundShape = new THREE.BufferGeometry();
  moundShape.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  moundShape.setIndex(idx);
  moundShape.computeVertexNormals();
  return moundShape;
}

/**
 * Bind the geometry of a partly tilled field to its layout, palette and unit shapes. Coordinates and heights are in metres.
 * The returned methods append to caller-owned builders and draw all variation from the random source passed with each call.
 *
 * @param {object} options
 * @param {{x0: number, x1: number, z0: number, z1: number}} options.bounds West, east, north and south edges of the field.
 * @param {number} options.spacing Metres between rows along Z.
 * @param {(z: number) => number} options.frontAt The east end of a tilled row at local Z.
 * @param {object} options.layout
 * @param {number} options.layout.wallWest Local X of the western wall.
 * @param {number} options.layout.wallSouth Local Z of the southern wall.
 * @param {[number, number]} options.layout.gate Local X bounds of the opening in the southern wall.
 * @param {Array<[number, number]>} options.layout.stones Local centres of the stone heaps.
 * @param {{x: number, z: number}} options.layout.heap The centre of the soil heap.
 * @param {{x: number, z: number}} options.layout.shade The centre of the shade shelter.
 * @param {Array<{x: number, z: number, yaw: number}>} options.layout.sweeps Well sweep bases and headings in radians.
 * @param {Array<Array<[number, number]>>} options.layout.channels Polylines of local X, Z points along irrigation ditches.
 * @param {{x0: number, x1: number, z: number}} options.layout.track Access track from the field's east edge.
 * @param {number[]} options.earthTones Turned earth colours in sRGB hex.
 * @param {number[]} options.stoneTones Stone colours in sRGB hex.
 * @param {number} options.furrowTone Damp furrow colour in sRGB hex.
 * @param {number} options.crustTone Untilled crust colour in sRGB hex.
 * @param {number} options.wetTone Ditch bank colour in sRGB hex.
 * @param {number} [options.clods=360] Number of clods scattered among the rows.
 * @param {number} [options.crustStones=90] Number of stones scattered on the untilled ground.
 * @param {Function} options.drape Ground patch writer from createGroundDrape.
 * @param {(x: number, z: number) => number[]} options.trackTint Linear RGB of bare ground at world coordinates.
 * @param {object} options.shapes Shared unit geometry for rocks, domes, construction and vessels.
 * @param {Function} [options.color] sRGB hex to linear RGB, with optional jitter.
 * @param {Function} [options.transform] Unit geometry transform.
 * @returns {{buildRidges: Function, buildPatches: Function, buildWorks: Function}}
 *   The rows, draped patches and static field works. Each method takes an optional final frame breather.
 */
export function createWorkedField({
  bounds,
  spacing,
  frontAt,
  layout,
  earthTones,
  stoneTones,
  furrowTone,
  crustTone,
  wetTone,
  clods = 360,
  crustStones = 90,
  drape,
  trackTint,
  shapes,
  color = defaultColor,
  transform = defaultTransform,
}) {
  // The rows: each heaped by hand a run at a time, at its own height, width and line, each run over the end of the last so that the
  // crest rises and dips along the row, with gaps where a run was not finished, and a lump heaped on half the runs, so that no two
  // lengths of a row are the same; under them the furrows' floor of damp earth. Into earth (a builder at the town's spot at).
  function buildRidgeRow(earth, at, rng, shape, lz) {
    const between = (a, b) => a + rng() * (b - a),
      end = frontAt(lz);
    for (let lx = bounds.x0; lx < end - 0.5; lx += FLOOR[0]) {
      const run = Math.min(FLOOR[0], end - lx) + 1.1, // over the next length's foot, where each falls away
        x = lx + run / 2,
        slope = (at.Y(lx, lz) - at.Y(lx + run, lz)) / run;
      earth.add(
        shape,
        color(furrowTone, 0.05, rng),
        transform(x, at.Y(x, lz) - 0.03, lz + spacing / 2, spacing * FLOOR[2], FLOOR[1], run, Math.PI / 2, slope),
      );
    }
    for (let lx = bounds.x0 + between(0, 1); lx < end; ) {
      const run = Math.min(between(RUN[0], RUN[1]), end - lx);
      if (run > 0.5 && rng() > GAP) {
        const x = lx + run / 2,
          z = lz + between(-WOBBLE, WOBBLE),
          height = between(RIDGE_H[0], RIDGE_H[1]),
          slope = (at.Y(lx, z) - at.Y(lx + run, z)) / run,
          col = color(earthTones[(rng() * earthTones.length) | 0], 0.08, rng);
        earth.add(
          shape,
          col,
          transform(
            x,
            at.Y(x, z) - 0.05,
            z,
            spacing * between(RIDGE_W[0], RIDGE_W[1]),
            height,
            run + 0.4,
            Math.PI / 2 + between(-SKEW, SKEW),
            slope,
          ),
        );
        if (rng() < 0.5) {
          const part = run * between(0.3, 0.55),
            u = x + between(-0.5, 0.5) * (run - part);
          earth.add(
            shape,
            col,
            transform(
              u,
              at.Y(u, z) - 0.05,
              z + between(-0.08, 0.08),
              spacing * between(0.4, 0.55),
              height + between(0.04, 0.09),
              part,
              Math.PI / 2 + between(-0.1, 0.1),
              slope,
            ),
          );
        }
      }
      if (lx + run >= end) break;
      lx += run - between(OVERLAP[0], OVERLAP[1]);
    }
  }
  /** Append shaped rows to the earth builder; synchronous when `breathe` is omitted, frame-paced per row when supplied. */
  function buildRidges(earth, at, rng, breathe = null) {
    const shape = mound();
    if (breathe) {
      return (async () => {
        for (let lz = bounds.z0 + 0.35; lz < bounds.z1; lz += spacing) {
          buildRidgeRow(earth, at, rng, shape, lz);
          await breathe();
        }
      })();
    }
    for (let lz = bounds.z0 + 0.35; lz < bounds.z1; lz += spacing) buildRidgeRow(earth, at, rng, shape, lz);
  }

  // The ground about the field (patches gathered by groundPatches): the crust east of the front, the soaked banks of the channels
  // and the sweeps, and the track to the lake road beaten by the carriers' feet. None under the rows, whose banks meet: a patch is
  // drawn a little towards the eye and would lie over their feet.
  function finishPatches(patches, at, rng) {
    for (const line of layout.channels)
      for (let k = 1; k < line.length; k++) {
        const [x0, z0] = line[k - 1],
          [x1, z1] = line[k];
        drape(
          patches,
          at,
          rng,
          (x0 + x1) / 2,
          (z0 + z1) / 2,
          Math.abs(x1 - x0) / 2 + 0.6,
          Math.abs(z1 - z0) / 2 + 0.6,
          color(wetTone, 0.05, rng),
          0.03,
          0.25,
          'stain',
        );
      }
    for (const s of layout.sweeps) drape(patches, at, rng, s.x, s.z, 1.9, 1.7, color(wetTone, 0.05, rng), 0.03, 0.3, 'stain');
    const T = layout.track,
      tint = trackTint(at.x0 + T.x1, at.z0 + T.z);
    drape(patches, at, rng, (T.x0 + T.x1) / 2, T.z, (T.x1 - T.x0) / 2, 2.6, tint, 0.04, 0.12);
    drape(patches, at, rng, layout.heap.x, layout.heap.z + 4, 9, 9, tint, 0.04, 0.2);
  }
  /** Drape dry crust and wet or trodden patches; synchronous when `breathe` is omitted, frame-paced per row when supplied. */
  function buildPatches(patches, at, rng, breathe = null) {
    const step = CRUST_CELL;
    if (breathe) {
      return (async () => {
        for (let z = bounds.z0 + step * 0.7; z < bounds.z1 - step * 0.35; z += step) {
          for (let x = bounds.x1 - step * 0.7; x > frontAt(z) + step * 0.55; x -= step)
            drape(patches, at, rng, x, z, step * 0.93, step * 0.93, color(crustTone, 0.04, rng), 0.03, 0.15, 'cracked');
          await breathe();
        }
        finishPatches(patches, at, rng);
      })();
    }
    for (let z = bounds.z0 + step * 0.7; z < bounds.z1 - step * 0.35; z += step)
      for (let x = bounds.x1 - step * 0.7; x > frontAt(z) + step * 0.55; x -= step)
        drape(patches, at, rng, x, z, step * 0.93, step * 0.93, color(crustTone, 0.04, rng), 0.03, 0.15, 'cracked');
    finishPatches(patches, at, rng);
  }

  // The low wall of cleared stones along the field's south and west sides, two courses laid dry and a few fallen; the gate left
  // open in the south. Into the stones' copies rocks.
  function fieldWall(rocks, at, rng) {
    const between = (a, b) => a + rng() * (b - a),
      stone = () => color(rng() < 0.75 ? stoneTones[(rng() * stoneTones.length) | 0] : 0xa89a80, 0.08, rng),
      lay = (x0, z0, x1, z1) => {
        const len = Math.hypot(x1 - x0, z1 - z0),
          ux = (x1 - x0) / len,
          uz = (z1 - z0) / len,
          yaw = Math.atan2(ux, uz);
        for (let course = 0; course < 2; course++)
          for (let along = course * 0.25; along < len; ) {
            const length = between(WALL_STONE[0], WALL_STONE[1]),
              x = x0 + ux * (along + length / 2) + uz * between(-0.06, 0.06),
              z = z0 + uz * (along + length / 2) - ux * between(-0.06, 0.06);
            if (x < layout.gate[0] || x > layout.gate[1] || Math.abs(z1 - z0) > 1) {
              const sy = (COURSE / STONE_TALL) * between(0.9, 1.15),
                y = at.Y(x, z) + course * COURSE * 0.92 + STONE_FOOT * sy - 0.02; // its flat foot on the ground or the course below
              rocks.add(
                shapes.rock,
                stone(),
                transform(x, y, z, 0.56 - course * 0.08, sy, length, yaw + between(-0.12, 0.12), between(-0.08, 0.08)),
              );
              if (course && rng() < 0.05) {
                const fx = x + (rng() < 0.5 ? -1 : 1) * uz * between(0.6, 1.2),
                  fz = z + (rng() < 0.5 ? -1 : 1) * ux * between(0.6, 1.2);
                rocks.add(shapes.rock, stone(), transform(fx, at.Y(fx, fz) + 0.08, fz, 0.42, 0.26, length * 0.8, rng() * TAU)); // fallen from the top
              }
            }
            along += length * between(0.84, 0.94); // laid tight, each against the last
          }
      };
    lay(layout.wallWest, bounds.z0 - 2, layout.wallWest, layout.wallSouth);
    lay(layout.wallWest, layout.wallSouth, bounds.x1, layout.wallSouth);
    for (const gx of layout.gate) {
      const y = at.Y(gx, layout.wallSouth);
      rocks.add(shapes.rock, stone(), transform(gx, y + 0.1, layout.wallSouth, 0.7, 0.95, 0.7, rng() * TAU)); // the gate's posts, a tall stone each
    }
  }

  // A heap of stones `r` metres across its foot, or of the earth carried in.
  function stoneHeap(rocks, at, rng, x, z, radius) {
    for (let k = 0; k < 70; k++) {
      const a = rng() * TAU,
        d = Math.sqrt(rng()) * radius,
        px = x + Math.cos(a) * d,
        pz = z + Math.sin(a) * d,
        s = 0.22 + rng() * 0.3;
      rocks.add(
        shapes.rock,
        color(rng() < 0.5 ? stoneTones[(rng() * stoneTones.length) | 0] : 0x8a7e6a, 0.12, rng),
        transform(px, at.Y(px, pz) + (1 - d / radius) * 0.9 * radius * 0.6, pz, s, s * 0.7, s, rng() * TAU),
      );
    }
  }
  function earthHeap(soil, rocks, timber, at, rng) {
    const { x, z } = layout.heap,
      y = at.Y(x, z);
    soil.add(shapes.dome16, color(0x6e5638, 0.05, rng), transform(x, y - 0.3, z, 7.5, 2.7, 5.2, 0.4));
    soil.add(shapes.dome16, color(0x7a6040, 0.05, rng), transform(x + 2.4, y - 0.25, z + 1.6, 4.2, 1.9, 3.4, 1.1));
    for (let k = 0; k < 6; k++) {
      // the loads last tipped on it, each a basket's worth, still in a lump
      const a = rng() * TAU,
        d = 1 + rng() * 1.6,
        px = x + Math.cos(a) * d,
        pz = z + Math.sin(a) * d * 0.7;
      soil.add(
        shapes.dome,
        color(earthTones[(rng() * earthTones.length) | 0], 0.06, rng),
        transform(px, y + 1.25 * (1 - d / 3.2) + 0.1, pz, 0.9, 0.42, 0.8, rng() * TAU),
      );
    }
    for (let k = 0; k < 60; k++) {
      const a = rng() * TAU,
        px = x + Math.cos(a) * (3.4 + rng() * 2.2),
        pz = z + Math.sin(a) * (2.6 + rng() * 1.8),
        s = 0.12 + rng() * 0.16;
      rocks.add(
        shapes.rock,
        color(earthTones[(rng() * earthTones.length) | 0], 0.1, rng),
        transform(px, at.Y(px, pz) + 0.02, pz, s, s * 0.6, s, rng() * TAU),
      ); // spilt clods
    }
    for (let k = 0; k < 7; k++) {
      // baskets about its foot on the side the carriers come to, some full
      const a = 2.3 + (k / 7) * 1.6 + rng() * 0.2,
        px = x + Math.cos(a) * 5.2,
        pz = z + Math.sin(a) * 3.9,
        py = at.Y(px, pz);
      timber.add(shapes.taper, color(0xa48e5e, 0.12, rng), transform(px, py + 0.4, pz, 0.56, 0.4, 0.56, 0, Math.PI)); // wicker, wide at the mouth (turned over, so set at its rim)
      timber.add(shapes.cyl16, color(0x7a6644, 0.1, rng), transform(px, py + 0.38, pz, 0.58, 0.05, 0.58)); // its rim
      if (k % 3) soil.add(shapes.dome, color(0x6e5638, 0.08, rng), transform(px, py + 0.4, pz, 0.5, 0.18, 0.5));
    }
  }

  // The shade roof by the track: four posts, reed mats over poles sloping to the west, and under it a cask of water, jars, the
  // hoes stood against a post and a bench.
  function shadeRoof(stone, timber, at, rng) {
    const { x, z } = layout.shade,
      y = at.Y(x, z),
      post = color(0x54402c, 0.12, rng),
      width = 5.2,
      depth = 3.6;
    for (const [dx, dz, h] of [
      [-width / 2, -depth / 2, 2.1],
      [width / 2, -depth / 2, 2.5],
      [-width / 2, depth / 2, 2.1],
      [width / 2, depth / 2, 2.5],
    ])
      timber.add(shapes.cyl6, post, transform(x + dx, at.Y(x + dx, z + dz) - 0.3, z + dz, 0.14, h + 0.3, 0.14, 0, (rng() - 0.5) * 0.06));
    for (const dz of [-depth / 2, depth / 2])
      stick(timber, [x - width / 2 - 0.2, y + 2.1, z + dz], [x + width / 2 + 0.2, y + 2.5, z + dz], 0.07, post);
    const fall = Math.atan2(0.4, width);
    for (let k = 0; k < 5; k++) {
      const mz = z - depth / 2 - 0.25 + (k + 0.5) * ((depth + 0.5) / 5);
      timber.add(
        shapes.box,
        color(0xb09a68, 0.1, rng),
        transform(x, y + 2.36 + (rng() - 0.5) * 0.03, mz, width + 0.6, 0.04, (depth + 0.5) / 5 + 0.08, Math.PI / 2, 0, -fall),
      ); // a reed mat
    }
    timber.add(shapes.cyl16, color(0x5a4630, 0.1, rng), transform(x + 1.6, y, z - 1, 0.62, 0.86, 0.62)); // the cask
    timber.add(shapes.cyl16, [0.04, 0.045, 0.05], transform(x + 1.6, y + 0.87, z - 1, 0.52, 0.01, 0.52));
    for (let k = 0; k < 4; k++)
      stone.add(shapes.sph, color(0xa0684a, 0.1, rng), transform(x + 2 - k * 0.42, y + 0.2, z + 1.3, 0.34, 0.46, 0.34)); // jars
    stone.box(x - 0.8, y + 0.22, z + 1.2, 2.4, 0.08, 0.4, color(0x6a5034, 0.1, rng));
    for (const bx of [-1.8, 0.2]) stone.box(x + bx, y + 0.1, z + 1.2, 0.12, 0.2, 0.36, color(0x6a5034, 0.1, rng));
    for (let k = 0; k < 4; k++) {
      // hoes stood against the north-east post, their blades on the ground
      const px = x + width / 2 - 0.25 - k * 0.12,
        pz = z - depth / 2 + 0.2 + k * 0.04;
      stick(timber, [px, y + 0.06, pz + 0.12], [x + width / 2, y + 1.45, z - depth / 2], 0.022, color(0x7a6248, 0.1, rng));
      stone.box(px, y + 0.06, pz + 0.18, 0.16, 0.03, 0.12, [0.07, 0.065, 0.06], 0, 0.6);
    }
  }

  // A well sweep on the bank: a forked post, the pole pivoting in its fork with a lump of stone and mud weighting its short end, and
  // a bucket on a rope from its long end over the water; its trough on the bank behind it.
  function wellSweep(timber, rocks, at, rng, sweep, placeTrough) {
    const y = at.Y(sweep.x, sweep.z),
      c = Math.cos(sweep.yaw),
      n = Math.sin(sweep.yaw),
      placeAt = (r, h, f) => [sweep.x + r * c + f * n, y + h, sweep.z - r * n + f * c], // r right, h up, f forward
      post = color(0x4a3a2a, 0.12, rng);
    for (const r of [-0.16, 0.16]) stick(timber, placeAt(r * 2.2, -0.4, 0), placeAt(r, 2.45, 0), 0.08, post);
    stick(timber, placeAt(-0.2, 2.35, 0), placeAt(0.2, 2.35, 0), 0.04, post); // the pin
    const butt = placeAt(0, 1.45, -2.1),
      tip = placeAt(0, 3.5, 4.3);
    stick(timber, butt, tip, 0.06, color(0x6a5034, 0.1, rng));
    rocks.add(shapes.rock, color(0x6a5a44, 0.1, rng), transform(butt[0], butt[1] - 0.25, butt[2], 0.7, 0.55, 0.6, rng() * TAU)); // the weight
    const hang = placeAt(0, 1.1, 4.3);
    stick(timber, tip, hang, 0.012, color(0x8a7a5a));
    timber.add(shapes.taper, color(0x5a3a24, 0.1, rng), transform(hang[0], hang[1] - 0.42, hang[2], 0.38, 0.42, 0.38, 0, Math.PI)); // the bucket
    const tr = placeAt(1.5, 0, -0.9);
    placeTrough(tr[0], tr[2], sweep.yaw + Math.PI / 2);
  }

  // The channels from the troughs along the field's north side: a ditch of standing water between two low banks of thrown earth,
  // laid in short lengths that follow the ground.
  function channels(stone, soil, at, rng) {
    for (const line of layout.channels)
      for (let k = 1; k < line.length; k++) {
        const [x0, z0] = line[k - 1],
          [x1, z1] = line[k],
          len = Math.hypot(x1 - x0, z1 - z0),
          n = Math.ceil(len / 2),
          yaw = Math.atan2(x1 - x0, z1 - z0),
          ux = (x1 - x0) / len,
          uz = (z1 - z0) / len;
        for (let i = 0; i < n; i++) {
          const x = x0 + ((i + 0.5) / n) * (x1 - x0),
            z = z0 + ((i + 0.5) / n) * (z1 - z0),
            piece = len / n + 0.1,
            y = at.Y(x, z),
            slope = (at.Y(x - (ux * piece) / 2, z - (uz * piece) / 2) - at.Y(x + (ux * piece) / 2, z + (uz * piece) / 2)) / piece;
          stone.add(shapes.box, [0.035, 0.045, 0.04], transform(x, y - 0.02, z, 0.34, 0.04, piece, yaw, slope)); // its water, dark in the ditch
          for (const sg of [-1, 1])
            soil.add(
              shapes.prism,
              color(earthTones[(rng() * earthTones.length) | 0], 0.08, rng),
              transform(x + sg * uz * 0.36, y - 0.04, z - sg * ux * 0.36, 0.42, 0.16 + rng() * 0.06, piece, yaw, slope),
            );
        }
      }
  }

  // Keep these draws in placement order so other field dressing can share the same random stream.
  /**
   * Append the field's static dressing. The field frame supplies the ground height `at.Y(x, z)`.
   * Stone, timber and soil are geometry builders; rocks is an instance builder for the shared rock shape.
   * The trough callback receives local X, Z and yaw, and may draw from the same random stream.
   */
  function buildWorks(builders, at, rng, placeTrough, breathe) {
    const work = fieldWorks(builders, at, rng, placeTrough);
    return breathe ? inBreaths(work, breathe) : atOnce(work);
  }
  function* fieldWorks({ stone, timber, rocks, soil }, at, rng, placeTrough) {
    const between = (a, b) => a + rng() * (b - a);
    for (let k = 0; k < clods; k++) {
      if (k && k % 256 === 0) yield;
      const lz = between(bounds.z0, bounds.z1),
        lx = between(bounds.x0, frontAt(lz) + 3),
        s = between(0.1, 0.28);
      rocks.add(
        shapes.rock,
        color(earthTones[(rng() * earthTones.length) | 0], 0.12, rng),
        transform(lx, at.Y(lx, lz) + 0.02, lz, s, s * between(0.5, 0.8), s * between(0.8, 1.2), rng() * TAU),
      );
    }
    for (let k = 0; k < crustStones; k++) {
      if (k % 256 === 0) yield;
      // stones still lying on the crust, to be cleared
      const lx = between(frontAt(0) + 2, bounds.x1),
        lz = between(bounds.z0, bounds.z1),
        s = between(0.12, 0.34);
      rocks.add(
        shapes.rock,
        color(rng() < 0.5 ? stoneTones[(rng() * stoneTones.length) | 0] : 0x8a7e6a, 0.12, rng),
        transform(lx, at.Y(lx, lz) + 0.03, lz, s, s * 0.6, s, rng() * TAU),
      );
    }
    yield;
    fieldWall(rocks, at, rng);
    yield;
    for (const [x, z] of layout.stones) stoneHeap(rocks, at, rng, x, z, 2.2);
    yield;
    earthHeap(soil, rocks, timber, at, rng);
    yield;
    shadeRoof(stone, timber, at, rng);
    for (const s of layout.sweeps) {
      yield;
      wellSweep(timber, rocks, at, rng, s, placeTrough);
    }
    yield;
    channels(stone, soil, at, rng);
  }

  return { buildRidges, buildPatches, buildWorks };
}
