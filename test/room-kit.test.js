import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  bakeInteriorLightBuffers,
  bakeRoomMeshesAsync,
  createRoomKit,
  createRoomMaterials,
  createUnitShapes,
  finishRoom,
} from '../index.js';
import {
  computeIndoorBounds,
  createRoomLightRuntime,
  daylightReaching,
  ROOM_LIGHT,
  seedOfId,
  stirRoomDust,
  updateRoomLight,
} from '../rendering/rooms/room-light.js';
import { disposeUniqueMeshRoots } from '../rendering/gpu/dispose-meshes.js';
import { furnish } from '../geometry/rooms/furnish.js';
import { windowGlassMaterial } from '../rendering/rooms/room-materials.js';
import { createHash } from '../math/numbers/random.js';

const shapes = createUnitShapes();

// Every array a room's builders hold is made of finite numbers, in whole triangles.
function assertSound(R) {
  for (const [name, gb] of Object.entries(R.B)) {
    if (!gb.count) continue;
    const { position, normal, color, index } = gb.parts(false);
    assert.equal((index?.length ?? position.length / 3) % 3, 0, name);
    assert.ok(!index || index.every(corner => corner < position.length / 3), name);
    for (const array of [position, normal, color]) for (const v of array) assert.ok(Number.isFinite(v), name);
  }
}
const vertices = R => Object.values(R.B).reduce((sum, gb) => sum + gb.count / 3, 0);
const sky = (day, time = 3) => ({
  day,
  dusk: 0.1,
  wet: 0,
  dust: 0,
  nightSky: 0.6,
  horizon: new THREE.Color(0.7, 0.75, 0.8),
  zenith: new THREE.Color(0.35, 0.5, 0.8),
  sunColor: new THREE.Color(1, 0.95, 0.85),
  sunDir: new THREE.Vector3(0.3, day > 0.5 ? 0.7 : -0.2, 0.2).normalize(),
  time,
});

// A small room: four walls, a window and an open door, boards and beams, a hearth, a candle and a hanging lamp.
function smallRoom(kit, id = 'small', origin = { x: 100, z: -40 }) {
  const R = kit.startRoom(id, origin);
  kit.boards(R, -3, 3, -2.5, 2.5);
  kit.beamedCeiling(R, -3, 3, -2.5, 2.5, 3);
  const north = kit.wallRun(R, [-3, -2.5], [3, -2.5], 3);
  kit.wallRun(R, [3, -2.5], [3, 2.5], 3, [{ at: 2.5, w: 1.2, h: 1.3, sill: 0.9, fill: kit.glazed({ shutters: true }) }]);
  kit.wallRun(R, [3, 2.5], [-3, 2.5], 3, [{ at: 4.5, w: 1.1, h: 2.1, sill: 0, fill: kit.doorLeaf({ open: 1.2 }) }]);
  kit.wallRun(R, [-3, 2.5], [-3, -2.5], 3);
  const mantel = kit.hearth(R, north, 3, 3);
  kit.lamp(R, 'candlestick', { x: 0.4, y: mantel.y, z: -2.5 + mantel.d / 2 });
  kit.lamp(R, 'hangingLamp', { y: 2.06, z: 0.5, ceiling: 3 });
  return R;
}

test('boards may lie on a bed that shows dark through their joints', () => {
  const kit = createRoomKit({ shapes }),
    floor = o => {
      const R = kit.startRoom('floor', { x: 0, z: 0 });
      kit.boards(R, -2, 2, -1, 1, 0, 0x806040, o);
      return R;
    };
  const [bare, bedded] = [floor({}), floor({ bed: true })];
  assertSound(bedded);
  assert.equal(vertices(bedded) - vertices(bare), 36, 'one box under them all');
});

test('a room kit with nothing passed builds a sound room and notes its light, its sites and what bars the way', () => {
  const sites = [],
    kit = createRoomKit({ shapes, addSite: site => sites.push(site) }),
    R = smallRoom(kit);
  assertSound(R);
  assert.ok(vertices(R) > 2000);
  // the window, and the door standing open, let the sky in; the hearth, the candle and the lamp light the room
  assert.equal(R.windows.length, 2);
  assert.equal(R.windows[0].weight, 1);
  assert.ok(R.windows[1].weight > 0 && R.windows[1].weight < 1);
  assert.equal(R.lamps.length, 3);
  assert.deepEqual(
    sites.map(s => [s.space, s.type]),
    [
      ['small', 'fire'],
      ['small', 'light'],
      ['small', 'light'],
    ],
  );
  assert.equal(R.fireboxes.length, 1);
  // four walls bar the way, the south one in two pieces either side of its door, and the hearth
  assert.equal(R.solid.length, 6);
  assert.ok(R.occluders.length > 10);
  // every point noted is in the world, about the room's origin
  for (const lamp of R.lamps) assert.ok(Math.abs(lamp.x - 100) < 3.1 && Math.abs(lamp.z + 40) < 2.6);
});

