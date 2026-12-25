import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createLabelRange } from '../rendering/marks/label-range.js';
import { createSceneMarkers, DEFAULT_MARKER_COLORS, projectWaypoint } from '../rendering/marks/scene-markers.js';

function installStubCanvas() {
  const prev = globalThis.document;
  globalThis.document = {
    createElement() {
      return {
        width: 0,
        height: 0,
        getContext() {
          return {
            font: '',
            textAlign: '',
            textBaseline: '',
            shadowColor: '',
            shadowBlur: 0,
            fillStyle: '',
            measureText(t) {
              return { width: t.length * 14 };
            },
            beginPath() {},
            roundRect() {},
            fill() {},
            translate() {},
            scale() {},
            fillText() {},
          };
        },
      };
    },
  };
  return () => {
    if (prev === undefined) delete globalThis.document;
    else globalThis.document = prev;
  };
}

test('scene markers instance rings and gems, cull overlapping labels, and arm triggers with hysteresis', () => {
  const restore = installStubCanvas();
  try {
    const camera = new THREE.PerspectiveCamera(50, 1280 / 720, 0.2, 400);
    camera.position.set(0, 2.5, 10);
    camera.lookAt(0, 2, 0);
    camera.updateMatrixWorld(true);
    camera.updateProjectionMatrix();

    const parent = new THREE.Group();
    const roomParent = new THREE.Group();
    const labelRange = createLabelRange(4, 30, 8, 5);
    const warmed = [];
    const triggered = [];
    let hudTopBand = 0;

    const mgr = createSceneMarkers({
      camera,
      defaultParent: parent,
      getViewport: () => ({ width: 1280, height: 720 }),
      labelRange,
      warmLabel: sp => warmed.push(sp),
      colors: DEFAULT_MARKER_COLORS,
      hudTopBand: () => hudTopBand,
    });

    const evA = { id: 'a', title: 'Courtyard Clash' };
    const evB = { id: 'b', title: 'Gate Watch' };
    const evIndoor = { id: 'c', title: 'Chamber Oath' };
    mgr.addMarkers([
      { ev: evA, spaceId: 'yard', parent, x: 0, y: 0, z: 0, roof: null, inside: false },
      { ev: evB, spaceId: 'yard', parent, x: 0.2, y: 0, z: -2, roof: null, inside: false },
      { ev: evIndoor, spaceId: 'room', parent: roomParent, x: 0, y: 0, z: 0, roof: 5, inside: true },
    ]);

    assert.equal(mgr.markers.length, 3);
    assert.ok(mgr.markers[0].rings.isInstancedMesh);
    assert.ok(mgr.markers[0].gems.isInstancedMesh);
    assert.ok(mgr.markers[0].ringScale > 0 && mgr.markers[0].ringScale < 1); // crowded pair shrunk by circleClearances

    const done = new Set();
    mgr.refresh({ shown: true, isDone: ev => done.has(ev.id), isEligible: ev => !done.has(ev.id) });

    // First update: player standing right on evA must not trigger until stepping away (rearm hysteresis).
    const r0 = mgr.update({
      time: 0.5,
      spaceId: 'yard',
      canTrigger: true,
      player: { x: 0, y: 1.65, z: 0 },
      flying: false,
      isEligible: ev => !done.has(ev.id),
      onTrigger: ev => triggered.push(ev.id),
    });
    assert.equal(r0.triggered, null);
    assert.equal(triggered.length, 0);
    assert.equal(warmed.length, 2);
    // Overlapping labels: nearer (evA) wins, farther (evB) yields.
    assert.equal(mgr.markers[0].label.visible, true);
    assert.equal(mgr.markers[1].label.visible, false);
    hudTopBand = 720;
    mgr.update({
      time: 0.6,
      spaceId: 'yard',
      canTrigger: true,
      player: { x: 0, y: 1.65, z: 0 },
      flying: false,
      isEligible: ev => !done.has(ev.id),
      onTrigger: ev => triggered.push(ev.id),
    });
    assert.equal(mgr.markers[0].label.visible, false, 'the HUD’s top band excludes a label');
    hudTopBand = 0;

    // Step away to arm, then step back in to trigger.
    mgr.update({
      time: 1.0,
      spaceId: 'yard',
      canTrigger: true,
      player: { x: 8, y: 1.65, z: 0 },
      flying: false,
      isEligible: ev => !done.has(ev.id),
      onTrigger: ev => triggered.push(ev.id),
    });
    assert.equal(mgr.markers[0].armed, true);

    const r2 = mgr.update({
      time: 1.5,
      spaceId: 'yard',
      canTrigger: true,
      player: { x: 0.05, y: 1.65, z: 0 },
      flying: false,
      isEligible: ev => !done.has(ev.id),
      onTrigger: ev => triggered.push(ev.id),
    });
    assert.equal(r2.triggered?.ev.id, 'a');
    assert.deepEqual(triggered, ['a']);

    // Indoor room fades ring intensity when label is readable and reports roomEvent.
    camera.position.set(0, 2.2, 6);
    camera.lookAt(0, 2, 0);
    camera.updateMatrixWorld(true);
    const rRoom = mgr.update({ time: 2.0, spaceId: 'room', canTrigger: false });
    assert.equal(rRoom.roomEvent?.ev.id, 'c');
    assert.ok(mgr.markers[2].ringIntensity < 1);

    mgr.disarmAll();
    assert.equal(mgr.markers[0].armed, false);
  } finally {
    restore();
  }
});

