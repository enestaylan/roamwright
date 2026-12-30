import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { TODAY_JOBS, todayJobs } from '../geometry/people/crowd-today-jobs.js';
import { buildVehicle } from '../geometry/vehicles/vehicle-build.js';
import { RIDERS, orderVehicles, vehicleJobs, vehicleRider } from '../geometry/vehicles/vehicle-jobs.js';
import { VEHICLE_KINDS } from '../geometry/vehicles/vehicle-kinds.js';
import { CREASE_TILE, creasePixels } from '../math/textures/cloth-textures.js';
import { cityGlassUniforms } from '../rendering/towns/city-glass.js';
import { cityUniforms } from '../rendering/towns/city-material.js';
import { tradesOf } from '../geometry/people/street-trades.js';
import { todaysCrowd } from '../geometry/people/crowd-today.js';
import { wardrobeOf } from '../geometry/people/peoples-today.js';
import { looksAsked } from '../rendering/people/crowd-batches.js';
import { dressStreetLife } from '../rendering/towns/street-life.js';
import { paintStreetPeople } from '../rendering/towns/street-people.js';
import { createBodyOrders } from '../runtime/workers/figure-orders.js';
import { creaseTile } from '../rendering/materials/sewn-clothes.js';
import { createVehicleFleet } from '../rendering/vehicles/vehicle-fleet.js';
import { readyForPeople, runWithKit } from '../geometry/people/crowd-today-jobs.js';
import { keptBy } from '../runtime/workers/kept-once.js';

const jobs = { ...vehicleJobs(), ...todayJobs() };

test("a town's vehicles and who sits in them come from workers, and are drawn as they came", async () => {
  const asked = [],
    // what goes to a worker and back is copied: a kind's recipe holds functions and cannot be, so its name goes
    pool = {
      run(job, input) {
        asked.push(job);
        return Promise.resolve(structuredClone(jobs[job](structuredClone(input))));
      },
    },
    made = await orderVehicles(pool, { names: ['saloon', 'bicycle'] });
  assert.equal(asked.length, 2 + 2, 'two workers make all the riders between them');
  assert.equal(made.seated.length, RIDERS);
  assert.deepEqual(made.forms.saloon[0], buildVehicle(VEHICLE_KINDS.saloon, 0));
  assert.deepEqual(made.seated[3], vehicleRider(3));
  const group = new THREE.Group(),
    fleet = createVehicleFleet({ group, uniforms: cityGlassUniforms(cityUniforms(), null), capacity: 2, warm: async () => {}, ...made });
  assert.deepEqual(
    Array.from(group.getObjectByName('bicycle-0').geometry.index.array.slice(0, 30)),
    Array.from(made.forms.bicycle[0].index.slice(0, 30)),
  );
  assert.equal(group.getObjectByName('vehicle-rider-0').geometry.attributes.position.array, made.seated[0].position);
  fleet.dispose();
});

test('what no worker could make is left to the page', async () => {
  const { forms, seated } = await orderVehicles({ run: () => Promise.reject(new Error('no worker')) }, { names: ['saloon'] });
  assert.equal(forms.saloon, null);
  assert.ok(seated.every(one => one === null));
});

test("the creases in a crowd's clothes are painted by a worker", async () => {
  await paintStreetPeople({ pooled: () => true, run: async job => (assert.equal(job, TODAY_JOBS.creases), jobs[job]()) });
  const { image } = creaseTile();
  assert.deepEqual([image.width, image.height], [CREASE_TILE.size, CREASE_TILE.size]);
  assert.ok(Buffer.from(image.data).equals(Buffer.from(creasePixels())));
});

test('the bodies of those who will be about are sent for before there is a crowd, half the workers full at most, and none twice', async () => {
  const asked = [],
    pool = {
      pooled: () => true,
      mostWorkers: () => 6,
      run: (job, input) => new Promise(done => job === TODAY_JOBS.look && asked.push({ input: JSON.stringify(input), done })),
    },
    who = { city: 'turkish', season: 'warm', quarter: 'shops', characters: tradesOf() },
    { city, characters, ...worn } = who,
    table = looksAsked(todaysCrowd({ looks: wardrobeOf({ city, ...worn }), characters, city }).looks);
  dressStreetLife(pool, who);
  assert.equal(asked.length, 3);
  const { orderCrowdLook } = createBodyOrders(pool, { lookJob: TODAY_JOBS.look }),
    orders = [table[0], table.at(-1)].map(one => orderCrowdLook(...one));
  assert.equal(asked.length, 4, 'the first was under way; the last goes at once');
  for (let i = 0; i < asked.length; i++) {
    asked[i].done('a body');
    await new Promise(setImmediate);
  }
  assert.equal(asked.length, table.length);
  assert.equal(new Set(asked.map(({ input }) => input)).size, table.length);
  assert.deepEqual(
    orders.map(({ bodies }) => bodies),
    ['a body', 'a body'],
  );
});

test('what everybody is made from is made once, by the workers together, and each is given it before its first body', async () => {
  const asked = [],
    told = [],
    pool = {
      pooled: () => true,
      mostWorkers: () => 6,
      prepareOnce() {},
      prepare: (name, input, cost, passes) => told.push({ name, input, passes }),
      keepWarm() {},
      run: async (job, input, transfer, needs) => (
        asked.push({ job, needs, told: told.length }),
        job === TODAY_JOBS.kit ? jobs[job](input) : null
      ),
    };
  readyForPeople(pool);
  assert.equal(readyForPeople(pool), TODAY_JOBS.bodies);
  await runWithKit(pool, TODAY_JOBS.look, {});
  const shares = asked.filter(({ job }) => job === TODAY_JOBS.kit).length;
  assert.ok(shares > 1);
  assert.deepEqual(asked.slice(shares), [{ job: TODAY_JOBS.look, needs: TODAY_JOBS.bodies, told: 1 }]);
  assert.equal(told[0].passes, true, 'the page does not hold it for good');
  const [, look] = todaysCrowd({ looks: wardrobeOf({ city: 'turkish' }), city: 'turkish' }).looks[0],
    used = Object.keys(keptBy(() => jobs[TODAY_JOBS.look]({ look, seed: 1 })));
  assert.deepEqual(
    used.filter(name => !(name in told[0].input) && !name.startsWith('ear')),
    [],
    'a body asks for nothing that the kit has not',
  );
});
