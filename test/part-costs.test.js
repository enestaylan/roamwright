import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, Scene } from 'three';
import { drawnUnder, partCosts, partsOf } from 'roamwright/rendering/measure/part-costs.js';

const box = () => new Mesh(new BoxGeometry(), new MeshBasicMaterial());
function staged() {
  const scene = new Scene(),
    ground = box(),
    town = new Group(),
    crowd = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial({ transparent: true }), 500),
    hidden = box(),
    empty = new Group();
  ground.name = 'ground';
  town.name = 'town';
  crowd.name = 'crowd';
  hidden.visible = false;
  for (let i = 0; i < 8; i++) {
    const house = new Group();
    house.name = i < 6 ? 'house' : 'tower';
    house.add(box());
    town.add(house);
  }
  scene.add(ground, town, crowd, hidden, empty);
  return { scene, ground, town, crowd };
}

test('what is drawn under an object counts instances and leaves out what is hidden', () => {
  const { scene, crowd, town } = staged();
  assert.deepEqual(drawnUnder(crowd), { meshes: 1, triangles: 6 }); // 12 triangles, 500 times over, in thousands
  assert.equal(drawnUnder(town).meshes, 8);
  assert.equal(drawnUnder(scene).meshes, 10);
});

test('parts are the visible children that draw something, a busy one taken apart by name', () => {
  const { scene } = staged();
  const parts = partsOf(scene);
  assert.deepEqual([...parts.keys()].sort(), ['crowd', 'ground', 'town/house', 'town/tower']);
  assert.equal(parts.get('town/house').length, 6);
  assert.equal(partsOf(scene, 100).get('town').length, 1);
});

test('each part is hidden in turn, shown again, and listed dearest first', async () => {
  const { scene, ground, town, crowd } = staged();
  // a frame that costs 2 ms for the ground, 0.5 for each house or tower, 3.5 for the crowd, and 4 whatever is shown
  const measure = async () =>
    4 + (ground.visible ? 2 : 0) + town.children.filter(house => house.visible).length * 0.5 + (crowd.visible ? 3.5 : 0);
  const { whole, parts, members } = await partCosts(scene, measure, { members: 2 });
  assert.equal(whole, 13.5);
  assert.deepEqual(
    parts.map(part => [part.name, part.gain, part.objects]),
    [
      ['crowd', 3.5, 1],
      ['town/house', 3, 6],
      ['ground', 2, 1],
      ['town/tower', 1, 2],
    ],
  );
  assert.equal(members.length, 6); // the houses, each alone: the crowd is one object and is not taken apart
  assert.ok(
    members.every(
      member => member.of === 'town/house' && member.gain === 0.5 && /^house \{MeshBasicMaterial\} at 0,0,0$/.test(member.what),
    ),
  );
  scene.traverse(object => object.name && assert.equal(object.visible, true));
});

test('a part left out is not measured, and a failed measurement leaves everything shown', async () => {
  const { scene, ground } = staged();
  let runs = 0;
  const { parts } = await partCosts(scene, async () => ++runs, { skip: name => name === 'ground', members: 0 });
  assert.ok(!parts.some(part => part.name === 'ground'));
  assert.equal(runs, 1 + 3);
  let calls = 0;
  await assert.rejects(
    partCosts(scene, async () => {
      if (++calls === 2) throw new Error('lost the context');
      return 1;
    }),
    /lost the context/,
  );
  assert.equal(ground.visible, true);
});
