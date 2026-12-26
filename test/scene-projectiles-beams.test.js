import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { TOOLS } from '../geometry/props/tool-kinds.js';
import { mulberry32 } from '../math/numbers/random.js';
import { buildArrowGeometry, buildKnifeGeometry, buildQuarrelGeometry } from '../geometry/props/projectile-shapes.js';
import { createProjectilePool } from '../rendering/films/scene-projectiles.js';
import { DEFAULT_BEAM_COLORS, DEFAULT_BEAM_STYLES } from '../rendering/films/beam-styles.js';
import { createEnergyBeams } from '../rendering/films/scene-beams.js';

function makeActor(id, x, z, item = 'bow', extra = {}) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  const chest = new THREE.Object3D();
  chest.position.set(0, 1.2, 0);
  const handR = new THREE.Object3D();
  handR.position.set(-0.2, 1.1, 0.25);
  const handL = new THREE.Object3D();
  handL.position.set(0.2, 1.1, 0.25);
  group.add(chest, handR, handL);
  group.updateMatrixWorld(true);
  return {
    id,
    kind: 'human',
    x,
    y: 0,
    z,
    height: 1.8,
    active: true,
    pose: 'idle',
    group,
    chest,
    handR,
    handL,
    def: { look: { item }, role: '' },
    hold: TOOLS[item].hold,
    ...extra,
  };
}

test('projectile shapes build non-empty vertex-coloured geometries', () => {
  for (const geo of [buildArrowGeometry(), buildQuarrelGeometry(), buildKnifeGeometry()]) {
    assert.ok(geo instanceof THREE.BufferGeometry);
    assert.ok(geo.attributes.position.count > 30);
    assert.ok(geo.attributes.color.count === geo.attributes.position.count);
    geo.dispose();
  }
});

test('projectile pool launches, flies, lodges on targets and clears cleanly', () => {
  const scene = new THREE.Scene();
  const shooter = makeActor('archer', 0, 0, 'bow');
  const target = makeActor('target', 12, 0, 'sword');
  const actors = { archer: shooter, target };
  let bodyHits = 0,
    groundHits = 0;

  const pool = createProjectilePool({
    scene,
    actors,
    onBodyHit: () => bodyHits++,
    onGroundHit: () => groundHits++,
  });

  assert.equal(pool.routeShortBeam('archer', 'target', 0.3), true);
  assert.equal(pool.routeShortBeam('archer', 'target', 1.4), false);
  assert.equal(pool.launch('quarrel', [0, 1.5, 0], [10, 0, 2], 0.25), true);

  for (let i = 0; i < 15; i++) pool.update(0.04);
  assert.equal(bodyHits, 1);
  assert.equal(groundHits, 1);
  assert.equal(pool.pools.arrow.mesh.count, 2);
  assert.equal(pool.pools.quarrel.mesh.count, 2);

  pool.clear();
  assert.equal(pool.pools.arrow.mesh.count, 1);
  pool.dispose();
});

test('energy beams gather, stream, meet rival beams and boost bloom', () => {
  const scene = new THREE.Scene();
  const a = makeActor('a', 0, 0, 'staff', { pose: 'cast' });
  const b = makeActor('b', 16, 0, 'staff', { pose: 'cast' });
  const actors = { a, b };
  const rng = mulberry32(13);
  const landed = [];
  let maxBoost = 0;

  assert.ok(DEFAULT_BEAM_STYLES.fire.flame);
  assert.equal(DEFAULT_BEAM_COLORS.fire.length, 3);

  const beams = createEnergyBeams({
    scene,
    actors,
    random: () => rng(),
    onLand: (kind, _to, _sc, met) => landed.push([kind, met]),
    onBloomBoost: boost => {
      if (boost > maxBoost) maxBoost = boost;
    },
  });

  beams.start('fire', 'a', 'b', 1.2);
  beams.start('violet', 'b', 'a', 1.2);
  for (let i = 0; i < 40; i++) beams.update(0.05);

  assert.ok(
    landed.some(([, met]) => met),
    'opposing beams should meet between their casters',
  );
  assert.ok(maxBoost > 10, 'active bright beams should raise bloom boost');
  assert.equal(beams.beams.length, 0, 'expired beams should be released');
  beams.dispose();
});
