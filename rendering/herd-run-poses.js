import * as THREE from 'three';
import { packRunLevel } from '../motion/run-pose-atlas.js';
import { onCardOnly } from './textures.js';
import { poseBinder } from './crowd-herd.js';

// All instances in a body level share this table. A negative frame number also keeps that beast out of shadow passes.
const declarations = /* glsl */ `
uniform highp sampler2D runPoses;
uniform int runVertices;
attribute float runFrame;
`;
const fetchPose = /* glsl */ `
  int frame = int(runFrame < 0.0 ? -1.0 - runFrame : runFrame);
  int point = frame * runVertices + gl_VertexID;
  int width = textureSize(runPoses, 0).x;
  vec4 pose = texelFetch(runPoses, ivec2(point % width, point / width), 0);
  vec3 position = pose.xyz;
  int packedNormal = int(pose.w);
  vec3 normal = max(vec3(-1.0), (vec3(packedNormal & 255, (packedNormal >> 8) & 255, packedNormal >> 16) - 128.0) / 127.0);
`;

/** Wraps the world's vertex shader and both shadow passes so they read the same pose for each instance. */
export function runPoseMaterials(base, level) {
  function patch(material, original, shadow) {
    material.onBeforeCompile = (shader, renderer) => {
      if (original) original.onBeforeCompile(shader, renderer);
      shader.uniforms.runPoses = { value: level.texture };
      shader.uniforms.runVertices = { value: level.vertices };
      const skip = shadow ? 'if (runFrame < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }' : '';
      shader.vertexShader = declarations + shader.vertexShader.replace(/void main\s*\(\s*\)\s*\{/, match => match + skip + fetchPose);
    };
    material.customProgramCacheKey = () => (original?.customProgramCacheKey() ?? '') + ':herd-run-pose' + (shadow ? '-shadow' : '');
    return material;
  }
  const surface = base.clone();
  if (base.defines) surface.defines = { ...base.defines };
  return {
    surface: patch(surface, base, false),
    depth: patch(new THREE.MeshDepthMaterial(), null, true),
    distance: patch(new THREE.MeshDistanceMaterial(), null, true),
  };
}

/** Shares the standing skin's static attributes while giving a moving batch its own per-instance frame choices. */
export function runFrameGeometry(stand, room) {
  const geo = new THREE.BufferGeometry();
  geo.setIndex(stand.index);
  for (const [name, attr] of Object.entries(stand.attributes)) geo.setAttribute(name, attr);
  geo.boundingSphere = stand.boundingSphere;
  geo.setAttribute('runFrame', new THREE.InstancedBufferAttribute(new Float32Array(room), 1).setUsage(THREE.DynamicDrawUsage));
  return geo;
}

/** Releases only the batch's frame buffer. The standing skin also draws the stopped animals. */
export function disposeRunFrames(geo) {
  geo.setIndex(null);
  for (const name of Object.keys(geo.attributes)) if (name !== 'runFrame') geo.deleteAttribute(name);
  geo.dispose();
}

/**
 * Binds a look's cast arrays (`runArrays`) as geometries, once; every herd of that look draws from them.
 * @param {object} arrays What `runArrays` returned.
 * @returns {object} Each level's standing geometry, vertex texture and frame indices for its paces and cues.
 */
export function bindRunLook(arrays) {
  return {
    levels: arrays.levels.map(source => {
      const level = source.atlas ? source : packRunLevel(source),
        { data, width, height, vertices } = level.atlas,
        texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType),
        { paces, cues } = level;
      onCardOnly(texture);
      texture.needsUpdate = true;
      return {
        stand: poseBinder(level)(level.stand),
        texture,
        vertices,
        paces,
        cues,
        upTo: paces.map((p, i) => (i + 1 < paces.length ? Math.sqrt(p.speed * paces[i + 1].speed) : Infinity)),
        from: level.from,
        most: level.most,
      };
    }),
    figure: arrays.figure ?? null,
  };
}
