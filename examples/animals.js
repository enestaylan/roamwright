import * as THREE from 'three';
import {
  buildCamel,
  buildCanine,
  buildCattle,
  buildFenceRing,
  caninePose,
  createDaylightSky,
  createDragonFigure,
  createHouseKit,
  createHouseKitMaterials,
  createHouseKitMeshes,
  createOrbitCamera,
  dragonPose,
  GeometryBuilder,
  horsePose,
  rigHorse,
  scatterTrees,
  scatterTussocks,
} from 'roamwright';
import { sstep } from 'roamwright/math/scalar.js';
import { C, TRS } from 'roamwright/geometry/primitives.js';
import { sweepTube } from 'roamwright/geometry/swept-tube.js';
import { createProps } from 'roamwright/geometry/props.js';
import { createHeightfieldMesh } from 'roamwright/geometry/heightfield.js';
import { initExample } from './stage.js';

const { canvas, renderer, camera, scene, worldGroup, seed, random, noise, hash, shapes } = initExample({
  fallbackSeed: 42,
  fov: 38,
});
const options = { noise };
const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 });
const pick = list => list[Math.floor(random() * list.length)];
const HORSE_COATS = [0x6e4a32, 0x3a2a1e, 0x8c5b34, 0xb0a99e, 0x261e18, 0xb58d54],
  CLOTHS = [0x6e2b26, 0x2a3c5e, 0x485c2c];

// Level paddock interior rising gently into green hills outside the timber fence.
function groundAt(x, z) {
  const r = Math.hypot(x, z);
  return sstep(17, 68, r) * (9 * noise.fbm(x * 0.016, z * 0.016, 4, 19) + 3.5 * noise.ridged(x * 0.011, z * 0.011, 3, 7));
}

const grassCol = new THREE.Color(0x6c7e4a),
  meadowCol = new THREE.Color(0x88945b),
  wornCol = new THREE.Color(0xa69873);
const ground = createHeightfieldMesh({
  size: 260,
  segs: 140,
  heightAt: groundAt,
  colorAt: (x, y, z, up, out) => {
    const r = Math.hypot(x, z);
    const g = noise.fbm(x * 0.055, z * 0.055, 3, 5);
    const track = 1 - sstep(1.2, 3.2, Math.abs(r - 12));
    out.copy(grassCol).lerp(meadowCol, g);
    out.lerp(wornCol, track * 0.48);
    out.multiplyScalar(0.86 + 0.24 * noise.vnoise(x * 0.16, z * 0.16, 23));
  },
});
worldGroup.add(ground);

// Timber post-and-rail paddock fence and watering trough.
buildFenceRing({ parent: worldGroup, groundAt, radius: 16.5, posts: 28, random, postHeight: 1.28, railHeights: [0.48, 0.92] });

// Haycock and farm well beside the back fence.
const houseKit = createHouseKit({ shapes });
const props = createProps({ houseKit, shapes, vnoise: noise.vnoise, hash, horse: () => {} });
const propKit = houseKit.kitNew();
houseKit.kitAt(propKit, -11, groundAt(-11, -7.5), -7.5, 0.3, false, props.propWell, random);
houseKit.kitAt(propKit, 11.5, groundAt(11.5, -7), -7, -0.4, false, (B, R) => props.propWoodpile(B, R), random);
const propGroup = new THREE.Group();
createHouseKitMeshes({ materials: createHouseKitMaterials({ doubleSide: true }) }).kitStatic(propKit, propGroup);
worldGroup.add(propGroup);
const hayBuilder = new GeometryBuilder();
props.haycock(hayBuilder, false);
const hayMesh = hayBuilder.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), propGroup);
hayMesh.position.set(8.8, 0, -6.2);

// Trees and meadow tussocks outside and along the fence line.
const { material: leafMat } = scatterTrees({
  parent: worldGroup,
  noise,
  hash,
  seed,
  random,
  groundAt,
  attempts: 75,
  maxPerSpecies: 26,
  scaleRange: [0.85, 0.65],
  sample: () => {
    const a = random() * Math.PI * 2;
    const r = 21 + random() * 48;
    const tx = Math.cos(a) * r;
    const tz = Math.sin(a) * r;
    return tz > 14 && Math.abs(tx) < 16 ? null : [tx, tz];
  },
});

