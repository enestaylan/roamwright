/**
 * Gabled wings with spiral fire stairs and a lower entrance wing.
 *
 * ```js
 * import { gabledWing } from 'roamwright/geometry/premises/gabled-wings.js';
 * const style={first:3.4,each:3,floors:2,slot:{from:2,to:4,deep:1},stair:{wide:1.8},looks:{slot:{windows:null}},front:{windows:{width:1}},tiles:{kind:'gabled'},rise:1.4};
 * const wing=gabledWing({name:'Wing',number:2,at:[0,0],turn:0,y:1,x:[0,15],z:[0,9],side:'east',style});
 * ```
 *
 * @level whole
 * @need gabled wings with spiral fire stairs and a lower entrance wing
 * @module
 */
import { bayedOutline } from './wall-bays.js';
import { baysOf, leavesAt, letters, shellPlan, wallOf } from './shell-plan.js';
/**
 * Recess a spiral stair in a gable beside a single window stack.
 * @param {number[]} from Start of the wall.
 * @param {number[]} to End of the wall.
 * @param {object} o Floor count and heights, slot extents and depth, stair finish and front windows.
 * @param {number} o.floors Upper storeys. @param {number} o.first Ground height in metres. @param {number} o.each Upper storey height in metres.
 * @param {object} o.slot Recess from, to and deep in metres. @param {object} o.stair Spiral stair options. @param {object} o.front Wall and window finish.
 * @returns {object} Wall overrides, recess and stair placement.
 */
export function stairGable(from, to, { floors, first, each, slot, stair, front }) {
  const wall = wallOf(from, to);
  return {
    fronts: [
      { near: wall.at(slot.from / 2), windows: null },
      { near: wall.at((slot.to + wall.long) / 2), windows: { ...front.windows, at: [(wall.long - slot.to) / 2] } },
    ],
    bay: ['slot', slot.from, slot.to, slot.deep],
    stair: { thing: 'spiralFireStair', floors, each: each, first: first, ...stair, places: [wall.place((slot.from + slot.to) / 2, -slot.deep)] }, // prettier-ignore
  };
}

/** A bar beside the middle, on a floor of its own `fall` metres lower: from `x0` to `x1`, its gable to the west or to the east.
 * @param {object} o Plan with x and z intervals, side, at, turn, y, fall and optional buried ground floor.
 * @param {string} o.name Name of this wing. @param {number} o.number Building number.
 * @param {number[]} o.at Ground origin in metres. @param {number} o.turn Rotation in radians. @param {number} o.y Ground floor elevation in metres.
 * @param {number[]} o.x End coordinates in metres. @param {number[]} o.z Side coordinates in metres.
 * @param {string} o.side Exposed end, west or east. @param {number} [o.fall=0] Drop from adjoining floor in metres.
 * @param {boolean} [o.buried] Blank the ground floor behind.
 * @param {object} o.style Gable options, tiles, looks, services and roof rise.
 * @returns {object} Closed plan.
 */
export function gabledWing({ name, number, side, at, turn, y, fall = 0, z, x, buried, style }) {
  const { first, each, floors, looks, front, tiles, rise, services } = style;
  const [[z0, z1], [x0, x1]] = [z, x],
    isWest = side === 'west',
    outline = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], // prettier-ignore
    end = isWest ? stairGable(outline[0], outline[1], style) : stairGable(outline[2], outline[3], style);
  return shellPlan({
    name,
    at,
    turn,
    y: y - fall,
    outline,
    bays: baysOf(isWest ? 0 : 2, [end.bay]),
    looks,
    storeys: [{ height: first }, ...Array.from({ length: floors }, () => ({ height: each }))],
    doors: [[isWest ? x1 : x0, (z0 + z1) / 2]], // into the middle
    front,
    fronts: [...end.fronts, ...(buried ? [{ near: [(x0 + x1) / 2, z1], storeys: [0], windows: null }] : [])],
    roof: { ...tiles, along: [1, 0], rise, parts: [outline] },
    around: { services: { ...services, seed: number + x0 }, things: [end.stair] },
  });
}

/**
 * Join a gabled block to a lower wing, with a recessed porch on the last edge of the nose.
 * @param {object} o Wing options as for gabledWing, with length and depth in metres.
 * @param {string} o.name Name of this wing. @param {number} o.number Building number.
 * @param {number[]} o.at Ground origin in metres. @param {number} o.turn Rotation in radians. @param {number} o.y Ground floor elevation in metres.
 * @param {object} o.style Gable options, tiles and finishes.
 * @param {number} o.length Length of the main block in metres. @param {number} o.depth Its depth in metres.
 * @param {number} [o.deep] Depth of the extension in metres. @param {boolean} [o.buried] Blank the ground floor behind.
 * @param {number} o.ink Sign colour. @param {number} o.frame Frame colour. @param {number} o.matColour Doormat colour.
 * @param {object} o.recess Porch width, depth, clearance under the canopy and rise in metres. The first apron’s finish continues to the door.
 * @param {object} o.door Entrance dimensions. @param {object} o.parapet Coping dimensions.
 * @param {object[]} o.houses Housings above the roof. @param {object} o.services Spacing and finish of pipes and vents.
 * @param {number[][]} o.nose Points from the eastern side to the front of the porch.
 * @param {number[][]} o.returning Remaining points back to the main block.
 * @param {number} o.porch Distance to the doorway from the right end of that edge.
 * @param {object} o.wing Wall and base finishes of the low wing.
 * @param {object} o.barred Front windows.
 * @param {Function} o.more Extra fittings and grounds from the local door coordinates.
 * @param {number} [o.endX] Extend the gable to this x, with depth deep.
 * @returns {object} Closed plan.
 */
