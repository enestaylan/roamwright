import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createHouseKit, createUnitShapes } from '../index.js';
import { aboutLandings, planLandings, standLandings } from '../geometry/towns/landing-plan.js';
import { strewGround } from '../geometry/towns/strewn-ground.js';
import { raiseShips } from '../rendering/world/world-harbour.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  shore = x => 50 + x / 10, // the land to its north
  STAGES = [{ x: -40, long: 12, wide: 2.4 }, { x: 10, long: 20, wide: 4, goods: ['casks'] }], // prettier-ignore
  north = { shoreAt: (x, z) => shore(x) - z, heightAt: (x, z) => (shore(x) - z) / 8, out: () => 200, isNorth: true };

test('landing stages lie on the shore wherever it runs and run out over the water, to the south or to the north', () => {
  const landings = planLandings({ stages: STAGES, ...north }),
    [other] = planLandings({ stages: STAGES, shoreAt: (x, z) => z - 60, heightAt: () => 2, out: () => -100 });
  for (const { x, z, y, turn, long } of landings) {
    assert.ok(Math.abs(shore(x) - z - 8) < 3.1);
    assert.ok(y >= 1.25);
    assert.ok(shore(x + Math.sin(turn) * long) - (z + Math.cos(turn) * long) < 0, 'its end is over the water');
  }
  assert.ok(Math.abs(Math.abs(other.turn) - Math.PI) < 1e-9 && other.y === 2.12);
  const kit = houses.kitNew(),
    made = standLandings(landings, () => houses.site({ ...kit, groundAt: north.heightAt }, { seed: 1 }), { detail: 1 });
  assert.equal(made.length, 2);
  assert.ok(made[1].hands.length > 0);
});

test('porters go between each stage and the gate nearest to it, and the others differ from stage to stage', () => {
  const landings = planLandings({ stages: STAGES, ...north }),
    about = ['merchant', 'captain', 'fisher'].map((look, i) => ({ aside: 3 + i, ahead: -4, faces: 1, look, does: 'talk' })),
    people = aboutLandings(landings, { gates: [[-40, 10], [30, 10]], porter: 'porter', about }), // prettier-ignore
    porters = people.filter(({ look }) => look === 'porter');
  assert.equal(porters.length, 4);
  assert.deepEqual(porters[0].walk, [[-40, 10]]);
  assert.deepEqual(porters[2].walk, [[30, 10]]);
  assert.ok(people.length > 4 && people.length < 4 + 2 * about.length);
  assert.equal(aboutLandings(landings, { gates: [[0, 0]], about, kept: 1 }).length, 4 + 2 * about.length);
});

test('stones and brush lie on the ground, off what is kept free, and few of the stones are large', () => {
  const kit = houses.kitNew(),
    planted = [],
    groundAt = (x, z) => x / 20 + z / 40,
    site = () => houses.site({ ...kit, groundAt, plant: (name, _, at) => planted.push([name, ...new THREE.Vector3().setFromMatrixPosition(at).applyMatrix4(houses.kitFrame).toArray()]) }, { seed: 2 }); // prettier-ignore
  strewGround(site, {
    groundAt,
    stones: { count: 60, size: [0.2, 1.4], area: [-40, -40, 40, 40] },
    brush: [{ at: [10, 5], wide: 20, deep: 12, grows: ['bramble', 'thistle'], count: 30, size: 0.8 }],
    but: (x, z) => Math.abs(z) < 5,
  });
  const { positions, count } = kit.rubble;
  assert.ok(count > 0);
  for (let i = 0; i < count; i += 3) {
    assert.ok(Math.abs(positions[i + 2]) > 3.5, 'a stone lies on the road');
    assert.ok(Math.abs(positions[i + 1] - groundAt(positions[i], positions[i + 2])) < 1.2);
  }
  assert.equal(planted.length, 30);
  for (const [name, x, y, z] of planted) {
    assert.ok(['bramble', 'thistle'].includes(name) && Math.abs(x - 10) <= 10 && Math.abs(z - 5) <= 6);
    assert.ok(Math.abs(y - groundAt(x, z)) < 0.05);
  }
});

test('the ships of a harbour lie where they are told, keep off what stands there, and carry who is told', async () => {
  const worldGroup = new THREE.Group(),
    glass = new THREE.MeshBasicMaterial(),
    asked = [],
    crew = { position: new Float32Array(9), normal: new Float32Array(9), color: new Float32Array(9) },
    world = {
      worldGroup,
      stuffs: { materials: { glass } },
      camera: new THREE.PerspectiveCamera(),
      workers: {
        runOrHere(job, inputOf, here) {
          asked.push([job, inputOf()]);
          return Promise.resolve(job === 'boat crew' ? { near: crew, far: crew } : here());
        },
      },
    },
    free = [],
    sail = await raiseShips({
      ...{ world, shoreAt: (x, z) => 100 - z, out: () => 400 },
      moored: [['lateenCoaster', 20, 180, 1.2]],
      rows: [{ ship: 'rowingBoat', span: [-80, 80], every: 16, off: 6, isNorth: true, away: 0 }],
      courses: [{ ship: 'waterSkiff', speed: 1.6, line: [[-300, 260], [300, 260], [0, 340]], count: 2 }], // prettier-ignore
      clearAt: (x, z, { ship }) => (free.push([x, z, ship]), Math.abs(x) > 20),
      aboard: { waterSkiff: [{ thwart: 0, does: 'rowing', look: { h: 1 } }] },
      seed: 5,
    });
  sail(1);
  assert.equal(free.length, 11);
  assert.ok(free.every(([, z, ship]) => Math.abs(z - 106) <= 3 && ship === 'rowingBoat'));
  assert.deepEqual(asked.filter(([job]) => job === 'boat crew').map(([, input]) => input), [{ kind: 'waterSkiff', people: [{ thwart: 0, does: 'rowing', look: { h: 1 } }], seed: 5 }]); // prettier-ignore
  assert.ok(
    worldGroup.children.some(({ geometry }) => geometry.attributes.position.array.length === 9),
    'the crew is drawn',
  );
  const counts = new Set(worldGroup.children.map(mesh => mesh.instanceMatrix.count));
  assert.deepEqual([...counts].sort(), [1, 2, 8]);
});