scatterTussocks({
  parent: worldGroup,
  seed: seed * 11,
  random,
  groundAt,
  count: 60,
  attempts: 90,
  scaleRange: [0.75, 0.5],
  material: leafMat,
  sample: () => {
    const a = random() * Math.PI * 2;
    const r = 9 + random() * 14;
    const tx = Math.cos(a) * r;
    const tz = Math.sin(a) * r;
    return tz > 4 && Math.abs(tx) < 8 ? null : [tx, tz];
  },
});

const shown = mesh => {
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return mesh;
};

// Arrange horses, cattle, sheep and the pack camel facing three-quarter toward the sunlit camera.
const beasts = [];
const place = (beast, x, z, yaw, ring = 0, speed = 0) => {
  beast.mesh.material = skin;
  beast.mesh.position.set(x, 0, z);
  beast.mesh.rotation.y = yaw;
  worldGroup.add(shown(beast.mesh));
  beasts.push({ beast, ring, speed, angle: 0.7 + random() * 0.4 });
};
place(rigHorse(skin, pick(HORSE_COATS), pick(CLOTHS), true, 'riding', true, [2, 0], null, options), -6.2, -1.6, 0.55);
place(rigHorse(skin, pick(HORSE_COATS), 0, false, 'fine', true, [2, 0], null, options), -3.2, -2.5, 0.35);
place(rigHorse(skin, pick(HORSE_COATS), 0, false, 'draught', true, [2, 0], null, options), 0.1, -2.2, 0.15);
place(rigHorse(skin, 0x5a4a3a, 0x4a3a2a, true, 'mule', true, [2, 0], null, options), 3.3, -1.6, -0.35);
// a barded warhorse: crupper, peytral, crinet and chanfron in steel plate over a dark saddle cloth
place(rigHorse(skin, 0x2e241c, 0x2a2a2c, true, 'riding', true, [2, 0], null, options, 0x767b80), -7.4, -4.6, 0.8);
place(buildCattle('cow', [2, 0], options), -4.8, 3.0, 0.75);
place(buildCattle('ox', [2, 0], options), -1.2, 3.4, 0.35);
place(buildCattle('sheep', [2, 0], options), 1.8, 2.8, -0.25);
place(buildCattle('sheep', [2, 0], options), 3.1, 3.6, -0.7);
place(buildCamel([2, 0], true, options), 6.5, 0.8, -0.75);
place(rigHorse(skin, pick(HORSE_COATS), pick(CLOTHS), true, 'riding', true, [2, 0], null, options), 0, 0, 0, 12.2, 1.65);

const canines = [];
const addCanine = (look, x, z, yaw, ring = 0, speed = 0) => {
  const figure = buildCanine(look, skin, options);
  figure.group.traverse(o => o.isSkinnedMesh && shown(o));
  worldGroup.add(figure.group);
  const a = { rig: figure.rig, group: figure.group, x, y: 0, z, yaw, seed: random(), pose: null, fixY: 0, cur: null, lookAt: null };
  canines.push({ a, ring, speed, angle: 1.1 + random() * 0.4 });
};
addCanine({ breed: 'wolf', h: 0.55, c1: 0x8a7a66, c2: 0x4a4038 }, -2.8, 5.4, 0.45);
addCanine({ breed: 'cur', h: 0.42, c1: 0xc8b090, c2: 0x8a7050 }, 4.5, 5.2, -0.4, 9.6, 2.1);
addCanine({ breed: 'cat', h: 0.22, c1: 0xb8a68a, c2: 0x5a4636 }, 0.4, 5.2, -0.25);

// Two dragons on the dragon kit's skinned bodies: a small green one beating its way round over the paddock, climbing and
// dipping as it goes, and a bronze one standing behind the herd, inside the riding track, with its wings raised, looking about. The green one sets out
// over the herd's far side, in view as the page opens.
const dragonSkin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
const dragons = [];
const addDragon = (look, where, yaw, ring = 0, angle = 0) => {
  const figure = createDragonFigure({ look, material: dragonSkin });
  worldGroup.add(figure.group);
  const a = { ...figure, x: where[0], y: 0, z: where[1], yaw, phase: random() * 6, pose: 'idle', fx_: null };
  dragons.push({ a, yaw, ring, angle, height: ring ? 6.5 : 0, rise: random() * 6 });
};
addDragon({ h: 0.35, c1: 0x4a6a3a, c2: 0x8a7a4a }, [9, 0], 0, 9, -4);
addDragon({ h: 0.4, c1: 0x8a5a2a, c2: 0xd8c090 }, [-0.5, -7.5], Math.PI / 2);

