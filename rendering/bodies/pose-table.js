/**
 * Draws bodies from a table of poses (motion/bodies/pose-table.js), each instance from its own mix of them (motion/bodies/pose-mix.js), in the picture and
 * in every shadow alike: a herd of any size in one draw, and no two of it at one moment of a stride.
 *
 * ```js
 * const pose = lift => ({ position: new Float32Array([0, lift, 0, 1, lift, 0, 0, lift, 1]), normal: new Int8Array(12) });
 * const table = bindPoseTable(packPoseTable([pose(0), pose(0.2)]));
 * const beasts = new PosedInstances(geometry, poseTableMaterials(material, table), 40); // room for forty
 * ```
 *
 * @level matter
 * @need a crowd drawn from poses that are stored on the card, each body in its own
 * @module
 */

import * as THREE from 'three';
import { MIX_CODE, MIX_SLOTS } from '../../motion/bodies/pose-mix.js';
import { LEG_ATTRIBUTES, LegInstances, legDeclarations, legUniforms, legsOverBody } from './pose-legs.js';
import { onCardOnly } from '../gpu/textures.js';

const MIX = ['poseMixA', 'poseMixB'], // the mix of an instance, three of its numbers in each
  HALF = MIX_SLOTS / MIX.length;

// The body's own place and way of facing give way to the mix's. An instance whose first number is under nought throws no shadow.
const declarations = /* glsl */ `
uniform highp usampler2D poseTable;
uniform int poseVertices;
uniform vec3 poseLow, poseSpan;
attribute vec3 ${MIX.join(', ')};
void readPose(const int pose, const float share, inout vec4 place, inout vec3 facing) {
  int point = pose * poseVertices + gl_VertexID, wide = textureSize(poseTable, 0).x;
  uvec2 texel = texelFetch(poseTable, ivec2(point % wide, point / wide), 0).xy;
  place += share * vec4(vec3(texel.x & 16383u, (texel.x >> 14) & 16383u, (texel.x >> 28) | ((texel.y & 1023u) << 4)), 1.0);
  vec2 fold = vec2((texel.y >> 10) & 2047u, texel.y >> 21) / 1023.5 - 1.0;
  vec3 way = vec3(fold, 1.0 - abs(fold.x) - abs(fold.y));
  float under = max(-way.z, 0.0);
  way.xy += vec2(way.x >= 0.0 ? -under : under, way.y >= 0.0 ? -under : under);
  facing += share * normalize(way);
}
void addPose(const float slot, inout vec4 place, inout vec3 facing) {
  float pose = floor(slot);
  readPose(int(pose), (slot - pose) / ${MIX_CODE.scale.toFixed(4)} + (${MIX_CODE.least.toFixed(4)}), place, facing);
}
`;
const mixPoses = /* glsl */ `
  vec4 posePlace = vec4(0.0);
  vec3 normal = vec3(0.0);
  addPose(poseMixA.x < 0.0 ? -1.0 - poseMixA.x : poseMixA.x, posePlace, normal);
  if (poseMixA.y >= 0.0) addPose(poseMixA.y, posePlace, normal);
  if (poseMixA.z >= 0.0) addPose(poseMixA.z, posePlace, normal);
  if (poseMixB.x >= 0.0) addPose(poseMixB.x, posePlace, normal);
  if (poseMixB.y >= 0.0) addPose(poseMixB.y, posePlace, normal);
  if (poseMixB.z >= 0.0) addPose(poseMixB.z, posePlace, normal);
  vec3 position = poseLow + posePlace.xyz / posePlace.w * (poseSpan / 16383.0);
`;

/**
 * Puts a table on the card.
 * @param {import('../../motion/bodies/pose-table.js').PoseTable} table Its numbers are let go once they are there.
 * @returns {{ texture: THREE.DataTexture, vertices: number, low: THREE.Vector3, span: THREE.Vector3 }}
 */
export function bindPoseTable({ data, width, height, vertices, low, span }) {
  const texture = new THREE.DataTexture(data, width, height, THREE.RGIntegerFormat, THREE.UnsignedIntType);
  onCardOnly(texture);
  texture.needsUpdate = true;
  return { texture, vertices, low: new THREE.Vector3(...low), span: new THREE.Vector3(...span) };
}

/**
 * A surface that reads its bodies from a table, and what throws their shadows, all from the same mix.
 * @param {THREE.Material} base The surface's material, left as it is.
 * @param {ReturnType<typeof bindPoseTable>} table
 * @param {{ walk: [number, number], poses: number, high: number } | null} [stride] Of beasts whose legs go by themselves (rendering/bodies/pose-legs.js).
 * @returns {{ surface: THREE.Material, depth: THREE.Material, distance: THREE.Material }} The surface, and its shadows from the sun and from
 *   a lamp.
 */
