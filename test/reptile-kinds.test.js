// Dragons, snakes and other reptiles as creatures of parts: wings in any number, bodies without legs, a breed of drake, and a part by itself.
import assert from 'node:assert/strict';
import test from 'node:test';
import { cutPart, creaturePart } from '../geometry/animals/creature-cut.js';
import { creatureAtOnce, creatureBuild, creatureManner } from '../geometry/animals/creature-kinds.js';
import { DRAKE } from '../geometry/animals/drake-build.js';
import { limbedAtOnce } from '../geometry/animals/limbed-body.js';
import { limbedBones } from '../geometry/animals/limbed-landmarks.js';
import { creatureMaterial } from '../rendering/animals/creature-material.js';
import { herdArrays } from '../rendering/animals/animal-herd-cast.js';
import { creatureHerd } from '../rendering/animals/creature-herd-cast.js';
import { createHerdSkins } from '../rendering/animals/crowd-herd.js';
import { createLimbedFigure } from '../rendering/animals/limbed-figure.js';
import { limbedPose } from '../motion/animals/limbed-pose.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';
import { Vector3 } from 'three';

const figureOf = (kind, told) => {
  const build = creatureBuild(kind, told),
    skin = creatureAtOnce(build, { level: 1 });
  return createLimbedFigure({ build, manner: creatureManner(kind, build), prepared: [skin, skin], material: creatureMaterial(true) });
};
const placeOf = (figure, name) => figure.bones[name].getWorldPosition(new Vector3());

// How far the triangles of a herd's level reach as it stands, metres: across, up and along.
function extentOf({ stand: { position }, index }) {
  const corners = index ?? position.map((_, i) => i).subarray(0, position.length / 3);
  return [0, 1, 2].map(axis => {
    const all = Array.from(corners, i => position[3 * i + axis]);
    return Math.max(...all) - Math.min(...all);
  });
}

// Moves a figure for some seconds along its own way.
function go(figure, seconds, act = {}, { speed = 0, ground = null, each = () => {} } = {}) {
  const { group } = figure,
    dt = 1 / 30;
  for (let t = 0; t < seconds; t += dt) {
    group.position.z += speed * dt;
    limbedPose(figure.rig, { x: 0, y: group.position.y, z: group.position.z, yaw: 0, seed: 0.3 }, act, { dt, t, ground });
    group.updateMatrixWorld(true);
    each(t);
  }
}

test('every pair of wings beats, one after the other, and folds on the ground', () => {
  const figure = figureOf('fourWinged');
  go(figure, 2);
  const shut = placeOf(figure, 'wingWristR').x;
  figure.group.position.y = 30;
  const lifts = { wing: [], wingb: [] };
  go(
    figure,
    6,
    { fly: 1, rise: 3 },
    {
      speed: 8,
      each: t =>
        t > 3 &&
        Object.keys(lifts).forEach(name => lifts[name].push(placeOf(figure, name + 'WristR').y - placeOf(figure, name + 'UpperR').y)),
    },
  );
  assert.ok(placeOf(figure, 'wingWristR').x > 1.5 * shut, 'it is spread in the air');
  const top = all => all.indexOf(Math.max(...all.slice(0, 40)));
  for (const all of Object.values(lifts)) assert.ok(Math.max(...all) - Math.min(...all) > 0.4, 'it beats');
  assert.notEqual(top(lifts.wing), top(lifts.wingb));
});

test('a recipe may have more pairs of wings than legs, each its own', () => {
  const list = createKindList();
  defineKind('creature', 'seraph worm', { title: 'worm', like: 'wingedSerpent', told: { wings: { fingers: 6, span: 9 } } }, { list });
  const build = creatureBuild('seraph worm', {}, list);
  assert.equal(build.limbs.length, 0);
  assert.equal(build.wings[0].tips.length, 6);
  assert.ok(limbedBones(build).includes('wing6R'));
  assert.throws(() => creatureBuild('seraph worm', { wings: { fingerz: 3 } }, list), /fingers/);
});

