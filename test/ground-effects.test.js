import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Matrix4, MeshBasicMaterial, Scene, Vector3 } from 'three';
import { createNoise } from '../math/numbers/noise.js';
import { createFirePools } from '../rendering/light/fire-pools.js';
import { FLAME_KINDS, createFlameSources } from '../rendering/light/flame-sources.js';
import { GROUND_MARKS, createGroundMarks } from '../rendering/land/ground-marks.js';
import { BURST_GLOWS, BURST_SPEEDS, createParticleBursts } from '../rendering/effects/particle-bursts.js';
import { createSmokeShadows } from '../rendering/effects/smoke-shadows.js';

const SPAWN_FIELDS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'life', 'size', 'r', 'g', 'b', 'drag', 'grav'];
const flat = () => 0;
const soil = (x, z, out) => {
  out[0] = 0.3;
  out[1] = 0.2;
  out[2] = 0.1;
};

// The marks' textures are drawn on a canvas: a stand-in for one, for the length of a test, since Node has no page.
function withCanvas(run) {
  const context = { createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4) }), putImageData() {} };
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  try {
    return run();
  } finally {
    delete globalThis.document;
  }
}

function seeded(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

test('a blood of another colour sprays as blood does, in its colour, and throws no light', () => {
  const drops = kind => {
    const spawn = {},
      seen = [],
      flashes = [],
      bursts = createParticleBursts({
        spawn,
        put: pool => seen.push({ ...spawn, pool }),
        pools: { alpha: 'alpha', additive: 'additive' },
        groundColor: soil,
        flash: () => flashes.push(kind),
        bloods: { ichor: [0.05, 0.14, 0.03] },
        random: seeded(5),
      });
    bursts.burst(kind, 0, 1, 0, 20, 0.9, undefined, 1, 0);
    assert.equal(flashes.length, 0);
    return seen;
  };
  const [red, green] = ['blood', 'ichor'].map(drops);
  assert.equal(green.length, red.length);
  green.forEach((drop, i) => {
    assert.equal(drop.pool, 'alpha');
    assert.ok(drop.g > drop.r && red[i].r > red[i].g);
    for (const field of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'life', 'size']) assert.equal(drop[field], red[i][field]);
  });
});

test('every kind of burst fills finite particles into the pool it belongs to', () => {
  const spawn = {},
    put = [],
    flashes = [];
  const bursts = createParticleBursts({
    spawn,
    put(pool) {
      for (const field of SPAWN_FIELDS) assert.ok(Number.isFinite(spawn[field]), `${field} of a particle`);
      assert.ok(spawn.life > 0 && spawn.size > 0);
      put.push(pool);
    },
    pools: { alpha: 'alpha', additive: 'additive' },
    groundColor: soil,
    flash: (x, y, z, tint, strength, seconds) => flashes.push({ tint, strength, seconds }),
    random: seeded(7),
  });
  for (const kind of ['blood', 'flies', 'dust', 'ash', 'mud', 'smoke', 'spray', 'vapour', 'darkSmoke', 'darkFire']) {
    put.length = 0;
    bursts.burst(kind, 0, 1, 0, 12, 1, 2);
    assert.ok(put.length >= 12, kind);
    assert.ok(
      put.every(pool => pool === 'alpha'),
      `${kind} is lit, not light`,
    );
  }
  assert.equal(flashes.length, 0);
  for (const kind of Object.keys(BURST_GLOWS)) {
    put.length = 0;
    bursts.burst(kind, 0, 1, 0, 12, 1, 2);
    assert.ok(put.includes('additive'), `${kind} gives light`);
  }
  assert.equal(flashes.length, Object.keys(BURST_GLOWS).length - 1, 'earth throws no flash');
  assert.ok(flashes.every(f => Math.max(...f.tint) === 1 && f.strength > 0 && f.seconds > 0));
  flashes.length = 0;
  bursts.burst('gold', 0, 1, 0, 12, 0.1, 2);
  bursts.burst('gold', 0, 1, 0, 12, 1, 2, 0, 0, false);
  assert.equal(flashes.length, 0, 'sparks and unlit bursts throw no flash');
});

