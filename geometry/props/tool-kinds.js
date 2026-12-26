/**
 * The engine's tools and weapons and whatever else a hand holds, each a recipe of parts (tool-parts.js, held-parts.js) and how it is
 * carried; and the calls that build one: one of these, or a world's own (`defineKind('tool', name, row)`, runtime/kinds/kinds.js).
 *
 * ```js
 * const into = new GeometryBuilder();
 * buildTool(into, 'hammer', { wood: 0x3f6fae, head: { size: 1.4 } });
 * const hammer = into.build();
 * ```
 *
 * @level whole
 * @need a tool or a weapon, as it is or with a part changed
 * @module
 */
import { Matrix4 } from 'three';
import { kindOf } from '../../runtime/kinds/kinds.js';
import { assemble } from '../builder/assemble.js';
import { arrowHead, fletching } from './arrow-parts.js';
import { fiddle, fiddleBow } from './fiddle-parts.js';
import { closedBook, coiledLine, cupTray, grapnelHooks, pipeBowl, starPoints, tankard } from './held-parts.js';
import {
  BLADE_LINES,
  beardedBit,
  blade,
  bowStave,
  collar,
  crossHead,
  crossbowProd,
  flangedHead,
  forgedBlade,
  haft,
  hilt,
  leafHead,
  pennon,
  pole,
  scabbard,
} from './tool-parts.js';
import { WORK_TOOLS } from './work-tools.js';

/**
 * How a tool is carried and used.
 *
 * @typedef {object} ToolHold
 * @property {number} [r] Half the thickness of its grip, metres: the hand closes on that.
 * @property {'hip' | 'belt' | 'back'} [stow] Where it is worn until it is drawn: at the left hip, in a sheath at each side of the belt, across the
 *   back. A tool without one stays in the hand.
 * @property {boolean} [both] One in each hand. @property {boolean} [left] In the left hand. @property {boolean} [flat] On the open palm.
 * @property {boolean} [bow] An archer's (figure-bow.js). @property {boolean} [bare] Carried bare: never put away, and nothing to put it in.
 * @property {boolean} [sling] Slung on the arm when the hands are needed. @property {boolean} [up] Kept upright however the hand turns.
 * @property {boolean} [plant] Its foot rests on the ground. @property {boolean} [level] Kept level.
 * @property {number[]} [rest] The arm at rest with it: raised, bent, turned; radians.
 * @property {number} [supportGrip] Where the other hand takes it, metres from the first.
 * @property {number[]} [lies] Where it lies across the back, if not as a sword does: `[x, y, out, dx, dy, dz over a cloak, dz over bare cloth]`,
 *   the grip's middle and the way it runs. @property {number} [turned] How far it is turned about its length there, radians.
 * @property {number[]} [loops] Of the harness it lies in on the back: how far along it each loop is, metres. @property {number} [hide] Their colour.
 * @property {{ from: number, to: number, off: number, half: number }} [head] What of it a back must clear: along it, how far it stands out, and
 *   half its breadth.
 * @property {number} [reach] In a fight: how far past the hand it strikes, metres. A blade's is its own length. 0.6 where it is not told.
 * @property {string[] | ((strike: number, seed: number) => string)} [cuts] The cuts it is swung in, by turns, of `DEFAULT_CUTS`
 *   (motion/fights/melee-cuts.js) or of the fights' own; or a function that chooses one.
 * @property {boolean} [heavy] Whether its blows drive a guard back: those of more than 1.15 m of reach do.
 * @property {boolean} [couched] Fought with as a spear is: held in both hands on guard, thrust, and warded off with its shaft.
 * @property {'arrow' | 'quarrel' | 'knife'} [shoots] What leaves it, or is thrown for it, when a scene shoots from who holds it.
 *
 * @typedef {object} ToolKind
 * @property {string} [title] What it is called, for a search and a caption.
 * @property {Object<string, { part: Function, on?: string }>} [recipe] Its parts (geometry/builder/assemble.js). In a scabbard only the part named `hilt`
 *   is seen.
 * @property {ToolHold} [hold] How it is carried.
 * @property {{ part: Function }} [sheath] What it is put into, at the hip or the belt: told how `long` and `wide` the `blade` is.
 */

