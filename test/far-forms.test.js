import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { FAR_FORMS, farFormArrays, farFormMatrix, fitFarForm, fitKitFarForm, placeFarForm } from 'roamwright/geometry/builder/far-forms.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createInstanceWindow, farFormGeometry, inFrame, paddedFrame } from 'roamwright/rendering/batches/instance-window.js';

test('every far form is a few triangles inside the unit bounds, wound outward', () => {
  for (const form of FAR_FORMS) {
    const { position, normal } = farFormArrays(form),
      triangles = position.length / 9;
    assert.ok(triangles >= 10 && triangles <= 40, `${form}: ${triangles} triangles`);
    for (let i = 0; i < position.length; i += 3) {
      assert.ok(Math.abs(position[i]) <= 0.5 + 1e-6 && Math.abs(position[i + 2]) <= 0.5 + 1e-6, form);
      assert.ok(position[i + 1] >= 0 && position[i + 1] <= 1 + 1e-6, form);
    }
    for (let i = 0; i < normal.length; i += 3) assert.ok(Math.abs(Math.hypot(normal[i], normal[i + 1], normal[i + 2]) - 1) < 1e-5);
    if (form === 'beast') continue;
    // the other forms are convex: each face's normal points away from the form's middle (the mean of its corners), and
    // agrees with its winding
    const centre = [0, 1, 2].map(axis => position.filter((_, i) => i % 3 === axis).reduce((sum, v) => sum + v, 0) / (position.length / 3));
    for (let t = 0; t < triangles; t++) {
      const v = k => [0, 1, 2].map(axis => position[t * 9 + k * 3 + axis]),
        [a, b, c] = [v(0), v(1), v(2)],
        middle = [0, 1, 2].map(axis => (a[axis] + b[axis] + c[axis]) / 3 - centre[axis]),
        n = [normal[t * 9], normal[t * 9 + 1], normal[t * 9 + 2]],
        u = [0, 1, 2].map(axis => b[axis] - a[axis]),
        w = [0, 1, 2].map(axis => c[axis] - a[axis]),
        cross = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      assert.ok(n[0] * middle[0] + n[1] * middle[1] + n[2] * middle[2] > 0, `${form}: face ${t} faces in`);
      assert.ok(n[0] * cross[0] + n[1] * cross[1] + n[2] * cross[2] > 0, `${form}: face ${t} wound against its normal`);
    }
  }
  assert.throws(() => farFormArrays('castle'), RangeError);
});

test('a ridge tent leans its roof outward and stands its gables on z', () => {
  const { position, normal } = farFormArrays('ridge');
  let up = 0,
    ends = 0;
  for (let t = 0; t < position.length / 9; t++) {
    const ny = normal[t * 9 + 1],
      nz = normal[t * 9 + 2];
    if (ny > 0.3) up++;
    if (Math.abs(nz) > 0.99) ends++;
  }
  assert.equal(up, 4); // the two roof slopes
  assert.equal(ends, 6); // the two five-sided gables
});

test('a fit trims stray vertices, stands on the ground and averages colour', () => {
  const position = [],
    color = [];
  for (let i = 0; i < 98; i++) {
    position.push(-1 + (i % 7) / 3, 0.2 + (i % 5) * 0.4, -2 + (i % 9) / 2);
    color.push(0.5, 0.4, 0.3);
  }
  position.push(30, 0, 0, 0, 0, -40); // a guy rope's peg out on each side
  color.push(0.5, 0.4, 0.3, 0.5, 0.4, 0.3);
  const fit = fitFarForm([{ position, color, vertices: 100 }]);
  assert.ok(fit.max[0] <= 1 + 1e-6 && fit.min[2] >= -2 - 1e-6);
  assert.equal(fit.min[1], 0);
  assert.ok(Math.abs(fit.max[1] - 1.8) < 1e-6);
  assert.deepEqual(
    fit.color.map(c => +c.toFixed(6)),
    [0.5, 0.4, 0.3],
  );
  assert.equal(fitFarForm([{ position: [], vertices: 0 }]), null);
  // by area: a wall of two broad pale triangles and a door of many small dark ones keep the wall's colour from afar
  const wall = [0, 0, 0, 4, 0, 0, 4, 3, 0, 0, 0, 0, 4, 3, 0, 0, 3, 0],
    wallColour = Array(6).fill([0.8, 0.7, 0.5]).flat(),
    door = [],
    doorColour = [];
  for (let k = 0; k < 20; k++) {
    door.push(1, 0, 0.01, 1.1, 0, 0.01, 1, 0.1, 0.01);
    doorColour.push(0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1);
  }
  const models = [
      { position: wall, color: wallColour, vertices: 6 },
      { position: door, color: doorColour, vertices: 60 },
    ],
    byVertex = fitFarForm(models).color,
    byArea = fitFarForm(models, { byArea: true }).color;
  assert.ok(byVertex[0] < 0.25, 'the many vertices of the door darken the mean of vertices');
  assert.ok(byArea[0] > 0.79 && byArea[0] < 0.8, 'the mean by area is nearly the colour of the wall');
  const m = farFormMatrix({ min: [-1, 0, -2], max: [1, 3, 2] });
  assert.deepEqual([...m], [2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 4, 0, 0, 0, 0, 1]);
});