test('a burst given no speed is thrown at its kind`s own, and a burst of light given none only flashes', () => {
  const spawn = {},
    put = [],
    flashes = [];
  const bursts = createParticleBursts({
    spawn,
    put(pool) {
      for (const field of SPAWN_FIELDS) assert.ok(Number.isFinite(spawn[field]), `${field} of a particle`);
      put.push(Math.hypot(spawn.vx, spawn.vy, spawn.vz));
    },
    pools: { alpha: 'alpha', additive: 'additive' },
    groundColor: soil,
    flash: () => flashes.push(1),
    random: seeded(11),
  });
  for (const kind of Object.keys(BURST_SPEEDS)) {
    put.length = 0;
    bursts.burst(kind, 0, 1, 0, 12, 1);
    assert.ok(put.length >= 12, `${kind} draws as itself`);
    assert.ok(
      put.some(speed => speed > 0),
      `${kind} is thrown out`,
    );
  }
  put.length = 0;
  flashes.length = 0;
  bursts.burst('gold', 0, 1, 0, 30, 1);
  assert.equal(flashes.length, 1, 'it flashes');
  assert.ok(put.length > 0 && put.length < 30, 'its core, not its motes');
  assert.ok(put.every(speed => speed === 0));
});

test('dark fire burns black: lit tongues licking up and threads whipped round, no light and no flash', () => {
  const spawn = {},
    made = [],
    flashes = [];
  const bursts = createParticleBursts({
    spawn,
    put(pool) {
      made.push({ pool, ...spawn });
    },
    pools: { alpha: 'alpha', additive: 'additive' },
    groundColor: soil,
    flash: () => flashes.push(1),
    random: seeded(5),
  });
  bursts.burst('darkFire', 0, 1, 0, 20, 1.2);
  assert.equal(made.length, 60, 'twenty tongues and forty threads');
  assert.ok(
    made.every(p => p.pool === 'alpha' && Math.max(p.r, p.g, p.b) < 0.05 && p.e2 <= 0),
    'near black, lit, no glow under it',
  );
  assert.equal(flashes.length, 0, 'it lights nothing round it');
  const tongues = made.filter(p => p.e2 === 0),
    threads = made.filter(p => p.e2 === -1);
  assert.equal(tongues.length, 20);
  assert.ok(
    tongues.every(p => p.vy > 0 && p.grav > 0),
    'tongues lick up',
  );
  assert.ok(
    threads.every(p => Math.hypot(p.x, p.z) > 0.3 && Math.abs(p.vx * p.x + p.vz * p.z) < 1e-9),
    'threads run round the body, not out from it',
  );
});

test('a burst makes the share of its particles the caller allows, and takes a world`s own colours', () => {
  const spawn = {},
    colours = [];
  let share = 1,
    count = 0;
  const bursts = createParticleBursts({
    spawn,
    put() {
      count++;
      colours.push(spawn.r);
    },
    pools: { alpha: 1, additive: 2 },
    groundColor: soil,
    glows: { white: [1, 1, 1], fire: [3, 1, 0.2], rose: [9, 0, 0] },
    share: () => share,
  });
  bursts.burst('dust', 0, 0, 0, 20, 1, 1);
  assert.equal(count, 20);
  share = 0.25;
  count = 0;
  bursts.burst('dust', 0, 0, 0, 20, 1, 1);
  assert.equal(count, 5);
  colours.length = 0;
  bursts.burst('rose', 0, 0, 0, 4, 1, 1);
  assert.ok(Math.max(...colours) > 2, 'the named colour is used');
});

