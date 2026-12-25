// Arms at rest and folded: a hanging hand clears the skirt it hangs beside, and folded arms hold each hand to the other arm.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFigureAssembler, createFigureBuilder, createFigurePose, figureActor, geometryOf } from '../index.js';

const BASE = { h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short' };
const { buildBody } = createFigureBuilder();

test('a hanging arm stands out as far as the skirt beside its hand needs: further on broad hips, none for no skirt', () => {
  const clear = look => buildBody({ ...BASE, ...look }, 7, 0).clear;
  for (const garb of ['tunic', 'fur', 'armor', 'robe']) {
    assert.ok(clear({ garb }) > 0.03, `${garb}: held out from the skirt (${clear({ garb }).toFixed(3)})`);
    assert.ok(clear({ garb, w: 1.37 }) > clear({ garb }), `${garb}: further out on broad hips`);
    assert.ok(clear({ garb }) < 0.15, `${garb}: and no more than a hand's breadth`);
  }
  assert.equal(clear({ garb: 'skin' }), 0, 'nothing to clear');
});

test('large hands hang further out beside the same plates, and small ones no nearer', () => {
  const wears = [
      { cut: 'shirt', colour: 0x4d4238, hem: 0.7 },
      { cut: 'tassets', colour: 0x4b3a2c, cloth: 'boiled', from: 0.97, to: 0.74, round: 1.3, plates: 4 },
    ],
    clear = hands => buildBody({ ...BASE, person: {}, wears, proportions: { hands } }, 7, 0).clear;
  assert.ok(clear(1.3) > clear(1) + 0.03, `${clear(1.3).toFixed(3)} beside ${clear(1).toFixed(3)}`);
  assert.equal(clear(0.85), clear(1));
});

test('the arms clear what is worn both near by and far off, whichever stands out further', () => {
  const look = { ...BASE, garb: 'tunic' },
    { assembleFigure } = createFigureAssembler({ material: new THREE.MeshStandardMaterial() }),
    body = (lod, clear) => {
      const built = buildBody(look, 7, lod);
      return { ...built, geo: geometryOf(built.parts), clear };
    },
    { armClear } = assembleFigure(look, 'human', body(1, 0.05), body(0, 0.09));
  assert.equal(armClear, 0.09);
  assert.equal(assembleFigure(look, 'human', body(1, 0.09), body(0, 0.05)).armClear, 0.09);
  assert.equal(assembleFigure(look, 'human', body(1, 0.05), null).armClear, 0.05);
});

function standing(w = 1) {
  const look = { ...BASE, garb: 'tunic', w },
    geo = body => ({ ...body, geo: geometryOf(body.parts) }),
    { assembleFigure } = createFigureAssembler({ material: new THREE.MeshStandardMaterial() }),
    a = figureActor(assembleFigure(look, 'human', geo(buildBody(look, 7, 1)), geo(buildBody(look, 7, 0))), { look, x: 0, z: 0 });
  new THREE.Scene().add(a.group);
  return a;
}

test('folded arms cross before the chest, each hand at the other arm', () => {
  const a = standing(),
    clock = { t: 0 },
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
  assert.ok(handL.x < chest.x && handR.x > chest.x, 'each hand across the body');
  assert.ok(
    handL.distanceTo(elbowR) < 0.24 && handR.distanceTo(elbowL) < 0.24,
    `each hand at the other arm: ${handL.distanceTo(elbowR).toFixed(2)}, ${handR.distanceTo(elbowL).toFixed(2)}`,
  );
});

test('resting hands find the belt, releasing for a load or a walk, and in a scene staying close', () => {
  for (const width of [0.82, 1, 1.24]) {
    const a = standing(width);
    a.seed = 0.37;
    const motion = createFigurePose({ hash: () => 0.9 });
    const tick = t => motion.poseActor(a, 0, 1 / 60, t);
    const palm = bone => a.armL.parent.worldToLocal(bone.localToWorld(new THREE.Vector3(0, -0.05, 0)));
    for (let i = 0; i < 660; i++) tick(i / 60);
    for (const hand of [a.handL, a.handR]) {
      const { x, y, z } = palm(hand);
      assert.ok(
        Math.abs(y + 0.13) < 0.035 && z > 0.04 && z < 0.17 * Math.max(1, width) && Math.abs(Math.abs(x) - 0.15 * width) < 0.055,
        `belt at width ${width}, got ${[x, y, z]}`,
      );
    }
    if (width === 1) a.inScene = true;
    else if (width < 1) a.carryingProp = true;
    else a.speed = 1;
    for (let i = 660; i < 780; i++) tick(i / 60);
    if (a.inScene) assert.ok(palm(a.handL).z < 0 && palm(a.handR).z < 0, 'in a scene hands stay close: here behind the back');
    else assert.ok(palm(a.handL).y < -0.27 && palm(a.handR).y < -0.27);
  }
});
