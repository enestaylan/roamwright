import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { ANT_GAIT, ANT_LEGS, BEETLE_GAIT, BEETLE_LEGS, antBody, beetleBody } from '../geometry/animals/insect-body.js';
import { CRAB_GAIT, CRAB_LEGS, crabBody } from '../geometry/animals/crab-body.js';
import { HIDE, PUPIL, VEINS } from '../geometry/animals/hide-tags.js';
import { CATFISH, SHARK, SHOALER } from '../geometry/animals/fish-breeds.js';
import { fishAtOnce, fishJoints, smallFish } from '../geometry/animals/fish-body.js';
import { LIZARD_GAIT, LIZARD_LEGS, lizardBody } from '../geometry/animals/lizard-body.js';
import { SCORPION_GAIT, scorpionBody, scorpionLayout } from '../geometry/animals/scorpion.js';
import { SEALS, sealAtOnce } from '../geometry/animals/seal-body.js';
import { SNAKES, serpentBody } from '../geometry/animals/serpent-body.js';
import { SKIN_FLIERS, skinFlier } from '../geometry/animals/skin-flier.js';
import { speckBody } from '../geometry/animals/speck-body.js';
import { SPIDER_GAIT, SPIDER_LEGS, spiderBody } from '../geometry/animals/spider-body.js';
import { toadAtOnce, toadJoints } from '../geometry/animals/toad-body.js';
import { FLIERS } from '../geometry/animals/flier-rows.js';
import { FLIER_BODIES } from '../geometry/animals/winged-insects.js';
import { legAt } from '../motion/animals/crawler-legs.js';
import { SWIMS, beatsAt, swimFish, sweepAt } from '../motion/animals/fish-swim.js';
import { FLIGHTS, createInsectFlight } from '../motion/animals/insect-flight.js';
import { SerpentPath } from '../motion/animals/serpent-path.js';
import { createShoal } from '../motion/animals/shoal-swim.js';
import { createCrawlerMill, createCrawlerPack, createCrawlerStream, createWallCrawlers } from '../rendering/animals/crawler-pack.js';
import { hideStages } from '../rendering/materials/creature-hide.js';
import { wingsMotion } from '../rendering/bodies/crowd-motion.js';
import { createFishFigure } from '../rendering/animals/fish-figure.js';
import { createFishShoal } from '../rendering/animals/fish-shoal.js';
import { createInsectSwarm } from '../rendering/animals/insect-swarm.js';
import { createScorpionFigure } from '../rendering/animals/scorpion-figure.js';
import { createSerpentSwarm } from '../rendering/animals/serpent-crowd.js';
import { createThrownWater } from '../rendering/water/thrown-water.js';
import { createWalkerCrowd } from '../rendering/animals/walker-crowd.js';

const CRAWLER = { shell: 0x6a5134, plate: 0x7d6335, legs: 0x675237, seam: 0x453a2d },
  plain = () => new THREE.MeshBasicMaterial(),
  eye = new THREE.Vector3(),
  spider = { bodies: { near: spiderBody(), far: spiderBody({ far: true }) }, gait: SPIDER_GAIT, material: plain, eye, size: 0.1 };

const crowdBodies = {
  spider: o => spiderBody(o),
  beetle: o => beetleBody(o),
  ant: o => antBody(o),
  crab: o => crabBody(o),
  lizard: o => lizardBody(o),
  scorpion: ({ far = false } = {}) => scorpionBody(CRAWLER, far, true),
  ...FLIER_BODIES,
  ...Object.fromEntries(Object.keys(SKIN_FLIERS).map(kind => ['skin ' + kind, o => skinFlier(kind, o)])),
  ...Object.fromEntries(Object.entries(SNAKES).map(([kind, row]) => [kind, o => serpentBody(row, o)])),
  'small fish': ({ far = false } = {}) => smallFish(SHOALER, far),
};

function sound(parts, label) {
  for (const [name, values] of Object.entries(parts)) assert.ok(values.every(Number.isFinite), `${label}: ${name}`);
  const points = parts.position.length / 3;
  assert.equal(parts.aHide.length, points * 4, label);
  assert.ok(
    parts.index.every(i => i < points),
    label,
  );
}

