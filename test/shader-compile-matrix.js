import * as THREE from 'three';
import { FLIERS } from 'roamwright/geometry/animals/flier-rows.js';
import { SPIDER_GAIT } from 'roamwright/geometry/animals/spider-body.js';
import { SWIMS } from 'roamwright/motion/animals/fish-swim.js';
import { createClothMaterial } from 'roamwright/rendering/materials/cloth-material.js';
import { legsMotion, serpentMotion, swimMotion, wingsMotion } from 'roamwright/rendering/bodies/crowd-motion.js';
import { createFacadeGlassMaterial } from 'roamwright/rendering/materials/facade-glass-material.js';
import { installFarShadowShader } from 'roamwright/rendering/shadows/far-shadow.js';
import { createLeanLit } from 'roamwright/rendering/light/lean-lit.js';
import { leafCardCutout } from 'roamwright/rendering/materials/leaf-card-texture.js';
import { fadingOf, handOverOf, handOverShadow, reachOf, twinMaterial } from 'roamwright/rendering/materials/material-lod.js';
import { createRoomMaterials, windowGlassMaterial } from 'roamwright/rendering/rooms/room-materials.js';
import { installShadowDepth, shadowDepthFor } from 'roamwright/rendering/materials/shadow-depth.js';
import { createSkyOcclusionShader } from 'roamwright/rendering/light/sky-occlusion.js';
import { createStainMaterial } from 'roamwright/rendering/materials/stain-material.js';
import { createSurfaceMaterialFactory } from 'roamwright/rendering/materials/surface-material.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { ringOfFloods } from 'roamwright/rendering/light/flood-light.js';
import { ANY_WORLD, putUnderLamps } from 'roamwright/rendering/light/lamp-light.js';

function makeTex() {
  const tex = new THREE.DataTexture(new Uint8Array([180, 160, 140, 255]), 1, 1);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function makeGeometry({ withNormal = true, withInstAttrs = false } = {}) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  if (withNormal) geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1], 3));
  geo.setAttribute('aTag', new THREE.Float32BufferAttribute([0, 0, 0], 1));
  geo.setAttribute('aLeaf', new THREE.Float32BufferAttribute([0, 1, 2], 1));
  if (withInstAttrs) {
    geo.setAttribute('aDress', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, 0]), 4));
    geo.setAttribute('aDressFront', new THREE.InstancedBufferAttribute(new Float32Array([0]), 1));
    geo.setAttribute('aDressDrum', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0]), 3));
    geo.setAttribute('aNear', new THREE.InstancedBufferAttribute(new Float32Array([1]), 1));
  }
  return geo;
}

function makeSurfU() {
  return {
    uNight: { value: 0.5 },
    uNightSky: { value: 1 },
    uGas: { value: new THREE.Color(1, 0.72, 0.38) },
    uTime: { value: 0 },
    uSky: { value: new THREE.Color(0.5, 0.65, 0.8) },
    uLitShare: { value: 1 },
    uLampMap: { value: null },
    uLampR: { value: new THREE.Vector4(0, 0, 0, 0) },
    uGasWash: { value: 0 },
    uDamp: { value: 0 },
    uSunLight: { value: 1 },
    uEnvSky: { value: new THREE.Color(0.5, 0.6, 0.8) },
    uEnvGround: { value: new THREE.Color(0.2, 0.18, 0.14) },
  };
}

// how the crowds of small animals move, each in its own vertex text
const crowdMotions = [
  legsMotion(SPIDER_GAIT),
  serpentMotion({ hood: 1 }),
  swimMotion(SWIMS.tail),
  wingsMotion(FLIERS.moth.beat),
  wingsMotion(FLIERS.fly.beat),
];

