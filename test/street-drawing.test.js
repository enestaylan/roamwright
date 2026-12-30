import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { planQuarter } from '../geometry/towns/city-quarter.js';
import { VEHICLE_KINDS } from '../geometry/vehicles/vehicle-kinds.js';
import { SIGNAL, createSignals } from '../motion/towns/signal-phases.js';
import { cityGlassUniforms } from '../rendering/towns/city-glass.js';
import { cityUniforms } from '../rendering/towns/city-material.js';
import { RENDER_LAYERS } from '../rendering/gpu/context.js';
import { createSignalLamps } from '../rendering/light/signal-lamps.js';
import { createStillSunShadow } from '../rendering/shadows/still-sun-shadow.js';
import { carsInBays, createStreetTrafficView } from '../rendering/vehicles/street-traffic-view.js';
import { tyresOf } from '../rendering/vehicles/vehicle-ground.js';
import { FLEET_REACH, createVehicleFleet } from '../rendering/vehicles/vehicle-fleet.js';

const LOOK = { r: 0.5, g: 0.1, b: 0.1, metal: 0.4, roll: 0, steer: 0, lights: 0, signals: 0 };
const viewer = () => {
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.25, 2000);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return camera; // at the origin, looking along -z
};

test('a vehicle is drawn once, plainer the farther it is, and not at all behind the eye or beyond reach', () => {
  const group = new THREE.Group(),
    fleet = createVehicleFleet({
      group,
      uniforms: cityGlassUniforms(cityUniforms(), null),
      capacity: 3,
      kinds: { saloon: VEHICLE_KINDS.saloon },
    }),
    camera = viewer(),
    drawn = (...places) => {
      fleet.begin(camera);
      for (const [x, z] of places) fleet.put('saloon', x, -1.5, z, 0, 0, LOOK);
      fleet.end();
      return fleet.meshes.filter(({ visible }) => visible).map(({ name, count }) => `${name}: ${count}`);
    },
    { near, middle, distant, small, far } = FLEET_REACH;
  [near, middle, distant, small, far].forEach((reach, level) => assert.deepEqual(drawn([0, -reach + 1]), [`saloon-${level}: 1`]));
  assert.deepEqual(drawn([0, -far - 10]), []);
  assert.deepEqual(drawn([0, 60]), []);
  // one close behind still throws its shadow into the picture
  assert.deepEqual(drawn([0, 15]), ['saloon-2: 1']);
  assert.deepEqual(drawn([-2, -20], [0, -20], [2, -20], [4, -20]), ['saloon-1: 3'], 'no more than there is room for');
  fleet.setReach(0.5);
  assert.deepEqual(drawn([0, -near + 1]), ['saloon-1: 1']);
  const faces = fleet.meshes.filter(({ name }) => name.startsWith('saloon-')).map(({ geometry }) => geometry.drawRange.count);
  faces.forEach((count, level) => assert.ok(!level || count < faces[level - 1]));
  // on a slope it lies as told: turned, its nose up, its left side up
  fleet.begin(camera);
  fleet.put('saloon', 1, -1.5, -5, 0.7, 0.2, LOOK, 0.1);
  fleet.end();
  const laid = new THREE.Matrix4().fromArray(fleet.meshes.find(({ visible }) => visible).instanceMatrix.array),
    told = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.2, 0.7, 0.1, 'YXZ')).setPosition(1, -1.5, -5);
  laid.elements.forEach((each, i) => assert.ok(Math.abs(each - told.elements[i]) < 1e-6, `${i}: ${each}, not ${told.elements[i]}`));
  // a mirror of water shows the plainer form its shadow has, and the eye its own again
  const [{ geometry }] = fleet.meshes,
    mirror = viewer(),
    shown = eye => {
      fleet.meshes[0].onBeforeRender(null, null, eye);
      const { start, count } = geometry.drawRange;
      fleet.meshes[0].onAfterRender();
      return [start, count];
    };
  mirror.waterLevel = 0;
  assert.deepEqual(shown(camera), [0, faces[0]]);
  assert.deepEqual(shown(mirror), [faces[0], faces[2]]);
  assert.deepEqual(shown(camera), [0, faces[0]]);
  fleet.dispose();
  assert.equal(group.children.length, 0);
});

