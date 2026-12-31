import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layGround } from '../geometry/ground/laid-ground.js';
import { CityFaces, GLOSS, SURFACE, SURFACES } from '../geometry/builder/city-surface.js';
import { planQuarter } from '../geometry/towns/city-quarter.js';
import { STOP_FORM, buildStop, stopPlaces, stopPaving, stopSolids } from '../geometry/towns/street-stop.js';
import { quarterRounds, roundStops } from '../motion/towns/street-rounds.js';
import { streetLanes } from '../motion/towns/street-lanes.js';
import { createSignals } from '../motion/towns/signal-phases.js';
import { createStreetWalkers } from '../motion/towns/street-walkers.js';

function built(form) {
  const faces = new CityFaces();
  faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
  buildStop(faces, form);
  const { position } = faces.parts(),
    low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < position.length; i++) {
    low[i % 3] = Math.min(low[i % 3], position[i]);
    high[i % 3] = Math.max(high[i % 3], position[i]);
  }
  return { faces: faces.faces, low, high };
}

test('a stop stands on the pavement, as long as it is told, and is a post alone where there is no room', () => {
  for (const form of [{}, { long: 3, back: 'boards', roof: 'arched', poster: false }, { long: 6, back: null, bench: false }]) {
    const { low, high } = built(form),
      { long, deep } = { ...STOP_FORM, ...form };
    assert.ok(Math.abs(low[1]) < 0.01, `its foot is at ${low[1]}`);
    assert.ok(high[0] - low[0] > long && high[0] - low[0] < long + 0.8, `${high[0] - low[0]} m long, told ${long}`);
    assert.ok(high[2] - low[2] < deep + 0.4);
  }
  const post = built({ long: 0 });
  assert.ok(post.high[0] - post.low[0] < 0.2 && post.high[1] > 2.5);
});

test('its roof has the colour it is told, and it stands without its post where it is told so', () => {
  const coloursOf = form => {
      const faces = new CityFaces();
      faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
      buildStop(faces, form);
      const { paint } = faces.parts();
      return new Set(Array.from({ length: paint.length / 4 }, (_, i) => paint.slice(i * 4, i * 4 + 3).join()));
    },
    plain = coloursOf({}),
    covered = coloursOf({ cover: [1, 0, 0] });
  assert.ok([...covered].some(colour => !plain.has(colour)));
  assert.ok(built({ post: false }).faces < built({}).faces);
});

test('the barrel has smooth ribs, an attached light and untiled diffusing sheets', () => {
  const faces = new CityFaces();
  faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
  faces.seed = 9;
  buildStop(faces, { deep: 1.5, roof: 'arched', ribs: 3, frosted: [1, 0.9, 0.8], fascia: 0.32, poster: false });
  const { kind, paint, normal, position } = faces.parts(),
    ribs = new Set(),
    bends = new Set(),
    tones = new Set();
  let lamp = 0,
    under = 0;
  assert.equal(faces.seed, 9);
  for (let i = 0; i < position.length / 3; i++) {
    const [x, y, z] = position.subarray(i * 3, i * 3 + 3),
      surface = kind[i * 4] % SURFACES,
      up = normal[i * 4 + 1];
    assert.notEqual(surface, SURFACE.panel);
    if (surface === SURFACE.paint && z < -0.72) tones.add(paint[i * 4]);
    if (surface === SURFACE.lamp) lamp = Math.max(lamp, y);
    if (surface !== SURFACE.metal || y < 2.5) continue;
    assert.equal(kind[i * 4 + 1], GLOSS);
    if (up < 0) under = Math.max(under, y);
    if (up > 0) bends.add(normal[i * 4 + 2]);
    if (y > 2.9) ribs.add(Math.round(x));
  }
  assert.deepEqual([...ribs].sort(), [-2, 0, 2]);
  assert.ok(bends.size > 10 && tones.size >= 4);
  assert.ok(lamp >= under && lamp - under < 0.01);
  assert.ok(faces.faces < 380);
});

test('who waits has a seat or a place of their own under the roof or by it', () => {
  const { sits, stands } = stopPlaces();
  assert.ok(sits.length > 2 && stands.length > 4);
  for (const places of [sits, stands])
    places.forEach(([u, out], i) => {
      assert.ok(Math.abs(out) < STOP_FORM.deep / 2, 'nobody waits in the road');
      if (i) assert.ok(u - places[i - 1][0] >= 0.59, 'they do not stand in one another');
    });
  assert.equal(stopPlaces({ bench: false }).sits.length, 0);
});