test('a room is the same for the same hash, and its tones change with another', () => {
  const bytes = hash => {
    const R = smallRoom(createRoomKit({ shapes, hash }));
    return Object.values(R.B).map(gb => (gb.count ? Buffer.from(gb.parts(false).color.buffer).toString('base64') : ''));
  };
  assert.deepEqual(bytes(createHash(5)), bytes(createHash(5)));
  assert.notDeepEqual(bytes(createHash(5)), bytes(createHash(6)));
});

test('mineral panes stay in their frame, bow toward the viewer and carry a repeatable stain', () => {
  const kit = createRoomKit({ shapes });
  const pane = patina => {
    const R = kit.startRoom('glass', { x: 8, z: -23 });
    kit.glazed({ panes: [2, 2], patina })(R, kit.wallFrame([3, 1], [3, 5], 2), { at: 2, sill: 0.3, w: 2, h: 1.5 }, 0.2);
    return R.B.glass.parts(false);
  };
  const palette = [0x7b8a94, 0xbf9481, 0x8f9d75],
    glass = pane(palette);
  assert.deepEqual(glass.color, pane(palette).color);
  assert.notDeepEqual(glass.color, pane(palette.toReversed()).color);
  for (let i = 0; i < glass.position.length; i += 3) {
    const [x, y, z] = glass.position.subarray(i, i + 3);
    assert.ok(x >= 11.09 && x <= 11.101 && y > 2.36 && y < 3.74 && z > -20.94 && z < -19.06);
    assert.ok(glass.normal[i] < -0.98);
  }
});

test('a room is made as coarse as it is started, and lays cards on its tables', () => {
  const kit = createRoomKit({ shapes }),
    near = kit.startRoom('near', { x: 0, z: 0 }),
    across = kit.startRoom('across', { x: 0, z: 0 }, { detail: 1 });
  for (const room of [near, across]) {
    const { board } = furnish(room, 'table', { wide: 1.6 });
    furnish(room, 'jug', { on: board.top });
    kit.cards(room, 0.1, 0.76, -0.1, 10, 3);
    assertSound(room);
  }
  assert.ok(across.B.wood.count < near.B.wood.count);
  const own = kit.startRoom('own', { x: 0, z: 0 }, { detail: 1 });
  furnish(own, 'table', { wide: 1.6, detail: 0 });
  assert.equal(own.B.wood.count, near.B.wood.count, 'what a thing says for itself goes before the room');
});

test('a straight flight climbs the same either way along either axis, and a winding stair rises round its newel', () => {
  const kit = createRoomKit({ shapes }),
    counts = [];
  for (const along of ['x', 'z'])
    for (const [foot, top] of [
      [2, -2],
      [-2, 2],
    ]) {
      const R = kit.startRoom('stair', { x: 0, z: 0 }),
        flight = { foot, top, rise: 3, along };
      kit.stairFlight(R, { ...flight, from: 0, to: 1, steps: 12 });
      kit.stairBalustrade(R, { ...flight, side: 0 });
      assertSound(R);
      counts.push(vertices(R));
      // the highest tread's top stands at the flight's rise, at its head end
      const p = R.B.wood.parts(false).position;
      let highest = -Infinity;
      for (let i = 1; i < p.length; i += 3) highest = Math.max(highest, p[i]);
      assert.ok(highest > 3 && highest < 3 + 1.8, `the newel at the head stands over the landing (${along}, ${foot})`);
    }
  assert.equal(new Set(counts).size, 1);
  assert.equal(kit.flightHeight({ foot: 2, top: -2, rise: 3 }, 0), 1.5);

  const R = kit.startRoom('shaft', { x: 0, z: 0 }),
    head = kit.spiralStair(R, { newel: 0.2, wall: () => 2, splits: [1], rise: 3, steps: 16, turns: 2, start: 0, landing: 0.75 });
  assert.equal(head, 6);
  assertSound(R);
  assert.deepEqual(R.solid, [{ x: 0, z: 0, r: 0.32 }]);
});

