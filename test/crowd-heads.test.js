import { createTierChoice, crowdView } from '../rendering/people/crowd-tiers.js';
import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import * as THREE from 'three';
import { crowdHead } from '../geometry/people/crowd-head.js';
import { todaysBodies, todaysCrowd } from '../geometry/people/crowd-today.js';
import { TODAY_LOOKS } from '../geometry/people/looks-today.js';
import { createCrowdHeads, crowdHeadsAtFirst } from '../rendering/people/crowd-heads.js';
import { crowdFace, crowdFaceAt } from '../motion/crowds/crowd-face.js';
import { drawHeadsIn } from '../rendering/people/crowd-heads-shader.js';
import { CROWD_POSE_WIDTH } from '../geometry/people/crowd-own.js';
import { CROWD_BONES } from '../geometry/people/crowd-weld.js';
import { applyCrowdSkinning } from '../rendering/people/crowd-skinning.js';
import { personToday } from './posed-people.js';

const PEOPLE = 9,
  COLOURS = CROWD_BONES * 3 * 4; // where a row's own colours begin: cloth, skin, hair, each with a number to spare

let head, variant, heads, scene, data, ordered, figures, given;
before(() => {
  const buildBody = todaysBodies(),
    [, look] = todaysCrowd({ looks: TODAY_LOOKS }).looks[0];
  head = crowdHead(buildBody, look, 5);
  variant = { ...personToday(buildBody, 'tee').variant, i: 0, seed: 5 };
});
beforeEach(() => {
  ordered = 0;
  given = [];
  scene = new THREE.Scene();
  data = new Float32Array(CROWD_POSE_WIDTH * 4 * PEOPLE);
  figures = Array.from({ length: PEOPLE }, (_, row) => ({ row, ph: row }));
  // each has a skin of their own, so that each needs a head of their own
  for (const { row } of figures) data[row * CROWD_POSE_WIDTH * 4 + COLOURS + 4] = (row + 1) / 20;
  heads = createCrowdHeads({
    scene,
    count: 3,
    within: 7,
    createMaterials: () => {
      const made = { flesh: new THREE.MeshBasicMaterial(), hair: new THREE.MeshBasicMaterial() };
      given.push(...Object.values(made));
      return made;
    },
    order: async () => {
      ordered++;
      return head;
    },
  });
});

const PLACE = new THREE.Matrix4().toArray();
let clock = 0;
// So many frames with these people at these distances, metres: [row, metres].
async function pass(frames, ...near) {
  for (let i = 0; i < frames; i++) {
    for (const [row, away] of near) heads.consider(figures[row], variant, row, away * away, undefined, PLACE, 0);
    heads.settle((clock += 0.05), data);
    await null; // (what was ordered comes)
    await null;
  }
}
const come = row => data[row * CROWD_POSE_WIDTH * 4 + COLOURS + 3];
const drawn = () => {
  let n = 0;
  scene.traverse(part => (n += part.isMesh && part.visible ? 1 : 0));
  return n;
};

test('who comes near has their head made on the way, and wears it once they are in the finest body', async () => {
  const comes = async (frames, wears) => {
    for (let i = 0; i < frames; i++) {
      heads.consider(figures[5], variant, 5, 16, undefined, PLACE, 0, wears);
      heads.settle((clock += 0.05), data);
      await null;
      await null;
    }
  };
  const before = ordered;
  await comes(20, false);
  assert.equal(ordered, before + 1, 'no head was sent for');
  heads.consider(figures[6], variant, 6, 9 * 9, undefined, PLACE, 0, false);
  heads.settle((clock += 0.05), data);
  assert.equal(ordered, before + 1, 'one sent for who only passes by');
  assert.equal(heads.shown, 0, 'a head on a body that is not made for one');
  await comes(20, true);
  assert.equal(ordered, before + 1);
  assert.ok(come(5) > 0.99);
  await comes(2, false);
  assert.equal(heads.shown, 0);
});

test('only the few nearest have a head of their own, and nobody farther off than asked', async () => {
  await pass(30, [0, 2], [1, 3], [2, 4], [3, 5], [4, 9]);
  assert.equal(heads.shown, 3);
  assert.deepEqual(
    [0, 1, 2, 3, 4].map(row => come(row) > 0.99),
    [true, true, true, false, false],
  );
  await pass(30, [3, 9], [4, 9]);
  assert.equal(heads.shown, 0, 'somebody far off kept one');
});

test('a head is handed on at once, from one and to the next, and each time while their eyes are shut', async () => {
  await pass(30, [0, 2], [1, 3], [2, 4]);
  const lids = row => crowdFaceAt(figures[row], clock, {}, face).lids,
    face = crowdFace(),
    changed = [];
  let was = [0, 0, 1, 0];
  for (let i = 0; i < 40; i++) {
    await pass(1, [0, 2], [1, 3], [2, 8.5], [3, 2.5]);
    for (const row of [2, 3]) {
      assert.ok([0, 1].includes(come(row)), `two heads of one at once: ${come(row)}`);
      if (come(row) !== was[row]) changed.push([row, lids(row)]);
    }
    was = [0, 1, 2, 3].map(come);
  }
  assert.deepEqual(
    changed.map(([row]) => row),
    [2, 3],
    'each changed once',
  );
  for (const [row, shut] of changed) assert.ok(shut > 0.95, `${row} changed with lids ${shut.toFixed(2)} shut`);
  assert.ok(lids(3) < 0.95, 'and they open again');
});

