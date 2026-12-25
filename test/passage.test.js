import assert from 'node:assert/strict';
import test from 'node:test';
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { buildPassage, createEarthworks, createTrench, createPassageRoute, createPassageSurface, geometryOf } from '../index.js';

const station = (z, options = {}) => ({ x: 0, z, floor: 0, ...options });
const surface = plan => createPassageSurface(buildPassage(plan));
const routeOf = plan => createPassageRoute([surface(plan)]);
function close(actual, expected, tolerance = 1e-5) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} differs from ${expected}`);
}

test('the trench, its battered sides and the bank follow the grade and leave the land over the drift intact', () => {
  const plan = {
    stations: [station(0, { open: true, floor: -1, depth: 1 }), station(5, { floor: -2, depth: 2 }), station(9, { floor: -2 })],
  };
  const terrain = createEarthworks({ trench: createTrench });
  terrain.layOut({ trenches: [plan] }, () => 0);
  const cut = buildPassage(plan),
    route = createPassageRoute([createPassageSurface(cut)]);
  const ground = (x, z) => terrain.heightAt(x, z, 0);
  close(ground(0, 2.5), -1.5);
  assert.equal(terrain.work.cut, 1);
  close(ground(0.85 + 0.55 / 2, 2.5), -0.75);
  close(ground(-1.95, 2.5), 0.38);
  close(ground(4, 2.5), 0);
  close(ground(0, -0.1), 0);
  close(ground(0, 6), 0);
  close(route.groundAt(0, 6), -2);
  assert.equal(route.ceilingAt(0, 3), Infinity);
  assert.ok(route.ceilingAt(0, 6) < 0.25);
  close(route.length, Math.hypot(5, 1) + 4);
  close(route.sample(Math.hypot(5, 1) / 2).ground, -1.5);
  // Mesh break lines land on the coarse terrain function between samples too.
  const p = cut.banks.position;
  assert.ok(p.length > 0);
  for (let i = 0; i < p.length; i += 3) if (p[i + 2] < 4.99) close(p[i + 1], ground(p[i], p[i + 2]));
  terrain.layOut({}, () => 0);
  close(ground(0, 2.5), 0);
});

const bent = {
  stations: [
    station(0),
    station(3, { tilt: 0.12, height: 1.5 }),
    station(6, { x: 1.5, tilt: -0.08, floor: -0.5, height: 0.98 }),
    station(9, { x: 4, floor: -1 }),
  ],
  rubble: [{ at: 2.3, across: -0.1, width: 0.55, length: 0.55, height: 0.23, yaw: 0.15 }],
  sills: [{ at: 5.7, run: 0.25, rise: 0.09, width: 1.05, opening: 0.88 }],
};

test('ground and overhead are the visible triangles through curves, tilt, loose stone and a cellar door', () => {
  const cut = structuredClone(buildPassage(bent)),
    route = createPassageRoute([createPassageSurface(cut)]);
  const material = new MeshBasicMaterial();
  const bed = new Mesh(geometryOf(cut.bed), material),
    roof = new Mesh(geometryOf(cut.vault), material);
  const down = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  const up = new Raycaster(new Vector3(), new Vector3(0, 1, 0));
  const frame = {};
  let last = route.sample(0),
    arc = 0;
  for (let d = 0.013; d < route.length; d += 0.047) {
    assert.equal(route.sample(d, frame), frame);
    arc += Math.hypot(frame.x - last.x, frame.floor - last.floor, frame.z - last.z);
    Object.assign(last, frame);
    for (const side of [-0.42, -0.1, 0.01, 0.27]) {
      const x = frame.x + side * frame.dz,
        z = frame.z - side * frame.dx;
      down.ray.origin.set(x, 3, z);
      up.ray.origin.set(x, -3, z);
      close(route.groundAt(x, z), down.intersectObject(bed)[0].point.y);
      close(route.ceilingAt(x, z), up.intersectObject(roof)[0].point.y);
    }
  }
  close(arc, route.length, 0.05);
  assert.ok(route.sample(2.3).ground > 0.08);
  close(route.clearance(5.7, { front: 0, back: 0, half: 0.24 }), 0.88);
  assert.equal(route.groundAt(8, 3), -Infinity);
  bed.geometry.dispose();
  roof.geometry.dispose();
  material.dispose();
});

test('the full body must clear both the lintel and the jambs, including when backing or turning', () => {
  const route = routeOf({ stations: [station(0), station(8)], sills: [{ at: 4, rise: 0.08, run: 0.24, opening: 1.1, width: 1 }] });
  const crawl = { height: 0.94, front: 0.79, back: 0.56 };
  close(route.trace(1, 7, crawl), 7);
  close(route.trace(7, 1, crawl), 1);
  const load = { ...crawl, height: 1.14 };
  close(route.trace(1, 7, load), 4 - 0.12 - crawl.front, 0.041);
  close(route.trace(7, 1, load), 4 + 0.12 + crawl.back, 0.041);
  assert.ok(route.trace(1, 7, { ...crawl, half: 0.54 }) < 3.1);
  assert.ok(route.trace(1, 7, { ...crawl, offset: 0.3 }) < 3.1);
  assert.equal(route.clearance(4, { ...crawl, turn: Math.PI / 2 }), -Infinity);
  assert.ok(route.trace(1, 7, { ...crawl, step: 0.06 }) < 3.1);
});

test('a blocked branch does not close a second rising exit or allow a jump between disconnected beds', () => {
  const entry = surface({ stations: [station(0, { half: 1.8, open: true }), station(4, { half: 1.8 })] });
  const fallen = surface({
    stations: [station(4, { x: -0.9 }), station(6, { x: -0.9 }), station(8, { x: -1.4, height: 0.48 }), station(10, { x: -2 })],
  });
  const open = surface({
    stations: [
      station(4, { x: 0.9 }),
      station(6, { x: 0.9, open: true }),
      station(8, { x: 1.4, floor: 0.45, open: true }),
      station(10, { x: 2, floor: 0.9 }),
    ],
  });
  const blind = createPassageRoute([entry, fallen]),
    exit = createPassageRoute([entry, open]);
  const body = { height: 0.96, front: 0.75, back: 0.56 };
  const stop = blind.trace(1, 9, body);
  assert.ok(stop > 6 && stop < 7.5, String(stop));
  assert.ok(blind.sample(4).x < -0.85 && exit.sample(4).x > 0.85);
  close(exit.trace(1, 9, body), 9);
  close(exit.sample(exit.length).ground, 0.9);
  assert.throws(() => createPassageRoute([fallen, open]), /Disconnected/);
  assert.throws(() => createPassageRoute([entry, surface({ stations: [station(4, { floor: 1 }), station(8)] })]), /Disconnected/);
  assert.throws(() => buildPassage({ stations: [station(0), station(0)] }), /horizontal/);
});

test('a long load bridges a dip and meets a crown missed by a single vertical probe', () => {
  const route = routeOf({ stations: [station(0, { height: 1.1 }), station(2, { height: 1.1, floor: -0.4 }), station(4, { height: 1.1 })] });
  const middle = route.length / 2;
  const short = route.clearance(middle, { front: 0.1, back: 0.1 });
  const long = route.clearance(middle, { front: 0.86, back: 0.86 });
  assert.ok(short > 1.02 && long < 0.99);
});

test('loose rubble alone can block a route; a low fragment takes a plant', () => {
  const stone = { at: 2.5, across: 0, width: 0.62, length: 0.6, height: 0.5 };
  const plan = { stations: [station(0), station(5)], rubble: [stone] };
  const high = routeOf(plan);
  assert.ok(high.trace(1, 4, { height: 1 }) < 2.5);
  stone.height = 0.09;
  const low = routeOf(plan);
  close(low.trace(1, 4, { height: 1 }), 4);
  assert.ok(low.groundAt(0, 2.5) > 0.04);
});