export function poseTableMaterials(base, table, stride = null) {
  const uniforms = {
      poseTable: { value: table.texture },
      poseVertices: { value: table.vertices },
      poseLow: { value: table.low },
      poseSpan: { value: table.span },
      ...(stride && legUniforms(stride)),
    },
    head = declarations + (stride ? legDeclarations : ''),
    body = mixPoses + (stride ? legsOverBody : ''),
    key = stride ? ':pose-table-legs' : ':pose-table';
  function patch(material, original) {
    const skip = original ? '' : 'if (poseMixA.x < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }';
    material.onBeforeCompile = (shader, renderer) => {
      original?.onBeforeCompile(shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = head + shader.vertexShader.replace(/void main\s*\(\s*\)\s*\{/, begin => begin + skip + body);
    };
    material.customProgramCacheKey = () => (original?.customProgramCacheKey() ?? '') + key + (original ? '' : '-shadow');
    return material;
  }
  const surface = base.clone();
  if (base.defines) surface.defines = { ...base.defines };
  return { surface: patch(surface, base), depth: patch(new THREE.MeshDepthMaterial()), distance: patch(new THREE.MeshDistanceMaterial()) };
}

/**
 * A body whose every instance has a mix of its own. What all share is read from the body, and only shared.
 * @param {THREE.BufferGeometry} body In one of its poses.
 * @param {THREE.InstancedInterleavedBuffer} records The instances' numbers.
 * @param {number} [at=0] Where in an instance's numbers its mix begins (`PoseMix.write`).
 * @returns {THREE.BufferGeometry} To be let go with `releasePosed`.
 */
export function posedGeometry(body, records, at = 0) {
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(body.index);
  for (const [name, attribute] of Object.entries(body.attributes)) geometry.setAttribute(name, attribute);
  geometry.boundingSphere = body.boundingSphere;
  MIX.forEach((name, i) => geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(records, HALF, at + i * HALF)));
  return geometry;
}

/**
 * Lets go of what is a posed geometry's own: the body's attributes, which others draw too, stay.
 * @param {THREE.BufferGeometry} geometry Made by `posedGeometry`.
 */
export function releasePosed(geometry) {
  geometry.setIndex(null);
  for (const name of Object.keys(geometry.attributes))
    if (!MIX.includes(name) && !LEG_ATTRIBUTES.includes(name)) geometry.deleteAttribute(name);
  geometry.dispose();
}

/**
 * Many bodies of one table in one draw, each instance with its place, its tint and its mix.
 */
export class PosedInstances extends THREE.InstancedMesh {
  /**
   * @param {THREE.BufferGeometry} body The body in one of its poses: what every pose shares is read from it, and only shared.
   * @param {ReturnType<typeof poseTableMaterials>} materials
   * @param {number} room Instances it can hold.
   * @param {boolean} [legs=false] Whether their legs go by themselves: the materials are made for that too.
   */
  constructor(body, materials, room, legs = false) {
    const mixes = new THREE.InstancedInterleavedBuffer(new Float32Array(room * MIX_SLOTS), MIX_SLOTS).setUsage(THREE.DynamicDrawUsage);
    super(posedGeometry(body, mixes), materials.surface, room);
    this.mixes = mixes;
    this.legs = legs ? new LegInstances(this.geometry, room) : null;
    this.customDepthMaterial = materials.depth;
    this.customDistanceMaterial = materials.distance;
    this.frustumCulled = false; // its instances stand far beyond the one body's bounds
    this.count = 0;
    this.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.setColorAt(0, new THREE.Color(1, 1, 1));
    this.instanceColor.setUsage(THREE.DynamicDrawUsage);
  }

  /**
   * Writes the mix of one instance.
   * @param {number} slot Which instance.
   * @param {import('../../motion/bodies/pose-mix.js').PoseMix} mix
   * @param {boolean} casts Whether that one throws a shadow.
   */
  setMix(slot, mix, casts) {
    mix.write(this.mixes.array, slot * MIX_SLOTS, casts);
  }

  /** Sends the card the mixes of those placed this frame. */
  sendMixes() {
    if (!this.count) return;
    this.mixes.clearUpdateRanges();
    this.mixes.addUpdateRange(0, this.count * MIX_SLOTS);
    this.mixes.needsUpdate = true;
    this.legs?.send(this.count);
  }

  /**
   * Lets its own buffers go; the body's, which others draw too, stay.
   * @returns {this}
   */
  dispose() {
    releasePosed(this.geometry);
    return super.dispose();
  }
}