test('one skin at most goes to the card in a frame', async () => {
  let before = 0;
  for (let i = 0; i < 12; i++) {
    await pass(1, [0, 2], [1, 3], [2, 4]);
    assert.ok(drawn() - before <= 1, `${drawn() - before} at once`);
    before = drawn();
  }
  assert.equal(before, 6);
});

test('a level that holds nothing back gives everybody near by a head, however many, and takes them down again', async () => {
  let isWhole = false;
  const near = figures.map(({ row }) => [row, 1 + row * 2]),
    options = {
      scene,
      count: 2,
      whole: 14,
      getCount: () => (isWhole ? Infinity : 2),
      createMaterials: () => ({ flesh: new THREE.MeshBasicMaterial(), hair: new THREE.MeshBasicMaterial() }),
      order: async () => head,
    };
  heads = createCrowdHeads(options);
  await pass(30, ...near);
  assert.equal(heads.shown, 2);
  isWhole = true;
  await pass(60, ...near);
  assert.deepEqual(
    near.map(([row]) => come(row) > 0.99),
    near.map(([, away]) => away < 14),
  );
  isWhole = false;
  await pass(30, ...near);
  assert.equal(heads.shown, 2);
  heads.dispose();
});

test('heads are kept for a few who may come back, and all memory is given back', async () => {
  let disposed = 0;
  const { dispose } = THREE.BufferGeometry.prototype;
  THREE.BufferGeometry.prototype.dispose = function () {
    disposed++;
    dispose.call(this);
  };
  try {
    for (let row = 0; row < PEOPLE; row++) await pass(12, [row, 2]);
    assert.equal(ordered, PEOPLE);
    assert.ok(heads.kept <= 6, `${heads.kept} are kept`);
    assert.ok(disposed > 0, 'none was let go');
    let freed = 0;
    for (const material of given) material.addEventListener('dispose', () => freed++);
    heads.dispose();
    assert.equal(freed, given.length);
    assert.equal(heads.kept, 0);
    assert.equal(scene.children.length, 0);
  } finally {
    THREE.BufferGeometry.prototype.dispose = dispose;
  }
});

test('no head is up before the card is ready to draw one, and it is asked once', async () => {
  let ready,
    asked = 0;
  const slow = createCrowdHeads({
    scene: new THREE.Scene(),
    count: 2,
    createMaterials: () => ({ flesh: new THREE.MeshBasicMaterial(), hair: new THREE.MeshBasicMaterial() }),
    order: async () => head,
    prepare: root => {
      asked++;
      assert.ok(
        root.children.every(skin => skin.geometry.attributes.position),
        'what is to be built for has no points',
      );
      return new Promise(resolve => (ready = resolve));
    },
  });
  const frames = async count => {
    for (let i = 0; i < count; i++) {
      slow.consider(figures[0], variant, 0, 4, undefined, PLACE, 0);
      slow.consider(figures[1], variant, 1, 9, undefined, PLACE, 0);
      slow.settle((clock += 0.05), data);
      await null;
      await null;
    }
  };
  await frames(20);
  assert.equal(slow.shown, 0);
  assert.equal(asked, 1);
  ready();
  await frames(20);
  assert.equal(slow.shown, 2);
  assert.equal(asked, 1);
});

test('the card is made ready with a head nobody sees, and only then has anyone theirs', async () => {
  let asked = 0;
  const early = createCrowdHeads({
    scene,
    count: 2,
    createMaterials: () => ({ flesh: new THREE.MeshBasicMaterial(), hair: new THREE.MeshBasicMaterial() }),
    order: async () => head,
    prepare: async () => asked++,
  });
  early.warm(variant.look, 1);
  assert.equal(early.ready, false);
  const passed = async frames => {
    for (let i = 0; i < frames; i++) {
      early.consider(figures[1], variant, 1, 4, undefined, PLACE, 0);
      early.settle((clock += 0.05), data);
      for (let k = 0; k < 6; k++) await null;
    }
  };
  await passed(2);
  assert.equal(asked, 1);
  assert.equal(early.ready, false);
  assert.equal(come(1), 0);
  assert.equal(drawn(), 2, 'the stand-in is drawn, with no size');
  await passed(20);
  assert.equal(early.ready, true);
  assert.equal(asked, 1);
  assert.equal(come(1), 1);
  early.dispose();
});

