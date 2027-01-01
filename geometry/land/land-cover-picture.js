/**
 * The colours of a wide land as one picture, from what the map says lies on it: woods, fields, quarters, works, bare earth and water in their true outlines, roads in their breadth, and
 * between them open grassland, greener in the hollows, bare on the steep and on the ribs. Drawn once, by the row, so that several workers may share it. Worker-safe.
 *
 * ```js
 * const sheet = midwardSheet({ size: 512, reach: 9000 }),
 *   picture = landCoverPicture({
 *     sheet,
 *     meets: { hole: { x0: -100, z0: -100, x1: 100, z1: 100 }, colour: 0x988962 },
 *     heightAt: (x, z) => Math.sin(x / 700) * 50,
 *     covers: { wood: [[[500, 0], [2500, 200], [900, 2400]]], homes: [[[-2000, 0], [-900, 0], [-900, 900]]] },
 *     roads: [{ width: 11, lines: [[[-9000, 300], [9000, -200]]] }],
 *   });
 * const rows = picture.paint(0, 512); // RGBA, sRGB; its alpha is how much light the ground has at night, and under `WET` water
 * ```
 *
 * @level place
 * @need the ground of a real region out to the horizon: its woods, fields, quarters and roads where the map has them
 * @module
 */
import { createNoise } from '../../math/numbers/noise.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { drawArea, drawLine } from '../../math/land/drawn-in-picture.js';

/** An alpha under this is water, 0 to 255. */
export const WET = 64;

/**
 * How each kind of ground looks, `0xrrggbb`: its `tones` go over into one another in patches of about `every` metres; `fields` cuts it into strips of so many metres by so many, each of a tone of its
 * own; `ragged` is how far its edge strays from the outline, metres; `glow` how much lamplight lies on it at night, 0 to 1. A later kind lies over an earlier one.
 */
export const LAND_COVERS = Object.freeze({
  homes: { tones: [0x8f8b7c, 0x737a55, 0xa39c8b], every: 26, ragged: 5, glow: 0.42 },
  paved: { tones: [0x9c988f, 0x86847d, 0xaaa391], every: 60, ragged: 2, glow: 0.6 },
  farm: { tones: [0xb39c6c, 0x8a7350, 0x7f8450, 0xa58a60], every: 90, fields: [70, 210], ragged: 4 },
  scrub: { tones: [0x868255, 0x65693f, 0x9b8f63], every: 34, ragged: 16 },
  green: { tones: [0x71803f, 0x828a4c], every: 70, ragged: 4, glow: 0.12 },
  bare: { tones: [0xb8a27c, 0xa08a68, 0xc7b491], every: 80, ragged: 9 },
  wood: { tones: [0x47522f, 0x3a4629, 0x59603a], every: 17, ragged: 12 },
  open: { tones: [0x97895f, 0x7c7c4c], every: 60, ragged: 12 },
  water: { tones: [0x4d6468, 0x43585c], every: 200, ragged: 3 },
});

/** Grassland on dry hills: `dry` and `sere` in broad patches, `green` in the hollows, `bare` where it is steep, `worn` on the ribs. */
export const OPEN_LAND = Object.freeze({ dry: 0xa3905f, sere: 0x978a5a, green: 0x7b7d49, bare: 0xa88d68, worn: 0xb59f78 });

const ROAD = 0x77756f, // asphalt that has lain long in the sun
  TRACK = 0xb9a580, // bare earth between two ruts
  TRODDEN = 0x6d6857, // what lies close round a house, in its shade
  rgb = hex => [hex >> 16, (hex >> 8) & 255, hex & 255],
  LIE = 2; // the land's height is asked at every second dot

/**
 * @param {object} o
 * @param {ReturnType<typeof import('../../math/land/drawn-in-picture.js').midwardSheet>} o.sheet
 * @param {(x: number, z: number) => number} o.heightAt Metres.
 * @param {Record<string, number[][][]>} [o.covers={}] Outlines, `[x, z]` in metres, by their kind in `kinds`.
 * @param {typeof LAND_COVERS} [o.kinds=LAND_COVERS]
 * @param {typeof OPEN_LAND} [o.land=OPEN_LAND] What lies where no outline is.
 * @param {{ width: number, lines: number[][][], colour?: number, glow?: number }[]} [o.roads=[]] A track has a `colour` of its own; `glow` is how brightly lamps light it, 0.75 unless given.
 * @param {{ x: number, z: number, ax: number, az: number, wide: number }[]} [o.stands=[]] Houses: the middle, half the length as a way east and south, and the breadth. The ground close round them is trodden and shaded.
 * @param {{ colour: number, hole: { x0: number, z0: number, x1: number, z1: number }, over?: number, edgeCover?: () => object }} [o.meets] The colour of the finer ground in the middle, which this one has at that hole's edge and leaves within `over`
 *   metres (220). Give `edgeCover`, a function returning the adjoining `createNaturalCover` sampler, to carry individual fields through the first third of this distance.
 * @param {number} [o.seed=0]
 * @returns {{ paint: (from: number, to: number) => Uint8ClampedArray, kindAt: (x: number, z: number) => string | null }} The rows from `from` up to `to`, and what lies at a place.
 */
