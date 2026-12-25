import assert from 'node:assert/strict';
import test from 'node:test';
import { planDistrictFire, sampleDistrictFire } from '../runtime/towns/district-fire.js';

import { Color, Group, Texture } from 'three';
import { applyFireDamage, createDistrictFire, buildFireAftermath, createHouseKit, createUnitShapes, GeometryBuilder } from '../index.js';

const site = (x, extra) => ({ x, z: 0, ...extra });

test('wind, wet walls, gaps and disconnected neighbours constrain the front', () => {
  const sites = [
    site(0, { ignite: 1, links: [1, 2, 3, 4, 5] }),
    site(8, { links: [0] }),
    site(-8),
    site(8, { damp: 0.75 }),
    site(2, { damp: 1 }),
    site(200),
    site(1),
  ];
  const before = structuredClone(sites);
  const plan = planDistrictFire(sites, { wind: [0.5, 0] });
  assert.deepEqual(sites, before);
  assert.ok(plan[1].start < plan[2].start && plan[1].start < plan[3].start);
  assert.deepEqual(
    plan.slice(4).map(p => p.start),
    [Infinity, Infinity, Infinity],
  );
  assert.equal(plan[0].start, 1);
  assert.equal(planDistrictFire([site(1, { fuel: 0, ignite: 0 })])[0].start, Infinity);
});

test('earlier arrival travels through cycles and supersedes later sparks', () => {
  const plan = planDistrictFire([site(0, { ignite: 0, links: [1] }), site(5, { ignite: 20, links: [2] }), site(10, { links: [1] })]);
  assert.deepEqual(
    plan.map(p => p.start),
    [0, 3, 6],
  );
  assert.throws(() => planDistrictFire([site(1, { links: [1] })]), RangeError);
  assert.throws(() => planDistrictFire([site(1, { fuel: -1 })]), RangeError);
  assert.throws(() => planDistrictFire([], { speed: 0 }), RangeError);
});

test('seek, replay and direct entry agree across ignition, flash, collapse and cooling', () => {
  const [p] = structuredClone(planDistrictFire([site(1, { ignite: 5, fuel: 1.5 })]));
  const times = [0, p.start, 6, p.flash, p.collapse + 0.5, p.end, p.cold, 1000];
  const frames = times.map(t => sampleDistrictFire(p, t, {}));
  const out = {};
  for (let i = times.length - 1; i >= 0; i--) {
    assert.equal(sampleDistrictFire(p, times[i], out), out);
    assert.deepEqual(out, frames[i]);
  }
  assert.equal(frames[0].active, false);
  assert.ok(frames[2].smoke > 0 && frames[2].heat < 1);
  assert.equal(frames[3].flare, 1);
  assert.equal(frames[4].loss, 0.5);
  assert.ok(frames[5].smoke && frames[5].glow && !frames[5].heat);
  assert.deepEqual(frames[6], frames[7]);
  assert.ok(out.loss === 0 && !out.glass);
  assert.ok(frames[6].debris && frames[6].glass && !frames[6].active && !frames[6].glow);
});

test('independent failures and resistant shells', () => {
  const [a, b] = planDistrictFire([site(1, { fall: 2 }), site(2, { ignite: 0, strength: 2 })]);
  assert.equal(sampleDistrictFire(a, 2.5, {}).loss, 0.5);
  assert.equal(sampleDistrictFire(a, 3, {}).active, false);
  const spent = sampleDistrictFire(b, 100, {});
  assert.ok(spent.spent && !spent.debris && !spent.glass);
  const block = { standing: new Group(), tint: new Color(), after: new Group(), height: 8 };
  applyFireDamage(block, spent);
  assert.ok(block.standing.visible && !block.after.visible && block.tint.r < 0.5);
  const sites = [site(2, { ignite: 0, strength: 2, fall: 60 })];
  const fire = createDistrictFire({
    parent: new Group(),
    sites,
    plan: planDistrictFire(sites),
    apply: (_, state) => applyFireDamage(block, state),
  });
  fire.sample(100);
  assert.ok(!block.standing.visible && block.after.visible);
  fire.sample(50);
  assert.ok(block.standing.visible && !block.after.visible && block.tint.r < 0.5);
  assert.equal(fire.nextChange, 60);
  fire.sample(60.5);
  assert.equal(block.standing.position.y, -4);
  fire.sample(24);
  const shade = block.tint.r;
  fire.sample(23.99);
  assert.ok(Math.abs(block.tint.r - shade) < 0.001 && block.standing.visible);
  fire.sample(-1);
  assert.equal(block.tint.r, 1);
  assert.equal(block.standing.position.y, 0);
  fire.dispose();
});

