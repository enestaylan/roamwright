import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, PerspectiveCamera, Scene } from 'three';
import { createCasterMotion } from '../rendering/shadows/caster-motion.js';
import { createWaypointBeacons } from '../rendering/marks/waypoint-beacons.js';

test('roof-constrained beacons keep their height and outdoor beacons rise above measured geometry', async () => {
  const scene = new Scene(),
    camera = new PerspectiveCamera();
  const group = new Group();
  group.position.set(2, 3, 4);
  scene.add(group);
  const requests = [];
  const beacons = createWaypointBeacons({
    camera,
    ground: () => 3,
    heightProbe: async (...point) => {
      requests.push(point);
      return 24;
    },
    time: { value: 0 },
    night: { value: 0 },
    defaultHeight: 5,
    upperClearance: 2,
    probeRadius: 6,
    maxHeight: 30,
  });
  const color = new Color(0x9988ff);
  const open = beacons.beacon(color),
    roof = beacons.beacon(color, 4);
  group.add(open, roof);
  assert.equal(open.material, roof.material);
  beacons.updateBeacons(1);
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(requests, [[2, 3, 4, 6]]);
  beacons.updateBeacons(1);
  assert.equal(open.scale.y, 23);
  assert.equal(roof.scale.y, 4);
});

test('a released beacon is measured no more, and the beacons left still are', async () => {
  const scene = new Scene(),
    camera = new PerspectiveCamera(),
    group = new Group(),
    requests = [];
  scene.add(group);
  const beacons = createWaypointBeacons({
    camera,
    ground: () => 0,
    heightProbe: async (...point) => {
      requests.push(point);
      return 30;
    },
    time: { value: 0 },
    night: { value: 0 },
  });
  const color = new Color(0xffffff),
    gone = beacons.beacon(color),
    kept = beacons.beacon(color);
  gone.position.set(100, 0, 0);
  group.add(gone, kept);
  assert.equal(beacons.release(gone), true);
  assert.equal(beacons.release(gone), false, 'nothing is left to take the second time');
  beacons.updateBeacons(1);
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(requests, [[0, 0, 0, 11]], 'the beacon at the origin is the one measured');
});

test('beacon radii default to a wide foot and follow the foot and top options', () => {
  const options = { camera: new PerspectiveCamera(), ground: () => 0, heightProbe: async () => 0, time: { value: 0 }, night: { value: 0 } };
  const radii = beacon => {
    const p = beacon.geometry.getAttribute('position');
    let foot = 0,
      top = 0;
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i), p.getZ(i));
      if (p.getY(i) < 0.5) foot = Math.max(foot, r);
      else top = Math.max(top, r);
    }
    return [+foot.toFixed(3), +top.toFixed(3)];
  };
  assert.deepEqual(radii(createWaypointBeacons(options).beacon(new Color(0xffffff), 4)), [0.8, 0.35]);
  assert.deepEqual(
    radii(createWaypointBeacons({ ...options, footRadius: 0.2, topRadius: 0.6 }).beacon(new Color(0xffffff), 4)),
    [0.2, 0.6],
  );
});

test('point-light caster signature follows instance version, reach and parent transform', () => {
  const scene = new Scene();
  const parent = new Group();
  const caster = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial(), 1);
  caster.castShadow = true;
  caster.setMatrixAt(0, new Matrix4().makeTranslation(5, 0, 0));
  parent.add(caster);
  scene.add(parent);
  scene.updateMatrixWorld();
  const { stirsOf, forget } = createCasterMotion({ scene, elapsed: () => 0 });
  assert.equal(stirsOf(0, 0, 0, 1), 0);
  const first = stirsOf(0, 0, 0, 10);
  assert.notEqual(first, 0);
  assert.equal(stirsOf(0, 0, 0, 10), first);
  parent.position.y = 3;
  scene.updateMatrixWorld();
  assert.notEqual(stirsOf(0, 0, 0, 10), first);
  caster.setMatrixAt(0, new Matrix4().makeTranslation(15, 0, 0));
  caster.instanceMatrix.needsUpdate = true;
  assert.equal(stirsOf(0, 0, 0, 10), 0);

  // a caster taken out of the scene stays listed until the list is forgotten, and then is let go
  caster.setMatrixAt(0, new Matrix4().makeTranslation(1, 0, 0));
  caster.instanceMatrix.needsUpdate = true;
  assert.notEqual(stirsOf(0, 0, 0, 10), 0);
  parent.remove(caster);
  assert.notEqual(stirsOf(0, 0, 0, 10), 0, 'the list stands until it is made again');
  forget();
  assert.equal(stirsOf(0, 0, 0, 10), 0, 'and is made again at once once it is forgotten');
});