/**
 * The row of a blade in a hilt: a sword, a knife, a great sword of stone.
 *
 * @param {string} title What it is called.
 * @param {object} own What the `blade` part is told (`long`, `wide`, `steel`, `line`), and of its hilt `guard`, `cup` and `hilt`, how far that
 *   reaches behind the hand.
 * @param {ToolHold} hold How it is carried. One worn at the hip has a scabbard, one at the belt a sheath, one on the back neither.
 * @returns {ToolKind} The row.
 */
export const bladeKind = (title, { guard, cup, hilt: long, ...own }, hold) => ({
  title,
  recipe: {
    hilt: { part: hilt, ...(guard !== undefined && { guard }), ...(cup && { cup }), ...(long && { long }) },
    blade: { part: blade, on: 'hilt.blade', ...own },
  },
  hold: { reach: own.long + 0.05, ...hold },
  ...(!hold.bare && SHEATHS[hold.stow] && { sheath: SHEATHS[hold.stow] }),
});
const SHEATHS = { hip: { part: scabbard }, belt: { part: scabbard, soft: true } };
// A blade forged along a curve, by its back's height over the hand.
const curved = (title, line, { guard = 0.09, ...hold } = {}) => ({
  title,
  recipe: { hilt: { part: hilt, guard }, blade: { part: forgedBlade, on: 'hilt.blade', line } },
  hold: { r: 0.013, stow: 'hip', reach: line.at(-1)[0] + 0.05, ...hold },
  ...(!hold.bare && { sheath: { part: scabbard, soft: hold.stow === 'belt', line } }),
});
// What a bow shoots, held at the middle of its shaft.
const dart = (title, { behind, ahead, thick, vanes, long, shape = 'broad' }) => ({
  title,
  recipe: {
    shaft: { part: haft, behind, ahead, seat: 0.004, rings: [[-1, thick / 2, thick / 2], [1, thick / 2, thick / 2]] }, // prettier-ignore
    head: { part: arrowHead, on: 'shaft.top', shape },
    fletching: { part: fletching, on: 'shaft.foot', vanes, long, shaft: thick, turn: vanes === 2 ? Math.PI / 2 : 0 }, // prettier-ignore
  },
  hold: { r: thick / 2, bare: true },
});
const ARROW = dart('Arrow', { behind: 0.42, ahead: 0.36, thick: 0.009, vanes: 3, long: 0.14 });
// A long shaft slung from the left hip to over the right shoulder.
const ALONG_BACK = [0.04, 1.25, 0, 0.31, 0.95, -0.02, -0.02];
const DULL_IRON = { color: 0x7d7a6c, of: 'plate' },
  DULL_STEEL = { color: 0x7f8286, of: 'plate' };
const HEWN = { cuts: ['overhead', 'diagonal', 'diagonal', 'flat'], heavy: true },
  THRUST = { couched: true, cuts: ['lunge', 'low', 'lunge', 'butt'] };
const STANDING = { sling: true, up: true, plant: true };

/**
 * The engine's own, by the name a look's `item`, a crowd's `gear` or a scene calls them.
 * @type {Object<string, ToolKind>}
 */
