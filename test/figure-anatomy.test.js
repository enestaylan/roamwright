import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { createBladeSlide } from '../motion/people/figure-blade-slide.js';
import { createArmReach } from '../motion/bodies/arm-reach.js';
import { FIGURE_ARM_REACH } from '../motion/people/figure-pose.js';
import { isHair } from '../geometry/people/hair-tags.js';
import { gripPlace } from '../motion/people/figure-grip.js';
import { createFigureBuilder, createFigureAssembler, geometryOf, poseFolds } from '../index.js';
import { horseParts } from '../geometry/animals/animal-horse-body.js';
import { horseBuild } from '../geometry/animals/horse-breeds.js';
import { TOOLS } from '../geometry/props/tool-kinds.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';

const { buildBody } = createFigureBuilder();
const { assembleFigure } = createFigureAssembler();
const simple = { bare: true, legs: 'bare', barefoot: true, garb: 'skin', hairStyle: 'bald' };
test('middle joints flex at both detail levels while the endpoints stay planted', () => {
  const look = { ...simple, limbFolds: [0.08, 0.08, -0.09, -0.09] };
  const body = lod => {
    const built = buildBody(look, 7, lod);
    return { ...built, geo: geometryOf(built.parts) };
  };
  const far = body(1),
    near = body(0);
  const figure = assembleFigure(look, 'human', far, near);
  const first = figure.hi.skeleton.bones.indexOf(figure.folds[0].bone);
  assert.equal(figure.folds.length, 4);
  for (const { parts } of [near, far]) {
    for (let i = 0; i < 4; i++) assert.ok(parts.skinIndex.some((bone, j) => bone === first + i && parts.skinWeight[j] > 100));
    for (let j = 0; j < parts.skinWeight.length; j += 4)
      assert.equal(parts.skinWeight[j] + parts.skinWeight[j + 1] + parts.skinWeight[j + 2] + parts.skinWeight[j + 3], 255);
  }
  figure.foreL.rotation.x = 0.7;
  const before = figure.handL.getWorldPosition(new Vector3());
  poseFolds(figure.folds);
  assert.ok(figure.folds[0].bone.position.z > 0.08);
  assert.deepEqual(figure.handL.getWorldPosition(new Vector3()), before);
});
test('cut limbs end above the ground at both detail levels', () => {
  for (const lod of [0, 1]) {
    const floor = look =>
      buildBody(look, 7, lod).parts.position.reduce((min, value, i) => (i % 3 === 1 ? Math.min(min, value) : min), Infinity);
    assert.ok(floor(simple) < 0.01);
    assert.ok(floor({ ...simple, legEnd: 'knee' }) > 0.41);
    assert.ok(floor({ ...simple, legEnd: 'ankle' }) > 0.04);
    assert.ok(floor({ ...simple, garb: 'robe', legEnd: 'ankle' }) > floor({ ...simple, garb: 'robe' }));
  }
});
test('a seatless girth retains the bridle and stirrups, and a mane colour changes only colour', () => {
  const build = horseBuild('horse');
  for (const lod of [0, 2]) {
    const parts = (params, tack) => horseParts(0x999999, { cloth: 0x766444, tack, build: params, detail: lod, marked: false });
    const plain = parts(build, false),
      seatless = parts({ ...build, seatless: true }, true),
      saddle = parts(build, true);
    assert.ok(plain.position.length < seatless.position.length && seatless.position.length < saddle.position.length);
    const red = parts({ ...build, hairColour: 0x994411 }, false);
    assert.deepEqual(plain.position, red.position);
    assert.notDeepEqual(plain.color, red.color);
  }
});

test('a second grip follows the same hilt through changes in the leading arm', () => {
  const look = { ...simple, item: 'longsword', grip: true, w: 1.4 };
  const hold = { ...TOOLS.sword.hold, r: 0.018, supportGrip: 0.105 };
  const kit = { kinds: createKindList() };
  defineKind('tool', 'longsword', { ...TOOLS.sword, hold }, { list: kit.kinds });
  const built = createFigureBuilder(kit).buildBody(look, 7, 0);
  const a = createFigureAssembler(kit).assembleFigure(look, 'human', { ...built, geo: geometryOf(built.parts) }, null);
  Object.assign(a, { armed: true, hold, def: { look } });
  a.itemR.scale.setScalar(1);
  const solver = createBladeSlide({ reachArm: createArmReach(FIGURE_ARM_REACH) });
  const hand = (actor, radius, out, left) => gripPlace(left ? actor.gripL : actor.gripR, left ? actor.handL : actor.handR, radius, out);
  for (const pitch of [-0.35, -1.5, -2.4]) {
    a.armR.rotation.set(pitch, 0, 0.02);
    a.foreR.rotation.x = -0.85;
    solver.supportBlade(a, hand, 0.25);
    const target = a.slide.hands[0].grip.clone();
    target.z -= hold.supportGrip;
    a.itemR.localToWorld(target);
    assert.ok(hand(a, hold.r, new Vector3(), true).distanceTo(target) < 0.025, 'the rear hand meets the hilt');
  }
});

test('a fine body coat uses the existing skin mesh at both detail levels', () => {
  for (const lod of [0, 1]) {
    const skin = buildBody(simple, 7, lod).parts;
    const fur = buildBody({ ...simple, bodyFur: true }, 7, lod).parts;
    assert.deepEqual(fur.position, skin.position);
    let chest = 0,
      shin = 0;
    for (let i = 0; i < skin.aTag.length; i++) {
      if (skin.aTag[i] === fur.aTag[i]) continue;
      assert.equal(skin.aTag[i], 1);
      assert.ok(isHair(fur.aTag[i]));
      const y = skin.position[i * 3 + 1];
      if (y > 1.1 && y < 1.4) chest++;
      if (y > 0.15 && y < 0.4) shin++;
    }
    assert.ok(chest > 10 && shin > 10);
  }
});
