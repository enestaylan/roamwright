import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { COURT_GAMES, ballCourt, buildLightMast, footballField } from '../geometry/towns/ball-court.js';
import { buildMembraneHall } from '../geometry/towns/membrane-hall.js';

const spanOf = (list, axis) => [Math.min(...list.map(point => point[axis])), Math.max(...list.map(point => point[axis]))];

test('a court of every game has its floor, its lines within it, and what one plays at', () => {
  for (const game of COURT_GAMES) {
    const court = ballCourt({ game, at: [10, -5], turn: 0.7, y: 2, lights: 2, fence: { gates: [[3, 5]] } }),
      [floor, ...lines] = court.areas,
      faces = new CityFaces(),
      { lamps, solids } = court.build(faces);
    assert.ok(lines.length > 3 && court.areas.every(({ y }) => y === 2), game);
    for (const axis of [0, 1]) {
      const [low, high] = spanOf(floor.points, axis);
      for (const { line } of lines) assert.ok(spanOf(line, axis)[0] >= low - 0.01 && spanOf(line, axis)[1] <= high + 0.01, game);
    }
    assert.equal(lamps.length, 2);
    assert.ok(faces.faces > 100 && solids.length > 4);
  }
  assert.throws(() => ballCourt({ game: 'polo', at: [0, 0] }), /football, tennis, basketball/);
});

test('a small field has small goals and boxes that fit into it', () => {
  const small = footballField(38, 20),
    full = footballField(105, 68);
  assert.equal(full.goal, 7.32);
  assert.ok(small.goal >= 3 && small.goal < 5);
  for (const { long, wide, lines } of [small, full])
    for (const { box } of lines.filter(each => each.box)) assert.ok(box[3] < wide && Math.abs(box[0]) + box[2] / 2 <= long / 2 + 1e-9);
});

test('a tent hall stands on its ground as wide, long and high as it is told, and a mast looks where it is told', () => {
  const faces = new CityFaces(),
    { solids } = buildMembraneHall(faces, { x: 5, z: 5, y: 1, wide: 20, long: 30, high: 8 }),
    { position } = faces.parts(),
    at = axis => Array.from(position).filter((_, i) => i % 3 === axis);
  assert.ok(Math.abs(Math.max(...at(1)) - 9) < 0.1 && Math.abs(Math.min(...at(1)) - 1) < 1e-6);
  assert.ok(Math.abs(Math.max(...at(0)) - 15) < 0.1 && Math.abs(Math.min(...at(2)) + 10) < 0.1);
  assert.equal(solids.length, 1);
  const { lamps } = buildLightMast(new CityFaces(), { x: 0, y: 0, z: 0, looks: Math.PI / 2, high: 20 });
  assert.ok(lamps[0].x > 0.3 && Math.abs(lamps[0].z) < 1e-6 && lamps[0].y === 20);
});
