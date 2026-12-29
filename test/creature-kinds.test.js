/** Creatures of parts (geometry/animals/): what a world tells with `defineKind` stands, walks, grazes and goes in a herd. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import '../examples/small-world-creatures.js';
import { creatureAtOnce, creatureBuild } from '../geometry/animals/creature-kinds.js';
import { head, leg, neck, trunk } from '../geometry/animals/creature-parts.js';
import { tail } from '../geometry/animals/creature-tail.js';
import { hide } from '../geometry/animals/creature-wear.js';
import { limbedAtOnce } from '../geometry/animals/limbed-body.js';
import { PROWLER } from '../geometry/animals/limbed-builds.js';
import { BONE } from '../motion/animals/quadruped-rig.js';
import { herdArrays } from '../rendering/animals/animal-herd-cast.js';
import { createCreature } from '../rendering/animals/creature-figure.js';
import { createPool } from '../runtime/workers/pool.js';
import { creatureHerd } from '../rendering/animals/creature-herd-cast.js';
import { createHerdSkins } from '../rendering/animals/crowd-herd.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';

const FEET = { moorox: 6, grazer: 4 },
  DT = 1 / 60,
  finite = array => array.every(Number.isFinite),
  footBones = ({ bones }) => Object.keys(bones).filter(name => /Digits[LR]$/.test(name));

test('a beast of any count of legs sets every foot down where it stands, and none slides while it bears', async () => {
  for (const [kind, count] of Object.entries(FEET)) {
    const beast = await createCreature(kind),
      feet = footBones(beast),
      at = name => beast.bones[name].matrixWorld.elements.slice(13, 15);
    assert.equal(feet.length, count, kind);
    for (let i = 0; i < 60; i++) beast.move(DT);
    beast.group.updateMatrixWorld(true);
    const rest = feet.map(name => at(name)[0]),
      tracks = feet.map(() => []);
    for (let i = 0; i < 400; i++) {
      beast.group.position.z += 1.1 * DT;
      beast.move(DT);
      if (i < 200) continue;
      beast.group.updateMatrixWorld(true);
      feet.forEach((name, k) => tracks[k].push(at(name)));
    }
    tracks.forEach((track, k) => {
      const heights = track.map(([y]) => y),
        still = track.filter(([y, z], i) => i && y < rest[k] + 0.02 && Math.abs(z - track[i - 1][1]) < 0.25 * 1.1 * DT);
      assert.ok(Math.abs(Math.min(...heights) - rest[k]) < 0.02, `${kind} ${feet[k]} comes down to where it stands`);
      assert.ok(Math.max(...heights) > rest[k] + 0.05, `${kind} ${feet[k]} is lifted`);
      assert.ok(still.length > 0.3 * track.length, `${kind} ${feet[k]} bears, still, for ${still.length} of ${track.length}`);
    });
  }
});

test('a beast of many legs sets no foot down past the one before it', async () => {
  const beast = await createCreature('moorox'),
    ahead = side => ['hind', 'middle', 'fore'].map(name => beast.bones[name + 'Digits' + side].matrixWorld.elements[14]);
  for (let i = 0; i < 60; i++) beast.move(DT);
  for (let i = 0; i < 400; i++) {
    beast.group.position.z += 1.1 * DT; // from standing: its first strides too
    beast.move(DT);
    beast.group.updateMatrixWorld(true);
    for (const side of ['L', 'R']) {
      const [hind, middle, fore] = ahead(side);
      assert.ok(middle - hind > 0.05 && fore - middle > 0.05, `${side} at step ${i}: ${hind}, ${middle}, ${fore}`);
    }
  }
});

test('clawed feet that stand close share no skin: a step would draw it out between them', async () => {
  const list = createKindList();
  defineKind(
    'creature',
    'strider',
    {
      title: 'strider',
      recipe: {
        trunk: { part: trunk, high: 1.6, pairs: 1, long: 1.1, falls: 0 },
        neck: { part: neck, on: 'trunk.neck', up: 0.9 },
        head: { part: head, on: 'neck.poll', long: 0.4 },
        legs: { part: leg, on: 'trunk.hips', foot: 'claw' },
        hide: { part: hide },
      },
    },
    { list },
  );
  const skin = (await createCreature('strider', { kinds: list })).hi.geometry.attributes.position.array;
  let inmost = Infinity;
  for (let i = 0; i < skin.length; i += 3) if (skin[i + 1] < 0.12) inmost = Math.min(inmost, Math.abs(skin[i]));
  assert.ok(inmost > 0.004, `${inmost} from the middle`);
});

test('told to graze, it brings its mouth to the grass, and lifts it again', async () => {
  const beast = await createCreature('moorox'),
    jaw = () => (beast.group.updateMatrixWorld(true), beast.bones.jaw.matrixWorld.elements[13]),
    after = act => {
      for (let i = 0; i < 300; i++) beast.move(DT, act);
      return jaw();
    },
    stood = after({});
  assert.ok(after({ graze: true }) < 0.45 * stood);
  assert.ok(Math.abs(after({}) - stood) < 0.05 * stood);
});

test('a new breed of dog is its numbers over another breed', async () => {
  const [mine, other] = await Promise.all(['moorhound', 'hound'].map(kind => createCreature(kind)));
  assert.equal(mine.height, 1.25 * 0.72);
  assert.notDeepEqual(mine.hi.geometry.attributes.position.array, other.hi.geometry.attributes.position.array);
  for (let i = 0; i < 60; i++) {
    mine.group.position.z += DT;
    mine.move(DT);
  }
  mine.group.updateMatrixWorld(true);
  mine.group.traverse(({ matrixWorld }) => assert.ok(finite(matrixWorld.elements)));
  const list = createKindList();
  defineKind('creature', 'pug', { title: 'pug', breed: { like: 'houn' } }, { list });
  await assert.rejects(createCreature('pug', { kinds: list }), /no breed "houn"\. Did you mean "hound"/);
});

test('a horse and a cow are kinds like any other: they walk, graze, lie down, watch, fall and get up', async () => {
  for (const [kind, high] of [
    ['horse', 1.5],
    ['ox', 1.4],
  ]) {
    const beast = await createCreature(kind),
      { bones } = beast.rig,
      at = bone => bones[bone].getWorldPosition(new THREE.Vector3()),
      after = (seconds, act, ahead = 0) => {
        for (let i = 0; i < seconds / DT; i++) {
          beast.group.position.z += ahead * DT;
          beast.move(DT, act);
        }
        beast.group.updateMatrixWorld(true);
        beast.group.traverse(({ matrixWorld }) => assert.ok(finite(matrixWorld.elements), kind));
        return { muzzle: at(BONE.head), chest: at(BONE.chest) };
      },
      stood = after(2, {});
    assert.ok(Math.abs(beast.height / 1.25 - high) < 0.12, `${kind}: ${beast.height}`);
    after(3, {}, 1.4);
    assert.ok(beast.rig.moving, `${kind} walks`);
    assert.ok(after(3, { graze: true }).muzzle.y < 0.6 * stood.muzzle.y, `${kind} grazes`);
    const watched = after(3, { watch: { x: beast.group.position.x + 5, y: 1, z: beast.group.position.z + 3 } });
    assert.ok(watched.muzzle.x > 0.1, `${kind} looks to its left: ${watched.muzzle.x}`);
    assert.ok(after(4, { rest: true }).chest.y < 0.7 * stood.chest.y, `${kind} lies down`);
    assert.ok(Math.abs(after(4, {}).chest.y - stood.chest.y) < 0.05, `${kind} gets up`);
    assert.ok(after(5, { dead: true }).chest.y < 0.6 * stood.chest.y, `${kind} falls`);
    assert.ok(Math.abs(after(6, {}).chest.y - stood.chest.y) < 0.05, `${kind} stands again`);
  }
});

test('a world tells a horse and a cow of its own, and either goes in a herd without the caster of creatures', async () => {
  const list = createKindList();
  defineKind(
    'creature',
    'fen pony',
    { title: 'Fen pony', breed: { like: 'horse', girth: 1.1, mane: 1.5 }, high: 1.2, coat: { color: 0x8a6a48 } },
    { list },
  );
  defineKind('creature', 'fen cow', { title: 'Fen cow', breed: { like: 'cow', dewlap: 0.4 } }, { list });
  defineKind('creature', 'small fen pony', { title: 'Small fen pony', breed: { like: 'fen pony' }, high: 1.05 }, { list });
  assert.equal((await createCreature('small fen pony', { kinds: list })).height, 1.25 * 1.05);
  await assert.rejects(createCreature('fen pony', { kinds: list, told: { saddle: {} } }), /told no "saddle"/);
  await assert.rejects(createCreature('fen pony', { kinds: list, told: { breed: { gurth: 2 } } }), /no "gurth"\. Did you mean "girth"/);
  const animals = { kinds: list },
    skins = createHerdSkins({ animals });
  for (const kind of ['fen pony', 'fen cow', 'horse', 'goat']) {
    const look = skins.herdLook(kind),
      { levels } = herdArrays(look.input, animals);
    assert.ok(levels.at(-1).stride > 0.3 && look.coats.rows.length > 1, kind);
  }
});

test('both go in a herd, near and far, and walk there', () => {
  const skins = createHerdSkins({ creatures: creatureHerd });
  for (const kind of ['moorox', 'moorhound']) {
    const { levels } = herdArrays(skins.herdLook(kind).input, undefined, creatureHerd),
      points = levels.map(level => level.color.length / 3);
    assert.ok(points[0] > points[1] && points[1] > points[2], `${kind}: ${points}`);
    for (const level of levels) assert.ok(level.stride > 0.5 && level.stride < 3, `${kind} goes ${level.stride} m in a stride`);
  }
});

test('a world’s workers cast any herd by the job it is told', async () => {
  const pool = createPool({}),
    skins = createHerdSkins({ run: (job, input) => pool.run(job, input) });
  pool.doOnPage({ 'herd poses': () => import('../rendering/animals/creature-herd-cast.js') });
  for (const kind of ['moorhound', 'goat']) {
    const look = skins.herdLook(kind);
    skins.orderHerd(look);
    await skins.herdsCast();
    assert.ok(skins.herdPoses(look)?.length > 0, kind);
  }
});

test('the page casts a herd of a kind by the caster it is handed, and says which when it has none', async () => {
  const skins = createHerdSkins({ creatures: creatureHerd }),
    look = skins.herdLook('moorox');
  skins.orderHerd(look);
  await skins.herdsCast();
  assert.ok(skins.herdPoses(look).length > 0);
  assert.throws(() => createHerdSkins().herdLook('moorox'), /herd of "moorox" cast on the page needs .*creatureHerd/);
});

test('a herd of a kind that one world alone was told is cast from that world’s list, and is unknown to another', () => {
  const kinds = createKindList();
  defineKind('creature', 'dune hound', { title: 'Dune hound', breed: { like: 'hound' }, high: 0.9 }, { list: kinds });
  const input = createHerdSkins({ animals: { kinds }, creatures: creatureHerd }).herdLook('dune hound').input;
  assert.ok(herdArrays(input, { kinds }, creatureHerd).levels.length > 0);
  assert.throws(() => herdArrays(input, undefined, creatureHerd), /no creature "dune hound"/i);
});

test('a row that says only how a film or a street sees a beast leaves its body to the breed of that name', () => {
  const list = createKindList(),
    herdOf = kinds => createHerdSkins({ animals: { kinds }, creatures: creatureHerd }).herdLook('cow').input;
  defineKind('creature', 'cow', { title: 'Cow', high: 1.75, legged: true }, { list });
  assert.deepEqual(herdOf(list), herdOf(createKindList()));
});

test('a bare hide goes by the same parts, and in a herd in its own colours', () => {
  const recipe = {
    trunk: { part: trunk, high: 1.1 },
    neck: { part: neck, on: 'trunk.neck' },
    head: { part: head, on: 'neck.poll' },
    hindLegs: { part: leg, on: 'trunk.hips', foot: 'claw' },
    foreLegs: { part: leg, on: 'trunk.shoulders', foot: 'claw' },
    tail: { part: tail, on: 'trunk.dock', long: 1.6, thick: 0.22 },
    hide: { part: hide, back: 0x47503a },
  };
  defineKind('creature', 'test runner', { title: 'runner', recipe });
  const skin = creatureAtOnce(creatureBuild('test runner'), { level: 1 });
  assert.ok(skin.aHide && finite(skin.position));
  const [near] = herdArrays(createHerdSkins({ creatures: creatureHerd }).herdLook('test runner').input, undefined, creatureHerd).levels;
  assert.equal(near.aTag.length, near.color.length / 3);
});

test('a body told whole is the one its numbers make, in the hide it is told', () => {
  assert.deepEqual(creatureAtOnce(creatureBuild('prowler'), { level: 1 }), limbedAtOnce(PROWLER, { level: 1 }));
  const green = creatureAtOnce(creatureBuild('prowler', { hide: { back: 0x226622, eye: undefined } }), { level: 1 });
  assert.deepEqual(green, limbedAtOnce(PROWLER, { level: 1, colours: { back: 0x226622 } }));
  assert.throws(() => creatureBuild('prowler', { trunk: { high: 2 } }), /takes no "trunk"/);
});

test('what a creature is told wrong is refused with the nearest right word', async () => {
  await assert.rejects(createCreature('grazr'), /There is no creature "grazr"\. Did you mean "grazer"/);
  assert.throws(() => creatureBuild('grazer', { trunck: { high: 2 } }), /trunk/);
  assert.throws(() => creatureBuild('grazer', { foreLegs: { foot: 'wheel' } }), /ends in no "wheel"/);
});