test("a beacon's fades are written from the caller's figures", () => {
  const options = { camera: new PerspectiveCamera(), ground: () => 0, heightProbe: async () => 0, time: { value: 0 }, night: { value: 0 } };
  const usual = createWaypointBeacons(options).beaconMaterial(new Color(1, 1, 1)).fragmentShader;
  assert.match(usual, /smoothstep\(5\.0, 20\.0, vD\) \* smoothstep\(3\.0, 14\.0, vAxis\)/);
  const own = createWaypointBeacons({ ...options, fades: { near: [2, 8], far: [100, 900], night: 0.2 } }).beaconMaterial(
    new Color(1, 1, 1),
  ).fragmentShader;
  assert.match(own, /smoothstep\(2\.0, 8\.0, vD\) \* smoothstep\(3\.0, 14\.0, vAxis\)/, 'what is not given keeps its default');
  assert.match(own, /mix\(1\.0, 0\.85, smoothstep\(100\.0, 900\.0, vD\)\) \* 0\.7 \* \(1\.0 - 0\.2 \* uNight\)/);
});

test('near the eye only a few beacons are drawn, apart on the screen, the favoured first, and far ones are all drawn', () => {
  const scene = new Scene(),
    camera = new PerspectiveCamera(60, 16 / 9, 0.1, 5000);
  camera.position.set(0, 2, 0);
  camera.lookAt(0, 2, -1);
  scene.add(camera);
  const beacons = createWaypointBeacons({
    camera,
    ground: () => 0,
    heightProbe: () => new Promise(() => {}), // never answers: heights stay as made
    time: { value: 0 },
    night: { value: 0 },
    crowding: { reach: 120, most: 2, apart: 0.1, fadeSeconds: 0.5 },
  });
  const color = new Color(0xffaa33);
  const at = (x, z) => {
    const mesh = beacons.beacon(color);
    mesh.position.set(x, 0, z);
    scene.add(mesh);
    return mesh;
  };
  const near = at(-6, -20),
    second = at(8, -30),
    third = at(-20, -40),
    beside = at(8.4, -32), // all but on top of `second` on the screen
    behind = at(0, 25), // off the screen
    far = [at(-60, -300), at(0, -310), at(60, -320)];
  const settle = () => {
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    for (let i = 0; i < 3; i++) beacons.updateBeacons(0.3);
  };
  settle();
  const width = mesh => +mesh.scale.x.toFixed(3);
  assert.deepEqual([near, second, third, beside, behind].map(width), [1, 1, 0, 0, 1]);
  assert.deepEqual(far.map(width), [1, 1, 1], 'far off, as from the air, every beacon is drawn');
  assert.ok(near.scale.y > 1, 'thinning narrows a beacon, its height is its own');

  beacons.favour(third);
  settle();
  assert.deepEqual([near, second, third, beside].map(width), [1, 0, 1, 0], 'the favoured one is drawn first');

  beacons.favour(null);
  scene.remove(near);
  settle();
  assert.deepEqual([second, third, beside].map(width), [1, 1, 0], 'one gone makes room for the next');
});