export function entranceWing({
  name,
  at,
  turn,
  y,
  number,
  deep,
  nose,
  porch,
  more,
  endX,
  wing,
  ink,
  frame,
  buried,
  style,
  length,
  depth,
  returning,
  barred,
  houses,
  services,
  matColour,
  recess,
  door,
  parapet,
}) {
  const { first, each, floors, looks, front, tiles } = style,
    isLong = endX != null,
    half = recess.width / 2;
  const east = isLong ? [[endX, 0], [endX, -deep], [length, -deep]] : [[length, 0]], // prettier-ignore
    upper = [[0, -depth], [0, 0], ...east, [length, -depth]], // prettier-ignore
    last = nose.at(-1),
    outline = [[0, -depth], [0, 0], ...east, ...nose.slice(isLong ? 1 : 0), ...returning].filter(([x, z], i, all) => i === 0 || Math.hypot(x - all[i - 1][0], z - all[i - 1][1]) > 0.05), // prettier-ignore
    wingStart = outline.findIndex(([x, z]) => x === nose[1][0] && z === nose[1][1]),
    side = outline.findIndex(([x, z]) => x === last[0] && z === last[1]) - 1,
    [from, z] = outline[side],
    doorX = from - porch,
    [left, right] = [doorX + half, doorX - half],
    end = isLong && stairGable([endX, 0], [endX, -deep], style),
    upstairs = end ? bayedOutline(upper, baysOf(2, [end.bay])).outline : upper,
    own = more({ doorX, z, right }),
    { surface, colour, wear } = own.aprons?.[0] ?? {},
    // The outer paving can end just shy of the porch. Lap the wall thickness so no soil shows in the joint.
    lip = z - 0.15,
    threshold = [[right, lip], [right, z + recess.depth], [left, z + recess.depth], [left, lip]]; // prettier-ignore
  return shellPlan({
    name,
    at,
    turn,
    y,
    outline,
    bays: [...baysOf(side, [['porch', from - left, from - right, recess.depth]]), ...(end ? baysOf(2, [end.bay]) : [])],
    looks: { ...looks, porch: { wall: wing.wall, windows: null, crown: { kind: 'none' }, base: null } },
    storeys: [{ height: first }, ...Array.from({ length: floors }, () => ({ height: each, outline: upstairs }))],
    doors: [{ at: [doorX, z + recess.depth], ...door }],
    front,
    fronts: [
      ...(end ? end.fronts : []),
      ...[left, right].map(x => ({
        near: [x, z + recess.depth / 2],
        wall: wing.wall,
        windows: null,
        base: wing.base,
        crown: { kind: 'none' },
      })),
      // the wing's walls
      ...outline.flatMap(([x, z0], i) => {
        const [x1, z1] = outline[(i + 1) % outline.length],
          long = Math.hypot(x1 - x, z1 - z0),
          near = [(x + x1) / 2, (z0 + z1) / 2];
        if (i < wingStart || i === outline.length - 1) return [];
        // the way in parts its wall in two
        const pieces = i === side ? [[x, left], [right, x1]].map(([a, b]) => ({ near: [(a + b) / 2, z0], long: Math.abs(a - b) })) : [{ near, long }]; // prettier-ignore
        return pieces.map(piece => ({ near: piece.near, windows: piece.long > barred.width + 1.3 ? { ...barred, frame } : null, margin: 0.5, ...wing, crown: { kind: 'parapet', ...parapet, ...wing.wall } })); // prettier-ignore
      }),
      ...(buried ? [{ near: [length / 2, 0], storeys: [0], windows: null }] : []),
    ],
    roof: {
      ...tiles,
      along: [1, 0],
      parts: [[[0, -depth], [0, 0], [length, 0], [length, -depth]], ...(isLong ? [[[length, -deep], [length, 0], [endX, 0], [endX, -deep]]] : [])], // prettier-ignore
      houses,
    },
    around: {
      services: { ...services, seed: number },
      ...own,
      aprons: [...(own.aprons ?? []), { outline: threshold, surface, colour, wear }],
      porches: [{ outline: [[right, z], [right, z + recess.depth], [left, z + recess.depth], [left, z]], under: recess.under, thick: first + recess.rise - recess.under, piers: { places: [] }, ...wing.wall }, ...(own.porches ?? [])], // prettier-ignore
      things: [
        leavesAt([doorX, z + recess.depth + 0.1, Math.PI], { ...door, color: frame, side: 1 }),
        letters(String(number), [right - 1.7, z - 0.05, Math.PI], 2.3, { high: 0.92, color: ink }),
        { thing: 'wallGlobe', y: 2.3, places: [[left - 0.02, z + 1, -Math.PI / 2]] }, // prettier-ignore
        { thing: 'doormat', wide: 2, deep: 1.1, cloth: matColour, places: [[doorX, z + 1.3, 0]] },
        ...(end ? [end.stair] : []),
        ...(own.things ?? []),
      ],
    },
  });
}
