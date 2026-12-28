import assert from 'node:assert/strict';
import test from 'node:test';
import { BackSide, BoxGeometry, Group, Matrix4, MeshBasicMaterial, Vector3 } from 'three';
import { crowdedOrb } from '../rendering/people/crowded-orb.js';

const body = lean => new BoxGeometry(0.4, 1.8, 0.3).translate(lean, 0.9, 0),
  orb = more => {
    const parent = new Group();
    return {
      parent,
      ...crowdedOrb(parent, {
        at: [5, 6, 7],
        radius: 10,
        attitudes: [body(0), body(0.2)],
        material: new MeshBasicMaterial(),
        skin: new MeshBasicMaterial({ transparent: true, opacity: 0.4 }),
        wall: 0x184830,
        clock: { value: 0 },
        count: 200,
        ...more,
      }),
    };
  };

test('all of them are within it, turned about their middles, and some press against the skin', () => {
  const { figures, group } = orb({ margin: 1.5, pressed: 0.25 }),
    at = new Matrix4();
  assert.deepEqual(group.position.toArray(), [5, 6, 7]);
  assert.equal(figures.count, 200);
  let near = 0;
  for (let i = 0; i < figures.count; i++) {
    figures.getMatrixAt(i, at);
    const far = new Vector3(0, 0.9, 0).applyMatrix4(at).length();
    assert.ok(far <= 8.5 + 1e-4);
    near += far > 0.93 * 8.5;
  }
  assert.ok(near >= 50);
});

test('its wall is seen from inside alone, its skin from outside, and it casts no shadow', () => {
  const { group, figures } = orb(),
    [, back, front] = group.children;
  assert.equal(back.material.side, BackSide);
  assert.equal(front.material.transparent, true);
  assert.equal(back.geometry, front.geometry);
  assert.equal(figures.castShadow, false);
});

test('it lets go of what is its own, and not of the materials it was given', () => {
  const skin = new MeshBasicMaterial(),
    { parent, group, dispose } = orb({ skin });
  let ball = 0,
    given = 0;
  group.children[1].geometry.addEventListener('dispose', () => ball++);
  skin.addEventListener('dispose', () => given++);
  dispose();
  assert.deepEqual([parent.children.length, ball, given], [0, 1, 0]);
});
