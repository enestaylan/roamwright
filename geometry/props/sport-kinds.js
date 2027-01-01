/**
 * The recipes of a sports hall and its changing rooms: courts, hoops, nets, wall bars, weights, a running belt, balls, the points of a game, lockers, benches, showers.
 *
 * @level whole
 * @module
 */
import { bowlingBall } from './ball-return.js';
import { ballRack, playBall } from './ball-parts.js';
import { courtLines } from './court-lines.js';
import { pedalBike, pileOfMats, pullTower, wallMirror, wonCup } from './gym-parts.js';
import { stackMachine, strideTrainer } from './gym-machines.js';
import { ballHoop, courtNet, playTable, pressBench, runningBelt, wallBars, weightRack } from './sport-parts.js';
import { pointsBoard } from './telling-parts.js';
import { changingBench, lockerRoom, lockers, shoeRack, showerRow, tapRow } from './washroom-parts.js';

const rackSize = ({ across = 5, down = 3, ball = 0.24, caged = false, wheels = true }) => ({
  wide: across * ball * 1.08 + 0.1,
  deep: Math.max(ball, (caged ? ball + 0.028 : ball * 0.84) + (wheels ? 0.08 : 0.028)),
  high: ball * 1.45 * down + 0.15,
});

/**
 * The recipes of a sports hall and its changing rooms, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, hangs?: boolean, recipe: object }>}
 */
