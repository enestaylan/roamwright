/** A belt by itself, round what it is put on, and what hangs from it. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { assemble } from '../geometry/builder/assemble.js';
import { GeometryBuilder } from '../index.js';
import { pouch, satchel } from '../geometry/people/bag-parts.js';
import { BELT_PARTS, belt, beltWith } from '../geometry/people/belt-part.js';
import { clothes } from '../geometry/people/garment-part.js';

const place = joint => new Vector3().setFromMatrixPosition(joint.at),
  out = (joint, column = 2) => new Vector3().setFromMatrixColumn(joint.at, column);

test('it goes round an oval of the size it is told, its joints on its outer side', () => {
  const into = new GeometryBuilder(),
    { front, back, left, right, leftHung, hooks } = belt(into, { broad: 0.4, deep: 0.3, thick: 0.005, hooks: [0.8] });
  assert.ok(Math.abs(place(front).z - 0.155) < 0.002 && Math.abs(place(back).z + 0.155) < 0.002);
  assert.ok(Math.abs(place(left).x - 0.205) < 0.002 && Math.abs(place(right).x + 0.205) < 0.002);
  assert.ok(out(left).x > 0.99 && out(left, 1).y > 0.99);
  assert.ok(out(leftHung).y < -0.99, 'a tool hangs down from it');
  assert.ok(place(hooks[0]).x > 0.1 && place(hooks[0]).z > 0.05);
});

test('on clothes it lies on all that is worn there', () => {
  const into = new GeometryBuilder(),
    { waist } = clothes(into, { wears: [{ cut: 'tunic', colour: 0x7a5a3a }] }),
    first = into.count,
    { front, left } = belt(into, { at: waist.at, fits: waist }),
    height = place(waist).y;
  let [cloth, hide] = [0, 0];
  for (let i = 0; i < into.count; i += 3) {
    const [x, y, z] = into.p.subarray(i, i + 3);
    if (Math.abs(y - height) > 0.03 || Math.abs(x - 0.09) > 0.03 || z < 0) continue;
    if (i < first) cloth = Math.max(cloth, z);
    else hide = Math.max(hide, z);
  }
  assert.ok(hide >= cloth && hide < cloth + 0.02, `the cloth reaches ${cloth} m, the belt ${hide} m`);
  assert.ok(place(front).z > 0.08 && place(left).x > 0.1);
});

test('a pouch hangs on each hook, and what is not wanted is left out', () => {
  const corners = (options, recipe) => {
      const into = new GeometryBuilder();
      beltWith(into, options, recipe);
      return into.drawn;
    },
    bare = corners({ pouch: null }),
    one = corners({}),
    two = corners({ hooks: [-0.7, 0.7] });
  assert.equal(two - bare, 2 * (one - bare));
  assert.ok(corners({ buckle: 0, pouch: null }) < bare);
  assert.ok(corners({ charms: true, pouch: null }) > bare);
  assert.ok(corners({}, { ...BELT_PARTS, satchel: { part: satchel, on: 'belt.right' } }) > one);
});

test('the straps of what hangs reach the belt', () => {
  for (const [part, told] of [
    [pouch, {}],
    [pouch, { drop: 0.1, form: [0.3, 0.2, 0.09] }],
    [satchel, {}],
    [satchel, { clear: 0.06, size: 1.5 }],
  ]) {
    const into = new GeometryBuilder();
    part(into, told);
    let nearest = Infinity;
    for (let i = 0; i < into.count; i += 3) nearest = Math.min(nearest, Math.hypot(into.p[i + 1], into.p[i + 2]));
    assert.ok(nearest < 0.03, `it ends ${nearest} m from the belt`);
  }
});

test('a giant’s is as much larger as the giant, in one word', () => {
  const measured = size => {
    const into = new GeometryBuilder(),
      { belt: girt } = assemble(
        into,
        { clothes: { part: clothes }, belt: { part: belt, on: 'clothes.waist', hooks: [-0.7] }, pouch: { part: pouch, on: 'belt.hooks' } },
        { size, detail: 2 },
      );
    return [into.count, girt.front.wide, place(girt.front).z, place(girt.hooks[0]).x, Math.max(...into.p)];
  };
  const [one, three] = [1, 3].map(measured);
  assert.equal(three[0], one[0]);
  for (const k of [1, 2, 3, 4]) assert.ok(Math.abs(three[k] - 3 * one[k]) < 1e-4, `${three[k]} is not three times ${one[k]}`);
});

test('all of it goes with the bone it is told, and a plain builder is given no seams', () => {
  const into = Object.assign(new GeometryBuilder(), { sk: [], sk2: [], skw: [] });
  assemble(into, BELT_PARTS, { bone: 5, charms: true });
  assert.ok(into.sk.every(bone => bone === 5) && into.sk2.every(bone => bone === 5));
  assert.equal(into.sewn, null);
});

test('a word it does not know is refused in one line', () => {
  assert.throws(() => belt(new GeometryBuilder(), { widee: 1 }), /belt has no "widee"\. Did you mean "wide"\?/);
  assert.throws(() => satchel(new GeometryBuilder(), { size: 99 }), /size is 99, and may be 0\.2 to 60 times/);
});