test('an arcade stands a column at each end of each bay, and a dome opens its drum and its eye to the sky', () => {
  const kit = createRoomKit({ shapes }),
    R = kit.startRoom('hall', { x: 0, z: 0 });
  kit.arcade(R, { x: 5, from: -6, bay: 3, bays: 4, ends: [-7, 7], spring: 3, gallery: 4.5, ceiling: 7 });
  assert.equal(R.solid.length, 5);
  const top = kit.dome(R, 0, 0, 4, 7, 1.6, { windows: 3, segs: 24 });
  assert.ok(top > 7 + 1.6 + 3);
  assert.equal(R.windows.length, 24 / 3 + 1);
  assert.equal(R.windows.at(-1).ny, -1);
  kit.ceilingRound(R, -6, 6, -6, 6, 7, 0, 0, 4.15);
  assertSound(R);
});

test('a finished room is a space with its light baked in, which follows the hour', async () => {
  const kit = createRoomKit({ shapes }),
    R = smallRoom(kit, 'lit'),
    materials = createRoomMaterials(),
    registered = [],
    lights = [];
  const space = await finishRoom(
    R,
    { name: 'A lit room', spawn: { x: 1, z: 1.5, yaw: 0 }, bx: 3, bz: 2.5, ceiling: () => 3, indoor: 0.6 },
    {
      materials,
      register: s => (registered.push(s), s),
      warm: async () => {},
      updateLight: (runtime, dt) => (lights.push(dt), updateRoomLight(runtime, dt, sky(0.8))),
      env: { fog: 0.002 },
      flightRoom: 0.3,
      fields: { lowLens: true },
    },
  );
  assert.equal(registered[0], space);
  assert.equal(space.id, 'lit');
  assert.deepEqual(space.env, { fog: 0.002, indoor: 0.6 });
  assert.equal(space.lowLens, true);
  assert.deepEqual(space.spawn, { x: 101, z: -38.5, yaw: 0, up: undefined, pitch: undefined });
  assert.equal(space.ceiling(100, -40), 3);
  assert.equal(space.ground(100, -40), 0);
  // smoke is held under the hearth's mantel, nowhere else
  const out = new THREE.Vector2(),
    fire = R.fireboxes[0];
  assert.equal(space.particleBounds(fire.x, 0.5, fire.z, out), true);
  assert.deepEqual([out.x, out.y], [0.02, fire.top]);
  assert.equal(space.particleBounds(100, 0.5, -38, out), false);
  // every lit surface carries its baked light; glass and flames do not
  const meshes = space.group.children.filter(c => c.isMesh);
  assert.ok(meshes.length >= 6);
  for (const mesh of meshes) {
    const lit = mesh.material !== materials.glass && mesh.material !== materials.flame;
    assert.equal('aInteriorSky' in mesh.geometry.attributes, lit);
  }
  assert.ok(
    space.group.children.some(c => c.isPoints),
    'a room with windows has dust in its air',
  );
  space.arrive();
  space.tick(0.016);
  assert.deepEqual(lights, [0, 0.016]);
  assert.ok(materials.uniforms.uWindowSky.value.r > 0.5);
});

