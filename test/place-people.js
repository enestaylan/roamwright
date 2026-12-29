// A square before two houses, with broad steps, a lawn, benches, tables and a kiosk, and people who come, stay and go by the hour of the page. `?count=` how many, `?rain` in the
// rain; `?poses` all the ways of resting side by side with all that hands do there.
import { BARE_PAGE, createWorld } from 'roamwright';
import { CityFaces, SURFACE, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { STUDENT_LOOKS } from 'roamwright/geometry/people/looks-students.js';
import { wardrobeOf } from 'roamwright/geometry/people/peoples-today.js';
import { buildTableSet, tableSeats } from 'roamwright/geometry/towns/pavement-tables.js';
import { stepStand } from 'roamwright/geometry/towns/step-stand.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { AT_REST, PASTIMES } from 'roamwright/motion/people/pastimes.js';
import { lessonHours } from 'roamwright/motion/towns/place-hours.js';
import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';
import { ringOf, rowAlong, strewn } from 'roamwright/motion/towns/place-spots.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';

const asked = new URLSearchParams(location.search),
  box = (x0, z0, x1, z1) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], // prettier-ignore
  LAWN = box(16, -10, 40, 22),
  stand = stepStand({ x: -4, z: -15, yaw: 0, width: 16, deep: 4.2, high: 1.8, steps: 4, sides: 'none' }),
  BENCHES = [-20, -14, 6, 12].map(x => ({ kind: 'bench', x, y: 0, z: 13, ax: 1, az: 0, pick: 0.4 })),
  TABLES = [[-22, -4], [-22, 0], [-18.5, -2], [-18.5, 3]].map(([x, z], i) => ({ x, y: 0, z, turn: i * 0.7, pick: i * 0.23, seats: 4, size: 0.8, height: 0.74, isStone: false, top: 0x9a7b55 })), // prettier-ignore
  WALL = { line: [[15.6, 20], [15.6, -8]], high: 0.46 }, // prettier-ignore
  OUT = { read: 2, type: 1, phone: 2, eat: 1, chat: 4 };

const square = ({ groundAt }) => [
  createPlacePeople({
    ways: [
      { line: [[-44, 6], [-24, 6], [0, 5], [13, 6]], width: 6 }, // prettier-ignore
      { line: [[13, 6], [13, 30]], width: 3 }, // prettier-ignore
      { line: [[13, 6], [12.6, -16], [12, -24]], width: 4 }, // prettier-ignore
      { line: [[0, 5], [-2, 24]], width: 5 }, // prettier-ignore
      { line: [[-24, 6], [-25, -18]], width: 4 }, // prettier-ignore
      { line: [[13, 30], [-2, 24], [-26, 25]], width: 3 }, // prettier-ignore
    ],
    doors: [
      ...[{ x: -44, z: 6 }, { x: -26, z: 25 }, { x: 12, z: -25, yaw: 0 }], // prettier-ignore
      ...[{ x: -25, z: -19, yaw: 0, busy: 2 }, { x: 13, z: 31, yaw: Math.PI, busy: 2 }], // prettier-ignore
    ],
    stays: [
        ...strewn({ area: LAWN, count: 26, seed: 4, facing: Math.PI, busy: 2 }),
        ...rowAlong({ line: WALL.line, y: WALL.high, perch: WALL.high, rest: 'ground', back: 0.05, at: OUT, seed: 2 }),
        ...BENCHES.map(({ x, z }) => ({ spots: [-0.4, 0.35].map(by => ({ x: x + by, z, yaw: Math.PI })), rest: 'sit', at: OUT })),
        ...TABLES.map(table => ({ spots: tableSeats(table).map(({ x, y, z, yaw }) => ({ x, y, z, yaw, table: table.height })), rest: 'sit', at: { dine: 2, type: 1, listen: 1, chat: 3 }, by: [] })),
        ...stepSeats(),
        ...[[-6, 0], [4, 9.5], [-12, 10], [8, -2]].map(([x, z], i) => ringOf({ x, z, count: 2 + (i % 2), wide: 0.55, turn: i, rest: 'talk', minutes: [1, 4] })), // prettier-ignore
      ], // prettier-ignore
    queues: [{ line: [[5.4, -7.8], [5.4, -1], [2, 0]], serves: 10 }], // prettier-ignore
    heightAt: groundAt,
    blocks: BENCHES.map(({ x, z }) => ({ x, z, r: 1.1 })),
    isRaining: () => asked.has('rain'),
    day: { out: lessonHours({ first: 8.5, long: 5 / 6, gap: 1 / 6, count: 9, during: 0.55 }), stay: [[8, 0.2], [11, 0.6], [16, 0.7], [20, 0.5]] }, // prettier-ignore
    count: Number(asked.get('count') ?? 180),
    seed: 5,
  }),
];
// by parties on the broad steps
function stepSeats() {
  const parties = new Map();
  for (const seat of stand.seats({ taken: 0.8, seed: 3, from: 1 })) {
    const key = `${seat.y}|${Math.round(seat.x / 2.2)}`;
    parties.set(key, [...(parties.get(key) ?? []), seat]);
  }
  return [...parties.values()].map(seats => ({
    spots: seats.map(({ x, y, z, yaw, perch }) => ({ x, y, z, yaw, perch })),
    ...{ rest: 'ground', at: OUT, by: [[seats[0].x, -11.5]] },
  }));
}
// every way of resting in a row of its own, doing each thing in turn
function poses({ groundAt }) {
  const figures = [...AT_REST].flatMap((rest, row) =>
    ['', ...PASTIMES].map((at, i) => ({
      ...{ ax: (i - 4) * 1.6, az: row * 2.6 - 4, yaw: 0, role: rest, at, ph: i * 2.1 + row, s: 1, home: 1, out: 1, doing: 1, settled: 1 },
      ...{ table: rest === 'sit' && at !== 'eat' && i % 2 ? 0.74 : 0, talk: at === 'chat' ? { id: 2, seat: 0, to: [0, 0.5] } : null, bag: rest === 'cross' && i % 3 === 0 },
      ground: groundAt(0, 0),
    })),
  ); // prettier-ignore
  return [{ figures, middle: { x: 0, z: 0 }, reach: 20, update() {} }];
}