export const SPORT = {
  courtLines: { title: 'Lines of a playing court', bars: false, recipe: { lines: { part: courtLines } } },
  wallHoop: {
    takesRoom: ({ reach = 1.2, high = 3.05, board = 1.8, tall, ring = 0.225 }) => ({
      wide: Math.max(board, 2 * ring),
      deep: reach + 0.16 + 2 * ring,
      high: high - 0.15 + (tall ?? 0.583 * board),
      back: 0,
    }),
    title: 'Basketball hoop on a wall',
    hangs: true,
    bars: false,
    recipe: { hoop: { part: ballHoop } },
  },
  postHoop: {
    takesRoom: ({ reach = 1.8, high = 1.05 }) => ({ wide: 1.8, deep: reach + 0.1, high: high + 2.9, back: 0.07 }),
    title: 'Basketball hoop on a post',
    recipe: { hoop: { part: ballHoop, held: 'post' } },
  },
  volleyballNet: {
    takesRoom: ({ wide = 9.5, high = 2.43 }) => ({ wide: wide + 0.3, deep: 0.3, high }),
    title: 'Volleyball net',
    recipe: { net: { part: courtNet } },
  },
  // hung from a ceiling or a wire down to the floor, beside a pitch, a table or a range
  ballNet: {
    takesRoom: ({ wide = 9, high = 3.6 }) => ({ wide, deep: 0.06, high }),
    title: 'Net that keeps balls in',
    usual: { wide: 9, high: 3.6, deep: 12, mesh: 0.12, tape: 0, broad: 0, cord: 0xe6e3d9 },
    recipe: { net: { part: courtNet } },
  },
  tennisNet: {
    takesRoom: ({ wide = 12.8, high = 1.07 }) => ({ wide: wide + 0.3, deep: 0.3, high }),
    title: 'Tennis net',
    usual: { wide: 12.8, high: 1.07, deep: 1, sag: 0.155, mesh: 0.09 },
    recipe: { net: { part: courtNet } },
  },
  playBall: {
    takesRoom: ({ wide = 0.24 }) => ({ wide: wide * 1.05, deep: wide * 1.05, high: wide }),
    title: 'Ball',
    bars: false,
    recipe: { ball: { part: playBall } },
  },
  ballRack: {
    takesRoom: rackSize,
    title: 'Rack of balls',
    recipe: { rack: { part: ballRack } },
  },
  bowlingRack: {
    takesRoom: rackSize,
    title: 'Shelves of bowling balls',
    usual: { ball: 0.216, wheels: false },
    recipe: { rack: { part: ballRack, balls: [] }, stock: { part: bowlingBall, on: 'rack.cradles' } },
  },
  pointsBoard: {
    takesRoom: ({ wide = 2.4, high = 1.1, deep = 0.1 }) => ({ wide, deep: deep + 0.01, high, back: 0 }),
    title: 'Board with the points of a game',
    hangs: true,
    bars: false,
    recipe: { board: { part: pointsBoard } },
  },
  wallBars: {
    takesRoom: ({ bays = 3, each = 0.9, deep = 0.13, high = 2.6 }) => ({ wide: bays * each + 0.05, deep: deep + 0.05, high, back: 0 }),
    title: 'Wall bars',
    recipe: { bars: { part: wallBars } },
  },
  tableTennis: {
    takesRoom: ({ wide = 2.74, deep = 1.52, high = 0.76 }) => ({ wide, deep: deep + 0.32, high }),
    title: 'Table for table tennis',
    recipe: { table: { part: playTable } },
  },
  weightRack: {
    takesRoom: ({ wide = 2.1, deep = 0.55, high = 1.1 }) => ({ wide, deep: deep + 0.1, high, back: deep / 2 }),
    title: 'Rack of weights',
    recipe: { rack: { part: weightRack } },
  },
  pressBench: {
    takesRoom: ({ wide = 0.3, long = 1.25, high = 0.44, forks = 1.02 }) => ({
      wide: forks ? 2.2 : Math.max(wide, 0.6),
      deep: forks ? long + 0.28 : long,
      high: Math.max(high, forks),
      back: long / 2 + (forks ? 0.27 : 0),
    }),
    title: 'Bench with a bar of weights',
    recipe: { bench: { part: pressBench } },
  },
  runningBelt: {
    takesRoom: ({ wide = 0.82, deep = 1.75, high = 1.4 }) => ({ wide, deep: deep + 0.18, high }),
    title: 'Running belt',
    recipe: { belt: { part: runningBelt } },
  },
  lockers: {
    takesRoom: lockerRoom,
    title: 'Lockers',
    recipe: { lockers: { part: lockers } },
  },
  changingBench: {
    // one with pegs to both sides stands about its own middle, one for a wall with its back to it
    takesRoom: ({ wide = 2, deep = 0.38, high = 0.44, pegs = 1.65, sides = 1 }) => ({
      ...{ wide, high: Math.max(high, pegs && pegs + 0.06) },
      ...(sides === 2 ? { deep: 2 * deep + 0.06 } : { deep, back: 0 }),
    }),
    title: 'Changing bench under pegs',
    recipe: { bench: { part: changingBench } },
  },
  showerRow: {
    takesRoom: ({ showers = 4, each = 0.95, deep = 1, high = 2 }) => ({ wide: showers * each + 0.06, deep, high, back: 0 }),
    title: 'Row of showers',
    bars: false,
    recipe: { showers: { part: showerRow } },
  },
  tapRow: {
    takesRoom: ({ taps = 4, each = 0.75, deep = 0.42, high = 0.95, stools }) => ({
      wide: taps * each,
      deep: deep + (stools ? 0.6 : 0.15),
      high,
      back: 0,
    }),
    title: 'Row of taps',
    recipe: { taps: { part: tapRow } },
  },
  shoeRack: {
    takesRoom: ({ across = 6, each = 0.25, down = 4, tall = 0.19, deep = 0.32 }) => ({
      wide: across * each + 0.04,
      deep,
      high: down * tall + 0.1,
      back: 0,
    }),
    title: 'Shoe rack',
    recipe: { rack: { part: shoeRack } },
  },
  pedalBike: {
    takesRoom: ({ wide = 0.5, long = 1.15, high = 1.42 }) => ({ wide, deep: long, high }),
    title: 'Exercise bicycle',
    recipe: { bike: { part: pedalBike } },
  },
  pullTower: {
    takesRoom: ({ wide = 0.72, bar = 1.1, deep = 1.15, high = 2.2 }) => ({ wide: Math.max(wide, bar), deep, high, back: deep / 2 }),
    title: 'Tower with a cable to pull',
    recipe: { tower: { part: pullTower } },
  },
  stackMachine: {
    takesRoom: ({ wide = 1.35, deep = 1.35, high = 1.65, lean = 0.22, arms = 'push' }) => {
      const back = Math.max(deep / 2, deep * 0.16 + 0.15 + Math.sin(lean) * 0.72);
      return { wide, deep: back + Math.max(deep / 2, (arms === 'legs' ? 0.68 : 0.39) - deep * 0.16), high, back };
    },
    title: 'Machine with a stack of weights',
    recipe: { machine: { part: stackMachine } },
  },
  strideTrainer: {
    takesRoom: ({ wide = 0.62, long = 1.85, high = 1.62 }) => ({ wide, deep: long, high }),
    title: 'Cross trainer',
    recipe: { trainer: { part: strideTrainer } },
  },
  matPile: {
    takesRoom: ({ wide = 1.8, deep = 0.62, many = 6, thick = 0.05 }) => ({ wide: wide + 0.06, deep: deep + 0.06, high: many * thick }),
    title: 'Pile of mats',
    recipe: { mats: { part: pileOfMats } },
  },
  layMat: {
    takesRoom: ({ wide = 0.62, deep = 1.8, thick = 0.012 }) => ({ wide, deep, high: thick }),
    title: 'Mat laid out',
    bars: false,
    usual: { wide: 0.62, deep: 1.8, thick: 0.012, many: 1, stray: 0 },
    recipe: { mat: { part: pileOfMats } },
  },
  wallMirror: {
    takesRoom: ({ wide = 3, high = 2 }) => ({ wide, deep: 0.03, high, back: 0 }),
    title: 'Mirror along a wall',
    bars: false,
    recipe: { mirror: { part: wallMirror } },
  },
  wonCup: {
    takesRoom: ({ high = 0.32, wide = 0.42 }) => ({ wide: high * wide * 1.5, deep: high * wide, high }),
    title: 'Cup that was won',
    recipe: { cup: { part: wonCup } },
  },
};
