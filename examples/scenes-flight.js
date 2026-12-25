/**
 * Six gliders that sweep in two abreast, for the scenes page.
 * @module
 */

import * as THREE from 'three';
import { bindSceneOnlySet, createCompanyFlight, createDismount, GeometryBuilder } from 'roamwright';
import { placeBankedAt, placement } from 'roamwright/geometry/builder/placement.js';
import { C, createUnitShapes, TRS } from 'roamwright/geometry/builder/primitives.js';

const COUNT = 6;
const CYCLE_LEN = 18;

// Builds a sleek procedural winged glider (tapered hull, swept dihedral wings and dorsal fin) facing +z.
function buildGliderGeometry() {
  const b = new GeometryBuilder();
  const U = createUnitShapes();
  const body = C(0x363432);
  const wing = C(0x7c6a50);
  const trim = C(0xc2aa80);
  // Tapered fuselage (forward nose cone + rear tail boom)
  b.add(U.cone6, body, TRS(0, 0, 0.35, 0.38, 1.4, 0.38, 0, Math.PI / 2));
  b.add(U.cone6, body, TRS(0, 0, 0.35, 0.36, 1.9, 0.32, 0, -Math.PI / 2));
  // Dorsal fin and tailplane
  b.add(U.prism, trim, TRS(0, 0.06, -1.05, 0.07, 0.42, 0.65));
  b.box(0, 0.02, -1.12, 0.95, 0.04, 0.34, wing);
  // Swept dihedral main wings
  for (const s of [-1, 1]) {
    b.box(s * 0.85, 0.08, 0.12, 1.55, 0.05, 0.62, wing, s * -0.22, 0, s * 0.12);
    b.box(s * 1.75, 0.22, -0.1, 0.78, 0.04, 0.36, trim, s * -0.32, 0, s * 0.2);
  }
  return b.build();
}

