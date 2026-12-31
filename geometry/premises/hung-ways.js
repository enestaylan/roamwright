/**
 * The doors of a building hung in its walls: for each its case (or its drum, or the glazed front it stands in), its leaves as parts of their own that
 * are to move, and how each moves, as `motion/rooms/` takes it.
 *
 * ```js
 * const building = readBuilding({
 *     name: 'Reading room',
 *     outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *     storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
 *   }),
 *   { still, moving } = hangDoor(building.doors[0], building);
 * ```
 *
 * @level part
 * @need the doors of a building with rooms, hung in its walls and ready to move
 * @module
 */
import { GB } from '../builder/builder.js';
import { standing, within } from '../props/craft.js';
import { glazedFront } from '../props/glazed-front.js';
import { doorCase, hungLeaf } from '../props/hung-doors.js';
import { buttonPlate } from '../props/lift-cabin.js';
import { doorDrum, revolvingWings } from '../props/revolving-parts.js';
import { metalBench, STEEL } from '../props/sheet-metal.js';

/** The stuffs doors are built of, a builder for each. */
export const DOOR_STUFFS = Object.freeze(['wood', 'metal', 'polished', 'mirror', 'clear', 'tinted', 'stone', 'cloth', 'flame']);

/** How a door looks that says nothing of it: between two rooms, and out of doors. */
export const DOOR_LOOK = Object.freeze({
  inner: Object.freeze({ color: 0x8a6a48, handle: 'lever' }),
  outer: Object.freeze({ color: 0x2b2e31, of: 'iron', panes: Object.freeze([1, 1]), handle: 'pull' }),
});

const CALLED = { off: 0.2, up: 1.12 }, // metres from a lift's opening to the middle of the plate one calls it by, and over the floor
  REACHES = 0.1; // metres its landing's sill goes in to meet the cabin's

const LEAF_WORDS = [
  'thick',
  'panes',
  'fill',
  'blind',
  'board',
  'fret',
  'bracing',
  'straps',
  'stile',
  'foot',
  'bar',
  'peep',
  'grille',
  'kick',
  'handle',
  'grip',
  'closer',
  'of',
  'color',
  'metal',
  'glass',
  'coat',
];

const builders = () => Object.fromEntries(DOOR_STUFFS.map(stuff => [stuff, new GB()])),
  kept = (words, names) => Object.fromEntries(names.filter(name => words[name] !== undefined).map(name => [name, words[name]]));

// What a door is told of its looks, over what is usual; `panes: true` is one pane.
function lookOf({ isOuter, look }) {
  const all = { ...(isOuter ? DOOR_LOOK.outer : DOOR_LOOK.inner), ...look };
  return all.panes === true ? { ...all, panes: [1, 1] } : all;
}

/** Whether one sees through a door that is shut. @param {object} door Of `readBuilding`. @returns {boolean} */
export function isSeenThrough(door) {
  const look = lookOf(door);
  if (door.glazed || door.kind === 'revolving' || door.kind === 'open' || look.peep) return true;
  if (!look.panes || look.fill === 'panel') return false;
  for (let row = 0; row < look.panes[1]; row++) if (!look.blind?.includes(row)) return true;
  return false;
}

/**
 * Hangs one.
 *
 * @param {object} door Of `readBuilding`: where it stands (`x`, `z`), the way it faces (`nx`, `nz`), its `opening`, its `wall`, its `kind`, whether it is `barred`, and its `ways`; its `look` is told to its leaves and its case (`hungLeaf`, `doorCase`, `doorDrum`),
 *   and `look.case` to its case alone.
 * @param {{ at: number[], y: number, turn: number }} building Where it stands.
 * @returns {{ still: Record<string, GB>, moving: { x: number, y: number, z: number, yaw: number, hand: number, parts: Record<string, GB>, motion: object }[], kind: string, plate?: object }} `still`
 *   in the building's frame; each of `moving` built about its own hinge, which stands at `x`, `y`, `z` in that frame turned by `yaw`; `motion` is what
 *   `createDoorSwing`, `createDoorSliding` or `createDoorRevolving` takes, in the world; `plate`, of a lift's door, the joints of the plate it is called by.
 */
