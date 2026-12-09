import * as THREE from 'three';
import { geometryView } from '../geometry/builder.js';
import { lerp } from '../math/scalar.js';
import { CROWD_POSE_WIDTH } from './crowd-rig.js';

// Texture-backed bone rows and pre-baked motion feed the same meshes in every render pass.
export function applyCrowdSkinning(shader, { poseUniform, walk = null, depth = false, paletteOffset = 0 }) {
  const distant = !!walk;
  shader.uniforms.uCrowdPose = poseUniform;
  if (distant) shader.uniforms.uCrowdWalk = { value: walk };
  // A member's row of the pose texture is laid out folded: several rows side by side in one row of texels (crowd-batches.js,
  // `foldOf`), so that tens of thousands of members stay within the card's largest texture.
  const common = `/* glsl */
    uniform highp sampler2D uCrowdPose;
    attribute vec2 aCrowdRows;
    ${depth ? '' : 'attribute float aPalette;'}
    ivec2 crowdTexel(int column, int row) {
      int fold = textureSize(uCrowdPose, 0).x / ${CROWD_POSE_WIDTH};
      return ivec2(column + (row % fold) * ${CROWD_POSE_WIDTH}, row / fold);
    }`;
  const animated = `/* glsl */
    attribute float aWeight;
    attribute vec2 aJoints;
    mat4x3 crowdBone(int bone) {
      int b = bone * 3, row = int(aCrowdRows.x);
      vec4 x = texelFetch(uCrowdPose, crowdTexel(b, row), 0);
      vec4 y = texelFetch(uCrowdPose, crowdTexel(b + 1, row), 0);
      vec4 z = texelFetch(uCrowdPose, crowdTexel(b + 2, row), 0);
      return mat4x3(vec3(x.x, y.x, z.x), vec3(x.y, y.y, z.y), vec3(x.z, y.z, z.z), vec3(x.w, y.w, z.w));
    }
    mat4x3 crowdTransform() {
      mat4x3 a = crowdBone(int(aJoints.x));
      if (aWeight > 0.999) return a;
      return a * aWeight + crowdBone(int(aJoints.y)) * (1.0 - aWeight);
    }`;
  const baked = `/* glsl */
    uniform highp sampler2D uCrowdWalk;
    vec4 crowdVertex() { return texelFetch(uCrowdWalk, ivec2(gl_VertexID, int(aCrowdRows.x)), 0); }
    vec3 crowdNormal(float data) {
      vec2 u = vec2(floor(data * (1.0 / 4096.0)), mod(data, 4096.0)) * (2.0 / 4095.0) - 1.0;
      vec3 n = vec3(u, 1.0 - abs(u.x) - abs(u.y));
      if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * (step(0.0, n.xy) * 2.0 - 1.0);
      return normalize(n);
    }`;
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + common + (distant ? baked : animated));
  if (depth) {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      distant ? 'vec3 transformed = crowdVertex().xyz;' : 'vec3 transformed = crowdTransform() * vec4(position, 1.0);',
    );
  } else {
    const normals = distant
      ? 'vec4 crowdPose = crowdVertex(); objectNormal = crowdNormal(crowdPose.w);'
      : 'mat4x3 crowdPose = crowdTransform(); objectNormal = crowdPose * vec4(objectNormal, 0.0);';
    const position = distant ? 'crowdPose.xyz' : 'crowdPose * vec4(position, 1.0)';
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <color_vertex>',
        `/* glsl */
#include <color_vertex>
        if (aPalette > 0.5) vColor.rgb *= texelFetch(uCrowdPose, crowdTexel(${paletteOffset} + int(aPalette) - 1, int(aCrowdRows.y)), 0).rgb;`,
      )
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + normals)
      .replace('#include <begin_vertex>', `/* glsl */ vec3 transformed = ${position};`);
  }
}

/**
 * Where a batch's depth is drawn alone in the drawing order: before everything left at the default order, so that no opaque
 * surface a crowd figure hides (the figure's own far side, a figure behind it, the ground under the rows) is shaded for nothing.
 */
export const CROWD_DEPTH_FIRST_ORDER = -1;

