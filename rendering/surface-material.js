/**
 * Factory for procedural world surface materials: triplanar stone, plaster, brick, wood and rock,
 * timber-framed facades with window grids, sloped and tiled roofs, foliage crowns, figures with
 * garment/hair shading, cloud shadows, rain wetting, sky occlusion, night wall lift, and optional
 * street-lamp wash.
 * @module
 */

import * as THREE from 'three';
import { LEAF_CARD_VERTEX_GLSL } from '../geometry/leaf-cards.js';
import { WINDOW_DRESS_GLSL } from '../geometry/window-dress.js';
import { WIND_SWAY_GLSL } from '../motion/wind.js';
import { ITEM_L, ITEM_R } from '../motion/figure-bones.js';
import { garmentShader } from './garment-material.js';
import { PANE_MIRROR_GLSL } from './facade-glass-material.js';
import { WOUNDS } from './figure-wounds.js';
import { hairShader } from './hair-strands.js';
import { LEAF_CARD_SHADOW, leafCardTexture } from './leaf-card-texture.js';
import { LOW_LIGHT_REFLECTANCE } from './low-light.js';
import { skinPatternShader } from './skin-pattern.js';
import { patchMatteSurfaceLight, thinSurfaceLight, wetSurface } from './surface-light.js';
import { createProjectedMaterial, projectedVaryings, surfaceMicroRoughness, surfaceRelief, triplanarColor } from './surface-projection.js';
import {
  beddedRockGLSL,
  facadeColorGLSL,
  fineGrainGLSL,
  foliageColorGLSL,
  lampWashGLSL,
  mossAndLichenGLSL,
  roofColorGLSL,
  tileRoofColorGLSL,
  weatheredWallGLSL,
} from './surface-snippets.js';

// A wall's window dressing (window-dress.js), one to each instance: a town's far house shows the windows its near build lays. A
// wall's mesh carries a round tower's openings (aDressDrum) only where one stands; the others read zeros, which none looks at.
const WALL_DRESS_ASSIGN = `
        #ifdef USE_INSTANCING
          vDress = aDress; vDressFront = aDressFront; vDressDrum = aDressDrum;
        #else
          vDress = vec4(0.0); vDressFront = 0.0; vDressDrum = vec3(0.0);
        #endif
`;
const DEFAULT_WALL_NIGHT = 0.6;
const DEFAULT_WALL_NIGHT_SKY = [0.1, 0.13, 0.2];
const DEFAULT_ROOF_NIGHT_ADAPTATION = 0.82;
const DEFAULT_LEAF_GLOW = 0.45;
const CARD_GLOW = 0.35; // a leaf card's glow with the sun straight behind it, beside the sun's own light on its face
const CARD_SHEEN = 0.32; // and the sun's light on a card it reaches, besides the plain diffuse light
const DEFAULT_WALL_DUST_TINT = 'vec3(0.5, 0.5, 0.5)';

const S = 'uLook.x',
  G = 'uLook.y',
  B = 'uLook.z',
  BASE = 'uLook.w',
  WIN = 'uMore.x',
  GAS = 'uMore.y',
  MOSS = 'uMore.z',
  FINE = 'uMore.w',
  STOREY = 'uFloors.x',
  TIMBER = 'uFloors.y',
  WINW = 'uFloors.z',
  WINH = 'uFloors.w',
  // Triplanar non-skin surfaces reuse uFloors (unused outside kind === 'wall') for uniform-gated feature switches
  // so stone, rock, wood, plaster, mossed stone, and bedded rock share one WebGL program.
  TRI_TAG = 'uFloors.x',
  TRI_WASH = 'uFloors.y',
  TRI_BEDS = 'uFloors.z',
  TRI_NIGHT = 'uFloors.w',
  WALL_LAMP = 'uMore.z',
  ROOF_TILE = 'uFloors.x';

function defaultSurfaceUniforms() {
  return {
    uNight: { value: 0 },
    uNightSky: { value: 1 },
    uGas: { value: new THREE.Color(1.0, 0.72, 0.38) },
    uTime: { value: 0 },
    uLampMap: { value: null },
    uLampR: { value: new THREE.Vector4(0, 0, 0, 0) },
    uGasWash: { value: 0 },
    uDamp: { value: 0 },
    uSunLight: { value: 1 },
  };
}

