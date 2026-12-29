/**
 * Draws the buses of a line (`createBusLine`, motion/towns/bus-line.js): the town's own bus in the line's paint, people in its seats, its wheels turning, and at a stop its doors open, their
 * leaves swung in, so that whoever gets on goes in at them. Their forms are made by the workers.
 *
 * ```js
 * const shuttle = createBusLine({ line: [[0, 0], [80, 0], [80, 60], [0, 60]], stops: [{ x: 40, z: 4 }], count: 1, heightAt: () => 0 }),
 *   buses = createLineBuses({ group: scene, uniforms: cityGlassUniforms(cityUniforms(), null), buses: shuttle.buses, paint: 0xe6e6e0 });
 * await buses.ready;
 * shuttle.update(1 / 60);
 * buses.update(camera, 1 / 60, { night: false }); // each frame, after the line's own `update`
 * ```
 *
 * @level place
 * @need a bus that opens its doors at a stop, in the colours of its line
 * @module
 */
import * as THREE from 'three';
import { orderVehicles, vehicleForms } from '../../geometry/vehicles/vehicle-jobs.js';
import { vehicleKind } from '../../geometry/vehicles/vehicle-kinds.js';
import { BUS_BODY } from '../../motion/towns/bus-line.js';
import { createVehicleFleet } from './vehicle-fleet.js';

const ROLLS = 2 * Math.PI * 1000,
  RADIUS = 0.47, // of its wheels, metres
  SPRINGS = 0.0062, // radians it dips for each metre a second and second
  SETTLES = 4, // how quickly, shares a second
  SWUNG = 1.48, // radians its leaves turn
  LEAF = { high: 2.02, thick: 0.035, from: 0.44, frame: 0.055 },
  RUBBER = new THREE.Color(0x15171a),
  PANE = new THREE.Color(0x4d5a62),
  SEEN = 60; // metres to which the leaves are drawn

