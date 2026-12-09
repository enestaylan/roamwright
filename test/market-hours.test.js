import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  MARKET_HOURS_DEFAULTS,
  createHouseKit,
  createHouseKitMaterials,
  createHouseKitMeshes,
  createMarketHours,
  createStallNotes,
  createUnitShapes,
  stallDayRank,
} from '../index.js';
import { createProps } from '../geometry/props.js';

test('stall notes record world position and heading from a kit matrix and take slices cleanly', () => {
  const frame = new THREE.Matrix4();
  const { noteStall, stallCount, takeStalls } = createStallNotes({ getFrame: () => frame });
  frame.makeRotationY(0.4).setPosition(10, 2, -15);
  noteStall();
  frame.makeRotationY(-1.1).setPosition(-4, 0, 8);
  noteStall();
  assert.equal(stallCount(), 2);
  const taken = takeStalls(1);
  assert.equal(taken.length, 1);
  assert.equal(stallCount(), 1);
  assert.equal(taken[0][0], -4);
  assert.equal(taken[0][2], 8);
  assert.ok(Math.abs(taken[0][3] + 1.1) < 1e-5);
  assert.equal(takeStalls(0).length, 1);
  assert.equal(stallCount(), 0);
});

test('market hours deduplicates stalls, covers them when closed, and uncovers when open', () => {
  assert.ok(Object.isFrozen(MARKET_HOURS_DEFAULTS));
  assert.equal(stallDayRank(10, 20), stallDayRank(10, 20));
  assert.ok(stallDayRank(10, 20) >= 0 && stallDayRank(10, 20) < 1);

  const shapes = createUnitShapes();
  const houseKit = createHouseKit({ shapes });
  const { kitStatic, instancedOf } = createHouseKitMeshes({ materials: createHouseKitMaterials() });
  const props = createProps({ houseKit, shapes });
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 5, 0);
  const group = new THREE.Group();
  let open = true,
    turned = true,
    frame = 0;

  const { addStalls, updateMarkets, markets } = createMarketHours({
    camera,
    getFrame: () => frame,
    clockTurned: () => turned,
    isOpen: () => open,
    kitNew: houseKit.kitNew,
    kitAt: houseKit.kitAt,
    kitStatic,
    instancedOf,
    stallCover: props.propStallCover,
  });

  addStalls(
    [
      [10, 0, -10, 0.2],
      [10.1, 0, -10.1, 0.2], // within deduplication radius
      [25, 0, -12, -0.4],
    ],
    { id: 'town', group },
  );
  assert.equal(markets.length, 1);
  assert.equal(markets[0].stalls.length, 2, 'duplicate stall within 0.5 m skipped');
  assert.ok(markets[0].meshes.length > 0, 'cover meshes pre-allocated behind loading bar');

  updateMarkets();
  assert.ok(
    markets[0].meshes.every(m => !m.visible && m.count === 0),
    'open market shows zero covers',
  );

  open = false;
  updateMarkets();
  assert.ok(
    markets[0].meshes.every(m => m.visible && m.count === 2),
    'closed market draws both covers',
  );

  open = true;
  turned = false;
  frame = 1;
  updateMarkets();
  assert.ok(
    markets[0].meshes.every(m => m.count === 2),
    'skips non-cadence frames unless clock turned',
  );
  frame = MARKET_HOURS_DEFAULTS.every;
  updateMarkets();
  assert.ok(
    markets[0].meshes.every(m => !m.visible && m.count === 0),
    'uncovers again on cadence frame',
  );
});