test('every crowd body is whole at each detail, with a limb for every point, and its far skin is a small part of the near one', () => {
  for (const [kind, make] of Object.entries(crowdBodies)) {
    const near = make(),
      far = make({ far: true });
    for (const parts of [near, far]) {
      sound(parts, kind);
      assert.equal(parts.aLimb?.length ?? parts.position.length / 3, parts.position.length / 3, kind);
    }
    assert.ok(far.index.length * 2.5 < near.index.length, `${kind}: ${far.index.length / 3} against ${near.index.length / 3} triangles`);
  }
});

test('a speck keeps the outline of the body it is made from in under a hundred triangles', () => {
  for (const [kind, legs] of [
    ['spider', SPIDER_LEGS],
    ['beetle', BEETLE_LEGS],
    ['ant', ANT_LEGS],
    ['crab', CRAB_LEGS],
    ['fly'],
    ['moth'],
  ]) {
    const far = crowdBodies[kind]({ far: true }),
      speck = speckBody(far, legs),
      reach = (p, k) => Math.max(...p.position.filter((_, i) => i % 3 === k));
    sound(speck, kind);
    assert.ok(speck.index.length / 3 < 100, kind);
    for (const k of [0, 2]) assert.ok(Math.abs(reach(speck, k) - reach(far, k)) < 0.35 * reach(far, k), `${kind} ${k}`);
  }
});

test('proportions are those of the kind', () => {
  const box = ({ position }) => {
    const at = [0, 1, 2].map(k => position.filter((_, i) => i % 3 === k));
    return at.map(v => [v.reduce((a, b) => Math.min(a, b)), v.reduce((a, b) => Math.max(a, b))]);
  };
  // a great fish is one long from its snout to its tail's end
  for (const form of [CATFISH, SHARK]) {
    const [, , [tail, snout]] = box(fishAtOnce(form)[1]);
    assert.ok(Math.abs(snout - tail - 1) < 0.02, form.id);
  }
  // a wolf spider's legs span between two and three of its body's lengths; a snake is some twenty times as long as it is thick
  const [across] = box(spiderBody());
  assert.ok(across[1] - across[0] > 1.9 && across[1] - across[0] < 3);
  for (const row of Object.values(SNAKES)) {
    const [wide, , long] = box(serpentBody(row)),
      ratio = (long[1] - long[0]) / (wide[1] - wide[0]);
    assert.ok(ratio > 14 && ratio < 45, `${ratio}`);
  }
  // the outstretched wings of a butterfly are wider than it is long, those of a fly about twice its body
  assert.ok(box(FLIER_BODIES.butterfly())[0][1] > 1.1);
  const flyWing = box(FLIER_BODIES.fly())[0][1];
  assert.ok(flyWing > 0.8 && flyWing < 1.3);
  // both seals lie with their bellies on the ground
  for (const kind of Object.keys(SEALS)) assert.ok(Math.abs(box(sealAtOnce({ kind })[1])[1][0]) < 0.02, kind);
});

test('skins on a skeleton hang on bones it has, near and far', () => {
  for (const [label, skins, joints] of [
    ['catfish', fishAtOnce(CATFISH), fishJoints(CATFISH)],
    ['shark', fishAtOnce(SHARK), fishJoints(SHARK)],
    ['scorpion', [scorpionBody(CRAWLER, true), scorpionBody(CRAWLER)], scorpionLayout(CRAWLER).joints],
    ['toad', toadAtOnce(), toadJoints()],
  ])
    for (const skin of skins) {
      sound(skin, label);
      const most = Object.keys(joints).length;
      assert.ok(
        skin.skinIndex.every((bone, i) => !skin.skinWeight[i] || bone < most),
        label,
      );
      for (let i = 0; i < skin.skinWeight.length; i += 4)
        assert.ok(
          Math.abs(skin.skinWeight[i] + skin.skinWeight[i + 1] + skin.skinWeight[i + 2] + skin.skinWeight[i + 3] - 255) <= 2,
          label,
        );
    }
});