export const TOOLS = {
  sword: bladeKind('Sword', { long: 0.9, wide: 0.05, guard: 0.15 }, { r: 0.015, stow: 'hip' }),
  rapier: bladeKind(
    'Rapier',
    { long: 0.95, wide: 0.02, guard: 0.1, cup: true },
    { r: 0.013, stow: 'hip', reach: 1.05, cuts: ['thrust', 'thrust', 'diagonal', 'thrust', 'flat'] },
  ),
  daggers: bladeKind(
    'Pair of daggers',
    { long: 0.3, wide: 0.034, guard: 0.07 },
    { r: 0.012, stow: 'belt', both: true, reach: 0.38, cuts: ['thrust', 'diagonal', 'flat', 'thrust'], shoots: 'knife' },
  ),
  knife: bladeKind(
    'Knife',
    { long: 0.24, wide: 0.036, guard: 0.05 },
    { r: 0.012, stow: 'belt', reach: 0.32, cuts: ['diagonal', 'thrust', 'diagonal', 'flat'] },
  ),
  scimitars: bladeKind(
    'Pair of scimitars',
    { long: 0.74, wide: 0.056, guard: 0.09 },
    { r: 0.015, stow: 'belt', both: true, cuts: ['diagonal', 'flat', 'diagonal', 'thrust', 'flat'] },
  ),
  broadswords: bladeKind(
    'Pair of broadswords',
    { long: 0.88, wide: 0.062, guard: 0.17 },
    { r: 0.016, stow: 'belt', both: true, reach: 0.95, cuts: ['diagonal', 'overhead', 'flat', 'diagonal', 'thrust'] },
  ),
  stoneSword: bladeKind(
    'Stone sword',
    { long: 0.86, wide: 0.14, line: BLADE_LINES.knapped, steel: 0x77736a, guard: 0, hilt: 0.12 },
    { r: 0.015, stow: 'back' },
  ),
  shortsword: curved('Short sword', [
    [-0.004, 0.023, 0.046],
    [0.556, 0.021, 0.042],
    [0.696, 0.012, 0.003],
  ]),
  sabre: curved('Sabre', [
    [-0.004, 0.02, 0.038],
    [0.356, 0.045, 0.042],
    [0.636, 0.115, 0.046],
    [0.796, 0.19, 0.004],
  ]),
  hookSword: curved(
    'Hooked sword',
    [
      [-0.004, 0.02, 0.04],
      [0.436, 0.02, 0.05],
      [0.636, 0.06, 0.062],
      [0.721, 0.15, 0.048],
      [0.701, 0.235, 0.004],
    ],
    { bare: true },
  ), // no scabbard takes a hook
  tulwar: curved('Tulwar', [
    [-0.004, 0.02, 0.038],
    [0.296, 0.03, 0.05],
    [0.556, 0.1, 0.07],
    [0.776, 0.21, 0.004],
  ]),
  longKnife: curved(
    'Long knife',
    [
      [-0.004, 0.015, 0.03],
      [0.256, 0.019, 0.034],
      [0.386, 0.02, 0.003],
    ],
    { guard: 0.05, r: 0.012, stow: 'belt' },
  ),
  axe: {
    title: 'Axe',
    recipe: {
      haft: {
        part: haft,
        seat: 0.1,
        rings: [
          [-0.15, 0.004, 0.004],
          [-0.14, 0.016, 0.018],
          [0.3, 0.015, 0.017],
          [0.6, 0.016, 0.02],
          [0.62, 0.003, 0.003],
        ],
      },
      head: { part: beardedBit, on: 'haft.top', reach: 0.17, deep: 0.21 },
    },
    hold: { r: 0.016, stow: 'back', reach: 0.85, ...HEWN, lies: [-0.07, 1.02, -0.02, 0.22, 0.97, 0.1, 0.0] }, // thrust through the belt at the back, head up
  },
  greatAxe: {
    title: 'Two-edged axe',
    recipe: {
      haft: { part: pole, behind: 0.42, ahead: 0.66, wood: 0x4c3a2a },
      butt: { part: collar, on: 'haft.foot', round: true, wide: 0.05, high: 0.05, long: 0.06, steel: DULL_IRON },
      eye: { part: collar, on: 'haft.top', long: 0.11, steel: DULL_IRON },
      upper: { part: beardedBit, on: 'haft.top', reach: 0.2, deep: 0.3, turn: Math.PI, steel: DULL_IRON },
      lower: { part: beardedBit, on: 'haft.top', reach: 0.2, deep: 0.3, steel: DULL_IRON },
    },
    hold: { r: 0.013, stow: 'back', reach: 0.8, ...HEWN },
  },
  throwingAxe: {
    title: 'Throwing axe',
    recipe: {
      haft: { part: pole, behind: 0.12, ahead: 0.28, wood: 0x5a4431 },
      head: { part: beardedBit, on: 'haft.top', reach: 0.115, deep: 0.13, steel: DULL_STEEL },
    },
    hold: { r: 0.011, stow: 'belt', both: true, reach: 0.4, cuts: HEWN.cuts },
  },
  hatchet: {
    title: 'Hatchet',
    recipe: {
      haft: {
        part: haft,
        seat: 0.045,
        rings: [
          [-0.11, 0.01, 0.015],
          [0, 0.014, 0.017],
          [0.29, 0.01, 0.013],
        ],
      },
      head: {
        part: crossHead,
        on: 'haft.top',
        out: -0.026,
        sides: 4,
        rings: [
          [0, 0.011, 0.018],
          [0.064, 0.01, 0.031],
          [0.125, 0.003, 0.048, 'edge'],
        ],
      },
    },
    hold: { r: 0.016 },
  },
  mace: {
    title: 'Mace',
    recipe: {
      haft: {
        part: haft,
        seat: 0.03,
        rings: [
          [-0.12, 0.005, 0.005],
          [-0.1, 0.015, 0.015],
          [0.43, 0.017, 0.017],
          [0.5, 0.025, 0.025, 'iron'],
        ],
      },
      head: { part: flangedHead, on: 'haft.top', wide: 0.13 },
    },
    hold: { r: 0.017, stow: 'back', reach: 0.65, ...HEWN },
  },
  longMace: {
    title: 'Mace on a long haft',
    recipe: {
      haft: { part: pole, behind: 0.4, ahead: 0.62, wood: 0x4c3a2a },
      butt: { part: collar, on: 'haft.foot', round: true, wide: 0.05, high: 0.05, long: 0.06, steel: DULL_IRON },
      head: { part: flangedHead, on: 'haft.top', steel: DULL_IRON },
    },
    hold: { r: 0.013, stow: 'back', reach: 0.8, ...HEWN },
  },
  ...WORK_TOOLS,
  throwingStar: { title: 'Throwing star', recipe: { points: { part: starPoints } }, hold: { r: 0.009 } },
  grapnel: {
    title: 'Grapnel',
    recipe: { line: { part: coiledLine }, hooks: { part: grapnelHooks, on: 'line.end' } },
    hold: { r: 0.026 },
  },
  spear: {
    title: 'Spear',
    recipe: {
      haft: {
        part: haft,
        seat: 0.01,
        rings: [
          [-0.98, 0.005, 0.005],
          [-0.96, 0.014, 0.014],
          [0, 'grip', 'grip'],
          [1.1, 0.014, 0.014],
          [1.12, 0.017, 0.017, 'iron'],
          [1.17, 0.012, 0.012, 'iron'],
        ],
      },
      head: {
        part: blade,
        on: 'haft.top',
        long: 0.29,
        line: [
          [0, 0.004, 0.012],
          [0.06, 0.007, 0.038],
          [0.2, 0.004, 0.02],
          [0.29, 0.0005, 0.001],
        ],
      },
    },
    hold: { r: 0.017, reach: 1.48, ...THRUST, ...STANDING, rest: [-0.2, -1.05, 0] },
  },
  huntingSpear: {
    title: 'Hunting spear',
    recipe: {
      haft: { part: pole, behind: 0.85, ahead: 0.79, wood: 0x8a7452 },
      head: { part: leafHead, on: 'haft.top' },
    },
    hold: { r: 0.0135, reach: 1.1, ...THRUST, ...STANDING, rest: [-0.2, -1.05, 0], lies: ALONG_BACK },
  },
  // for a boar, or whatever else runs on up the shaft: a point as long as a sword's blade, and a bar under it that stops the beast
  boarSpear: {
    title: 'Boar spear',
    recipe: {
      haft: { part: pole, behind: 0.98, ahead: 0.88, wood: 0x4c3a2a },
      socket: { part: collar, on: 'haft.top', round: true, wide: 0.05, high: 0.05, long: 0.24, steel: DULL_IRON },
      bar: {
        part: crossHead,
        on: 'haft.top',
        out: -0.15,
        sides: 6,
        rings: [
          [0, 0.004, 0.004],
          [0.012, 0.012, 0.012],
          [0.15, 0.008, 0.009],
          [0.288, 0.012, 0.012],
          [0.3, 0.004, 0.004],
        ],
      },
      head: { part: leafHead, on: 'socket.top', long: 0.62, wide: 0.085, thick: 0.022 },
    },
    hold: { r: 0.016, reach: 1.7, ...THRUST, ...STANDING, rest: [-0.2, -1.05, 0], lies: ALONG_BACK },
  },
  lance: {
    title: 'Lance',
    recipe: {
      haft: { part: pole, behind: 0.9, ahead: 1.13, wood: 0x8a7452 },
      head: { part: leafHead, on: 'haft.top', long: 0.2, wide: 0.034 },
      pennon: { part: pennon, on: 'haft.top' },
    },
    hold: { r: 0.011, reach: 1.4, ...THRUST, ...STANDING, rest: [-0.2, -1.05, 0], lies: ALONG_BACK },
  },
  glaive: {
    title: 'Glaive',
    recipe: {
      haft: { part: pole, behind: 0.7, ahead: 0.72, wood: 0x4c3a2a },
      butt: { part: collar, on: 'haft.foot', round: true, wide: 0.05, high: 0.05, long: 0.06, steel: DULL_IRON },
      eye: { part: collar, on: 'haft.top', wide: 0.036, high: 0.055, long: 0.08, steel: DULL_IRON },
      head: {
        part: forgedBlade,
        on: 'haft.top',
        steel: DULL_IRON,
        line: [
          [0.02, 0.026, 0.05],
          [0.2, 0.04, 0.085],
          [0.38, 0.062, 0.1],
          [0.54, 0.1, 0.004],
        ],
      },
    },
    hold: { r: 0.013, reach: 1.2, ...THRUST, ...STANDING, rest: [-0.2, -1.05, 0] },
  },
  staff: {
    title: 'Staff',
    recipe: {
      haft: {
        part: haft,
        sides: 7,
        rings: [
          [-0.98, 0.006, 0.006],
          [-0.96, 0.014, 0.014],
          [-0.4, 0.019, 0.018],
          [0, 'grip', 'grip'],
          [0.45, 0.02, 0.019],
          [0.76, 0.021, 0.022],
          [0.82, 0.032, 0.03],
          [0.87, 0.027, 0.028],
          [0.89, 0.004, 0.004],
        ],
      },
    },
    hold: { r: 0.019, ...STANDING, rest: [-0.2, -1.05, 0] },
  },
  stick: {
    title: 'Stick',
    recipe: {
      haft: {
        part: haft,
        seat: 0,
        rings: [
          [-0.13, 0.004, 0.005],
          [-0.12, 0.013, 0.012],
          [0, 'grip', 'grip'],
          [0.21, 0.014, 0.0125],
          [0.24, 0.0165, 0.015],
          [0.27, 0.0125, 0.0135],
          [0.62, 0.012, 0.0105],
          [0.63, 0.003, 0.003],
        ],
      },
    },
    hold: { r: 0.0135 },
  },
  cane: {
    title: 'Cane',
    recipe: {
      haft: {
        part: haft,
        sides: 7,
        wood: 0x15151a, // ebony, and silver
        edge: 0xb9bcc4,
        rings: [
          [-0.8, 0.004, 0.004, 'edge'],
          [-0.785, 0.011, 0.011, 'edge'],
          [-0.76, 0.011, 0.011],
          [0, 'grip', 'grip'],
          [0.06, 'grip', 'grip'],
          [0.066, 0.022, 0.022, 'edge'],
          [0.09, 0.024, 0.024, 'edge'],
          [0.108, 0.014, 0.014, 'edge'],
          [0.112, 0.002, 0.002, 'edge'],
        ],
      },
    },
    hold: { r: 0.013, ...STANDING, rest: [-0.1, -0.55, 0] },
  },
  // in an archer's hand its string and arrow are bones of their own (figure-bow.js)
  bow: {
    title: 'Bow',
    recipe: { stave: { part: bowStave } },
    hold: {
      r: 0.014,
      stow: 'back',
      left: true,
      bow: true,
      shoots: 'arrow',
      lies: [-0.03, 1.2, -0.02, -0.34, 0.94, 0, 0],
      turned: Math.PI / 2,
    },
  },
  crossbow: {
    title: 'Crossbow',
    recipe: {
      haft: {
        part: haft,
        rings: [
          [-0.13, 0.004, 0.006],
          [-0.12, 0.018, 0.03],
          [-0.03, 'grip', 0.024],
          [0.04, 'grip', 0.022],
          [0.3, 0.017, 0.02],
          [0.5, 0.015, 0.017],
          [0.52, 0.003, 0.003],
        ],
      },
      prod: { part: crossbowProd },
    },
    hold: {
      r: 0.019,
      sling: true,
      shoots: 'quarrel',
      rest: [0, -0.5, 0],
      lies: [0.01, 0.95, -0.02, 0.36, 0.93, 0, 0],
      turned: Math.PI / 2,
    },
  },
  arrow: ARROW,
  // with tow wrapped behind its head, to be shot alight
  fireArrow: {
    title: 'Fire arrow',
    recipe: {
      ...ARROW.recipe,
      shaft: { ...ARROW.recipe.shaft, leather: 0x2a1c12, rings: [[-1, 0.0045, 0.0045], [0.68, 0.0045, 0.0045], [0.7, 0.02, 0.02, 'leather'], [0.8, 0.031, 0.029, 'leather'], [0.9, 0.024, 0.026, 'leather'], [0.94, 0.007, 0.007, 'leather'], [1, 0.0045, 0.0045]] }, // prettier-ignore
    },
    hold: ARROW.hold,
  },
  // a crossbow's: short and stout, with two vanes, so that it lies flat on the rail
  quarrel: dart('Quarrel', { behind: 0.17, ahead: 0.17, thick: 0.013, vanes: 2, long: 0.09, shape: 'bodkin' }),
  // by its neck, its body behind the hand
  fiddle: { title: 'Fiddle', recipe: { body: { part: fiddle, by: 'neck' } }, hold: { r: 0.013, bare: true } },
  fiddleBow: { title: 'Fiddle’s bow', recipe: { bow: { part: fiddleBow } }, hold: { r: 0.009, bare: true } },
  pipe: {
    title: 'Pipe',
    recipe: {
      stem: {
        part: haft,
        rings: [
          [-0.045, 0.006, 0.006],
          [-0.03, 0.007, 0.007],
          [0.07, 0.0045, 0.0045, 'iron'],
          [0.105, 0.004, 0.003, 'iron'],
          [0.11, 0.001, 0.001, 'iron'],
        ],
      },
      bowl: { part: pipeBowl, on: 'stem.foot' },
    },
    hold: { r: 0.007, rest: [-0.25, -2.2, 0] },
  },
  mug: { title: 'Mug', recipe: { mug: { part: tankard } }, hold: { r: 0.011, up: true, rest: [0.02, -1.45, 0] } },
  tray: {
    title: 'Tray of cups',
    recipe: { tray: { part: cupTray } },
    hold: { flat: true, left: true, level: true, rest: [-0.08, -1.5, 0] },
  },
  book: { title: 'Book', recipe: { book: { part: closedBook } }, hold: { flat: true, left: true, rest: [0.12, -1.62, 0.85] } },
};

