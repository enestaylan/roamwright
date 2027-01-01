/**
 * Draws a town's vehicles: every kind in five levels of detail, all of one material, each level of a kind in one draw; near by with
 * panes one sees through and people in their seats. What stands and what drives is handed in each frame; nothing is made while it runs but
 * those people, one a frame at the start.
 *
 * ```js
 * const { saloon } = VEHICLE_KINDS,
 *   fleet = createVehicleFleet({ group: scene, uniforms: cityGlassUniforms(cityUniforms(), null), kinds: { saloon } });
 * fleet.begin(camera); // each frame
 * fleet.put('saloon', 4, 0, -10, 0, 0, { r: 0.5, g: 0.1, b: 0.1, metal: 0.4, roll: 0, steer: 0, lights: 0, signals: 0 });
 * fleet.end();
 * ```
 *
 * @level place
 * @need many vehicles drawn at once, plainer the farther they are
 * @module
 */

import * as THREE from 'three';
import { holdAlone, releaseArray, releaseIndexArray, releasePositionArray } from '../../geometry/meshes/geometry-view.js';
import { vehicleForms } from '../../geometry/vehicles/vehicle-jobs.js';
import { vehicleKinds } from '../../geometry/vehicles/vehicle-kinds.js';
import { createVehicleGround, tyresOf } from './vehicle-ground.js';
import { createVehicleGlass, createVehicleMaterial } from './vehicle-material.js';
import { createVehicleRiders } from './vehicle-riders.js';

/** How far a level of detail reaches in a view of 50 degrees, metres: in full and with an inside, with less, with less
 * again, in the large only, and how far a vehicle is drawn at all. */
export const FLEET_REACH = Object.freeze({ near: 11, middle: 30, distant: 75, small: 150, far: 900 });

const CASTS = [2, 2, 1, 0, 0], // how many levels plainer the form is that throws a level's shadow
  USUAL_VIEW = Math.tan(Math.PI * (25 / 180)), // half the height of a view of 50 degrees, a metre before the eye
  UNSEEN = 2, // the level of one behind the eye, of which only the shadow is seen
  GROUND = 140; // metres to which a vehicle's dark on the road is drawn

function send(attribute, count) {
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0, count * attribute.itemSize);
  attribute.needsUpdate = true;
}

// One array of numbers after the other.
function joined(one, other) {
  const both = new one.constructor(one.length + other.length);
  both.set(one);
  both.set(other, one.length);
  return both;
}

// A vehicle's form, and behind it in the same buffers the plainer one that throws its shadow and is seen in a mirror of water. The page lets go of
// both once the card has them, but not of the copies' rows, which it writes in each frame.
function vehicleGeometry(parts, copies, plainer = null) {
  const geometry = new THREE.BufferGeometry(),
    corners = parts.position.length / 3;
  for (const [name, key, size] of [
    ['position', 'position', 3],
    ['normal', 'normal', 3],
    ['aFace', 'face', 1],
    ['aWheel', 'wheel', 3],
    ['aMark', 'mark', 3],
  ])
    geometry.setAttribute(
      name,
      new THREE.BufferAttribute(plainer ? joined(parts[key], plainer[key]) : parts[key], size).onUpload(
        name === 'position' ? releasePositionArray : releaseArray,
      ),
    );
  geometry.computeBoundingSphere(); // while its corners are here
  const index = plainer
    ? joined(
        Uint32Array.from(parts.index),
        Uint32Array.from(plainer.index, corner => corner + corners),
      )
    : parts.index;
  geometry.setIndex(new THREE.BufferAttribute(index, 1).onUpload(releaseIndexArray));
  if (plainer) holdAlone([geometry.index, ...Object.values(geometry.attributes)]); // joined here, for this alone
  for (const [name, attribute] of Object.entries(copies)) geometry.setAttribute(name, attribute);
  geometry.setDrawRange(0, parts.index.length);
  return geometry;
}

// Has a mesh throw the shadow of the plainer form at the end of its buffers, and show that form in the mirror of a water or a wet street
// (`planar-reflection.js`, whose camera knows the water's level): ripples leave nothing to be seen of a door's seam or a wheel's bolts.
function drawPlainer(mesh, own, plainer) {
  const ownForm = () => mesh.geometry.setDrawRange(0, own);
  mesh.userData.isDrawnAtOnce = true; // (what follows its drawing draws nothing more)
  mesh.onBeforeShadow = () => mesh.geometry.setDrawRange(own, plainer);
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    if (camera.waterLevel !== undefined) mesh.geometry.setDrawRange(own, plainer);
  };
  mesh.onAfterShadow = mesh.onAfterRender = ownForm;
}

