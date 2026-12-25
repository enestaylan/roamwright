/**
 * What is seen through the windows of a vehicle of today, as parts on the `inside` of a body or a chassis: `carSeats`, with the dashboard and
 * the wheel, `doorCards`, and `busRoom` with rows of seats, poles and lamps. They are drawn near by only, but tell at every distance where
 * people sit (their joints `seats`, the driver's first), and `rendering/vehicles/vehicle-riders.js` seats them there. Worker-safe.
 *
 * ```js
 * const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
 * const { seats } = carSeats(into, { hip: 0.5, front: 1.6, rear: 2.5, dash: 1.1 }); // metres behind the nose
 * ```
 *
 * @level part
 * @need seats, a dashboard and a steering wheel, or the inside of a bus
 * @module
 */

import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart, needed } from '../builder/assemble.js';
import { jointOn } from './part-stuffs.js';
import { VEHICLE_FACE } from './vehicle-mesh.js';
import { addBar, addBox, addPad, addTube } from './vehicle-parts.js';

const { cloth, board, dial, bright, dark } = VEHICLE_FACE;

/** Where a driver's hands are, metres ahead of the hip joints and above them; and how high those are over the seat's height. */
export const DRIVES = Object.freeze({ hands: Object.freeze([0.46, 0.33]), hip: 0.08 });

const WHEEL_AT = [DRIVES.hands[0] + 0.035, DRIVES.hip + DRIVES.hands[1] - 0.045]; // the middle of the wheel from the seat

const HEAD = [0, 0.63, -0.13], // the middle of a sitting driver's head from the hips
  WINDOWS = 1.42; // metres over a room's floor that the middle of its windows is

// A seat with its head-rest; places are given by the hip, metres, `z` ahead.
function addSeat(mesh, x, y, z, wide = 0.5) {
  addPad(mesh, { at: [x, y - 0.09, z + 0.2], size: [wide, 0.16, 0.54], round: 0.06, tilt: -0.14, face: cloth });
  addPad(mesh, { at: [x, y + 0.24, z - 0.17], size: [wide, 0.66, 0.15], round: 0.065, tilt: 0.36, taper: 0.16, face: cloth });
  addPad(mesh, { at: [x, y + 0.66, z - 0.32], size: [wide * 0.54, 0.17, 0.1], round: 0.045, tilt: 0.3, face: cloth, few: true });
}

// Where those who sit in a room sit, `[x, y, z]` of their hips: the driver first, and the rest here and there, not row by row.
function placesIn({ rows, pitch, floor, wide, driver }, front) {
  const places = eachSeat({ rows, pitch, wide }).map(([x, s]) => [x, floor + SEAT + 0.05 + DRIVES.hip, front - s - 0.02]);
  places.sort((a, b) => scattered(a) - scattered(b));
  return driver === null ? places : [[wide * 0.24, floor + CAB + DRIVES.hip, front - driver], ...places];
}

const SEAT = 0.44, // metres over the floor a passenger's seat is, and a driver's
  CAB = 0.62;
const scattered = ([x, , z]) => (Math.abs(Math.sin(x * 12.9898 + z * 78.233)) * 43758.5453) % 1;

// Every passenger's seat in a room: how far from the middle, and how far behind the front.
function eachSeat({ rows, pitch, wide }) {
  const seats = [];
  for (const [a, b] of rows)
    for (let s = a; s < b; s += pitch)
      for (const side of [1, -1]) for (const from of [0.29, 0.71]) seats.push([side * (wide / 2 - from * 0.92), s]);
  return seats;
}

/**
 * Adds a steering wheel.
 *
 * @param {import('./vehicle-mesh.js').VehicleMesh} mesh What it is added to.
 * @param {number[]} at `[x, y, z]` of its middle, metres.
 * @param {object} [o]
 * @param {number} [o.radius=0.185] Metres.
 * @param {number} [o.tilt=0.42] How far it lies back from upright, radians.
 */
export function addSteeringWheel(mesh, [x, y, z], { radius = 0.185, tilt = 0.42 } = {}) {
  const on = (r, angle) => [x + Math.cos(angle) * r, y + Math.sin(angle) * r * Math.cos(tilt), z + Math.sin(angle) * r * Math.sin(tilt)];
  addTube(
    mesh,
    Array.from({ length: 20 }, (_, i) => on(radius, (i / 20) * TAU)),
    { thick: 0.015, face: board, closed: true, round: 6 },
  );
  addPad(mesh, { at: [x, y, z + 0.015], size: [0.13, 0.11, 0.05], round: 0.022, tilt: -tilt, face: board, few: true });
  for (const angle of [Math.PI * 1.5, 0.1, Math.PI - 0.1])
    addTube(mesh, [on(0.05, angle), on(radius, angle)], { thick: 0.014, face: board, round: 4 });
  addTube(
    mesh,
    [
      [x, y, z + 0.03],
      [x, y - 0.12, z + 0.32],
    ],
    { thick: 0.035, face: board, round: 6 },
  );
}

