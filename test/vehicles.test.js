import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BICYCLE_AT } from '../geometry/vehicles/rider-on-bicycle.js';
import { outlineDistance } from '../geometry/meshes/panel-outlines.js';
import { SEATED_LOOKS, seatPerson } from '../geometry/people/seated-person.js';
import { buildVehicle, shapeOf } from '../geometry/vehicles/vehicle-build.js';
import { VEHICLE_KINDS, VEHICLE_PAINTS, drivenKinds } from '../geometry/vehicles/vehicle-kinds.js';
import { VEHICLE_FACE, VEHICLE_LEVELS } from '../geometry/vehicles/vehicle-mesh.js';

const DRIVEN = drivenKinds(),
  kinds = Object.entries(VEHICLE_KINDS),
  bodyOf = name => VEHICLE_KINDS[name].recipe.body,
  built = new Map(kinds.map(([name, kind]) => [name, VEHICLE_LEVELS.map((_, level) => buildVehicle(kind, level))]));

// Calls with the three corners, each `[x, y, z]`, and the face of every triangle.
function eachTriangle({ position, index, face }, call) {
  const place = corner => [position[corner * 3], position[corner * 3 + 1], position[corner * 3 + 2]];
  for (let t = 0; t < index.length; t += 3) call([place(index[t]), place(index[t + 1]), place(index[t + 2])], face[index[t]]);
}

function boundsOf(vehicle, isPart = () => true) {
  const low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  eachTriangle(vehicle, (corners, face) => {
    if (!isPart(face)) return;
    for (const corner of corners)
      corner.forEach((value, axis) => {
        low[axis] = Math.min(low[axis], value);
        high[axis] = Math.max(high[axis], value);
      });
  });
  return { low, high };
}

test('every kind of vehicle stands on the road at every distance, as long and as broad as it is driven', () => {
  for (const [name, levels] of built)
    levels.forEach((vehicle, level) => {
      const { low, high } = boundsOf(vehicle),
        driven = DRIVEN.find(row => row.name === name);
      assert.ok(vehicle.position.every(Number.isFinite) && vehicle.normal.every(Number.isFinite), `${name} ${level} has a corner nowhere`);
      assert.ok(Math.abs(low[1]) < 0.06, `${name} ${level} stands ${low[1]} m over the road`);
      if (!driven) return;
      assert.ok(
        Math.abs(high[2] - low[2] - driven.length) < 0.12,
        `${name} ${level} is ${high[2] - low[2]} m long, driven as ${driven.length}`,
      );
      const skin = boundsOf(vehicle, face => face === VEHICLE_FACE.paint || face === VEHICLE_FACE.pane || face === VEHICLE_FACE.second);
      assert.ok(skin.high[0] < driven.width / 2 + 0.3, `${name} ${level} is ${skin.high[0] * 2} m broad, driven as ${driven.width}`);
    });
});

test('a vehicle farther off has far fewer triangles, and the same numbers give the same vehicle', () => {
  for (const [name, levels] of built) {
    const counts = levels.map(({ index }) => index.length / 3);
    const { frame, bench } = VEHICLE_KINDS[name].recipe;
    if (frame && !bench) assert.ok(counts[0] <= 1200 && counts.at(-1) <= 250, `${name}: ${counts}`);
    else {
      // the last is a bus's: from 150 m on its row of windows still has straight edges, which takes nine hundred more
      [64000, 25000, 11000, 4200, 2100].forEach((most, level) => assert.ok(counts[level] < most, `${name}: ${counts}`));
      for (let level = 1; level < counts.length; level++) assert.ok(counts[level] < counts[level - 1] * 0.75, `${name}: ${counts}`);
    }
    assert.deepEqual(buildVehicle(VEHICLE_KINDS[name], 2), levels[2]);
  }
});

test('the windows of a bus and a tram have straight edges at every distance: no pane reaches out of its outline', () => {
  for (const name of ['bus', 'tramEnd', 'tramMiddle']) {
    const { form, drawn } = bodyOf(name),
      outlines = Object.entries(drawn).flatMap(([part, list]) => (/(windows|bands)$/i.test(part) ? list : []));
    built.get(name).forEach((vehicle, level) => {
      const { high } = boundsOf(vehicle);
      let panes = 0;
      eachTriangle(vehicle, (corners, face) => {
        if (face !== VEHICLE_FACE.pane || !corners.every(([x]) => Math.abs(x) > form.width * 0.45)) return;
        panes++;
        const middle = axis => corners.reduce((sum, corner) => sum + corner[axis], 0) / 3,
          mids = corners.map((corner, i) => corner.map((value, axis) => (value + corners[(i + 1) % 3][axis]) / 2));
        for (const [, y, z] of [...corners, ...mids, [0, middle(1), middle(2)]]) {
          const s = high[2] - z;
          assert.ok(
            outlines.some(points => outlineDistance(s, y, points) < (level < 4 ? 0.11 : 0.18)),
            `${name} ${level}: a pane at ${s.toFixed(2)} m, ${y.toFixed(2)} m up`,
          );
        }
      });
      assert.ok(panes >= 8 || level === 0, `${name} ${level} has ${panes} panes`);
    });
  }
});