/**
 * Creates a `surfaceMaterial(options)` factory and matching `lightThrough(sky, sun, glow, where)` helper
 * bound to a world's shared uniforms, cloud shadows, wind, sky occlusion, and look parameters.
 *
 * @param {object} [config]
 * @param {object} [config.uniforms] Shared uniform wrappers (`uNight`, `uNightSky`, `uDamp`, `uTime`, `uSunLight`, and when `lampWash` is enabled: `uGas`, `uLampMap`, `uLampR`, `uGasWash`).
 * @param {{ value: THREE.Vector3 }} [config.windUniform] Shared wind vector uniform for swaying foliage.
 * @param {{ uCloudField?: { value: THREE.Texture | null }, uCloudSh?: { value: THREE.Vector4 } } | null} [config.cloudUniforms=null] Cloud shadow field uniforms.
 * @param {string} [config.cloudShadeGLSL=''] GLSL declarations defining `cloudShade(vec2)` (omit for unshadowed clouds).
 * @param {((shader: object, extraIrradiance: string) => void) | null} [config.skyOcclusion=null] Sky occlusion shader patcher (e.g. `createSkyOcclusionShader().patch`).
 * @param {number} [config.clothThreads=64] Woven thread count per texture tile for figure garments.
 * @param {object} [config.garmentWear] Per-actor wear tints passed to `garmentShader`.
 * @param {object} [config.hairLook] Hair strand shading options passed to `hairShader`.
 * @param {object} [config.skinPattern] Procedural skin pattern options passed to `skinPatternShader`.
 * @param {string | [number, number, number]} [config.wallDustTint='vec3(0.5, 0.5, 0.5)'] Settled dust tint along wall bases.
 * @param {number} [config.wallNight=0.6] Night sky irradiance lift on vertical wall faces under a full moon.
 * @param {[number, number, number]} [config.wallNightSky=[0.1, 0.13, 0.2]] Linear RGB night sky tint for vertical walls.
 * @param {number} [config.roofNightAdaptation=0.82] Low-light desaturation factor on roofs at night.
 * @param {number} [config.leafGlow=0.45] Forward-scattering sun glow strength on foliage edges.
 * @param {boolean} [config.lampWash=false] Enable city street-lamp map and ambient wash sampling on walls and figures.
 * @param {boolean} [config.shadowedTranslucency=true] Gate backlit sunlight by `sunShadow()` (`installFarShadowShader`).
 * @param {{ uniforms: Record<string, { value: unknown }>, enabled?: boolean | (() => boolean), minRoughness?: number, dropPointShadows?: boolean } | null} [config.matteLight=null]
 *   Optional performance-aimed diffuse lighting override (`patchMatteSurfaceLight`) applied to non-skin, non-leaf,
 *   zero-metalness materials with `roughness >= minRoughness` (default `0.78`). Leave `null` for full PBR + PMREM.
 * @param {{ adopt: Function } | null} [config.leanLit=null] A lean lit switch (`createLeanLit`, lean-lit.js) that adopts every
 *   surface material (leaves with backlit translucency, figures' skins and garments included without sheen/gloss, and walls
 *   with night sky light); drawn as before while the switch is off.
 * @returns {{
 *   surfaceMaterial: (options: object) => THREE.MeshStandardMaterial,
 *   lightThrough: (sky: number, sun: number, glow?: number, where?: string) => string
 * }}
 */
