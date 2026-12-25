/**
 * A whole district as map data, 5 km a side: a market town on a bay, a smaller one up the valley, villages, two rivers and two
 * lakes, with a height every 30 m and the plans of the two towns' houses. The harbour town of this page was written by hand;
 * numbers for so much country are made from a seed here, in the form a builder has them for a real one: heights, lines and
 * outlines, and nothing else.
 * @module
 */

import { STREET_WIDTHS } from '../geometry/maps/map-streets.js';
import { spacedCurve } from '../math/plane/curve.js';
import { createNoise } from '../math/numbers/noise.js';
import { mulberry32 } from '../math/numbers/random.js';
import { lerp, sstep } from '../math/numbers/scalar.js';

const HALF = 2520, // metres from the middle to the edge
  SPACING = 30, // metres between two measured heights
  /** The places people live in: their middle, radius and the way their streets run. The two towns are `built`: every house of
   *  theirs was measured. Of a village only the streets are known, and how many `houses` it has. */
  TOWNS = [
    { x: -180, z: 1130, r: 470, built: true, turn: 0.06, name: 'Market' },
    { x: 560, z: -420, r: 285, built: true, turn: -0.3, name: 'Bridge' },
    { x: -1500, z: 420, r: 150, houses: 210, turn: 0.4, name: 'Heath' },
    { x: 1640, z: 880, r: 160, houses: 230, turn: -0.1, name: 'Strand' },
    { x: -760, z: -1420, r: 140, houses: 180, turn: 0.7, name: 'Upper' },
    { x: 1750, z: -1250, r: 140, houses: 180, turn: -0.6, name: 'Moor' },
    { x: -1950, z: -900, r: 120, houses: 130, turn: 0.2, name: 'Mere' },
    { x: 1350, z: -150, r: 110, houses: 110, turn: 0.9, name: 'Mill' },
  ],
  // The ways from place to place, by their numbers.
  WAYS = [
    [0, 1],
    [0, 2],
    [0, 3],
    [1, 4],
    [1, 7],
    [7, 3],
    [7, 5],
    [2, 6],
    [6, 4],
  ];

const shoreZ = x => 1720 - 210 * Math.exp(-(((x + 1500) / 700) ** 2)) + 130 * Math.sin(x / 520 + 0.6) + 45 * Math.sin(x / 170);
const riverX = z => 230 + 210 * Math.sin(z / 760 + 0.5) + 60 * Math.sin(z / 270),
  brookX = z => 1180 + 130 * Math.sin(z / 540) + 40 * Math.sin(z / 190 + 1);

const CELL = 40; // metres to a cell of the index of what a house must not stand in

// Rows of houses along both sides of a town's streets, wall to wall with a gap here and there, as footprints. None stands in a
// street, on a slope to the water or in a house of an earlier row. `streets` are `{ line, half }`, half their width in metres.
function rowsAlong(streets, { every, dryAt, random }) {
  const taken = new Map(), // circles by cell: the streets', and those of the houses that stand
    keyOf = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL),
    note = (x, z, r) => {
      const key = keyOf(x, z);
      if (!taken.has(key)) taken.set(key, []);
      taken.get(key).push([x, z, r]);
    },
    isFree = (x, z, r) => {
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++)
          for (const one of taken.get(keyOf(x + i * CELL, z + j * CELL)) ?? [])
            if (Math.hypot(one[0] - x, one[1] - z) < r + one[2]) return false;
      return true;
    };
  for (const { line, half } of every) for (const [x, z] of spacedCurve(line, 3)) note(x, z, half);
  const footprints = [];
  for (const { line, half } of streets) {
    const fine = spacedCurve(line, 1.5);
    for (const side of [-1, 1]) {
      const row = []; // the circles of this row's houses: those that share a wall do not keep each other off
      for (let i = 4, steps = 0; i < fine.length - 8; i += steps) {
        steps = 4 + Math.floor(random() * 4); // a front of 6 to 11 m
        const deep = 8.5 + random() * 3,
          [ax, az] = fine[i],
          [bx, bz] = fine[Math.min(fine.length - 1, i + steps)],
          wide = Math.hypot(bx - ax, bz - az),
          at = (share, out) => [
            ax + (bx - ax) * share - ((bz - az) / wide) * out * side,
            az + (bz - az) * share + ((bx - ax) / wide) * out * side,
          ],
          front = half + 1.2,
          middles = [0.25, 0.75].map(share => at(share, front + deep / 2));
        if (random() < 0.06 || !middles.every(([x, z]) => dryAt(x, z) && isFree(x, z, deep / 2 + 0.6))) continue;
        for (const [x, z] of middles) row.push([x, z, deep / 2]);
        footprints.push({ outline: [at(0, front), at(1, front), at(1, front + deep), at(0, front + deep)] });
      }
      for (const circle of row) note(...circle);
    }
  }
  return footprints;
}

/**
 * The district's numbers.
 * @param {number} [seed=7] - Other hills and other crooked streets.
 * @returns {{ data: import('../geometry/maps/map-features.js').MapData, quarters: { x: number, z: number, r: number, houses: number }[] }}
 *   The data, and the villages along whose streets houses are to be made up.
 */
