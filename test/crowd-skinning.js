import * as THREE from 'three';
import { MIDDLE } from 'roamwright/geometry/people/crowd-own.js';
import { CROWD_POSE_WIDTH } from 'roamwright/rendering/people/crowd-rig.js';
import {
  applyCrowdSkinning,
  bakeCrowdFrame,
  castCrowdShadow,
  createCrowdBatch,
  growCrowdBatch,
} from 'roamwright/rendering/people/crowd-skinning.js';
import { createTextureBandUploader } from 'roamwright/rendering/gpu/textures.js';

// a shape's four numbers of six bits, each in the middle (geometry/people/crowd-own.js)
const MADE = MIDDLE * (1 + 64 + 4096 + 262144);

export function run(canvas) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const count = geometry.attributes.position.count;
  geometry.setAttribute('aJoints', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
  geometry.setAttribute('aWeight', new THREE.Float32BufferAttribute(new Float32Array(count).fill(1), 1));
  geometry.setAttribute('aPalette', new THREE.Float32BufferAttribute(new Float32Array(count).fill(1), 1));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(count * 3).fill(1), 3));
  const tex = (data, width) => {
    const texture = new THREE.DataTexture(data, width, 1, THREE.RGBAFormat, THREE.FloatType);
    texture.needsUpdate = true;
    return texture;
  };
  const pose = new Float32Array([1, 0, 0, 0.25, 0, 1, 0, 0, 0, 0, 1, 0, 0.2, 0.4, 1, 1]);
  // the texels that end a row begin at the fourth: the cloth, two not used here, and one's own, as the body was made
  const ends = [...Array(8).fill(0), MADE, MADE, 0, MIDDLE * 1024];
  const poseUniform = { value: tex(new Float32Array([...pose, ...ends]), 7) };
  const baked = { geo: geometry, vertices: new Float32Array(count * 4), k: 0 };
  bakeCrowdFrame(baked, pose);
  if (baked.k !== count * 4) throw new Error('Missing baked vertices');
  const walk = tex(baked.vertices, count);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 10);
  camera.position.z = 2;
  const renderer = new THREE.WebGLRenderer({ canvas });
  renderer.setSize(80, 80, false);
  const target = new THREE.WebGLRenderTarget(80, 80);
  renderer.setRenderTarget(target);
  const shaders = bakedMotion => {
    const material = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true });
    const depth = new THREE.MeshDepthMaterial();
    const distance = new THREE.MeshDistanceMaterial();
    for (const mat of [material, depth, distance]) {
      mat.onBeforeCompile = shader =>
        applyCrowdSkinning(shader, {
          poseUniform,
          walk: bakedMotion ? walk : null,
          depth: mat !== material,
          paletteOffset: 3,
        });
      mat.customProgramCacheKey = () => (bakedMotion ? 'baked poses' : 'live poses');
    }
    return [material, depth, distance];
  };
  scene.add(new THREE.AmbientLight(0xffffff, 2));
  const [nearMat, nearDepth, nearDistance] = shaders(false);
  const [farMat, farDepth, farDistance] = shaders(true);
  const near = createCrowdBatch(scene, geometry.clone(), {
    name: 'weighted',
    capacity: 1,
    material: nearMat,
    casting: [nearDepth, nearDistance],
  });
  const far = createCrowdBatch(scene, geometry.clone(), { name: 'baked', capacity: 1, material: farMat, casting: [farDepth, farDistance] });
  const silent = shaders(false)[0];
  silent.colorWrite = false;
  const first = createCrowdBatch(scene, geometry.clone(), {
    name: 'depth first',
    capacity: 1,
    material: nearMat,
    casting: [nearDepth, nearDistance],
    casts: false,
    depthFirst: silent,
  });
  near.mesh.count = 1;
  castCrowdShadow(scene, near, geometry.clone(), [nearDepth, nearDistance]);
  const light = new THREE.DirectionalLight(0xffffff);
  light.castShadow = true;
  light.position.set(0, 0, 4);
  scene.add(light);
  const read = () => {
    const pixels = new Uint8Array(80 * 80 * 4);
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, 80, 80, pixels);
    if (!pixels.some((x, i) => i % 4 === 2 && x > 0)) throw Error('Expected a visible blue crowd');
    return pixels;
  };
  try {
    const weighted = read();
    near.mesh.count = 0;
    first.mesh.count = first.first.count = 1;
    const drawnFirst = read();
    if (!drawnFirst.every((x, i) => x === weighted[i])) throw Error('The depth drawn first changed the picture');
    first.mesh.count = first.first.count = 0;
    far.mesh.count = 1;
    const sampled = read();
    if (!sampled.every((x, i) => x === weighted[i])) throw Error('Live and baked pose pixels differ');
    near.mesh.count = near.shadow.count = 1;
    renderer.shadowMap.enabled = true;
    renderer.render(scene, camera);
    if (renderer.getContext().getError()) throw Error('Crowd shadow compilation failed');

    // In-place crowd batch growth + banded pose texture upload: sibling static geometry stays valid and the appended row renders.
    renderer.shadowMap.enabled = false;
    far.mesh.count = 0;
    near.shadow.count = 0;
    const rowFloats = CROWD_POSE_WIDTH * 4;
    const grownPose = new Float32Array(rowFloats * 2);
    grownPose.set([...pose, ...ends], 0);
    // Row 1: same transform, green tint (0.1, 0.9, 0.1) so pixels clearly distinguish row 1 from blue row 0.
    grownPose.set([1, 0, 0, 0.25, 0, 1, 0, 0, 0, 0, 1, 0, 0.1, 0.9, 0.1, 1, ...ends], rowFloats);
    const bandTex = new THREE.DataTexture(grownPose, CROWD_POSE_WIDTH, 2, THREE.RGBAFormat, THREE.FloatType);
    const uploadBand = createTextureBandUploader(renderer);
    uploadBand(bandTex, 0, 1);
    uploadBand(bandTex, 1, 1);
    poseUniform.value.dispose();
    poseUniform.value = bandTex;
    near.count = 1;
    growCrowdBatch(scene, near, 4);
    near.mesh.count = 1;
    near.rows.array[0] = 1;
    near.rows.array[1] = 1;
    near.rows.needsUpdate = true;
    const grownPixels = new Uint8Array(80 * 80 * 4);
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, 80, 80, grownPixels);
    if (!grownPixels.some((x, i) => i % 4 === 1 && x > grownPixels[i + 1] + 40)) {
      throw Error('Expected grown crowd batch to render green tint from appended pose row');
    }
    if (renderer.getContext().getError()) throw Error('Crowd batch growth WebGL error');
  } finally {
    renderer.dispose();
    target.dispose();
    poseUniform.value.dispose();
    walk.dispose();
  }
  return 'PASS crowd pose baking, rendering, palette, shadow and the depth drawn first';
}
