import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CHEST_AT, HEAD, HEAD_JOINT } from '../geometry/bodies/figure-bones.js';
import { createFigureAssembler } from '../index.js';
import { LOOK, buildBody, material, people } from './figure-stage.js';

const WEARS = [
    { cut: 'hose', colour: 0x444444 },
    { cut: 'tunic', colour: 0x8c837a, hem: 0.66, sleeve: 0.62 },
  ],
  PLAIN = { ...LOOK, person: {}, hairStyle: 'bald', wears: WEARS },
  KINDS = {
    man: {},
    woman: { fem: 1 },
    broad: { w: 1.25 },
    heavy: { w: 1.2, belly: 0.1 },
    starved: { w: 0.88, gaunt: 1, age: 0.8 },
    old: { age: 1 },
    child: { child: 1, h: 0.7 },
    'a broad woman': { fem: 1, w: 1.2 },
    'a giant': { h: 1.4, w: 1.2 },
  },
  STEP = 0.005, // metres between the heights a neck is looked at
  FOOT = 1.5, // the lowest of them: below it cloth lies on the back
  HOLLOW = 1.55, // above which the nape is hollow; a child's skull comes down further over it
  SKULL = 1.61, // where the nape is deepest under the skull
  SLACK = 0.0025; // metres that a nape may come forward again on its way down: less than is seen

const { assembleFigure } = createFigureAssembler({ material, head: () => ({ flesh: material, hair: material }) }),
  stand = people(assembleFigure),
  _p = new THREE.Vector3();
// Someone's near neck, posed with the head turned, nodded and tilted (radians), as [x, y, z] in the figure's own size.
function neckOf(look, turned = [0, 0, 0]) {
  const worn = { ...PLAIN, ...look },
    { group } = stand(worn),
    { flesh } = buildBody(worn, 7, 0).head;
  let skin = null;
  group.scale.setScalar(1);
  group.traverse(part => part.isSkinnedMesh && (skin ??= part));
  const position = new THREE.BufferAttribute(flesh.position, 3);
  skin.geometry = new THREE.BufferGeometry()
    .setAttribute('position', position)
    .setAttribute('skinIndex', new THREE.BufferAttribute(flesh.skinIndex, 4))
    .setAttribute('skinWeight', new THREE.BufferAttribute(flesh.skinWeight, 4, true));
  skin.skeleton.bones[HEAD].rotation.set(turned[1], turned[0], turned[2], 'YXZ');
  group.updateMatrixWorld(true);
  skin.skeleton.update();
  const points = [];
  for (let i = 0; i < position.count; i++) {
    _p.fromBufferAttribute(position, i);
    if (_p.y < FOOT - 0.03 || _p.y > SKULL + 0.03 || Math.abs(_p.x) > 0.1) continue;
    points.push(skin.applyBoneTransform(i, _p).applyMatrix4(skin.matrixWorld).toArray());
  }
  return points;
}
// How far back it reaches and how broad it is at each height, from the skull down.
function profile(points) {
  const rows = [];
  for (let y = SKULL; y >= FOOT; y -= STEP) {
    const near = points.filter(p => Math.abs(p[1] - y) < STEP && p[2] < 0.03);
    rows.push({ y, back: -Math.min(...near.map(p => p[2])), broad: Math.max(...near.map(p => p[0])) - Math.min(...near.map(p => p[0])) });
  }
  return rows;
}
// How far the back of a neck comes forward again below a place where it stood out: the height of a lump. Looked for from the hollow under the
// skull down.
function lump(rows) {
  const nape = rows.filter(({ y }) => y > HOLLOW).reduce((least, row) => (row.back < least.back ? row : least));
  let [most, out] = [0, 0];
  for (const { back } of rows.slice(rows.indexOf(nape))) {
    out = Math.max(out, back);
    most = Math.max(most, out - back);
  }
  return most;
}

test('the nape of every body runs from the skull to the back without a lump, and a neck is as broad as necks are', () => {
  for (const [name, look] of Object.entries(KINDS)) {
    const rows = profile(neckOf(look)),
      least = Math.min(...rows.map(({ broad }) => broad)),
      falls = rows.at(-1).back - Math.min(...rows.map(({ back }) => back));
    assert.ok(lump(rows) < SLACK, `${name}: a lump of ${(lump(rows) * 1000).toFixed(1)} mm`);
    assert.ok(least > (look.child ? 0.078 : 0.094) && least < 0.128, `${name}: ${(least * 1000).toFixed(0)} mm broad`);
    assert.ok(falls > 0.009 && falls < 0.04, `${name}: the back of the neck is ${(falls * 1000).toFixed(0)} mm further back at its foot`);
  }
});
test('a turned, nodded or tilted neck has no lump behind and is not wrung thin', () => {
  for (const [name, look] of Object.entries(KINDS)) {
    const straight = Math.min(...profile(neckOf(look)).map(({ broad }) => broad));
    for (const turned of [
      [0.6, 0, 0],
      [1.22, 0, 0],
      [-1.22, 0, 0],
      [0, 0.45, 0],
      [0, 0, 0.35],
    ]) {
      const rows = profile(neckOf(look, turned)),
        least = Math.min(...rows.map(({ broad }) => broad));
      assert.ok(lump(rows) < 3 * SLACK, `${name}, ${turned}: a lump of ${(lump(rows) * 1000).toFixed(1)} mm`);
      assert.ok(
        turned[2] || least > 0.95 * straight,
        `${name}, ${turned}: ${(least * 1000).toFixed(0)} mm broad, and ${(straight * 1000).toFixed(0)} held straight`,
      );
    }
  }
});
test('a neck can be long or short, upright or bent, and its foot stays where it is', () => {
  const at = proportions => {
    const { group } = stand({ ...PLAIN, proportions });
    let head = null;
    group.traverse(part => part.isSkinnedMesh && (head = part.skeleton.bones[HEAD]));
    return head.position.toArray();
  };
  const plain = [0, HEAD_JOINT[1] - CHEST_AT, HEAD_JOINT[2]];
  at({ neck: 1 }).forEach((v, k) => assert.ok(Math.abs(v - plain[k]) < 1e-9));
  assert.ok(at({ neckLong: 1.4 })[1] > plain[1] + 0.025 && at({ neckLong: 0.7 })[1] < plain[1] - 0.02);
  assert.ok(at({ neckLean: 1.8 })[2] > plain[2] + 0.015 && at({ neckLean: 0 })[2] < plain[2] - 0.02);
  for (const proportions of [{ neckLong: 1.4 }, { neckLean: 1.8 }])
    assert.ok(lump(profile(neckOf({ proportions }))) < 2 * SLACK, JSON.stringify(proportions));
});