// Scene-only landing markers (paired stone beacons with pennants framing the courtyard drop), shown only in flight view.
function buildLandingMarkers(groundAt) {
  const b = new GeometryBuilder();
  const U = createUnitShapes();
  const post = C(0x5b4a38);
  const stone = C(0x888173);
  const cloth = C(0x9a3d2e);
  for (const [x, z] of [
    [-7.5, -16],
    [7.5, -16],
    [-7.5, -28],
    [7.5, -28],
  ]) {
    const y = groundAt(x, z);
    b.add(U.cyl6, stone, TRS(x, y - 0.1, z, 0.65, 0.45, 0.65));
    b.add(U.cyl6, post, TRS(x, y + 0.35, z, 0.12, 2.8, 0.12));
    b.box(x + (x < 0 ? 0.48 : -0.48), y + 2.65, z, 0.9, 0.42, 0.04, cloth);
  }
  const mesh = new THREE.Mesh(b.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Creates a scene-only company flight drop over the courtyard using {@link createCompanyFlight},
 * {@link bindSceneOnlySet} and precomputed ride-along camera rows. Zero allocations per frame.
 * @param {{ parent: THREE.Object3D, groundAt: (x: number, z: number) => number, spawnActor: Function, motion: object }} options
 */
export function addCompanyFlightDemo({ parent, groundAt, spawnActor, motion }) {
  const listeners = new Map();
  const on = (event, fn) => {
    if (!listeners.has(event)) listeners.set(event, []);
    listeners.get(event).push(fn);
  };
  const emit = (event, payload) => {
    const list = listeners.get(event);
    if (!list) return;
    for (let i = 0; i < list.length; i++) list[i](payload);
  };

  const group = new THREE.Group();
  group.name = 'flightDrop';
  group.visible = false;
  parent.add(group);
  group.add(buildLandingMarkers(groundAt));

  bindSceneOnlySet({ cueId: 'flightDrop', group, on });

  // Six gliders sweep in two abreast from the southern hills over the courtyard, banking into the clear meadow beyond.
  const ways = Array.from({ length: COUNT }, (_, i) => {
    const pair = (i / 2) | 0;
    const side = i % 2 ? 1 : -1;
    const laneX = side * 3.0;
    const slotZ = -26 + pair * 5.2;
    const landY = groundAt(laneX, slotZ) + 0.45;
    return {
      start: pair * 0.42,
      // Let the trailing gliders clear the first pair before dropping.
      touchdown: pair ? { y: landY, approach: { height: 5, rise: 0.7, hold: 0.2, descent: 1.5 } } : { y: landY, lift: 0.4 },
      points: [
        [laneX - 28, 22, 56],
        [laneX - 10, 14, 24],
        [laneX, 9.5, 4],
        [laneX, landY + 2.6, slotZ + 12],
        [laneX, landY, slotZ],
      ],
    };
  });

  const flight = createCompanyFlight({
    ways,
    out: [
      [24, 26, -42],
      [62, 42, 48],
    ],
    speed: 16,
    skim: 12,
    rest: 2.2,
    leap: 2.0,
    leapForward: 10,
    leapHeight: 14,
    outSpeed: 20,
  });

  // Precompute ride-along camera rows behind the lead glider across the approach and bank over the courtyard.
  const camRows = flight.rideCamera(0, 0.5, 5.25, { step: 0.25, back: 7.5, up: 2.6, ahead: 22, down: 2.4, lens: 44 });

  const gliderGeo = buildGliderGeometry();
  const gliderMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0.14 });
  const gliders = new THREE.InstancedMesh(gliderGeo, gliderMat, COUNT);
  gliders.frustumCulled = false;
  gliders.castShadow = true;
  gliders.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(gliders);

  const pose = { x: 0, y: 0, z: 0, ry: 0, rx: 0, rz: 0, beat: 0, seated: false, gone: false };
  const place = placement();
  // A courier rides the leading glider just ahead of the wing and springs clear when it stops.
  const courier = spawnActor(
    'courier',
    { h: 1, w: 1, skin: 0xb28765, hair: 0x473322, hairStyle: 'short', garb: 'leather', c1: 0x954e2e, c2: 0x37281e },
    0,
    0,
    0,
  );
  group.add(courier.group);
  const stop = flight.landing(0);
  const seat = flight.poseAt(0, stop.t + 0.1, {});
  seat.y += 0.18;
  seat.z -= 0.61;
  const x = seat.x - 1.55,
    z = seat.z - 0.45;
  const dismount = createDismount(seat, { x, z, ry: Math.PI, negativeY: groundAt(x + 0.14, z), positiveY: groundAt(x - 0.14, z) }, 1);
  const offset = new THREE.Vector3();
  let flightT = 1.6;

  function setActive(active) {
    if (active) {
      flightT = 1.6;
      emit('scene:cue', [0, 'cue', 'flightDrop', 'show']);
    } else {
      emit('scene:end');
    }
  }

  function update(dt, camera) {
    if (!group.visible) return;
    flightT = (flightT + dt) % CYCLE_LEN;
    for (let i = 0; i < COUNT; i++) {
      flight.poseAt(i, flightT, pose);
      if (i === 0) {
        const phase = (flightT - stop.t) / 0.85;
        const p = phase <= 0 ? pose : dismount(phase);
        courier.pose = phase < 0.36 ? 'sit' : 'crouch';
        courier.x = p.x;
        courier.z = p.z;
        courier.y = groundAt(p.x, p.z);
        courier.yaw = p.ry;
        motion.poseActor(courier, 0, dt, flightT);
        const body = courier.group;
        body.rotation.set(p.rx, p.ry, p.rz, 'YXZ');
        offset.set(0, phase <= 0 ? 0.18 : 0, phase <= 0 ? 0.61 : 0).applyQuaternion(body.quaternion);
        body.position.set(p.x, p.y, p.z).add(offset);
        body.position.y -= phase <= 0 ? 0.46 : 0.46 + Math.min(1, phase * 1.5) * 0.11;
      }
      place.x = pose.x;
      place.y = pose.gone ? -100 : pose.y;
      place.z = pose.z;
      place.ry = pose.ry;
      place.rx = pose.rx;
      place.rz = pose.rz;
      place.s = 1;
      placeBankedAt(gliders.instanceMatrix.array, i * 16, place);
    }
    gliders.instanceMatrix.needsUpdate = true;

    if (!camera) return;
    const first = camRows[0];
    const last = camRows[camRows.length - 1];
    if (flightT <= last[0]) {
      const clamped = Math.max(first[0], flightT);
      let k = 0;
      while (k < camRows.length - 2 && camRows[k + 1][0] < clamped) k++;
      const a = camRows[k];
      const b = camRows[k + 1];
      const f = b[0] > a[0] ? (clamped - a[0]) / (b[0] - a[0]) : 0;
      camera.fov = a[8];
      camera.updateProjectionMatrix();
      camera.position.set(a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f);
      camera.lookAt(a[4] + (b[4] - a[4]) * f, a[5] + (b[5] - a[5]) * f, a[6] + (b[6] - a[6]) * f);
    } else {
      // Hold an elevated meadow view while the company lands, leaps and wheels away.
      camera.fov = 44;
      camera.updateProjectionMatrix();
      camera.position.set(-14, 7.2, -8);
      camera.lookAt(0, 4.5, -24);
    }
  }

  return { setActive, update, group };
}