test('a town has a stop wherever its trams and buses halt, with nothing else in its place and people waiting at it', () => {
  const { plan, fittings, heightAt } = planQuarter({ seed: 7, stands: roundStops }),
    stops = fittings.items.filter(({ kind }) => kind === 'stop'),
    halts = new Set(quarterRounds(plan, streetLanes(plan)).flatMap(({ stops: at }) => [...at.keys()]));
  assert.equal(stops.length, new Set([...halts]).size);
  for (const stop of stops)
    for (const other of fittings.items)
      assert.ok(other === stop || Math.hypot(other.x - stop.x, other.z - stop.z) > STOP_FORM.long / 2, `a ${other.kind} stands in a stop`);
  const lamps = items => items.filter(({ kind }) => kind === 'lamp' || kind === 'lantern').length;
  assert.equal(lamps(fittings.items), lamps(planQuarter({ seed: 7 }).fittings.items), 'the lamps make way, and none is lost');
  const walkersWith = waiting =>
      createStreetWalkers({ plan, heightAt, signals: createSignals(plan), items: stops, count: 10, talking: 0, waiting }).figures.slice(10),
    waits = walkersWith(1);
  assert.equal(walkersWith(0).length, 0);
  assert.ok(waits.length > stops.length * 6);
  for (const { ax, az } of waits) assert.ok(stops.some(({ x, z }) => Math.hypot(ax - x, az - z) < 3.6));
});

test('a level shelter slab meets a sloping walk and the end screens leave room to wait', () => {
  const frame = { x: 6, z: -1, ax: 0, az: 1, nx: -1, nz: 0 },
    form = { long: 4.2, deep: 1.5, poster: false, frosted: [0.48, 0.46, 0.45], fascia: 0.36 },
    [pad] = stopPaving(frame, form, (x, z) => x * 0.1 + z * 0.05, { ends: [0.2, 0.5] }),
    walls = stopSolids({ ...frame, y: pad.y }, form);
  assert.ok(Math.abs(pad.y - 0.425) < 1e-6);
  assert.deepEqual(
    pad.points.map(([x, z]) => [x, z].map(v => +v.toFixed(2))),
    [
      [7.25, -3.3],
      [7.25, 1.6],
      [4.75, 1.6],
      [4.75, -3.3],
    ],
  );
  assert.equal(walls.length, 5);
  for (const [u] of stopPlaces(form).stands) assert.ok(Math.abs(Math.abs(u) - form.long / 2) > 0.38);
  for (const { points, y0, y1 } of walls) {
    assert.ok(y0 < pad.y && y1 > pad.y);
    assert.ok(points.every(([x, z]) => x > 4.75 && x < 7.25 && z > -3.3 && z < 1.6));
  }
  assert.equal(stopSolids({ ...frame, y: 0 }, { long: 0 }).length, 1);
  assert.equal(stopSolids({ ...frame, y: 0 }, { post: false, bench: false }).length, 3);
  assert.ok(built(form).faces > built({ ...form, fascia: 0 }).faces);
});

test('the apron grades into the actual walk across its width and round both corners', () => {
  const frame = { x: 1, z: -1, ax: 0.8, az: 0.6, nx: -0.6, nz: 0.8 },
    heightAt = (x, z) => x * 0.08 + z * 0.05,
    areas = stopPaving(frame, { long: 4, deep: 1.5 }, heightAt, {
      ends: [0.5, 0.5],
      approach: 2,
      sides: 1,
      rear: 1.5,
      verge: { surface: 'grass', colour: 0x597834 },
    }),
    ground = layGround({ areas: structuredClone(areas), heightAt, rect: { x0: -8, z0: -8, x1: 8, z1: 8 } });
  for (const u of [-3.5, -3, -2.5, -2, 0, 2, 2.5, 3, 3.5]) {
    for (const v of [-2.75, -2, -1.251, -1, 0, 1.25, 1.75, 2.25, 2.75, 3.25]) {
      const x = frame.x + u * frame.ax + v * frame.nx,
        z = frame.z + u * frame.az + v * frame.nz,
        share = Math.max(0, Math.abs(u) - 2.5, (v - 1.25) / 2, (-v - 1.25) / 1.5),
        expected = areas[0].y * (1 - share) + heightAt(x, z) * share;
      assert.ok(Math.abs(ground.heightAt(x, z) - expected) < 1e-6, `at ${u},${v}`);
    }
  }
  for (const u of [-3.4, -2.6, 2.6, 3.4]) {
    for (const v of [1.24, 1.26, 2.25]) {
      assert.equal(
        ground.surfaceAt(frame.x + u * frame.ax + v * frame.nx, frame.z + u * frame.az + v * frame.nz),
        v < 1.25 ? 'grass' : 'concrete',
      );
    }
  }
  let graded = 0;
  for (const { faces } of ground.tiles()) {
    for (let i = 0; i < faces.faces * 12; i += 3) {
      const [x, y, z] = faces.position.subarray(i, i + 3);
      if (!ground.areaAt(x, z)?.meet) continue;
      graded++;
      assert.ok(Math.abs(y - ground.heightAt(x, z)) < 1e-4, `corner at ${x},${z}`);
    }
  }
  assert.ok(graded > 0);
});