test('a body’s plain head is drawn in whether or not a build has squeezed the shader', () => {
  const chunks = {
    vertexShader: '#include <common>\nvoid main() {\n#include <color_vertex>\n#include <beginnormal_vertex>\n#include <begin_vertex>\n}',
    uniforms: {},
  };
  for (const squeezed of [false, true])
    for (const depth of [false, true]) {
      const shader = structuredClone(chunks);
      applyCrowdSkinning(shader, { poseUniform: { value: null }, depth });
      if (squeezed) shader.vertexShader = shader.vertexShader.replace(/ *([(){},=;]) */g, '$1');
      drawHeadsIn(shader, { paletteOffset: 51, depth });
      const text = shader.vertexShader;
      assert.match(text, /ownBody\(ownHead\(position\)\)/);
      for (const line of text.split('\n')) if (line.includes('#include')) assert.match(line, /^\s*#include/, 'three.js finds it');
      assert.ok(text.indexOf('vec3 ownHead(vec3 at);') < text.indexOf('ownHead(position)'), 'it is told of before it is asked');
      assert.equal(text.match(/vec3 ownHead\(vec3 at\)\s*\{/g).length, 1, 'and written once');
      assert.doesNotMatch(
        text.slice(text.lastIndexOf('vec3 ownHead(')),
        /smoothstep|mix\(/,
        'the body switches without blending two faces',
      );
      assert.equal(text.match(/attribute float aPalette;/g).length, 1);
      assert.equal(
        text.match(/attribute float aTag;/g).length,
        1,
        'hair of one colour is known in every pass, or its depth alone would hide the near strands',
      );
    }
});

test('a face at rest is uneven, and each has their own', () => {
  const at = (ph, focus) => ({ ...crowdFaceAt({ ph }, 3, { focus }, crowdFace()) }),
    all = Array.from({ length: 40 }, (_, i) => at(i * 1.37));
  assert.ok(new Set(all.map(({ corners }) => corners.toFixed(5))).size > 20, 'no two mouths alike');
  assert.ok(all.some(({ uneven }) => Math.abs(uneven) > 0.0004));
  assert.ok(
    all.every(({ uneven, corners }) => Math.abs(uneven) < 0.001 && corners > -0.0005 && corners < 0.002),
    'and none a grimace',
  );
  assert.ok(at(1.37, 'talk').corners > at(1.37).corners, 'friendlier in company');
});

test('heads made at first are made once, when the first crowd is drawn', () => {
  const own = new THREE.Scene(),
    asked = [],
    late = crowdHeadsAtFirst({
      scene: own,
      count: 1,
      createMaterials: () => ({ flesh: new THREE.MeshBasicMaterial(), hair: new THREE.MeshBasicMaterial() }),
      order: async (...who) => void asked.push(who),
      first: ['a look', 7],
    });
  late.consider('nobody yet');
  assert.deepEqual([own.children.length, late.shown], [0, 0]);
  late.settle(1, data);
  late.settle(2, data);
  assert.equal(own.children.length, 1);
  assert.deepEqual(asked, [['a look', 7]]);
});

test('behind a loading bar the first head hangs in the scene, to be linked and drawn with it, and is taken down in play', async () => {
  const own = new THREE.Scene();
  let ordered = 0,
    prepared = 0;
  const ahead = crowdHeadsAtFirst({
      scene: own,
      count: 1,
      createMaterials: () => ({ flesh: new THREE.MeshBasicMaterial(), hair: new THREE.MeshBasicMaterial() }),
      order: async () => (ordered++, head),
      prepare: async () => prepared++,
      first: [variant.look, 7],
    }),
    up = () => {
      let count = 0;
      own.traverse(({ isSkinnedMesh, visible, geometry }) => {
        if (isSkinnedMesh && visible && geometry.attributes.position) count++;
      });
      return count;
    };
  const hung = ahead.standIn();
  assert.equal(ahead.standIn(), hung, 'it is asked for again and made once');
  await hung;
  assert.deepEqual([ordered, prepared, up()], [1, 0, 2]);
  for (let i = 0; i < 6; i++) ahead.settle((clock += 0.05), data);
  assert.deepEqual([ordered, prepared, up()], [1, 0, 0]);
});

test('a detailed face keeps its matching wrists through ten metres, within the nearest slots only', async () => {
  heads = createCrowdHeads({
    scene,
    count: 2,
    within: 10,
    createMaterials: () => ({ flesh: new THREE.MeshBasicMaterial(), hair: new THREE.MeshBasicMaterial() }),
    order: async () => head,
  });
  const choose = createTierChoice({ batches: {} }, { ...crowdView(), maxLod: 3 }, heads),
    look = { ...variant, lod: ['near', 'medium', 'light'] },
    draw = (row, distance) => {
      const person = figures[row];
      const batch = choose(person, look, 0, false, distance ** 2, true);
      heads.consider(person, look, row, distance ** 2, undefined, PLACE, 0, batch === 'near');
      return batch;
    };
  for (let i = 0; i < 25; i++) {
    draw(0, 9.9);
    draw(1, 9.5);
    draw(2, 10);
    await pass(1);
  }
  assert.equal(heads.shown, 2);
  assert.equal(draw(0, 9.9), 'near');
  assert.equal(draw(1, 9.5), 'near');
  assert.equal(draw(2, 10), 'medium');
  assert.equal(come(0), 1);
  await pass(2);
  assert.equal(draw(0, 14), 'medium');
});
