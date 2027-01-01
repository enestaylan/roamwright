// Buildings of a world one walks into: they have its light by the hour and its visitor at their doors, and leave nothing behind.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';

import { doorsOut } from '../geometry/premises/doors-out.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { createPlayer } from '../motion/visitor/player.js';
import { worldJobs } from '../rendering/world/world-jobs.js';
import { atOnce } from '../runtime/frames/in-steps.js';
import { standWorldPremises } from '../rendering/world/world-premises.js';
import { cityUniforms } from '../rendering/towns/city-material.js';

const HUT = {
  name: 'Hut',
  outline: [[0, 0], [0, 6], [8, 6], [8, 0]], // prettier-ignore
  storeys: [{ height: 3, rooms: { name: 'room', doors: [{ at: [4, 6], wide: 1 }] } }],
};

test('entrance lights sit on the opening leaves of a turned house, including a pair in a glazed front', () => {
  const plan = { ...HUT, at: [10, 20], turn: 0.6 },
    [plain] = doorsOut(plan);
  assert.deepEqual(
    plain.leaves.map(({ x, z }) => [x, z]),
    [[plain.x, plain.z]],
  );
  const glazed = { wide: 6, high: 2.8, across: 6, doors: [0.25, 0.75] },
    doors = [{ at: [4, 6], wide: 1, glazed }],
    [front] = doorsOut({ ...plan, storeys: [{ height: 3, rooms: { name: 'room', doors } }] });
  assert.equal(front.leaves.length, 2);
  for (const [i, leaf] of front.leaves.entries()) {
    const off = i ? 1.5 : -1.5;
    assert.ok(Math.abs(leaf.x - front.x - front.nz * off) < 1e-8);
    assert.ok(Math.abs(leaf.z - front.z + front.nx * off) < 1e-8);
    assert.equal(leaf.wide, 1);
  }
});

function worldBy(hour, day) {
  const spaces = createSpaces({ id: 'land', bound: 100, ground: () => 0, ceiling: () => 60, waterLevel: -90 }),
    walker = createPlayer(spaces, { eye: 1.7, radius: 0.3 });
  return {
    ...{ spaces, worldGroup: new THREE.Group(), camera: new THREE.PerspectiveCamera(60, 1.6, 0.1, 500) },
    land: { uniforms: cityUniforms() },
    visitor: { player: walker.player, going: () => 'walk', walker },
    sky: {
      getHour: () => hour,
      env: {
        ...{ day, dusk: 0, wet: 0, dust: 0, moonLit: 1, horizon: new THREE.Color(0.5, 0.6, 0.7), zenith: new THREE.Color(0.1, 0.2, 0.5) },
        ...{ sunCol: new THREE.Color(1, 1, 1), sunDir: new THREE.Vector3(0, 1, 0) },
      },
    },
  };
}

test('the panes mirror the sky of the hour, and the small hours belong to the evening before', () => {
  const world = worldBy(2, 0),
    premises = standWorldPremises(world, { plans: [HUT] }),
    { glass } = premises.kit;
  premises.update(1 / 60);
  assert.equal(premises.kit.uniforms, world.land.uniforms);
  assert.equal(glass.uHour.value, 26);
  assert.ok(glass.uDaylight.value[0] < 0.05);
  assert.equal(glass.uNight.value, 1, 'the lamps of whoever is in burn');
  const { data } = glass.uSkyMap.value.image,
    at = row => THREE.DataUtils.fromHalfFloat(data[row * 4 + 2]);
  assert.ok(Math.abs(at(0) - 0.7) < 0.001 && Math.abs(at(63) - 0.5) < 0.01, `${at(0)} at the horizon, ${at(63)} overhead`);
  world.sky.env.day = 1;
  premises.update(1 / 60);
  assert.ok(glass.uDaylight.value[0] > 0.8);
  assert.equal(glass.uNight.value, 0);
  premises.dispose();
  assert.equal(world.worldGroup.children.length, 0);
});