/**
 * Makes an instanced crowd batch: a mesh of at most `max` instances, posed by rows of the pose texture (`aCrowdRows`: the
 * frame of the walk, and the member's own row), drawn with `material` and casting shadows through `depth` and `distance`.
 *
 * Given `depthFirst` (the batch's colour material with its colour writes off) the batch also draws its depth alone, first:
 * a second mesh over the same geometry and the same instance matrices, so that the colour draw rejects every fragment it
 * cannot show before the fragment shader runs. It is the colour material itself because its depth must be the colour draw's
 * own to the bit: a fragment a hair farther would fail the depth test and leave a hole.
 *
 * @param {THREE.Scene} scene Scene receiving the meshes.
 * @param {THREE.BufferGeometry} geometry Figure geometry in the crowd layout (`geometry/crowd-weld.js`); it receives `aCrowdRows`.
 * @param {number} max Instances the batch can hold.
 * @param {THREE.Material} material Colour material, patched with `applyCrowdSkinning`.
 * @param {[THREE.Material, THREE.Material]} casting The shadow map's depth and distance materials, patched the same way.
 * @param {string} name Name of the colour mesh.
 * @param {boolean} [casts=true] Whether the batch casts shadows.
 * @param {THREE.Material|null} [depthFirst=null] The colour material with `colorWrite` off, for the depth drawn first.
 * @returns {{ mesh: THREE.InstancedMesh, first: THREE.InstancedMesh|null, rows: THREE.InstancedBufferAttribute, count: number, shadow: THREE.InstancedMesh|null, shadowRows: THREE.InstancedBufferAttribute|null, shadowCount: number }}
 */
export function createCrowdBatch(scene, geometry, max, material, [depth, distance], name, casts = true, depthFirst = null) {
  const mesh = new THREE.InstancedMesh(geometry, material, max);
  const rows = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aCrowdRows', rows);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.castShadow = casts;
  mesh.receiveShadow = true;
  mesh.count = 0;
  mesh.customDepthMaterial = depth;
  mesh.customDistanceMaterial = distance;
  scene.add(mesh);
  let first = null;
  if (depthFirst) {
    first = new THREE.InstancedMesh(geometry, depthFirst, 0);
    first.instanceMatrix = mesh.instanceMatrix;
    first.name = name + ' depth first';
    first.frustumCulled = false;
    first.castShadow = false;
    first.receiveShadow = mesh.receiveShadow;
    first.renderOrder = CROWD_DEPTH_FIRST_ORDER;
    scene.add(first);
  }
  return { mesh, first, rows, count: 0, shadow: null, shadowRows: null, shadowCount: 0 };
}

/**
 * Attaches a shadow-only instanced proxy mesh to `batch` so shadow passes can render a lighter silhouette
 * geometry—and, when `max > 0`, an independent subset of instances (`batch.shadowCount <= batch.count`) that
 * actually fall inside the active shadow frustum.
 */
export function castCrowdShadow(scene, batch, geometry, [depth, distance], max = 0) {
  const independent = max > 0;
  const mesh = new THREE.InstancedMesh(geometry, batch.mesh.material, independent ? max : 0);
  let held = 0;
  if (independent) {
    const shadowRows = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aCrowdRows', shadowRows);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batch.shadowRows = shadowRows;
    batch.shadowCount = 0;
  } else {
    geometry.setAttribute('aCrowdRows', batch.rows);
    mesh.instanceMatrix = batch.mesh.instanceMatrix;
  }
  mesh.name = batch.mesh.name + ' shadow';
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.count = 0;
  mesh.customDepthMaterial = depth;
  mesh.customDistanceMaterial = distance;
  mesh.onBeforeRender = () => {
    held = mesh.count; // a colour pass draws none of them (the card is given no instances), the shadow pass all
    mesh.count = 0;
  };
  mesh.onAfterRender = () => (mesh.count = held);
  batch.mesh.castShadow = false;
  batch.shadow = mesh;
  scene.add(mesh);
}

/**
 * Publishes the active colour, depth-first and shadow instance counts and uploads only the populated prefix of each dynamic
 * buffer (the depth drawn first reads the colour mesh's own matrices and rows, so it uploads nothing of its own).
 *
 * @param {object} batch Crowd batch created by `createCrowdBatch`.
 * @param {boolean} [depthFirst=true] Whether the depth-first prepass mesh draws this frame.
 */
export function flushCrowdBatch(batch, depthFirst = true) {
  const { mesh, first, rows, count, shadow, shadowRows } = batch;
  mesh.count = count;
  mesh.visible = count > 0;
  if (first) {
    const drawFirst = depthFirst && count > 0;
    first.count = drawFirst ? count : 0;
    first.visible = drawFirst;
  }
  if (count > 0) {
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, count * 16);
    rows.clearUpdateRanges();
    rows.addUpdateRange(0, count * 2);
    mesh.instanceMatrix.needsUpdate = true;
    rows.needsUpdate = true;
  }
  if (!shadow) return;
  const sc = shadowRows ? batch.shadowCount : count;
  shadow.count = sc;
  shadow.visible = sc > 0;
  if (shadowRows && sc > 0) {
    shadow.instanceMatrix.clearUpdateRanges();
    shadow.instanceMatrix.addUpdateRange(0, sc * 16);
    shadowRows.clearUpdateRanges();
    shadowRows.addUpdateRange(0, sc * 2);
    shadow.instanceMatrix.needsUpdate = true;
    shadowRows.needsUpdate = true;
  }
}