/**
 * A tool's row by its name.
 *
 * @param {string} name One of `TOOLS` or a world's own.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list of kinds, where a page has more than one world.
 * @returns {ToolKind} Its row.
 */
export const toolOf = (name, list) => kindOf('tool', name, { builtIn: TOOLS, list });

/**
 * Builds a tool, the middle of its grip at the origin and its working end towards +z.
 *
 * @param {object} into The builder.
 * @param {string | ToolKind} tool Its name, or its row.
 * @param {object} [options] As `assemble` takes them: `at`, `bone`, `detail`, a stuff's colour, a part by its name.
 * @param {object} [more]
 * @param {Object<string, number | number[]>} [more.stuffs] The stuffs of whoever carries it (`wood`, `steel`, `leather`, `iron`, `metal`), for what the
 *   tool's row does not colour itself.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [more.list] The world's own list of kinds, where a page has more than one world.
 * @returns {Object<string, Object<string, import('../builder/assemble.js').Joint>>} The joints of each part.
 */
export function buildTool(into, tool, options, { stuffs, list } = {}) {
  const { recipe, hold } = typeof tool === 'string' ? toolOf(tool, list) : tool;
  return assemble(into, recipe, options, { ...stuffs, ...(hold?.r && { grip: 2 * hold.r }) });
}

/**
 * Builds what a tool is put into, where the tool itself would stand, and gives back how far along it the mouth and the point are.
 *
 * @param {object} into The builder.
 * @param {ToolKind} tool Its row, with a `sheath`.
 * @param {object} [options] `at`, `bone`, `detail` and the stuffs' colours; those its part does not take are left aside.
 * @returns {{ mouth: number, tip: number }} Metres from the middle of the grip.
 */
export function buildSheath(into, { recipe, sheath }, options = {}) {
  const { part, ...own } = sheath,
    { long = own.line ? Math.max(...own.line.map(([along]) => along)) : blade.takes.long[0], wide = blade.takes.wide[0] } = recipe.blade,
    told = Object.fromEntries(
      Object.entries({ long, wide, ...options }).filter(([key]) => key in part.takes || ['at', 'bone', 'detail'].includes(key)),
    );
  part(into, { ...told, ...own });
  return { mouth: 0.06, tip: 0.06 + long };
}

/** @returns {Matrix4} The frame of a blade that lies flat on the ground: the breadth of it, and of its guard, across. */
export const lyingFlat = () => new Matrix4().makeRotationZ(Math.PI / 2);