test('the window draws near instances in full and the rest as far forms, only when the eye has moved', () => {
  const geometry = new THREE.BoxGeometry(),
    material = new THREE.MeshBasicMaterial(),
    meshes = [new THREE.InstancedMesh(geometry, material, 5), new THREE.InstancedMesh(geometry, material, 5)],
    spot = new THREE.Matrix4();
  for (let i = 0; i < 5; i++) for (const mesh of meshes) mesh.setMatrixAt(i, spot.makeTranslation(i * 100, 0, 0));
  const window = createInstanceWindow({ range: 150, step: 20 }),
    farGeometry = new THREE.BufferGeometry();
  window.add(meshes, {
    geometry: farGeometry,
    material,
    matrix: farFormMatrix({ min: [-1, 0, -1], max: [1, 2, 1] }),
    color: [0.5, 0.25, 1],
  });
  const [far] = window.build(new THREE.Group());
  assert.equal(meshes[1].instanceMatrix, meshes[0].instanceMatrix);
  assert.ok(window.update({ x: 0, y: 0, z: 0 }));
  assert.equal(meshes[0].count, 2); // 0 and 100 m
  assert.equal(meshes[1].count, 2);
  assert.equal(far.count, 3);
  assert.equal(far.instanceMatrix.array[12], 200); // the first far one, at 200 m
  assert.equal(far.instanceMatrix.array[0], 2); // fitted to its look's width
  assert.deepEqual([...far.instanceColor.array.slice(0, 3)], [0.5, 0.25, 1]);
  assert.equal(window.update({ x: 10, y: 0, z: 0 }), false);
  assert.ok(window.update({ x: 400, y: 0, z: 0 }));
  assert.equal(meshes[0].count, 2); // 300 and 400 m
  assert.equal(meshes[0].instanceMatrix.array[12], 300);
  assert.equal(far.count, 3);
  window.range = 50;
  assert.ok(window.update({ x: 400, y: 0, z: 0 })); // a new range is drawn at once
  assert.equal(meshes[0].count, 1);
  assert.ok(window.update({ x: 400, y: 0, z: 0 }, true));
  assert.ok(window.update({ x: 5000, y: 0, z: 0 }));
  assert.equal(meshes[0].visible, false);
  assert.equal(far.count, 5);

  // stones strewn wide: the card holds only the most ever drawn in full
  const stones = new THREE.InstancedMesh(geometry, material, 1000);
  for (let i = 0; i < 1000; i++) stones.setMatrixAt(i, spot.makeTranslation(i % 10, 0, Math.floor(i / 10)));
  const strewn = createInstanceWindow({ range: 30 });
  strewn.add([stones], null, 120);
  assert.equal(stones.instanceMatrix.count, 120);
  strewn.update({ x: 0, y: 0, z: 0 });
  assert.equal(stones.count, 120);
});

test('a padded frame takes in a sphere inside its sides, widened by the pad, and nothing behind the eye', () => {
  const camera = new THREE.PerspectiveCamera(40, 2, 0.1, 1000),
    frame = { tanX: 0, tanY: 0, secX: 0, secY: 0, inverse: null };
  camera.updateMatrixWorld();
  paddedFrame(camera, 0, frame);
  const tanX = 2 * Math.tan((20 * Math.PI) / 180);
  assert.ok(Math.abs(frame.tanX - tanX) < 1e-9);
  assert.ok(inFrame(frame, 0, 0, -100, 1)); // ahead
  assert.ok(!inFrame(frame, 0, 0, 100, 1)); // behind
  assert.ok(inFrame(frame, 0, 0, 0.5, 1)); // behind, but reaching past the eye
  assert.ok(inFrame(frame, 100 * tanX + 0.9, 0, -100, 1)); // past the side by less than its radius
  assert.ok(!inFrame(frame, 100 * tanX + 1.4, 0, -100, 1));
  paddedFrame(camera, (10 * Math.PI) / 180, frame); // widened, it takes that one in
  assert.ok(inFrame(frame, 100 * tanX + 1.4, 0, -100, 1));
  camera.rotation.set(-1.5, 0, 0, 'YXZ'); // looking nearly straight down from the origin
  camera.updateMatrixWorld();
  paddedFrame(camera, 0, frame);
  assert.ok(inFrame(frame, 0, -20, 0, 1)); // the ground under it
  assert.ok(!inFrame(frame, 0, 0, -300, 4)); // the far ground ahead is over the frame's top
});

