import test from 'node:test';
import assert from 'node:assert/strict';
import { coatOf } from '../geometry/animals/animal-horse-coat.js';
import { Vector3 } from 'three';
import { BONE } from '../motion/animals/quadruped-rig.js';
import { rigHorseAtOnce } from '../rendering/animals/animal-horse-figure.js';
import { horsePose } from '../motion/animals/animal-bearing.js';
import { createFigureMount, riderLean } from '../motion/people/figure-mount.js';
import { horseParts } from '../geometry/animals/animal-horse-body.js';
import { HORSE_BUILDS, WITHERS, horseBuild } from '../geometry/animals/horse-breeds.js';
import { headPlace, horseLandmarks } from '../geometry/animals/horse-landmarks.js';
import { soleOf } from './beast-lab.js';

test('a horse has a blaze, or a star and a snip, never a star or snip over a blaze; markings are stable per seed', () => {
  let stars = 0,
    snips = 0,
    blazes = 0;
  for (let seed = 0; seed < 60; seed++) {
    const a = coatOf(0x8a4a22, seed),
      b = coatOf(0x8a4a22, seed);
    assert.deepEqual(a.socks, b.socks);
    assert.equal(a.star, b.star);
    if (a.blaze) assert.equal(a.star + a.snip, 0);
    stars += a.star > 0;
    snips += a.snip > 0;
    blazes += a.blaze > 0;
  }
  assert.ok(stars > 5 && snips > 3 && blazes > 5, `a spread of markings: ${stars} ${snips} ${blazes}`);
  const plain = coatOf(0x8a4a22, false);
  assert.equal(plain.star + plain.snip + plain.blaze, 0);
});

test('a star and snip follow the forehead and muzzle on the rendered head', () => {
  const p = horseBuild('horse'),
    { along } = headPlace(horseLandmarks(p), p),
    K = WITHERS * p.size,
    on = [0, 0, 0];
  for (const detail of [0, 1, 2]) {
    const mesh = horseParts(0x552a13, { cloth: 0, tack: false, build: p, detail, marked: 11 });
    let star = false,
      snip = false;
    for (let i = 0; i < mesh.aTag.length; i++) {
      if (mesh.color[i * 3 + 2] < 55 || mesh.skinWeight[i * 4] < 128) continue;
      along(mesh.position[i * 3] / K, mesh.position[i * 3 + 1] / K, mesh.position[i * 3 + 2] / K, on);
      const bone = mesh.skinIndex[i * 4];
      if (Math.abs(on[0]) > 0.035 || on[1] < 0) continue;
      if (bone === BONE.head && on[2] > 0.08 && on[2] < 0.16) star = true;
      if ((bone === BONE.head || bone === BONE.lip) && on[2] > 0.32 && on[2] < 0.42) snip = true;
    }
    assert.ok(star, 'star at detail ' + detail);
    assert.ok(snip, 'snip at detail ' + detail);
  }
});

test('a rider changes skins on one skeleton and a column needs just one skin', () => {
  const H = rigHorseAtOnce(null, { hex: 0x654321 }),
    { mesh, rig } = H,
    { skeleton } = mesh,
    rider = { x: 0, y: 0, z: 0, yaw: 0, turn: NaN, hi: { visible: true } };
  rig.seed = rig.ph = 0;
  horsePose(H, 0, 0, 0, rider);
  for (const visible of [true, false, true]) {
    rider.hi.visible = visible;
    rider.z += 6 / 60;
    const phase = rig.ph;
    horsePose(H, 1 / 60, rider.z / 6, 6, rider);
    assert.equal(mesh.geometry, visible ? H.near : H.far);
    assert.equal(mesh.skeleton, skeleton);
    assert.ok(rig.ph > phase);
  }
  const column = rigHorseAtOnce(null, { hex: 0x654321, tack: true, build: 'horse', marked: false, detail: [1, 1] });
  assert.equal(column.near, column.far);
  // What a saddled riding horse may cost: far and middling, no more than the horse made of tubes before it; near, twice that one, for its hair,
  // and a tenth more for the nostrils, lips, ears and veins of its face.
  for (const [skin, ceiling] of [
    [H.far, 1900],
    [column.near, 8400],
    [H.near, 28200],
  ]) {
    const triangles = (skin.index ?? skin.attributes.position).count / 3;
    assert.ok(triangles <= ceiling, `${triangles} triangles exceed ${ceiling}`);
  }
});

