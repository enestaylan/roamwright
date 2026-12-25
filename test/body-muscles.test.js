import assert from 'node:assert/strict';
import test from 'node:test';
import { createBuild } from '../geometry/people/body-build.js';
import { armRelief, legRelief, musclesOf, trunkRelief } from '../geometry/people/body-muscles.js';
import { buildBody } from './figure-stage.js';

const front = (x, y, build) => build.shape(x, y, 0.1, true, [0, 0, 0])[2];

test('a bare man shows the muscles of a middling man or his own, and fat, age and hunger take from them', () => {
  const of = (look, fem = 0) => musclesOf(look, fem),
    champion = { bare: 1, proportions: { muscle: 1 } },
    none = { muscle: 0, bony: 0 };
  for (const [look, fem] of [
    [{}],
    [{ proportions: { shoulders: 1.2 } }],
    [{ bare: 1 }, 1],
    [{ bare: 1, child: 1 }],
    [{ bare: 1, proportions: { muscle: 0 } }],
  ])
    assert.deepEqual(of(look, fem), none, JSON.stringify(look));
  const strong = of(champion),
    starved = of({ ...champion, gaunt: 1 });
  for (const less of [of({ bare: 1 }), of({ ...champion, belly: 0.2 }), of({ ...champion, age: 0.9 }), starved])
    assert.ok(less.muscle < strong.muscle && less.muscle > 0, JSON.stringify(less));
  assert.ok(starved.bony > strong.bony, 'the bones of a starved man stand out');
  const clothed = of({ proportions: { muscle: 1 } });
  assert.ok(clothed.muscle > 0 && clothed.muscle < strong.muscle && !clothed.bony, 'clothes show his outline and no bone');
});

test('a chest is flat plates with a line under them and a groove between, and not a ball', () => {
  const smooth = createBuild({}),
    made = createBuild({ muscle: 1 }),
    gained = (x, y) => front(x, y, made) - front(x, y, smooth);
  assert.ok(gained(0.095, 1.35) > gained(0, 1.35) + 0.008, 'fuller towards the armpit than over the breastbone');
  const shelf = build => front(0.07, 1.3, build) - front(0.07, 1.225, build);
  assert.ok(shelf(made) < shelf(smooth) - 0.004, 'and lies on the ribs, with no shelf under it');
  for (const row of [1.198, 1.142]) assert.ok(gained(0.03, row) < gained(0.03, row + 0.027), 'the belly lies in rows');
});

test('the muscles pass into the smooth body at the neck, the belt and the wrist, on both sides alike', () => {
  const out = [0, 0];
  for (const y of [1.56, 0.79])
    for (const z of [-0.09, 0, 0.09])
      assert.deepEqual(
        trunkRelief([0.08, y, z], 1, 1, out).map(way => Math.round(way * 1e6) || 0),
        [0, 0],
      );
  const left = trunkRelief([-0.08, 1.33, 0.09], 1, 1, [0, 0]),
    right = trunkRelief([0.08, 1.33, 0.09], 1, 1, [0, 0]);
  assert.equal(left[0], -right[0]);
  assert.equal(left[1], right[1]);
  assert.equal(armRelief(0.61, 1, 1), 0);
  assert.equal(legRelief(0.09, 1, 1), 0);
  assert.ok(legRelief(0.49, 1.57, 1) < -0.004 && legRelief(0.345, -1.9, 1) > 0.005, 'the kneecap lies in the knee, and the calf swells');
  assert.ok(armRelief(0.07, 0, 1) > 0.006 && armRelief(0.215, 1.5, 1) > 0.006, 'the shoulder and the upper arm swell');
});

test('a bare man is made in no more than a few triangles more than a smooth one, near, and in none more far off', () => {
  const look = { person: {}, bare: 1, garb: 'tunic', w: 1.2 },
    triangles = (muscle, lod) => {
      const { parts, flesh } = buildBody({ ...look, proportions: { muscle } }, 7, lod);
      return (parts.index.length + (flesh?.index.length ?? 0)) / 3;
    };
  assert.ok(triangles(1, 0) < 1.1 * triangles(0, 0), `${triangles(1, 0)} beside ${triangles(0, 0)}`);
  for (const lod of [1, 2]) assert.equal(triangles(1, lod), triangles(0, lod));
});
