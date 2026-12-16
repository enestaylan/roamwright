// Arms at rest and folded: a hanging hand clears the skirt it hangs beside, and folded arms hold each hand to the other arm.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFigureAssembler, createFigureBuilder, createFigurePose, figureActor, geometryOf } from '../index.js';

const BASE = { h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short' };
const { kit, buildBody } = createFigureBuilder();

test('a hanging arm stands out as far as the skirt beside its hand needs: further on broad hips, none for no skirt', () => {
  const clear = look => buildBody({ ...BASE, ...look }, 7, 0).clear;
  for (const garb of ['tunic', 'fur', 'armor', 'robe']) {
    assert.ok(clear({ garb }) > 0.03, `${garb}: held out from the skirt (${clear({ garb }).toFixed(3)})`);
    assert.ok(clear({ garb, w: 1.37 }) > clear({ garb }), `${garb}: further out on broad hips`);
    assert.ok(clear({ garb }) < 0.15, `${garb}: and no more than a hand's breadth`);
  }
  assert.equal(clear({ garb: 'skin' }), 0, 'nothing to clear');
});

test('folded arms cross before the chest, each hand at the other arm', () => {
  const look = { ...BASE, garb: 'tunic' },
    geo = body => ({ ...body, geo: geometryOf(body.parts) }),
    { assembleFigure } = createFigureAssembler({ material: new THREE.MeshStandardMaterial(), holds: kit.holds }),
    a = figureActor(assembleFigure(look, 'human', geo(buildBody(look, 7, 1)), geo(buildBody(look, 7, 0))), { look, x: 0, z: 0 });
  new THREE.Scene().add(a.group);
  const clock = { t: 0 },
    motion = createFigurePose({ clock: () => clock.t, random: () => 0.5 });
  a.pose = 'fold';
  for (let s = 0; s < 180; s++) {
    clock.t += 1 / 60;
    motion.poseActor(a, 0, 1 / 60, clock.t);
  }
  const at = o => (o.updateWorldMatrix(true, false), new THREE.Vector3().setFromMatrixPosition(o.matrixWorld));
  const handL = at(a.handL),
    handR = at(a.handR),
    elbowL = at(a.foreL),
    elbowR = at(a.foreR),
    chest = at(a.armL).add(at(a.armR)).multiplyScalar(0.5);
  for (const [hand, name] of [
    [handL, 'left'],
    [handR, 'right'],
  ]) {
    assert.ok(hand.z > chest.z + 0.05, `the ${name} hand before the chest`);
    assert.ok(
      hand.y < chest.y && hand.y > chest.y - 0.45,
      `the ${name} hand at the chest's height (${(chest.y - hand.y).toFixed(2)} below the shoulders)`,
    );
  }
  assert.ok(handL.x > chest.x && handR.x < chest.x, 'each hand across the body');
  assert.ok(
    handL.distanceTo(elbowR) < 0.2 && handR.distanceTo(elbowL) < 0.2,
    `each hand at the other arm: ${handL.distanceTo(elbowR).toFixed(2)}, ${handR.distanceTo(elbowL).toFixed(2)}`,
  );
});
