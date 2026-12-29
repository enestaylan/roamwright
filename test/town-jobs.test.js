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

test('the bodies of those who will be about are sent for once, before there is a crowd', () => {
  const asked = [],
    pool = { pooled: () => true, run: (job, input) => (asked.push([job, JSON.stringify(input)]), new Promise(() => {})) },
    who = { city: 'turkish', season: 'warm', quarter: 'shops', characters: tradesOf() };
  dressStreetLife(pool, who);
  const looks = asked.filter(([job]) => job === TODAY_JOBS.look),
    { city, characters, ...worn } = who,
    table = todaysCrowd({ looks: wardrobeOf({ city, ...worn }), characters, city }).looks;
  assert.equal(looks.length, table.length);
  assert.equal(new Set(looks.map(([, input]) => input)).size, table.length);
  const { orderCrowdLook } = createBodyOrders(pool, { lookJob: TODAY_JOBS.look });
  for (const one of looksAsked(table)) assert.ok(orderCrowdLook(...one), 'the crowd is given what is under way');
  assert.equal(asked.filter(([job]) => job === TODAY_JOBS.look).length, table.length, 'and nothing is made twice');
});
