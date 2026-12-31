/**
 * What of a house is there while nobody is near it: its outside with a painted room behind every window, what bars the way, what is built round it, and what is asked of it from
 * afar: its doors out of doors, its storeys and its courts. A worker makes it, so that a page may open with a hundred houses; the plan of the rooms is read on the page
 * for whoever comes near (`createWalkInBuilding`).
 *
 * ```js
 * const { told, walls, solids } = houseShell({
 *   plan: { name: 'Hut', outline: [[0, 0], [0, 4], [5, 4], [5, 0]], storeys: [{ height: 3, rooms: { name: 'room', doors: [{ at: [2.5, 4] }] } }] },
 * });
 * told.doors.length; // 1
 * ```
 *
 * @level place
 * @need houses one can walk into that cost a page nothing until somebody comes near
 * @module
 */
import { boxOf, sphereOf } from '../meshes/geometry-view.js';
import { CityFaces } from '../builder/city-surface.js';
import { layAround } from './around-house.js';
import { buildOutside } from './building-outside.js';
import { readBuilding } from './building-plan.js';
import { buildingSolids } from './building-solids.js';
import { setDown } from './set-down.js';

// The arrays of a mesh, where the house stands.
function placed(faces, house) {
  const parts = setDown(faces.parts(), house),
    box = boxOf(parts.position);
  return { ...parts, box, sphere: sphereOf(parts.position, box) };
}

const flightsOf = ({ floors }) => ({ floors });

// Of its rooms only the courts: from outside nobody asks for another.
const courtOf = ({ id, name, y, height, parts, court, approaches = [] }) => ({
  ...{ id, name, y, height, parts, isSky: true },
  ...{ court: court && flightsOf(court), approaches: approaches.map(flightsOf) },
});

function toldOf({ name, at, y, turn, outline, base, top, style, storeys, rooms, doors, fronts }) {
  const courts = rooms.map(room => (room.isSky ? courtOf(room) : null));
  return {
    ...{ name, at, y, turn, outline, base, top, style },
    rooms: courts,
    storeys: storeys.map(({ index, y: foot, height, outline: own, rooms: inside }) => ({
      ...{ index, y: foot, height, outline: own },
      rooms: inside.flatMap(({ id }) => courts[id] ?? []),
    })),
    doors: doors.filter(({ isOuter }) => isOuter).map(({ wall, ...door }) => ({ ...door, wall: { thick: wall.thick } })),
    // of the windows what shines out of them
    fronts: fronts.map(({ from, to, holes }) => ({
      ...{ from, to },
      holes: holes.filter(({ kind }) => kind === 'window').map(({ kind, u0, u1, v0, v1 }) => ({ kind, u0, u1, v0, v1 })),
    })),
  };
}

/**
 * What stands round a house, built as far as it is without its things.
 *
 * @param {ReturnType<typeof readBuilding>} building @param {object} around As `layAround` takes it.
 * @returns {{ name: string, style: object, solids: object[], things: object[], walls: object | null, panes: object | null }} `solids` in the plan's frame, `walls` and `panes` in the world, as `cityMesh` takes them.
 */
export function laidRound(building, around) {
  const { solids, things, build } = layAround(building, around),
    [walls, panes] = [new CityFaces(), new CityFaces({ panes: true })];
  build(walls, panes);
  return {
    ...{ name: building.name, style: building.style, solids, things },
    walls: walls.faces ? placed(walls, building) : null,
    panes: panes.faces ? placed(panes, building) : null,
  };
}

/**
 * Builds it.
 *
 * @param {object} o
 * @param {object} o.plan As `readBuilding` takes it. @param {object | null} [o.around] What stands round it: the plan's own unless given.
 * @param {ReturnType<typeof readBuilding>} [o.building] The plan as it was read, where it was.
 * @returns {{ told: object, walls: object, painted: object, panes: object[], lids: { cell: number, walls: object }[], solids: object[], around: ReturnType<typeof laidRound> | null }} Plain data, as a
 *   worker sends it. `told` is of the building what is asked of it from outside: like it, but `doors` only those out of doors, `rooms` only its courts (null for the others, by their numbers),
 *   and `fronts` only with their windows. `walls`, `painted` and those of the `lids` are for `cityMesh`, `panes` as `buildOutside` has them, `solids` for `createPrismField`, all in the world.
 */
export function houseShell({ plan, around = plan.around, building = readBuilding(plan) }) {
  const { faces, painted, panes, lids } = buildOutside(building);
  return {
    told: toldOf(building),
    walls: placed(faces, building),
    painted: placed(painted, building),
    panes,
    lids: lids.map(lid => ({ cell: lid.cell, walls: placed(lid.faces, building) })),
    solids: buildingSolids(building),
    around: around ? laidRound(building, around) : null,
  };
}
