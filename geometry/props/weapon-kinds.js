/**
 * Rows of weapons that are made alike and differ in their measures: blades that sweep back or hook over on a wound grip, an axe of two stones, a great hammer. Each gives a row for
 * `defineKind('tool', name, row)`, or for `buildTool` as it is (geometry/props/tool-kinds.js).
 *
 * ```js
 * import { buildTool } from 'roamwright/geometry/props/tool-kinds.js';
 * import { hookedKind, sweptKind } from 'roamwright/geometry/props/weapon-kinds.js';
 * import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
 *
 * defineKind('tool', 'corsairBlade', sweptKind('A corsair’s blade', { belly: 0.04, steel: 0x6a6d72 }));
 * defineKind('tool', 'billhook', hookedKind('A billhook', { long: 0.3, wide: 0.05 }));
 * buildTool(into, 'corsairBlade');
 * ```
 *
 * @level whole
 * @need a scimitar, a billhook, a stone axe or a war hammer with my own measures
 * @module
 */
import { BLADE_LINES, blade, crossHead, haft } from './tool-parts.js';

const QUARTER = Math.PI / 2;

/**
 * A light blade that is heaviest before its point, its edge widening and sweeping back, on a grip with a flat collar.
 *
 * @param {string} title What it is called.
 * @param {object} [own]
 * @param {number} [own.belly=0.035] Half its breadth where it is widest, metres.
 * @param {number} [own.grip=0.015] Half the thickness of its grip, metres.
 * @param {number | object} [own.steel] The blade's stuff; steel's if not given.
 * @param {number} [own.long=0.88] The blade's length in metres.
 * @returns {import('./tool-kinds.js').ToolKind} The row.
 */
export function sweptKind(title, { belly = 0.035, grip = 0.015, steel, long = 0.88 } = {}) {
  const along = long / 0.88,
    rings = [
      [-0.085, 0.021, 0.022, 'metal'],
      [-0.075, 'grip', 'grip', 'leather'],
      [0.075, 'grip', 'grip', 'leather'],
      [0.082, 0.016, 0.059, 'metal'],
      [0.09, 0.013, 0.056, 'metal'],
    ],
    // the rings move towards the back of the blade as the edge widens
    line = [
      [0, 0.007, 0.022],
      [0.23 * along, 0.007, 0.025, 1, 0.005],
      [0.48 * along, 0.007, 0.03, 1, 0.025],
      [0.64 * along, 0.007, belly, 1, 0.055],
      [0.77 * along, 0.007, 0.023, 1, 0.1],
      [0.88 * along, 0.007, 0.001, 1, 0.16],
    ];
  return {
    title,
    recipe: { hilt: { part: haft, seat: 0, rings }, blade: { part: blade, on: 'hilt.top', ...(steel !== undefined && { steel }), line } },
    hold: { r: grip, reach: long + 0.07 },
  };
}

/**
 * A blade that hooks back past its belly, on a hilt, or on a haft for both hands.
 *
 * @param {string} title What it is called.
 * @param {object} [own]
 * @param {number} [own.long=0.7] The blade's length, metres.
 * @param {number} [own.wide=0.055] Its breadth at the belly, metres.
 * @param {number} [own.grip=0.015] Half the thickness of its grip, metres.
 * @param {number} [own.at=0.075] How far before the hand the hilt or the haft ends, metres.
 * @param {number} [own.back=0.095] How far behind the hand it reaches, metres.
 * @param {boolean} [own.wooden=false] Whether what is before the hand is a bare wooden haft; if not, a collar of metal.
 * @param {boolean} [own.both] One in each hand.
 * @returns {import('./tool-kinds.js').ToolKind} The row.
 */
export function hookedKind(title, { long = 0.7, wide = 0.055, grip = 0.015, at = 0.075, back = 0.095, wooden = false, both } = {}) {
  const stuff = wooden ? 'wood' : 'metal',
    rings = [
      [-back, 1.3 * grip, 1.3 * grip, 'metal'],
      [-back + 0.015, 'grip', 'grip', 'leather'],
      [0.06, 'grip', 'grip', 'leather'],
      [0.066, 'grip', wooden ? 'grip' : wide, stuff],
      [at, 'grip', wooden ? 'grip' : wide * 0.8, stuff],
    ];
  return {
    title,
    recipe: { hilt: { part: haft, seat: 0, rings }, blade: { part: blade, on: 'hilt.top', long, wide, line: BLADE_LINES.hooked } },
    hold: { r: grip, both, reach: at + long },
  };
}

