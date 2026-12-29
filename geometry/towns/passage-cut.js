/**
 * An open sap running into a roofed drift. The contact fields read these very triangles.
 *
 * ```js
 * const half = 1.3;
 * const cut = buildPassage({ stations: [{ x: 0, z: 0, floor: 0, tilt: 0.08, half }, { x: 0, z: 10, floor: -1.2, tilt: 0.08, half }], sills: [] });
 * ```
 *
 * @level part
 * @need a trench that goes down into a tunnel, to walk or crawl through
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { createHash } from '../../math/numbers/random.js';
import { GB } from '../builder/builder.js';
import { rockSheet } from '../shapes/creased-sheet.js';
import { passageFrames, passagePoint, spoilHeight } from './passage-path.js';
import { C, TRS } from '../builder/primitives.js';
import { createQuarryDriftRoof } from '../land/quarry-drift.js';
import { createRubbleStone } from './ruins-rubble.js';

function point(f, across, rise) {
  return [f.x + f.dz * across, f.floor + across * f.tilt + rise, f.z - f.dx * across];
}

// All sheets run along the travel direction. The bed runs from -X to +X across it.
function strip(builder, frames, section, shade, inside) {
  const rows = [],
    tones = [];
  for (let i = 0; i < frames.length; i++) {
    const points = section(frames[i], i);
    for (let j = 0; j < points.length; j++) {
      (rows[j] ??= []).push(points[j]);
      (tones[j] ??= []).push(shade(frames[i], i, j));
    }
  }
  rockSheet(builder, rows, tones, { inside });
}

function spoil(builder, path, frames, tone, hash) {
  const { batter, spread } = path;
  const offsets = [0, batter * 0.5, batter, batter + spread * 0.4, batter + spread * 0.6, batter + spread];
  for (const side of [-1, 1]) {
    strip(
      builder,
      frames,
      f => offsets.map(d => point(f, side * (f.half + d), spoilHeight(path, d, f.depth) - side * d * f.tilt)),
      (f, i, j) => dim(tone, 0.48 + 0.09 * j + hash(i, j, side) * 0.2),
      side < 0,
    );
  }
}

const ARCH = 12;
function vault(builder, frames, rock, hash, round, thickness) {
  // Use the quarry arch above a vertical spring. Shared section endpoints
  // keep the lip closed even where the roof changes pitch at the entrance.
  const roof = createQuarryDriftRoof({ half: 1, height: 1, round, ragged: 0, seed: 0 });
  function ring(f, outer, i) {
    const half = f.half + outer,
      spring = f.height * 0.62;
    const points = [point(f, -half, -0.08)];
    for (let j = 0; j <= ARCH; j++) {
      const w = -Math.cos((j * Math.PI) / ARCH);
      const rough = 0.024 * hash(i, j, 5);
      points.push(point(f, w * half, spring + roof(w, 0) * (f.height - spring + outer + rough)));
    }
    points.push(point(f, half, -0.08));
    return points;
  }
  const shade = (f, i, j) => dim(rock, 0.67 + hash(i, j, 7) * 0.29);
  strip(builder, frames, (f, i) => ring(f, 0, i), shade, true);
  strip(builder, frames, (f, i) => ring(f, thickness, i), shade, false);
  for (const i of [0, frames.length - 1]) {
    const f = frames[i];
    const lip = [ring(f, 0, i), ring(f, thickness, i)];
    rockSheet(
      builder,
      lip,
      lip.map(row => row.map((_, j) => shade(f, i, j))),
      { inside: i === 0 },
    );
  }
}

/**
 * Build transferable geometry in local metres. Supply the same plan to
 * {@link geometry/land/land-earthworks!createEarthworks | createEarthworks} as an entry in trenches for the outer terrain.
 * Keep a hole in that terrain for the fine bed and banks. Draw the vault
 * double-sided for shadows. A station's open flag governs the following span.
 * Sills and stones sit at frame distances along the graded route. Stone sizes
 * are scales for a roughly metre-wide fragment that sinks into the bed.
 * Set opening (clear height above a sill) and width to add a door frame.
 *
 * @param {import('./passage-path.js').PassagePlan & {
 *   seed?:number, earth?:number, rock?:number, round?:number, thickness?:number,
 *   sills?:{at:number, rise:number, run:number, opening?:number, width?:number}[],
 *   rubble?:{at:number, across:number, width:number, height:number, length:number, yaw?:number}[]
 * }} plan
 */
export function buildPassage(plan) {
  const path = passageFrames(plan),
    { frames } = path;
  const { seed = 0, earth = 0x987655, rock = 0x988977, round = 2.5, thickness = 0.2, sills = [], rubble = [] } = plan;
  const bed = new GB(),
    banks = new GB(),
    cover = new GB(),
    hash = createHash(seed);
  const soil = C(earth),
    stone = C(rock);
  strip(
    bed,
    frames,
    f => [-1, -0.65, -0.32, 0, 0.32, 0.65, 1].map(w => point(f, w * f.half, 0)),
    (f, i, j) => dim(soil, 0.83 + hash(i, j, 1) * 0.17 - 0.036 * (3 - j) ** 2),
    false,
  );
  for (let start = 0; start < frames.length - 1; ) {
    let end = start + 1;
    while (end < frames.length - 1 && frames[end].open === frames[start].open) end++;
    const run = frames.slice(start, end + 1);
    if (frames[start].open) spoil(banks, path, run, soil, hash);
    else vault(cover, run, stone, hash, round, thickness);
    start = end;
  }
  for (const { at, rise, run, opening, width } of sills) {
    const frame = passagePoint(path, at);
    // Seat the whole stone below the lowest corner, including on a crossfall.
    const foot = Math.abs(frame.tilt * frame.half) + run;
    const yaw = Math.atan2(frame.dx, frame.dz);
    bed.box(frame.x, frame.floor - foot, frame.z, 2 * frame.half, rise + foot, run, stone, yaw);
    if (opening !== undefined) {
      // The lintel and jambs are read from below, together with the arch.
      const top = frame.floor + rise + opening;
      cover.box(frame.x, top, frame.z, 2 * frame.half, Math.max(0.18, frame.height - rise - opening), run, dim(stone, 0.83), yaw);
      const jamb = frame.half - (width ?? frame.half * 1.6) / 2;
      if (jamb > 0)
        for (const sign of [-1, 1]) {
          const side = sign * (frame.half - jamb / 2);
          cover.box(frame.x + side * frame.dz, frame.floor - foot, frame.z - side * frame.dx, jamb, rise + opening + foot, run, stone, yaw);
        }
    }
  }
  if (rubble.length) {
    const fragment = createRubbleStone();
    for (let i = 0; i < rubble.length; i++) {
      const r = rubble[i],
        f = passagePoint(path, r.at);
      const [x, y, z] = point(f, r.across, 0);
      bed.add(
        fragment,
        dim(stone, 0.6 + 0.45 * hash(i, 8, 3)),
        TRS(x, y, z, r.width, r.height, r.length, Math.atan2(f.dx, f.dz) + (r.yaw ?? 0)),
      );
    }
    fragment.dispose();
  }
  return { frames, length: path.length, bed: bed.parts(true), banks: banks.parts(true), vault: cover.parts(true) };
}