// One frame of a faraway figure's walk: each vertex bent by the walker's bones as posed now (row 0 of the pose texture), with its
// normal packed, appended to the walk's texels.
export function bakeCrowdFrame(walk, bones) {
  const { position, normal, aJoints, aWeight } = walk.geo.attributes,
    vertices = walk.vertices;
  let k = walk.k;
  for (let i = 0; i < position.count; i++) {
    const firstJointOffset = aJoints.getX(i) * 12,
      secondJointOffset = aJoints.getY(i) * 12,
      w = aWeight.getX(i);
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    const nx = normal.getX(i),
      ny = normal.getY(i),
      nz = normal.getZ(i);
    const boneComponent = j => lerp(bones[secondJointOffset + j], bones[firstJointOffset + j], w);
    const after = (v, u, q, j) => boneComponent(j) * v + boneComponent(j + 1) * u + boneComponent(j + 2) * q;
    vertices[k++] = after(x, y, z, 0) + boneComponent(3);
    vertices[k++] = after(x, y, z, 4) + boneComponent(7);
    vertices[k++] = after(x, y, z, 8) + boneComponent(11);
    let vx = after(nx, ny, nz, 0),
      vy = after(nx, ny, nz, 4);
    const vz = after(nx, ny, nz, 8),
      scale = Math.abs(vx) + Math.abs(vy) + Math.abs(vz) || 1;
    vx /= scale;
    vy /= scale;
    if (vz < 0) {
      const u = (1 - Math.abs(vy)) * (vx < 0 ? -1 : 1);
      vy = (1 - Math.abs(vx)) * (vy < 0 ? -1 : 1);
      vx = u;
    }
    // Octahedral normals use two twelve-bit values in a float's exact integer range.
    vertices[k++] = Math.round((vx * 0.5 + 0.5) * 4095) * 4096 + Math.round((vy * 0.5 + 0.5) * 4095);
  }
  walk.k = k;
}

/**
 * Creates a shadowed / unshadowed pair of baked-walk instanced far crowd batches for one LOD cut.
 * Strips skinning attributes once the walk texture is baked so no unused joint buffers remain on the GPU.
 *
 * @param {THREE.Scene} scene
 * @param {THREE.BufferGeometry} far
 * @param {THREE.DataTexture} walk
 * @param {number} cap
 * @param {(pass: string, walk: THREE.DataTexture, colourWrites?: boolean) => THREE.Material} crowdMaterial
 * @param {string} label
 * @param {boolean} [prepass=true]
 * @returns {[THREE.InstancedMesh, THREE.InstancedMesh]} `[unshadowed, shadowed]`
 */
export function createFarCrowdPair(scene, far, walk, cap, crowdMaterial, label, prepass = true) {
  far.deleteAttribute('aJoints');
  far.deleteAttribute('aWeight');
  const farMat = crowdMaterial('colour', walk),
    farFirst = prepass ? crowdMaterial('colour', walk, false) : null,
    farCasting = [crowdMaterial('depth', walk), crowdMaterial('distance', walk)];
  return [
    createCrowdBatch(scene, geometryView(far), cap, farMat, farCasting, label + ' outside shadow map', false, farFirst),
    createCrowdBatch(scene, far, cap, farMat, farCasting, label, true, farFirst),
  ];
}

/**
 * Allocates distant, remote, and (when `pressCount > 0`) press far crowd batch pairs, appends them to `batches`,
 * and returns the named batch handles.
 */
export function buildFarCrowdBatches(scene, fars, walkTextures, people, pressCount, crowdMaterial, batches) {
  const [unshadowed, distant] = createFarCrowdPair(scene, fars[0], walkTextures[0], people, crowdMaterial, 'Crowd distant', true);
  const [remoteUnshadowed, remote] = createFarCrowdPair(scene, fars[1], walkTextures[1], people, crowdMaterial, 'Crowd remote', true);
  batches.push(distant, unshadowed, remote, remoteUnshadowed);
  const hasPress = fars.length > 2 && pressCount > 0;
  // Packed press crowds skip the depth-first prepass so dense gatherings do not double their vertex submissions.
  const [pressUnshadowed, press] = hasPress
    ? createFarCrowdPair(scene, fars[2], walkTextures[2], pressCount, crowdMaterial, 'Crowd press', false)
    : [remoteUnshadowed, remote];
  if (hasPress) batches.push(press, pressUnshadowed);
  return { distant, unshadowed, remote, remoteUnshadowed, press, pressUnshadowed };
}
