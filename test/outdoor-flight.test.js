// A whole stair has rails on its exposed edges, never at the joints between sectors or across a turn.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { movedOffRoads } from '../geometry/ground/beside-roads.js';
import { landingSlabs } from '../geometry/ground/fitted-ways.js';
import { solidBox } from '../motion/solids/solid-field.js';
import { layLandingRails } from '../geometry/ground/landing-rails.js';
import { layGround } from '../geometry/ground/laid-ground.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { flightsAlong, flightsBeside, flightsRound, guardFlight, layFlight, stairJunctions } from '../geometry/ground/outdoor-flight.js';
import { insidePolygon } from '../math/plane/polygon.js';

const run = { from: [0, 0], to: [0, 4], width: 3, steps: 8, y0: 0, y1: 1.2 };

test('a separate tread colour covers each cap without changing the risers, sides or shape', () => {
  for (const shape of [{}, { widthTo: 4 }, { width: 9, returns: true }]) {
    const build = treadColour => {
      const faces = new CityFaces();
      layFlight({ ...run, ...shape, colour: 0x814932, treadColour }).build(faces);
      return faces.parts();
    };
    const plain = build(),
      capped = build(0xd1d5cd);
    assert.deepEqual(plain.position, capped.position);
    let changed = 0;
    for (let i = 0; i < plain.faces; i++) {
      const y = plain.position[i * 12 + 1];
      if (plain.paint[i * 16] === capped.paint[i * 16]) continue;
      changed++;
      assert.ok(y >= run.y1 / run.steps - 0.051);
      assert.ok(Math.abs(plain.position[i * 12 + 7] - y) <= 0.051);
    }
    assert.ok(changed >= run.steps);
    assert.ok(changed <= plain.faces - run.steps);
  }
});

test('guarding a returning flight leaves the treads beside its landing open', () => {
  const faces = new CityFaces(),
    f = layFlight(guardFlight({ ...run, width: 9, returns: true, landings: [{ after: run.steps, long: 1.6 }] }));
  assert.equal(f.walls.length, 0);
  assert.equal(f.solids.length, 3);
  assert.equal(f.treads().length, run.steps);
  assert.equal(f.stepAt(0, 3.8), run.y1);
  assert.equal(f.stepAt(4.4, 3.8), run.y1 / run.steps);
  f.build(faces);
  assert.ok(faces.parts().position.every(Number.isFinite));
});

test('rails at both ends and the middle of a wide fan, cheeks at the ends alone', () => {
  for (const y1 of [-1, 1]) {
    const fan = guardFlight({ ...run, from: [0, 6], round: [0, 0], spread: 1.4, y1, rail: { at: [0.5], high: 1.1 } }),
      parts = flightsRound(fan).map(layFlight);
    assert.equal(parts.flatMap(part => part.solids).length, 3);
    assert.equal(parts.flatMap(part => part.walls).length, 2);
    for (const part of [parts[0], parts.at(-1)]) {
      assert.equal(part.solids.length, 1);
      assert.equal(part.walls.length, 1);
    }
    assert.equal(fan.rail.high, 1.1);
  }
});

test('an exposed stair reaches below the lower bank, and keeps a handrail specified by the house', () => {
  const faces = new CityFaces(),
    f = layFlight(guardFlight({ ...run, rail: { at: [0.35] } }));
  assert.equal(f.solids.length, 3);
  f.build(faces, { heightAt: x => (x < -1.6 ? -2 : 0), crossings: () => [] });
  const { position } = faces.parts();
  assert.ok(position.every(Number.isFinite));
  assert.ok(position.some((v, i) => i % 3 === 1 && v < -2));
});

test('a level turn has a full landing between straight runs, including the outer corner', () => {
  const stairs = flightsAlong(
      [
        [0, 0, 0],
        [0, 0.1, 1],
        [0, 1, 6],
        [6, 2, 6],
      ],
      { width: 2.6, landing: 3 },
    ),
    slabs = landingSlabs(stairs, { heightAt: () => 1 });
  assert.equal(stairs.length, 2);
  assert.deepEqual(stairs[0].to, [0, 4.5]);
  assert.deepEqual(stairs[1].from, [1.5, 6]);
  const landing = slabs.find(s => s.y === 1);
  assert.ok(insidePolygon(landing.points, -1.2, 7.2));
  assert.ok(insidePolygon(landing.points, 0, 6));
});

