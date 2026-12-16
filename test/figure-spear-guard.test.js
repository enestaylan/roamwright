import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFigureAssembler, createFigureBuilder, createFigurePose, figureActor, geometryOf } from '../index.js';

// A spear in guard is held in both hands: the rear hand closes on the shaft a forearm's length ahead of the fist, and lets
// go of it when the guard is dropped and the spear stands upright again.
const DT = 1 / 60,
  PALM = new THREE.Vector3(0, -0.068, 0.012), // the middle of the palm from the wrist (figure-blade-slide.js)
  LOOKS = [
    { garb: 'tunic', h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short', item: 'spear' },
    { garb: 'leather', h: 1.18, w: 0.98, skin: 0x84816d, hair: 0x2c2929, c1: 0x655f58, c2: 0x48413a, hairStyle: 'plait', item: 'spear' },
  ];
const { kit, buildBody } = createFigureBuilder(),
  { assembleFigure } = createFigureAssembler({ material: new THREE.MeshStandardMaterial(), holds: kit.holds }),
  geo = body => ({ ...body, geo: geometryOf(body.parts) });
function spearman(look) {
  const a = figureActor(assembleFigure(look, 'human', geo(buildBody(look, 7, 1)), geo(buildBody(look, 7, 0))), { look, x: 0, z: 0 });
  new THREE.Scene().add(a.group);
  return a;
}
function play(motion, a, seconds, clock) {
  for (let s = 0; s < Math.round(seconds / DT); s++) {
    clock.t += DT;
    motion.travel(a, DT);
    motion.poseActor(a, 0, DT, clock.t);
  }
}
// The shaft runs along its bone's z: how far the middle of the left palm is from that line, how far up it from the fist, and
// the shaft's direction in the world.
function onShaft(a) {
  a.group.updateWorldMatrix(true, true);
  const fist = new THREE.Vector3().setFromMatrixPosition(a.itemR.matrixWorld),
    way = new THREE.Vector3().setFromMatrixColumn(a.itemR.matrixWorld, 2).normalize(),
    palm = PALM.clone().applyMatrix4(a.handL.matrixWorld).sub(fist),
    along = palm.dot(way);
  return { off: palm.addScaledVector(way, -along).length(), along, way };
}

test('a spear held in guard has the rear hand on its shaft ahead of the fist, the point forward and up, and lets go at rest', () => {
  for (const look of LOOKS) {
    const clock = { t: 0 },
      motion = createFigurePose({ clock: () => clock.t, random: () => 0.5 }),
      a = spearman(look);
    a.pose = 'idle';
    play(motion, a, 0.5, clock);
    const rest = onShaft(a);
    assert.ok(rest.way.y > 0.9 || rest.way.y < -0.9, `${look.garb}: at rest the spear stands upright`);
    assert.ok(rest.off > 0.1, `${look.garb}: and the left hand is off it`);
    a.pose = 'guard';
    play(motion, a, 2, clock);
    const { off, along, way } = onShaft(a);
    assert.ok(off < 0.03, `${look.garb}: the left palm on the shaft (${off.toFixed(3)} m off it)`);
    assert.ok(along > 0.2 && along < 0.5, `${look.garb}: a forearm's length ahead of the fist (${along.toFixed(2)})`);
    assert.ok(way.z > 0.75 && way.y > 0 && way.y < 0.5, `${look.garb}: the point forward and a little up`);
    assert.equal(a.spearSupport, true);
    a.pose = 'idle';
    play(motion, a, 2, clock);
    assert.equal(a.spearSupport, false, `${look.garb}: the hand lets go as the guard is dropped`);
    assert.ok(Math.abs(onShaft(a).way.y) > 0.9, `${look.garb}: and the spear stands upright again`);
  }
});