// A serpent on the grass before the bronze dragon, inside the riding track: its body and its head each one skinned tube on a chain of
// bones (`sweepTube` with `spline`), banded along its back and pale along its belly. It glides round a slow circuit, its body
// laid along the circle behind its head and a wave running down its length. `lie` is its centreline's height over the
// paddock's flat ground: its belly, 0.115 m under the line at its thickest, on the grass.
const SERPENT = { at: [5.2, -6.4], ring: 2.2, speed: 1, length: 5.5, bones: 18, lie: 0.11 },
  // the turn from one bone to the next that lays the body along its circuit (radians: a bone's length over the circle's radius)
  SERPENT_BEND = SERPENT.length / (SERPENT.bones - 1) / SERPENT.ring,
  serpent = makeSerpent();
placeSerpent();
worldGroup.add(serpent.group);

// The serpent's head where its circuit has brought it, facing along it.
function placeSerpent() {
  serpent.group.position.set(
    SERPENT.at[0] + Math.cos(serpent.angle) * SERPENT.ring,
    SERPENT.lie,
    SERPENT.at[1] + Math.sin(serpent.angle) * SERPENT.ring,
  );
  serpent.group.rotation.y = -serpent.angle;
}

function makeSerpent() {
  const { length, bones } = SERPENT,
    stations = 7,
    scales = C(0x6a5a3a),
    belly = C(0xd0c09a),
    pale = (u, a) => sstep(0.3, 0.9, -Math.sin(a)), // its underside, the side away from `up`
    body = new GeometryBuilder();
  body.sk = [];
  body.sk2 = [];
  body.skw = [];
  sweepTube(
    body,
    Array.from({ length: stations }, (_, k) => [0, 0, -length / 2 + (length * k) / (stations - 1)]),
    {
      sides: 10,
      color: scales,
      spline: {
        radii: [0.008, 0.04, 0.08, 0.115, 0.11, 0.09, 0.06], // from the tip of its tail to its neck
        bones: (u, out) => {
          const k = Math.min(bones - 1, (u * bones) | 0);
          out[0] = k;
          out[1] = Math.min(bones - 1, k + 1);
          out[2] = 1 - (u * bones - k);
        },
        tint: (u, a) => 1 - 0.45 * sstep(0.2, 0.8, Math.sin(u * 30)) * sstep(0.1, 0.7, Math.sin(a)), // dark bands along its back
        color2: belly,
        mix: pale,
      },
    },
  );
  // its head: wider than its neck and flatter than its body, rounded to the snout, on the neck's bone
  body.bone = bones - 1;
  sweepTube(
    body,
    [
      [0, 0.006, length / 2 - 0.02],
      [0, 0.045, length / 2 + 0.18],
      [0, 0.04, length / 2 + 0.4],
      [0, 0.008, length / 2 + 0.52],
    ],
    {
      sides: 10,
      color: scales,
      spline: { radii: [0.06, 0.105, 0.085, 0.005], caps: [0, 1], flat: 1.35, color2: belly, mix: (u, a) => pale(u, a) * 0.6 },
    },
  );
  for (const side of [-1, 1]) body.add(shapes.sph, C(0x151210), TRS(side * 0.078, 0.075, length / 2 + 0.34, 0.024, 0.024, 0.024));
  const group = new THREE.Group(),
    skin = new THREE.SkinnedMesh(body.build(true), dragonSkin),
    chain = [];
  skin.castShadow = true;
  skin.position.z = -length / 2; // its neck at the group's origin, on the circuit
  for (let k = bones - 1; k >= 0; k--) {
    // the neck is the root of the chain, and every bone back along the body hangs from the one before it
    const bone = new THREE.Bone();
    bone.position.set(0, 0, k === bones - 1 ? length / 2 : -length / (bones - 1));
    (chain[k + 1] ?? skin).add(bone);
    chain[k] = bone;
  }
  skin.updateMatrixWorld(true);
  skin.bind(new THREE.Skeleton(chain));
  group.add(skin);
  return { group, chain, angle: 0 };
}