test('a standing foot stays where it was set down, its leg reaching it, and half the legs or more carry the body', () => {
  for (const [kind, legs, gait] of [
    ['spider', SPIDER_LEGS, SPIDER_GAIT],
    ['beetle', BEETLE_LEGS, BEETLE_GAIT],
    ['ant', ANT_LEGS, ANT_GAIT],
    ['crab', CRAB_LEGS, CRAB_GAIT],
    ['scorpion', scorpionLayout().legs, SCORPION_GAIT],
    ['lizard', LIZARD_LEGS, LIZARD_GAIT],
  ]) {
    const held = legs.map(() => null);
    let worst = 0;
    for (let i = 0; i <= 200; i++) {
      const strides = i / 100,
        gone = strides * gait.stride;
      let down = 0;
      legs.forEach((leg, k) => {
        const at = legAt(leg, gait, strides),
          foot = [at.toe[0], at.toe[1], at.toe[2] + gone];
        if (at.standing) {
          down++;
          if (held[k]) worst = Math.max(worst, Math.hypot(...foot.map((v, n) => v - held[k][n])));
          held[k] = foot;
        } else held[k] = null;
        assert.ok(at.short < 0.12, `${kind}: a leg falls ${at.short} short`);
        assert.ok(at.toe[1] >= -1e-9, `${kind}: a foot under the ground`);
      });
      assert.ok(down >= legs.length / 2, `${kind}: ${down} feet down`);
    }
    assert.ok(worst < 1e-9, `${kind}: a foot slides ${worst}`);
  }
});

test('walkers step by the way they go, whatever moves them, and stand when they stop', () => {
  const crowd = createWalkerCrowd({ ...spider, count: 1 }),
    size = 0.1;
  let z = 0;
  const go = (frames, speed, from) => {
    for (let i = 0; i < frames; i++) {
      z += speed / 60;
      crowd.begin(from + i / 60);
      crowd.place(0, 0, 0, z, 0, size);
      crowd.end();
    }
  };
  go(1, 0, 0);
  const [at] = crowd.stepping(0);
  go(30, 0.2, 0.1);
  const [then, up] = crowd.stepping(0),
    gone = 0.1 / (size * SPIDER_GAIT.stride);
  assert.ok(Math.abs(((then - at - gone + 10.5) % 1) - 0.5) < 1e-3, 'as many strides as the way is long');
  assert.ok(up > 0.9);
  go(60, 0, 1);
  assert.ok(crowd.stepping(0)[1] < 0.01, 'it stands');
  z += 40;
  go(1, 0, 3);
  assert.ok(crowd.stepping(0)[1] < 0.01, 'set down elsewhere, it did not walk there');
});

test('a crowd far from the origin keeps its shape: its animals are put down from the eye, not from the origin', () => {
  const far = [38000.123, 12.345, -21000.678],
    eye = new THREE.Vector3(far[0] + 1.5, far[1] + 1, far[2] - 2),
    crowd = createWalkerCrowd({ ...spider, count: 1, eye }),
    m = new THREE.Matrix4();
  for (const step of [0, 90]) {
    // the eye goes on and the animal with it: the meshes follow
    eye.x += step;
    crowd.begin(step);
    crowd.place(0, far[0] + step, far[1], far[2], 0.4, 0.1);
    crowd.end();
    const mesh = crowd.mesh.children.find(o => o.count);
    mesh.getMatrixAt(0, m);
    assert.ok(Math.hypot(...m.elements.slice(12, 15)) < 40, 'near its mesh, where a 32-bit number is fine');
    const at = new THREE.Vector3().setFromMatrixPosition(m).applyMatrix4(mesh.matrixWorld);
    assert.ok(at.distanceTo(new THREE.Vector3(far[0] + step, far[1], far[2])) < 1e-5, 'and where it was put');
  }
});

