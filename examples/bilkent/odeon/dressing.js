/**
 * What stands and hangs about the Odeon on a day of rehearsal: the orchestra's chairs and stands on the stage, cases and loudspeakers of who sets it up, the banners on the walls beside it, the
 * windows for tickets, benches, lamps, and who lives there: swallows under its loggias and its cats.
 * @module
 */
import { OPEN_SKY, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { crescentPrint, sealPrint } from 'roamwright/geometry/towns/flag-prints.js';
import { layPrint } from 'roamwright/geometry/towns/printed-face.js';
import { AT, COURT, HOUSE, LEVELS } from './figures.js';

const SIDES = [1, -1],
  EAST = Math.PI / 2,
  WEST = -EAST,
  BLACK = 0x1b1c1e,
  { stage, plaza, court, loggia } = LEVELS;

/** Whence the orchestra is led, `[x, z]` in the Odeon's frame, and the arcs of chairs round it: how far off, how many, and how far to each side, radians. */
const LEADS = [-7.6, 0],
  ARCS = [[3, 6, 1.15], [4.8, 9, 1.12], [6.6, 12, 1.08], [8.4, 13, 1]]; // prettier-ignore

/** The orchestra's chairs, `[x, z, yaw]` in the Odeon's frame, from the first arc outwards: each looks to who leads. */
export const ORCHESTRA = ARCS.flatMap(([far, count, half]) =>
  Array.from({ length: count }, (_, i) => {
    const angle = -half + (2 * half * i) / (count - 1);
    return [LEADS[0] + Math.cos(angle) * far, LEADS[1] + Math.sin(angle) * far, Math.atan2(-Math.cos(angle), -Math.sin(angle))];
  }),
);
const NOTES = 0.62; // metres before a chair that its stand is

// a ray `turn` from upright, `half` as wide, between two shares of the seal's radius
const fan = (turn, half, [near, far]) => [[near, half], [far, half], [far, -half], [near, -half]].map(([reach, off]) => [Math.sin(turn) * reach + Math.cos(turn) * off, Math.cos(turn) * reach - Math.sin(turn) * off]); // prettier-ignore

const RED = 0xc8102e,
  BLUE = 0x20408c,
  WHITE = 0xf4f2ee,
  BANNER = { wide: 5, high: 6.6, foot: 7.12, off: 0.52 }, // from the edge of the wall down over its square openings; `off` that wall's middle, clear of its cap
  // the seal white, its name round it in blue, and in its middle rays over a red band and waves under it
  RAYS = Array.from({ length: 7 }, (_, i) => ({ colour: 0x2a3550, points: fan((i - 3) * 0.24, 0.05, [0.16, 0.52]) })),
  BADGE = [
    ...RAYS,
    { colour: RED, points: [[-0.46, -0.02], [0.46, -0.02], [0.42, 0.2], [-0.42, 0.2]] }, // prettier-ignore
    ...[-0.16, -0.3].map((y, i) => ({ colour: BLUE, points: [[-0.4 + i * 0.1, y], [0.4 - i * 0.1, y], [0.4 - i * 0.08, y + 0.08], [-0.4 + i * 0.08, y + 0.08]] })), // prettier-ignore
  ],
  SEAL = {
    upper: 0xb5202e,
    lower: BLUE,
    seal: WHITE,
    slant: 0.24,
    size: 0.66,
    at: 0.6,
    around: ['İHSAN DOĞRAMACI', 'BİLKENT ÜNİVERSİTESİ'],
    ink: 0x3a4a78,
    badge: BADGE,
  };

// The banner of the university by the stage and that of the country beyond, on the northern wall (the southern is bare in the pictures), their lower ends a little out from the wall.
function hangBanners({ faces }) {
  const { wide, high, foot, off } = BANNER,
    size = { wide, high };
  for (const [z, print] of [
    [-19.4, sealPrint({ ...size, ...SEAL })],
    [-26.2, crescentPrint({ ...size, ground: RED, ink: WHITE })],
  ]) {
    faces.place(wallFrame([HOUSE.screen.x - off, z - 1], [HOUSE.screen.x - off, z + 1], 0).frame, OPEN_SKY);
    layPrint(faces, print, {
      ...size,
      ...{ cloth: true, wear: 0.12, layer: 0.008 },
      at: (x, y) => [1 + x, foot + y, 0.02 + 0.09 * (1 - y / high)],
    });
  }
}

/** The windows at which tickets are sold, in the front of the southern tower (no picture shows any: a guess). */
const TICKETS = { x: HOUSE.tower.x1, z: 12.45, open: [1, 0.45, 0] };

// `[x, z, yaw, size]` of the cases on the stage and beside it.
const CASES = [[3.5, 9.5, EAST, [1.1, 0.6, 0.72]], [3.6, -9.4, EAST, [1.2, 0.6, 0.9]], [2.3, -9.7, 0.1, [0.8, 0.6, 0.6]]]; // prettier-ignore

/**
 * Sets the stage: who plays sits there in the evening.
 *
 * @param {ReturnType<import('./mason.js').createMason>} mason What it is laid into, under the roof.
 */
export function dressStage({ stand }) {
  const on = { y: stage };
  ORCHESTRA.forEach(([x, z, yaw], i) => {
    const [sx, sz] = [Math.sin(yaw), Math.cos(yaw)];
    stand({ ...on, kind: 'foldingSeat', x, z, yaw, colour: BLACK, frame: 0x2a2c2f, room: [0.44, 0.44], high: 0.85 });
    if (i % 2 === 0 || i < 6) stand({ ...on, kind: 'musicStand', x: x + sx * NOTES, z: z + sz * NOTES, yaw: yaw + Math.PI, up: 0.72, colour: 0xa9894d, desk: 0x8c6a3a }); // prettier-ignore
  });
  stand({ ...on, kind: 'musicStand', x: LEADS[0] + 0.55, z: 0, yaw: WEST, up: 0.98 });
  for (const [x, z, yaw, size] of CASES)
    stand({ ...on, kind: 'flightCase', x, z, yaw, size, room: size.slice(0, 2), high: size[2] + 0.15 });
  for (const side of SIDES) {
    stand({ ...on, kind: 'speaker', x: -5.6, z: 8.5 * side, yaw: WEST + 0.35 * side, up: 1.75, wide: 0.42, room: [0.7, 0.7], high: 2 });
    stand({ ...on, kind: 'stageMonitor', x: -8.9, z: 4.4 * side, yaw: EAST + 0.4 * side, room: [0.6, 0.44], high: 0.35 });
  }
  stand({ ...on, kind: 'coil', x: 1.2, z: -10, colour: BLACK, radius: 0.24, thick: 0.02, turns: 3 });
}

/**
 * What stands and hangs elsewhere.
 *
 * @param {ReturnType<import('./mason.js').createMason>} mason What it is laid into.
 */
export function dressOdeon(mason) {
  const { stand } = mason;
  hangBanners(mason);
  stand({ kind: 'ticketWindow', x: TICKETS.x, y: plaza, z: TICKETS.z, yaw: EAST, open: TICKETS.open, name: 'GİŞE' });
  for (const [x0, z0, , z1] of COURT.planters)
    for (const share of [0.27, 0.73])
      stand({ kind: 'bench', x: x0 - 0.42, y: plaza, z: z0 + (z1 - z0) * share, yaw: EAST, room: [1.9, 0.56], high: 0.8 });
  for (const side of SIDES) {
    for (const z of [6.4, 14.1])
      stand({ kind: 'floodlight', x: 23, y: plaza, z: z * side, yaw: WEST, wide: 0.42, room: [0.44, 0.3], high: 0.4 });
    for (const [z, y] of [[18.6, plaza + 0.45], [24.1, plaza + 0.45], [29.8, loggia], [35.4, loggia]]) stand({ kind: 'floodlight', x: 15.45, y, z: z * side, yaw: EAST, wide: 0.2 }); // prettier-ignore
  }
}

/** The colours of the flags that fly on the campus, by their kind among the engine's flags. */
export const FLAG_COLOURS = { crescent: [RED, WHITE], sealed: [SEAL.lower, SEAL.upper, WHITE] };

/** The flags on two of its poles, as `createFrontFlags` takes them. */
export const flags = () =>
  [
    [0, 'crescent'],
    [2, 'sealed'],
  ].map(([i, kind]) => {
    const { from, to, count, high } = COURT.poles,
      [x, z] = from.map((value, k) => value + ((to[k] - value) * i) / (count - 1));
    return {
      x: x + AT.x,
      y: AT.y + court + 0.02,
      z: z + AT.z,
      ax: 0,
      az: 1,
      lean: Math.PI / 2,
      long: high - 0.15,
      size: [1.6, 2.4],
      kind,
      colours: FLAG_COLOURS[kind],
    };
  });

/** Where its swallows hunt, in twos and threes, each a round of its own, as `createBirdFlock` is told each frame: round `x, y, z` of the campus, `wide` and `deep`. */
export const SWALLOWS = [
  [3, 40, 9, 24, 20, 5],
  [2, 34, 14, 6, 13, 4],
  [3, 46, 8, -8, 22, 4],
  [2, 40, 12, -32, 18, 6],
  [3, 40, 20, -14, 26, 4],
].map(([count, x, y, z, wide, deep]) => ({ count, x: AT.x + x, y: AT.y + y, z: AT.z + z, wide, deep }));

const home = ([x, z, yaw, rest, seconds]) => ({ x: x + AT.x, y: AT.y + plaza, z: z + AT.z, yaw, rest, seconds });
/** Its cats: one that sleeps by a planter and goes to the steps, one about the end of the front. */
export const CATS = [
  { kind: 'cat', coat: 0x4a4038, places: [[43.7, 26.2, 4.4, 'lie', 220], [41.6, 23.6, 5.2, 'sit', 70]].map(home) },
  { kind: 'cat', coat: 0xe3a35f, places: [[23.6, -26.6, 1.4, 'sit', 90], [25.4, -24.9, 0.6, 'lie', 260]].map(home) },
]; // prettier-ignore
