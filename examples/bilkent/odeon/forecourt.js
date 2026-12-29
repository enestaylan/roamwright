/**
 * The forecourt: setts in squares between pale bands, slabs at the ends, the steps down to the fountain, its planters.
 * @module
 */
import { bowlFountain } from 'roamwright/geometry/towns/bowl-fountain.js';
import { PANELS } from '../square.js';
import { AT, COURT, STONE, Y } from './figures.js';
import { rect } from './mason.js';

const SETTS = { ...PANELS, colour: 0x969592, wear: 0.5 },
  SLABS = { ...STONE, surface: 'flags', colour: 0xc9bfac, wear: 0.55, seed: 3 },
  STEPS = 8,
  TREAD = 0.37,
  LONG = 8; // metres of one face, or its light and its haze would be told at its far corners alone

function field({ floor }, [x0, z0, x1, z1], y, stuff) {
  const [across, down] = [Math.ceil((x1 - x0) / LONG), Math.ceil((z1 - z0) / LONG)],
    at = (a, b, i, many) => a + ((b - a) * i) / many;
  for (let i = 0; i < across; i++)
    for (let k = 0; k < down; k++) floor(rect(at(x0, x1, i, across), at(z0, z1, k, down), at(x0, x1, i + 1, across), at(z0, z1, k + 1, down)), y, stuff); // prettier-ignore
}

/** @returns {object[]} The fountain's sheets of water in the campus's own metres, as `createBasinWater` takes them. */
export function buildForecourt(mason) {
  const { box, faces, solids } = mason,
    { setts, slabs, fountain, planters, east, north, south } = COURT;
  for (const part of setts) field(mason, part, Y.plaza, SETTS);
  for (const part of slabs) field(mason, part, Y.plaza + 0.004, SLABS);
  // it steps down in three stretches: beside the planters farther out than between them, where the fountain lies
  const [[px, pz0, , pz1]] = planters,
    run = STEPS * TREAD,
    stretches = [
      [north, pz0, 47],
      [pz1, -pz1, px - 3.1],
      [-pz0, south, 47],
    ];
  for (const [za, zb, x] of stretches) {
    for (let i = 0; i < STEPS; i++)
      box(x - 0.3 + i * TREAD, x + (i + 1) * TREAD, za, zb, Y.court - 0.4, Y.plaza - (i * (Y.plaza - Y.court)) / STEPS, { worn: 0.02, stuff: { ...STONE, colour: 0xb3a894, wear: 0.6 } }); // prettier-ignore
    if (x < 47) continue;
    field(mason, [x + run, za, east, zb], Y.court, SETTS);
  }
  for (const z of [pz1 - 0.4, -pz1]) box(px - 3.4, px + 0.1, z, z + 0.4, Y.court - 0.4, Y.plaza + 0.012);
  field(mason, [px - 3.1 + run, pz1, east, -pz1], Y.court, SETTS);
  for (const [x0, z0, x1, z1] of planters) {
    field(mason, [x1, z0, east, z1], Y.court, SETTS);
    // a wall of slabs round earth
    for (const [xa, xb, za, zb] of [[x0, x0 + 0.4, z0, z1], [x1 - 0.4, x1, z0, z1], [x0, x1, z0, z0 + 0.4], [x0, x1, z1 - 0.4, z1]]) // prettier-ignore
      box(xa, xb, za, zb, Y.court - 0.4, Y.plaza + 0.62, { stuff: { ...STONE, wear: 0.55 } });
    box(x0 + 0.3, x1 - 0.3, z0 + 0.3, z1 - 0.3, Y.court, Y.plaza + 0.5, {
      stuff: { surface: 'soil', colour: 0x5e5038, wear: 0.5 },
      worn: 0,
    });
  }
  // a low kerb where it ends over the bank
  box(east, east + 0.4, north, south, Y.court - 1.6, Y.court + 0.42, { stuff: { ...STONE, wear: 0.6 } });
  box(9, 47, north - 0.4, north, Y.plaza - 1.6, Y.plaza + 0.3, { stuff: { ...STONE, wear: 0.6 } });
  const made = bowlFountain(faces, { at: [fountain.x, Y.court, fountain.z], radius: fountain.radius });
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
    y: AT.y + Y.plaza + 0.5,
  }));