test('a whirl of dust rises round its column, and turns as its turn is moved on', () => {
  const spawn = {},
    puffs = [],
    bursts = createParticleBursts({
      spawn,
      put(pool) {
        for (const field of SPAWN_FIELDS) assert.ok(Number.isFinite(spawn[field]), `${field} of a particle`);
        puffs.push({ pool, ...spawn });
      },
      pools: { alpha: 'alpha', additive: 'additive' },
      groundColor: soil,
      random: seeded(11),
    });
  bursts.whirl(10, 2, -5, 6, 3, 4, 0);
  assert.equal(puffs.length, 6);
  for (const p of puffs) {
    assert.equal(p.pool, 'alpha');
    assert.ok(p.vy > 2 && p.grav > 0, 'it climbs');
    assert.ok(p.e1 < 0, 'lit as the dust of the ground');
    const r = Math.hypot(p.x - 10, p.z + 5),
      // its way round the column: the same turn for every puff
      round = (-(p.z + 5) * p.vx + (p.x - 10) * p.vz) / r;
    assert.ok(r > 1.5 && r < 3.2);
    assert.ok(round > 0);
  }
  const first = Math.atan2(puffs[0].z + 5, puffs[0].x - 10);
  puffs.length = 0;
  bursts.whirl(10, 2, -5, 1, 3, 4, 1.5);
  const turned = Math.atan2(puffs[0].z + 5, puffs[0].x - 10);
  assert.ok(Math.abs(Math.atan2(Math.sin(turned - first - 1.5), Math.cos(turned - first - 1.5))) < 0.3);
});

test('a pall of dust hangs broad and long, slow to settle, and is the wind`s', () => {
  const spawn = {},
    puffs = [],
    bursts = createParticleBursts({
      spawn,
      put(pool) {
        for (const field of SPAWN_FIELDS) assert.ok(Number.isFinite(spawn[field]), `${field} of a particle`);
        puffs.push({ pool, ...spawn });
      },
      pools: { alpha: 'alpha', additive: 'additive' },
      groundColor: soil,
      random: seeded(5),
    });
  bursts.pall(0, 1, 0, 8, 6, 2);
  assert.equal(puffs.length, 8);
  for (const p of puffs) {
    assert.equal(p.pool, 'alpha');
    assert.ok(p.size > 3 && p.size < 7.5, 'about its size across');
    assert.ok(p.vy > 0.9 && p.grav > -0.2, 'thrown up, and slow to settle');
    assert.ok(p.life >= 7 && p.e3 > 0.5, 'long carried by the wind');
    assert.ok(p.e1 < 0, 'lit as the dust of the ground');
    assert.ok(Math.hypot(p.x, p.z) <= 1.8);
  }
});

test('vapour is pale and thin, rises slowly, and is lit evenly so it never reads dark at night', () => {
  const spawn = {},
    puffs = [],
    bursts = createParticleBursts({
      spawn,
      put(pool) {
        puffs.push({ pool, ...spawn });
      },
      pools: { alpha: 'alpha', additive: 'additive' },
      groundColor: soil,
      random: seeded(11),
    });
  bursts.burst('vapour', 0, 1.2, 0, 10, 0.5);
  assert.equal(puffs.length, 10);
  for (const p of puffs) {
    assert.equal(p.pool, 'alpha', 'lit, not light');
    assert.ok(Math.min(p.r, p.g, p.b) > 0.65, 'near white, far paler than smoke');
    assert.ok(p.e1 < 0 && p.e1 > -0.3, 'thin, and lit evenly as dust is: no dark heart');
    assert.ok(p.e3 < 0, 'marked as vapour, drawn no darker than its floor');
    assert.ok(p.grav > 0 && p.vy > 0 && p.vy < 1, 'rising slowly, as warm air does');
    assert.ok(p.life > 1 && p.life < 4 && p.size < 0.5, 'a small wisp, gone in a few seconds');
  }
  assert.equal(BURST_SPEEDS.vapour, 0.5);
});

test('a flame source has its kind`s strength, a fire the more the larger, and flickers smoothly', () => {
  const flames = createFlameSources();
  const small = flames.sourceOf({ x: 3, y: 1, z: 4, size: 0.3 }, 'fire', 1.1),
    large = flames.sourceOf({ x: 3, y: 1, z: 4, size: 1.2 }, 'fire', 1.1),
    lantern = flames.sourceOf({ x: 0, y: 2, z: 0, kind: 'lantern', lift: 0.2 }, 'fire', 1.1);
  assert.ok(large.power > FLAME_KINDS.fire.power && small.power < FLAME_KINDS.fire.power);
  assert.equal(small.y, 2.1);
  assert.equal(lantern.y, 2.2);
  assert.equal(lantern.pool, 0);
  assert.equal(small.pool, 1);
  assert.equal(small.held, -1);
  assert.equal(flames.hourShare(lantern, 0), 0);
  assert.equal(flames.hourShare(lantern, 1), 1);
  for (let t = 0; t < 3; t += 0.01) {
    const now = flames.flicker(small, t),
      next = flames.flicker(small, t + 0.01);
    assert.ok(now > 0.55 && now < 1.05);
    assert.ok(Math.abs(next - now) < 0.05, 'no jump from one frame to the next');
  }
  assert.equal(flames.flicker(flames.sourceOf({ x: 0, y: 0, z: 0 }, 'flash', 0), 5), 1);
  const own = createFlameSources({ kinds: { ...FLAME_KINDS, lamp: { col: [0, 1, 0], power: 5, day: 0, flicker: 0, pool: false } } });
  assert.equal(own.sourceOf({ x: 0, y: 0, z: 0 }, 'lamp', 0).g, 1);
});