createDaylightSky({
  scene,
  renderer,
  noise,
  sky: { sunDir: [-0.68, 0.36, 0.64] },
  sunPosition: [-22, 24, 18],
  shadowRadius: 24,
  shadowFar: 90,
  normalBias: 0.03,
  fogColor: 0xd3ded9,
  fogDensity: 0.0042,
});

const views = {
  paddock: { eye: [-7.5, 4.4, 14.5], target: [0.3, 1.15, 0.6] },
  horses: { eye: [-6.5, 2.7, 6.2], target: [-1.6, 1.25, -2.0] },
  warhorse: { eye: [-3.6, 1.8, -7.4], target: [-7.4, 1.15, -4.4] },
  pasture: { eye: [7.5, 3.2, 10.5], target: [2.2, 1.15, 2.0] },
  canines: { eye: [-1.4, 1.4, 9.4], target: [-0.8, 0.5, 5.2] },
  dragon: { eye: [1.5, 2.4, -15.4], target: [0.4, 2.3, -7.4] },
  serpent: { eye: [1.2, 1.4, -3.7], target: [5.3, 0.2, -6.8] },
};

const rig = createOrbitCamera({
  camera,
  canvas,
  renderer,
  scene,
  views,
  initialView: 'paddock',
  groundAt,
  minClearance: 0.6,
  minDistance: 2.5,
  maxDistance: 55,
  baseFov: 38,
  maxFov: 64,
  onDraw: () => {},
});

let clock = 0;
function step(dt) {
  clock += dt;
  for (const b of beasts) {
    const { mesh } = b.beast;
    if (b.ring) {
      b.angle += (b.speed * dt) / b.ring;
      mesh.position.set(Math.cos(b.angle) * b.ring, 0, Math.sin(b.angle) * b.ring);
      mesh.rotation.y = -b.angle;
    }
    mesh.updateMatrixWorld(true);
    horsePose(b.beast, dt, clock, b.speed);
  }
  for (const c of canines) {
    const { a } = c;
    if (c.ring) {
      c.angle += (c.speed * dt) / c.ring;
      a.x = Math.cos(c.angle) * c.ring;
      a.z = Math.sin(c.angle) * c.ring;
      a.yaw = -c.angle;
    }
    a.group.position.set(a.x, a.y, a.z);
    a.group.rotation.y = a.yaw;
    caninePose(a, dt, clock, null);
    a.group.updateMatrixWorld(true);
  }
  serpent.angle += (SERPENT.speed * dt) / SERPENT.ring;
  placeSerpent();
  // each bone turns its body inward along the circle (the neck half as far, its first span leaving along the circle's tangent)
  for (let k = 0; k < SERPENT.bones; k++)
    serpent.chain[k].rotation.y =
      (k === SERPENT.bones - 1 ? SERPENT_BEND / 2 : SERPENT_BEND) + 0.2 * Math.sin(clock * 3 - (SERPENT.bones - 1 - k) * 0.62);
  for (const d of dragons) {
    const { a } = d;
    if (d.ring) {
      d.angle += (7 * dt) / d.ring; // seven metres a second along its ring
      a.x = Math.cos(d.angle) * d.ring;
      a.z = Math.sin(d.angle) * d.ring;
      a.yaw = -d.angle;
      d.height = 6.5 + 0.5 * Math.sin(clock * 0.35 + d.rise); // it climbs and dips as it circles
      a.y = d.height;
    } else a.yaw = d.yaw + Math.sin(clock * 0.3) * 0.3;
    // the pose returns the bob of the beat, or how far to lift the body onto its feet: the body's middle stands `alt` over the
    // ground (its height in flight, nothing as it stands)
    const lift = dragonPose(a, dt, clock, d.ring ? d.height : 0);
    a.group.position.set(a.x, (d.ring ? d.height : groundAt(a.x, a.z)) + lift, a.z);
    a.group.rotation.set(a.pit + a.rear, a.ys, a.bank + a.roll, 'YXZ');
  }
}
for (let i = 0; i < 60; i++) step(1 / 30);

let last = performance.now();
function frame(now) {
  // a frame's own stamp can be a moment before the clock was last read: no step runs backwards
  step(Math.min(0.05, Math.max(0, (now - last) / 1000)));
  last = now;
  rig.clampCamera();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