/** The run of one stone of an axe: from the haft it flares out to a long convex edge. */
export const STONE_BIT = Object.freeze([
  [0.008, 0.019, 0.038],
  [0.061, 0.02, 0.046],
  [0.098, 0.014, 0.079],
  [0.128, 0.003, 0.063],
  [0.139, 0.001, 0.03],
]);

/**
 * An axe with a blade of struck stone on either side of a haft of bone or of wood.
 *
 * @param {string} title What it is called.
 * @param {object} [own]
 * @param {number | object} [own.stone=0x8a7f74] The stones' stuff.
 * @param {number | object} [own.haft=0xc0b49b] The haft's: bone.
 * @param {number} [own.size=1.25] How large the stones are, against `STONE_BIT`.
 * @param {number} [own.ahead=0.665] How far before the hand the haft ends, metres.
 * @param {object} [own.hold] What of its carrying is its own.
 * @returns {import('./tool-kinds.js').ToolKind} The row.
 */
export function stoneAxeKind(title, { stone = 0x8a7f74, haft: wood = 0xc0b49b, size = 1.25, ahead = 0.665, hold } = {}) {
  const bit = turn => ({ part: crossHead, on: 'haft.top', size, iron: stone, sides: 6, turn, roll: QUARTER, rings: STONE_BIT }),
    rings = [
      [-0.225, 0.02, 0.021],
      [-0.12, 'grip', 'grip', 'leather'],
      [0.105, 'grip', 'grip', 'leather'],
      [0.112, 0.019, 0.02],
      [ahead, 0.022, 0.025],
    ];
  return {
    title,
    recipe: { haft: { part: haft, wood, seat: 0.1, rings }, upper: bit(QUARTER), lower: bit(-QUARTER) },
    hold: { r: 0.016, reach: ahead + 0.185, cuts: ['overhead', 'diagonal', 'diagonal', 'flat'], heavy: true, ...hold },
  };
}

// One half of a hammer's head, from its middle out to a face, on the side `side`.
const headHalf = (side, half, face) => [
  [side * 0.03, 0.07, 0.074],
  [side * 0.034, 0.063, 0.067],
  [side * 0.075, 0.056, 0.06],
  [side * 0.108, 0.064, 0.068],
  [side * 0.128, face - 0.004, face - 0.002],
  [side * 0.131, face, face, 'edge'],
  [side * 0.137, face, face],
  [side * (half - 0.012), face, face],
  [side * (half - 0.008), face - 0.001, face - 0.001, 'edge'],
  [side * half, face - 0.012, face - 0.012, 'edge'],
  [side * (half + 0.001), face - 0.016, face - 0.016, 'metal'],
  [side * (half + 0.004), 0.002, 0.002, 'metal'],
];

/**
 * A grip wound with a strip of hide, as rings for a `haft`: each turn laps the last, and from afar it is one.
 *
 * @param {{ from: number, to: number, turns: number }} wound Where along the haft it is wound, metres, and how often.
 * @param {number} grip Half the haft's thickness under it, metres.
 * @param {[string | number | object, string | number | object]} stuffs The hide, and where it is worn.
 * @param {number} detail 0 near by, more from afar.
 * @returns {Array<Array>} The rings.
 */
export function woundGrip({ from, to, turns }, grip, [hide, worn], detail) {
  const long = (to - from) / turns;
  if (detail) return [from, to].map(z => [z, grip + 0.002, grip + 0.002, hide]);
  return Array.from({ length: turns }, (_, k) => from + long * k).flatMap(z => [
    [z, grip, grip, hide],
    [z + 0.12 * long, grip + 0.004, grip + 0.004, worn],
    [z + 0.9 * long, grip + 0.003, grip + 0.003, hide],
  ]);
}