test('given the view, the window draws far forms only in its frame, and again when it turns or moves', () => {
  const geometry = new THREE.BoxGeometry(),
    material = new THREE.MeshBasicMaterial(),
    tents = new THREE.InstancedMesh(geometry, material, 5),
    spot = new THREE.Matrix4();
  // ahead (-z), behind (+z), and to either side, all 300 m off; and one 10 m behind
  [
    [0, -300],
    [0, 300],
    [300, 0],
    [-300, 0],
    [0, 10],
  ].forEach(([x, z], i) => tents.setMatrixAt(i, spot.makeTranslation(x, 0, z)));
  const window = createInstanceWindow({ range: 5 });
  window.add([tents], {
    geometry: farFormGeometry('ridge'),
    material,
    matrix: farFormMatrix({ min: [-2, 0, -2], max: [2, 2, 2] }),
    color: [1, 1, 1],
  });
  const [far] = window.build(new THREE.Group()),
    eye = { x: 0, y: 0, z: 0 },
    camera = new THREE.PerspectiveCamera(40, 2, 0.1, 1000),
    view = () => (camera.updateMatrixWorld(), camera);
  assert.ok(window.update(eye, false, view()));
  assert.equal(far.count, 2); // the one ahead, and the one at the eye's back kept
  assert.deepEqual([far.instanceMatrix.array[14], far.instanceMatrix.array[30]], [-300, 10]);
  camera.rotation.y = 0.05; // a small turn draws nothing again
  assert.equal(window.update(eye, false, view()), false);
  camera.rotation.y = Math.PI; // turned round: the one behind
  assert.ok(window.update(eye, false, view()));
  assert.equal(far.count, 2);
  assert.equal(far.instanceMatrix.array[14], 300);
  assert.ok(window.update(eye)); // without a view, all of them again
  assert.equal(far.count, 5);
  camera.rotation.set(-1.5, 0, 0, 'YXZ'); // looking straight down at the ground near the eye: only the near one
  assert.ok(window.update(eye, false, view()));
  assert.equal(far.count, 1);
  camera.rotation.set(-0.2, Math.PI / 2, 0, 'YXZ'); // turned to face -x, a little down
  assert.ok(window.update(eye, false, view()));
  assert.equal(far.count, 2);
  assert.equal(far.instanceMatrix.array[12], -300);
  camera.position.set(0, 0, 6); // moved more than a few metres: drawn again from there
  assert.ok(window.update(camera.position, false, view()));

  // a turn alone writes only the far forms: the near instances stay as they were
  window.range = 400;
  camera.position.set(0, 0, 0);
  camera.rotation.set(0, 0, 0);
  assert.ok(window.update(eye, false, view()));
  assert.equal(tents.count, 5); // every near one, whatever the view: their shadows may fall into it
  tents.instanceMatrix.version = 0;
  camera.rotation.y = Math.PI;
  assert.ok(window.update(eye, false, view()));
  assert.equal(tents.count, 5);
  assert.equal(tents.instanceMatrix.version, 0);
});

test('a kit fits its far form from what shows, and a form\u2019s geometry is shared and white', () => {
  const houseKit = createHouseKit({ shapes: createUnitShapes(), hash: () => 0.5 }),
    kit = houseKit.kitNew();
  kit.cloth.box(0, 1, 0, 3, 2, 4, [0.6, 0.5, 0.4]);
  kit.glass.box(0, 5, 0, 30, 1, 1, [0.1, 0.1, 0.1]); // a pane far out, which no far form keeps
  const fit = fitKitFarForm(kit, { trim: 0 });
  assert.ok(Math.abs(fit.max[0] - 1.5) < 1e-5 && Math.abs(fit.max[1] - 3) < 1e-5 && Math.abs(fit.max[2] - 2) < 1e-5);
  assert.deepEqual(
    fit.color.map(c => +c.toFixed(5)),
    [0.6, 0.5, 0.4],
  );
  const geometry = farFormGeometry('lean');
  assert.equal(farFormGeometry('lean'), geometry);
  assert.ok([...geometry.getAttribute('color').array].every(c => c === 1));
});

test('a far form placed once stands fitted where its model stands, its normals turned with it', () => {
  const into = { position: [], normal: [], color: [] },
    fit = { min: [-1, 0, -2], max: [1, 3, 2], color: [0.2, 0.3, 0.4] },
    turned = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(100, 5, -50),
    triangles = placeFarForm(into, 'box', fit, turned.elements);
  assert.equal(triangles, 10);
  assert.equal(into.position.length, 90);
  const xs = into.position.filter((_, i) => i % 3 === 0),
    ys = into.position.filter((_, i) => i % 3 === 1),
    zs = into.position.filter((_, i) => i % 3 === 2);
  // a quarter turn lays the model's depth (4 m) along x and its width (2 m) along z
  assert.ok(Math.abs(Math.min(...xs) - 98) < 1e-6 && Math.abs(Math.max(...xs) - 102) < 1e-6);
  assert.ok(Math.abs(Math.min(...zs) + 51) < 1e-6 && Math.abs(Math.max(...zs) + 49) < 1e-6);
  assert.ok(Math.abs(Math.min(...ys) - 5) < 1e-6 && Math.abs(Math.max(...ys) - 8) < 1e-6);
  for (let i = 0; i < into.normal.length; i += 3)
    assert.ok(Math.abs(Math.hypot(into.normal[i], into.normal[i + 1], into.normal[i + 2]) - 1) < 1e-6);
  assert.deepEqual(into.color.slice(0, 3), [0.2, 0.3, 0.4]);
});
