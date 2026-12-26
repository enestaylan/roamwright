/**
 * Passages cut through living rock inside a room: a stair hewn down into the dark, the low tunnel it ends in, the niches cut in
 * its walls for whatever is kept there. A passage follows a line of stations through the room's frame; between two stations its
 * floor slopes, lies level or is cut in rough steps, and its walls and low arched roof are one sheet of chisel-scarred rock that
 * narrows, widens, lowers or rises from station to station. Each builds into a room started with `startRoom`, in its frame, and
 * notes the rock round it as light-blocking boxes and its walls as what bars a walker's way.
 *
 * ```js
 * import { createRoomHewn } from 'roamwright/geometry/rooms/room-hewn.js';
 *
 * const { hewnPassage } = createRoomHewn(),
 *   stations = [{ x: 0, z: 0, floor: 0, half: 1, height: 2.4 }, { x: 0, z: 9, floor: -3, half: 1, height: 2.4, steps: 14 }];
 * hewnPassage(room, { stations }); // a stair of fourteen steps, three metres down
 * ```
 *
 * @level part
 * @need a stair, a tunnel or a niche cut through rock
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { createHash } from '../../math/numbers/random.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { rockSheet } from '../shapes/creased-sheet.js';
import { defaultValueNoise } from '../builder/defaults.js';
import { C } from '../builder/primitives.js';
import { bar, occludeRoom, put } from './room-frame.js';
import { jointed } from '../land/strata-rocks.js';

const ROCK = 0x9a8f7a, // a pale limestone, cut and left rough
  DAMP = 0x4a5040, // the dark green-grey of wet rock and the slime on it
  SPACING = 0.4, // metres between the rock sheet's points along a passage and up its walls
  ARCH_ROWS = 8, // points across the roof's arch
  FOOT = 0.3, // metres the walls reach below the floor's line, under the steps' edges
  SPRING = 0.7, // the share of a passage's height at which its walls turn into its roof
  EDGE = 0.015, // metres between a niche's lip and the first point cut back into it, so its cheeks stand sheer
  ROCK_MASS = 2.5, // metres of rock noted round a passage as blocking the baked light
  MASS_EVERY = 2, // metres along a passage between those blocks
  WALL_BAR = 0.2, // metres: half the thickness of the bar noted along each wall
  ROOF_CLEAR = 0.2, // metres over the roof's crown the rock's blocking starts, past the roughest of its cut
  WALLS_INSIDE = false, // which way each sheet is wound, so its faces look into the passage
  FLOOR_INSIDE = true,
  END_INSIDE = true;

/**
 * Where a point of a room's frame lies in a passage: along it, across it, and the passage's floor, half width and height there,
 * or null if the point is not over the passage. The floor is a smooth ramp through a stair's treads, for a walker's feet.
 * @param {{ x: number, z: number, floor: number, half: number, height: number }[]} stations - The passage's stations in order.
 * @param {number} x - The point, in the room's frame (metres); `z` likewise.
 * @param {number} z
 * @param {number} [margin=0] - Metres past its walls the point may lie and still count.
 * @param {object} [out] - An object to fill and return instead of a new one, so a walker's floor is read every frame without
 * making anything.
 * @returns {{ along: number, across: number, floor: number, half: number, height: number, segment: number, t: number } | null}
 * `along` the metres from its first station, `across` the metres from its middle line (positive to its right, walking on), and
 * `segment`, `t` the stations the point lies between and how far from the first.
 */