// Where a ray from `from` along `way` meets a triangle, in lengths of `way`; Infinity if it misses.
function meets([ox, oy, oz], [wx, wy, wz], [a, b, c]) {
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
    [px, py, pz] = [wy * vz - wz * vy, wz * vx - wx * vz, wx * vy - wy * vx],
    whole = ux * px + uy * py + uz * pz;
  if (Math.abs(whole) < 1e-14) return Infinity;
  const [dx, dy, dz] = [ox - a[0], oy - a[1], oz - a[2]],
    one = (dx * px + dy * py + dz * pz) / whole;
  if (one < -1e-6 || one > 1 + 1e-6) return Infinity;
  const [qx, qy, qz] = [dy * uz - dz * uy, dz * ux - dx * uz, dx * uy - dy * ux],
    two = (wx * qx + wy * qy + wz * qz) / whole;
  return two < -1e-6 || one + two > 1 + 1e-6 ? Infinity : (vx * qx + vy * qy + vz * qz) / whole;
}

test('a car is closed all round: from every side one meets its skin before anything of the inside', () => {
  const inner = [VEHICLE_FACE.cloth, VEHICLE_FACE.board, VEHICLE_FACE.dial];
  for (const name of ['hatch', 'saloon', 'estate', 'tall', 'van']) {
    const [vehicle] = built.get(name),
      triangles = [],
      { low, high } = boundsOf(vehicle);
    eachTriangle(vehicle, (corners, face) => triangles.push([corners, face]));
    if (vehicle.glass) eachTriangle(vehicle.glass, (corners, face) => triangles.push([corners, face]));
    const long = high[2] - low[2],
      looks = Array.from({ length: 40 }, (_, turn) => {
        const around = turn * 2.399;
        return [
          [Math.sin(around) * 9, 0.45 + (turn % 7) * 0.2, Math.cos(around) * 9],
          [0, 0.5 + (turn % 5) * 0.12, ((turn % 9) / 8 - 0.5) * long * 0.6],
        ];
      });
    // and straight down, close together over the dashboard and the mirror behind the windscreen
    for (let ahead = 0.05; ahead < 0.9; ahead += 0.07)
      for (const across of [0.03, 0.31, 0.6])
        looks.push([
          [across, 4, ahead],
          [across, 0, ahead],
        ]);
    for (const [from, to] of looks) {
      const way = to.map((value, k) => value - from[k]);
      let [nearest, met] = [Infinity, null];
      for (const [corners, face] of triangles) {
        const at = meets(from, way, corners);
        if (at > 0 && at < nearest) [nearest, met] = [at, face];
      }
      assert.ok(nearest < 1, `${name}: a look from ${from} goes through it`);
      assert.ok(!inner.includes(met), `${name}: the inside stands out of the skin, seen from ${from}`);
    }
  }
});

test('the gaps between the panels run through: along a door every place in the gap is marked as one', () => {
  for (const name of ['hatch', 'saloon', 'estate', 'tall']) {
    const [{ mark, face, position }] = built.get(name),
      [front, post] = bodyOf(name).drawn.doors,
      ahead = bodyOf(name).form.length / 2,
      heights = new Set();
    let across = 0;
    for (let i = 0; i < face.length; i++) {
      if (face[i] !== VEHICLE_FACE.paint || mark[i * 3] > 1e-3 || position[i * 3] < 0.5) continue;
      const [y, s] = [position[i * 3 + 1], ahead - position[i * 3 + 2]];
      if (Math.abs(s - post) < 0.01 && y < 0.85) heights.add(Math.floor(y / 0.12));
      if (s > front && s < post) across++;
    }
    assert.ok(heights.size >= 4 && across > 3, `${name}: the gap at the post is met at ${[...heights]}`);
  }
});

test('every kind has paints, and its wheels turn about its own axles', () => {
  for (const [name, kind] of kinds) {
    if (kind.paint)
      assert.ok((typeof kind.paint === 'string' ? VEHICLE_PAINTS[kind.paint] : kind.paint).length > 0, `${name} has no paint`);
    else assert.ok(!DRIVEN.some(row => row.name === name), `${name} is driven and has no paint`);
    const { wheel, position } = built.get(name)[0],
      { axles, radius } = shapeOf(kind);
    let turning = 0;
    for (let i = 0; i < wheel.length; i += 3)
      if (wheel[i + 1] > 0) {
        turning++;
        assert.ok(Math.hypot(position[i + 2] - wheel[i], position[i + 1] - wheel[i + 1]) <= radius + 0.02, `${name}: a wheel off its axle`);
      }
    assert.ok(turning > 0 && axles.length > 0, `${name} has no wheels`);
  }
});

test('whoever sits in a vehicle fits under its roof, and the same number is the same person', () => {
  const { position, index } = seatPerson(3, { hands: null });
  let top = -Infinity;
  for (const corner of index) top = Math.max(top, position[corner * 3 + 1]);
  assert.ok(top > 0.7 && top < 0.98, `the crown is ${top} m over the hips`);
  assert.ok(SEATED_LOOKS > 1);
  assert.deepEqual(seatPerson(3, { hands: null }).position, position);
  for (const [name, kind] of kinds) {
    const roof = boundsOf(built.get(name)[0], face => face === VEHICLE_FACE.paint).high[1];
    for (const [, hip] of shapeOf(kind).seats)
      assert.ok(hip + top < roof + 0.02, `${name}: a head at ${hip + top} m under a roof of ${roof}`);
  }
});

test('a bicycle carries its rider within reach of the grips and the pedals', () => {
  const { saddle, grips, crank, pedal } = BICYCLE_AT;
  assert.ok(saddle[1] - (crank[1] - pedal) < 0.92, 'the lower pedal is out of reach');
  assert.ok(grips[2] - saddle[2] > 0.3 && grips[2] - saddle[2] < 0.75);
});