test('ground marks keep a hidden first instance, lie on the ground and stop at their limits', () => {
  const scene = new Scene();
  const marks = createGroundMarks({
    parent: scene,
    ground: x => 0.1 * x,
    groundColor: soil,
    noise: createNoise(11).tfbm,
    rubble: { geometry: new BoxGeometry(1, 1, 1), material: new MeshBasicMaterial() },
    marks: 3,
    stones: 5,
    printSlots: 4,
    printLife: 1,
    printFade: 0.5,
    random: seeded(3),
  });
  marks.addMark('scorch', 0, 0, 0, 1); // before build: nothing to lay it on, and no error
  marks.addPrint('boot', 0, 0, 0, 0);
  withCanvas(() => marks.build());
  assert.equal(scene.children.length, 4);
  const [decals, boots, hooves, rubble] = scene.children;
  assert.equal(decals.count, 1);
  for (let i = 0; i < 6; i++) marks.addMark('scorch', i, 0.1 * i, 0, 1.2);
  assert.equal(decals.count, 4, 'three marks and the hidden one');
  assert.equal(rubble.count, 6, 'five stones and the hidden one');
  marks.addMark('frost', 0, 30, 0, 1);
  marks.addMark('nothing', 0, 0, 0, 1);
  assert.equal(decals.count, 4);
  for (let i = 0; i < 6; i++) marks.addPrint(i % 2 ? 'hoof' : 'boot', i, 0.1 * i, 0, 0.3);
  assert.equal(boots.count, 4);
  assert.equal(hooves.count, 4);
  const placed = new Matrix4().fromArray(boots.instanceMatrix.array, 16),
    place = new Vector3().setFromMatrixPosition(placed);
  assert.ok(Math.abs(place.y - (0.1 * place.x + 0.025)) < 1e-6, 'a print lies on the ground');
  marks.update(0.75);
  marks.update(0.5);
  assert.equal(boots.instanceMatrix.array[16], 0, 'an old print is hidden');
  marks.clear();
  assert.equal(decals.count, 1);
  assert.equal(rubble.count, 1);
  assert.equal(boots.count, 1);
  assert.ok(GROUND_MARKS.earth.decal === false && GROUND_MARKS.earth.rubble);
});

test('a kind marked onlyBurning marks the ground only when the blow burns', () => {
  const scene = new Scene();
  const marks = createGroundMarks({
    parent: scene,
    ground: () => 0,
    groundColor: soil,
    noise: createNoise(5).tfbm,
    rubble: { geometry: new BoxGeometry(1, 1, 1), material: new MeshBasicMaterial() },
    kinds: { ...GROUND_MARKS, gloom: { color: [0.01, 0.01, 0.012], spread: 1.3, rubble: true, onlyBurning: true } },
    random: seeded(7),
  });
  withCanvas(() => marks.build());
  const [decals, , , rubble] = scene.children;
  marks.addMark('gloom', 0, 1, 0, 1.2);
  assert.equal(decals.count, 1, 'darkness that comes and goes leaves no stain');
  assert.equal(rubble.count, 1, 'and throws no stones');
  marks.addMark('gloom', 0, 1, 0, 1.2, true);
  assert.equal(decals.count, 2, 'a burning one scorches');
  assert.ok(rubble.count > 1, 'and throws stones');
  marks.addMark('scorch', 2, 1, 0, 1.2);
  assert.equal(decals.count, 3, 'a kind not marked onlyBurning needs no word');
});

