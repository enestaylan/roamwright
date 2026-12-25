import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createCrumble } from '../rendering/props/crumble.js';

const RADIUS = 0.35,
  HEIGHT = 7;
const column = () =>
  createCrumble({ radius: RADIUS, height: HEIGHT, material: new THREE.MeshStandardMaterial(), colours: [0xddccbb, 0x447766] });
// every chunk's place and size now
function chunks(c) {
  const m = new THREE.Matrix4(),
    p = new THREE.Vector3(),
    q = new THREE.Quaternion(),
    s = new THREE.Vector3(),
    out = [];
  for (let i = 0; i < c.mesh.count; i++) {
    c.mesh.getMatrixAt(i, m);
    m.decompose(p, q, s);
    const e = m.elements; // a chunk gone to dust has no size, which decompose cannot read
    out.push({ y: p.y, reach: Math.hypot(p.x, p.z), size: Math.hypot(e[0], e[1], e[2]) });
  }
  return out;
}

test('a column stands whole until it is started, then holds a moment as its chunks stand in its shape', () => {
  const c = column();
  assert.equal(c.mesh.visible, false);
  assert.equal(c.update(0.1), false);
  c.start();
  assert.ok(c.mesh.visible && c.holding());
  const first = chunks(c);
  assert.ok(Math.max(...first.map(k => k.y)) > HEIGHT * 0.95 && Math.max(...first.map(k => k.reach)) <= RADIUS + 1e-6);
});

test('its chunks fall, wear away and settle in a low heap round its foot', () => {
  const c = column();
  c.start();
  for (let t = 0; t < c.duration + 0.5; t += 1 / 30) c.update(1 / 30);
  assert.equal(c.holding(), false);
  assert.equal(c.update(1 / 30), false, 'nothing moves once all have settled');
  const lying = chunks(c).filter(k => k.size > 0);
  assert.ok(lying.length > 20 && lying.length < c.mesh.count, 'some rubble, the rest gone to dust');
  assert.ok(Math.max(...lying.map(k => k.y)) < 0.15, 'a low heap');
  assert.ok(Math.max(...lying.map(k => k.reach)) <= RADIUS * 2.4 + 1e-6);
  c.reset();
  assert.equal(c.mesh.visible, false);
});