test("a room's light: its box, its blend by day and by night, and the dust walkers part", () => {
  const kit = createRoomKit({ shapes }),
    R = smallRoom(kit, 'box'),
    bounds = computeIndoorBounds(R, { ceiling: () => 3, bx: 3, bz: 2.5 });
  assert.deepEqual(bounds, { x0: 97, x1: 103, y0: 0, y1: 3, z0: -42.5, z1: -37.5 });
  assert.equal(seedOfId('box'), seedOfId('box'));
  assert.notEqual(seedOfId('box'), seedOfId('bow'));
  const uniforms = createRoomMaterials().uniforms,
    runtime = createRoomLightRuntime({ id: 'box', bounds, uniforms, windows: R.windows, occluders: R.occluders, seed: 4 });
  updateRoomLight(runtime, 0, sky(1, 0));
  const dayLamp = uniforms.uLampGlow.value,
    daySky = uniforms.uWindowSky.value.clone();
  updateRoomLight(runtime, 0, sky(0, 0));
  assert.equal(dayLamp, ROOM_LIGHT.dayLamp, 'by day the lamps glow as strongly as `dayLamp` says');
  assert.ok(uniforms.uLampGlow.value > 2 * dayLamp, 'the lamps are nearly all the light there is at night');
  assert.ok(uniforms.uWindowSky.value.r < daySky.r && uniforms.uWindowSky.value.b > 0, 'a faint blue moonlight comes in');
  const walker = { x: 100, y: 0, z: -40, yaw: 0, fwd: 1.4, side: 0 };
  let stirred = 0;
  const disturb = runtime.motes.disturbAt;
  runtime.motes.disturbAt = (...args) => (stirred++, disturb(...args));
  stirRoomDust(runtime, walker);
  stirRoomDust(runtime, { ...walker, x: 300 }); // far outside: no dust stirred
  assert.equal(stirred, 1);
  let told = 0;
  updateRoomLight(runtime, 0.016, sky(1, 1), () => told++);
  assert.equal(told, 1);
  const cellar = createRoomLightRuntime({ id: 'cellar', bounds, uniforms });
  updateRoomLight(cellar, 0, sky(1, 0));
  const atNoon = uniforms.uLampGlow.value;
  updateRoomLight(cellar, 0, sky(0, 0));
  assert.equal(atNoon, uniforms.uLampGlow.value, 'without a window the lamps are as bright at noon as at midnight');
  const hall = { ...bounds, x1: bounds.x0 + 90, z1: bounds.z0 + 90 }; // the same window, lost in a hall ninety metres across
  assert.ok(daylightReaching(hall, R.windows, R.occluders) < 0.1 * daylightReaching(bounds, R.windows, R.occluders));
  updateRoomLight(createRoomLightRuntime({ id: 'hall', bounds: hall, uniforms, windows: R.windows }), 0, sky(1, 0));
  assert.ok(Math.abs(uniforms.uLampGlow.value - atNoon) < 0.05, 'a hall no daylight reaches keeps its lamps by day');
});

test('the room materials read the room light, and the window glass is its own program', () => {
  const sky = { uSky: { value: new THREE.Color(1, 1, 1) }, uNight: { value: 0 } },
    shared = new THREE.MeshStandardMaterial({ vertexColors: true }),
    M = createRoomMaterials({ shared: { stone: shared }, sky });
  assert.notEqual(M.stone, shared, 'a world material is copied, never changed by a room');
  assert.equal(shared.onBeforeCompile.toString(), new THREE.MeshStandardMaterial().onBeforeCompile.toString());
  assert.equal(M.glass.customProgramCacheKey(), 'room-window');
  const shader = { uniforms: {}, vertexShader: '', fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  M.glass.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uSky, sky.uSky);
  assert.match(shader.fragmentShader, /totalEmissiveRadiance \+= paneTone/);
  assert.match(shader.fragmentShader, /nonPerturbedNormal/);
  assert.doesNotMatch(shader.fragmentShader, /\bvNormal\b/);
  for (const key of ['stone', 'wood', 'cloth', 'plain', 'plaster', 'polished', 'metal']) assert.ok(M[key].isMaterial, key);
});

test('damp glass lights its beads only at resolvable distances and accepts light from the room', () => {
  const sky = { uSky: { value: new THREE.Color() }, uNight: { value: 1 } },
    material = windowGlassMaterial(sky, { backlight: 0x918064, condensation: true });
  const shader = {
    uniforms: {},
    vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  };
  material.onBeforeCompile(shader);
  assert.equal(material.emissive.getHex(), 0x918064);
  assert.equal(material.customProgramCacheKey(), 'room-window-damp');
  assert.match(shader.vertexShader, /glassFace = vec2/);
  assert.match(shader.fragmentShader, /fwidth\(beadGrid\)/);
  assert.equal(shader.uniforms.uNight, sky.uNight);
});

test('small leaded pieces follow the glass face in metres and fade their seams at distance', () => {
  const sky = { uSky: { value: new THREE.Color() }, uNight: { value: 0 } };
  const mat = windowGlassMaterial(sky, { quarries: true });
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} };
  mat.onBeforeCompile(shader);
  assert.equal(mat.transparent, false);
  assert.equal(mat.customProgramCacheKey(), 'room-window-quarries');
  assert.match(shader.fragmentShader, /fwidth\(glassFace\)/);
  assert.match(shader.vertexShader, /glassFace = vec2/);
});