/**
 * Makes the vehicles ready to be drawn.
 *
 * @param {object} o
 * @param {THREE.Object3D} o.group Where they are added.
 * @param {object} o.uniforms What the town's windows share (`cityGlassUniforms`).
 * @param {Object<string, import('../../geometry/vehicles/vehicle-kinds.js').VehicleKind>} [o.kinds] The kinds, by name: the engine's and the
 *   world's own if not said.
 * @param {Record<string, ReturnType<typeof vehicleForms>>} [o.forms] What they are drawn with, and
 * @param {Array<ReturnType<typeof import('../../geometry/vehicles/vehicle-jobs.js').vehicleRider>>} [o.seated] who sits in them, made ahead on workers
 *   (`orderVehicles`, geometry/vehicles/vehicle-jobs.js). What is left out is made here and now, which no page that is drawn has the time for; with
 *   `seated: null` nobody sits in any of them.
 * @param {number} [o.capacity=260] The most of one kind.
 * @param {string | null} [o.says=null] What the signs of its buses and trams say (`createVehicleMaterial`); else each a line and a place of its own.
 * @param {string[]} [o.plates] What their number plates say, one for each by its `seed`, a `?` and a `#` in it a letter and a figure drawn for each; with `letters` and `cabNumbers`, as
 *   `createVehicleMaterial` has them.
 * @param {string} [o.cabPlate] A separate plate pattern for cabs.
 * @param {string} [o.cabWord=TAXI] The word on the roof of an unnumbered cab.
 * @param {typeof FLEET_REACH} [o.reach] How far each level reaches.
 * @param {(mesh: THREE.InstancedMesh, tinted: boolean) => Promise<unknown>} [o.warm] Readies the card for panes one sees through and for who sits
 *   behind them (`createFirstDraws`): until it is ready a vehicle near by is drawn in the form of one farther off, whose windows are shut.
 * @param {number} [o.dirt=0] How dirty they are, 0 to 1.
 * @returns {{ kinds: object, shapeOf: (name: string) => import('../../geometry/vehicles/vehicle-build.js').VehicleShape, begin: (camera: THREE.Camera) => void, put: Function, end: () => void, setReach: (scale: number) => void,
 *   meshes: THREE.InstancedMesh[], dispose: () => void }} `shapeOf` tells where a kind's axles and seats are. Each frame `begin`, then `put(name, x, y, z, yaw, pitch, look, bank = 0)` for each, then `end`.
 *   Angles in radians: pitch raises the nose, bank raises the left side of the whole vehicle on a cross slope. `look`: `{ r, g, b, metal,
 *   roll, steer, lights, signals, seed, crew, dive, lean }` as `createVehicleMaterial` reads them, the last four 0 if not said; `led: false` leaves
 *   the driver's seat empty.
 */