test('smoke shadows take the columns that matter, lean from the sun and are gone when it does not cast', () => {
  const scene = new Scene();
  const shadows = createSmokeShadows({ parent: scene, noise: createNoise(5).tfbm, columns: 2 });
  withCanvas(() => shadows.build());
  shadows.build();
  assert.equal(scene.children.length, 1);
  const mesh = scene.children[0];
  const sites = [
    { type: 'smoke', x: 0, z: 0, size: 6, rate: 2 },
    { type: 'smoke', x: 50, z: 0, size: 3, rate: 2 },
    { type: 'fire', x: 20, z: 10, size: 2, rate: 3 },
    { type: 'smoke', x: 5, z: 5, size: 0.5, rate: 2 }, // too small to cast
    { type: 'mist', x: 1, z: 1, size: 9, rate: 9 },
  ];
  const sun = new Vector3(0.6, 0.6, 0).normalize();
  shadows.update(sites, 0, 0, sun, 1, 1, 0, flat);
  assert.equal(mesh.count, 3, 'two columns and the hidden instance');
  const x = mesh.instanceMatrix.array[16 + 12];
  assert.ok(x < 0, 'the shadow of the column at the origin lies away from the sun');
  shadows.update(sites, 0, 0, sun, 1, 1, 0, flat, -Infinity, site => site.type === 'fire');
  assert.equal(mesh.count, 2);
  shadows.update(sites, 0, 0, sun, 1, 1, 0, flat, 5);
  assert.equal(mesh.count, 1, 'none under water');
  shadows.update(sites, 0, 0, sun, 0, 1, 0, flat);
  assert.equal(mesh.count, 1);
});

test('fire pools lie under their fires and fade as real lights take the fires over', () => {
  const scene = new Scene();
  const flames = createFlameSources();
  const pools = createFirePools({ parent: scene, flicker: flames.flicker });
  pools.build();
  const mesh = scene.children[0];
  const onGround = flames.sourceOf({ x: 2, y: 0.3, z: 3, size: 0.6 }, 'fire', 1.1),
    onTower = flames.sourceOf({ x: 9, y: 12, z: 3, size: 0.6 }, 'fire', 1.1),
    sources = [onGround, onTower];
  pools.lay(sources, flat);
  assert.equal(mesh.count, 2);
  assert.equal(onGround.pool, 2);
  assert.equal(onGround.poolY, 0);
  assert.ok(Math.abs(onTower.poolY - 11.8) < 1e-9, 'a fire high over the ground lays its pool where it is');
  pools.shade(sources, 1, 0, false);
  assert.ok(mesh.visible);
  const lit = mesh.instanceColor.array[0];
  assert.ok(lit > 0);
  onGround.share = 1;
  pools.shade(sources, 1, 0, false);
  assert.equal(mesh.instanceColor.array[0], 0, 'a fire that holds a real light lays no pool');
  pools.shade(sources, 0, 0, false);
  assert.equal(mesh.visible, false, 'none by day');
});

test('fire pools and smoke shadows disable standard fog unless FOG_FADES is supplied', () => {
  const plainScene = new Scene();
  const hazeScene = new Scene();
  const flames = createFlameSources();
  const noise = createNoise(5).tfbm;
  createFirePools({ parent: plainScene, flicker: flames.flicker }).build();
  createFirePools({ parent: hazeScene, flicker: flames.flicker, defines: { FOG_FADES: '' } }).build();
  withCanvas(() => {
    createSmokeShadows({ parent: plainScene, noise }).build();
    createSmokeShadows({ parent: hazeScene, noise, defines: { FOG_FADES: '' } }).build();
  });
  assert.equal(plainScene.children[0].material.fog, false, 'fire pools skip standard fog');
  assert.equal(plainScene.children[1].material.fog, false, 'smoke shadows skip standard fog');
  assert.equal(hazeScene.children[0].material.fog, true, 'fire pools keep fog with FOG_FADES');
  assert.equal(hazeScene.children[1].material.fog, true, 'smoke shadows keep fog with FOG_FADES');
});