test('a stair between two roads fits both ends without losing risers', () => {
  const line = [[0, 0, 0], [0, 1.2, 6]]; // prettier-ignore
  assert.equal(movedOffRoads(line, (_x, z) => z > 4, 4, 3)[0][2], 0);
  const [fit] = flightsBeside([run], (_x, z) => z < 0.3 || z > 3.7, { most: 1, trim: true });
  assert.equal(fit.steps, run.steps);
  assert.ok(fit.from[1] >= 0.3 && fit.to[1] <= 3.7);
  // The 2 cm nosing would overhang either kerb if the flight stopped at the first clear sample.
  for (const y1 of [-1.2, 1.2]) {
    const [short] = flightsBeside([{ ...run, y1 }], (_x, z) => z < 0.39 || z > 3.61, { most: 1, trim: true });
    assert.equal(short.steps, run.steps);
    assert.ok(short.from[1] >= 0.39 + (y1 > 0 ? 0.02 : 0));
    assert.ok(short.to[1] <= 3.61 - (y1 < 0 ? 0.02 : 0));
  }
});

test('stairs on and beyond the seam have one set of rails and continuous walking heights', () => {
  const asBuilt = { ...run, width: 7, rail: { at: [0] }, asBuilt: 'a photograph' };
  assert.deepEqual(guardFlight(asBuilt), asBuilt); // its one rail, and no other
  const flights = [16, 26].map(z => guardFlight({ ...run, from: [0, z - 2], to: [0, z + 2] })),
    country = layCountry({ size: 32, flights, round: { size: 128, cell: 8 } });
  assert.equal(country.solids.length, 4);
  for (const z of [16, 26]) {
    assert.equal(country.heightAt(0, z - 0.1), 0.6);
    assert.equal(country.heightAt(0, z + 0.1), 0.75);
    let posts = 0;
    for (const [i, box] of country.tiles.entries()) {
      if (box.x0 > 0 || box.x1 <= 0 || box.z0 > z || box.z1 <= z) continue;
      const { position } = country.buildTile(i).parts();
      if (position.some((v, k) => k % 3 === 1 && v > 2 && Math.abs(position[k + 1] - z) < 2.1)) posts++;
    }
    assert.equal(posts, 1);
  }
});

test('side rails meet around a shared landing, with a clear turn in both directions', () => {
  for (const side of [-1, 1])
    for (const rise of [-1, 1]) {
      const line = [
        [0, 1 - rise, 0],
        [0, 1, 6],
        [side * 6, 1 + rise, 6],
      ];
      const stair = flightsAlong(line, { width: 2.6, landing: 3, rail: { at: [0, 0.5, 1], bars: 1, high: 1.04 } }).map(row =>
          layFlight(row),
        ),
        guards = layLandingRails(stair),
        faces = new CityFaces();
      assert.equal(guards.length, 2);
      assert.equal(layLandingRails(stair.slice(0, 1)).length, 0);
      for (const guard of guards) guard.build(faces);
      const { position } = faces.parts();
      assert.ok(position.length && position.every(Number.isFinite));
      assert.ok(position.some((v, i) => i % 3 === 1 && v > 1.94));
      const solids = guards.flatMap(guard => guard.solids).map(row => solidBox({ ...row, angle: row.rot, y0: 1, y1: 2 }));
      assert.equal(solids.length, 3);
      const distance = (x, z) => Math.min(...solids.map(s => s.distance(x, 1.5, z)));
      assert.ok(distance(-side * 1.24, 6) < 0);
      assert.ok(distance(0, 7.24) < 0);
      for (let i = 0; i <= 10; i++) {
        assert.ok(distance(0, 6 - i * 0.15) > 0.9);
        assert.ok(distance(side * i * 0.15, 6) > 0.9);
      }
    }
});

test('a landing just past the fine grid gets its rails even when its first flight is fully inside', () => {
  const flights = flightsAlong(
      [
        [0, 0, 8],
        [0, 1, 16.1],
        [6, 2, 16.1],
      ],
      { width: 2, landing: 3, rail: {} },
    ),
    country = layCountry({ size: 32, flights, round: { size: 128, cell: 8 } });
  assert.equal(country.solids.length, 7);
  let guards = 0;
  for (const [i, box] of country.tiles.entries()) {
    if (box.x0 > 0 || box.x1 <= 0 || box.z0 > 16.1 || box.z1 <= 16.1) continue;
    const { position } = country.buildTile(i).parts();
    if (
      position.some((x, k) => k % 3 === 0 && Math.abs(x + 0.94) < 0.05 && Math.abs(position[k + 2] - 17.04) < 0.1 && position[k + 1] > 1.8)
    )
      guards++;
  }
  assert.equal(guards, 1);
});

