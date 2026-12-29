/** Clothes with nobody in them: what they are cut from, whom they fit, where a body goes on, and what they are bound to. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { assemble } from '../geometry/builder/assemble.js';
import { GeometryBuilder } from '../index.js';
import { hullOf, reachOut } from '../math/plane/taut-line.js';
import {
  ARM_L,
  ARM_R,
  BELT,
  CLOAK,
  FORE_L,
  FORE_R,
  HAND_L,
  HAND_R,
  LEG_L,
  LEG_R,
  SHIN_L,
  SHIN_R,
} from '../geometry/bodies/figure-bones.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { foot } from '../geometry/people/foot-part.js';
import { GARMENTS } from '../geometry/people/garment-kinds.js';
import { clothes, garment } from '../geometry/people/garment-part.js';
import { hand } from '../geometry/people/hand-part.js';
import { todaysGarments } from '../geometry/people/wardrobe-today.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';

const FAR = { detail: 2 };
const built = (part, told, into = new GeometryBuilder()) => ({ joints: part(into, told), into, at: into.p });
const span = (at, k) => {
  let [low, high] = [Infinity, -Infinity];
  for (let i = k; i < at.length; i += 3) [low, high] = [Math.min(low, at[i]), Math.max(high, at[i])];
  return [low, high];
};

test('every garment of the engine and of today stands by itself', () => {
  const kinds = todaysGarments();
  for (const cut of [...Object.keys(GARMENTS), 'jeans', 'jacket', 'dress', 'crew tee']) {
    const { at, into } = built(garment, { cut, kinds, ...FAR });
    if (GARMENTS[cut]?.hands) continue; // gloves are a colour of the hands that wear them
    assert.ok(into.drawn > 30, `${cut} has ${into.drawn} corners`);
    assert.ok(at.every(Number.isFinite), cut);
  }
});

test('it hangs as low, and is as large and as broad, as it is told', () => {
  const low = told => span(built(garment, { ...FAR, ...told }).at, 1)[0];
  assert.ok(Math.abs(low({ hem: 0.74 }) - 0.74) < 0.05);
  assert.ok(Math.abs(low({ hem: 0.4 }) - 0.4) < 0.06);
  assert.ok(Math.abs(low({ hem: 0.4, size: 3 }) - 1.2) < 0.18, 'a giant’s');
  const broad = told => span(built(garment, { ...FAR, sleeve: 0, ...told }).at, 0)[1];
  assert.ok(broad({ build: 1.4 }) > broad({}) + 0.03);
  assert.ok(broad({ belly: 0.15 }) > broad({}) + 0.02);
});

test('a sash lies as close as the cloth under it is girt, and is wound in turns whose end hangs', () => {
  const RED = 0xff0000,
    sashOver = (belted, told) => {
      const { at, into } = built(clothes, {
          ...{ wears: [{ cut: 'robe', colour: 0x00ff00, belted }, { cut: 'sash', colour: RED, ...told }], detail: 0 }, // prettier-ignore
        }),
        sash = [];
      for (let i = 0; i < at.length; i += 3) if (into.c[i] > 0.1 && into.c[i + 1] < 0.01) sash.push(at[i], at[i + 1], at[i + 2]);
      return sash;
    },
    [close, loose, tucked] = [sashOver(0.1), sashOver(true), sashOver(0.1, { end: 0 })],
    upper = sash =>
      span(
        sash.filter((_, i) => sash[i - (i % 3) + 1] > 1.06),
        0,
      )[1];
  assert.ok(upper(close) < upper(loose) - 0.008, `${upper(close)} m to the side over the waist, and ${upper(loose)}`);
  assert.ok(span(close, 1)[0] < span(tucked, 1)[0] - 0.08, 'its end hangs');
  const [low, high] = span(tucked, 1);
  assert.ok(high - low > 0.09 && high - low < 0.15, `${high - low} m broad`);
});

test('a coat clears the turns of the sash at both hips', () => {
  const { at, into } = built(clothes, {
    detail: 0,
    lined: false,
    belly: 0.05,
    wears: [
      { cut: 'robe', colour: 0x00ff00, belted: 0.1 },
      { cut: 'sash', colour: 0xff0000, wide: 0.1, end: 0 },
      { cut: 'coat', colour: 0x0000ff, sleeve: 0, hem: 0.13 },
    ],
  });
  const sash = [],
    sides = new Set();
  for (let i = 0; i < at.length; i += 3) if (into.c[i] > 0.1) sash.push([at[i], at[i + 2]]);
  const rim = hullOf(sash);
  assert.ok(rim.length > 8);
  for (let i = 0; i < at.length; i += 3) {
    const x = at[i],
      z = at[i + 2];
    if (into.c[i + 2] < 0.1 || Math.abs(at[i + 1] - 1.04) > 0.05 || Math.abs(x) < Math.abs(z)) continue;
    const r = Math.hypot(x, z);
    assert.ok(r >= reachOut(rim, [0, 0], [x / r, z / r]), `coat inside the sash at ${x}, ${z}`);
    sides.add(Math.sign(x));
  }
  assert.equal(sides.size, 2);
});

test('one looks into it at the neck and sees its inner side, and with a body in it there is none', () => {
  const [open, worn] = [true, false].map(lined => built(garment, { ...FAR, lined }).into.drawn);
  assert.ok(open > worn * 1.8, `${open} corners, ${worn} without a lining`);
});

test('a head, hands, feet and a belt have their places on it', () => {
  const into = new GeometryBuilder(),
    made = assemble(
      into,
      {
        clothes: {
          part: clothes,
          wears: [
            { cut: 'hose', colour: 0x222222 },
            { cut: 'tunic', colour: 0x7a5a3a },
          ],
        },
        hand: { part: hand, on: 'clothes.rightWrist', side: 'right' },
        foot: { part: foot, on: 'clothes.leftAnkle', side: 'left' },
      },
      { detail: 2 },
    ),
    place = joint => new Vector3().setFromMatrixPosition(joint.at),
    { neck, waist, rightWrist, leftWrist, rightShoulder } = made.clothes;
  assert.ok(Math.abs(place(neck).y - 1.48) < 0.03);
  assert.ok(waist.wide > waist.deep && waist.wide < 0.5 && waist.line.length > 10);
  assert.ok(place(rightWrist).x < -0.2 && place(leftWrist).x > 0.2, 'the wearer’s own right is at x < 0 as they face +z');
  assert.ok(place(rightWrist).y < place(rightShoulder).y - 0.55);
  assert.ok(Math.abs(place(made.foot.sole).y) < 0.01, `the foot stands ${place(made.foot.sole).y} m over the ground`);
  // on a giant they lie further out, and what stands on them is made larger by its own size alone
  const { rightAnkle, neck: high } = clothes(new GeometryBuilder(), { size: 4, detail: 2 });
  assert.ok(Math.abs(place(high).y - 4 * place(neck).y) < 1e-6);
  for (const joint of [high, rightAnkle]) assert.ok(Math.abs(new Vector3().setFromMatrixColumn(joint.at, 0).length() - 1) < 1e-9);
  // the arm points down and the fingers with it
  assert.ok(new Vector3().setFromMatrixColumn(rightWrist.at, 2).y < -0.9);
});

test('it stands where it is put', () => {
  const at = new Matrix4().makeRotationY(1).setPosition(4, 2, -3),
    [here, there] = [undefined, at].map(frame => built(garment, { ...FAR, at: frame })),
    p = new Vector3();
  for (let i = 0; i < here.at.length; i += 300) {
    p.set(...here.at.subarray(i, i + 3)).applyMatrix4(at);
    assert.ok(p.distanceTo(new Vector3(...there.at.subarray(i, i + 3))) < 1e-5);
  }
  assert.equal(there.into.M, null);
});

test('on a skeleton it is the cloth the engine’s own people wear, on the bones it is told', () => {
  const wears = [
      { cut: 'hose', colour: 0x222222 },
      { cut: 'boots', colour: 0x33261a },
      { cut: 'tunic', colour: 0x7a5a3a },
      { cut: 'cloak', colour: 0x2f4a36 },
    ],
    bones = {
      arms: [ARM_L, ARM_R],
      fores: [FORE_L, FORE_R],
      hands: [HAND_L, HAND_R],
      thighs: [LEG_L, LEG_R],
      shins: [SHIN_L, SHIN_R],
      skirt: BELT,
      cloak: CLOAK,
    },
    into = Object.assign(new GeometryBuilder(), { sk: [], sk2: [], skw: [] }),
    theirs = createFigureBuilder().buildBody({ person: {}, wears }, 1, 1).parts.position,
    key = (list, i) => [0, 1, 2].map(k => Math.round(list[i + k] * 1000)).join(),
    worn = new Set();
  clothes(into, { wears, bones, lined: false, detail: 2 });
  for (let i = 0; i < theirs.length; i += 3) worn.add(key(theirs, i));
  let same = 0;
  for (let i = 0; i < into.count; i += 3) if (worn.has(key(into.p, i))) same++;
  assert.ok(same > (into.count / 3) * 0.9, `${same} of ${into.count / 3} points are a person’s`);
  for (const bone of [ARM_L, FORE_R, LEG_L, SHIN_R, CLOAK]) assert.ok(into.sk.includes(bone), `nothing goes with ${bone}`);

  // bones not named go with the one they grow out of
  const plain = Object.assign(new GeometryBuilder(), { sk: [], sk2: [], skw: [] });
  clothes(plain, { wears, bone: 7, bones: { arms: [8, 9] }, detail: 2 });
  assert.deepEqual([...new Set([...plain.sk, ...plain.sk2])].sort(), [7, 8, 9]);
});

test('a world tells of a garment, and it is worn by its name', () => {
  const kinds = createKindList();
  defineKind('garment', 'tabard', { ...GARMENTS.tunic, usual: { hem: 0.36, sleeve: 0, cuffs: false } }, { list: kinds });
  const [low] = span(built(garment, { cut: 'tabard', kinds, ...FAR }).at, 1);
  assert.ok(Math.abs(low - 0.36) < 0.06, `it ends at ${low} m`);
  assert.throws(() => garment(new GeometryBuilder(), { cut: 'tabard' }), /There is no garment "tabard"/);
});

test('a word it does not know is refused in one line', () => {
  const refused = (part, told, said) => assert.throws(() => part(new GeometryBuilder(), told), said);
  refused(garment, { hemm: 1 }, /garment has no "hemm"\. Did you mean "hem"\?/);
  refused(garment, { cut: 'tunick' }, /no garment "tunick"\. Did you mean "tunic"\?/);
  refused(clothes, { size: 0 }, /size is 0, and may be 0\.05 to 60 times/);
  refused(clothes, { bones: { arm: [1, 2] } }, /bones has no "arm"/);
});

test('clothes load nothing of a whole person', () => {
  const loaded = new Set();
  (function load(url) {
    if (loaded.has(url.href)) return;
    loaded.add(url.href);
    for (const [, path] of readFileSync(url, 'utf8').matchAll(/^(?:import|export)\b[^;]*?from '(\.[^']+)';/gm)) load(new URL(path, url));
  })(new URL('../geometry/people/garment-part.js', import.meta.url));
  for (const above of [
    'people/figure-body.js',
    'people/person-dress.js',
    'people/person-head.js',
    'people/clothes-of.js',
    'props/tool-kinds.js',
  ])
    assert.ok(!loaded.has(new URL(`../geometry/${above}`, import.meta.url).href), `clothes load ${above}`);
});