test('packs, streams, mills and wall crawlers put their animals on the ground they are given', () => {
  const ground = (x, z) => 1 + 0.1 * x - 0.05 * z,
    pack = createCrawlerPack({ ...spider, size: 1, ground }),
    stream = createCrawlerStream({ ...spider, count: 40, spread: 0.3, climbing: 0 }),
    mill = createCrawlerMill({ ...spider, count: 25, pace: 0.2, seed: 7 }),
    walls = createWallCrawlers({ ...spider, count: 6, x0: -4, x1: 4, y0: 0, height: 3, halfWidth: 1.2, sides: [1] });
  pack.position.set(4, 1.4, 2);
  for (let i = 0; i < 4; i++) {
    pack.position.x += 0.05;
    pack.userData.tick(1 / 60);
    stream.flow(i / 60, 3, 2, 0.4, ground);
    mill.update(i / 60, 0, 0, 2, ground);
    walls.crawl(i / 60);
  }
  const m = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    each = (object, see) => {
      object.updateMatrixWorld(true);
      let count = 0;
      object.traverse(mesh => {
        for (let i = 0; mesh.isInstancedMesh && i < mesh.count; i++, count++) {
          mesh.getMatrixAt(i, m);
          see(at.setFromMatrixPosition(m).applyMatrix4(mesh.matrixWorld));
        }
      });
      return count;
    },
    level = p => assert.ok(Math.abs(p.y - ground(p.x, p.z)) < 1e-3);
  assert.equal(each(pack, level), 7);
  assert.equal(each(stream.mesh, level), 40);
  assert.equal(each(mill.mesh, level), 25);
  assert.equal(
    each(walls.mesh, p => assert.ok(Math.abs(p.z - 1.192) < 1e-3)),
    6,
  );
});

test('a snake passes where its head has passed', () => {
  const path = new SerpentPath({ x: 0, z: 0, length: 1.2 }),
    track = [];
  for (let i = 0; i < 400; i++) {
    path.crawl(0.01, 0.4 * Math.sin(i * 0.01));
    track.push([path.x, path.z]);
  }
  for (let back = 0.1; back < 1; back += 0.1) {
    const [, x, z] = path.behind(back),
      off = Math.min(...track.map(p => Math.hypot(p[0] - x, p[1] - z)));
    assert.ok(off < 0.012, `${back} of its length back it lies ${off} m off its path`);
  }
});

test('a swarm of snakes stays with the place it follows', () => {
  const swarm = createSerpentSwarm({ bodies: { near: serpentBody(SNAKES.viper) }, material: plain, count: 8, eye, length: 0.9, spread: 2 });
  let x = 0;
  for (let i = 0; i < 600; i++) swarm.flow(i / 60, (x += 0.3 / 60), 0, 0, () => 0);
  for (let i = 0; i < 8; i++) assert.ok(Math.hypot(swarm.path(i).x - x, swarm.path(i).z) < 4.5);
});

test('a fish swims by a wave that grows toward its tail, beats faster the faster it goes, and gapes as it feeds', () => {
  for (const swim of Object.values(SWIMS)) {
    assert.ok(sweepAt(swim, 1) > 2 * sweepAt(swim, 0.3));
    assert.ok(beatsAt(swim, 3, 0.2) > beatsAt(swim, 1, 0.2));
    assert.ok(beatsAt(swim, 0, 0.2) > beatsAt(swim, 0, 7), 'a great fish that hangs in the water sculls more slowly');
  }
  const f = createFishFigure({ form: SHARK, long: 3 }, plain());
  let least = 0,
    most = 0;
  for (let i = 0; i < 400; i++) {
    swimFish(f.rig, 1 / 60, 0.6, 0, i > 200 ? 1 : 0);
    const last = f.rig.spine.at(-1).rotation.y;
    least = Math.min(least, last);
    most = Math.max(most, last);
  }
  assert.ok(most > 0.02 && least < -0.02);
  assert.ok(f.rig.jaw.rotation.x > 0.05);
  assert.equal(f.hi.skeleton, f.lo.skeleton);
});