// One leaf of a door a metre wide, hung at its left edge: a pane in a black frame.
function leafGeometry() {
  const { high, thick, frame } = LEAF,
    pieces = [
      [0, frame, 0, high, thick, RUBBER],
      [1 - frame, 1, 0, high, thick, RUBBER],
      [frame, 1 - frame, 0, 0.12, thick, RUBBER],
      [frame, 1 - frame, high - 0.08, high, thick, RUBBER],
      [frame, 1 - frame, 0.12, high - 0.08, thick * 0.4, PANE],
    ],
    [position, normal, colour, index] = [[], [], [], []];
  for (const [x0, x1, y0, y1, deep, { r, g, b }] of pieces) {
    const box = new THREE.BoxGeometry(x1 - x0, y1 - y0, deep).translate((x0 + x1) / 2, (y0 + y1) / 2, 0),
      first = position.length / 3;
    position.push(...box.attributes.position.array);
    normal.push(...box.attributes.normal.array);
    for (let i = 0; i < box.attributes.position.count; i++) colour.push(r, g, b);
    index.push(...Array.from(box.index.array, i => i + first));
    box.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  return geometry.setIndex(index);
}

/**
 * @param {object} o
 * @param {THREE.Object3D} o.group Where they are added.
 * @param {object} o.uniforms What the town's windows share (`cityGlassUniforms`; the `glass` of a walk-in kit).
 * @param {ReturnType<typeof import('../../motion/towns/bus-line.js').createBusLine>['buses']} o.buses
 * @param {number} [o.paint=0xe6e6e0] Their colour.
 * @param {typeof BUS_BODY} [o.body=BUS_BODY] Where their doors are.
 * @param {{ shut: string, open: string }} [o.kinds] The kinds of vehicle they are drawn as, `open` with holes where its doors are.
 * @param {object | null} [o.workers=null] A pool that does `vehicleJobs`; else the page makes them.
 * @param {number} [o.crew=11] How many sit in one.
 * @param {string | null} [o.says=null] What the sign over the windscreen says, at most ten letters; else a number and a place.
 * @param {string[] | null} [o.plates=null] What their number plates say, one after another, at most nine letters, figures and spaces each; else drawn for each.
 * @returns {{ ready: Promise<void>, update: (camera: THREE.Camera, seconds: number, light?: { night?: boolean }) => void, dispose: () => void }}
 */
export function createLineBuses({
  group,
  uniforms,
  buses,
  paint = 0xe6e6e0,
  body = BUS_BODY,
  kinds = { shut: 'bus', open: 'busAtStop' },
  workers = null,
  crew = 11,
  says = null,
  plates = null,
}) {
  const { r, g, b } = new THREE.Color(paint),
    looks = buses.map((_, i) => ({
      ...{ r, g, b, metal: -1, roll: 0, steer: 0, lights: 0, signals: 0 },
      ...{
        seed: plates ? ((i % plates.length) + 0.21 + 0.09 * (i % 7)) / plates.length : (i * 0.618 + 0.21) % 1,
        crew: crew - (i % 3) * 3,
        dive: 0,
        lean: 0,
        led: true,
      },
    })),
    paces = buses.map(({ v }) => v),
    leaves = body.doors.flatMap(([from, to]) =>
      [
        { hinge: from, turn: 1 },
        { hinge: to, turn: -1 },
      ].map(leaf => ({ ...leaf, wide: (to - from) / 2 - 0.01 })),
    ),
    material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.1 }),
    drawn = new THREE.InstancedMesh(leafGeometry(), material, buses.length * leaves.length),
    [whole, part] = [new THREE.Matrix4(), new THREE.Matrix4()],
    turned = new THREE.Euler(0, 0, 0, 'YXZ'),
    eye = new THREE.Vector3(),
    names = [kinds.shut, kinds.open];
  let fleet = null;
  drawn.count = 0;
  drawn.frustumCulled = false;
  drawn.receiveShadow = true;
  group.add(drawn);
  const made = workers?.pooled?.()
      ? orderVehicles(workers, { names })
      : Promise.resolve({
          kinds: Object.fromEntries(names.map(name => [name, vehicleKind(name)])),
          forms: Object.fromEntries(names.map(name => [name, vehicleForms(name)])),
        }),
    ready = made.then(all => {
      fleet = createVehicleFleet({ group, uniforms, ...all, capacity: Math.max(4, buses.length), says, plates });
    });

  function hang({ x, y, z, yaw, pitch, open }) {
    whole.makeRotationFromEuler(turned.set(-pitch, yaw, 0)).setPosition(x, y, z);
    for (const { hinge, turn, wide } of leaves) {
      // hung at the edge of its door, in the plane of the bus's right side, and swung in about it
      const swing = open * open * (3 - 2 * open) * SWUNG * turn;
      part.makeRotationY((turn > 0 ? Math.PI / 2 : -Math.PI / 2) - swing);
      part.setPosition(-body.width / 2 + 0.03, LEAF.from, body.length / 2 - hinge);
      part.premultiply(whole).scale(eye.set(wide, 1, 1));
      drawn.setMatrixAt(drawn.count++, part);
    }
  }

  return {
    ready,
    update(camera, seconds, { night = false } = {}) {
      if (!fleet) return;
      const share = 1 - Math.exp(-SETTLES * seconds);
      drawn.count = 0;
      fleet.begin(camera);
      buses.forEach((bus, i) => {
        const look = looks[i],
          { x, y, z, yaw, pitch, open, v } = bus;
        if (seconds > 0) look.dive += (SPRINGS * Math.max(-4, Math.min(4, (v - paces[i]) / seconds)) - look.dive) * share;
        paces[i] = v;
        look.roll = (bus.gone / RADIUS) % ROLLS;
        look.steer = bus.steer;
        look.lights = night ? 2 : 1;
        look.signals = bus.brakes || bus.stop >= 0 ? 1 : 0;
        fleet.put(open > 0 ? kinds.open : kinds.shut, x, y, z, yaw, pitch, look);
        if (open > 0 && Math.hypot(camera.position.x - x, camera.position.z - z) < SEEN) hang(bus);
      });
      fleet.end();
      drawn.visible = drawn.count > 0;
      drawn.instanceMatrix.needsUpdate = drawn.visible;
    },
    dispose() {
      group.remove(drawn);
      drawn.geometry.dispose();
      drawn.dispose();
      material.dispose();
      fleet?.dispose();
    },
  };
}