// The floor, the dashboard, the wheel, the mirror and the seats of a car.
function furnishCar(mesh, { hip, front: ahead, rear, aside, dash, dashTop }, front, wide, glass) {
  const at = back => front - back,
    wheel = [aside, hip + WHEEL_AT[1], at(ahead) + WHEEL_AT[0]],
    deep = Math.min(0.5, Math.max(0.12, dash - 0.2)); // a dashboard close behind the nose is a shallow one
  // the floor and the tunnel hide the road
  addBox(mesh, [-wide / 2, hip - 0.26, at((rear || ahead) + 0.75)], [wide / 2, hip - 0.21, at(dash - 0.45)], dark);
  addPad(mesh, {
    at: [0, dashTop - 0.13, at(dash - 0.23 + (0.5 - deep) / 2)],
    size: [wide, 0.25, deep],
    round: 0.075,
    tilt: 0.08,
    face: board,
  });
  addPad(mesh, { at: [0, dashTop - 0.33, at(dash - 0.12)], size: [wide * 0.98, 0.3, 0.3], round: 0.05, face: board, few: true });
  addPad(mesh, { at: [aside, dashTop + 0.005, at(dash - 0.07)], size: [0.36, 0.09, 0.17], round: 0.04, face: board, few: true });
  addPad(mesh, { at: [0, dashTop + 0.015, at(dash - 0.06)], size: [0.27, 0.16, 0.014], round: 0.007, tilt: 0.12, face: dial, few: true });
  addPad(mesh, { at: [0, dashTop + 0.015, at(dash - 0.072)], size: [0.28, 0.17, 0.016], round: 0.007, tilt: 0.12, face: board, few: true });
  addPad(mesh, { at: [0, hip - 0.06, at(lerp(dash, ahead, 0.55))], size: [0.2, 0.22, 0.8], round: 0.04, face: board, few: true });
  addSteeringWheel(mesh, wheel);
  if (glass) addPad(mesh, { at: [0, glass.y - 0.05, at(glass.s + 0.06)], size: [0.21, 0.06, 0.025], round: 0.012, face: board, few: true });
  for (const side of aside ? [1, -1] : [1]) addSeat(mesh, side * aside, hip, at(ahead));
  if (rear) {
    addPad(mesh, { at: [0, hip - 0.07, at(rear) + 0.2], size: [wide * 0.92, 0.17, 0.5], round: 0.06, tilt: -0.12, face: cloth });
    addPad(mesh, { at: [0, hip + 0.26, at(rear) - 0.16], size: [wide * 0.92, 0.62, 0.15], round: 0.06, tilt: 0.38, face: cloth });
    for (const x of [-aside, 0, aside])
      addPad(mesh, { at: [x, hip + 0.62, at(rear) - 0.31], size: [0.25, 0.14, 0.09], round: 0.04, tilt: 0.3, face: cloth, few: true });
  }
}

// The floor of a bus or a car of a tram, its rows of seats, its poles and two lines of lamps.
function furnishRoom(mesh, { front, along: [from, to], wide, floor, roof, rows, pitch, driver, axles, radius, covered }) {
  const at = back => front - back,
    room = radius + 0.1;
  // the floor draws in where the wheels are, and boxes stand over them
  addBox(mesh, [-wide / 2 + 0.36, floor - 0.06, at(to)], [wide / 2 - 0.36, floor, at(from)], dark);
  [from, ...axles.flatMap(s => [s - room, s + room]), to].forEach((s, i, all) => {
    if (i % 2 || all[i + 1] <= s) return;
    for (const side of [-1, 1])
      addBox(
        mesh,
        [side < 0 ? -wide / 2 : wide / 2 - 0.36, floor - 0.06, at(all[i + 1])],
        [side < 0 ? -wide / 2 + 0.36 : wide / 2, floor, at(s)],
        dark,
      );
  });
  for (const s of axles)
    for (const side of [1, -1]) {
      // open to the wheel that turns in it, if that is seen in an arch
      const top = radius * 2 + 0.08,
        [outer, inner] = [side * (wide / 2), side * (wide / 2 - 0.38)],
        [ahead, behind] = [at(s) + room, at(s) - room],
        over = [
          [floor, ahead],
          [top, ahead],
          [top, behind],
          [floor, behind],
        ];
      mesh.grid(
        [outer, inner].map(x => over.map(([y, z]) => [x, y, z])),
        () => board,
        side > 0,
      );
      for (const x of covered ? [inner, outer] : [inner])
        mesh.grid(
          [floor, top].map(y => [ahead, behind].map(z => [x, y, z])),
          () => board,
          side > 0 === (x === inner),
        );
    }
  for (const side of [1, -1])
    addPad(mesh, {
      at: [side * wide * 0.2, roof - 0.03, at((from + to) / 2)],
      size: [0.16, 0.03, to - from - 0.3],
      round: 0.01,
      face: bright,
      mark: [5, 0, 0],
      few: true,
    });
  for (const [x, s] of eachSeat({ rows, pitch, wide })) {
    addPad(mesh, { at: [x, floor + SEAT, at(s)], size: [0.42, 0.07, 0.4], round: 0.025, face: cloth, few: true });
    addPad(mesh, { at: [x, floor + 0.75, at(s) - 0.21], size: [0.42, 0.62, 0.06], round: 0.025, tilt: 0.14, face: cloth, few: true });
  }
  for (let s = from + 0.9; s < to - 0.4; s += 1.7)
    for (const side of [1, -1])
      addBar(mesh, [side * 0.42, floor, at(s)], [side * 0.42, roof, at(s)], { thick: 0.017, face: bright, round: 5 });
  if (driver !== null) {
    const hip = [wide * 0.24, floor + CAB, at(driver)],
      wheel = [hip[0], hip[1] + WHEEL_AT[1] - 0.02, hip[2] + WHEEL_AT[0]];
    addSeat(mesh, ...hip);
    addPad(mesh, { at: [0, floor + 0.62, at(driver) + 0.86], size: [wide * 0.94, 0.42, 0.42], round: 0.08, face: board, few: true });
    addSteeringWheel(mesh, wheel, { radius: 0.23, tilt: 1 });
  }
}