test('its door opens before the visitor, who walks in', () => {
  const world = worldBy(12, 1),
    premises = standWorldPremises(world, { plans: [HUT] }),
    { walker } = world.visitor;
  walker.place(4, 9, 0);
  walker.input.forward = 1;
  for (let i = 0; i < 240; i++) {
    walker.update(1 / 60);
    walker.applyCamera(world.camera);
    premises.update(1 / 60);
  }
  assert.ok(walker.player.z < 5, `stopped at ${walker.player.z.toFixed(1)}`);
  // and the map has the floor they came to: its door is a gap in the wall
  const { rooms, walls } = premises.floor();
  assert.equal(rooms.length, 1);
  assert.deepEqual(walls.filter(([[, z0], [, z1]]) => z0 === 6 && z1 === 6).map(([[x0], [x1]]) => Math.abs(x1 - x0)), [3.5, 3.5]); // prettier-ignore
  walker.place(4, 9, 0);
  walker.applyCamera(world.camera);
  assert.equal(premises.floor(), null);
  premises.dispose();
});

test('the rooms one flies at are begun from afar, and not those one flies past', () => {
  const begunBy = way => {
    const world = worldBy(12, 1),
      premises = standWorldPremises(world, { plans: [HUT] }),
      [{ told }] = premises.buildings;
    world.visitor.going = () => 'fly';
    let from = Infinity;
    for (let far = 110; far > 62; far -= 0.5) {
      world.camera.position.set(...way(far));
      premises.update(1 / 60);
      if (told.built && from === Infinity) from = far;
    }
    premises.dispose();
    return from;
  };
  const straight = begunBy(far => [4, 3, 6 + far]);
  assert.ok(straight > 65 && straight < 100, `begun at ${straight} m, thirty a second`);
  assert.equal(
    begunBy(far => [70, 3, 6 + far]),
    Infinity,
  );
});

test('a room furnished by a worker stands as the page would have furnished it', async () => {
  const plan = {
      ...HUT, peopleAtDoors: 5, at: [0, 0],
      outline: [[0, 0], [0, 9], [12, 9], [12, 0]],
      storeys: [{ height: 3, rooms: { name: 'room', use: 'classroom', doors: [{ at: [6, 9], wide: 1 }] } }],
    }, // prettier-ignore
    jobs = worldJobs(),
    asked = [];
  async function stood(workers) {
    const waited = [],
      toCard = async sent => void waited.push(...sent.map(mesh => [mesh, mesh.visible])),
      world = { ...worldBy(12, 1), workers, toCard },
      premises = standWorldPremises(world, { plans: [plan] });
    world.camera.position.set(6, 1.7, 14);
    await premises.ready;
    premises.update(1 / 60);
    assert.equal(premises.furnished(plan), false);
    await premises.buildings[0].settle();
    premises.update(1 / 60);
    assert.equal(premises.furnished({ ...plan }), true);
    assert.ok(waited.length && waited.every(([mesh, wasShown]) => !wasShown && mesh.visible), 'furniture is shown once the card has it');
    const meshes = [];
    premises.buildings[0].group.traverse(({ geometry, material }) => {
      if (!geometry?.attributes.aInteriorSky) return;
      const { attributes, index } = geometry,
        sums = Object.entries({ ...attributes, index }).map(([name, attribute]) => {
          const array = attribute.array ?? attribute.data.array;
          return [name, array.length, array.reduce((sum, value, at) => (sum * 31 + value * ((at % 97) + 1)) % 1e9, 0)];
        });
      meshes.push([material.type, ...sums.sort(([a], [b]) => (a < b ? -1 : 1))]);
    });
    premises.dispose();
    return meshes;
  }
  const workers = {
      prepareOnce: (_name, inputOf, _cost, job) => void jobs[job](structuredClone(inputOf())),
      async run(job, input) {
        asked.push(job);
        const answer = await jobs[job](structuredClone(input));
        return structuredClone(typeof answer.next === 'function' ? atOnce(answer) : answer);
      },
    },
    here = await stood(null);
  assert.ok(here.length > 2, `${here.length} meshes`);
  assert.deepEqual(await stood(workers), here);
  assert.ok(asked.includes('room furniture'));
  assert.deepEqual(
    await stood({ prepareOnce() {}, run: () => Promise.reject(new Error('gone')) }),
    here,
    'the page does it when no worker can',
  );
});