test('a released space takes its markers, their label, their solids and their beam, and leaves another space’s alone', () => {
  const restore = installStubCanvas();
  try {
    const camera = new THREE.PerspectiveCamera(50, 1280 / 720, 0.2, 400);
    camera.position.set(0, 2.5, 10);
    camera.lookAt(0, 2, 0);
    camera.updateMatrixWorld(true);
    camera.updateProjectionMatrix();
    const yard = new THREE.Group(),
      room = new THREE.Group(),
      releasedBeams = [];
    const mgr = createSceneMarkers({
      camera,
      defaultParent: yard,
      getViewport: () => ({ width: 1280, height: 720 }),
      labelRange: createLabelRange(4, 30, 8, 5),
      createBeam: () => new THREE.Group(),
      releaseBeam: beam => releasedBeams.push(beam),
    });
    const evYard = { id: 'a', title: 'Courtyard Clash' };
    const evRoom = { id: 'c', title: 'Chamber Oath' };
    mgr.addMarkers([
      { ev: evYard, spaceId: 'yard', x: 0, y: 0, z: 0 },
      { ev: evRoom, spaceId: 'room', parent: room, x: 0, y: 0, z: 0, roof: 5, inside: true },
    ]);
    mgr.update({ time: 0.5, spaceId: 'room', canTrigger: false }); // near enough to paint the room's label
    const [yardMarker, roomMarker] = mgr.markers;
    assert.ok(roomMarker.label, 'the room’s marker has its label');
    let texturesDisposed = 0,
      solidsDisposed = 0,
      kitDisposed = 0;
    roomMarker.label.material.map.addEventListener('dispose', () => texturesDisposed++);
    roomMarker.rings.addEventListener('dispose', () => solidsDisposed++);
    roomMarker.gems.addEventListener('dispose', () => solidsDisposed++);
    roomMarker.rings.geometry.addEventListener('dispose', () => kitDisposed++);
    assert.equal(mgr.releaseSpace('room'), 1);
    assert.equal(mgr.releaseSpace('room'), 0);
    assert.deepEqual(mgr.markers, [yardMarker]);
    assert.equal(texturesDisposed, 1, 'the label’s texture, which is the markers’ own, goes');
    assert.equal(solidsDisposed, 2, 'the rings and the gems give up their instance buffers');
    assert.equal(kitDisposed, 0, 'the kit’s geometry stays for the markers left');
    assert.equal(roomMarker.g.parent, null);
    assert.equal(roomMarker.rings.parent, null);
    assert.deepEqual(releasedBeams, [roomMarker.beam]);
    assert.equal(yardMarker.g.parent, yard);
    assert.equal(yardMarker.rings.parent, yard);

    // built again, the space's markers stand in it as they did the first time
    mgr.addMarkers([{ ev: evRoom, spaceId: 'room', parent: room, x: 0, y: 0, z: 0, roof: 5, inside: true }]);
    assert.equal(mgr.markers.length, 2);
    assert.ok(room.children.includes(mgr.markers[1].g));
    assert.ok(room.children.includes(mgr.markers[1].rings));
    assert.equal(mgr.releaseSpace('yard'), 1);
    assert.equal(mgr.markers.length, 1);
  } finally {
    restore();
  }
});

test('projectWaypoint clamps targets inside margins and flags off-screen and behind targets', () => {
  const camera = new THREE.PerspectiveCamera(50, 1280 / 720, 0.2, 400);
  camera.position.set(0, 3, 10);
  camera.lookAt(0, 3, 0);
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();

  const onScreen = projectWaypoint({ x: 0, y: 0, z: 0 }, camera, { width: 1280, height: 720 }, { clearLeft: 80 });
  assert.equal(onScreen.off, false);
  assert.equal(onScreen.behind, false);
  assert.ok(onScreen.x > 600 && onScreen.x < 680);

  const behind = projectWaypoint({ x: 0, y: 0, z: 30 }, camera, { width: 1280, height: 720 }, { clearLeft: 80 });
  assert.equal(behind.off, true);
  assert.equal(behind.behind, true);
  assert.ok(behind.x >= 80 && behind.x <= 1246);
  assert.ok(behind.y >= 96 && behind.y <= 660);
});
