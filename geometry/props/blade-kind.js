/**
 * A kind of blade of one's own, for a tool or a weapon: its measures and its hilt, and the sheath that fits it.
 *
 * ```js
 * const glaive = bladeKind('Glaive', { long: 1.2, wide: 0.1, steel: 0x8a7a62, guard: 0 }, { r: 0.016, stow: 'back' });
 * buildTool(into, glaive); // its grip at the origin, its point towards +z
 * ```
 *
 * @level part
 * @need a sword or a knife of my own, with its hilt and the sheath that fits it
 * @module
 */
import { blade, hilt, scabbard } from './tool-parts.js';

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
