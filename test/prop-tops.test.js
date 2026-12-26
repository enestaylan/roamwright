import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import { createSceneProps } from '../rendering/films/scene-props.js';
import { topsWithin } from '../geometry/props/furniture-tops.js';

const material = new MeshBasicMaterial();
function box(into, [wide, high, deep], [x, y, z]) {
  const mesh = new Mesh(new BoxGeometry(wide, high, deep), material);
  mesh.position.set(x, y, z);
  into.add(mesh);
}
// A boat eight metres long: a deck half a metre over her keel, and a rail along either side, open under it. Made turned a quarter.
function boat() {
  const group = new Group();
  box(group, [2, 0.1, 8], [0, 0.45, 0]);
  for (const side of [-1, 1]) box(group, [0.12, 0.1, 8], [side * 1.05, 1.15, 0]);
  group.rotation.y = Math.PI / 2;
  return group;
}
function crate() {
  const group = new Group();
  box(group, [1, 0.8, 1], [0, 0.4, 0]);
  return group;
}
const beside = (tops, x, y, z) => {
  const out = [];
  topsWithin(tops, { x, z, reach: 0.3, low: y - 0.4, high: y + 0.4 }, out);
  return out;
};

test('the sides of a boat go with her, for those she carries', () => {
  const tops = [],
    props = createSceneProps({ makers: { boat }, getTops: () => tops });
  props.show('boat', 10, 0, 0);
  // she lies along x: her rails are a metre to either side in z
  const rail = beside(tops, 12, 1.1, 1.05);
  assert.ok(
    rail.some(it => Math.abs(it.top - 1.2) < 0.01 && Math.min(it.hx, it.hz) < 0.1),
    JSON.stringify(rail),
  );
  assert.equal(beside(tops, 11, 1.1, 0).length, 0, 'nothing stands on her deck');
  props.carrierPosition('boat');
  props.moveTo('boat', 110, 0, 0, 1, 10);
  const many = tops.length;
  for (let i = 0; i < 5; i++) {
    props.advanceCarriers(1);
    props.guideHands(1);
    props.update(1);
  }
  const { x } = props.props.boat.obj.position;
  assert.ok(x > 50 && x < 70);
  assert.equal(tops.length, many);
  assert.ok(beside(tops, x + 2, 1.1, 1.05).length > 0, 'her rail is where she is by now');
  assert.equal(beside(tops, 12, 1.1, 1.05).length, 0, 'and nothing is left where she was');
  props.hide('boat');
  assert.equal(tops.length, 0);
});

test('a crate that is taken up, or thrown over, is nothing to keep out of until it stands again', () => {
  const tops = [],
    props = createSceneProps({ makers: { crate }, getTops: () => tops }),
    frame = () => (props.guideHands(0.1), props.update(0.1)),
    actor = { x: 3, y: 0, z: 0, yaw: 0, def: { look: {} } };
  props.show('crate', 0, 0, 0);
  frame();
  assert.equal(beside(tops, 0.6, 0.7, 0).length, 1);
  props.inHand('crate', actor);
  frame();
  assert.equal(tops.length, 0);
  props.leave('crate');
  frame();
  const { x } = props.props.crate.obj.position;
  assert.equal(beside(tops, x, props.props.crate.obj.position.y + 0.7, 0).length, 1);
  props.props.crate.obj.rotation.z = 1.2;
  frame();
  assert.equal(tops.length, 0);
});

test('a part of a prop that slides takes its top along, and one that is heaved up on its edge has none', () => {
  const tops = [],
    hinge = new Group();
  function slab() {
    const group = new Group();
    group.add(hinge);
    box(hinge, [3, 0.6, 2], [0, 0.3, 1]); // it turns about the edge at its back
    return group;
  }
  const props = createSceneProps({ makers: { slab }, getTops: () => tops }),
    frame = () => (props.guideHands(0.1), props.update(0.1));
  props.show('slab', 10, 0, 0);
  frame();
  assert.equal(beside(tops, 10, 0.6, 1).length, 1);
  hinge.position.set(0, 0.1, -4);
  hinge.rotation.x = 0.1;
  frame();
  assert.equal(beside(tops, 10, 0.6, 1).length, 0, 'nothing is left where it was');
  const [there] = beside(tops, 10, 0.6, -3);
  assert.ok(Math.abs(there.z + 3) < 0.1 && Math.abs(there.top - there.under - 0.6) < 0.01, JSON.stringify(there));
  hinge.rotation.x = -1.5;
  frame();
  assert.equal(beside(tops, 10, 0.6, -3).length, 0, 'it stands on its edge');
  hinge.rotation.x = 0;
  frame();
  assert.equal(beside(tops, 10, 0.6, -3).length, 1, 'it lies again');
});
