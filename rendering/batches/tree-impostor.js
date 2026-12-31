/**
 * Eight-heading real-prototype tree impostor material and instanced billboard renderer.
 * Blends real-tree atlas captures toward analytic species silhouettes at small mip levels.
 *
 * ```js
 * const atlas = createTreeImpostorAtlas([new THREE.ConeGeometry(1.4, 6)]),
 *   trees = createTreeImpostorBatch(atlas, { capacity: 2 });
 * trees.setInstance(0, 12, 0, -420, 1, 1, 0, 0, 0.3); // slot, x, y, z, width and height scales, yaw, atlas row, variation
 * trees.setInstance(1, 17, 0, -425, 0.9, 0.8, 1, 0, 0.7);
 * trees.commit(2);
 * scene.add(trees.mesh);
 * ```
 *
 * @level part
 * @need distant trees drawn together from one atlas
 * @module
 */

import * as THREE from 'three';
import { clamp } from '../../math/numbers/scalar.js';
import { thinSurfaceLight } from '../materials/surface-light.js';
import { buildImpostorSpeciesTexture } from './tree-impostor-atlas.js';
import { DEFAULT_ALPHA_CUTOFF } from './tree-impostor-row.js';

const DEFAULT_ANALYTIC_DISTANCE = 600;
const ALL_COPIES = 2 ** 30; // copies that read one entry of an attribute

function buildUniforms(atlas, analyticDistance, alphaCutoff) {
  const columns = atlas.columns ?? 1,
    rowsPerColumn = atlas.rowsPerColumn ?? atlas.species.length,
    speciesTexture = atlas.speciesTexture ?? buildImpostorSpeciesTexture(atlas.species);
  return {
    uImpAtlas: { value: atlas.texture },
    uImpSpecies: { value: speciesTexture },
    uImpGrid: { value: new THREE.Vector4(atlas.headings, rowsPerColumn, atlas.tileSize, analyticDistance) },
    uImpLayout: { value: new THREE.Vector2(columns, atlas.species.length) },
    uImpLens: { value: new THREE.Vector2(1, alphaCutoff) },
  };
}

const IMPOSTOR_VERTEX_PARS = /* glsl */ `
attribute vec4 aImpostorPos;
attribute vec4 aImpostorMeta;
uniform sampler2D uImpSpecies;
uniform vec4 uImpGrid;
uniform vec2 uImpLayout;
varying vec2 vImpUv;
varying vec4 vImpHeading;
varying vec4 vImpShape;
varying vec3 vImpCrownColor;
varying vec3 vImpTrunkColor;
varying vec3 vImpRightView;
varying vec3 vImpUpView;
varying vec3 vImpFwdView;
varying float vImpTall;
`;

