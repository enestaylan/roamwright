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
import { FLEET_REACH, createVehicleFleet } from '../rendering/vehicles/vehicle-fleet.js';
import { carsInBays, createStreetTrafficView } from '../rendering/vehicles/street-traffic-view.js';
import { tyresOf } from '../rendering/vehicles/vehicle-ground.js';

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