test('it is left at a key: the visitor stands before the door they came in by, the house behind them', () => {
  const world = worldBy(12, 1),
    premises = standWorldPremises(world, { plans: [{ ...HUT, at: [10, 20], turn: 0.6 }] }),
    { walker } = world.visitor;
  world.visitor.stand = to => Object.assign(walker.player, to);
  assert.equal(world.premises, premises);
  const [door] = doorsOut({ ...HUT, at: [10, 20], turn: 0.6 }),
    at = far => [door.x + door.nx * far, door.z + door.nz * far];
  walker.place(...at(3), 0);
  premises.update(1 / 60);
  assert.deepEqual([premises.isIn(), premises.leave()], [false, false], 'out of doors there is nothing to leave');
  walker.place(...at(-3), 0);
  premises.update(1 / 60);
  assert.deepEqual([premises.isIn(), premises.leave(), premises.isIn()], [true, true, false]);
  const { x, y, z, yaw } = walker.player,
    out = (x - door.x) * door.nx + (z - door.z) * door.nz;
  assert.ok(out > 2 && out < 3 && Math.abs(y - 1.7) < 0.01, `${out.toFixed(1)} m before the door, eyes at ${y}`);
  assert.ok(-Math.sin(yaw) * door.nx - Math.cos(yaw) * door.nz > 0.99, 'and looks away from it');
  premises.dispose();
  assert.equal(world.premises, null);
});

test('the light that tells its doors is not seen from within, by who walks in or in a view of its room', () => {
  const world = worldBy(12, 1),
    premises = standWorldPremises(world, { plans: [HUT] }),
    doors = world.worldGroup.getObjectByName('doors one can enter'),
    { walker } = world.visitor;
  const isLitFrom = (z, going) => {
    world.visitor.going = () => going;
    walker.place(4, z, 0);
    walker.applyCamera(world.camera);
    if (!going) walker.place(4, 9, 0); // whoever walked last is elsewhere
    premises.update(1 / 60);
    return doors.visible;
  };
  for (const going of ['walk', null]) assert.deepEqual([isLitFrom(9, going), isLitFrom(3, going)], [true, false], `${going}`);
  premises.dispose();
});

test('a court has its own way in and out, lit from its landing, with the pillar left in the street', () => {
  const plan = {
    ...HUT,
    outline: [[0, 0], [0, 14], [10, 14], [10, 0]], // prettier-ignore
    storeys: [
      {
        height: 3.4,
        rooms: {
          cut: 'z',
          at: [6],
          parts: [
            {
              name: 'hall',
              doors: [
                { at: [5, 0], wide: 1.2 },
                { at: [5, 6], to: 'court', wide: 2.2, leaves: 2 },
                { at: [2, 6], to: 'court', barred: true },
              ],
            },
            { name: 'court', sky: true, sunken: { area: [1, 7, 9, 13], depth: 0.36, steps: 3 } },
          ],
        },
      },
    ],
  };
  assert.equal(doorsOut(plan).length, 1, 'only the street needs grading');
  const span = { from: [5, 0], to: [5, -8], wide: 2.4, y: 4 };
  const crossed = { ...plan, around: { bridges: [span] } };
  const ways = () => doorsOut(crossed, { courts: true, houses: [crossed] });
  assert.equal(ways().length, 2, 'the door below the bridge and the door inside the outline both lead outdoors');
  span.y = 0;
  assert.deepEqual(
    ways().map(door => door.court !== null),
    [true],
    'only the court remains when the bridge meets the street sill',
  );
  const world = worldBy(12, 1),
    premises = standWorldPremises(world, { plans: [plan] }),
    lights = world.worldGroup.getObjectByName('doors one can enter'),
    { walker } = world.visitor;
  world.visitor.stand = to => Object.assign(walker.player, to);
  assert.equal(lights.getObjectByName('door lights').geometry.instanceCount, 2);
  assert.equal(lights.children.length, 2);
  assert.ok(lights.children[1].position.z < 0, 'the wider court door has no pillar');
  assert.equal(premises.doorOf({ x: 5, z: 3 }).court, null, 'a visit by address begins on the street');
  walker.place(5, 6.7, 0);
  premises.update(1 / 60);
  assert.ok(lights.visible);
  assert.equal(premises.isIn(), false);
  walker.place(5, 5, 0);
  premises.update(1 / 60);
  assert.ok(!lights.visible);
  assert.ok(premises.leave());
  const sill = doorsOut(plan, { courts: true }).find(door => door.court !== null);
  assert.ok(Math.abs(walker.player.z - sill.z - 2.4) < 0.01 && Math.abs(walker.player.x - sill.x) < 0.01);
  assert.ok(Math.abs(walker.player.y - (1.7 - 0.36)) < 0.01);
  premises.dispose();
});