export function run(canvas) {
  installFarShadowShader({ nearDepth: 200, farDepth: 600 });
  const renderer = new THREE.WebGLRenderer({ canvas });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 1, 5);
  camera.lookAt(0, 0, 0);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x8899aa, 0.002);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x88aacc, 0x443322, 1));
  const lamp = new THREE.PointLight(0xffaa66, 1, 15);
  lamp.castShadow = true;
  scene.add(lamp);

  const tex = makeTex();
  const surfU = makeSurfU();
  const skyOcc = createSkyOcclusionShader({ minimum: 0.25, underCover: 0.4 });
  const leanEnv = { sky: surfU.uEnvSky, ground: surfU.uEnvGround };
  const smoothGeo = makeGeometry({ withNormal: true });
  const flatGeo = makeGeometry({ withNormal: false });
  const instSmoothGeo = makeGeometry({ withNormal: true, withInstAttrs: true });
  const instFlatGeo = makeGeometry({ withNormal: false, withInstAttrs: true });
  const geos = [smoothGeo, flatGeo, instSmoothGeo, instFlatGeo];
  const created = [];

  const shadowHooks = installShadowDepth(renderer);
  try {
    for (const mode of [
      { label: 'desk', matte: false, lean: false },
      { label: 'phone-matte', matte: true, lean: false },
      { label: 'phone-lean', matte: true, lean: true },
    ]) {
      const leanLit = createLeanLit({ enabled: mode.lean, environment: leanEnv });
      const { surfaceMaterial } = createSurfaceMaterialFactory({
        uniforms: surfU,
        skyOcclusion: skyOcc.patch,
        lampWash: true,
        shadowedTranslucency: true,
        matteLight: mode.matte
          ? { enabled: true, uniforms: { uEnvSky: surfU.uEnvSky, uEnvGround: surfU.uEnvGround }, oneTapShadow: true }
          : null,
        leanLit,
      });

      const baseMaterials = [
        leanLit.adopt(createFacadeGlassMaterial({ uniforms: surfU })),
        windowGlassMaterial(surfU),
        windowGlassMaterial(surfU, { backlight: 0x918064, condensation: true, quarries: true }),
        createRoomMaterials({ sky: surfU }).glass,
        leanLit.adopt(
          createClothMaterial({
            weaveTexture: tex,
            crumpleTexture: tex,
            uniforms: surfU,
            lampWash: true,
            matteLight: mode.matte
              ? { enabled: true, uniforms: { uEnvSky: surfU.uEnvSky, uEnvGround: surfU.uEnvGround }, oneTapShadow: true }
              : null,
          }),
        ),
        createStainMaterial(),
        surfaceMaterial({ kind: 'tri', vc: true, tex, tag: true, wash: true, moss: 0.5, beds: 2, fine: 1.2, night: true }),
        surfaceMaterial({ kind: 'wall', tex, windows: 1, gas: 0.085, timber: 1, storey: 3, windowW: 1, windowH: 1.4 }),
        surfaceMaterial({ kind: 'wall', tex, windows: 1, flat: true }),
        surfaceMaterial({ kind: 'wall', tex, windows: 1, lambert: true }),
        surfaceMaterial({ kind: 'roof', vc: true, tex }),
        surfaceMaterial({ kind: 'tile', vc: true, tex }),
        surfaceMaterial({ kind: 'leaf', vc: true, tex }),
        surfaceMaterial({ kind: 'leaf', vc: true, tex, flat: true }),
        surfaceMaterial({ kind: 'leaf', vc: true, tex, lambert: true }),
        surfaceMaterial({ kind: 'tri', vc: true, tex, folds: [tex, tex], skin: true, lamp: true, leanPlain: true }),
        surfaceMaterial({ kind: 'tri', vc: true, tex, folds: [tex, tex], skin: true, tagSteps: 100, lamp: true, leanPlain: true }),
        ...[null, ...crowdMotions].map(motion =>
          surfaceMaterial({ kind: 'tri', vc: true, tex: null, relief: false, skin: true, hide: true, motion, lamp: true }),
        ),
      ];

      const share = { value: 0.5 };
      const reach = { value: 50 };
      const allMaterials = [];
      for (const m of baseMaterials) {
        allMaterials.push(m);
        if (m.isMeshStandardMaterial) {
          allMaterials.push(fadingOf(m, share), reachOf(m, reach), handOverOf(m, false), twinMaterial(m, 'tinted'));
          const explicitFlat = m.clone();
          explicitFlat.flatShading = true;
          explicitFlat.onBeforeCompile = m.onBeforeCompile;
          explicitFlat.customProgramCacheKey = () => m.customProgramCacheKey() + ':explicit-flat';
          allMaterials.push(explicitFlat);
        }
      }
      const leafCut = leafCardCutout(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
      const leafCaster = new THREE.Mesh(smoothGeo, leafCut);
      const depthLeaf = shadowDepthFor(renderer, leafCaster, false);
      const distLeaf = shadowDepthFor(renderer, leafCaster, true);
      allMaterials.push(leafCut, handOverShadow(false), handOverShadow(true));
      for (const uLampRise of [undefined, { value: new THREE.Vector2(3, 1) }])
        allMaterials.push(
          putUnderLamps(new THREE.MeshStandardMaterial({ vertexColors: true }), { ...cityUniforms(), uLampRise }, ANY_WORLD),
        );
      allMaterials.push(createCityMaterial(cityUniforms(), { floods: ringOfFloods({ x: 0, z: 0, away: 9 }) }));
      if (depthLeaf) allMaterials.push(depthLeaf);
      if (distLeaf) allMaterials.push(distLeaf);

      created.push(...allMaterials);
      const probe = new THREE.Group();
      for (const mat of allMaterials) {
        const key = mat.customProgramCacheKey?.() ?? '';
        const needsInst = key.includes(':handed') || key === 'handed-depth';
        if (!needsInst) {
          probe.add(new THREE.Mesh(smoothGeo, mat));
          probe.add(new THREE.Mesh(flatGeo, mat));
        }
        const imSmooth = new THREE.InstancedMesh(instSmoothGeo, mat, 1);
        imSmooth.setMatrixAt(0, new THREE.Matrix4());
        imSmooth.setColorAt(0, new THREE.Color(1, 1, 1));
        probe.add(imSmooth);
        const imFlat = new THREE.InstancedMesh(instFlatGeo, mat, 1);
        imFlat.setMatrixAt(0, new THREE.Matrix4());
        imFlat.setColorAt(0, new THREE.Color(1, 1, 1));
        probe.add(imFlat);
      }
      renderer.compile(probe, camera, scene);
      // Verify every program compiled so far linked cleanly.
      const gl = renderer.getContext();
      for (const program of renderer.info.programs) {
        program.getUniforms();
        const linked = gl.getProgramParameter(program.program, gl.LINK_STATUS);
        if (!linked || program.diagnostics?.runnable === false) {
          throw new Error(
            `${mode.label}: shader failed (${program.name || program.cacheKey.slice(0, 80)}): ${
              program.diagnostics?.fragmentShader?.log || program.diagnostics?.vertexShader?.log || gl.getProgramInfoLog(program.program)
            }`,
          );
        }
      }
    }
    const total = renderer.info.programs.length;
    if (total < 10) throw new Error(`Expected many compiled programs, got ${total}`);
    return `PASS compiled ${total} shader programs across desk/matte/lean and smooth/flat/no-normal/instanced/shadow variants`;
  } finally {
    shadowHooks.dispose();
    for (const g of geos) g.dispose();
    for (const m of created) m.dispose();
    tex.dispose();
    renderer.dispose();
  }
}