test('district replays particles and pools, parks idle, keeps skyline through a local unload and releases its meshes', () => {
  const parent = new Group();
  const sites = Array.from({ length: 6 }, (_, i) => site(i * 8, { ignite: 3, fuel: 2 }));
  const plan = planDistrictFire(sites);
  let visits = 0;
  const noiseTexture = new Texture();
  noiseTexture.addEventListener('dispose', () => assert.fail('borrowed texture'));
  const fire = createDistrictFire({ parent, plan, sites, noiseTexture, maxPools: 2, apply: () => visits++ });
  const group = parent.children[0];
  const [flame, smoke, pools] = group.children;
  assert.equal(fire.sample(0), false);
  assert.equal(fire.nextChange, 3);
  fire.sample(1);
  assert.equal(visits, 6);
  const snapshot = () =>
    [flame, smoke].map(mesh =>
      Object.values(mesh.geometry.attributes).map(a => a.array.slice(0, a.itemSize * mesh.geometry.instanceCount)),
    );
  assert.equal(fire.sample(21), true);
  const peak = snapshot();
  assert.ok(flame.geometry.instanceCount > 6 && smoke.geometry.instanceCount > 6);
  assert.equal(pools.count, 2);
  for (let i = 0; i < 6; i++) fire.setResident(i, false);
  fire.sample(21);
  assert.equal(pools.count, 0);
  assert.deepEqual(snapshot(), peak);
  assert.equal(visits, 12);
  fire.setResident(0, true);
  fire.sample(100);
  assert.ok(!group.visible);
  assert.equal(fire.nextChange, Infinity);
  fire.sample(21);
  assert.deepEqual(snapshot(), peak);
  assert.equal(pools.count, 1);
  fire.sample(0);
  assert.equal(flame.geometry.instanceCount, 0);
  assert.equal(smoke.geometry.instanceCount, 0);
  let released = 0;
  for (const mesh of group.children) mesh.geometry.addEventListener('dispose', () => released++);
  fire.dispose();
  fire.dispose();
  assert.equal(released, 3);
  assert.equal(parent.children.length, 0);
});

test('fused runs and masonry stay on the same footprint without rewriting the original', () => {
  const spec = site(2, {
    y: 4,
    rot: 0,
    w: 6,
    d: 7,
    h: 6,
    seed: 12,
    col: [0.5, 0.4, 0.3],
    rc: [0.1, 0.1, 0.1],
    ignite: 1,
    fuel: 2,
    ruin: 1,
    form: 'gable',
    pitched: true,
    rise: 2,
  });
  const [parcel] = planDistrictFire([spec]);
  const houseKit = createHouseKit({ shapes: createUnitShapes() }),
    kit = houseKit.kitNew(),
    glass = new GeometryBuilder();
  const original = structuredClone(spec);
  const later = buildFireAftermath({ houseKit, kit, spec, parcel, glass });
  assert.deepEqual(spec, original);
  assert.ok(later.h < spec.h && kit.rubble.count > 0 && glass.count > 0);
  const shades = new Set();
  for (let i = 0; i < glass.count; i += 3) {
    assert.ok(glass.positions[i + 1] >= 4 && glass.positions[i + 1] < 4.1);
    assert.ok(glass.normals[i + 1] > 0, 'the upper faces catch the sky');
    shades.add(glass.colourBytes[i]);
  }
  assert.ok(shades.size > 4, 'fractures vary in tone');
  assert.equal(kit.stain.M.elements[14], 0, 'the ash left no offset on the next house');
});

test('local building states rewind the falling roof, exposed shell and glass', () => {
  const [p] = planDistrictFire([site(0, { ignite: 3, fuel: 1.5 })]);
  const block = { standing: new Group(), after: new Group(), glass: new Group(), height: 9 };
  const show = t => applyFireDamage(block, sampleDistrictFire(p, t, {}));
  show(p.cold);
  assert.ok(!block.standing.visible && block.after.visible && block.glass.visible);
  show(p.collapse + 0.5);
  assert.ok(block.standing.visible && block.after.visible && !block.glass.visible);
  assert.equal(block.standing.position.y, -4.5);
  show(0);
  assert.ok(block.standing.visible && !block.after.visible && !block.glass.visible);
  assert.ok(block.standing.position.y === 0 && block.standing.rotation.x === 0);
});