test('finishRoom hides the group while baking and warming, restores registered visibility, and preserves mesh order across out-of-order workers', async () => {
  const kit = createRoomKit({ shapes }),
    materials = createRoomMaterials();

  // Case A: register leaves group visible (standalone example pattern).
  const rVisible = smallRoom(kit, 'vis');
  let visibleDuringBake = null;
  let visibleDuringWarm = null;
  let workerCalls = 0;
  let yields = 0;
  const sVisible = await finishRoom(
    rVisible,
    { name: 'Visible room', spawn: { x: 1, z: 1, yaw: 0 }, bx: 3, bz: 2.5, ceiling: () => 3 },
    {
      materials,
      register: s => s,
      warm: async group => {
        visibleDuringWarm = group.visible;
      },
      updateLight: () => {},
      yieldFrame: async () => {
        yields++;
      },
      bakeWorker: async payload => {
        visibleDuringBake = rVisible.g.visible;
        const call = workerCalls++;
        // Resolve earlier surfaces slower than later ones to verify deterministic child order.
        await new Promise(resolve => setTimeout(resolve, Math.max(0, 6 - call)));
        return bakeInteriorLightBuffers(payload);
      },
    },
  );
  assert.equal(visibleDuringBake, false, 'group stays hidden while baking');
  assert.equal(visibleDuringWarm, false, 'group stays hidden while shaders warm');
  assert.equal(sVisible.group.visible, true, 'group restores visible state when register leaves it visible');
  assert.ok(workerCalls >= 4, 'bakeWorker ran for the lit surfaces');
  assert.ok(yields >= 2, 'finishRoom yielded between layout, baking, and motes');

  // Case B: register hides the group (world space pattern, revealed only on entry).
  const rHidden = smallRoom(kit, 'hid');
  const sHidden = await finishRoom(
    rHidden,
    { name: 'Hidden room', spawn: { x: 1, z: 1, yaw: 0 }, bx: 3, bz: 2.5, ceiling: () => 3 },
    {
      materials,
      register: s => {
        s.group.visible = false;
        return s;
      },
      warm: async group => {
        assert.equal(group.visible, false);
      },
      updateLight: () => {},
    },
  );
  assert.equal(sHidden.group.visible, false, 'finishRoom respects register hiding the room');

  // Case C: bakeRoomMeshesAsync attaches meshes in input order regardless of worker completion order.
  const rOrder = smallRoom(kit, 'ord');
  const parent = new THREE.Group();
  let delay = 8;
  const meshes = await bakeRoomMeshesAsync(
    [
      { gb: rOrder.B.stone, material: materials.stone },
      { gb: rOrder.B.wood, material: materials.wood },
      { gb: rOrder.B.plaster, material: materials.plaster },
    ],
    parent,
    {
      bounds: { x0: 97, x1: 103, y0: 0, y1: 3, z0: -42.5, z1: -37.5 },
      windows: rOrder.windows,
      occluders: rOrder.occluders,
      lamps: rOrder.lamps,
      bakeWorker: async payload => {
        const wait = Math.max(0, (delay -= 3));
        await new Promise(resolve => setTimeout(resolve, wait));
        return bakeInteriorLightBuffers(payload);
      },
    },
  );
  assert.deepEqual(
    meshes.map(m => m.material),
    [materials.stone, materials.wood, materials.plaster],
  );
  assert.deepEqual(parent.children, meshes);
});

