/**
 * Which house stands on a plot of an old hill town, by chance: how many in a hundred are of stone and how many lean out over the street, how high
 * they are, and out of which colours each has its walls, tiles, doors and posts. It gives the words `oldTownHouse` takes. Worker-safe.
 *
 * ```js
 * import { mixedTownHouse } from 'roamwright/geometry/towns/old-town-mix.js';
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 *
 * const chance = mulberry32(7);
 * const words = mixedTownHouse(chance, { share: { stone: 0.9 }, colours: { tiles: [0x6a5f58] } }); // a town of stone under dark tiles
 * // oldTownHouse(into, { wide: 7, deep: 8, ...words });
 * ```
 *
 * @level part
 * @need the houses of an old quarter, no two alike, without telling each
 * @module
 */
import { pickR } from '../../math/numbers/random.js';

/** What a town has unless it says otherwise; each may be told by itself. Shares are of 1, lengths metres. */
export const OLD_TOWN_MIX = Object.freeze({
  share: Object.freeze({
    stone: 0.34, // houses of stone from the ground to the roof
    low: 0.1, // of the others, those of a single storey
    third: 0.4, // of those of stone, how many have a third storey
    arched: 0.6, // and windows under arches
    second: 0.3, // of those that lean out, how many have two floors that do
    plaster: 0.25, // walls of plaster on them
    coated: 0, // of all, how many have plaster on the stone below too, over a foot of bare rubble
    boards: 0.7, // of those without, boards that lie; the others stand upright
    bay: 0.4, // a window that stands out of the floor
    hipped: 0.7, // a roof that falls to all four sides
    noStack: 0.4, // no chimney: they cook over a brazier
    litBelow: 0.5, // windows that are lit at night, in walls of stone
    litAbove: 0.7,
    lattice: 0.7, // windows behind a lattice
  }),
  foot: Object.freeze([0.5, 1.2]), // how high that foot is
  leans: Object.freeze([0.5, 1]), // how far a floor stands out
  eaves: Object.freeze([0.6, 1]),
  patched: 0.14, // of its tiles, renewed, at the most
  moss: Object.freeze([0.25, 0.85]),
  struts: Object.freeze(['curved', 'straight', 'beams']),
  courses: Object.freeze([null, { from: 1.2, every: 1.7, high: 0.2 }]), // of brick in the stone, or none
  window: Object.freeze({ bare: true, windowWide: 0.78, windowHigh: 1.15 }), // of the upper floors
  colours: Object.freeze({
    rubble: Object.freeze([0xa39885, 0x958a78, 0xb0a590]),
    dressed: Object.freeze([0x9a8f7b, 0x8c8270, 0xa89a80]), // the stones of doors and sills
    boards: Object.freeze([0x8a7f72, 0x7c6f60, 0x6f655a, 0x94887a]),
    plaster: Object.freeze([0xcdbd9d, 0xbfa984, 0xd6cbb2]),
    tiles: Object.freeze([0xc08a68, 0xa97a5e, 0xa08872]),
    doors: Object.freeze([0x6e5842, 0x5d4936]),
    timber: Object.freeze([0x8a7a66, 0x7a6a57, 0x94846e]), // posts and struts
  }),
});

const within = (chance, [least, most]) => least + chance() * (most - least);

/**
 * One house of the mix.
 *
 * @param {() => number} chance Decides, 0 to 1 (`mulberry32`): the same calls give the same house.
 * @param {object} [mix] What differs from {@link OLD_TOWN_MIX}, by its names; `share` and `colours` name by name too.
 * @param {boolean} [mix.bays=true] Whether any has a window that stands out; false for those far off.
 * @param {() => number} [mix.dye=chance] Decides the colours of doors and posts below, so that these may change and the houses stay.
 * @returns {{ kind: string, parts: object }} What `oldTownHouse` takes besides its place and size.
 */
export function mixedTownHouse(chance, { bays = true, dye = chance, ...own } = {}) {
  const told = { ...OLD_TOWN_MIX, ...own },
    share = { ...OLD_TOWN_MIX.share, ...own.share },
    colours = { ...OLD_TOWN_MIX.colours, ...own.colours },
    isStone = chance() < share.stone,
    isPlaster = chance() < share.plaster,
    ground = {
      wall: pickR(chance, colours.rubble),
      trim: pickR(chance, colours.dressed),
      lit: share.litBelow,
      bare: told.window.bare,
      courses: pickR(chance, told.courses),
      leaf: pickR(dye, colours.doors),
      wood: pickR(dye, colours.timber),
      ...(dye() < share.coated && { courses: { whole: 0 }, coat: { from: within(dye, told.foot), color: pickR(dye, colours.plaster) } }),
    },
    roof = { roof: pickR(chance, colours.tiles), patched: chance() * told.patched, moss: within(chance, told.moss) };
  if (isStone)
    return {
      kind: 'tallStone',
      parts: { ground: { ...ground, storeys: chance() < share.third ? 3 : 2, arched: chance() < share.arched }, roof },
    };
  if (chance() < share.low) return { kind: 'lowStone', parts: { ground, roof } };
  const stack = chance() < share.noStack ? { stack: null } : {};
  return {
    kind: 'overhung',
    parts: {
      ...stack,
      ground,
      upper: {
        storeys: chance() < share.second ? 2 : 1,
        out: within(chance, told.leans),
        clad: isPlaster ? 'plaster' : chance() < share.boards ? 'boards' : 'upright',
        wall: pickR(chance, isPlaster ? colours.plaster : colours.boards),
        struts: pickR(chance, told.struts),
        lattice: share.lattice,
        lit: share.litAbove,
        wood: pickR(chance, colours.timber),
        ...told.window,
        ...(bays && chance() < share.bay && { bay: { wide: 2.4 + chance(), out: 0.5 } }),
      },
      roof: { ...roof, hipped: chance() < share.hipped ? 1 : 0, over: within(chance, told.eaves) },
    },
  };
}