test('a coping follows both cheeks through a landing and projects without raising the wall or moving a rail', () => {
  const cheeks = { width: 0.3, rise: 0.6 },
    shape = { ...run, widthTo: 4, landings: [{ after: 4, long: 1 }], rail: { at: [0, 1] } },
    plain = layFlight({ ...shape, cheeks }),
    dressed = layFlight({ ...shape, cheeks: { ...cheeks, cap: { high: 0.08, out: 0.04 } } }),
    faces = new CityFaces();
  dressed.build(faces);
  assert.deepEqual(dressed.solids, plain.solids);
  const { position } = faces.parts();
  assert.ok(position.every(Number.isFinite));
  for (const side of [-1, 1]) {
    for (const z of [0, dressed.begins[3], dressed.begins[3] + 1, run.to[1]]) {
      const x = side * (1.5 + z / 8 + cheeks.width + 0.04),
        y = plain.walls[0].topAt(x, z);
      for (const down of [0.08, 0.009]) {
        assert.ok(
          position.some((u, i) => i % 3 === 0 && Math.hypot(x - u, y - down - position[i + 1], z - position[i + 2]) < 1e-5),
          [x, y, z, down].join(','),
        );
      }
    }
  }
});

test('a capped garden wall meets the first cheek over the first riser', () => {
  const edge = { width: 0.3, rise: 0.6, cap: { high: 0.08 } },
    area = {
      points: [
        [1.5, 0],
        [1.5, -4],
        [4, -4],
        [4, 0],
      ],
      surface: 'grass',
      edge,
    },
    ground = layGround({
      heightAt: () => 0,
      rect: { x0: -8, z0: -8, x1: 8, z1: 8 },
      base: { surface: 'setts' },
      areas: [area],
      flights: [{ ...run, cheeks: edge }],
    });
  const end = ground.edgesOf(area).find(({ from, to }) => from[0] === 1.5 && to[0] === 1.5 && (from[1] === 0 || to[1] === 0));
  assert.equal(end.top[end.from[1] === 0 ? 0 : 1], 0.75);
  assert.equal(ground.heightAt(1.65, -3), 0.6);
});

test('a straight stair meeting a side flight keeps one level landing and opens only onto the ways at that height', () => {
  const stairs = [
      { line: [[0, 0, -9], [0, 1, 0], [0, 2, 9]] },
      { line: [[9, 2, 0], [0, 1, 0]] },
    ], // prettier-ignore
    rail = { at: [0, 1], bars: 1 },
    through = flightsAlong(stairs[0].line, { width: 2.4, landing: 2.8, rail });
  assert.equal(through.length, 1, 'a straight run stays whole without a junction');
  for (const y of [1, 5]) {
    const junctions = stairJunctions(stairs, [{ line: [[-8, y, 0], [0, y, 0]] }]), // prettier-ignore
      runs = stairs.flatMap(({ line }) => flightsAlong(line, { width: 2.4, landing: 2.8, junctions, rail })),
      laid = runs.map(row => layFlight(row)),
      turns = layLandingRails(laid),
      slabs = landingSlabs(runs, { heightAt: () => 1 }).filter(slab => slab.y === 1),
      solids = [...laid, ...turns].flatMap(row => row.solids).map(row => solidBox({ ...row, angle: row.rot, y0: 1, y1: 2 })),
      gap = (x, z) => Math.min(...solids.map(box => box.distance(x, 1.5, z)));
    assert.equal(runs.length, 3);
    const [branch] = flightsBeside([runs[2]], x => x > 8, { most: 2, trim: true });
    assert.ok(branch.from[0] <= 8);
    assert.deepEqual(branch.to, runs[2].to, 'fitting the street end leaves the shared landing clear');
    assert.equal(branch.steps, runs[2].steps);
    assert.equal(slabs.length, 1);
    assert.ok(insidePolygon(slabs[0].points, 0, 0));
    for (let i = 0; i <= 20; i++) {
      const along = i / 10;
      assert.ok(Math.min(gap(along, 0), gap(0, along), gap(0, -along)) > 0.85);
      if (y === 1) assert.ok(gap(-along, 0) > 0.85);
    }
    if (y !== 1) assert.ok(gap(-1.14, 0) < 0, 'a path overhead leaves the guard across the exposed edge');
    assert.ok(gap(1.14, 5) < 0 && gap(4, 1.14) < 0, 'straight runs keep both rails');
    const faces = new CityFaces();
    for (const guard of turns) guard.build(faces);
    const { position } = faces.parts();
    assert.ok(position.length && position.every(Number.isFinite));
  }
});
