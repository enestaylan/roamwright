import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import * as THREE from 'three';

const { FORM_LIMITS, createSightSphere, faultTable, faultsOf } = createRequire(import.meta.url)('../tools/form-faults.cjs');

const EYE = [0, 1.7, 0],
  everywhere = () => true;
const soupOf = geometry => {
  const { position, normal } = (geometry.index ? geometry.toNonIndexed() : geometry).attributes;
  return { position: position.array, normal: normal.array };
};
const look = (geometry, isSeen = everywhere, worn) => faultsOf({ ...soupOf(geometry), worn }, EYE, isSeen, FORM_LIMITS);

test('a bare box has knife edges, and nothing else is wrong with it', () => {
  const { edge, round, facet, kink } = look(new THREE.BoxGeometry(1, 1, 1).rotateY(0.4).translate(0, 0.5, 5));
  assert.equal(edge.count, 9); // three faces are seen, and the edges round them
  assert.ok(Math.abs(edge.metres - 9) < 1e-3);
  assert.equal(round.count + facet.count + kink.count, 0);
});

test('an edge that the light wears round on both its faces is none', () => {
  const box = () => new THREE.BoxGeometry(1, 1, 1).rotateY(0.4).translate(0, 0.5, 5);
  assert.equal(look(box(), everywhere, new Array(12).fill(7)).edge.count, 0);
  assert.equal(look(box(), everywhere, [...new Array(4).fill(0), ...new Array(8).fill(7)]).edge.count, 6); // the two sides are not worn
});

test('a round thing is told by the sides of its outline, and enough of them pass', () => {
  const pole = sides => look(new THREE.CylinderGeometry(0.4, 0.4, 3, sides, 1, true).translate(0, 1.5, 5)).round;
  assert.ok(pole(8).seen > pole(16).seen);
  assert.equal(pole(48).count, 0);
});

test('a rock lit face by face has facets, the same rock lit whole has none', () => {
  const rock = () => new THREE.IcosahedronGeometry(0.6, 2).translate(0, 0.6, 4),
    flat = rock();
  flat.computeVertexNormals();
  const whole = rock();
  for (let i = 0; i < whole.attributes.position.count; i++) {
    const p = new THREE.Vector3()
      .fromBufferAttribute(whole.attributes.position, i)
      .sub(new THREE.Vector3(0, 0.6, 4))
      .normalize();
    whole.attributes.normal.setXYZ(i, p.x, p.y, p.z);
  }
  assert.ok(look(flat).facet.count > 20);
  assert.equal(look(whole).facet.count, 0);
});

test('a path that turns at a point has a kink, one drawn in small steps has none', () => {
  const way = steps => {
    const shape = new THREE.Shape(),
      side = radius =>
        Array.from({ length: steps + 1 }, (_, i) => [Math.cos((i / steps) * 1.4) * radius, Math.sin((i / steps) * 1.4) * radius]);
    [...side(12), ...side(9).reverse()].forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
    return look(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2)).kink;
  };
  assert.ok(way(4).count >= 4);
  assert.equal(way(60).count, 0);
});

test('what stands behind a wall is not counted', () => {
  const wall = soupOf(new THREE.PlaneGeometry(20, 20).translate(0, 0, 3)),
    sight = createSightSphere(EYE);
  sight.draw(wall.position);
  const behind = new THREE.BoxGeometry(1, 1, 1).rotateY(0.4).translate(0, 0.5, 5),
    before = new THREE.BoxGeometry(0.4, 0.4, 0.4).rotateY(0.4).translate(0, 0.5, 2);
  assert.equal(look(behind, sight.isSeen).edge.count, 0);
  assert.equal(look(before, sight.isSeen).edge.count, 9);
});

test('soups of one name are summed, the worst first', () => {
  const faults = look(new THREE.BoxGeometry(1, 1, 1).rotateY(0.4).translate(0, 0.5, 5)),
    table = faultTable([{ name: 'kerb', faults: structuredClone(faults) }, { name: 'far', faults: look(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 20)) }, { name: 'kerb', faults }]); // prettier-ignore
  assert.deepEqual(table.map(row => row.name), ['kerb', 'far']); // prettier-ignore
  assert.equal(table[0].edge.count, 18);
});