test('releasing a room keeps shared room materials intact and bakeRoomMeshesAsync respects maxConcurrency', async () => {
  const kit = createRoomKit({ shapes }),
    materials = createRoomMaterials(),
    scene = new THREE.Scene(),
    R = smallRoom(kit, 'shared-mats');
  let active = 0;
  let peak = 0;
  const space = await finishRoom(
    R,
    { name: 'Shared mats', spawn: { x: 1, z: 1, yaw: 0 }, bx: 3, bz: 2.5, ceiling: () => 3 },
    {
      materials,
      register: s => (scene.add(s.group), s),
      warm: async () => {},
      updateLight: () => {},
      bakeWorker: async payload => {
        active++;
        if (active > peak) peak = active;
        await new Promise(resolve => setTimeout(resolve, 5));
        active--;
        return bakeInteriorLightBuffers(payload);
      },
    },
  );
  assert.ok(peak >= 1 && peak <= 3, `expected worker concurrency capped at 3 (got ${peak})`);

  let sharedDisposed = 0;
  let moteDisposed = 0;
  for (const key of ['stone', 'wood', 'cloth', 'plain', 'plaster', 'polished', 'metal', 'glass', 'flame']) {
    const orig = materials[key].dispose.bind(materials[key]);
    materials[key].dispose = () => {
      sharedDisposed++;
      orig();
    };
  }
  const motePoints = space.group.children.find(c => c.isPoints);
  const origMoteDispose = motePoints.material.dispose.bind(motePoints.material);
  motePoints.material.dispose = () => {
    moteDisposed++;
    origMoteDispose();
  };

  disposeUniqueMeshRoots([space.group], scene);
  assert.equal(sharedDisposed, 0, 'shared room materials stay warm when a room is released');
  assert.equal(moteDisposed, 1, 'per-room dust-mote material is still disposed on release');

  // A clone of a shared material does not inherit the WeakSet mark and is still disposed cleanly.
  const cloned = materials.stone.clone();
  let cloneDisposed = 0;
  const origCloneDispose = cloned.dispose.bind(cloned);
  cloned.dispose = () => {
    cloneDisposed++;
    origCloneDispose();
  };
  const temp = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), cloned);
  scene.add(temp);
  disposeUniqueMeshRoots([temp], scene);
  assert.equal(cloneDisposed, 1, 'cloned material is not treated as shared');
});

test('slab facing, wall ledges, wall tiles, braziers, wall lights and hangings build cleanly with generic defaults', () => {
  const sites = [],
    kit = createRoomKit({ shapes, hash: createHash(7), addSite: site => sites.push(site) }),
    R = kit.startRoom('dressed', { x: 20, z: -10 });

  const north = kit.slabWall(R, [-6, -4], [6, -4], 5, [{ at: 6, w: 1.4, h: 2.4, sill: 0 }], { faceTop: 4.6, seed: 3 });
  kit.wallLedge(R, north, 0.5, 4.2, 2.2);
  kit.wallTiles(R, R.B.polished, -2, 2, -3.65, 0.5, 2.4, 0.25, (i, j) => ((i + j) % 2 ? 0xd8d0c0 : 0x3a6478));
  kit.candleLedge(R, north, 1.5, 1.4);

  kit.lamp(R, 'brazier', { x: -2.5, z: -2.5 });
  kit.lamp(R, 'brazier', { x: 2.5, z: -2.5, lit: false });
  kit.lamp(R, 'censer', { z: -2.5 });
  kit.lamp(R, 'wallTorch', { x: -4, y: 1.75, z: -3.9 });
  kit.lamp(R, 'wallCresset', { y: 2.35, z: -3.6, lit: true });
  kit.lamp(R, 'wallCresset', { x: 3, y: 2.35, z: -3.6, lit: false });
  kit.lamp(R, 'wallSconce', { x: -1.5, y: 2.2, z: -3.75 });

  furnish(R, 'tapestry', { x: -3.5, y: 4.4, z: -3.82 });
  furnish(R, 'doorCurtain', { x: -5.9, y: 2.2, yaw: Math.PI / 2 });
  furnish(R, 'standingBanner', { x: -4.5, z: -2.5 });
  furnish(R, 'wallPegs', { x: -5.9, y: 1.7, z: -1, yaw: Math.PI / 2 });

  assertSound(R);
  // Lit brazier, wall torch, lit cresset, and wall sconce emit 4 lamps and 4 light sites; unlit brazier & cresset emit none.
  assert.equal(R.lamps.length, 4);
  assert.equal(sites.length, 4);
  // Two wall segments (either side of doorway) + two braziers + censer + pole banner bar the floor.
  assert.equal(R.solid.length, 6);

  // Default tabletop candle softens its live point light near 1 candela while keeping baked power; explicit light is preserved.
  kit.lamp(R, 'dishCandle', { y: 0.76 });
  const softSite = sites[sites.length - 1];
  assert.equal(softSite.light, 0.035);
  assert.equal(softSite.lift, 0.14);
  assert.ok(R.lamps[R.lamps.length - 1].power > 0.25);
  kit.lamp(R, 'dishCandle', { x: 1, y: 0.76, light: 0.3 });
  assert.equal(sites[sites.length - 1].light, 0.3);
});