export function hangDoor(door, { at, y: base, turn }) {
  const { x, y, z, nx, nz, opening, wall, kind, hand = 1, barred, glazed } = door,
    look = lookOf(door),
    // a leaf opens to its +z by a positive angle: into the room whose plan has the door
    side = door.isTurned ? 1 : -1,
    [inX, inZ] = [nx * side, nz * side],
    faces = kind === 'revolving' ? [nx, nz] : [inX, inZ],
    yaw = Math.atan2(faces[0], faces[1]),
    placed = standing(x, y, z, yaw),
    still = builders(),
    moving = [],
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    worldAt = (px, pz) => [at[0] + px * cos + pz * sin, at[1] - px * sin + pz * cos],
    worldWay = (px, pz) => [px * cos + pz * sin, -px * sin + pz * cos];
  if (kind === 'revolving') {
    const told = { radius: door.radius, high: door.high, ...kept(look, ['wings', 'filled', 'frame', 'color', 'glass']) },
      parts = builders(),
      [wx, wz] = worldAt(x, z),
      [wnx, wnz] = worldWay(nx, nz);
    doorDrum(still, { at: placed, ...told });
    revolvingWings(parts, { at: standing(0, 0, 0, 0), angle: 0, ...told });
    moving.push({ ...{ x, y, z, yaw: 0, hand: 1, parts }, motion: { x: wx, z: wz, y: y + base, nx: wnx, nz: wnz, radius: door.radius, height: door.high, wings: told.wings } }); // prettier-ignore
    return { still, moving, kind };
  }
  const leaves = kind === 'open' ? 0 : (door.leaves ?? 1),
    leafWords = kept(look, LEAF_WORDS);
  let joints;
  if (glazed) {
    const { up = [door.high, Math.max(0.3, opening.high - door.high)], frame = look.color } = glazed,
      { columns } = door.ways[0];
    joints = glazedFront(still, {
      ...{
        at: placed,
        wide: opening.wide,
        high: opening.high,
        across: glazed.across ?? columns,
        up,
        color: frame,
        ...kept(glazed, ['bar', 'coat', 'tints', 'blind', 'board', 'of']),
      },
      doors: door.ways.map(({ column, over }) => ({
        column: side > 0 ? column : columns - over - column,
        columns: over,
        high: door.high,
        leaves,
        hand,
      })),
    }).leaves;
  } else {
    const deep = door.isOuter ? wall.thick : wall.kind === 'glass' ? 0.1 : wall.thick,
      face = door.swings === 'both' || kind === 'sliding' ? 0 : 1;
    joints = doorCase(still, { at: placed, wide: opening.wide, high: opening.high, deep, leaves, hand, face, ...kept({ ...look, ...look.case }, ['of', 'color', 'metal', 'glass', 'jamb', 'trim', 'light']) }).leaves; // prettier-ignore
  }
  const plate = door.lift ? landing(still, door, { yaw, wide: opening.wide }) : null;
  for (const joint of joints) {
    const parts = builders(),
      { elements } = joint.at,
      [hx, hy, hz] = [elements[12], elements[13], elements[14]],
      own = joint.hand,
      way = [Math.cos(yaw) * own, -Math.sin(yaw) * own],
      [wx, wz] = worldAt(hx, hz),
      [ux, uz] = worldWay(...way),
      [wnx, wnz] = worldWay(inX, inZ);
    hungLeaf(parts, {
      at: standing(0, 0, 0, 0),
      wide: joint.wide,
      high: joint.high,
      hand: own,
      seed: 1 + Math.round(Math.abs(hx * 37 + hz * 101 + hy * 11)),
      ...leafWords,
    }); // no two scratched alike
    moving.push({
      ...{ x: hx, y: hy, z: hz, yaw, hand: own, wide: joint.wide, parts },
      motion:
        kind === 'sliding'
          ? {
              ...sharedSlide(worldAt(...middleOf(door, hx, hz)), worldWay(nx, nz)),
              y: y + base,
              width: door.ways[0].wide,
              height: door.high,
              barred,
            }
          : { x: wx, z: wz, y: y + base, ux, uz, nx: wnx, nz: wnz, width: joint.wide, height: joint.high, swings: door.swings, barred },
    });
  }
  return { still, moving, kind, plate };
}
// What a lift has at each storey beside its doors: a plate with a button and the storey it is at, on the side one comes from, and a sill.
function landing(still, { x, y, z, wall: { thick } }, { yaw, wide }) {
  const placed = standing(x, y, z, yaw);
  within(still, 'iron', { at: placed }, builder =>
    metalBench(builder, { seed: 1, detail: 0 }, STEEL).casing([-wide / 2, -0.03, 0], [wide / 2, 0.003, REACHES]),
  );
  const [side, back] = [wide / 2 + CALLED.off, -thick / 2];
  return buttonPlate(still, {
    at: standing(
      x + Math.cos(yaw) * side + Math.sin(yaw) * back,
      y + CALLED.up,
      z - Math.sin(yaw) * side + Math.cos(yaw) * back,
      yaw + Math.PI,
    ),
  });
}
// The middle of the doorway a leaf hangs in.
const middleOf = ({ x, z, ax, az, ways }, hx, hz) => {
  const u = (hx - x) * ax + (hz - z) * az,
    { off } = ways.reduce((best, each) => (Math.abs(each.off - u) < Math.abs(best.off - u) ? each : best));
  return [x + ax * off, z + az * off];
};
const sharedSlide = ([x, z], [nx, nz]) => ({ x, z, nx, nz });