// Joints for those who sit at the places, in the part's frame.
const seated = (told, places) => places.map(place => jointOn(told, place));

/**
 * The seats of a car or a van with all that is before them. `hip` is how high the front seats are over the road, `front` where the hips of
 * those in front are and `rear` those of the bench behind, metres behind the vehicle's front (no bench if not said), `aside` how far from
 * the middle one sits (0 for a single seat), `dash` where the dashboard ends towards the driver and `dashTop` how high it is. `wide` is the
 * breadth inside, by the body's if not said.
 *
 * Its joints: `seats`, the driver's first, and `head`, the middle of the driver's head.
 */
export const carSeats = definePart(
  'carSeats',
  {
    hip: [0.5, 0.1, 4, 'm'],
    front: [2.2, 0, 30, 'm'],
    rear: [null, 0, 30, 'm'],
    aside: [0.36, 0, 2, 'm'],
    dash: [1.6, 0, 30, 'm'],
    dashTop: [1, 0.2, 5, 'm'],
    wide: [null, 0.3, 4, 'm'],
  },
  ({ mesh, level }, told) => {
    const { fits, hip, front: ahead, rear, aside } = told,
      front = fits?.front ?? 0,
      y = hip + DRIVES.hip,
      places = [[aside, y, front - ahead]];
    if (aside) places.push([-aside, y, front - ahead]);
    if (rear) places.push([-aside, y, front - rear], [aside, y, front - rear]);
    if (!level) mesh.at(told.at, ([, , z]) => furnishCar(mesh, told, front + z, told.wide ?? (fits?.wide ?? 1.7) - 0.32, fits?.hang?.()));
    return { seats: seated(told, places), head: jointOn(told, [aside + HEAD[0], y + HEAD[1], front - ahead + HEAD[2]]) };
  },
);

/** The lining of the doors, up to the windows, on the `skin` of a body with a cabin. */
export const doorCards = definePart('doorCards', {}, ({ mesh, level }, { fits }) => {
  const { at, cabin, front } = needed(fits, 'lay', 'doorCards line the "skin" of a body');
  if (level || !cabin) return {};
  const n = 14,
    along = Array.from({ length: n + 1 }, (_, i) => cabin.point(1, -0.72, -0.94 + (1.8 * i) / n)),
    before = mesh.frame;
  mesh.frame = at;
  for (const half of [1, -1])
    mesh.grid(
      [
        [0.012, 0.012],
        [0.05, 0.02],
        [0.085, -0.02],
        [0.1, -0.4],
      ].map(([inwards, up]) => along.map(p => [(p.x - inwards) * half, p.y + up, front - p.s])),
      () => board,
      half < 0,
      true,
    );
  mesh.frame = before;
  return {};
});

/**
 * The inside of a bus or a car of a tram. `along` is where it begins and ends, `rows` the stretches with seats and `driver` where the driver
 * sits (nobody if not said), all metres behind the vehicle's front; `floor` and `roof` are heights over the road, `wide` its breadth and
 * `pitch` metres from row to row.
 *
 * Its joints: `seats`, the driver's first, and `head`, the height one looks in at.
 */
export const busRoom = definePart(
  'busRoom',
  {
    along: [[0.5, 8]],
    rows: [[[2, 7]]],
    floor: [0.42, 0.05, 5, 'm'],
    roof: [2.6, 0.5, 8, 'm'],
    wide: [2.3, 0.5, 6, 'm'],
    pitch: [0.8, 0.4, 5, 'm'],
    driver: [null, 0, 40, 'm'],
  },
  ({ mesh, level }, told) => {
    const { front = 0, axles = [], radius = 0, covered } = told.fits ?? {};
    if (!level) mesh.at(told.at, ([, , z]) => furnishRoom(mesh, { ...told, front: front + z, axles, radius, covered }));
    return { seats: seated(told, placesIn(told, front)), head: jointOn(told, [0, told.floor + WINDOWS, 0]) };
  },
);