test('whoever comes out of a house, by its door or by the key, flies on close over the ground', () => {
  const world = worldBy(12, 1),
    { visitor } = world,
    { walker } = visitor;
  let going = 'walk';
  Object.assign(visitor, {
    going: () => going,
    begin: fly => (going = fly ? 'fly' : 'walk'),
    stand: ({ x, y, z }) => ((going = 'walk'), Object.assign(walker.player, { x, y, z })),
  });
  const premises = standWorldPremises(world, { plans: [HUT] }),
    at = (x, z) => (Object.assign(walker.player, { x, y: 1.7, z }), premises.update(1 / 60), going);
  assert.equal(at(4, 9), 'walk', 'nobody takes wing who was in no house');
  assert.equal(at(4, 3), 'walk');
  assert.equal(at(4, 6.4), 'walk', 'nor on the sill');
  assert.equal(at(4, 8), 'fly');
  assert.ok(Math.abs(walker.player.y - 1.8) < 1e-6, `${walker.player.y} m`);
  going = 'walk';
  at(4, 3);
  assert.ok(premises.leave());
  assert.equal(going, 'fly');
  premises.dispose();
});

test('its panes are clear for whoever is near and painted again when they have gone, though the page lets go of what is drawn', async () => {
  const world = worldBy(12, 1),
    glazed = { wide: 6, high: 2.8, across: 6, doors: [0.25, 0.75] },
    doors = [{ at: [4, 6], wide: 1, glazed }],
    premises = standWorldPremises(world, { plans: [{ ...HUT, storeys: [{ height: 3, rooms: { name: 'room', doors } }] }] }),
    { walker } = world.visitor;
  // as the card takes them: each once, at the first picture they are in
  const taken = new Set(),
    isDrawn = () =>
      world.worldGroup.traverse(({ geometry }) => {
        for (const attribute of geometry ? [geometry.index, ...Object.values(geometry.attributes)] : [])
          if (attribute && !taken.has(attribute)) taken.add(attribute) && (attribute.data ?? attribute).onUploadCallback();
      }),
    clear = material => {
      let count = 0;
      world.worldGroup.traverseVisible(each => (count += each.material === material ? each.geometry.drawRange.count : 0));
      return count;
    };
  const seen = [],
    windows = [];
  for (const z of [50, 9, 90, 9]) {
    walker.place(4, z, 0);
    for (let i = 0; i < 60; i++) {
      walker.applyCamera(world.camera);
      premises.update(1 / 60);
      isDrawn();
      if (seen.length === 1 && i === 0) {
        // first near view, before the page can finish the light
        assert.equal(clear(premises.kit.window), 0, 'the windows stay painted until the bare room has its light');
        await premises.buildings[0].settle();
      }
    }
    seen.push(clear(premises.kit.clear) > 0);
    windows.push(clear(premises.kit.window) > 0);
  }
  // At the first stop the glazed doors are already drawn, but the windows still show painted rooms.
  assert.deepEqual(seen, [true, true, false, true]);
  assert.deepEqual(windows, [false, true, false, true]);
  premises.dispose();
});

test("a room's windows let in the day the sky tells of, and the mean of its colours where a world's own sky tells of none", () => {
  const world = worldBy(12, 1),
    told = [],
    premises = standWorldPremises(world, { plans: [HUT] }),
    { kit } = premises,
    { update } = kit;
  kit.update = (dt, light) => (told.push(light.window.toArray()), update(dt, light));
  premises.update(1 / 60);
  world.sky.env.window = new THREE.Color(0.9, 0.8, 0.7);
  premises.update(1 / 60);
  const [own, given] = told;
  [0.348, 0.448, 0.624].forEach((share, i) => assert.ok(Math.abs(own[i] - share) < 1e-6, `${own}`));
  assert.deepEqual(given, [0.9, 0.8, 0.7]);
});
