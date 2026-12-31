/**
 * Flying into a building and about in it: how near a flyer is to going in at a door, or that they are within, and which way that door draws them, so that one who flies at it goes through it
 * and not against the wall beside. `createPlayer` asks it as `quarters` of its space: near a door and indoors it flies slowly and closer to the walls than under the open sky.
 *
 * ```js
 * const school = {
 *   name: 'School',
 *   at: [0, 0],
 *   outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *   storeys: [{ height: 3.4, rooms: { name: 'class', use: 'classroom', doors: [{ at: [6, 8], wide: 1.2 }] } }],
 * };
 * const quarters = createCloseQuarters([readBuilding(school)]);
 * quarters({ x: 6.8, y: 4, z: 13, yaw: 0 }).share > 0; // true: before the door, and looking at it
 * quarters({ x: 6.8, y: 4, z: 13, yaw: Math.PI }).share; // 0: looking away
 * ```
 *
 * @level part
 * @need a visitor who flies in at a door
 * @module
 */
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { storeyAt } from '../../geometry/premises/floor-sketch.js';

const FEELS = [14, 7], // metres from a door at which it begins to draw one who comes to it, and does so wholly
  FACED = [0.6, 0.88], // how squarely it is looked at, as a cosine, for that
  BY = 2.6, // metres from its middle at which one who does not fly along the wall is drawn to it, whichever way it lies
  BESIDE = 0.45, // metres a flyer keeps from its posts and its lintel
  LEVEL = 2, // how much more a metre up or down parts them from a door than one along
  STOREY = 2.5; // metres over or under it beyond which a door within belongs to another floor

/** @typedef {ReturnType<import('../../geometry/premises/building-plan.js').readBuilding>} Building */
/**
 * @param {(Building | (() => Building))[]} buildings Each as it was read, or what gives it as it is known now: of a house nobody is near only its doors out of doors, and more once it is read.
 * @param {{ eye?: number }} [o] Metres of the eye over the feet (1.7).
 * @returns {(flyer: { x: number, y: number, z: number, yaw: number }) => { share: number, dx: number, dy: number, dz: number }} Where a flyer is, `y` at their eyes: `share` is 0 under the open
 *   sky and 1 within or in a door, and the rest are the metres to the middle of the way through that door. The same object is given each time.
 */
export function createCloseQuarters(buildings, { eye = 1.7 } = {}) {
  const told = { share: 0, dx: 0, dy: 0, dz: 0 },
    houses = buildings.map(given => {
      const known = typeof given === 'function' ? given : () => given,
        { at, turn, y, outline } = known(),
        [cos, sin] = [Math.cos(turn), Math.sin(turn)],
        toWorld = ([x, z]) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos],
        points = outline.map(toWorld),
        [mx, mz] = [0, 1].map(i => points.reduce((sum, point) => sum + point[i], 0) / points.length),
        read = doors =>
          doors
            .filter(({ barred }) => !barred)
            // (a glazed front is wider and higher than the doors in it: one goes in by those)
            .flatMap(({ x, z, y: over, nx, nz, ax, az, high, wide, opening, isOuter, ways = [{ off: 0, wide }] }) =>
              ways.map(way => {
                const [wx, wz] = toWorld([x + ax * way.off, z + az * way.off]);
                return {
                  x: wx,
                  z: wz,
                  y: y + over,
                  nx: nx * cos + nz * sin,
                  nz: nz * cos - nx * sin,
                  wide: Math.min(way.wide ?? opening.wide, wide ?? opening.wide),
                  high: Math.min(high ?? opening.high, opening.high),
                  isOuter,
                };
              }),
            );
      return {
        known,
        read,
        all: null,
        doors: [],
        x: mx,
        z: mz,
        far: Math.max(...points.map(([x, z]) => Math.hypot(x - mx, z - mz))) + FEELS[0],
      };
    }),
    feet = [0, 0, 0];
  let nearest = Infinity;

  function drawnBy({ x: wx, z: wz, y: sill, nx, nz, wide, high, isOuter }, { x, y, z, yaw }) {
    if (!isOuter && Math.abs(y - eye - sill) > STOREY) return;
    const [ox, oz] = [x - wx, z - wz],
      away = Math.hypot(ox, oz);
    if (away > FEELS[0]) return;
    const [lx, lz] = [-Math.sin(yaw), -Math.cos(yaw)],
      facing = away < BY ? 1 : -(lx * ox + lz * oz) / away,
      straight = Math.abs(lx * nx + lz * nz), // one who flies along the wall means no door in it
      share =
        sstep(FEELS[0], FEELS[1], Math.hypot(away, (y - eye - sill) * 0.5)) *
        sstep(FACED[0], FACED[1], facing) *
        sstep(0.35, 0.6, straight);
    told.share = Math.max(told.share, share);
    // (of two doors over one another, or side by side, the one they are level with and nearest to)
    const apart = away + Math.abs(y - eye - sill) * LEVEL;
    if (share < 0.05 || apart >= nearest) return;
    nearest = apart;
    const across = ox * -nz + oz * nx,
      slack = Math.max(0, wide / 2 - BESIDE),
      off = across - clamp(across, -slack, slack),
      top = Math.max(sill + eye, sill + high - BESIDE);
    told.dx = nz * off * share;
    told.dz = -nx * off * share;
    told.dy = (clamp(y, sill + eye, top) - y) * share;
  }
  return flyer => {
    const { x, y, z } = flyer;
    told.share = told.dx = told.dy = told.dz = 0;
    nearest = Infinity;
    feet[0] = x;
    feet[1] = y - eye;
    feet[2] = z;
    for (const house of houses) {
      if (Math.hypot(x - house.x, z - house.z) > house.far) continue;
      const building = house.known();
      if (building.doors !== house.all) Object.assign(house, { all: building.doors, doors: house.read(building.doors) });
      const isWithin = storeyAt(building, feet) !== null;
      if (isWithin) told.share = 1;
      for (const door of house.doors) if (isWithin || door.isOuter) drawnBy(door, flyer);
    }
    return told;
  };
}