export function passageAt(stations, x, z, margin = 0, out = undefined) {
  let nearest = Infinity,
    segment = -1,
    at = 0,
    along = 0,
    across = 0,
    start = 0;
  for (let i = 0; i + 1 < stations.length; i++) {
    const a = stations[i],
      b = stations[i + 1],
      dx = b.x - a.x,
      dz = b.z - a.z,
      length = Math.hypot(dx, dz),
      t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (length * length), 0, 1),
      off = Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
    if (off <= lerp(a.half, b.half, t) + margin && off < nearest) {
      nearest = off;
      segment = i;
      at = t;
      along = start + t * length;
      across = ((x - a.x) * -dz + (z - a.z) * dx) / length;
    }
    start += length;
  }
  if (segment < 0) return null;
  const a = stations[segment],
    b = stations[segment + 1],
    result = out ?? {};
  result.along = along;
  result.across = across;
  result.floor = lerp(a.floor, b.floor, at);
  result.half = lerp(a.half, b.half, at);
  result.height = lerp(a.height, b.height, at);
  result.segment = segment;
  result.t = at;
  return result;
}

/**
 * Makes a room's rock-cut passage builder.
 * @param {object} [options]
 * @param {(i: number, j: number, salt: number) => number} [options.hash] - A hash in [0, 1), which gives each step its tone.
 * @param {(x: number, z: number, salt: number) => number} [options.noise] - Value noise in [0, 1), which roughs the rock.
 * @returns {{ hewnPassage: Function, passageAt: Function }}
 */