test('a beacon stands short near the eye only where crowding asks it to', () => {
  const options = { camera: new PerspectiveCamera(), ground: () => 0, heightProbe: async () => 0, time: { value: 0 }, night: { value: 0 } };
  const plain = createWaypointBeacons(options).beaconMaterial(new Color(0xffffff)),
    short = createWaypointBeacons({ ...options, crowding: { shortHeight: 6.5, shortReach: [40, 240] } }).beaconMaterial(
      new Color(0xffffff),
    );
  assert.ok(!plain.vertexShader.includes('tall'));
  assert.match(short.vertexShader, /mix\(6\.5, tall, smoothstep\(40\.0, 240\.0, eye\)\)/);
});

test('a beacon given a look of its own goes out with distance and height over its foot, and shares it with its like', () => {
  const options = { camera: new PerspectiveCamera(), ground: () => 0, heightProbe: async () => 0, time: { value: 0 }, night: { value: 0 } };
  const beacons = createWaypointBeacons({ ...options, fades: { strength: 0.6 } }),
    white = new Color(0xffffff),
    door = { gone: [150, 400], aloft: [20, 60] };
  const plain = beacons.beacon(white),
    first = beacons.beacon(white, null, door),
    second = beacons.beacon(white, 3, { ...door });
  assert.notEqual(plain.material, first.material);
  assert.equal(first.material, second.material, 'one material for every beacon with the same colour and look');
  const shader = first.material.fragmentShader;
  assert.match(shader, /\* \(1\.0 - smoothstep\(150\.0, 400\.0, vD\)\) \* \(1\.0 - smoothstep\(20\.0, 60\.0, vAloft\)\);/);
  assert.match(shader, /\* 0\.6 \*/, 'what the look does not give is the shared look');
  assert.ok(!plain.material.fragmentShader.includes('vAloft)'), 'the shared look never goes out');
  assert.match(first.material.vertexShader, /vAloft = cameraPosition\.y - modelMatrix\[3\]\.y;/);
  const onlyHigh = beacons.beaconMaterial(white, { aloft: [10, 30] }).fragmentShader;
  assert.doesNotMatch(onlyHigh, /1\.0 - smoothstep\([^)]*, vD\)/, 'a look without `gone` keeps every distance');
  assert.match(onlyHigh, /\(1\.0 - smoothstep\(10\.0, 30\.0, vAloft\)\)/);
});

test('crowded-out, out-of-range (`gone`) and high (`aloft`) beacons hide their meshes and restore when back in range', () => {
  const camera = new PerspectiveCamera(50, 1.5, 1, 10000),
    scene = new Group();
  camera.position.set(0, 2, 0);
  camera.lookAt(0, 2, -20);
  const beacons = createWaypointBeacons({
    camera,
    ground: () => 0,
    heightProbe: async () => 10,
    time: { value: 0 },
    night: { value: 0 },
    crowding: { reach: 200, most: 1, apart: 0.2, fadeSeconds: 0.2 },
  });
  const door = { gone: [100, 300], aloft: [20, 50] };
  const close = beacons.beacon(new Color(0xffffff), null, door),
    crowded = beacons.beacon(new Color(0xffffff), null, door),
    externalOff = beacons.beacon(new Color(0xffffff), null, door);
  close.position.set(0, 0, -20);
  crowded.position.set(0, 0, -30);
  externalOff.position.set(0, 0, -10);
  externalOff.visible = false;
  scene.add(close, crowded, externalOff);
  const tick = () => {
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    for (let i = 0; i < 4; i++) beacons.updateBeacons(0.2);
  };
  tick();
  assert.equal(close.visible, true);
  assert.equal(crowded.visible, false, 'narrowed-away beacon skips drawing');
  assert.equal(externalOff.visible, false, 'externally hidden beacon stays hidden');

  camera.position.set(0, 2, 400);
  tick();
  assert.equal(close.visible, false, 'beacon past gone[1] skips drawing');

  camera.position.set(0, 60, 0);
  tick();
  assert.equal(close.visible, false, 'beacon past aloft[1] skips drawing');

  camera.position.set(0, 2, 0);
  tick();
  assert.equal(close.visible, true, 'beacon returns when back within gone and aloft');
  assert.equal(externalOff.visible, false, 'external hide is preserved across range changes');
});