for (const [gait, speed, beats] of [
  ['walk', 1.5, ['HL', 'FL', 'HR', 'FR']],
  ['trot', 3.2, ['FR+HL', 'FL+HR']],
  ['canter', 6, ['HL', 'FL+HR', 'FR']],
  ['gallop', 10, ['HL', 'HR', 'FL', 'FR']],
  ['fast gallop', 13, ['HL', 'HR', 'FL', 'FR']],
]) {
  test(gait + ' plants each hoof in order and carries the rider with the saddle', () => {
    const H = rigHorseAtOnce(null, { hex: 0x654321, tack: true, build: 'horse', marked: false, detail: [0, 0] }),
      { rig, mesh } = H,
      { rideMount } = createFigureMount(),
      rider = { x: 0, y: 0, z: 0, yaw: 0, turn: NaN, speed, mount: { H, y: H.seat } },
      names = ['FL', 'FR', 'HL', 'HR'],
      planted = Array(4).fill(null),
      strikes = [],
      rises = [];
    rig.seed = rig.ph = 0;
    let flight = false,
      distance = 0;
    for (let frame = 0; frame < 360; frame++) {
      const w = { lean: 0, twist: 0 },
        before = rig.ph;
      mesh.position.z = rider.z += speed / 60;
      mesh.updateMatrixWorld(true);
      rideMount(rider, w, 1 / 60, frame / 60);
      mesh.updateMatrixWorld(true);
      if (frame < 180) continue;
      assert.ok(Math.abs(w.bob - (rig.bones[BONE.root].position.y - rig.joints[BONE.root][1])) < 1e-6);
      assert.equal(w.lean, riderLean(rig.ph, rig.pitch, speed));
      rises.push(w.bob);
      distance += ((rig.ph - before + 1) % 1) * rig.stride;
      const landed = [];
      for (const [i, leg] of rig.legs.entries()) {
        if (leg.air) {
          planted[i] = null;
          continue;
        }
        const point = soleOf(rig, i);
        if (!planted[i]) {
          planted[i] = point;
          landed.push(names[i]);
        }
        assert.ok(
          Math.abs(point.y) < 0.016 && Math.hypot(point.x - planted[i].x, point.z - planted[i].z) < 0.005,
          names[i] + ' stays planted',
        );
      }
      if (frame > 180 && landed.length) strikes.push(landed.join('+'));
      if (planted.every(point => !point)) flight = true;
    }
    assert.ok(Math.abs(distance - 3 * speed) < 1e-5);
    assert.ok(Math.max(...rises) - Math.min(...rises) > 0.003);
    assert.equal(flight, gait !== 'walk');
    const first = strikes.indexOf(beats[0]);
    assert.ok(first >= 0);
    assert.deepEqual(strikes.slice(first, first + 2 * beats.length), [...beats, ...beats]);
  });
}

test('each build lowers its muzzle to grass level', () => {
  for (const build of Object.keys(HORSE_BUILDS)) {
    const H = rigHorseAtOnce(null, { hex: 0x654321, cloth: 0, tack: false, build, marked: false, detail: [1, 1] });
    H.graze = 1;
    H.rig.seed = 0;
    for (let frame = 0; frame < 300; frame++) horsePose(H, 1 / 60, frame / 60, 0);
    H.mesh.updateMatrixWorld(true);
    const { position, skinIndex } = H.near.attributes,
      point = new Vector3();
    let low = Infinity;
    for (let i = 0; i < position.count; i++) {
      if (skinIndex.getX(i) !== BONE.lip) continue;
      H.mesh.applyBoneTransform(i, point.fromBufferAttribute(position, i));
      low = Math.min(low, point.y);
    }
    assert.ok(Math.abs(low) < 0.025, build + ' muzzle at ' + low);
  }
});

test('a brown coat is never pink or wine-red, whatever brown it is told, and a grey keeps its own colour', () => {
  for (const told of [0x7a4638, 0x7a5044, 0x8a3038, 0x6a2a30]) {
    const [red, green, blue] = coatOf(told, false).body;
    assert.ok(red > green && blue < green * 0.75, `0x${told.toString(16)}: ${[red, green, blue].map(v => v.toFixed(3))}`);
    assert.ok(Math.log(green / blue) > 0.69 * Math.log(red / green), 'it takes more of the blue as it is redder');
  }
  const [red, green, blue] = coatOf(0x8e9296, false).body;
  assert.ok(red < green && green < blue, 'a blue-grey stays blue');
});