test('one without legs lies on the ground it is on, and its tail follows where its middle went', () => {
  const figure = figureOf('snake'),
    slope = (x, z) => 0.2 * z,
    gone = [];
  go(figure, 8, {}, { speed: 0.5, each: () => (figure.group.position.y = slope(0, figure.group.position.z)), ground: slope });
  for (const name of ['spine', 'chest', 'tail2', 'tail4']) {
    const at = placeOf(figure, name);
    assert.ok(Math.abs(at.y - slope(at.x, at.z)) < 0.09, `${name} is on the slope`);
  }
  go(figure, 6, {}, { speed: 0.5, each: () => gone.push([placeOf(figure, 'hips'), placeOf(figure, 'tail3')]) });
  const tail = gone.at(-1)[1],
    near = Math.min(...gone.map(([hips]) => Math.hypot(hips.x - tail.x, hips.z - tail.z)));
  assert.ok(near < 0.06, `the tail is ${near} m off the way`);
});

test('a herd of them goes about: a dragon with its long neck, and a snake, which after a stride lies as it did', () => {
  const skins = createHerdSkins({ creatures: creatureHerd });
  for (const [kind, least, most] of [
    ['dragon', 1.5, 6],
    ['snake', 0.3, 2],
  ]) {
    const { levels } = herdArrays(skins.herdLook(kind).input, undefined, creatureHerd);
    for (const level of levels) {
      assert.ok(level.stride > least && level.stride < most, `${kind} goes ${level.stride} m in a stride`);
      assert.ok(level.table.data.every(Number.isFinite));
    }
    assert.ok(
      levels.every(level => level.color instanceof Uint8Array),
      `${kind} has its colours in bytes, or it is drawn white`,
    );
    // the lightest is of whole triangles and as large as the one before it, and no wing is spread on the ground
    const [wide, high, long] = extentOf(levels.at(-1)),
      before = extentOf(levels.at(-2));
    for (const [i, much] of [wide, high, long].entries())
      assert.ok(Math.abs(much - before[i]) < 0.15, `${kind}: ${much} m for ${before[i]}`);
    assert.ok(wide < 0.6 * long, `${kind} is ${wide} m wide and ${long} long`);
  }
});

test('a drake told nothing is the drake, and a breed of it is told by what differs', () => {
  assert.deepEqual(creatureAtOnce(creatureBuild('drake'), { level: 1 }), limbedAtOnce(DRAKE, { level: 1 }));
  const list = createKindList();
  defineKind(
    'creature',
    'marsh drake',
    { title: 'marsh drake', breed: { like: 'drake', neck: 1.4, span: 0.7, legs: 'hind', hide: { back: 0x334422 } } },
    { list },
  );
  const build = creatureBuild('marsh drake', { breed: { tail: 0.8 } }, list),
    reach = ({ joints }) => joints.poll[1] - joints.neck[1];
  assert.ok(Math.abs(reach(build) - 1.4 * reach(DRAKE)) < 1e-9);
  assert.equal(build.limbs.length, 1);
  assert.equal(build.hide.belly, DRAKE.hide.belly);
  assert.ok(build.trunk[0][1] > DRAKE.trunk[0][1]);
  assert.throws(() => creatureBuild('marsh drake', { breed: { nek: 2 } }, list), /Did you mean "neck"/);
});

test('a part cut from a beast has its own skin and no hole where it was cut', () => {
  const build = creatureBuild('dragon'),
    whole = creatureAtOnce(build, { level: 2 }),
    { skin } = cutPart(whole, limbedBones(build), 'headAndNeck');
  assert.ok(skin.index.length < whole.index.length / 1.5);
  assert.equal(skin.skinIndex.length / 4, skin.position.length / 3);
  // wherever an edge of the whole had a triangle on either side, the part's has one too
  const open = index => {
    const edges = new Map();
    for (let i = 0; i < index.length; i += 3)
      for (let k = 0; k < 3; k++) {
        const key = [index[i + k], index[i + ((k + 1) % 3)]]
          .map(c => [0, 1, 2].map(a => skin.position[3 * c + a].toFixed(6)).join())
          .sort()
          .join(' ');
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    return [...edges.values()].filter(n => n === 1).length;
  };
  assert.ok(open(skin.index) < 0.02 * skin.index.length);
  assert.throws(() => creaturePart('grazer', 'wing', {}, { level: 1 }), /has no wing/);
  assert.throws(() => creaturePart('dragon', 'heed', {}, { level: 1 }), /Did you mean "head"/);
});