test('a shoal turns as one, and no two of it ever come within a length of each other', () => {
  const shoal = createShoal({ count: 60, length: 0.2 }),
    path = (t, out) => {
      out[0] = 3 * Math.sin(t * 0.6);
      out[1] = 0.3 * Math.sin(t * 0.4);
      out[2] = 3 * Math.sin(t * 1.2);
    };
  for (let t = 0; t < 12; t += 0.4) {
    const all = Array.from({ length: 60 }, (_, i) => ({ ...shoal.fish(i, t, path, 1.5) }));
    for (let i = 0; i < all.length; i++)
      for (let j = 0; j < i; j++) assert.ok(Math.hypot(all[i].x - all[j].x, all[i].y - all[j].y, all[i].z - all[j].z) > 0.2);
    const heading = all.reduce((sum, f) => [sum[0] + Math.sin(f.yaw), sum[1] + Math.cos(f.yaw)], [0, 0]);
    assert.ok(Math.hypot(...heading) / 60 > 0.8, 'they face about one way');
  }
  const drawn = createFishShoal({ count: 12, length: 0.2, speed: 1, material: plain, eye, path });
  drawn.update(1);
  assert.equal(
    drawn.mesh.children.reduce((sum, mesh) => sum + mesh.count, 0),
    12,
  );
});

test('insects in every manner stay by their places, fly without a jump and are the same from the same seed', () => {
  const anchors = [0, 5, 0, 20, 8, 4];
  for (const manner of Object.keys(FLIGHTS)) {
    const make = () => createInsectFlight({ count: 12, manner, anchors, spread: 2, seed: 7, beat: FLIERS.moth.beat, size: 0.03 }),
      a = make(),
      b = make();
    for (let i = 0; i < 12; i++) {
      let last = null;
      for (let t = 0; t < 12; t += 1 / 30) {
        const f = { ...a.fly(i, t, 0) };
        assert.ok(
          Object.values(f).every(v => typeof v !== 'number' || Number.isFinite(v)),
          manner,
        );
        assert.ok(Math.min(Math.hypot(f.x, f.z), Math.hypot(f.x - 20, f.z - 4)) < 6, `${manner}: one strayed`);
        if (last) assert.ok(Math.hypot(f.x - last.x, f.y - last.y, f.z - last.z) * 30 < 16, `${manner}: a jump`);
        last = f;
      }
      assert.deepEqual({ ...b.fly(i, 11, 0) }, { ...a.fly(i, 11, 0) }, manner);
    }
  }
});

test('a swarm draws nothing until its skins come, then near and far ones by the eye, and lets its hide go with its meshes', async () => {
  let gone = 0;
  const near = FLIER_BODIES.fly(),
    far = FLIER_BODIES.fly({ far: true }),
    material = () => Object.assign(plain(), { dispose: () => gone++ }),
    swarm = createInsectSwarm({
      bodies: Promise.resolve({ near, far, speck: speckBody(far) }),
      beat: FLIERS.fly.beat,
      material,
      count: 30,
      manner: 'cloud',
      anchors: [0, 1, 0, 0, 1, 4, 0, 1, 60],
      size: 0.015,
      eye,
    });
  swarm.update(0);
  assert.equal(swarm.mesh.children.length, 0);
  swarm.mesh.layers.set(3);
  await Promise.resolve();
  await Promise.resolve();
  swarm.update(1);
  assert.deepEqual(
    swarm.mesh.children.map(mesh => mesh.count > 0),
    [true, true, true],
  );
  assert.equal(
    swarm.mesh.children.reduce((sum, mesh) => sum + mesh.count, 0),
    30,
  );
  assert.ok(swarm.mesh.children.every(mesh => mesh.layers.mask === swarm.mesh.layers.mask));
  swarm.mesh.children[0].dispose();
  swarm.dispose();
  assert.equal(gone, 1);
});

test('a scorpion walks on alternating feet, and threatens with both claws and its sting', () => {
  const f = createScorpionFigure({ ...CRAWLER, length: 0.1 }, plain());
  for (let i = 0; i < 18; i++) f.step(1 / 60, 0.006, 1);
  assert.ok(f.bones.legL0.quaternion.angleTo(f.bones.legR0.quaternion) > 0.05);
  assert.ok(f.bones.tail1.rotation.x > 0.15);
  assert.ok(f.bones.palpL.rotation.y * f.bones.palpR.rotation.y < 0);
});

test('thrown water rises, falls back to where it left and is then not drawn', () => {
  const water = createThrownWater({ count: 20 }),
    m = new THREE.Matrix4();
  water.throwUp({ x: 1, y: 2, z: 3, count: 12, up: 2, out: 0.5, time: 5 });
  water.update(5.05);
  assert.equal(water.mesh.count, 12);
  for (let i = 0; i < 12; i++) {
    water.mesh.getMatrixAt(i, m);
    assert.ok(m.elements[13] > 2 && m.elements[13] < 2.3);
  }
  water.update(5.6);
  assert.equal(water.mesh.count, 0);
});

