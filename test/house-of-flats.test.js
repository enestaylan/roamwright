/** A house of flats from outside: loggias cut into it, balconies that go round a corner, windows only where the land leaves them open, and what hangs on its walls. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces, SURFACE, wallFrame } from '../geometry/builder/city-surface.js';
import { buildBowedBalcony } from '../geometry/premises/bowed-balcony.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { closedSquares } from '../geometry/premises/closed-squares.js';
import { houseBody } from '../geometry/premises/house-body.js';
import { HOUSE_FITTINGS } from '../geometry/towns/house-fittings.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';

const OUTLINE = [[0, 0], [0, 12], [30, 12], [30, 0]], // prettier-ignore
  WINDOWS = { every: 3, width: 1.2, sill: 0.9, head: 2.3 },
  flats = (look, more = {}, groundAt = () => 0) =>
    houseBody({ points: OUTLINE, storeys: [3, 3, 3], colour: 0xe8e2d2, look: 'flats', y: 0, ...more }, { looks: { flats: { windows: WINDOWS, ...look } }, groundAt }); // prettier-ignore
const reachOf = ({ position }) =>
  position.reduce((all, value, i) => (all[i % 3].push(value), all), [[], [], []]).map(list => [Math.min(...list), Math.max(...list)]);

test('a loggia goes into the house, its door and window in the wall behind it, and no window of the front in its way', () => {
  const building = readBuilding(
      flats({ loggias: { every: 10, wide: 4, deep: 1.6, least: 15, window: { wide: 1.2, sill: 0.9, head: 2.2, off: 1 } } }),
    ),
    { painted, panes } = buildOutside(building),
    front = building.fronts.find(({ from, to }) => Math.abs(from[0] - to[0]) > 20 && from[1] > 6),
    loggias = front.holes.filter(({ kind }) => kind === 'loggia');
  assert.equal(new Set(loggias.map(({ storey }) => storey)).size, 2, 'over the ground floor');
  assert.ok(loggias.length >= 4);
  for (const { u0, u1, storey, inner } of loggias) {
    assert.equal(inner.length, 2);
    assert.ok(inner.every(hole => hole.u0 > u0 && hole.u1 < u1));
    assert.ok(front.holes.every(hole => hole.kind === 'loggia' || hole.storey !== storey || hole.u1 < u0 || hole.u0 > u1));
  }
  assert.equal(painted.faces, panes.length);
  const { position } = painted.parts(),
    deep = Array.from({ length: painted.faces }, (_, i) => position[i * 12 + 2]).filter(z => Math.abs(z - (12 - 1.7)) < 0.05);
  assert.equal(deep.length, loggias.length * 2, 'their panes lie as deep as the wall behind');
});

test('a balcony with a rounded corner keeps within its depth and is round there', () => {
  const faces = new CityFaces().use(SURFACE.render, [1, 1, 1]);
  faces.place(wallFrame([0, 0], [12, 0], 0).frame);
  buildBowedBalcony(faces, [2, 7], 3, { depth: 1.8, round: [0, 1.4], trim: { surface: SURFACE.render, colour: [0.8, 0.8, 0.8], wear: 0.3 }, columns: { at: [6], radius: 0.08, foot: 0, top: 3 } }); // prettier-ignore
  const { position } = faces.parts(),
    [xs, ys, zs] = reachOf(faces.parts());
  assert.ok(xs[0] > 1.99 && xs[1] < 7.01 && zs[1] < 1.81 && ys[0] > -0.01 && ys[1] < 3.9);
  for (let i = 0; i < position.length; i += 3) {
    const [u, out] = [position[i] - 5.6, position[i + 2] - 0.4];
    if (u > 0 && out > 0) assert.ok(Math.hypot(u, out) < 1.41, `a corner at ${position[i]}, ${position[i + 2]}`);
  }
  assert.ok(position.every(Number.isFinite));
});

test('a house in a slope has windows in its cellar only where the land leaves them open', () => {
  const building = readBuilding(flats({}, { cellars: 1, storeys: [3, 3, 3], y: 6, isInSlope: true }, (x, z) => 6 - z * 0.3)),
    cellar = building.cellars ?? 2,
    low = side => building.fronts.filter(({ from, to }) => Math.abs(from[0] - to[0]) > 20 && from[1] > 6 === side)[0].holes.filter(({ kind, storey }) => kind === 'window' && storey < cellar); // prettier-ignore
  assert.equal(low(false).length, 0, 'uphill the land stands before them');
  assert.ok(low(true).length > 5, 'downhill they look out');
});

test('what hangs on the walls of a house is built with it, each thing in its place', () => {
  for (const [kind, more, most] of [
    ['houseNumber', { text: '22' }, 0.05],
    ['doorSteps', { drop: 1.2 }, 4],
    ['eaveStruts', { long: 8 }, 1],
    ['rainPipe', { high: 8, reach: 0.7 }, 0.8],
    ['wallCables', { long: 8, down: 2 }, 0.05],
    ['tiledPorch', {}, 3],
    ['roofAerial', { dish: true }, 0.8],
    ['slopePanels', { slope: 0.4, rows: [{ along: 1, up: 0.2, count: 6 }] }, 0],
  ]) {
    const faces = new CityFaces();
    buildFitting(faces, { kind, x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.4, ...more });
    const [, , out] = reachOf(faces.parts());
    assert.ok(faces.faces > 4 && out[1] <= most, `${kind} reaches ${out[1]} m out`);
    assert.ok(kind in HOUSE_FITTINGS);
  }
  const plan = flats({}),
    [bare] = closedSquares([plan]),
    [dressed] = closedSquares([{ ...plan, fittings: [{ kind: 'houseNumber', text: '7', x: 9, y: 4, z: 12, ax: 1, az: 0, pick: 0.1 }] }]);
  assert.ok(dressed.walls.faces > bare.walls.faces);
});

test('panels to the sun lie along the slope of a roof, each row farther up, as many as told', () => {
  const faces = new CityFaces(),
    slope = 0.4,
    rows = [
      { along: 1, up: 0.2, count: 6 },
      { along: 2, up: 2, count: 4 },
    ];
  buildFitting(faces, { kind: 'slopePanels', x: 5, y: 9, z: 0, ax: 1, az: 0, pick: 0.1, slope, rows });
  const { position } = faces.parts(),
    [xs, ys, zs] = reachOf(faces.parts());
  assert.ok(Math.abs(xs[0] - 6) < 0.05 && Math.abs(xs[1] - 12) < 0.05, `${xs}`);
  assert.ok(zs[1] <= -0.19 && zs[0] < -3 && ys[1] > 10.3, 'up the slope behind the wall');
  for (let i = 0; i < position.length; i += 3) {
    const over = position[i + 1] - 9 + slope * position[i + 2];
    assert.ok(over > 0.01 && over < 0.12, `${over.toFixed(3)} m over the tiles`);
  }
  const glass = Array.from({ length: faces.faces }, (_, f) => position.slice(f * 12, f * 12 + 12)).filter(
    corners =>
      Math.max(...[0, 3, 6, 9].map(k => corners[k])) - Math.min(...[0, 3, 6, 9].map(k => corners[k])) > 0.9 &&
      corners[7] - corners[1] > 0.4,
  );
  assert.equal(glass.length, 10);
});

test('a railing before a window that goes down to the floor ends at its height under a hand rail', () => {
  const highest = high => {
    const guard = { upright: true, bars: 7, out: 0.4, high },
      plain = buildOutside(readBuilding(flats({ windows: WINDOWS }))).faces.parts().position,
      { position } = buildOutside(readBuilding(flats({ windows: { ...WINDOWS, guard } }))).faces.parts(),
      kept = new Set(Array.from({ length: plain.length / 3 }, (_, i) => plain.slice(i * 3, i * 3 + 3).join())),
      own = Array.from({ length: position.length / 3 }, (_, i) => position.slice(i * 3, i * 3 + 3)).filter(
        point => !kept.has(point.join()),
      );
    return Math.max(...own.filter(([, y]) => y < 3).map(([, y]) => y));
  };
  assert.ok(Math.abs(highest() - WINDOWS.head) < 0.01, 'a grille goes up to the head of the window');
  assert.ok(Math.abs(highest(1) - WINDOWS.sill - 1) < 0.01, `${highest(1)}`);
});
