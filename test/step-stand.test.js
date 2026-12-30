// A stand of steps: one stands on each of its steps, it spreads as asked, its sides hold a walker, and its three forms are three.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { layGround } from '../geometry/ground/laid-ground.js';
import { stepStand } from '../geometry/towns/step-stand.js';
import { insidePolygon, polygonArea } from '../math/plane/polygon.js';

const glow = { x: 5, z: 3, yaw: 0, width: 10, back: 16, deep: 18, high: 5, steps: 28, y: 0.15, tread: { surface: 'signal', colour: 0xc8102e } }, // prettier-ignore
  groundUnder = stand =>
    layGround({
      heightAt: () => 0,
      rect: { x0: -20, z0: -20, x1: 30, z1: 30 },
      areas: stand.areas,
      base: { surface: 'flags', colour: 0x777777 },
    });

test('one climbs it step by step, and it is as wide as asked at both ends', () => {
  const ground = groundUnder(stepStand(glow));
  assert.equal(ground.heightAt(5, 12.5), 0);
  assert.ok(Math.abs(ground.heightAt(5, 11.8) - (0.15 + 5 / 28)) < 1e-9);
  assert.ok(Math.abs(ground.heightAt(5, -5.9) - 5.15) < 1e-9);
  let last = 0;
  for (let z = 12; z > -5.9; z -= 0.1) {
    const y = ground.heightAt(5, z);
    assert.ok(y >= last && y - last < 0.4);
    last = y;
  }
  assert.equal(ground.surfaceAt(10.5, 11.8), 'flags');
  assert.equal(ground.surfaceAt(12.7, -5.9), 'signal');
  assert.equal(stepStand(glow).areas[0].edge, undefined);
  assert.equal(stepStand({ ...glow, nose: { colour: 0x800000 } }).areas[3].edge.colour, 0x800000);
});

test('it looks the way it is turned', () => {
  const { outline } = stepStand({ ...glow, yaw: Math.PI / 2 }),
    foot = outline.slice(0, 2);
  assert.ok(polygonArea(outline) > 0);
  for (const [x] of foot) assert.ok(Math.abs(x - 14) < 1e-9);
});

test('its sides and its back stand along its edge; without sides only the back is left', () => {
  const stand = stepStand(glow);
  assert.equal(stand.solids.length, 29);
  assert.ok(insidePolygon(stand.outline, 5, 3));
  assert.equal(stepStand({ ...glow, sides: 'none' }).solids.length, 1);
  assert.throws(() => stepStand({ ...glow, sides: 'hedge' }), /sides are one of glass, wall, none/);
});

test('panes, walls and nothing at its sides are three things to look at', () => {
  const counts = ['glass', 'wall', 'none'].map(sides => {
    const [walls, glass] = [new CityFaces(), new CityFaces({ panes: true })];
    stepStand({ ...glow, sides }).build(walls, glass);
    return [walls.faces, glass.faces];
  });
  assert.equal(counts[0][1], 28);
  assert.deepEqual([counts[1][1], counts[2][1]], [0, 0]);
  assert.ok(counts[1][0] > counts[2][0] && counts[0][0] > counts[2][0]);
});

test('a strip along every step tells steps of one colour apart', () => {
  const count = strip => {
    const walls = new CityFaces();
    stepStand({ ...glow, sides: 'none', strip }).build(walls, new CityFaces({ panes: true }));
    return walls.faces;
  };
  assert.equal(count({}) - count(null), glow.steps * 3);
});

test('people sit on its steps, by parties, each on their own step and looking out over the square', () => {
  const stand = stepStand(glow),
    ground = groundUnder(stand),
    sat = stand.seats({ taken: 0.5, seed: 3 });
  assert.ok(sat.length > 80 && sat.length < stand.seats({ taken: 1, seed: 3 }).length);
  for (const { x, y, z, yaw, perch } of sat) {
    assert.ok(Math.abs(ground.heightAt(x, z) - y) < 1e-6, `${x}, ${z}`);
    assert.ok(Math.abs(ground.heightAt(x, z + 0.45) - (y - perch)) < 1e-6 && Math.abs(yaw) < 0.66);
  }
  for (const what of ['yaw', 'role', 'at']) assert.ok(new Set(sat.map(one => one[what])).size > 1, `all alike in ${what}`);
});