test('skin wings close at the shoulder with thin bays; eyes, hides, wings and toes carry their detail', () => {
  for (const kind of ['bat', 'lizard']) {
    const parts = skinFlier(kind);
    let anchored = 0,
      thin = 0;
    for (let i = 0; i < parts.aLimb.length; i++) {
      if (Math.round(parts.aHide[i * 4 + 2]) !== HIDE.wing) continue;
      if (parts.aLimb[i] === 0 && Math.abs(parts.position[i * 3]) < 0.05) anchored++;
      if (parts.aHide[i * 4 + 3] > 0.7) thin++;
    }
    assert.ok(anchored >= 10, `${kind}: wing shoulder seam anchored inside torso`);
    assert.ok(thin >= 50, `${kind}: thin backlit bays`);
  }
  // bat, seal and walrus use socketEye corneal eyes; seal and walrus carry both dry and wet hide
  for (const [label, parts] of [
    ['bat', skinFlier('bat')],
    ['seal', sealAtOnce({ kind: 'seal' })[1]],
    ['walrus', sealAtOnce({ kind: 'walrus', tusks: 0.13 })[1]],
  ]) {
    let cornea = 0,
      dry = 0,
      wet = 0;
    for (let i = 0; i < parts.aHide.length; i += 4) {
      const k = Math.round(parts.aHide[i + 2]),
        w = parts.aHide[i + 3];
      if (k === HIDE.eye && Math.round(w) === PUPIL.cornea) cornea++;
      if ((k === HIDE.fuzz || k === HIDE.folds) && w < 0.2) dry++;
      if ((k === HIDE.fuzz || k === HIDE.folds) && w > 0.7) wet++;
    }
    assert.ok(cornea >= 80, `${label}: lidded corneal eye`);
    if (label !== 'bat') assert.ok(dry > 200 && wet > 200, `${label}: both dry and wet hide`);
  }
  // dragonfly wings carry the fine net, clear cells and a solid pterostigma
  const df = FLIER_BODIES.dragonfly();
  let clear = 0,
    stigma = 0;
  for (let i = 0; i < df.aHide.length; i += 4) {
    if (Math.round(df.aHide[i + 2]) !== HIDE.wing) continue;
    assert.equal(Math.floor(df.aHide[i + 1] * 0.5 + 0.01), VEINS.net);
    if (df.aHide[i + 3] < 0.1) clear++;
    if (df.aHide[i + 3] > 0.9) stigma++;
  }
  assert.ok(clear > 200 && stigma >= 8, 'dragonfly net, clear membrane and dark pterostigma');
  // butterfly forewing has broad white-like chord
  const bf = FLIER_BODIES.butterfly();
  let foreMinZ = Infinity,
    foreMaxZ = -Infinity;
  for (let i = 0; i < bf.aLimb.length; i++)
    if (bf.aLimb[i] === -1) {
      foreMinZ = Math.min(foreMinZ, bf.position[i * 3 + 2]);
      foreMaxZ = Math.max(foreMaxZ, bf.position[i * 3 + 2]);
    }
  assert.ok(foreMaxZ - foreMinZ > 0.65, `butterfly forewing chord ${foreMaxZ - foreMinZ}`);
  // wingsMotion's thin hide stage always injects the wing branch directly (surviving GLSL compaction) with clear-wing specular damping and backlit translucency
  const thinFinish = hideStages(wingsMotion(FLIERS.dragonfly.beat)).finish(
    '#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <metalnessmap_fragment>\n#include <lights_physical_fragment>\n#include <opaque_fragment>',
  );
  assert.ok(thinFinish.includes(`abs(vHideKind - ${HIDE.wing.toFixed(4)}) < 0.5`), 'thin hide includes wing shader branch');
  assert.ok(thinFinish.includes('material.specularF90'), 'clear wing tames grazing F90 specular');
  assert.ok(thinFinish.includes('gHideThin'), 'thin skin wing transmits backlight');
});