export function districtData(seed = 7) {
  const { fbm } = createNoise(seed + 40),
    random = mulberry32(seed + 41),
    count = (2 * HALF) / SPACING + 1;

  // Hills that rise inland and give way to the rivers, the towns and the shore.
  const heightAt = (x, z) => {
    const inland = shoreZ(x) - z;
    if (inland < 0) return Math.max(-24, inland * 0.05);
    const valley = Math.min(sstep(40, 700, Math.abs(x - riverX(z))), 0.25 + sstep(30, 480, Math.abs(x - brookX(z)))),
      built = TOWNS.reduce((least, town) => Math.min(least, sstep(town.r * 0.9, town.r * 2.4, Math.hypot(x - town.x, z - town.z))), 1),
      hills = fbm(x / 900, z / 900, 4, 3) * lerp(0.25, 1, valley) * lerp(0.3, 1, built);
    return 1.5 + inland * 0.0085 + 125 * sstep(120, 2600, inland) * hills + 26 * sstep(20, 400, inland) * hills;
  };
  const values = new Float32Array(count * count);
  for (let j = 0, k = 0; j < count; j++) for (let i = 0; i < count; i++, k++) values[k] = heightAt(i * SPACING - HALF, j * SPACING - HALF);

  const line = (from, to, step, at) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => at(from + i * step));
  const streets = [],
    built = []; // the streets of the two towns
  for (const { x, z, r: radius, turn, name, built: measured } of TOWNS) {
    // two sets of streets across each other, bent a little and none quite even with the next
    const [cosine, sine] = [Math.cos(turn), Math.sin(turn)],
      place = (u, v) => [x + u * cosine - v * sine, z + u * sine + v * cosine];
    for (const [apart, kind, along] of [
      [52, 'lane', true],
      [96, 'street', false],
    ]) {
      const rows = Math.floor(radius / apart);
      for (let row = -rows; row <= rows; row++) {
        const off = row * apart + (random() - 0.5) * apart * 0.22,
          half = Math.sqrt(Math.max(0, radius * radius - off * off)) * (0.8 + 0.2 * random()),
          phase = random() * 6,
          bend = 7 + 6 * random();
        if (half < 40) continue;
        const pts = line(-half, half, half / Math.ceil(half / 40), s => {
          const across = off + bend * Math.sin(s / 130 + phase);
          return along ? place(s, across) : place(across, s);
        }).filter(([px, pz]) => shoreZ(px) - pz > 34);
        if (pts.length < 3) continue;
        const street = { name: `${name} ${streets.length + 1}`, kind: row === 0 ? 'main' : kind, line: pts };
        streets.push(street);
        if (measured) built.push(street);
      }
    }
  }
  for (const [from, to] of WAYS) {
    const [a, b] = [TOWNS[from], TOWNS[to]],
      far = Math.hypot(b.x - a.x, b.z - a.z),
      bend = (random() - 0.5) * 0.24 * far;
    streets.push({
      name: `${a.name} Road ${to}`,
      kind: 'trunk',
      width: 6.5,
      line: line(0, 1, 1 / Math.ceil(far / 70), t => {
        const aside = bend * Math.sin(t * Math.PI) + 14 * Math.sin(t * far * 0.012);
        return [lerp(a.x, b.x, t) - ((b.z - a.z) / far) * aside, lerp(a.z, b.z, t) + ((b.x - a.x) / far) * aside];
      }),
    });
  }

  const withHalf = street => ({ line: street.line, half: (street.width ?? STREET_WIDTHS[street.kind] ?? 5) / 2 }),
    footprints = rowsAlong(built.map(withHalf), {
      every: streets.map(withHalf),
      dryAt: (x, z) => shoreZ(x) - z > 26 && Math.abs(x - riverX(z)) > 34 && Math.abs(x - brookX(z)) > 22,
      random,
    });

  const mere = (x, z, wide, deep, corners) => ({
    outline: Array.from({ length: corners }, (_, i) => {
      const a = (i / corners) * 2 * Math.PI,
        r = 0.78 + 0.34 * random();
      return [x + Math.cos(a) * wide * r, z + Math.sin(a) * deep * r];
    }),
  });
  return {
    data: {
      heights: { values, columns: count, rows: count, x0: -HALF, z0: -HALF, spacing: SPACING },
      shores: [line(-HALF - 20, HALF + 20, 40, x => [x, shoreZ(x)])],
      rivers: [
        { name: 'Long Water', width: 22, line: line(-HALF, 1900, 60, z => [riverX(z), z]) },
        { name: 'Moor Brook', width: 8, line: line(-HALF + 300, 1880, 45, z => [brookX(z), z]) },
      ],
      lakes: [
        { name: 'The Mere', ...mere(-1760, -1330, 270, 170, 15) },
        { name: 'High Tarn', ...mere(-520, -640, 120, 95, 11) },
      ],
      streets,
      footprints,
    },
    quarters: TOWNS.filter(town => town.houses).map(({ x, z, r, houses }) => ({ x, z, r, houses })),
  };
}
