import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Group, Mesh, Vector3 } from 'three';
import { createEdgeTurn, createFootLean } from '../motion/machines/heavy-lean.js';

const near = (got, wanted) =>
  got.toArray().forEach((value, i) => assert.ok(Math.abs(value - wanted[i]) < 1e-9, `${got.toArray()} is not ${wanted}`));

test('a tower built where it stands leans about its foot, sinks, and stands upright again', () => {
  const tower = new Mesh(new BoxGeometry(4, 12, 4).translate(30, 6, 8)),
    lean = createFootLean(tower, { axis: new Vector3(0, 0, 1) }),
    at = (x, y, z) => new Vector3(x, y, z).applyMatrix4(tower.matrix);
  lean(Math.PI / 2);
  near(at(30, 0, 8), [30, 0, 8]);
  near(at(30, 12, 8), [18, 0, 8]);
  lean(0, 0.3);
  near(at(30, 12, 8), [30, 11.7, 8]);
  lean(0);
  near(at(28, 0, 6), [28, 0, 6]);
});

test('a slab turns over on its far edge, which stays where it lies, as its middle is moved there', () => {
  const carried = new Group(),
    slab = new Group();
  carried.position.set(3, 1, 20);
  carried.add(slab);
  const turn = createEdgeTurn(carried, slab, { half: 1.5, turns: Math.PI / 2 }),
    on = (y, z) => {
      carried.updateMatrixWorld(true);
      return new Vector3(0, y, z).applyMatrix4(slab.matrixWorld);
    };
  assert.equal(turn(), 0);
  near(on(0, 0), [3, 1, 18.5]);
  near(on(0, 3), [3, 1, 21.5]);
  carried.position.z = 18.5;
  assert.equal(turn(), 1);
  near(on(0, 0), [3, 1, 18.5]);
  near(on(0, 3), [3, 4, 18.5]);
});