const IMPOSTOR_VERTEX_MAIN = /* glsl */ `
int impSpecies = clamp(int(aImpostorMeta.z + 0.5), 0, int(uImpLayout.y + 0.5) - 1);
vec4 impBounds = texelFetch(uImpSpecies, ivec2(0, impSpecies), 0);
vec4 impShape = texelFetch(uImpSpecies, ivec2(1, impSpecies), 0);
vImpCrownColor = texelFetch(uImpSpecies, ivec2(2, impSpecies), 0).rgb;
vImpTrunkColor = texelFetch(uImpSpecies, ivec2(3, impSpecies), 0).rgb;
vImpUv = uv;

vec3 impBaseWorld = (modelMatrix * vec4(aImpostorPos.xyz, 1.0)).xyz;
vec3 toEye = cameraPosition - impBaseWorld;
vec2 flatToEye = toEye.xz;
float flatLen = length(flatToEye);
vec2 fwdXZ = flatLen > 1e-4 ? flatToEye / flatLen : vec2(0.0, 1.0);
vec3 worldRight = vec3(fwdXZ.y, 0.0, -fwdXZ.x);
vec3 eyeDir = normalize(length(toEye) > 1e-4 ? toEye : vec3(0.0, 0.0, 1.0));
vec3 viewUp = normalize(cross(eyeDir, worldRight));
vec3 worldUp = normalize(mix(vec3(0.0, 1.0, 0.0), viewUp, 0.32));
vec3 worldFwd = normalize(cross(worldRight, worldUp));

float camAzimuth = atan(fwdXZ.x, fwdXZ.y);
float localAzimuth = mod(camAzimuth - aImpostorMeta.y, 6.28318530718);
float headingCoord = (localAzimuth / 6.28318530718) * uImpGrid.x;
float h0 = mod(floor(headingCoord), uImpGrid.x);
float h1 = mod(h0 + 1.0, uImpGrid.x);
int impRows = max(1, int(uImpGrid.y + 0.5));
int impCol = impSpecies / impRows;
int impRow = impSpecies - impCol * impRows;
float impColBase = float(impCol) * uImpGrid.x;
vImpHeading = vec4(impColBase + h0, impColBase + h1, fract(headingCoord), float(impRow));
vImpShape = vec4(impShape.x, impShape.y, aImpostorMeta.w, impShape.w);
vImpTall = impBounds.y * aImpostorMeta.x;

float crownWiden = mix(1.0, impBounds.w, smoothstep(impShape.x * 0.6, impShape.x + 0.18, uv.y));
float quadX = position.x * impBounds.x * aImpostorPos.w * crownWiden;
float quadY = (impBounds.z + position.y * impBounds.y) * aImpostorMeta.x;
vec3 impWorldPos = impBaseWorld + worldRight * quadX + worldUp * quadY;

vImpRightView = normalize((viewMatrix * vec4(worldRight, 0.0)).xyz);
vImpUpView = normalize((viewMatrix * vec4(worldUp, 0.0)).xyz);
vImpFwdView = normalize((viewMatrix * vec4(worldFwd, 0.0)).xyz);
transformedNormal = vImpFwdView;
`;

const IMPOSTOR_FRAGMENT_PARS = /* glsl */ `
uniform sampler2D uImpAtlas;
uniform vec4 uImpGrid;
uniform vec2 uImpLayout;
uniform vec2 uImpLens;
varying vec2 vImpUv;
varying vec4 vImpHeading;
varying vec4 vImpShape;
varying vec3 vImpCrownColor;
varying vec3 vImpTrunkColor;
varying vec3 vImpRightView;
varying vec3 vImpUpView;
varying vec3 vImpFwdView;
varying float vImpTall;
vec3 gImpNormal = vec3(0.0, 0.0, 1.0);
float gImpCrownShare = 1.0;

// A crown's rim goes in and out with its boughs, each tree's its own way.
float crownLobes(float x, float y, float seed) {
  float a = atan(y, x);
  return 1.08 + 0.1 * sin(a * 5.0 + seed * 41.0) + 0.07 * sin(a * 8.0 - seed * 23.0) + 0.04 * sin(a * 13.0 + seed * 67.0);
}

void evaluateAnalyticSpecies(vec2 uv, float crownStart, float kind, float seed, float margin, out float outAlpha, out vec3 outNormal, out float outShade) {
  float span = max(0.2, 1.0 - 2.0 * margin);
  float ny = clamp((uv.y - margin) / span, 0.0, 1.0);
  float cx = ((uv.x - 0.5) / (0.5 * span));
  float ripple = 0.055 * sin(ny * 19.0 + seed * 31.0) + 0.04 * sin(cx * 11.0 - ny * 13.0 + seed * 17.0);
  float aa = clamp(max(fwidth(cx), fwidth(ny)) * 0.9, 0.025, 0.18);
  float stemWidth = 0.085 * (1.0 - 0.45 * ny);
  float stemAlpha = (1.0 - smoothstep(stemWidth - aa, stemWidth + aa, abs(cx))) * (1.0 - smoothstep(crownStart + 0.14, crownStart + 0.28, ny));
  float crownAlpha = 0.0;
  vec3 crownNormal = vec3(0.0, 0.25, 0.968);

  if (kind < 0.5) {
    float t = clamp((ny - crownStart * 0.85) / max(0.15, 0.98 - crownStart * 0.85), 0.0, 1.0);
    float whorls = 1.0 + 0.065 * sin(t * 24.0 + seed * 6.28318);
    float halfW = (0.88 * pow(1.0 - t, 0.78) + 0.03) * whorls * (1.0 + ripple * 1.25);
    float skirt = smoothstep(crownStart * 0.7, crownStart * 0.85 + 0.06, ny) * (1.0 - smoothstep(0.95, 1.0, ny));
    crownAlpha = (1.0 - smoothstep(halfW - aa, halfW + aa, abs(cx))) * skirt;
    float rx = clamp(cx / max(halfW, 0.08), -0.95, 0.95);
    crownNormal = normalize(vec3(rx * 0.85, 0.28 + 0.22 * t, sqrt(max(0.08, 1.0 - rx * rx * 0.72))));
  } else if (kind < 1.5) {
    float yc = mix(crownStart, 0.96, 0.5);
    float ry = max(0.16, (0.96 - crownStart) * 0.5);
    float rx = 0.86 * (1.0 + ripple);
    float dx = cx / rx;
    float dy = (ny - yc) / ry;
    float r = sqrt(dx * dx + dy * dy) * crownLobes(dx, dy, seed);
    crownAlpha = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, r);
    float nr2 = min(0.92, dx * dx + dy * dy);
    crownNormal = normalize(vec3(dx * 0.82, dy * 0.76 + 0.18, sqrt(max(0.08, 1.0 - nr2))));
  } else {
    float yc = mix(crownStart, 0.93, 0.58);
    float ryUp = max(0.12, (0.94 - yc) * 0.92);
    float ryDown = max(0.14, (yc - crownStart) * 0.95);
    float dy = (ny - yc) / (ny > yc ? ryUp : ryDown);
    float dx = cx / (0.92 * (1.0 + ripple * 1.15));
    float r = sqrt(dx * dx + dy * dy) * crownLobes(dx, dy, seed);
    crownAlpha = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, r);
    float nr2 = min(0.92, dx * dx * 0.7 + dy * dy);
    crownNormal = normalize(vec3(dx * 0.72, dy * 0.84 + 0.34, sqrt(max(0.08, 1.0 - nr2))));
  }

  outAlpha = max(crownAlpha, stemAlpha);
  outNormal = crownAlpha >= stemAlpha ? crownNormal : normalize(vec3(clamp(cx / max(stemWidth, 0.04), -0.9, 0.9), 0.05, 0.6));
  outShade = mix(0.46, 0.34 + 0.34 * smoothstep(crownStart, 0.95, ny) - 0.08 * abs(cx), step(stemAlpha, crownAlpha));
}
`;

