// The heads of the kit's beasts close to, clawed and hoofed, on the page of the animal kit: test/animal-kit.html?head=<kind>[,<kind>...]. The address may also ask for:
//   angles=0,45,90   a view to each (degrees round, 0 the front); every kind is a row
//   half=1.05        half the height framed, in lengths of the head; dist=9 the eye's distance, in the same; up=0.1 how far above it stands
//   rise=0       how far above the head's middle it looks, in the same
//   body             the whole animal and not its head
//   gape=0.25    how far its mouth is open, radians
//   pant         a canine panting, its tongue out
//   left         left to itself, it may wash or stretch (it stands otherwise)
//   light=sun, shade or night     t=0 the moment of its bearing, in seconds     far=0..2 the detail it is drawn at     clay unpainted
//   cost=200     also times that many frames of the first view, and gives the milliseconds of one
import * as THREE from 'three';
import { BONE } from 'roamwright/motion/animals/quadruped-rig.js';
import { breedOf } from 'roamwright/geometry/animals/animal-canine-breeds.js';
import { buildCanine } from 'roamwright/rendering/animals/animal-canine-figure.js';
import { buildCattle } from 'roamwright/rendering/animals/animal-cattle-figure.js';
import { canineBodies } from 'roamwright/geometry/animals/canine-body.js';
import { cattleBuild } from 'roamwright/geometry/animals/cattle-breeds.js';
import { cattleJoints } from 'roamwright/geometry/animals/cattle-body.js';
import { caninePose } from 'roamwright/motion/animals/animal-canine-bearing.js';
import { createClothTextures } from 'roamwright/math/textures/cloth-textures.js';
import { canineHabit } from 'roamwright/motion/animals/canine-habits.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { horsePose } from 'roamwright/motion/animals/animal-bearing.js';
import { createSurfaceMaterialFactory } from 'roamwright/rendering/materials/surface-material.js';
import { pixelTexture } from 'roamwright/rendering/gpu/textures.js';
import { HEADS } from './animal-looks.js';

const LIGHTS = {
  sun: { back: 0x7d8a72, sky: [0xcfdcec, 0x6a6a4c, 1.1], key: [0xfff0dc, 3.2, [-0.5, 0.75, 0.6]], env: 0.4 },
  shade: { back: 0x8d979c, sky: [0xd8e4f2, 0x7a7064, 2.2], key: [0xdfe8f4, 0.4, [0.2, 0.9, 0.35]], env: 0.6 },
  night: { back: 0x0b0d12, sky: [0x26324a, 0x0a0806, 0.5], key: [0xff9a4a, 2.2, [-0.45, 0.3, 0.6]], env: 0.05 },
};

// What a wet eye mirrors: a pale sky over dull ground.
function mirrored(renderer) {
  const sky = new THREE.Scene(),
    dome = new THREE.SphereGeometry(10, 32, 16),
    tone = [];
  for (let i = 0; i < dome.attributes.position.count; i++) {
    const y = dome.attributes.position.getY(i) / 10;
    tone.push(...(y > 0 ? [0.55 + 0.35 * (1 - y), 0.68 + 0.27 * (1 - y), 0.92] : [0.2, 0.18, 0.12]));
  }
  dome.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3));
  sky.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  return new THREE.PMREMGenerator(renderer).fromScene(sky).texture;
}

// How long a frame of it takes, in milliseconds: the least of five runs of `frames` frames, the last one's picture waited for.
function cost(renderer, scene, camera, frames) {
  const gl = renderer.getContext(),
    pixel = new Uint8Array(4);
  let least = Infinity;
  for (let run = 0; run < 5; run++) {
    const began = performance.now();
    for (let i = 0; i < frames; i++) renderer.render(scene, camera);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    least = Math.min(least, (performance.now() - began) / frames);
  }
  return Math.round(least * 1000) / 1000;
}

// A clawed beast standing: what is drawn of it, its size in metres to a withers height, the middle of its head and how much of it a view takes in.
function clawed(look, material, options, { far, until: asked, pose, seed, left, gape, pant }) {
  const bodies = canineBodies(look, far, options),
    { group, hi, rig } = buildCanine(look, material, options, bodies),
    actor = { rig, group, pose, seed, x: 0, y: 0, z: 0, yaw: 0, fixY: null, speed: 0 },
    size = look.h * 1.42;
  let until = asked;
  if (pant)
    while (
      canineHabit(seed, until, breedOf(look, options).ease > 0).kind !== 'pant' ||
      canineHabit(seed, until, breedOf(look, options).ease > 0).on < 1
    )
      until += 0.1;
  for (let t = until - 0.5; t <= until; t += 1 / 60) caninePose(actor, 1 / 60, t, null, left || pant ? () => 0 : null);
  if (gape) rig.bones[BONE.jaw].rotation.x = gape - (rig.gape ?? 0);
  group.updateMatrixWorld(true);
  const { kin } = breedOf(look, options),
    long = kin === 'swine' ? rig.joints[BONE.lip].map((v, i) => v - rig.joints[BONE.head][i]) : null, // a head a third of the beast
    middle = long ? long.map(v => 0.6 * v) : [0, 0.05 * 0.4 * 1.42, 0.45 * 0.4 * 1.42];
  return {
    group,
    size,
    triangles: hi.geometry.attributes.position.count / 3,
    head: rig.bones[BONE.head].localToWorld(new THREE.Vector3(...middle)),
    span: (long ? (1.12 * Math.hypot(...long)) / 1.42 : kin === 'cat' ? 0.4 : 0.36) * size,
  };
}