export function createSurfaceMaterialFactory({
  uniforms: sharedUniforms = null,
  windUniform = { value: new THREE.Vector3() },
  cloudUniforms = null,
  cloudShadeGLSL = '',
  skyOcclusion = null,
  clothThreads = 64,
  garmentWear = undefined,
  hairLook = undefined,
  skinPattern = undefined,
  wallDustTint = DEFAULT_WALL_DUST_TINT,
  wallNight = DEFAULT_WALL_NIGHT,
  wallNightSky = DEFAULT_WALL_NIGHT_SKY,
  roofNightAdaptation = DEFAULT_ROOF_NIGHT_ADAPTATION,
  leafGlow = DEFAULT_LEAF_GLOW,
  lampWash = false,
  shadowedTranslucency = true,
  matteLight = null,
  leanLit = null,
} = {}) {
  const surfU = sharedUniforms ?? defaultSurfaceUniforms();
  const hair = hairShader(hairLook);
  const skinPat = skinPatternShader(skinPattern);
  const hasCloudShade = !!(cloudShadeGLSL && cloudUniforms);

  // A leaf card seen against the sun glows yellow-green with the light through it, as much as the sun reaches it past the leaves
  // over it (its cut-out shadow, `LEAF_CARD_SHADOW`): the crown of a tree with the sun behind it is lit at its thin rims and
  // gaps and dark in its depths.
  // And a leaf card the sun reaches is lit brighter and yellower than its colour alone gives (the sheen of a leaf's face and the
  // light through the leaves over it), so a crown's sunlit side reads. The sun's shadow there is `sunSeen`, which the light
  // took already where the card faces the sun (far-shadow.js): a card's fragment reads the shadow map once more at most, and
  // only when it is lit from behind.
  const cardGlow = matte => /* glsl */ `
      #if NUM_DIR_LIGHTS > 0
      if (vCard.z > 0.5) {
        float sunOn = max(dot(normal, directionalLights[0].direction), 0.0);${
          matte
            ? ' sunOn *= sunSeen;'
            : `
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( HAS_SUN_SHADOW )
          if (receiveShadow && sunOn > 0.0) sunOn *= sunSeen;
        #endif`
        }
        outgoingLight += diffuseColor.rgb * vec3(1.1, 1.05, 0.5) * directionalLights[0].color * (sunOn * ${CARD_SHEEN.toFixed(2)});
        float against = max(-dot(normalize(vViewPosition), directionalLights[0].direction), 0.0);
        if (against > 0.05) {
          float reached = 1.0;
          #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( HAS_SUN_SHADOW )
            if (receiveShadow) reached = sunOn > 0.0 ? sunSeen : sunShadow();
          #endif
          outgoingLight += diffuseColor.rgb * vec3(1.0, 1.15, 0.45) * directionalLights[0].color * (against * against * ${CARD_GLOW.toFixed(2)}) * reached * uSunLight;
        }
      }
      #endif`;
  const lightThrough = (sky, sun, glow = 0, where = '1.0') =>
    thinSurfaceLight({
      sky,
      sun,
      glow,
      where,
      sunlight: shadowedTranslucency ? 'sunSeen * uSunLight' : 'uSunLight',
      shadowed: shadowedTranslucency,
    });

  function surfaceMaterial(o) {
    const parameters = {
      vertexColors: !!o.vc,
      roughness: o.rough ?? 0.92,
      metalness: o.metal ?? 0,
      flatShading: !!o.flat,
      side: o.side ?? THREE.FrontSide,
    };
    const look = { value: new THREE.Vector4(o.scale ?? 0.16, o.gain ?? 1.7, o.bump ?? 4, o.base ?? 0) };
    const isWall = o.kind === 'wall';
    // a far window's pane mirrors the sky on its wall's own normal (the geometric one), not on the relief's bumps
    const paneNormal = o.flat ? 'normal' : 'vNormal';
    const leaf = o.kind === 'leaf';
    const roof = o.kind === 'roof' || o.kind === 'tile';
    const triPlain = !isWall && !roof && !leaf && !o.skin;
    const useLamp = lampWash && !!o.lamp;
    const useLampWall = lampWash && !!o.lampWall;
    const useCityLight = lampWash && !!(triPlain || o.tag || isWall);
    const more = {
      value: new THREE.Vector4(o.windows ?? 1, o.gas ?? 0, isWall ? (useLampWall ? 1 : 0) : (o.moss ?? 0), o.fine ?? 0),
    };
    const floors = {
      value: triPlain
        ? new THREE.Vector4(o.tag ? 1 : 0, o.wash ? 1 : 0, o.beds || 0, o.tag || o.night ? 1 : 0)
        : roof
          ? new THREE.Vector4(o.kind === 'tile' ? 1 : 0, 0, 0, 0)
          : new THREE.Vector4(o.storey ?? 3, o.timber ?? 0, o.windowW ?? 0, o.windowH ?? 0),
    };

    // a figure drawn as itself, never a crowd's (its tags in whole steps), can carry wounds and a held item alight
    const ownFigure = !!o.skin && !o.tagSteps;
    const garment = o.skin
      ? garmentShader({
          scale: S,
          threads: clothThreads,
          smoothness: hair.smoothOf('vSk'),
          wear: garmentWear,
          patternMask: o.tagSteps ? '0.0' : 'vPat',
          itemTint: ownFigure,
          wounds: ownFigure,
        })
      : null;

    let map;
    if (isWall) {
      map = facadeColorGLSL({
        scale: S,
        gain: G,
        base: BASE,
        windows: WIN,
        gas: GAS,
        storey: STOREY,
        timber: TIMBER,
        windowW: WINW,
        windowH: WINH,
        ruin: 'uniform',
        lampWall: useCityLight ? WALL_LAMP : false,
        lampWash,
      });
    } else if (roof) {
      map = `/* glsl */
      if (${ROOF_TILE} > 0.5) {
${tileRoofColorGLSL({ scale: S, gain: G })}
      } else {
${roofColorGLSL({ scale: S, gain: G })}
      }`;
    } else if (leaf) {
      map = foliageColorGLSL({ scale: S });
    } else if (triPlain) {
      map = `/* glsl */
${triplanarColor({ texture: 'uTex', scale: S, gain: G, height: 'gH' })}
float wallHeight = vWy - 1000.0 * step(500.0, vWy);${beddedRockGLSL(TRI_BEDS)}${fineGrainGLSL(FINE)}${mossAndLichenGLSL({
        scale: S,
        moss: MOSS,
        tagged: TRI_TAG,
      })}${weatheredWallGLSL({ wash: TRI_WASH, dustTint: wallDustTint, lampWash, gas: GAS, enabled: TRI_TAG })}`;
    } else {
      map = `/* glsl */
${triplanarColor({ texture: 'uTex', scale: S, gain: G, height: 'gH' })}${o.tag ? '\nfloat wallHeight = vWy - 1000.0 * step(500.0, vWy);' : ''}${
        o.beds ? beddedRockGLSL(o.beds) : ''
      }${o.fine ? fineGrainGLSL(FINE) : ''}${o.moss ? mossAndLichenGLSL({ scale: S, moss: MOSS, tagged: !!o.tag }) : ''}${
        o.tag ? weatheredWallGLSL({ wash: !!o.wash, dustTint: wallDustTint, lampWash, gas: GAS }) : ''
      }${o.skin ? garment.color + (o.tagSteps ? '' : hair.strands) : ''}`;
    }

    const uniforms = {
      uTex: { value: o.tex },
      uLook: look,
      uMore: more,
      uFloors: floors,
      uNight: surfU.uNight,
      uNightSky: surfU.uNightSky,
      uTime: surfU.uTime,
      uWind: windUniform,
      uDamp: surfU.uDamp,
    };
    if (lampWash) {
      uniforms.uGas = surfU.uGas;
      uniforms.uLampMap = surfU.uLampMap;
      uniforms.uLampR = surfU.uLampR;
      uniforms.uGasWash = surfU.uGasWash;
    }
    if (hasCloudShade) {
      uniforms.uCloudField = cloudUniforms.uCloudField;
      uniforms.uCloudSh = cloudUniforms.uCloudSh;
    }
    if (leaf) {
      uniforms.uSunLight = surfU.uSunLight;
      uniforms.uLeafCards = { value: leafCardTexture() };
    }
    let actorWearUniform = null,
      actorState = null;
    if (o.skin) {
      uniforms.uFolds = { value: o.folds[0] };
      uniforms.uCrumple = { value: o.folds[1] };
      actorWearUniform = { value: new THREE.Vector4(0, 0, 0, 0) };
      uniforms.uActorWear = actorWearUniform;
      if (ownFigure) {
        // the figure's draw hands these on with its wear (rendering/figure-skeleton.js)
        actorState = { wounds: { value: new Float32Array(4 * WOUNDS) }, burn: { value: new THREE.Vector4(0, 0, 0, 0) } };
        uniforms.uActorWounds = actorState.wounds;
        uniforms.uActorBurn = actorState.burn;
      }
    }

    const nightSkyVec = wallNightSky.map(c => (c * wallNight * Math.PI).toFixed(4)).join(', ');
    const nightIrradiance = triPlain
      ? `irradiance += vec3(${nightSkyVec}) * uNight * uNightSky * ${TRI_NIGHT} * (1.0 - abs(normalize(vLN).y));`
      : o.tag || o.kind === 'wall' || o.night
        ? `irradiance += vec3(${nightSkyVec}) * uNight * uNightSky * (1.0 - abs(normalize(vLN).y));`
        : '';

    // Three.js gives one program to every material whose parameters and key are equal, so the key parts any two materials
    // whose shader text differs: every option read while the text was built is in it. The factory's own configuration is
    // the same for every material it makes and is not in the key.
    const skinTagSteps = o.skin && o.tagSteps ? o.tagSteps.toFixed(1) : '';
    const matteActive = !!(matteLight && (typeof matteLight.enabled === 'function' ? matteLight.enabled() : matteLight.enabled !== false));
    const lambert = !!o.lambert;
    // a Lambert material has no standard lighting for the matte patch to replace
    const useMatte =
      matteActive && !o.skin && !lambert && parameters.metalness === 0 && parameters.roughness >= (matteLight.minRoughness ?? 0.78);
    const useTranslucency = leaf && o.translucency !== false;
    const useRelief = o.relief !== false;
    const variantSuffix = (lambert ? ':lambert' : '') + (leaf && !useTranslucency ? ':notrans' : '') + (!useRelief ? ':norelief' : '');
    const cacheKey =
      (triPlain
        ? 'surf:tri:' + [!!o.flat, useLamp].join(':') + (lampWash ? '' : ':nolamp')
        : isWall
          ? 'surf:wall:' + [!!o.flat, !!o.tag, !!o.skin, skinTagSteps, useLamp].join(':') + (lampWash ? '' : ':nolamp')
          : roof
            ? 'surf:roof:' + [!!o.flat, !!o.tag, !!o.night, !!o.skin, skinTagSteps, useLamp].join(':') + (lampWash ? '' : ':nolamp')
            : 'surf:' +
              [
                o.kind,
                !!o.moss,
                !!o.fine,
                o.beds || 0,
                !!o.flat,
                !!o.tag,
                !!o.wash,
                !!o.skin,
                skinTagSteps,
                useLamp,
                useLampWall,
                !!o.night,
              ].join(':') +
              (lampWash ? '' : ':nolamp')) +
      variantSuffix +
      (useMatte ? ':matte' : '');

    const hasWallTag = triPlain || !!o.tag;
    const mat = createProjectedMaterial(parameters, {
      cacheKey,
      lambert,
      uniforms,
      vertex: {
        declarations:
          (leaf
            ? '\nattribute float aLeaf; varying float vLeaf; varying vec3 vCard; uniform float uTime; uniform vec3 uWind;' +
              WIND_SWAY_GLSL +
              LEAF_CARD_VERTEX_GLSL
            : '') +
          (hasWallTag ? '\nattribute float aTag; varying float vWy;' : '') +
          (isWall
            ? '\nattribute vec4 aDress; attribute float aDressFront; attribute vec3 aDressDrum; flat varying vec4 vDress; flat varying float vDressFront; flat varying vec3 vDressDrum;'
            : '') +
          (o.skin ? '\nattribute float aTag; varying float vSk;' + (o.tagSteps ? '' : skinPat.vertexDeclarations) : '') +
          (ownFigure ? '\nvarying float vHeld;' : '') +
          (useLamp ? '\nuniform sampler2D uLampMap; uniform vec4 uLampR; uniform float uNight; varying float vLamp;' : ''),
        // a plant sways in the wind with its height; a leaf card flutters besides, each corner on its own beat, as much as the
        // wind blows (none in a calm)
        deformInstance: leaf
          ? `transformed.xz += clamp(aLeaf, 0.0, 1.0) * windSway(instanceMatrix[3].xyz, position.y, 0.004, 0.008, position.y * 0.6);
          if (aLeaf > 1.5) {
            float beat = dot(position, vec3(1.7, 2.3, 1.3)) + instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.17;
            transformed += vec3(sin(uTime * 4.1 + beat), sin(uTime * 3.3 + beat * 1.3), cos(uTime * 3.7 + beat)) * (0.03 * min(length(uWind.xy), 2.0) * (0.5 + uWind.z));
          }`
          : '',
        assign: `${leaf ? ' vLeaf = clamp(aLeaf, 0.0, 1.0); vCard = leafCardOf(aLeaf);' : ''}${hasWallTag ? ' vWy = position.y - aTag;' : ''}${isWall ? WALL_DRESS_ASSIGN : ''}${
          o.skin ? (o.tagSteps ? ` vSk = aTag / ${o.tagSteps.toFixed(1)};` : skinPat.vertexAssign) : ''
        }${
          // what is held is told by the bone its vertices follow; a mesh that is not skinned (a still cast) holds nothing
          ownFigure
            ? `
#ifdef USE_SKINNING
        vHeld = (skinIndex.x == ${ITEM_R}.0 || skinIndex.x == ${ITEM_L}.0) ? 1.0 : 0.0;
#else
        vHeld = 0.0;
#endif`
            : ''
        }${
          useLamp
            ? `
        { vec4 fo = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          #ifdef USE_INSTANCING
            fo = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          #endif
          vec2 luv = (fo.xz - uLampR.xy) * uLampR.zw; vLamp = (uNight > 0.0 && luv.x > 0.0 && luv.x < 1.0 && luv.y > 0.0 && luv.y < 1.0) ? texture2D(uLampMap, luv).r : 0.0; }`
            : ''
        }`,
      },
      declarations:
        (hasCloudShade ? cloudShadeGLSL : '') +
        `\nuniform sampler2D uTex; uniform float uNight, uNightSky, uDamp;${lampWash ? ' uniform vec3 uGas;' : ''} uniform vec4 uLook, uMore, uFloors; ` +
        projectedVaryings +
        (leaf ? ' varying float vLeaf; varying vec3 vCard; uniform float uSunLight; uniform sampler2D uLeafCards;' : '') +
        (hasWallTag ? ' varying float vWy;' : '') +
        (isWall
          ? PANE_MIRROR_GLSL +
            '\nfloat gGlass = 0.0; // how much of a far window is bare pane: its cloth, shutter and boards taken off it\nflat varying vec4 vDress; flat varying float vDressFront; flat varying vec3 vDressDrum;\n' +
            WINDOW_DRESS_GLSL
          : '') +
        (useLamp ? ' varying float vLamp;' : '') +
        (useCityLight ? ' uniform sampler2D uLampMap;' : '') +
        (roof ? LOW_LIGHT_REFLECTANCE : '') +
        (o.skin ? ' varying float vSk;' + (o.tagSteps ? '' : skinPat.declarations) + garment.declarations + hair.declarations : '') +
        '\nfloat beam(float d, float hw, float a) { return 1.0 - smoothstep(hw - a, hw + a, d); }' +
        '\nfloat gWin = 0.0; float gLit = 0.0; float gWarm = 0.5; float gPower = 1.0; float gGlow = 0.0; float gWindow = 0.0; float gH = 0.5; vec3 gTint = vec3(1.0);' +
        (lampWash ? lampWashGLSL({ includeCityLight: useCityLight }) : ''),
      color: map,
      normal: useRelief
        ? `/* glsl */
        ${o.skin ? garment.normal : ''}
${surfaceRelief({ height: 'gH', strength: B, fadeStart: '14.0', fadeEnd: '60.0' })}
        ${o.skin && !o.tagSteps ? hair.lie : ''}`
        : o.skin
          ? `/* glsl */
        ${garment.normal}
        ${!o.tagSteps ? hair.lie : ''}`
          : '',
      finish(sh) {
        const lampEmissive = lampWash
          ? ' + (uGas * gGlow + vec3(1.0, 0.6, 0.28) * diffuseColor.rgb * gWindow * 1.1) * uNight * (1.0 - gWin)'
          : '';
        sh.fragmentShader = sh.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `/* glsl */
#include <emissivemap_fragment>
        ${roof ? `diffuseColor.rgb = lowLightReflectance(diffuseColor.rgb, uNight * ${roofNightAdaptation});` : ''}
        ${hasCloudShade ? 'diffuseColor.rgb *= cloudShade(vCW);' : ''}
        ${wetSurface({ dampness: 'uDamp', darkening: '(0.14 + 0.16 * up)', roughness: '0.3', sheen: '0.6' })}      // the same drifting cloud shadows as the ground under them; rain darkens stone, and wets what faces the sky
        totalEmissiveRadiance += mix(vec3(1.0, 0.5, 0.2), vec3(1.0, 0.8, 0.5), gWarm) * gTint * gPower * gLit * uNight * 1.35${lampEmissive}${
          // an unlit pane mirrors the sky, as the kit's glass does (facade-glass-material.js's PANE)
          isWall ? ` + gGlass * paneMirror(${paneNormal}) * paneShare(${paneNormal})` : ''
        };${
          useLamp
            ? '\n        totalEmissiveRadiance += uGas * diffuseColor.rgb * (vLamp * uNight * 1.5 * (0.25 + clamp(0.5 + 0.6 * dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), 0.0, 1.0)));      // lamps hang above: brows, cheeks and shoulders catch their light, the underside of a jaw does not'
            : ''
        }${
          roof
            ? '\n        totalEmissiveRadiance += diffuseColor.rgb * vec3(0.1, 0.13, 0.2) * uNight * (0.45 + 0.55 * clamp(normalize(vLN).y, 0.0, 1.0));      // the night sky on the slopes, so roofs seen from above are not holes'
            : ''
        }${o.skin ? '\n' + garment.emissive : ''}`,
        );
        if (useMatte) {
          if (skyOcclusion) skyOcclusion(sh, '');
          patchMatteSurfaceLight(sh, matteLight.uniforms, {
            skyOpenExpr: skyOcclusion ? 'skyOpen(normal)' : null,
            extraIrradiance: nightIrradiance,
            extraOutgoing: useTranslucency
              ? lightThrough(0.4, 0.3, leafGlow).replace('#include <opaque_fragment>', '') + cardGlow(true)
              : '',
            dropPointShadows: matteLight.dropPointShadows ?? true,
            oneTapShadow: !!matteLight.oneTapShadow,
          });
        } else if (skyOcclusion) {
          skyOcclusion(sh, nightIrradiance);
        } else if (nightIrradiance) {
          sh.fragmentShader = sh.fragmentShader.replace(
            '#include <lights_fragment_begin>',
            `#include <lights_fragment_begin>\n#if defined( RE_IndirectDiffuse )\n  ${nightIrradiance}\n#endif`,
          );
        }
        if (useTranslucency && !useMatte)
          sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', cardGlow(false) + lightThrough(0.4, 0.3, leafGlow));
        if (o.skin) {
          if (!o.tagSteps) {
            sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${skinPat.color}`);
          }
          sh.fragmentShader = sh.fragmentShader
            .replace(
              '#include <roughnessmap_fragment>',
              `/* glsl */
#include <roughnessmap_fragment>
        ${garment.roughness}
        ${o.tagSteps ? '' : hair.sheen}
        ${o.tagSteps ? '' : skinPat.roughness}`,
            )
            .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + garment.metalness);
        } else {
          sh.fragmentShader = sh.fragmentShader.replace(
            '#include <roughnessmap_fragment>',
            `/* glsl */
#include <roughnessmap_fragment>
        ${surfaceMicroRoughness({ height: 'gH', strength: '0.15', fadeStart: '8.0', fadeEnd: '36.0' })}`,
          );
        }
      },
    });
    if (actorWearUniform) mat.userData.uActorWear = actorWearUniform;
    if (actorState) Object.assign(mat.userData, { uActorWounds: actorState.wounds, uActorBurn: actorState.burn });
    if (leaf) mat.userData.shadowCut = LEAF_CARD_SHADOW; // leaf cards cast leaf-shaped shade (installShadowDepth)
    // Foliage keeps backlit sun transmission inside the lean program via `translucency`.
    if (leanLit) {
      leanLit.adopt(mat, {
        irradiance: nightIrradiance,
        plainColor: !!o.leanPlain,
        translucency: leaf && useTranslucency ? 0.3 : 0,
      });
    }
    return mat;
  }

  return { surfaceMaterial, lightThrough };
}