/**
 * Creates a fog-, shadow-, and light-aware `MeshStandardMaterial` configured for 8-heading tree impostors.
 *
 * @param {object} atlas Atlas returned by `createTreeImpostorAtlas`.
 * @param {object} [options]
 * @param {number} [options.analyticDistance=600] Distance in metres (at unit lens magnification) around which a tree of 8 m or
 *   less blends into its analytic outline; a taller one does as much farther off as it is taller.
 * @param {number} [options.alphaCutoff=0.5] Normalized alpha cutoff matching the atlas's coverage-preserving mips.
 * @param {boolean} [options.alphaToCoverage=true] Enable MSAA alpha-to-coverage alongside `fwidth`-sharpened alpha.
 * @param {number} [options.roughness=0.95] Surface roughness.
 * @returns {THREE.MeshStandardMaterial} Patched material with `.userData.impostorUniforms`.
 */
export function createTreeImpostorMaterial(atlas, options = {}) {
  const analyticDistance = options.analyticDistance ?? DEFAULT_ANALYTIC_DISTANCE,
    alphaCutoff = options.alphaCutoff ?? DEFAULT_ALPHA_CUTOFF,
    alphaToCoverage = options.alphaToCoverage ?? true,
    uniforms = buildUniforms(atlas, analyticDistance, alphaCutoff);

  const material = new THREE.MeshStandardMaterial({
    roughness: options.roughness ?? 0.95,
    metalness: 0,
    alphaToCoverage,
  });
  material.userData.impostorUniforms = uniforms;

  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + IMPOSTOR_VERTEX_PARS)
      .replace('#include <normal_vertex>', '#include <normal_vertex>\n' + IMPOSTOR_VERTEX_MAIN)
      .replace(
        '#include <project_vertex>',
        /* glsl */ `
        vec4 mvPosition = viewMatrix * vec4(impWorldPos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        if (aImpostorMeta.x <= 0.0 || aImpostorPos.w <= 0.0) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }
#define STANDS_IN_WORLD impWorldPos
#define TURNED_IN_WORLD worldFwd
// stands in the world
`,
      )
      .replace(
        '#include <worldpos_vertex>',
        /* glsl */ `
#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined( USE_SHADOWMAP ) || defined( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
        vec4 worldPosition = vec4(impWorldPos, 1.0);
#endif`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + IMPOSTOR_FRAGMENT_PARS)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
#include <color_fragment>
        {
          float uvFoot = max(fwidth(vImpUv.x), fwidth(vImpUv.y));
          float inset = clamp(uvFoot * 0.65, 0.5 / uImpGrid.z, 0.22);
          vec2 localUv = clamp(vImpUv, vec2(inset), vec2(1.0 - inset));
          vec2 tileScale = vec2(1.0 / (uImpGrid.x * uImpLayout.x), 1.0 / uImpGrid.y);
          vec4 tap0 = texture2D(uImpAtlas, (vec2(vImpHeading.x, vImpHeading.w) + localUv) * tileScale);
          vec4 tap1 = texture2D(uImpAtlas, (vec2(vImpHeading.y, vImpHeading.w) + localUv) * tileScale);
          float hBlend = smoothstep(0.32, 0.68, vImpHeading.z);
          vec4 atlasSample = mix(tap0, tap1, hBlend);
          atlasSample.a = min(1.0, atlasSample.a * (1.0 + 0.52 * hBlend * (1.0 - hBlend)));

          vec2 nXY = atlasSample.gb * 2.0 - 1.0;
          float nZ = sqrt(max(0.04, 1.0 - min(0.96, dot(nXY, nXY))));
          vec3 atlasNormal = normalize(vec3(nXY, nZ));
          float atlasShade = atlasSample.r;
          float rawAlpha = atlasSample.a;

          // a tall tree keeps its own capture farther off, for as long as it covers as many pixels
          float effectiveDist = length(vViewPosition) * uImpLens.x / max(1.0, vImpTall / 8.0);
          float analyticMix = smoothstep(uImpGrid.w * 0.76, uImpGrid.w * 1.24, effectiveDist);
          if (analyticMix > 0.001) {
            float silAlpha, silShade;
            vec3 silNormal;
            evaluateAnalyticSpecies(vImpUv, vImpShape.x, vImpShape.y, vImpShape.z, vImpShape.w, silAlpha, silNormal, silShade);
            rawAlpha = mix(rawAlpha, silAlpha, analyticMix);
            atlasNormal = normalize(mix(atlasNormal, silNormal, analyticMix * 0.85));
            atlasShade = mix(atlasShade, silShade, analyticMix * 0.65);
          }

          float fw = max(fwidth(rawAlpha), 0.045);
          float sharpAlpha = clamp((rawAlpha - uImpLens.y) / fw + 0.5, 0.0, 1.0);
          if (sharpAlpha < ${alphaToCoverage ? '0.32' : '0.5'}) discard;
          diffuseColor.a = sharpAlpha;

          float span = max(0.2, 1.0 - 2.0 * vImpShape.w);
          float normY = clamp((vImpUv.y - vImpShape.w) / span, 0.0, 1.0);
          gImpCrownShare = smoothstep(vImpShape.x - 0.06, vImpShape.x + 0.1, normY);
          vec3 basePalette = mix(vImpTrunkColor, vImpCrownColor, gImpCrownShare);
          diffuseColor.rgb *= basePalette * (atlasShade * 2.0);
          gImpNormal = normalize(vImpRightView * atlasNormal.x + vImpUpView * atlasNormal.y + vImpFwdView * atlasNormal.z);
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `
#include <normal_fragment_maps>
        normal = gImpNormal;`,
      )
      .replace('#include <opaque_fragment>', thinSurfaceLight({ sky: 0.36, sun: 0.26, glow: 0.28, where: 'gImpCrownShare' }));
  };

  material.customProgramCacheKey = () => `rw-tree-impostor:${alphaToCoverage ? 'a2c' : 'cut'}`;
  return material;
}