const VIEWS = asked.has('poses')
  ? [...AT_REST].map((rest, row) => ({ name: rest, eye: [-3, 1.5, row * 2.6 - 4 + 4.2], look: [-1.5, 0.5, row * 2.6 - 4] }))
  : [
      { name: 'square', eye: [-14, 1.7, 18], look: [6, 1, -8] },
      { name: 'lawn', eye: [14, 1.7, -8], look: [30, 0.3, 8] },
      { name: 'steps', eye: [-5, 1.6, -5.5], look: [-4, 1, -15] },
      { name: 'tables', eye: [-14.5, 1.6, -4], look: [-21, 0.7, 0] },
      { name: 'above', eye: [-20, 16, 30], look: [6, 0, 0] },
    ];

function build(world) {
  const faces = new CityFaces(),
    house = (x, z, wide, high, deep) => {
      faces.place(wallFrame([x, z], [x + 1, z], 0).frame);
      faces.use(SURFACE.stone, C(0xb9a88e), 0.4);
      faces.slab([-wide / 2, wide / 2], [0, high], [-deep / 2, deep / 2], 63);
    };
  if (!asked.has('poses')) {
    for (const bench of BENCHES) buildFitting(faces, bench);
    for (const table of TABLES) buildTableSet(faces, table);
    house(-25, -24, 14, 9, 8.6);
    house(8, 35.4, 26, 7, 8);
    house(5.4, -9.2, 2.6, 2.7, 1.6);
    house(15.35, 6, 0.5, WALL.high, 28);
  }
  world.worldGroup.add(cityMesh(faces, createCityMaterial(world.land.uniforms)));
}

window.world = await createWorld({
  ...{ name: 'The square', views: VIEWS, seed: 3, build },
  ...{ sky: { hour: Number(asked.get('hour') ?? 12.4), dayMinutes: 0 }, trees: false, houses: false },
  workers: { script: new URL('./place-people-worker.js', import.meta.url) },
  land: given =>
    createLaidLand({
      ...{ ...given, size: 128 },
      base: { surface: 'grass', colour: 0x66803a, wear: 0.4 },
      areas: asked.has('poses')
        ? [{ points: box(-12, -8, 12, 14), y: 0, surface: 'grass', colour: 0x5f7a36 }]
        : [
            { points: box(-46, -20, 15.2, 31.5), y: 0, surface: 'flags', colour: 0xa39a8a },
            { points: LAWN, y: 0.02, surface: 'grass', colour: 0x5c7a34 },
            ...stand.areas,
          ],
    }),
  people: {
    createCrowds: dressedPeople({ looks: wardrobeOf({ season: 'warm', city: 'turkish', looks: STUDENT_LOOKS }), city: 'turkish' }),
    clothes: [0xd8d4c8, 0x23262e, 0x7d2f34, 0x2f4a6d, 0x55705a, 0xb98a3a, 0x8b8f96, 0xa7b7c9, 0x6b4a6e, 0xc9b7a0],
    movers: asked.has('poses') ? poses : square,
  },
  ...BARE_PAGE,
  onFrame(seconds, { people, canvas }) {
    const told = people.movers[0].told?.() ?? {};
    Object.assign(canvas.dataset, told);
  },
});