export function createVehicleFleet({
  group,
  uniforms,
  kinds = vehicleKinds(),
  forms: ahead = {},
  seated = [],
  capacity = 260,
  says = null,
  plates,
  letters,
  cabPlate,
  cabWord,
  cabNumbers,
  reach = FLEET_REACH,
  warm = null,
  dirt = 0,
}) {
  const material = createVehicleMaterial(uniforms, { says, plates, letters, cabPlate, cabWord, cabNumbers, dirt }),
    glazing = createVehicleGlass(uniforms),
    meshOf = (geometry, look, name) => {
      const mesh = new THREE.InstancedMesh(geometry, look, capacity);
      mesh.name = name;
      mesh.count = 0;
      mesh.frustumCulled = false; // each vehicle is asked for itself in `put`
      mesh.receiveShadow = true;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      group.add(mesh);
      return mesh;
    },
    fleet = new Map(
      Object.entries(kinds).map(([name, kind]) => {
        const forms = ahead[name] ?? vehicleForms(kind),
          { shape } = forms[0];
        return [
          name,
          {
            shape,
            long: shape.length,
            wide: shape.width,
            tyres: tyresOf(shape),
            seats: shape.seats,
            levels: forms.map((parts, level) => {
              const plainer = forms[level + CASTS[level]],
                copies = Object.fromEntries(
                  ['iPaint', 'iState', 'iMore'].map(one => [
                    one,
                    new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage),
                  ]),
                ),
                mesh = meshOf(vehicleGeometry(parts, copies, plainer), material, `${name}-${level}`);
              mesh.castShadow = level < 3; // a shadow from farther off is a few texels long
              drawPlainer(mesh, parts.index.length, plainer.index.length);
              let glass = null;
              if (parts.glass) {
                glass = meshOf(vehicleGeometry(parts.glass, copies), glazing, `${name}-glass`);
                glass.instanceMatrix = mesh.instanceMatrix;
                glass.userData.eyeOnly = true; // the plainer form has its panes in one with it
              }
              return { mesh, glass, ...copies };
            }),
          },
        ];
      }),
    ),
    meshes = [...fleet.values()].flatMap(({ levels }) => levels.map(({ mesh }) => mesh)),
    panes = [...fleet.values()].flatMap(({ levels }) => levels.flatMap(({ glass }) => glass ?? [])),
    ground = createVehicleGround({ capacity: capacity * 2 }),
    riders = createVehicleRiders({ group, uniforms, seated, capacity }),
    eye = new THREE.Vector3(),
    seen = new THREE.Frustum(),
    through = new THREE.Matrix4(),
    ball = new THREE.Sphere();
  ahead = null; // their shapes are in the meshes: what is given back must not hold them a second time
  let open = !warm, // whether one may look in through the windows
    scale = 1,
    lens = 1; // how much larger the view shows things than one of 50 degrees
  group.add(ground.mesh);
  if (warm) {
    riders.make();
    Promise.all([panes[0], riders.made[0]].map(mesh => mesh && warm(mesh, false))).then(() => (open = true));
  }

  const reaches = [reach.near, reach.middle, reach.distant, reach.small];
  function levelAt(away) {
    let level = 0;
    while (level < reaches.length && away >= reaches[level] * scale * lens) level++;
    return level;
  }

  // Writes the matrix of the vehicle in hand, `lift` metres over where it stands.
  const at = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, bank: 0 };
  function turn(into, to, lift = 0) {
    const sine = Math.sin(at.yaw),
      cosine = Math.cos(at.yaw),
      dip = Math.sin(at.pitch),
      level = Math.cos(at.pitch);
    if (at.bank) {
      // Turn the lateral and up axes together so the tyre shadows stay directly under the wheels.
      const s = Math.sin(at.bank),
        c = Math.cos(at.bank);
      into[to] = cosine * c - sine * dip * s;
      into[to + 1] = level * s;
      into[to + 2] = -sine * c - cosine * dip * s;
      into[to + 4] = -cosine * s - sine * dip * c;
      into[to + 5] = level * c;
      into[to + 6] = sine * s - cosine * dip * c;
    } else {
      into[to] = cosine;
      into[to + 1] = 0;
      into[to + 2] = -sine;
      into[to + 4] = -sine * dip;
      into[to + 5] = level;
      into[to + 6] = -cosine * dip;
    }
    into[to + 3] = 0;
    into[to + 7] = 0;
    into[to + 8] = sine * level;
    into[to + 9] = dip;
    into[to + 10] = cosine * level;
    into[to + 11] = 0;
    into[to + 12] = at.x;
    into[to + 13] = at.y + lift;
    into[to + 14] = at.z;
    into[to + 15] = 1;
  }

  return {
    meshes,
    kinds,
    shapeOf: name => fleet.get(name).shape,
    setReach(times) {
      scale = times;
    },
    begin(camera) {
      eye.setFromMatrixPosition(camera.matrixWorld);
      lens = camera.projectionMatrix.elements[5] * USUAL_VIEW;
      seen.setFromProjectionMatrix(through.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const mesh of meshes) mesh.count = 0;
      ground.begin();
      riders.make();
      riders.begin();
    },
    put(name, x, y, z, yaw, pitch, look, bank = 0) {
      const { long, wide, tyres, seats, levels } = fleet.get(name),
        away = Math.hypot(x - eye.x, y - eye.y, z - eye.z) - long / 2;
      if (away > reach.far * Math.max(1, scale)) return;
      ball.center.set(x, y + 1.2, z);
      ball.radius = long * 0.62;
      // one out of sight may still throw its shadow into it
      const shown = seen.intersectsSphere(ball);
      if (away > 40 && !shown) return;
      const level = !shown ? UNSEEN : levels[0].glass && !open ? Math.max(1, levelAt(away)) : levelAt(away),
        { mesh, iPaint, iState, iMore } = levels[level],
        i = mesh.count;
      if (i >= capacity) return;
      mesh.count++;
      at.x = x;
      at.y = y;
      at.z = z;
      at.yaw = yaw;
      at.pitch = pitch;
      at.bank = bank;
      turn(mesh.instanceMatrix.array, i * 16);
      if (away < GROUND) ground.put(turn, wide / 2, long / 2, tyres);
      iPaint.setXYZW(i, look.r, look.g, look.b, look.metal);
      iState.setXYZW(i, look.roll, look.steer, look.lights, look.signals);
      iMore.setXYZW(i, look.seed ?? 0, look.crew ?? 0, look.dive ?? 0, look.lean ?? 0);
      if (level) return;
      for (let seat = look.led === false ? 1 : 0; seat < seats.length && seat < look.crew; seat++)
        riders.put(mesh.instanceMatrix.array, i * 16, seats[seat], seat === 0, Math.floor((look.seed ?? 0) * 997) + seat * 3);
    },
    end() {
      riders.end();
      ground.end();
      for (const { levels } of fleet.values())
        for (const { mesh, glass, iPaint, iState, iMore } of levels) {
          mesh.visible = mesh.count > 0;
          if (glass) {
            glass.count = mesh.count;
            glass.visible = mesh.visible;
          }
          if (!mesh.count) continue;
          send(mesh.instanceMatrix, mesh.count);
          send(iPaint, mesh.count);
          send(iState, mesh.count);
          send(iMore, mesh.count);
        }
    },
    dispose() {
      for (const mesh of [...meshes, ...panes]) {
        group.remove(mesh);
        mesh.geometry.dispose();
        mesh.dispose();
      }
      riders.dispose();
      group.remove(ground.mesh);
      ground.dispose();
      material.dispose();
      glazing.dispose();
    },
  };
}