export function createRoomHewn({ hash = createHash(), noise = defaultValueNoise() } = {}) {
  /**
   * A passage cut through the rock along its stations: walls and a low arched roof of rough-cut rock, chisel-scarred, its floor
   * rough rock where it slopes or lies level and rough steps where a station asks for them, niches cut back into its walls, and
   * a face of rock closing either end that asks for one. The rock round it is noted as blocking the baked light, and its walls
   * as barring a walker's way.
   * @param {object} room - The room.
   * @param {object} o
   * @param {{ x: number, z: number, floor: number, half: number, height: number, steps?: number, damp?: number }[]} o.stations -
   * Its middle line in the room's frame, in order, with the floor's height, the half width and the height to the roof's crown
   * there (metres); a station's `steps` cuts that many steps between it and the one before, and `damp` (0 to 1) how wet and
   * slimed its rock is near the floor there.
   * @param {{ along: number, side: number, sill: number, wide: number, high: number, deep: number }[]} [o.niches] - Niches cut
   * in its walls: metres from its first station to the niche's middle, the wall (-1 left, 1 right, walking on), its sill's
   * height over the floor, its width, height and depth (metres).
   * @param {{ start?: boolean, end?: boolean }} [o.closed] - Which ends a face of rock closes.
   * @param {number} [o.ragged] - Metres the rock stands proud of or falls back from its cut (0.12).
   * @param {number} [o.tone] - The rock's sRGB hex; `damp` the wet rock's.
   * @param {number} [o.damp] - The wet rock's sRGB hex.
   * @param {number} [o.seed] - The noise's salt.
   */
  function hewnPassage(room, { stations, niches = [], closed = {}, ragged = 0.12, tone = ROCK, damp = DAMP, seed = 7301 }) {
    const rock = C(tone),
      wet = C(damp),
      { frames, stretches } = framesAlong(stations, niches),
      tallest = Math.max(...stations.map(st => st.height * SPRING)),
      sides = [-1, 1].map(side => wallRows(side, niches, tallest)),
      rows = [];
    // the section's points, from the left wall's foot up over the roof and down to the right wall's foot, at every frame
    const pointAt = (frame, k) => {
      const spring = frame.height * SPRING,
        rise = frame.height - spring;
      let side, up, across, outward;
      const left = sides[0].length;
      if (k < left) {
        side = -1;
        up = Math.min(sides[0][k], spring);
      } else if (k < left + ARCH_ROWS) {
        const a = Math.PI * ((k - left + 1) / (ARCH_ROWS + 1)),
          c = Math.cos(a);
        side = 0;
        across = -c * frame.half;
        up = spring + Math.sin(a) * rise;
        outward = [-c, Math.sin(a)];
      } else {
        side = 1;
        up = Math.min(sides[1][k - left - ARCH_ROWS], spring);
      }
      if (side) {
        across = side * frame.half;
        outward = [side, 0];
      }
      // chisel-scarred rock: broad facets where the rock broke away along its joints, and the small scallops of the tool
      let push =
        ragged *
        (1.3 * (jointed(noise(frame.along * 0.45 + across * 0.3, up * 0.55 + side * 7, seed), 3) - 0.5) +
          0.6 * (noise(frame.along * 2.6, up * 2.6 + side * 3, seed + 1) - 0.5));
      push *= Math.min(1, (up + FOOT) * 2); // the wall meets the floor where it was cut
      const niche = side ? nicheAt(niches, side, frame.along, up) : null;
      if (niche) push = niche.deep + 0.25 * push;
      const x = frame.x + frame.rx * (across + outward[0] * push),
        z = frame.z + frame.rz * (across + outward[0] * push),
        y = frame.floor + up + outward[1] * push;
      return [room.O.x + x, y, room.O.z + z, up, niche];
    };
    const columns = sides[0].length + ARCH_ROWS + sides[1].length,
      shades = [];
    for (let k = 0; k < columns; k++) {
      const row = [],
        shade = [];
      for (let i = 0; i < frames.length; i++) {
        const f = frames[i],
          [x, y, z, up, niche] = pointAt(f, k);
        row.push([x, y, z]);
        shade.push(rockTone(rock, wet, f, up, niche, x, z, seed));
      }
      rows.push(row);
      shades.push(shade);
    }
    rockSheet(room.B.rock, rows, shades, { inside: WALLS_INSIDE });
    floor(room, frames, stretches, rock, wet, ragged, seed);
    for (const [end, f, ahead] of [
      ['start', frames[0], -1],
      ['end', frames[frames.length - 1], 1],
    ])
      if (closed[end]) endFace(room, rows, shades, end === 'start' ? 0 : frames.length - 1, f, ahead, ragged, seed);
    noteRock(room, stations);
  }

  // The frames a passage's sheet is laid on: every SPACING metres along each stretch between stations, and on both lips of each
  // niche, so its cheeks are cut sheer. Each knows the stretch it lies on (the earlier one, at a station).
  function framesAlong(stations, niches) {
    const stretches = [];
    let start = 0;
    for (let i = 0; i + 1 < stations.length; i++) {
      const a = stations[i],
        b = stations[i + 1],
        length = Math.hypot(b.x - a.x, b.z - a.z);
      stretches.push({ a, b, start, length, steps: b.steps ?? 0 });
      start += length;
    }
    const alongs = [];
    for (const st of stretches) {
      const n = Math.max(1, Math.round(st.length / SPACING));
      for (let j = 0; j <= n; j++) alongs.push(st.start + (j / n) * st.length);
    }
    for (const n of niches) for (const lip of [-1, 1]) alongs.push(n.along + lip * n.wide * 0.5, n.along + lip * (n.wide * 0.5 + EDGE));
    alongs.sort((p, q) => p - q);
    const frames = [];
    for (const along of alongs) {
      if (along < 0 || along > start || (frames.length && along - frames[frames.length - 1].along < 1e-4)) continue;
      let k = 0;
      while (k + 1 < stretches.length && along > stretches[k].start + stretches[k].length) k++;
      const { a, b: to, length } = stretches[k],
        t = clamp((along - stretches[k].start) / length, 0, 1),
        dx = to.x - a.x,
        dz = to.z - a.z;
      frames.push({
        along,
        stretch: k,
        x: a.x + dx * t,
        z: a.z + dz * t,
        rx: -dz / length, // the passage's right, walking on, across it
        rz: dx / length,
        floor: lerp(a.floor, to.floor, t),
        half: lerp(a.half, to.half, t),
        height: lerp(a.height, to.height, t),
        damp: lerp(a.damp ?? 0, to.damp ?? 0, t),
      });
    }
    return { frames, stretches };
  }

  // The heights over the floor at which a wall's points stand: every SPACING metres from under the floor up, and on both lips of
  // each of its niches' sills and heads, so a niche's edges are cut sheer. From the foot up.
  function wallRows(side, niches, tallest) {
    const ups = [];
    for (let up = -FOOT; up < tallest + SPACING; up += SPACING) ups.push(up);
    for (const n of niches) if (n.side === side) ups.push(n.sill - EDGE, n.sill, n.sill + n.high, n.sill + n.high + EDGE);
    ups.sort((a, b) => a - b);
    return side < 0 ? ups : ups.slice().reverse();
  }

  // The rock's colour at a point: the cut limestone mottled along its joints, darker into the corners, and wet and green-black
  // with slime near the floor where the passage is damp, in streaks that run down from the seeps.
  function rockTone(rock, wet, f, up, niche, x, z, seed) {
    const mottle = 0.8 + 0.32 * noise(x * 0.7 + z * 0.3, up * 0.9, seed + 2),
      low = clamp(1 - up / 1.4, 0, 1),
      streak = noise(f.along * 1.7, 0.5, seed + 3) * (0.6 + 0.4 * noise(f.along * 0.4, up * 0.8, seed + 4)),
      wetness = clamp(f.damp * (low + streak * 0.7), 0, 1),
      shade = niche ? 0.62 : 1;
    const c = dim(rock, mottle * shade);
    return [lerp(c[0], wet[0], wetness), lerp(c[1], wet[1], wetness), lerp(c[2], wet[2], wetness)];
  }

  // The floor: where a stretch has steps, rough blocks of the rock cut a step at a time, each tread level at its middle's height
  // on the stretch's slope; elsewhere the rock itself, gently uneven, as wet as the walls, a sheet for each run of stretches
  // without steps.
  function floor(room, frames, stretches, rock, wet, ragged, seed) {
    stretches.forEach(({ a, b, length, steps }, i) => {
      if (!steps) return;
      const dx = b.x - a.x,
        dz = b.z - a.z,
        turn = Math.atan2(dx, dz),
        run = length / steps;
      for (let k = 0; k < steps; k++) {
        const t = (k + 0.5) / steps,
          tread = lerp(a.floor, b.floor, t),
          half = lerp(a.half, b.half, t),
          col = dim(rock, 0.72 + 0.3 * hash(i, k, seed)),
          lean = (hash(k, i, seed + 1) - 0.5) * 0.05;
        put(room.B.rock, room, a.x + dx * t, tread - 0.9, a.z + dz * t, 2 * half + 0.1, 0.9, run + 0.04, col, turn + lean);
      }
    });
    const across = 6;
    let first = 0;
    while (first < frames.length) {
      // a run of frames whose stretches have no steps, taking in the station frame where a stair ends
      if (stretches[frames[first].stretch].steps) {
        first++;
        continue;
      }
      let last = first;
      while (last + 1 < frames.length && !stretches[frames[last + 1].stretch].steps) last++;
      const run = frames.slice(first > 0 ? first - 1 : 0, last + 1),
        rows = [],
        shades = [];
      for (let j = 0; j <= across; j++) {
        const row = [],
          shade = [];
        for (const f of run) {
          const w = (j / across - 0.5) * 2 * (f.half + 0.1),
            y = f.floor + ragged * 0.3 * (noise(f.along * 1.3, w * 1.3, seed + 5) - 0.5);
          row.push([room.O.x + f.x + f.rx * w, y, room.O.z + f.z + f.rz * w]);
          const c = dim(rock, 0.7 + 0.25 * noise(f.along * 0.9, w, seed + 6)),
            wetness = clamp(f.damp * (0.6 + 0.5 * noise(f.along * 0.6, w * 0.8, seed + 7)), 0, 1);
          shade.push([lerp(c[0], wet[0], wetness), lerp(c[1], wet[1], wetness), lerp(c[2], wet[2], wetness)]);
        }
        rows.push(row);
        shades.push(shade);
      }
      if (run.length > 1) rockSheet(room.B.rock, rows, shades, { inside: FLOOR_INSIDE });
      first = last + 1;
    }
  }

  // A face of rock closing a passage's end: its section's points drawn in to a rough boss a little beyond its middle.
  function endFace(room, rows, shades, i, frame, ahead, ragged, seed) {
    const push = ahead * ragged * (1 + noise(frame.along, 1, seed + 8)),
      boss = [room.O.x + frame.x + frame.rz * push, frame.floor + frame.height * 0.45, room.O.z + frame.z - frame.rx * push],
      edge = rows.map(row => row[i]),
      middle = edge.map(() => boss),
      tones = shades.map(shade => shade[i]);
    // Join the wall feet below the floor too, or the fan leaves a triangular opening at ankle height.
    const centre = tones.map(t => dim(t, 0.8));
    rockSheet(room.B.rock, ahead > 0 ? [edge, middle] : [middle, edge], ahead > 0 ? [tones, centre] : [centre, tones], {
      inside: END_INSIDE,
      wrap: true,
    });
    bar(
      room,
      frame.x + frame.rz * ahead * WALL_BAR,
      frame.z - frame.rx * ahead * WALL_BAR,
      frame.half + WALL_BAR,
      WALL_BAR,
      Math.atan2(frame.rz, -frame.rx),
    );
  }

  // The rock round a passage blocks the baked light, as boxes over its roof, under its floor and beside its walls every
  // MASS_EVERY metres; and its walls bar a walker's way.
  function noteRock(room, stations) {
    for (let i = 1; i < stations.length; i++) {
      const from = stations[i - 1],
        to = stations[i],
        dx = to.x - from.x,
        dz = to.z - from.z,
        length = Math.hypot(dx, dz),
        turn = Math.atan2(dx, dz),
        n = Math.max(1, Math.round(length / MASS_EVERY)),
        rx = -dz / length,
        rz = dx / length;
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n,
          x = from.x + dx * t,
          z = from.z + dz * t,
          y = lerp(from.floor, to.floor, t),
          half = lerp(from.half, to.half, t),
          height = lerp(from.height, to.height, t),
          long = length / n + 0.1,
          wide = 2 * (half + ROCK_MASS);
        occludeRoom(room, x, y + height + ROOF_CLEAR, z, wide, ROCK_MASS, long, turn);
        occludeRoom(room, x, y - 0.9 - ROCK_MASS, z, wide, ROCK_MASS, long, turn);
        for (const side of [-1, 1])
          occludeRoom(
            room,
            x + rx * side * (half + 0.25 + ROCK_MASS / 2),
            y - 0.5,
            z + rz * side * (half + 0.25 + ROCK_MASS / 2),
            ROCK_MASS,
            height + 1,
            long,
            turn,
          );
      }
      for (const side of [-1, 1]) {
        // Follow a widening wall all the way to its ends, keeping the barrier out of the wider opening.
        const half = (from.half + to.half) / 2 + WALL_BAR,
          change = side * (to.half - from.half),
          wallTurn = Math.atan2(dx + rx * change, dz + rz * change);
        bar(
          room,
          (from.x + to.x) / 2 + rx * side * half,
          (from.z + to.z) / 2 + rz * side * half,
          WALL_BAR,
          Math.hypot(length, change) / 2,
          wallTurn,
        );
      }
    }
  }
  return { hewnPassage, passageAt };
}

// The niche of a wall at a point (along the passage, up from its floor), if one is cut there.
function nicheAt(niches, side, along, up) {
  for (let i = 0; i < niches.length; i++) {
    const n = niches[i];
    if (n.side === side && Math.abs(along - n.along) <= n.wide / 2 + 1e-8 && up >= n.sill && up <= n.sill + n.high) return n;
  }
  return null;
}
