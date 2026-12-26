import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { FOOT_L, FOOT_R, SHIN_L, SHIN_R, TOE_L, TOE_R } from '../geometry/bodies/figure-bones.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { foot, footSizeAt } from '../geometry/people/foot-part.js';
import { openEdges } from '../geometry/people/cloth-cut.js';
import { C } from '../geometry/builder/primitives.js';

function madeBy(told, builder = new GeometryBuilder()) {
  const joints = foot(builder, told),
    { index, attributes } = builder.build(false),
    { position, normal, color, skinIndex } = attributes;
  return { position: position.array, normal: normal.array, color: color.array, index: index.array, bones: skinIndex?.array, joints };
}
const placeOf = joint => new Vector3().setFromMatrixPosition(joint.at);
const spanOf = ({ position }, axis) => {
  let [low, high] = [Infinity, -Infinity];
  for (let i = axis; i < position.length; i += 3) [low, high] = [Math.min(low, position[i]), Math.max(high, position[i])];
  return [low, high];
};
const lengthOf = made => spanOf(made, 2)[1] - spanOf(made, 2)[0];

test('a foot of any skin has the same shape, and every point of it that skin or its nails', () => {
  const common = madeBy({}),
    blue = madeBy({ skin: 0x3f6fae });
  assert.deepEqual(blue.position, common.position);
  for (let i = 0; i < blue.color.length; i += 3) assert.ok(blue.color[i + 2] > blue.color[i], 'more blue than red, nails too');
  const painted = madeBy({ nail: 0xff0000 }),
    red = Math.fround(C(0xff0000)[0]);
  assert.ok(painted.color.some((value, i) => i % 3 === 0 && value === red && painted.color[i + 2] === 0));
});

test('its size goes with its age, and may be said by itself', () => {
  const grown = lengthOf(madeBy({}));
  assert.ok(grown > 0.24 && grown < 0.28, `a grown foot is ${grown} m long`);
  assert.ok(Math.abs(lengthOf(madeBy({ age: 4 })) / grown - footSizeAt(4)) < 0.02);
  assert.ok(Math.abs(lengthOf(madeBy({ size: 3 })) / grown - 3) < 0.02);
  assert.ok(lengthOf(madeBy({ fem: true })) < grown * 0.96);
});

test('it stands on its sole, its great toe inward and foremost of its five', () => {
  for (const [side, way] of [
    ['right', 1],
    ['left', -1],
  ]) {
    const made = madeBy({ side }),
      { sole, toes, heel, instep, ankle } = made.joints;
    assert.ok(Math.abs(spanOf(made, 1)[0] - placeOf(sole).y) < 0.006, 'its lowest points are where its sole is');
    assert.equal(toes.length, 5);
    for (let i = 1; i < 5; i++) assert.ok((placeOf(toes[0]).x - placeOf(toes[i]).x) * way > 0.01 * i);
    assert.ok(placeOf(heel).z < -0.04 && placeOf(toes[0]).z > 0.15 && placeOf(instep).y < placeOf(ankle).y);
  }
});

test('two to six toes grow side by side at every level of detail, on one closed skin', () => {
  for (const toes of [2, 4, 6])
    for (const detail of [0, 1, 2]) {
      const made = madeBy({ toes, detail });
      assert.equal(made.joints.toes.length, toes);
      // nails lie on it, open plates of their own: farther off there are none, and nothing is open
      if (detail) assert.equal(openEdges(made.index).filter(loop => loop.length > 40).length, 0);
      assert.ok(made.index.length / 3 < [6200, 1400, 330][detail], `${made.index.length / 3} triangles at detail ${detail}`);
    }
});