test('a car parked either way on a sloping bay rests on all four tyres without sampling during the frame', () => {
  const heightAt = (x, z) => 0.16 * x - 0.09 * z,
    bay = { x: 1, z: -8, yaw: 0.71 },
    parked = [0, 1].map(backed => carsInBays([bay], { heightAt, backed, taken: 1 })[0]),
    { name } = parked[0],
    group = new THREE.Group(),
    fleet = createVehicleFleet({
      group,
      uniforms: cityGlassUniforms(cityUniforms(), null),
      capacity: 2,
      kinds: { [name]: VEHICLE_KINDS[name] },
    }),
    view = createStreetTrafficView({ fleet, traffic: { vehicles: [] }, standing: parked, heightAt: () => assert.fail('already parked') }),
    matrix = new THREE.Matrix4(),
    shadow = group.getObjectByName('vehicles-ground'),
    tyres = tyresOf(fleet.shapeOf(name));
  view.update(viewer(), 0, false);
  const mesh = fleet.meshes.find(one => one.visible);
  assert.equal(mesh.count, 2);
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix);
    for (const axle of [0, 2])
      for (const side of [-1, 1]) {
        const { x, y, z } = new THREE.Vector3(side * tyres[axle], 0, tyres[axle + 1]).applyMatrix4(matrix);
        assert.ok(Math.abs(y - heightAt(x, z)) < 1e-5);
      }
    const shade = new THREE.Matrix4();
    shadow.getMatrixAt(i, shade);
    assert.deepEqual(shade.elements.slice(0, 12), matrix.elements.slice(0, 12));
  }
  fleet.dispose();
});

test('until the card is ready for open windows a car close by has the shut ones of a car farther off', async () => {
  const asked = [],
    ready = [];
  const fleet = createVehicleFleet({
      group: new THREE.Group(),
      uniforms: cityGlassUniforms(cityUniforms(), null),
      capacity: 3,
      kinds: { saloon: VEHICLE_KINDS.saloon },
      warm(mesh, tinted) {
        asked.push([mesh.name, tinted]);
        return new Promise(done => ready.push(done));
      },
    }),
    camera = viewer(),
    drawn = () => {
      fleet.begin(camera);
      fleet.put('saloon', 0, -1.5, -4, 0, 0, LOOK);
      fleet.end();
      return fleet.meshes.filter(({ visible }) => visible).map(({ name }) => name);
    };
  assert.deepEqual(asked[0], ['saloon-glass', false]);
  assert.deepEqual(asked[1], ['vehicle-rider-0', false]);
  assert.deepEqual(drawn(), ['saloon-1']);
  ready[0]();
  await new Promise(setImmediate);
  assert.deepEqual(drawn(), ['saloon-1'], 'and who sits behind them');
  ready[1]();
  await new Promise(setImmediate);
  assert.deepEqual(drawn(), ['saloon-0']);
  fleet.dispose();
});

test('each head of a traffic light shows one lens, and the one its street obeys', () => {
  const { plan, fittings } = planQuarter({ seed: 7 }),
    signals = createSignals(plan),
    lamps = createSignalLamps({ items: fittings.items, signals }),
    colour = new THREE.Color(),
    kinds = new Set();
  assert.ok(lamps.mesh.count > 8);
  for (const seconds of [0, 20, 40]) {
    lamps.update(seconds);
    for (let i = 0; i < lamps.mesh.count; i++) {
      lamps.mesh.getColorAt(i, colour);
      kinds.add(colour.r > 1 ? (colour.g > 0.6 ? SIGNAL.amber : SIGNAL.stop) : SIGNAL.go);
    }
  }
  assert.ok(kinds.has(SIGNAL.stop) && kinds.has(SIGNAL.go));
  const before = lamps.mesh.instanceMatrix.version;
  lamps.update(40);
  assert.equal(lamps.mesh.instanceMatrix.version, before, 'nothing is sent while nothing changes');
  lamps.dispose();
});

test('what stands is drawn into the shadow once, and what moves each frame over it', () => {
  const passes = [],
    light = new THREE.DirectionalLight(),
    moving = new THREE.Mesh(),
    gl = { READ_FRAMEBUFFER: 1, DRAW_FRAMEBUFFER: 2, FRAMEBUFFER: 3, bindFramebuffer() {}, blitFramebuffer: () => passes.push('copy') },
    renderer = {
      shadowMap: {
        enabled: true,
        needsUpdate: true,
        render(lights, scene, camera) {
          renderer.clear();
          passes.push(camera.layers.mask === 1 << RENDER_LAYERS.movingCasters ? 'moving' : moving.castShadow ? 'all' : 'still');
          this.needsUpdate = false;
        },
      },
      clear: () => passes.push('clear'),
      getContext: () => gl,
      properties: { get: () => ({}) },
      initRenderTarget() {},
      getRenderTarget: () => null,
      setRenderTarget() {},
    },
    camera = viewer();
  moving.castShadow = true;
  light.shadow.map = new THREE.WebGLRenderTarget(8, 8);
  light.shadow.map.depthTexture = new THREE.DepthTexture(8, 8);
  const { render } = renderer.shadowMap,
    shadows = createStillSunShadow(renderer, light),
    frame = () => {
      passes.length = 0;
      shadows.begin();
      renderer.shadowMap.render([light], null, camera);
      renderer.shadowMap.render([light], null, camera); // a mirror's pass in the same frame
      return passes.join(' ');
    };
  shadows.moves(moving);
  assert.equal(frame(), 'clear still copy copy moving');
  assert.equal(frame(), 'copy moving');
  assert.ok(moving.castShadow);
  renderer.shadowMap.needsUpdate = true;
  assert.equal(frame(), 'clear still copy copy moving');
  // behind closed cloud nothing is drawn, though the view moves on, and every point falls beside the map
  shadows.cloud(true);
  renderer.shadowMap.needsUpdate = true;
  assert.equal(frame(), '');
  const { x, y } = new THREE.Vector3(3, 0, -7).applyMatrix4(light.shadow.matrix);
  assert.ok(x > 1 && y > 1);
  shadows.cloud(false);
  assert.equal(frame(), 'clear still copy copy moving');
  shadows.dispose();
  assert.equal(renderer.shadowMap.render, render);
  assert.equal(moving.layers.mask, 1);
});