test('a free-standing stop flag fits the plate to the pole and keeps its collision at the same height', () => {
  const form = { long: 0, postHeight: 2.64, plateSize: [0.31, 0.4] },
    { low, high } = built(form),
    [pole] = stopSolids({ x: 4, z: 3, y: -2, ax: 0, az: 1, nx: -1, nz: 0 }, form);
  assert.ok(Math.abs(low[2] + 0.31) < 1e-5);
  assert.ok(Math.abs(high[1] - 2.64) < 1e-5);
  assert.ok(Math.abs(high[1] - 2 - pole.y1) < 1e-5);
});

test('a long stop keeps its bench level and fits its posts to a steady grade at both ends', () => {
  const frame = { x: 0, z: 0, ax: 0, az: 1, nx: -1, nz: 0, y: 2 },
    form = { long: 8, deep: 1.5, frosted: [0.5, 0.5, 0.5], poster: false },
    hill = (x, z) => 2 + z * 0.08,
    areas = stopPaving(frame, form, hill, { ends: [-2, -2], sides: 2, rear: 2, approach: 2 }),
    { heightAt } = layGround({ areas: structuredClone(areas), heightAt: hill, rect: { x0: -8, z0: -8, x1: 8, z1: 8 } }),
    faces = new CityFaces();
  for (const [u, v] of stopPlaces(form).sits) assert.equal(heightAt(-v, u), frame.y);
  for (const side of [-1, 1])
    for (let i = 0; i <= 20; i++) {
      const t = i / 20,
        z = side * (2 + 2 * t);
      for (const x of [0, 1.25 + 2 * t, -1.25 - 2 * t]) assert.ok(Math.abs(heightAt(x, z) - frame.y - side * 0.32 * t) < 1e-6);
    }
  faces.place(frame);
  buildStop(faces, form, heightAt);
  const { position, kind } = faces.parts(),
    [flag, wall] = stopSolids(frame, form, heightAt);
  for (let i = 0; i < position.length; i += 3) {
    const [x, y, z] = position.subarray(i, i + 3);
    if (kind[(4 * i) / 3] % SURFACES === SURFACE.paint && x > 0.7) assert.ok(y > heightAt(x, z) + 0.12);
  }
  for (const z of [-4, 4])
    for (const x of [-0.665, 0.75]) {
      let foot = Infinity;
      for (let i = 0; i < position.length; i += 3)
        if (Math.abs(position[i] - x) < 0.04 && Math.abs(position[i + 2] - z) < 0.04) foot = Math.min(foot, position[i + 1]);
      assert.ok(Math.abs(foot - hill(x, z)) < 0.007);
      assert.ok(wall.y0 < foot);
    }
  assert.ok(Math.abs(flag.y1 - hill(0, 4.32) - STOP_FORM.postHeight) < 0.004);
});

test('a glass canopy stands on just its two rear posts, each grounded on the slope', () => {
  const form = { roof: 'glass', long: 6, deep: 2, post: false, back: null, poster: false, bench: false, lit: false },
    frame = { x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 },
    slope = (x, z) => 0.08 * x + 0.02 * z,
    faces = new CityFaces();
  faces.place(frame);
  buildStop(faces, form, slope);
  const { position } = faces.parts(),
    posts = stopSolids(frame, form, slope);
  assert.equal(posts.length, 2);
  for (const { points, y0 } of posts) {
    const foot = Math.min(...points.map(([x, z]) => slope(x, z)));
    assert.ok(y0 < foot);
    for (const [x, z] of points) {
      assert.ok(z < 0);
      let drawn = false;
      for (let i = 0; i < position.length; i += 3)
        if (Math.hypot(position[i] - x, position[i + 1] - foot, position[i + 2] - z) < 0.001) drawn = true;
      assert.ok(drawn, `no foot at ${x}, ${z}`);
    }
  }
});