function createDepthMaterial(uniforms) {
  const depthMat = new THREE.MeshDepthMaterial();
  depthMat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + IMPOSTOR_VERTEX_PARS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 transformedNormal;\n' + IMPOSTOR_VERTEX_MAIN)
      .replace(
        '#include <project_vertex>',
        /* glsl */ `
        vec4 mvPosition = viewMatrix * vec4(impWorldPos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        if (aImpostorMeta.x <= 0.0 || aImpostorPos.w <= 0.0) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      );
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + IMPOSTOR_FRAGMENT_PARS).replace(
      '#include <clipping_planes_fragment>',
      /* glsl */ `
#include <clipping_planes_fragment>
        {
          vec2 tileScale = vec2(1.0 / (uImpGrid.x * uImpLayout.x), 1.0 / uImpGrid.y);
          float a = texture2D(uImpAtlas, (vec2(vImpHeading.x, vImpHeading.w) + vImpUv) * tileScale).a;
          if (a < uImpLens.y) discard;
        }`,
    );
  };
  depthMat.customProgramCacheKey = () => 'rw-tree-impostor-depth';
  return depthMat;
}

function createImpostorQuadGeometry() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
}

/**
 * Creates a reusable instanced billboard batch for distant trees backed by an 8-heading impostor atlas.
 * Keeps one zero-scale sentinel instance (`count = 1`) when empty so startup shader compilation warms its program
 * once behind loading bars with zero runtime shader recompiles.
 *
 * @param {object} atlas Atlas returned by `createTreeImpostorAtlas`.
 * @param {object} [options]
 * @param {number} [options.capacity=1024] Maximum number of tree instances in this batch.
 * @param {THREE.MeshStandardMaterial} [options.material] Optional shared material from `createTreeImpostorMaterial(atlas)`.
 * @param {boolean} [options.castShadow=false] Whether impostor billboards render into directional shadow maps.
 * @param {boolean} [options.receiveShadow=true] Whether impostor billboards receive directional shadows.
 * @param {number} [options.analyticDistance=600] Distance in metres past which crowns blend into analytic silhouettes.
 * @param {number} [options.alphaCutoff=0.5] Normalized alpha cutoff.
 * @param {boolean} [options.alphaToCoverage=true] Enable MSAA alpha-to-coverage.
 * @param {THREE.Sphere} [options.bounds] Optional world-space bounding sphere for frustum culling.
 * @returns {object} Batch controller `{ mesh, material, capacity, setInstance, setFromMatrix, commit, setLensScale, dispose }`.
 */
export function createTreeImpostorBatch(atlas, options = {}) {
  let capacity = Math.max(1, options.capacity ?? 1024),
    posData = new Float32Array(capacity * 4),
    metaData = new Float32Array(capacity * 4),
    colorData = new Float32Array(capacity * 3).fill(1),
    posAttr = new THREE.InstancedBufferAttribute(posData, 4),
    metaAttr = new THREE.InstancedBufferAttribute(metaData, 4),
    colorAttr = new THREE.InstancedBufferAttribute(colorData, 3);
  const ownsMaterial = !options.material,
    material =
      options.material ??
      createTreeImpostorMaterial(atlas, {
        analyticDistance: options.analyticDistance,
        alphaCutoff: options.alphaCutoff,
        alphaToCoverage: options.alphaToCoverage,
      }),
    geometry = createImpostorQuadGeometry();

  posAttr.setUsage(THREE.DynamicDrawUsage);
  metaAttr.setUsage(THREE.DynamicDrawUsage);
  colorAttr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aImpostorPos', posAttr);
  geometry.setAttribute('aImpostorMeta', metaAttr);

  // Where a tree stands is told by `aImpostorPos`; three.js wants a matrix for each copy all the same, and all of them read this one.
  const mesh = new THREE.InstancedMesh(geometry, material, 1);
  mesh.instanceMatrix.meshPerAttribute = ALL_COPIES;
  mesh.instanceColor = colorAttr;
  mesh.castShadow = options.castShadow ?? false;
  mesh.receiveShadow = options.receiveShadow ?? true;
  mesh.matrixAutoUpdate = false;
  if (mesh.castShadow) {
    mesh.customDepthMaterial = createDepthMaterial(material.userData.impostorUniforms);
  }
  if (options.bounds) {
    mesh.boundingSphere = options.bounds.clone();
    geometry.boundingSphere = mesh.boundingSphere;
  } else {
    mesh.frustumCulled = false;
    mesh.computeBoundingSphere(); // now, of that one matrix: three.js would ask it of every copy to put the meshes in order
  }
  if (options.box) mesh.boundingBox = options.box.clone();

  // Keep slot 0 zero-scaled and mark warmWhenEmpty so shader warmup compiles this mesh without drawing empty batches every frame.
  mesh.userData.warmWhenEmpty = true;
  mesh.count = 0;
  mesh.visible = false;
  let activeCount = 0;

  function ensureCapacity(needed) {
    if (needed <= capacity) return;
    capacity = Math.max(needed, capacity * 2);
    posData = new Float32Array(capacity * 4);
    metaData = new Float32Array(capacity * 4);
    colorData = new Float32Array(capacity * 3).fill(1);
    posAttr = new THREE.InstancedBufferAttribute(posData, 4).setUsage(THREE.DynamicDrawUsage);
    metaAttr = new THREE.InstancedBufferAttribute(metaData, 4).setUsage(THREE.DynamicDrawUsage);
    colorAttr = new THREE.InstancedBufferAttribute(colorData, 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aImpostorPos', posAttr);
    geometry.setAttribute('aImpostorMeta', metaAttr);
    mesh.instanceColor = colorAttr;
  }

  function setInstance(slot, x, y, z, scaleX, scaleY, yaw, species, hash, red = 1, green = 1, blue = 1) {
    const slotAt = slot * 4,
      colourAt = slot * 3;
    posData[slotAt] = x;
    posData[slotAt + 1] = y;
    posData[slotAt + 2] = z;
    posData[slotAt + 3] = scaleX;
    metaData[slotAt] = scaleY;
    metaData[slotAt + 1] = yaw;
    metaData[slotAt + 2] = species;
    metaData[slotAt + 3] = hash;
    colorData[colourAt] = red;
    colorData[colourAt + 1] = green;
    colorData[colourAt + 2] = blue;
  }

  function setFromMatrix(slot, matrices, matrixOffset, colors, colorOffset, species, hash) {
    const m0 = matrices[matrixOffset],
      m1 = matrices[matrixOffset + 1],
      m2 = matrices[matrixOffset + 2],
      m4 = matrices[matrixOffset + 4],
      m5 = matrices[matrixOffset + 5],
      m6 = matrices[matrixOffset + 6],
      m8 = matrices[matrixOffset + 8],
      m10 = matrices[matrixOffset + 10],
      scaleX = Math.hypot(m0, m1, m2),
      scaleY = Math.hypot(m4, m5, m6),
      yaw = Math.atan2(m8, m10);
    const red = colors ? colors[colorOffset] : 1,
      green = colors ? colors[colorOffset + 1] : 1,
      blue = colors ? colors[colorOffset + 2] : 1;
    setInstance(
      slot,
      matrices[matrixOffset + 12],
      matrices[matrixOffset + 13],
      matrices[matrixOffset + 14],
      scaleX,
      scaleY,
      yaw,
      species,
      hash,
      red,
      green,
      blue,
    );
  }

  function commit(count) {
    activeCount = clamp(count | 0, 0, capacity);
    if (activeCount === 0) {
      mesh.count = 0;
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    mesh.count = activeCount;
    for (const attr of [posAttr, metaAttr, colorAttr]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, activeCount * attr.itemSize);
      attr.needsUpdate = true;
    }
  }

  function setLensScale(lensScale) {
    const uniforms = material.userData.impostorUniforms;
    if (uniforms) uniforms.uImpLens.value.x = 1 / Math.max(0.25, lensScale);
  }

  function dispose() {
    geometry.dispose();
    if (mesh.customDepthMaterial) mesh.customDepthMaterial.dispose();
    if (ownsMaterial) material.dispose();
  }

  return {
    mesh,
    material,
    get count() {
      return activeCount;
    },
    get capacity() {
      return capacity;
    },
    ensureCapacity,
    setInstance,
    setFromMatrix,
    commit,
    setLensScale,
    dispose,
  };
}
