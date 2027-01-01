import { layAround } from '../geometry/premises/around-house.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildingSolids } from '../geometry/premises/building-solids.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom, isFitted } from '../geometry/premises/room-fittings.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { createPrismField } from '../motion/solids/prism-field.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { createPlayer } from '../motion/visitor/player.js';

export const EYE = 1.7;
const TICK = 1 / 60,
  DEEP = -90;

// Plans sharing an origin can be visited together, including what stands on either side of a shared wall.
export function fittedPlan(plan, around = {}) {
  const building = readBuilding({ ...plan, at: [0, 0], y: 0, turn: 0 }),
    furniture = building.cells.flatMap(cell => {
      const floors = cell.isSky ? new Map(cell.rooms.map(room => [room.id, room.parts])) : buildCell(building, cell).floors;
      return cell.rooms
        .filter(room => isFitted(building, room))
        .flatMap(room => fitRoom(building, room, floors.get(room.id), { detail: 2 }).solids);
    });
  return { building, solids: [...buildingSolids(building), ...layAround(building, around).solids, ...furniture] };
}

// The building by itself at the origin, what stands around it, its furniture in it, and a visitor. `land.y` is the land round it.
export function visit(plan, around, groundSolids = []) {
  const { building, solids } = fittedPlan(plan, around),
    field = createPrismField([...solids, ...groundSolids]),
    land = { y: 0 },
    spaces = createSpaces({
      ...{ id: 'land', bound: 400, ceiling: () => 80, waterLevel: DEEP - 1 },
      ground: (x, z) => (insidePolygon(building.outline, x, z) ? DEEP : land.y),
    }),
    actor = createPlayer(spaces, { eye: EYE, radius: 0.3, fly: 6 });
  spaces.addOverhead(field);
  spaces.solids.add(field);
  return { building, field, land, actor };
}

// Goes straight for a point, round with `turning` where that is a door that revolves; whether it came there.
export function goTo({ player, input, update }, [x, z], { fly = false, turning, seconds = 6, tolerance = 0.25 } = {}) {
  const way = { vx: 0, vz: 0 };
  Object.assign(input, { fly, forward: 1 });
  let left = seconds;
  for (; left > 0 && Math.hypot(x - player.x, z - player.z) > tolerance; left -= TICK) {
    player.yaw = Math.atan2(player.x - x, player.z - z);
    if (turning) {
      const body = { x: player.x, y: player.y - EYE, z: player.z, vx: player.vx, vz: player.vz, radius: 0.3, visitor: true };
      turning.step(TICK, [body]);
      if (turning.carry(body, way)) Object.assign(player, way);
    }
    update(TICK);
  }
  input.forward = 0;
  return left > 0;
}
