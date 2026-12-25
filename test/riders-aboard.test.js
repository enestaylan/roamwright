import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createRidersAboard, createShipKit, createShipMeshes, SHIP_PRESETS, stationShip } from '../index.js';

const DT = 1 / 60;
const person = (x, z) => ({ group: new THREE.Group(), x, z, px: x, pz: z, y: 0, fixY: null, yaw: 0, turn: NaN, move: null });
// A frame of the loop: the cast is posed where it was, the coach is moved, and its riders are taken along.
function play(aboard, cast, seconds, drive = () => {}) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    for (const a of cast) {
      a.group.position.set(a.x, a.fixY ?? 0, a.z);
      a.group.rotation.set(0, a.yaw, 0);
    }
    drive(DT);
    aboard.tick(DT);
  }
}

test('everyone aboard keeps a seat as the coach goes round a bend, and is drawn in it that very frame', () => {
  const aboard = createRidersAboard(),
    coach = new THREE.Group(),
    driver = person(9, 9),
    guard = person(9, 9),
    seat = new THREE.Vector3();
  coach.rotation.order = 'YXZ';
  aboard.board(driver, coach, [0, 2, 4]);
  aboard.board(guard, coach, [1.5, 1, -1], { yaw: Math.PI / 2 });
  play(aboard, [driver, guard], 2, dt => {
    coach.position.z += 6 * dt;
    coach.rotation.y += 0.7 * dt;
    coach.rotation.x = 0.1;
  });
  for (const [a, at, turn] of [
    [driver, [0, 2, 4], 0],
    [guard, [1.5, 1, -1], Math.PI / 2],
  ]) {
    coach.updateMatrixWorld(true);
    assert.ok(a.group.position.distanceTo(seat.set(...at).applyMatrix4(coach.matrixWorld)) < 1e-6);
    assert.ok(Math.abs(a.group.rotation.y - (coach.rotation.y + turn)) < 1e-6);
    assert.equal(a.px, a.x, 'nobody walks while carried');
  }
});

test('a guard climbs down without a jump, stands on the ground, and is free', () => {
  const aboard = createRidersAboard(),
    coach = new THREE.Group(),
    guard = person(0, 0);
  aboard.board(guard, coach, [1.5, 1, 0]);
  play(aboard, [guard], 0.2);
  aboard.alight(guard, 2.4, 0, 0, 0.6);
  let was = guard.group.position.clone(),
    most = 0;
  play(aboard, [guard], 0.7, () => {
    most = Math.max(most, was.distanceTo(guard.group.position));
    was = guard.group.position.clone();
  });
  assert.ok(most < 0.08, `no frame moves the body by ${most.toFixed(3)} m`);
  assert.equal(guard.fixY, null);
  assert.ok(Math.abs(guard.x - 2.4) < 1e-6);
  assert.ok(!aboard.isAboard(guard));
});

test('crew aboard a rolling ship keep their deck spots across forward play and arbitrary seeks', () => {
  const kit = createShipKit(),
    spec = SHIP_PRESETS.cog,
    ship = createShipMeshes({ kit }).buildShip(spec),
    station = stationShip(ship, spec, {
      x: 20,
      z: -15,
      yaw: 0.7,
      open: 1.2,
      wind: { x: 0.9, z: 0.4, speed: 8 },
      sailing: true,
    }),
    aboard = createRidersAboard(),
    captain = person(0, 0),
    helmsman = person(0, 0),
    seat = new THREE.Vector3();
  const captainSeat = [0.4, ship.deckAt(0.4, 3.2), 3.2];
  const helmSeat = [-0.5, ship.deckAt(-0.5, 4.4), 4.4];
  aboard.board(captain, ship.group, captainSeat, { yaw: Math.PI });
  aboard.board(helmsman, ship.group, helmSeat, { yaw: Math.PI, tilt: 0.7 });

  const saved = [];
  for (const t of [0, 6.4, 21.8, 3.2, 6.4]) {
    station.update(t);
    aboard.tick(0);
    ship.group.updateMatrixWorld(true);
    assert.ok(captain.group.position.distanceTo(seat.set(...captainSeat).applyMatrix4(ship.group.matrixWorld)) < 1e-6);
    assert.ok(helmsman.group.position.distanceTo(seat.set(...helmSeat).applyMatrix4(ship.group.matrixWorld)) < 1e-6);
    assert.equal(captain.group.rotation.x, 0, 'standing captain stays upright');
    assert.equal(captain.group.rotation.z, 0, 'standing captain stays upright');
    if (t === 6.4) saved.push([captain.group.position.clone(), helmsman.group.position.clone(), helmsman.group.rotation.clone()]);
  }
  assert.ok(saved[0][0].equals(saved[1][0]), 'standing rider seeks to exact same position');
  assert.ok(saved[0][1].equals(saved[1][1]), 'seated rider seeks to exact same position');
  assert.ok(saved[0][2].equals(saved[1][2]), 'seated rider seeks to exact same tilt');
  aboard.clear();
  assert.equal(helmsman.group.rotation.x, 0);
  assert.equal(helmsman.group.rotation.z, 0);
});
