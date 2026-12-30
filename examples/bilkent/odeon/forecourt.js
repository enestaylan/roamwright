/**
 * The forecourt: setts in squares between pale bands, slabs at the ends, the steps down to the fountain, its planters.
 * @module
 */
import { bowlFountain } from 'roamwright/geometry/towns/bowl-fountain.js';
import { PANELS } from '../square.js';
import { AT, COURT, STONE, LEVELS } from './figures.js';
import { rect } from './mason.js';

const SETTS = { ...PANELS, colour: 0x969592, wear: 0.5 },
  SLABS = { ...STONE, surface: 'flags', colour: 0xc9bfac, wear: 0.55, seed: 3 },
  POLE = { surface: 'metal', colour: 0x8b9094, wear: 0.35, seed: 6 },
  STEPS = 8,
  TREAD = 0.37,
  LONG = 8; // metres of one face, or its light and its haze would be told at its far corners alone

function field({ floor }, [x0, z0, x1, z1], y, stuff) {
  const [across, down] = [Math.ceil((x1 - x0) / LONG), Math.ceil((z1 - z0) / LONG)],
    at = (a, b, i, many) => a + ((b - a) * i) / many;
  for (let i = 0; i < across; i++)
    for (let k = 0; k < down; k++) floor(rect(at(x0, x1, i, across), at(z0, z1, k, down), at(x0, x1, i + 1, across), at(z0, z1, k + 1, down)), y, stuff); // prettier-ignore
}

// Where a bin stands, `[x, z]`: a box of dark green sheet, open at the top, between two posts.
const BINS = [[23.4, 9.2], [33.5, -61.5], [43.4, 28.4], [43.4, -36.2]]; // prettier-ignore
function buildBin({ box, solids }, x, z) {
  const y = LEVELS.plaza,
    stuff = { surface: 'metal', colour: 0x24473a, wear: 0.45, seed: 9 },
    piece = (x0, x1, z0, z1, y0, y1, isFree = true) => box(x + x0, x + x1, z + z0, z + z1, y + y0, y + y1, { stuff, isFree, worn: 0 });
  for (const side of [-1, 1]) piece(-0.02, 0.02, side * 0.33 - 0.02, side * 0.33 + 0.02, 0, 0.98);
  piece(-0.17, 0.17, -0.3, 0.3, 0.34, 0.37);
  for (const side of [-1, 1]) {
    piece(side * 0.17 - 0.008, side * 0.17 + 0.008, -0.3, 0.3, 0.37, 0.9);
    piece(-0.162, 0.162, side * 0.29 - 0.008, side * 0.29 + 0.008, 0.37, 0.9);
  }
  solids.push({ points: rect(x - 0.18, z - 0.31, x + 0.18, z + 0.31), y0: y, y1: y + 0.92 });
}

/**
 * @param {ReturnType<import('./mason.js').createMason>} mason What it is built into.
 * @returns {object[]} The fountain's sheets of water in the campus's own metres, as `createBasinWater` takes them.
 */
export function buildForecourt(mason) {
  const { box, faces, solids } = mason,
    { setts, slabs, fountain, planters, poles, east, north, south } = COURT;
  for (const part of setts) field(mason, part, LEVELS.plaza, SETTS);
  for (const part of slabs) field(mason, part, LEVELS.plaza + 0.004, SLABS);
  // it steps down in three stretches: beside the planters farther out than between them, where the fountain lies
  const [[px, outNorth, , inNorth], [, inSouth, , outSouth]] = planters,
    run = STEPS * TREAD,
    stretches = [
      [north, outNorth, 47],
      [inNorth, inSouth, px - 3.1],
      [outSouth, south, 47],
    ];
  for (const [za, zb, x] of stretches) {
    for (let i = 0; i < STEPS; i++)
      box(x - (i ? 0.3 : 0) + i * TREAD, x + (i + 1) * TREAD, za, zb, LEVELS.court - 0.4, LEVELS.plaza - (i * (LEVELS.plaza - LEVELS.court)) / STEPS, { worn: 0.02, stuff: { ...STONE, colour: 0xb3a894, wear: 0.6 } }); // prettier-ignore
    if (x < 47) continue;
    field(mason, [x + run, za, east, zb], LEVELS.court, SETTS);
  }
  for (const z of [inNorth - 0.4, inSouth]) box(px - 3.4, px + 0.1, z, z + 0.4, LEVELS.court - 0.4, LEVELS.plaza + 0.012);
  field(mason, [px - 3.1 + run, inNorth, east, inSouth], LEVELS.court, SETTS);
  for (const [x0, z0, x1, z1] of planters) {
    field(mason, [x1, z0, east, z1], LEVELS.court, SETTS);
    // a wall of slabs round earth
    for (const [xa, xb, za, zb] of [
      [x0, x0 + 0.4, z0, z1],
      [x1 - 0.4, x1, z0, z1],
      [x0, x1, z0, z0 + 0.4],
      [x0, x1, z1 - 0.4, z1],
    ])
      // prettier-ignore
      box(xa, xb, za, zb, LEVELS.court - 0.4, LEVELS.plaza + 0.62, { stuff: { ...STONE, wear: 0.55 } });
    box(x0 + 0.3, x1 - 0.3, z0 + 0.3, z1 - 0.3, LEVELS.court, LEVELS.plaza + 0.5, {
      stuff: { surface: 'soil', colour: 0x5e5038, wear: 0.5 },
      worn: 0,
    });
  }
  // a low kerb where it ends over the bank
  box(east, east + 0.4, north, south, LEVELS.court - 1.6, LEVELS.court + 0.42, { stuff: { ...STONE, wear: 0.6 } });
  // where the drives come in from the north and the south it ends flush
  for (const z of [north, south]) box(9, east, z - 0.2, z + 0.2, LEVELS.court - 1.4, LEVELS.court + 0.004, { stuff: { ...STONE, wear: 0.6 } }); // prettier-ignore
  for (let i = 0; i < poles.count; i++) {
    const [x, z] = poles.from.map((value, k) => value + ((poles.to[k] - value) * i) / (poles.count - 1));
    mason.use(POLE);
    faces.turned([x, LEVELS.court, z], [[0.1, 0], [0.1, 0.12], [0.06, 0.13], [0.035, poles.high], [0.06, poles.high + 0.03], [0, poles.high + 0.1]], { sides: 8 }); // prettier-ignore
  }
  for (const [x, z] of BINS) buildBin(mason, x, z);
  const made = bowlFountain(faces, {
    at: [fountain.x, LEVELS.court, fountain.z],
    radius: fountain.radius,
    rim: { colour: 0x76787a, cap: 0xa09fa1 },
    drum: { colour: 0x94959a },
  });
  solids.push(...made.solids);
  return made.basins.map(({ water, jets, ...rest }) => ({
    ...rest,
    water: {
      ...water,
      y: water.y + AT.y,
      points: water.points.map(([x, z]) => [x + AT.x, z + AT.z]),
      centre: [water.centre[0] + AT.x, water.centre[1] + AT.z],
    },
    jets: jets.map(jet => ({ ...jet, x: jet.x + AT.x, y: jet.y + AT.y, z: jet.z + AT.z })),
  }));
}

/** @returns {{ points: number[][], y: number }[]} The planters' earth, in the campus's metres. */
export const planted = () =>
  COURT.planters.map(([x0, z0, x1, z1]) => ({
    points: rect(x0 + 0.4 + AT.x, z0 + 0.4 + AT.z, x1 - 0.4 + AT.x, z1 - 0.4 + AT.z),
    y: AT.y + LEVELS.plaza + 0.5,
  }));
