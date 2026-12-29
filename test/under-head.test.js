import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { HEAD, HEAD_JOINT } from '../geometry/bodies/figure-bones.js';
import { personSkin } from '../rendering/materials/person-skin.js';
import { hangHeadSkins } from '../rendering/people/figure-near-skins.js';

const UP = [0, 1, 0],
  ASIDE = [1, 0, 0],
  AHEAD = [0, 0, 1],
  THROAT = [0, 1.47, 0.045], // the pit of it and the root of a neck beside it, on a figure 1.8 m tall
  ROOT = [0.06, 1.47, 0],
  BROW = [0, 1.7, 0.1];

// The flesh of a head that is drawn, wherever in the world it stands and however it is turned.
function drawn() {
  const bones = Array.from({ length: 30 }, () => new THREE.Bone()),
    near = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()),
    skin = personSkin({ wear: { declarations: '', color: '' } }),
    flesh = new THREE.MeshBasicMaterial(),
    camera = new THREE.PerspectiveCamera(),
    place = new THREE.Matrix4().makeRotationY(2).setPosition(5, 3, -8);
  Object.assign(flesh.userData, skin.uniforms);
  near.bind(new THREE.Skeleton(bones));
  bones[HEAD].matrixWorld.copy(place).multiply(new THREE.Matrix4().makeTranslation(...HEAD_JOINT));
  camera.position.set(4, 4, -6);
  camera.lookAt(5, 4.6, -8);
  camera.updateMatrixWorld();
  const [mesh] = hangHeadSkins(near, { flesh, hair: new THREE.MeshBasicMaterial() });
  mesh.onBeforeRender(null, null, camera, mesh.geometry, flesh);
  const toEye = new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse, place);
  // how near light from a way passes to the middle of a ball on its way to a point, in the ball's reaches; Infinity behind the point
  const passes = (name, point, way) => {
    const ball = skin.uniforms[name]?.value;
    assert.ok(ball, `the flesh is told where ${name} is`);
    const at = new THREE.Vector3(...point).applyMatrix4(toEye).applyMatrix4(ball),
      to = new THREE.Vector3(...way).transformDirection(toEye).applyMatrix3(new THREE.Matrix3().setFromMatrix4(ball)).normalize(),
      ahead = -at.dot(to);
    return ahead > 0 ? Math.sqrt(Math.max(0, at.lengthSq() - ahead * ahead)) : Infinity;
  };
  return { passes: (point, way) => Math.min(passes('uSkull', point, way), passes('uJaw', point, way)), skin };
}

test('a head stands between its neck and the light from over it', () => {
  const { passes } = drawn();
  for (const [name, at] of Object.entries({ THROAT, ROOT })) {
    assert.ok(passes(at, UP) < 0.85, `${name}: the light from above meets the head, ${passes(at, UP)}`);
    assert.ok(passes(at, ASIDE) > 1.1, `${name}: the light from the side does not`);
    assert.ok(passes(at, AHEAD) > 1.1, `${name}: nor what comes from ahead`);
  }
  assert.ok(passes(BROW, AHEAD) > 1.1, 'and a face is lit from ahead of it');
});

test('every light of the flesh is asked past the head, the lamps and the sky too', () => {
  const { skin } = drawn(),
    text = Object.values(skin)
      .filter(part => typeof part === 'string')
      .join('\n');
  assert.match(text, /#define RE_Direct\(.*underHead\( ?lampA\.direction ?\)/);
  assert.match(text, /directDiffuse = gPlaced/);
  assert.match(text, /indirectDiffuse \*= over/);
});
