/**
 * Where a hall of rising rows stands in a room of a plan: how many rows, how its floor goes on to the room's walls and round its doors, and what of it one stands on.
 * Worker-safe.
 *
 * ```js
 * const frame = { x: 6, y: 0, z: 8, yaw: 0, wide: 12, deep: 16 },
 *   within = [[[0, 0], [0, 16], [12, 16], [12, 0]]],
 *   { at, begins, box } = placeHall({ rows: 9 }, frame, within),
 *   words = wordsOfHall({ rows: 9 }, box, begins);
 * ```
 *
 * @level part
 * @need raised rows set into a room, with floor up to its walls and a free way from each door
 * @module
 */

const FRESH = 0.02, // metres a prism may rise over what is found and still be one with it
  SPOT = [0.3, 0.6], // metres of a hall's floor between two places its height is asked at, along it and across
  ROW = 0.95, // metres from one row to the next
  SEAT = 0.56, // metres of a row to each who sits in it
  AISLES = 2.4, // metres of its breadth that are stairs
  STRIPS = { dark: 0x3a3835, light: 0xa8a294 },
  LEVEL = 0.3; // metres: a door so much higher than the room's floor leads on to the rows themselves

// From the building's frame into that of something that stands at `at`.
const into = ({ x, z, yaw }) => {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  return ([px, pz]) => [(px - x) * cos - (pz - z) * sin, (px - x) * sin + (pz - z) * cos];
};

/**
 * Where a hall stands: its stage's middle where the plan has it (`foot`), or at the wall across from the door, and how far its floor goes in its own frame.
 *
 * @param {object} hall The hall's words in the plan.
 * @param {number[]} [hall.foot] `[x, z]` of its stage's middle in the plan, metres.
 * @param {number} [hall.yaw] Which way its rows look, radians; to the wall across from the door unless told.
 * @param {number} [hall.gap=2.4] Metres of level floor between the first row and the stage.
 * @param {object | null} [hall.stage] Its stage, 2.6 m `deep` unless told; null for none.
 * @param {{ x: number, y: number, z: number, yaw: number, wide: number, deep: number }} frame The room's largest box (`boxesOfRoom`).
 * @param {number[][][]} within The room's floor within its walls, as convex pieces.
 * @returns {{ at: { x: number, y: number, z: number, yaw: number }, begins: number, box: number[] }} Its place, the first row's front in its own frame, and `[x0, x1, z0, z1]` of the room there.
 */
export function placeHall({ foot, yaw, gap = 2.4, stage }, frame, within) {
  const looks = yaw ?? frame.yaw + Math.PI,
    isAcross = Math.abs(Math.sin(looks - frame.yaw)) > 0.7,
    half = (isAcross ? frame.wide : frame.deep) / 2,
    stageDeep = stage === null ? 0.3 : (stage?.deep ?? 2.6),
    begins = foot ? -gap - stageDeep / 2 : half - gap - stageDeep - 0.05, // the first row's front
    [x, z] = foot ?? [frame.x, frame.z],
    corners = within.flat().map(into({ x, z, yaw: looks })),
    span = axis => [Math.min(...corners.map(each => each[axis])), Math.max(...corners.map(each => each[axis]))];
  return { at: { x, z, y: frame.y, yaw: looks }, begins, box: [...span(0), ...span(1)] };
}

// A dark strip on a light floor, a light one on a dark.
const stripOn = colour => (((colour >> 16) & 255) + ((colour >> 8) & 255) + (colour & 255) > 330 ? STRIPS.dark : STRIPS.light);

/**
 * The words of `tieredHall`: as many rows as so many people sit in, if that is what is told, and no more than there is room for.
 *
 * @param {object} hall The hall's words in the plan.
 * @param {number[]} [hall.foot] Left out of what is given back, as `yaw` and `toWalls`: they say where it stands, not what it is.
 * @param {number} [hall.yaw]
 * @param {boolean} [hall.toWalls=true]
 * @param {number | object} [hall.seats] For how many, as a number; else the words of its seats.
 * @param {number[]} box Of {@link placeHall}; `begins` likewise.
 * @param {number} begins
 * @param {number} [covering] Of the room's floor, sRGB: the rows bear the same unless their `floor` says otherwise, each edge marked by a strip one sees on it.
 * @returns {object}
 */
export function wordsOfHall({ foot: _, yaw: __, toWalls: ___, seats, ...told }, [x0, x1, z0], begins, covering) {
  const words =
    covering === undefined || told.floor?.floor !== undefined
      ? told
      : { ...told, floor: { floor: covering, edge: stripOn(covering), ...told.floor } };
  if (typeof seats !== 'number') return seats === undefined ? words : { ...words, seats };
  const { wide = Math.max(3, x1 - x0 - 0.4), deep = ROW } = words,
    rows = Math.max(1, Math.min(Math.ceil(seats / ((wide - AISLES) / SEAT)), Math.floor((begins - z0 - 0.3) / deep)));
  return { rows, ...words, wide, deep };
}