test('on a leg it takes on the form of its end', () => {
  const fits = { wide: 0.09, deep: 0.1 },
    { position } = madeBy({ fits });
  let checked = 0;
  for (let i = 0; i < position.length; i += 3) {
    if (Math.abs(position[i + 1]) > 1e-6) continue;
    checked++;
    const off = Math.hypot(position[i] / (fits.wide / 2), position[i + 2] / (fits.deep / 2));
    assert.ok(Math.abs(off - 1) < 0.03, `${off} times as far out as the leg`);
  }
  assert.ok(checked > 20);
});

test('it moves with the bones it is told, and stands where it is put', () => {
  const into = Object.assign(new GeometryBuilder(), { sk: [], sk2: [], skw: [] }), // a builder of a skinned body
    { bones, position } = madeBy({ at: new Matrix4().makeTranslation(1, 2, 3), bone: 5, shin: 4, ball: 6 }, into);
  assert.deepEqual([...new Set(bones)].filter(Boolean).sort(), [4, 5, 6]); // (0 is where a point has no second bone)
  for (let i = 0; i < position.length; i += 3) assert.ok(Math.abs(position[i] - 1) < 0.1 && position[i + 2] > 2.8);
});

test('bare legs of either kind of body end in it, near and far', () => {
  const { buildBody } = createFigureBuilder(),
    look = { garb: 'tunic', bare: 1, legs: 'bare', barefoot: 1 },
    feet = new Set([FOOT_L, FOOT_R, SHIN_L, SHIN_R, TOE_L, TOE_R]);
  for (const own of [look, { ...look, person: {} }, { ...look, person: {}, legs: undefined }])
    for (const lod of [0, 1, 2]) {
      const { parts, head } = buildBody(own, 23, lod),
        skins = [parts, head?.flesh].filter(skin => skin?.position),
        rounds = new Map([-1, 1].map(side => [side, new Set()]));
      let foremost = -Infinity;
      for (const { position, skinIndex } of skins)
        for (let i = 0; i < position.length / 3; i++) {
          const [x, y, z] = position.subarray(i * 3, i * 3 + 3);
          if (y > 0.05 || !feet.has(skinIndex[i * 4])) continue;
          foremost = Math.max(foremost, z);
          if (z > 0.13) rounds.get(Math.sign(x)).add(Math.round(Math.abs(x) * 100));
        }
      const what = `${own.person ? 'a known person' : 'a plain body'}${own.legs ? '' : ' in hose'}, detail ${lod}`;
      const cloth = parts.aTag.filter((tag, i) => parts.position[i * 3 + 1] < 0.06 && tag <= 0).length;
      if (!own.person) assert.equal(cloth, 0, `${what}: points of its feet drawn as cloth`);
      assert.ok(foremost > 0.16 && foremost < 0.22, `${what}: toes ${foremost} m before the leg`);
      for (const [, across] of rounds) assert.ok(across.size >= 6, `${what}: ${across.size} cm of toes side by side`);
    }
});

test('a word it does not know is refused in one line', () => {
  const refused = (told, said) => assert.throws(() => foot(new GeometryBuilder(), told), said);
  refused({ skinn: 1 }, /foot has no "skinn"\. Did you mean "skin"\?/);
  refused({ toes: 9 }, /toes is 9, and may be 2 to 6/);
  refused({ side: 'both' }, /side is "both", and may be "left" or "right"/);
});

test('a foot loads nothing of a whole person', () => {
  const loaded = new Set();
  (function load(url) {
    if (loaded.has(url.href)) return;
    loaded.add(url.href);
    for (const [, path] of readFileSync(url, 'utf8').matchAll(/^(?:import|export)\b[^;]*?from '(\.[^']+)';/gm)) load(new URL(path, url));
  })(new URL('../geometry/people/foot-part.js', import.meta.url));
  for (const above of [
    'geometry/people/figure-body.js',
    'geometry/people/figure-legs.js',
    'runtime/kinds/kinds.js',
    'rendering/materials/person-skin.js',
  ])
    assert.ok(!loaded.has(new URL(`../${above}`, import.meta.url).href), `a foot loads ${above}`);
});