/**
 * A war hammer for two hands: a long haft shod in iron, its grip wound with hide, straps of iron running down from a great head that is waisted between its two faces, bright where it
 * strikes and along its edges.
 *
 * @param {string} title What it is called.
 * @param {object} [own]
 * @param {number} [own.headAt=0.56] How far up the haft the head sits, metres from the hand.
 * @param {number} [own.half=0.168] Half the head's length, face to face, metres; not less than 0.15.
 * @param {number} [own.face=0.074] Half the breadth of its faces, metres.
 * @param {number} [own.grip=0.02] Half the haft's thickness, metres.
 * @param {{ from: number, to: number, turns: number }} [own.wound] The grip's winding, metres along the haft.
 * @param {number | object} [own.iron] The head's stuff. @param {number | object} [own.edge] Its edges', worn bright. @param {number | object} [own.struck] Its faces'.
 * @param {number | object} [own.hide] The winding's. @param {number | object} [own.hideWorn] Where it is worn.
 * @param {object} [own.hold] What of its carrying is its own.
 * @returns {import('./tool-kinds.js').ToolKind} The row.
 */
export function warHammerKind(
  title,
  {
    headAt = 0.56,
    half = 0.168,
    face = 0.074,
    grip = 0.02,
    wound = { from: -0.3, to: 0.2, turns: 11 },
    iron = { color: 0x4a4846, of: 'iron', worn: 0.45 },
    edge = { color: 0x8d8880, of: 'iron', worn: 0.9 },
    struck = { color: 0x6f6a63, of: 'iron', worn: 0.7 },
    hide = { color: 0x3a2618, of: 'leather', worn: 0.5 },
    hideWorn = { color: 0x53392a, of: 'leather', worn: 0.5 },
    hold,
  } = {},
) {
  const stuffs = { iron, edge, metal: struck },
    headRings = [...headHalf(-1, half, face).reverse(), ...headHalf(1, half, face)],
    outline = headRings.filter((_, i) => i % 3 === 2 || i === 0 || i === 23 || i === 12), // from afar the rings that make its outline alone
    shaft = detail => [
      [-0.452, 0.002, 0.002, 'iron'],
      [-0.45, 0.021, 0.021, 'edge'],
      [-0.442, 0.027, 0.027, 'iron'],
      [-0.4, 0.026, 0.026, 'iron'],
      [-0.396, 0.022, 0.022, 'iron'],
      [-0.394, grip - 0.002, grip - 0.002],
      [wound.from - 0.002, grip - 0.001, grip - 0.001],
      ...woundGrip(wound, grip, [hide, hideWorn], detail),
      [wound.to + 0.002, grip - 0.002, grip - 0.002],
      [headAt - 0.16, grip - 0.001, grip],
      // the straps that run down the haft from the head, and the ring that closes them
      [headAt - 0.158, grip + 0.005, grip + 0.006, 'edge'],
      [headAt - 0.14, grip + 0.006, grip + 0.007, 'iron'],
      [headAt - 0.075, grip + 0.009, grip + 0.011, 'iron'],
      [headAt + 0.088, grip + 0.01, grip + 0.012, 'iron'],
      [headAt + 0.1, grip + 0.004, grip + 0.005, 'edge'],
      [headAt + 0.102, 0.002, 0.002, 'iron'],
    ],
    head = { part: crossHead, on: 'haft.top', turn: QUARTER, roll: QUARTER, sides: 16, rings: detail => (detail ? outline : headRings) };
  return {
    title,
    recipe: { haft: { part: haft, rings: shaft, sides: 10, seat: 0.102, ...stuffs }, head: { ...head, ...stuffs } },
    // too heavy for one hand; aslant over the back, its head behind the right shoulder
    hold: {
      ...{ r: grip, stow: 'back', supportGrip: 0.22, reach: headAt, cuts: ['overhead', 'diagonal', 'overhead', 'flat'], heavy: true },
      lies: [-0.09, 1.05, 0, 0.42, 0.91, 0, 0],
      head: { from: headAt - 0.09, to: headAt + 0.09, off: face - 0.012, half },
      loops: [0.35, -0.12],
      hide: hideWorn,
      ...hold,
    },
  };
}
