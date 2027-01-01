/**
 * The forecourt: setts in squares between pale bands, slabs at the ends, the steps down to the fountain, its planters.
 * @module
 */
import { bowlFountain } from 'roamwright/geometry/towns/bowl-fountain.js';
import { slotDrain } from 'roamwright/geometry/ground/drains.js';
import { AT, COURT, HOUSE, STONE, TRODDEN, LEVELS } from './figures.js';
import { rect } from './mason.js';
import { BIN_SCALE } from '../bins.js';

/** The granite quarters between the door and the fountain, framed by pale stone with two darker strips. */
export const COURT_PAVING = {
  pattern: 'quarters',
  panel: 1.9,
  band: 0.35,
  trim: 0.24,
  pale: 1.62,
  rosy: 0.38,
  trimLight: 0.43,
  sett: 0.095,
  joint: 0.006,
  dark: 0.64,
  relief: 0.004,
  spread: 0.5,
  hues: 0.28,
  moss: 0.65,
};

const SETTS = { surface: 'setts', seed: 4, colour: 0xaaa6a0, wear: 0.5 },
  SLABS = TRODDEN.yard,
  STEPS = 8,
  TREAD = 0.37,
  HAND = 0.86, // metres of a rail over their edges
  LONG = 8; // metres of one face, or its light and its haze would be told at its far corners alone

function field({ floor }, [x0, z0, x1, z1], y, stuff, along) {
  const [across, down] = [Math.ceil((x1 - x0) / LONG), Math.ceil((z1 - z0) / LONG)],
    at = (a, b, i, many) => a + ((b - a) * i) / many;
  for (let i = 0; i < across; i++)
    for (let k = 0; k < down; k++) floor(rect(at(x0, x1, i, across), at(z0, z1, k, down), at(x0, x1, i + 1, across), at(z0, z1, k + 1, down)), y, stuff, along); // prettier-ignore
}

// The covers lie in the paving. The run past the last riser turns just clear of the stone cheek.
function southYard(mason) {
  const [west, north, east, south] = COURT.southYard,
    { steps, tread, top } = HOUSE.stair,
    run = (steps - 1) * tread,
    x = top.x + run + 0.4,
    z = HOUSE.loggia.open - 0.65,
    end = top.z + run,
    half = 0.16,
    cover = { transverse: true, width: 2 * half, colour: 0xb4b9bf },
    [long] = slotDrain(
      [
        [x, z - half],
        [x, end],
      ],
      cover,
    ),
    [short] = slotDrain(
      [
        [x + half, z],
        [east, z],
      ],
      cover,
    ),
    y = LEVELS.plaza;
  field(mason, [west, north, east, z - half], y, SLABS);
  field(mason, [west, z - half, x - half, end], y, SLABS);
  field(mason, [x - half, z - half, x + half, end], y, long, ([a, b]) => [a - x, b - (z - half)]);
  field(mason, [x + half, z - half, east, z + half], y, short, ([a, b]) => [z - b, a - (x + half)]);
  field(mason, [x + half, z + half, east, end], y, SLABS);
  field(mason, [west, end, east, south], y, SLABS);
}

// Where a bin stands, `[x, z]`.
const BINS = [[23.4, 9.2], [33.5, -61.5], [43.4, 28.4], [43.4, -36.2]]; // prettier-ignore
/**
 * @param {ReturnType<import('./mason.js').createMason>} mason What it is built into.
 * @returns {object[]} The fountain's sheets of water in the campus's own metres, as `createBasinWater` takes them.
 */
export function buildForecourt(mason) {
  const { box, faces, rail, solids, stand } = mason,
    { setts, slabs, fountain, planters, poles, east, north, south } = COURT;
  for (const part of setts) field(mason, part, LEVELS.plaza, SETTS);
  for (const part of slabs) field(mason, part, LEVELS.plaza, SLABS);
  southYard(mason);
  flowerBox(mason);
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
      box(x - (i ? 0.3 : 0) + i * TREAD, x + (i + 1) * TREAD, za, zb, LEVELS.court - 0.4, LEVELS.plaza - (i * (LEVELS.plaza - LEVELS.court)) / STEPS, { worn: 0.02, stuff: TRODDEN.steps }); // prettier-ignore
    // a rail to each hand, on the steps
    for (const z of [za + 0.12, zb - 0.12])
      rail({ line: [[x + 0.1, LEVELS.plaza + HAND, z], [x + run - TREAD, LEVELS.court + (LEVELS.plaza - LEVELS.court) / STEPS + HAND, z]], high: HAND, floorAt: at => LEVELS.plaza - (Math.max(0, Math.floor((at - x) / TREAD)) * (LEVELS.plaza - LEVELS.court)) / STEPS }); // prettier-ignore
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
    stand({ kind: 'flagpole', x, y: LEVELS.court, z, up: poles.high, colour: 0x8b9094 });
  }
  for (const [x, z] of BINS)
    stand({
      kind: 'boxBin',
      scale: BIN_SCALE,
      x,
      y: LEVELS.plaza,
      z,
      yaw: Math.PI / 2,
      room: [0.7 * BIN_SCALE, 0.36 * BIN_SCALE],
      high: 0.98 * BIN_SCALE,
    });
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

// A low box of stone, open above, with earth in it.
function flowerBox({ box }) {
  const { box: [x0, z0, x1, z1], high, wall, stuff } = COURT.flowers, // prettier-ignore
    up = [LEVELS.plaza - 0.4, LEVELS.plaza + high];
  box(x1 - wall, x1, z0, z1, ...up, { stuff });
  for (const z of [z0, z1 - wall]) box(x0, x1 - wall, z, z + wall, ...up, { stuff });
  box(x0, x1 - wall, z0 + wall, z1 - wall, LEVELS.plaza - 0.4, LEVELS.plaza + high - 0.08, { stuff: { surface: 'soil', colour: 0x5e5038, wear: 0.5 }, worn: 0 }); // prettier-ignore
}

/** @returns {object[]} The flowers in that box, for `createFlowerBeds`: marigolds, by their colour in the photograph. */
export function flowerBoxes() {
  const { box: [x0, z0, x1, z1], high, wall } = COURT.flowers, // prettier-ignore
    y = AT.y + LEVELS.plaza + high - 0.08;
  return [{ points: rect(x0 + 0.2 + AT.x, z0 + wall + 0.05 + AT.z, x1 - wall - 0.05 + AT.x, z1 - wall - 0.05 + AT.z), groundAt: () => y, blossoms: [0xe3b21f, 0xd99a1c, 0xeac445], apart: 0.2, high: 0.24, head: 0.034, layers: 3, seed: 13 }]; // prettier-ignore
}

/** @returns {{ points: number[][], y: number }[]} The planters' earth, in the campus's metres. */
export const planted = () =>
  COURT.planters.map(([x0, z0, x1, z1]) => ({
    points: rect(x0 + 0.4 + AT.x, z0 + 0.4 + AT.z, x1 - 0.4 + AT.x, z1 - 0.4 + AT.z),
    y: AT.y + LEVELS.plaza + 0.5,
  }));