export function landCoverPicture({
  sheet,
  heightAt,
  covers = {},
  kinds = LAND_COVERS,
  land = OPEN_LAND,
  roads = [],
  stands = [],
  meets,
  seed = 0,
}) {
  const { size, metresAt, dotAt } = sheet,
    { vnoise, fbm } = createNoise(seed),
    names = Object.keys(kinds),
    looks = names.map(name => ({ ragged: 0, glow: 0, ...kinds[name], tones: kinds[name].tones.map(rgb) })),
    tone = Object.fromEntries(Object.entries(land).map(([name, hex]) => [name, rgb(hex)])),
    [laid, driven, lit, tracks, trodden] = Array.from({ length: 5 }, () => new Uint8Array(size * size)),
    water = names.indexOf('water') + 1,
    finer = meets && { ...meets.hole, tone: rgb(meets.colour), edgeCover: meets.edgeCover, over: meets.over ?? 220 },
    road = rgb(ROAD);
  names.forEach((name, i) => covers[name]?.forEach(points => drawArea(sheet, laid, points, i + 1)));
  let track = rgb(TRACK);
  for (const { lines, width, colour, glow = 0.75 } of roads) {
    if (colour !== undefined) track = rgb(colour);
    for (const line of lines) {
      drawLine(sheet, colour === undefined ? driven : tracks, line, width);
      if (glow && colour === undefined) drawLine(sheet, lit, line, width + 14, 255 * glow);
    }
  }
  for (const { x, z, ax, az, wide } of stands) drawLine(sheet, trodden, [[x - ax, z - az], [x + ax, z + az]], wide + 5, 210); // prettier-ignore

  function kindAt(x, z) {
    const [u, v] = [Math.round(dotAt(x, 0)), Math.round(dotAt(z, 1))];
    return u < 0 || v < 0 || u >= size || v >= size ? null : (names[laid[v * size + u] - 1] ?? null);
  }

  // The land between the outlines, into `out`.
  function openAt(x, z, steep, hollow, out) {
    const broad = fbm(x / 520, z / 520, 3, seed + 21),
      near = vnoise(x / 46, z / 46, seed + 22),
      ribs = vnoise(x / 19 + z / 57, z / 19 - x / 57, seed + 23),
      sere = sstep(0.36, 0.66, broad + (near - 0.5) * 0.35),
      green = clamp(sstep(0.0, 0.9, hollow + (near - 0.5) * 0.8) * 0.85 + sstep(0.62, 0.8, broad) * 0.3, 0, 1),
      bare = sstep(0.17, 0.42, steep + (near - 0.5) * 0.16) * 0.75,
      worn = sstep(0.1, 0.8, -hollow + (ribs - 0.5) * 1.1) * 0.55;
    for (let i = 0; i < 3; i++) {
      let value = tone.dry[i] + (tone.sere[i] - tone.dry[i]) * sere;
      value += (tone.bare[i] - value) * bare;
      value += (tone.worn[i] - value) * worn;
      out[i] = value + (tone.green[i] - value) * green;
    }
  }

  function laidAt(look, x, z, out) {
    const { tones, every, fields } = look;
    let share = vnoise(x / every, z / every, seed + 31) * 0.75 + vnoise((x / every) * 2.7, (z / every) * 2.7, seed + 32) * 0.35;
    if (fields) {
      // the strips of a slope lie with it, those of the next another way
      const turn = Math.floor(vnoise(x / 700, z / 700, seed + 33) * 5) * 0.62,
        [along, across] = [x * Math.cos(turn) + z * Math.sin(turn), z * Math.cos(turn) - x * Math.sin(turn)],
        [i, j] = [Math.floor(along / fields[0]), Math.floor(across / fields[1])];
      share = share * 0.18 + vnoise(i * 7.31 + 0.5, j * 3.17 + 0.5, seed + 34) * 0.95;
    }
    const at = clamp(share, 0, 0.999) * (tones.length - 1),
      i = Math.floor(at);
    for (let c = 0; c < 3; c++) out[c] = tones[i][c] + (tones[i + 1][c] - tones[i][c]) * (at - i);
  }

  let edge;
  function paint(from, to) {
    const out = new Uint8ClampedArray((to - from) * size * 4),
      columns = Math.ceil(size / LIE) + 3,
      lieOf = row => {
        const z = metresAt(row * LIE, 1);
        return Float32Array.from({ length: columns }, (_, i) => heightAt(metresAt((i - 1) * LIE, 0), z));
      },
      first = Math.floor(from / LIE);
    let [before, here, after] = [lieOf(first - 1), lieOf(first), lieOf(first + 1)],
      row = first;
    const field = [0, 0, 0],
      colour = [0, 0, 0],
      open = [0, 0, 0];
    for (let v = from; v < to; v++) {
      if (Math.floor(v / LIE) !== row) [row, before, here, after] = [row + 1, here, after, lieOf(row + 2)];
      const z = metresAt(v, 1),
        deep = metresAt(v + LIE, 1) - metresAt(v - LIE, 1);
      for (let u = 0; u < size; u++) {
        const x = metresAt(u, 0),
          wide = metresAt(u + LIE, 0) - metresAt(u - LIE, 0),
          i = Math.floor(u / LIE) + 1,
          steep = Math.hypot((here[i + 1] - here[i - 1]) / wide, (after[i] - before[i]) / deep),
          // over 0 in a hollow, under it on a rib
          hollow = clamp(((here[i + 1] + here[i - 1] - 2 * here[i]) / wide + (after[i] + before[i] - 2 * here[i]) / deep) * 9, -1, 1),
          stray = [vnoise(x / 31, z / 31, seed + 41) - 0.5, vnoise(x / 31, z / 31, seed + 42) - 0.5],
          at = v * size + u,
          told = laid[at],
          ragged = told ? looks[told - 1].ragged : 10,
          [su, sv] = [Math.round(dotAt(x + stray[0] * ragged * 2, 0)), Math.round(dotAt(z + stray[1] * ragged * 2, 1))],
          kind = laid[clamp(sv, 0, size - 1) * size + clamp(su, 0, size - 1)],
          look = looks[kind - 1];
        openAt(x, z, steep, hollow, open);
        if (look) {
          laidAt(look, x, z, colour);
          // some of the land itself shows in everything that lies on it
          if (kind !== water) for (let c = 0; c < 3; c++) colour[c] += (open[c] - colour[c]) * 0.14;
        } else for (let c = 0; c < 3; c++) colour[c] = open[c];
        const lies = kind === water ? 0 : 1;
        for (const [dots, over] of [
          [tracks, track],
          [trodden, rgb(TRODDEN)],
          [driven, road],
        ]) {
          const share = (dots[at] / 255) * 0.92 * lies;
          if (share) for (let c = 0; c < 3; c++) colour[c] += (over[c] - colour[c]) * share;
        }
        let glow = Math.max(look?.glow ?? 0, lit[at] / 255);
        if (finer) {
          const distance = Math.max(finer.x0 - x, x - finer.x1, finer.z0 - z, z - finer.z1),
            off = Math.max(0, distance),
            // wholly the finer land's at its edge, and gone in patches the more ragged the farther out
            same = 1 - sstep(0, finer.over, off * (1 + stray[0] * 0.7 + (vnoise(x / 150, z / 150, seed + 44) - 0.5) * 1.5));
          // Only the first texel inside the hole can contribute to the bilinear sample at the join.
          const share = finer.edgeCover && distance >= -Math.max(wide, deep) / (2 * LIE) ? 1 - sstep(0, finer.over / 3, off) : 0;
          if (share) (edge ??= finer.edgeCover()).colorAt(x, z, field);
          for (let c = 0; c < 3; c++) {
            const tint = finer.tone[c] + (field[c] - finer.tone[c]) * share;
            colour[c] += (tint - colour[c]) * same * (1 - driven[at] / 255);
          }
          glow *= 1 - same;
        }
        const k = ((v - from) * size + u) * 4,
          grain = 1 + (vnoise(x / 7, z / 7, seed + 43) - 0.5) * 0.12;
        for (let c = 0; c < 3; c++) out[k + c] = colour[c] * grain;
        out[k + 3] = kind === water ? 0 : 128 + 127 * glow;
      }
    }
    return out;
  }
  return { paint, kindAt };
}
