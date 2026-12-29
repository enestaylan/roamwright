/**
 * Houses that hold whoever goes about among them, from their footprints and a few plain shapes over them: a flyer is stopped at their walls, roofs and chimneys
 * and set on them, and a walker walks round them, or over the roof they came down on.
 *
 * ```js
 * const spaces = createSpaces({ id: 'valley' });
 * const points = [[0, 0], [8, 0], [8, 6], [0, 6]],
 *   ridge = { points, y0: 7, slopes: [[0, 0.5, 7], [0, -0.5, 10]] }; // up from both long sides, half a metre to a metre
 * const takeAway = addHouses(spaces, [{ points, y0: 0, y1: 7, over: [ridge] }]);
 * ```
 *
 * @level world
 * @need houses that nobody walks or flies through
 * @module
 */
import { solidPrism } from './solid-field.js';
import { solidUnder, solidsTogether } from './sloped-solid.js';

const STEP_UP = 0.3; // metres over the feet at which a walker feels a wall, so that a doorstep is none

const CELL = 24; // metres: the houses are looked for by the ground they stand on

const partsOf = ({ over = [], ...walls }) => [solidPrism(walls), ...over.map(solidUnder)];

// A house and what stands on it, as one. One that gives its `parts` later is asked for them when somebody first comes within its `bounds`; those that are there only while `stands` says
// so are nowhere else.
function solidOf(house) {
  const { parts, stands = () => true } = house;
  let solid = parts ? null : solidsTogether(partsOf(house));
  const bounds = { ...(solid?.bounds ?? house.bounds) },
    made = () => {
      if (!solid) {
        solid = solidsTogether(parts().flatMap(partsOf));
        Object.assign(bounds, solid.bounds);
      }
      return solid;
    };
  return {
    bounds,
    grain: 0.05,
    flightOnly: true,
    stands,
    parts: () => made().parts,
    distance: (x, y, z) => (stands() ? made().distance(x, y, z) : Infinity),
    topAt: (x, z, limit) => (stands() ? made().topAt(x, z, limit) : -Infinity),
    shutIn: (x, y, z) => (stands() ? made().shutIn(x, y, z) : -Infinity),
  };
}

// Which of the houses may be near a place.
function byGround(solids, room) {
  const cells = new Map(),
    cellOf = value => Math.floor(value / CELL);
  for (const solid of solids) {
    const { x, z, r } = solid.bounds,
      reach = r + room;
    for (let ix = cellOf(x - reach); ix <= cellOf(x + reach); ix++)
      for (let iz = cellOf(z - reach); iz <= cellOf(z + reach); iz++) {
        const key = `${ix},${iz}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(solid);
      }
  }
  return (x, z) => cells.get(`${cellOf(x)},${cellOf(z)}`) ?? [];
}

// Whether a part is a wall to one whose feet are so high: one stands on what is no higher than a step, and its slope is no wall.
const isWall = (part, x, z, feet) => {
  const top = part.topAt(x, z);
  return (top === -Infinity ? part.highest : top) > feet + STEP_UP;
};

/**
 * Stands houses in a `createSpaces` registry.
 *
 * @param {object} spaces The registry; `createPlayer` reads it.
 * @param {{ points: number[][], y0: number, y1: number, over?: object[], stands?: () => boolean }[]} houses Each one's outline as `[x, z]` points and the heights of the foot and the top of its walls,
 *   metres; `over`: what stands on them, each as `solidUnder` takes it (`solidsOfHouse` of geometry/towns/city-solids.js tells a town's); `stands` says whether it is there now, for a gate that opens.
 *   One of a big town gives `parts`, a function that gives such houses, and `bounds`, a ball `{ x, y, z, r }` none of them reaches out of: it is worked out when somebody first comes near.
 * @param {object} [options]
 * @param {number} [options.room=0.4] Metres a walker keeps off a wall.
 * @returns {() => void} Takes them all away again.
 */
export function addHouses(spaces, houses, { room = 0.4 } = {}) {
  const solids = houses.map(solidOf),
    around = byGround(solids, room);
  const undo = solids.map(solid => spaces.solids.add(solid));
  const isNear = ({ bounds }, x, z) => Math.hypot(x - bounds.x, z - bounds.z) < bounds.r + room;
  undo.push(
    spaces.addOverhead({
      ground: (x, z, limit) => {
        let top = -Infinity;
        for (const solid of around(x, z)) if (isNear(solid, x, z)) top = Math.max(top, solid.topAt(x, z, limit));
        return top;
      },
      // a step that leads nearer a wall than their own width; one who is that near already may always walk away
      wall: (x, z, toX, toZ, feet) =>
        around(toX, toZ).some(solid => {
          if (!isNear(solid, toX, toZ) || !solid.stands()) return false;
          return solid.parts().some(part => {
            if (!isWall(part, toX, toZ, feet)) return false;
            const after = part.distance(toX, feet + STEP_UP, toZ);
            return after < room && after < part.distance(x, feet + STEP_UP, z);
          });
        }),
    }),
  );
  return () => undo.forEach(away => away());
}
