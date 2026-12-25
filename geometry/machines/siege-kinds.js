/**
 * The engines of a siege: a trebuchet, a mangonel and a great bow, each wound, laid and let go; a tower that lets its bridge down on a wall; a ram on its
 * chains. Rows of `MACHINES` (machine-kinds.js), in a module of their own for a page that has no others. Worker-safe.
 *
 * @level whole
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { WOUND, looses, opens, strikes } from '../../motion/machines/machine-work.js';
import { flies, shows, slides, sways, swings, ties, tips, winds } from '../../motion/machines/part-moves.js';
import { wheel } from '../vehicles/cart-wheel.js';
import { deck } from './gate-parts.js';
import { counterweight, drum, rope, trestles } from './gear-parts.js';
import {
  assaultTower,
  bowArm,
  bowSlide,
  bowStand,
  bowStock,
  mangonelFrame,
  ramHouse,
  ramLog,
  shot,
  sling,
  throwingArm,
  trebuchetFrame,
} from './siege-parts.js';

const RESTS = 1.32, // radians a trebuchet's arm stands up when it is let go
  TIP_LOW = 0.9; // metres over the ground that its tip is wound down to
// How far the arm is raised; it stands on its axle, whose joint is as wide as the arm is long and as deep as the axle is high.
const armOf = ({ drawn }, { high, wide }) => lerp(RESTS, -Math.asin(clamp((high - TIP_LOW) / wide, 0, 1)), drawn);
// Where the sling points, as the arm's tip sees it: laid ahead under the engine, dragged round behind the arm and over it, then hanging.
const LAID = -2.93,
  HANGS = -Math.PI / 2,
  LETS_GO = 1.9;
const slingOf = ({ drawn, held, flown }) => {
  if (held) return lerp(HANGS, LAID, sstep(0.7, 1, drawn));
  return flown < 0 ? lerp(LETS_GO, LAID, drawn) : lerp(LETS_GO, HANGS + Math.PI * 2, sstep(0, 0.9, flown));
};
const isLaid = ({ laid }) => laid,
  isHeld = ({ held }) => held,
  BOW_BENDS = 0.5; // radians a bow's arms are drawn back, from where they stand

/** By name, each wound, laid and let go, let down on a wall or swung against a gate. @type {Object<string, import('./machine-kinds.js').MachineKind>} */
export const SIEGE = {
  trebuchet: {
    title: 'Trebuchet',
    also: ['siege', 'catapult', 'engine'],
    recipe: {
      frame: { part: trebuchetFrame },
      arm: { part: throwingArm, on: 'frame.axle', short: 2.42 },
      weight: { part: counterweight, on: 'arm.butt', wide: 2.2, high: 1.8, deep: 1.8, wood: 0x45382a },
      sling: { part: sling, on: 'arm.tip' },
      stone: { part: shot, on: 'sling.pouch' },
      winch: { part: trestles, on: 'frame.winch' },
      drum: { part: drum, on: 'winch.drum' },
      winding: { part: rope, on: 'winch.rope', joins: 'arm.tip', thick: 0.04 },
      flying: { part: shot, on: 'frame.shot' },
    },
    moves: {
      arm: tips(armOf),
      weight: tips((state, place) => -armOf(state, place)),
      sling: tips((state, place) => slingOf(state) - armOf(state, place)),
      stone: shows(isLaid),
      drum: winds(),
      winding: ties(isHeld),
      flying: flies({ pace: 34, gone: 6 }),
    },
    stands: WOUND,
    works: looses(),
  },
  mangonel: {
    title: 'Mangonel',
    also: ['siege', 'catapult', 'onager', 'engine'],
    recipe: {
      frame: { part: mangonelFrame },
      arm: { part: throwingArm, on: 'frame.skein', cup: true },
      stone: { part: shot, on: 'arm.cup', size: 0.36 },
      winch: { part: trestles, on: 'frame.winch', wide: 1.5, high: 0.42 },
      drum: { part: drum, on: 'winch.drum', thick: 0.2, reach: 0.5 },
      winding: { part: rope, on: 'winch.rope', joins: 'arm.tip', thick: 0.035 },
      flying: { part: shot, on: 'frame.shot', size: 0.36 },
    },
    moves: {
      arm: tips(({ drawn }) => lerp(2.12, 0.12, drawn)),
      stone: shows(isLaid),
      drum: winds(),
      winding: ties(isHeld),
      flying: flies({ pace: 24 }),
    },
    stands: WOUND,
    works: looses({ winds: 9, throws: 0.28, rope: 3 }),
  },
  ballista: {
    title: 'Great bow',
    also: ['siege', 'ballista', 'scorpion', 'arbalest', 'engine'],
    recipe: {
      stand: { part: bowStand },
      stock: { part: bowStock, on: 'stand.top' },
      arms: { part: bowArm, on: 'stock.arms' },
      slide: { part: bowSlide, on: 'stock.string' },
      string: { part: rope, on: 'arms.tip', joins: 'slide.string', thick: 0.036, rope: 0xd8c496 },
      bolt: { part: shot, on: 'slide.shot', of: 'bolt' },
      drum: { part: drum, on: 'stock.winch', thick: 0.16, crank: true, reach: 0.34 },
      winding: { part: rope, on: 'slide.ring', joins: 'drum.rim', thick: 0.03 },
      flying: { part: shot, on: 'stock.shot', of: 'bolt' },
    },
    moves: {
      arms: swings(({ drawn }) => -0.36 - BOW_BENDS * drawn),
      slide: slides(({ drawn }, { wide }) => Math.max(0, drawn) * wide),
      string: 'ties',
      bolt: shows(isLaid),
      drum: winds(),
      winding: ties(isHeld),
      flying: flies({ pace: 60, gone: 3 }),
    },
    stands: WOUND,
    works: looses({ winds: 7, waits: 4, throws: 0.12, rest: 4, rope: 1 }),
  },
  siegeTower: {
    title: 'Siege tower',
    also: ['siege', 'belfry', 'engine'],
    recipe: {
      tower: { part: assaultTower },
      wheels: { part: wheel, on: 'tower.ends', spokes: 0, thick: 0.24, wood: 0x45382a },
      bridge: { part: deck, on: 'tower.bridge', long: 2.6, thick: 0.18, wood: 0x5c4a36 },
      ropes: { part: rope, on: 'tower.eyes', joins: 'bridge.corners' },
    },
    moves: { wheels: 'rolls', bridge: tips({ from: 1.55, to: 0 }), ropes: 'ties' },
    stands: { open: 0 },
    works: opens({ every: 60, stays: 25, takes: 5 }),
  },
  ram: {
    title: 'Ram',
    also: ['siege', 'battering ram', 'engine'],
    recipe: {
      house: { part: ramHouse },
      wheels: { part: wheel, on: 'house.ends', spokes: 0, thick: 0.2, wood: 0x7a5e40 },
      log: { part: ramLog, on: 'house.log' },
      chains: { part: rope, on: 'house.hooks', joins: 'log.eyes', links: true, thick: 0.04 },
    },
    moves: { wheels: 'rolls', log: sways({ long: 1.4 }), chains: 'ties' },
    stands: {},
    works: strikes(),
  },
};