// A hoofed one, as `clawed` gives the others.
function hoofed(look, material, options, { far, until }) {
  const beast = buildCattle(look.build, [far, far], options, { seed: look.seed ?? 1, colour: look.colour }),
    { joints, muzzle, height: size } = cattleJoints(cattleBuild(look.build, options)),
    from = joints[BONE.head],
    along = muzzle.map((v, i) => v - from[i]);
  beast.mesh.material = material;
  beast.rig.seed = 7;
  for (let t = until - 0.5; t <= until; t += 1 / 60) horsePose(beast, 1 / 60, t, 0);
  beast.mesh.updateMatrixWorld(true);
  return {
    group: beast.mesh,
    size,
    triangles: beast.near.attributes.position.count / 3,
    head: beast.rig.bones[BONE.head].localToWorld(new THREE.Vector3(...along.map(v => 0.45 * v))),
    span: 1.05 * Math.hypot(...along),
  };
}

/**
 * Draws the heads the address asks for on the canvas, a row for each kind and a column for each view.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {URLSearchParams} ask What the address asks for (see above).
 * @returns {Promise<string>} The triangles of each kind and how long it took to build, as JSON.
 */
export async function showHeads(canvas, ask) {
  const number = (name, given) => Number(ask.get(name) ?? given),
    kinds = ask.get('head').split(','),
    angles = (ask.get('angles') ?? '0,45,90').split(',').map(Number),
    light = LIGHTS[ask.get('light') ?? 'sun'],
    whole = ask.has('body'),
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(number('fine', 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setScissorTest(true);
  const { fbm, vnoise } = createNoise(5),
    options = { noise: { fbm, vnoise } },
    crumple = pixelTexture(256, createClothTextures({ seed: 3 }).crumple(), { data: true }),
    grey = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1),
    { surfaceMaterial } = createSurfaceMaterialFactory({
      shadowedTranslucency: false,
      uniforms: {
        ...{
          uNight: { value: ask.get('light') === 'night' ? 1 : 0 },
          uNightSky: { value: 1 },
          uTime: { value: 0 },
          uDamp: { value: 0 },
          uSunLight: { value: 1 },
        },
        ...{
          uGas: { value: new THREE.Color(1, 0.72, 0.38) },
          uGasWash: { value: 0 },
          uLampMap: { value: null },
          uLampR: { value: new THREE.Vector4() },
        },
      },
    }),
    hide = surfaceMaterial({ kind: 'tri', skin: true, vc: true, tex: grey, folds: [grey, crumple], relief: false, side: THREE.DoubleSide }),
    clay = new THREE.MeshStandardMaterial({ color: 0xb59a86, roughness: 0.7, side: THREE.DoubleSide }),
    environment = mirrored(renderer),
    counts = {};
  grey.needsUpdate = true;
  kinds.forEach((kind, row) => {
    const look = HEADS[kind] ?? { breed: kind, h: 0.6 },
      began = performance.now(),
      shown = (look.build ? hoofed : clawed)(look, ask.has('clay') ? clay : hide, options, {
        far: number('far', 2),
        until: number('t', 0.5),
        pose: ask.get('pose') ?? 'idle',
        seed: number('seed', 0.3),
        left: ask.has('left'),
        gape: number('gape', 0),
        pant: ask.has('pant'),
      }),
      took = Math.round(performance.now() - began);
    counts[kind] = { triangles: shown.triangles, took };
    const scene = new THREE.Scene(),
      { group, size } = shown,
      span = whole ? 1.05 * size : shown.span,
      middle = whole ? new THREE.Vector3(0, 0.55 * size, 0.05 * size) : shown.head.add(new THREE.Vector3(0, number('rise', 0) * span, 0)),
      rows = new THREE.Group(),
      [sky, ground, strength] = light.sky,
      [tint, power, from] = light.key,
      key = new THREE.DirectionalLight(tint, power);
    scene.background = new THREE.Color(light.back);
    scene.environment = environment;
    scene.environmentIntensity = light.env;
    key.position
      .set(...from)
      .multiplyScalar(4 * size)
      .add(middle);
    key.target.position.copy(middle);
    key.castShadow = true;
    key.shadow.mapSize.set(4096, 4096);
    Object.assign(key.shadow.camera, {
      left: -1.4 * size,
      right: 1.4 * size,
      top: 1.4 * size,
      bottom: -1.4 * size,
      near: 0.1 * size,
      far: 9 * size,
    });
    key.shadow.normalBias = 0.002 * size;
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(30 * size, 48),
      new THREE.MeshStandardMaterial({ color: 0x74804e, roughness: 1 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    rows.add(new THREE.HemisphereLight(sky, ground, strength), key, key.target);
    scene.add(rows, group, floor);
    const wide = innerWidth / angles.length,
      high = innerHeight / kinds.length,
      half = number('half', whole ? 0.75 : 0.72) * span,
      dist = number('dist', 9) * span,
      camera = new THREE.PerspectiveCamera((2 * Math.atan(half / dist) * 180) / Math.PI, wide / high, 0.02 * size, 90 * size);
    angles.forEach((angle, i) => {
      const a = (angle * Math.PI) / 180;
      camera.position.set(Math.sin(a) * dist, number('up', 0.08) * dist, Math.cos(a) * dist).add(middle);
      camera.lookAt(middle);
      renderer.setViewport(i * wide, innerHeight - (row + 1) * high, wide, high);
      renderer.setScissor(i * wide, innerHeight - (row + 1) * high, wide, high);
      renderer.render(scene, camera);
      if (ask.has('cost') && !i) counts[kind].frame = cost(renderer, scene, camera, number('cost', 200));
    });
  });
  return JSON.stringify(counts);
}
