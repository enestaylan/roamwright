import * as THREE from 'three';
import { createDayCycle } from 'roamwright/rendering/sky/day-cycle.js';
import { createSurfaceMaterialFactory } from 'roamwright/rendering/materials/surface-material.js';
import { createClothMaterial } from 'roamwright/rendering/materials/cloth-material.js';
import { createFacadeGlassMaterial } from 'roamwright/rendering/materials/facade-glass-material.js';
import { createStainMaterial } from 'roamwright/rendering/materials/stain-material.js';
import { createSurfaceTextures, fillPixels } from 'roamwright/math/textures/surface-textures.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

function makeTex(make) {
  const data = fillPixels({ size: 32, make });
  const tex = new THREE.DataTexture(data, 32, 32);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function coloredBox(w, h, d, rgb) {
  const g = new THREE.BoxGeometry(w, h, d);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = rgb[0];
    col[i * 3 + 1] = rgb[1];
    col[i * 3 + 2] = rgb[2];
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

export function run(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas });
  const size = 96;
  const target = new THREE.WebGLRenderTarget(size, size);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 60);
  camera.position.set(0, 2.2, 8.5);
  camera.lookAt(0, 1.5, 0);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x7090b0, 0.002);

  const surfU = {
    uNight: { value: 0 },
    uNightSky: { value: 1 },
    uGas: { value: new THREE.Color(0.3, 0.9, 0.7) },
    uTime: { value: 0 },
    uSky: { value: new THREE.Color(0.5, 0.65, 0.8) },
    uLitShare: { value: 1 },
    uLampMap: { value: null },
    uLampR: { value: new THREE.Vector4(0, 0, 0, 0) },
    uGasWash: { value: 0 },
    uDamp: { value: 0 },
    uSunLight: { value: 1 },
    uDust: { value: 0 },
    uGroundLift: { value: 0.16 },
    uHorizonLight: { value: new THREE.Vector4(0, 1, 0, 0) },
  };

  const cycle = createDayCycle({ scene, camera, renderer, surfaceUniforms: surfU });
  cycle.env.flow = false;
  cycle.sun.castShadow = false;

  const textures = createSurfaceTextures({ noise: createNoise(7), hash2: createHash(7) });
  const stoneTex = makeTex(textures.ashlar);
  const basaltTex = makeTex(textures.basalt);
  const tileTex = makeTex(textures.roofTiles);
  const { surfaceMaterial } = createSurfaceMaterialFactory({ uniforms: surfU, shadowedTranslucency: false });

  const wallMat = surfaceMaterial({ kind: 'wall', tex: stoneTex, timber: 1, storey: 2.8, windowW: 1.0, windowH: 1.2 });
  const tileMat = surfaceMaterial({ kind: 'tile', vc: true, tex: tileTex, scale: 0.3, gain: 2.2 });
  const stoneMat = surfaceMaterial({ kind: 'tri', vc: true, tex: basaltTex, moss: 0.5, beds: 3, night: true });
  const clothMat = createClothMaterial({ weaveTexture: stoneTex, crumpleTexture: basaltTex, uniforms: surfU, shadowedTranslucency: false });
  const glassMat = createFacadeGlassMaterial({ uniforms: surfU });
  const stainMat = createStainMaterial();

  const wallGeo = new THREE.BoxGeometry(1, 1, 1);
  const wall = new THREE.InstancedMesh(wallGeo, wallMat, 1);
  wall.setMatrixAt(0, new THREE.Matrix4().compose(new THREE.Vector3(-2.2, 2, 0), new THREE.Quaternion(), new THREE.Vector3(3.2, 4, 2)));
  const roof = new THREE.Mesh(coloredBox(2.2, 1.2, 1.8, [0.55, 0.25, 0.18]), tileMat);
  roof.position.set(1.8, 3.2, 0);
  roof.rotation.z = -0.4;
  const rock = new THREE.Mesh(coloredBox(2, 1.8, 1.8, [0.35, 0.36, 0.38]), stoneMat);
  rock.position.set(1.8, 1.0, 0);
  const cloth = new THREE.Mesh(coloredBox(1.8, 0.9, 0.1, [0.75, 0.32, 0.24]), clothMat);
  cloth.position.set(0, 2.8, 1.8);
  const glass = new THREE.Mesh(coloredBox(1.4, 1.4, 0.1, [0.9, 0.72, 0.35]), glassMat);
  glass.position.set(0, 1.2, 1.8);
  const stain = new THREE.Mesh(coloredBox(1.4, 1.2, 0.05, [0.4, 0.3, 0.2]), stainMat);
  stain.position.set(-2.2, 1.0, 1.1);
  scene.add(wall, roof, rock, cloth, glass, stain);

  renderer.setRenderTarget(target);
  function sampleAt(hour) {
    cycle.env.time = hour;
    cycle.update(0.05);
    surfU.uNight.value = cycle.env.night;
    renderer.render(scene, camera);
    const pixels = new Uint8Array(size * size * 4);
    renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
    let sum = 0;
    for (let i = 0; i < pixels.length; i += 4) sum += pixels[i] + pixels[i + 1] + pixels[i + 2];
    return { pixels, mean: sum / (size * size * 3) };
  }

  try {
    const day = sampleAt(0.5);
    const night = sampleAt(0.95);
    if (day.mean < 12) throw Error('Day frame too dark: ' + day.mean.toFixed(1));
    if (night.mean >= day.mean) throw Error('Night frame should be dimmer than day: ' + night.mean.toFixed(1));
    if (day.pixels.every((v, i) => Math.abs(v - night.pixels[i]) <= 2)) throw Error('Day and night frames identical');
    return `PASS day cycle, wall/tile/stone/cloth/glass/stain rendered (day ${day.mean.toFixed(1)}, night ${night.mean.toFixed(1)})`;
  } finally {
    for (const m of [wall, roof, rock, cloth, glass, stain]) m.geometry.dispose();
    for (const mat of [wallMat, tileMat, stoneMat, clothMat, glassMat, stainMat]) mat.dispose();
    stoneTex.dispose();
    basaltTex.dispose();
    tileTex.dispose();
    cycle.dispose();
    target.dispose();
    renderer.dispose();
  }
}