/**
 * What its floor goes on to, as `tieredHall` takes it for its `round`.
 *
 * @param {{ doors: object[] }} building Of `readBuilding`.
 * @param {object} room One of its rooms, with `hall` among what it is told; `toWalls: false` there leaves the rows free on all sides.
 * @param {number[][][]} within The room's floor within its walls, as convex pieces.
 * @param {{ at: object, begins: number }} placed Of {@link placeHall}.
 * @returns {{ walls: number[][][], doors: object[] } | undefined} The room in the frame of the rows, and the doors at the level of its floor: the middle `x`, `z`, how `wide`, and whether it lies `across` them, in a wall that runs along the rows.
 */
export function wallsRoundHall({ doors }, room, within, { at, begins }) {
  if (room.told.hall.toWalls === false) return undefined;
  const put = into(at),
    turn = into({ x: 0, z: 0, yaw: at.yaw });
  return {
    walls: within.map(piece => piece.map(put).map(([x, z]) => [x, z - begins])),
    doors: doors
      .filter(({ a, b, y }) => (a === room.id || b === room.id) && (y ?? room.y) - room.y < LEVEL)
      .map(door => {
        const [x, z] = put([door.x, door.z]),
          [nx, nz] = turn([door.nx, door.nz]);
        return { x, z: z - begins, wide: door.wide, across: Math.abs(nz) > Math.abs(nx) };
      }),
  };
}

/**
 * Its floor as prisms to stand on, and to walk under where nothing fills it.
 *
 * @param {ReturnType<import('../rooms/tiered-hall.js').tieredHall>} hall Of it are read `heightAt`, `rowsAt` (the rows alone), `underAt` (how high it is open underneath) `terraces` from the rows to the walls and the rectangular `stage`.
 * @param {number[]} box Of {@link placeHall}; `at` likewise.
 * @param {{ x: number, y: number, z: number, yaw: number }} at
 * @returns {{ points: number[][], y0: number, y1: number, floor: boolean }[]} In the building's frame.
 */
export function floorOfHall({ heightAt, rowsAt, underAt, terraces, stage }, [x0, x1, z0, z1], at) {
  const [along, across] = SPOT,
    [cos, sin] = [Math.cos(at.yaw), Math.sin(at.yaw)],
    prism = (points, low, high) => ({
      points: points.map(([x, z]) => [at.x + x * cos + z * sin, at.z - x * sin + z * cos]),
      ...{ y0: at.y + low, y1: at.y + high, floor: true },
    }),
    found = [];
  for (let z = z0; z < z1; z += along) {
    const middle = z + along / 2,
      // a strip that a bent row ends in goes on to the floor behind it
      highAt = x => rowsAt(x, middle) || (heightAt(x, middle) > 0 ? rowsAt(x, middle + along / 2) : 0),
      isLevel = (a, b) => Math.abs(a - b) < FRESH,
      // where between two places the floor changes: a step beside an aisle or the end of a row lies where it is drawn
      edgeOf = (from, to) => {
        const high = highAt(from);
        let [here, there] = [from, to];
        while (there - here > FRESH) {
          const half = (here + there) / 2;
          if (isLevel(highAt(half), high)) here = half;
          else there = half;
        }
        return there;
      };
    let [open, last] = [null, x0];
    for (let x = x0 + across / 2; x < x1; x += across) {
      const high = highAt(x);
      if (!isLevel(open?.high ?? 0, high)) {
        const edge = last < x && !isLevel(highAt(last), high) ? edgeOf(last, x) : x0;
        if (open) open.x1 = edge;
        open =
          high > FRESH
            ? {
                x0: Math.max(x0, edge - 2 * FRESH),
                x1,
                z0: z - FRESH,
                z1: Math.min(z1, z + along),
                high,
                low: Math.min(underAt(x, middle), high - 0.1),
              }
            : null;
        if (open) found.push(open);
      }
      last = x;
    }
    if (open && !isLevel(highAt(x1 - FRESH), open.high)) open.x1 = edgeOf(last, x1 - FRESH);
  }
  // (each lies a hair over its neighbours: no foot finds the seam)
  const floors = [
    ...found.map(each => prism([[each.x0, each.z0], [each.x0, each.z1], [each.x1, each.z1], [each.x1, each.z0]], each.low, each.high)), // prettier-ignore
    ...terraces.map(({ points, high }) => prism(points, 0, high)),
  ];
  // A stage can meet a landing at either end. Sampling it like a curved row leaves a gap or a lip there.
  if (stage) {
    const { x, z, wide, deep, high } = stage,
      left = x - wide / 2,
      right = x + wide / 2;
    floors.push(prism([[left, z], [left, z + deep], [right, z + deep], [right, z]], 0, high)); // prettier-ignore
  }
  return floors;
}
