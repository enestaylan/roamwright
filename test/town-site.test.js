/** Where a town is built: squares drawn as one, what stops a walker and hides the view, and what is built after the first picture. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { wornParts } from '../geometry/meshes/worn-parts.js';
import { atOnce } from '../runtime/frames/in-steps.js';
import { domedHall } from '../geometry/towns/domed-hall.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { cargoLot } from '../geometry/towns/cargo-lot.js';
import { oldTownHouse } from '../geometry/towns/overhung-houses.js';
import { createTownSite } from '../rendering/world/town-site.js';

const placed = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

test('a town is handed to its world by the square, once, and what comes later a step at a time', () => {
  const worldSpace = {},
    walls = [],
    fields = [],
    roofs = [],
    world = {
      worldGroup: new THREE.Group(),
      stuffs: { materials: new Proxy({}, { get: (all, name) => (all[name] ??= new THREE.MeshBasicMaterial()) }) },
      ground: x => (x < 200 ? x / 10 : undefined),
      spaces: {
        worldSpace,
        addOverhead: roof => roofs.push(roof),
        addSolids: (space, rows) => walls.push([space, rows]),
        solids: { add: field => fields.push(field) },
      },
    },
    site = createTownSite(world, { cell: 50, seed: 3 }),
    lot = ({ x, z }) => cargoLot(site.siteAt(x, z), { at: placed(x, site.ground(x, z), z), of: 'crates', detail: 1 }),
    drawn = () => world.worldGroup.children.length;
  assert.deepEqual([site.ground(40, 0), site.ground(300, 0)], [4, 0]);

  site.stand(lot({ x: 10, z: 10 }));
  site.stop([{ x: 20, y: 2, z: 20, halfWide: 3, halfDeep: 4, high: 6 }]);
  site.stop([{ x: 12, z: 3, halfWide: 0.2, round: true }]);
  assert.equal(drawn(), 0, 'nothing is drawn before it is done');
  site.done();
  const first = drawn();
  assert.ok(first > 0);
  assert.equal(walls.length, 1);
  assert.equal(walls[0][0], worldSpace);
  assert.deepEqual(walls[0][1].at(-1), { x: 12, z: 3, r: 0.2 });
  assert.ok(fields.length === 1 && fields[0].distance(20, 4, 20) < 0, 'what is told as high hides the view');
  site.done();
  assert.deepEqual([drawn(), walls.length], [first, 1], 'it is handed over once');

  const steps = site.later([{ x: 110, z: 0 }, { x: 180, z: 0 }], lot); // prettier-ignore
  steps.next();
  assert.equal(drawn(), first);
  atOnce(steps);
  assert.ok(drawn() >= first * 3, 'two squares more');
  assert.equal(walls[1][1].length, 2);
  assert.equal(fields.length, 1, 'one looks over low things');

  site.stand(oldTownHouse(site.siteAt(0, 0), { wide: 6, deep: 7 }));
  site.done();
  site.done();
  assert.equal(fields.length, 2, 'the roof replaces the coarse block');
  assert.equal(roofs.length, 1);
  assert.ok(roofs[0].ground(0, 0, Infinity) > 5, 'one can land on the roof');
  assert.ok(walls[2][1].length, 'walkers still meet the walls');
});

test('what is great stops who flies as it is drawn: one lands on its dome, and its porch stays open', () => {
  const spaces = createSpaces({ id: 'town', flyable: true, ground: () => 0, bound: 200 }),
    world = {
      worldGroup: new THREE.Group(),
      stuffs: { materials: new Proxy({}, { get: (all, name) => (all[name] ??= new THREE.MeshBasicMaterial()) }) },
      ground: () => 0,
      spaces,
    },
    site = createTownSite(world);
  const { door, dome } = site.standDrawn(20, 30, into => domedHall(into, { at: placed(20, 0, 30), wide: 9, porch: 3 })),
    [top, from] = [dome, door].map(({ at }) => at.elements.slice(12, 15));
  site.done();
  assert.ok(spaces.overhead.ground(20, 30, 200) > 6 && spaces.overhead.ground(20, 30, 200) <= top[1] + 0.05);
  assert.ok(spaces.solids.distance(from[0], 1.5, from[2] - 1.5, 5) > 0.6, 'one may fly under its arches');
});

test('where there are workers they wear what is built, all squares at the same time, and the opening is told to wait', async () => {
  const materials = new Proxy(
      {},
      { get: (all, name) => (all[name] ??= new THREE.MeshBasicMaterial({ userData: { wornMarks: 'normal' } })) },
    ),
    raise = async workers => {
      const waits = [],
        world = {
          ...{
            worldGroup: new THREE.Group(),
            stuffs: { materials },
            ground: () => 0,
            workers,
            breathe: async () => {},
            opensWith: made => waits.push(made),
          },
          spaces: { worldSpace: {}, addOverhead() {}, addSolids() {}, solids: { add() {} } },
        },
        site = createTownSite(world, { cell: 50, seed: 3 });
      for (const x of [0, 60, 120]) site.stand(oldTownHouse(site.siteAt(x, 0), { at: placed(x, 0, 0), wide: 6, deep: 7 }));
      site.done();
      const atOnceDrawn = world.worldGroup.children.length;
      await Promise.all(waits);
      const corners = world.worldGroup.children.map(({ geometry }) => geometry.attributes.position.count);
      return { atOnceDrawn, waits: waits.length, corners: corners.sort((a, b) => a - b) };
    };
  let busy = 0,
    most = 0;
  const workers = {
    pooled: () => true,
    async run(job, parts) {
      assert.equal(job, 'worn parts');
      most = Math.max(most, ++busy);
      await new Promise(resolve => setImmediate(resolve));
      busy--;
      if (most === 1) throw new Error('worker gone');
      return wornParts(structuredClone(parts));
    },
  };
  const [own, shared] = [await raise(null), await raise(workers)];
  assert.ok(own.atOnceDrawn > 0 && own.waits === 0);
  assert.deepEqual([shared.atOnceDrawn, shared.waits], [0, 1]);
  assert.deepEqual(shared.corners, own.corners);
  assert.ok(most >= 3, `${most} at a time`);
});