test('split approaches share a green while the crossing switches from standing to striding in the same draw', () => {
  const signals = createSignals({
      nodes: [
        {
          x: 0,
          z: 0,
          phases: [
            {
              ends: [
                [0, 0],
                [1, 1],
              ],
              green: 17,
            },
            { ends: [[2, 0]], green: 12 },
          ],
        },
      ],
    }),
    post = { kind: 'signal', x: 4, y: 6, z: 8, ax: 0, az: 1, leg: 0, end: 0, side: 1, figures: true, up: 3.5 },
    lamps = createSignalLamps({ signals, items: [post, { ...post, only: 'walk', leg: 1, end: 1 }, { ...post, only: 'drive', leg: 2 }] }),
    matrix = new THREE.Matrix4(),
    colour = new THREE.Color();
  assert.equal(lamps.mesh.count, 18);
  assert.equal(signals.at(0, 0, 17), SIGNAL.amber);
  assert.equal(signals.at(0, 0, 20), SIGNAL.stop);
  assert.equal(signals.at(2, 0, 20), SIGNAL.stop);
  assert.equal(signals.left(2, 0, 0), 21.8);
  for (const t of [0, 23, 40]) {
    lamps.update(t);
    assert.equal(signals.at(0, 0, t), signals.at(1, 1, t));
    assert.equal(signals.walk(0, 0, t), t === 23);
    lamps.mesh.getMatrixAt(0, matrix);
    assert.ok(Math.abs(matrix.elements[14] - 8.275) < 1e-5);
    for (const i of [1, 9]) {
      lamps.mesh.getMatrixAt(i, matrix);
      assert.ok(Math.abs(matrix.elements[12] - 3.745) < 1e-5);
      assert.ok(Math.abs(matrix.elements[13] - (t === 23 ? 8.919 : 9.179)) < 1e-5);
      lamps.mesh.getColorAt(i, colour);
      assert.equal(colour.g > colour.r, t === 23);
    }
  }
  lamps.dispose();
});

test('a parked car and its shadow follow both the grade and crossfall at the tyres', () => {
  const heightAt = (x, z) => -1 + 0.12 * x + 0.065 * z,
    standing = carsInBays([{ x: 0, z: -10, yaw: 0.34 }], { heightAt, taken: 1 }),
    [{ name }] = standing,
    group = new THREE.Group(),
    fleet = createVehicleFleet({
      group,
      uniforms: cityGlassUniforms(cityUniforms(), null),
      capacity: 1,
      kinds: { [name]: VEHICLE_KINDS[name] },
    }),
    view = createStreetTrafficView({ fleet, traffic: { vehicles: [] }, standing, heightAt });
  view.update(viewer(), 1, false);
  const matrix = new THREE.Matrix4(),
    tyres = tyresOf(fleet.shapeOf(name)),
    body = fleet.meshes.find(mesh => mesh.count),
    shade = group.children.find(mesh => mesh.name === 'vehicles-ground');
  for (const mesh of [body, shade]) {
    assert.equal(mesh.count, 1);
    mesh.getMatrixAt(0, matrix);
    for (const axle of [0, 2])
      for (const side of [-1, 1]) {
        const { x, y, z } = new THREE.Vector3(side * tyres[axle], 0, tyres[axle + 1]).applyMatrix4(matrix);
        const clearance = y - heightAt(x, z);
        assert.ok(Math.abs(clearance - (mesh === body ? 0 : 0.02)) < 1e-5, `clearance ${clearance}`);
      }
  }
  fleet.dispose();
});
