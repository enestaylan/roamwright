/**
 * Factory for procedural world surface materials: triplanar stone, plaster, brick, wood and rock,
 * timber-framed facades with window grids, sloped and tiled roofs, foliage crowns, figures with garment, hair and coat
 * shading, cloud shadows, rain wetting, sky occlusion, night wall lift, and optional street-lamp wash.
 *
 * ```js
 * const { surfaceMaterial } = createSurfaceMaterialFactory(),
 *   wall = surfaceMaterial({ kind: 'tri', vc: true, tex: stone, scale: 0.17 }),
 *   cut = surfaceMaterial({ kind: 'tri', vc: true, tex: blocks, scale: 0.34, fine: 1.2, grain: plaster });
 * ```
 *
 * `fine` lays a grain over a triplanar surface for who stands near: its own tile again, smaller, which suits earth and rock. Where the tile shows
 * joints that would draw little stones within the stones, so `grain` names another tile for it.
 *
 * @level part
 * @need stone, plaster, brick, wood, roofs and people's clothes, all of one family
 * @module
 */

import * as THREE from 'three';
import { LEVEL_GRAIN } from '../../geometry/towns/house-kit-frame.js';
import { LEAF_CARD_VERTEX_GLSL } from '../../geometry/plants/leaf-cards.js';
import { WINDOW_DRESS_GLSL } from '../../geometry/towns/window-dress.js';
import { TREE_SWAY_GLSL, WIND_SWAY_GLSL } from '../../motion/weather/wind.js';
import { PANE_MIRROR_GLSL } from './facade-glass-material.js';
import { createFigureStages } from './figure-stages.js';
import { LEAF_CARD_SHADOW, leafShadowWind } from './leaf-card-texture.js';
import { barkTexture, leafCardTexture } from './plant-textures.js';
import { LOW_LIGHT_REFLECTANCE } from './low-light.js';
import { patchMatteSurfaceLight, thinSurfaceLight, wetSurface } from './surface-light.js';
import { wallTiltGLSL } from './old-plaster.js';
import { GROUND_BOUNCE, ROCK_DECLARATIONS, rockColor, rockRelief } from './rock-surface.js';
import { TIMBER_DECLARATIONS, TIMBER_VERTEX, timberColor } from './timber-surface.js';
import {
  createProjectedMaterial,
  projectedVaryings,
  surfaceMicroRoughness,
  surfaceRelief,
  triplanarColor,
  trueLie,
} from './surface-projection.js';
import {
  beddedRockGLSL,
  fineGrainGLSL,
  foliageColorGLSL,
  lampWashGLSL,
  leafCardGlowGLSL,
  mossAndLichenGLSL,
  roofColorGLSL,
  tileRoofColorGLSL,
  weatheredWallGLSL,
} from './surface-snippets.js';
import { facadeColorGLSL } from './facade-color.js';
import { marksInNormal, rubbedEdges, wornEdgeAssign, wornEdgeDeclarations, wornEdgeVertex, wornNormal } from './worn-edges.js';

// A wall's window dressing (window-dress.js), one to each instance: a town's far house shows the windows its near build lays. A
// wall's mesh carries a round tower's openings (aDressDrum) only where one stands; the others read zeros, which none looks at.
const WALL_DRESS_ASSIGN = `
        #ifdef USE_INSTANCING
          vDress = aDress; vDressFront = aDressFront; vDressDrum = aDressDrum;
        #else
          vDress = vec4(0.0); vDressFront = 0.0; vDressDrum = vec3(0.0);
        #endif
`;
// Timber that lies along the ground's plane is tagged LEVEL_GRAIN further down (geometry/towns/house-kit-frame.js): its grain turns to run along it.
const LEVEL_ASSIGN = ` vLevel = floor(vWy / ${LEVEL_GRAIN.toFixed(1)} + 0.5); vWy -= ${LEVEL_GRAIN.toFixed(1)} * vLevel;`, // 1 where it lies along z, 2 along x
  LEVEL = 'min(vLevel, 1.0)',
  ATHWART = 'step(1.5, vLevel)';
const OWN_COLOUR = '#include <color_fragment>'; // where three.js lays a vertex's and an instance's colour on
const DEFAULT_WALL_NIGHT = 0.6;
const DEFAULT_WALL_NIGHT_SKY = [0.1, 0.13, 0.2];
const DEFAULT_ROOF_NIGHT_ADAPTATION = 0.82;
const DEFAULT_LEAF_GLOW = 0.45;
const DEFAULT_WALL_DUST_TINT = 'vec3(0.5, 0.5, 0.5)';

const SCALE = 'uLook.x',
  GAIN = 'uLook.y',
  BUMP = 'uLook.z',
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

// Metres that an edge is worn round by where a stuff does not say (`worn`): dressed stone and plaster, and the thin edge of a roof's tiles or boards,
// one number for both, since they share a shader program.
const WORN_BY = Object.freeze({ tri: 0.012, roof: 0.008, tile: 0.008 });

/** @returns {Record<string, { value: unknown }>} The uniforms such materials read where no world gives its own: a dry day. */
export function defaultSurfaceUniforms() {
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
 * @param {{ value: THREE.Vector2 }} [config.windAxisUniform] Fixed prevailing direction for travelling waves.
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
 * @param {() => boolean} [config.farLeaves] Asked as a leaf material is made (no by default): whether a crown of leaf cards keeps its leaves however small it is drawn, for a world that shows its
 *   trees in full far off; without it they thin out where a card is smaller than its picture.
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
  windAxisUniform = { value: new THREE.Vector2(1, 0) },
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
  farLeaves = () => false,
  lampWash = false,
  shadowedTranslucency = true,
  matteLight = null,
  leanLit = null,
} = {}) {
  const surfU = sharedUniforms ?? defaultSurfaceUniforms();
  const figureStages = createFigureStages({ scale: SCALE, threads: clothThreads, wear: garmentWear, hairLook, skinPattern });
  const hasCloudShade = !!(cloudShadeGLSL && cloudUniforms);

  const lightThrough = (sky, sun, glow = 0, where = '1.0') =>
    thinSurfaceLight({
      sky,
      sun,
      glow,
      where,
      sunlight: shadowedTranslucency ? 'sunSeen * uSunLight' : 'uSunLight',
      shadowed: shadowedTranslucency,
    });

  function surfaceMaterial(options) {
    const parameters = {
      vertexColors: !!options.vc,
      roughness: options.rough ?? 0.92,
      metalness: options.metal ?? 0,
      flatShading: !!options.flat,
      side: options.side ?? THREE.FrontSide,
    };
    const look = { value: new THREE.Vector4(options.scale ?? 0.16, options.gain ?? 1.7, options.bump ?? 4, options.base ?? 0) };
    const isWall = options.kind === 'wall';
    const leaf = options.kind === 'leaf';
    const roof = options.kind === 'roof' || options.kind === 'tile';
    const triPlain = !isWall && !roof && !leaf && !options.skin;
    const rock = triPlain && !!options.rock;
    const useLamp = lampWash && !!options.lamp;
    const useLampWall = lampWash && !!options.lampWall;
    const useCityLight = lampWash && !!(triPlain || options.tag || isWall);
    const more = {
      value: new THREE.Vector4(
        options.windows ?? 1,
        options.gas ?? 0,
        isWall ? (useLampWall ? 1 : 0) : (options.moss ?? 0),
        options.fine ?? 0,
      ),
    };
    const floors = {
      value: triPlain
        ? new THREE.Vector4(options.tag ? 1 : 0, options.wash ? 1 : 0, options.beds || 0, options.tag || options.night ? 1 : 0)
        : roof
          ? new THREE.Vector4(options.kind === 'tile' ? 1 : 0, 0, 0, 0)
          : new THREE.Vector4(options.storey ?? 3, options.timber ?? 0, options.windowW ?? 0, options.windowH ?? 0),
    };

    const figure = figureStages(options);

    let map;
    if (figure && !figure.textured) map = '';
    else if (isWall) {
      map = facadeColorGLSL({
        scale: SCALE,
        gain: GAIN,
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
${tileRoofColorGLSL({ scale: SCALE, gain: GAIN })}
      } else {
${roofColorGLSL({ scale: SCALE, gain: GAIN })}
      }`;
    } else if (leaf) {
      map = foliageColorGLSL({ scale: SCALE, farLeaves: farLeaves() });
    } else if (triPlain && options.planked) {
      map = `${OWN_COLOUR}\n${timberColor({ texture: 'uTex', gain: GAIN })}`;
    } else if (rock) {
      map = rockColor({ texture: 'uTex', scale: SCALE, gain: GAIN, fine: FINE, moss: MOSS, beds: TRI_BEDS });
    } else if (triPlain) {
      map = `/* glsl */
${triplanarColor({ texture: 'uTex', scale: SCALE, gain: GAIN, height: 'gH', level: LEVEL, athwart: ATHWART })}
float wallHeight = vWy - 1000.0 * step(500.0, vWy);${beddedRockGLSL(TRI_BEDS)}${fineGrainGLSL(FINE, LEVEL, ATHWART, !!options.grain)}${mossAndLichenGLSL(
        {
          scale: SCALE,
          moss: MOSS,
          tagged: TRI_TAG,
        },
      )}${weatheredWallGLSL({ wash: TRI_WASH, dustTint: wallDustTint, lampWash, gas: GAS, enabled: TRI_TAG })}`;
    } else {
      map = `/* glsl */
${triplanarColor({ texture: 'uTex', scale: SCALE, gain: GAIN, height: 'gH' })}${options.tag ? '\nfloat wallHeight = vWy - 1000.0 * step(500.0, vWy);' : ''}${
        options.beds ? beddedRockGLSL(options.beds) : ''
      }${options.fine ? fineGrainGLSL(FINE) : ''}${options.moss ? mossAndLichenGLSL({ scale: SCALE, moss: MOSS, tagged: !!options.tag }) : ''}${
        options.tag ? weatheredWallGLSL({ wash: !!options.wash, dustTint: wallDustTint, lampWash, gas: GAS }) : ''
      }${figure?.color ?? ''}`;
    }

    const uniforms = {
      uTex: { value: options.tex },
      uLook: look,
      uMore: more,
      uFloors: floors,
      uNight: surfU.uNight,
      uNightSky: surfU.uNightSky,
      uTime: surfU.uTime,
      uWind: windUniform,
      uDamp: surfU.uDamp,
    };
    if (triPlain && options.grain) uniforms.uGrain = { value: options.grain };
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
      uniforms.uWindAxis = windAxisUniform;
      uniforms.uLeafCards = { value: leafCardTexture() };
      uniforms.uBark = { value: barkTexture() };
      leafShadowWind({ uTime: surfU.uTime, uWind: windUniform, uWindAxis: windAxisUniform });
    }
    if (figure) Object.assign(uniforms, figure.uniforms);

    const nightSkyVec = wallNightSky.map(c => (c * wallNight * Math.PI).toFixed(4)).join(', ');
    const nightIrradiance = triPlain
      ? `irradiance += vec3(${nightSkyVec}) * uNight * uNightSky * ${TRI_NIGHT} * (1.0 - abs(normalize(vLN).y));${rock ? GROUND_BOUNCE : ''}`
      : options.tag || options.kind === 'wall' || options.night
        ? `irradiance += vec3(${nightSkyVec}) * uNight * uNightSky * (1.0 - abs(normalize(vLN).y));`
        : '';

    // Three.js gives one program to every material whose parameters and key are equal, so the key parts any two materials
    // whose shader text differs: every option read while the text was built is in it. The factory's own configuration is
    // the same for every material it makes and is not in the key.
    const skinTagSteps = options.skin && options.tagSteps ? options.tagSteps.toFixed(1) : '';
    const matteActive = !!(matteLight && (typeof matteLight.enabled === 'function' ? matteLight.enabled() : matteLight.enabled !== false));
    const lambert = !!options.lambert;
    // a Lambert material has no standard lighting for the matte patch to replace
    const useMatte =
      matteActive && !options.skin && !lambert && parameters.metalness === 0 && parameters.roughness >= (matteLight.minRoughness ?? 0.78);
    const useTranslucency = leaf && options.translucency !== false;
    const useRelief = options.relief !== false;
    const wornBy = leaf || rock || figure || options.flat ? 0 : (options.worn ?? WORN_BY[options.kind] ?? WORN_BY.tri);
    const variantSuffix =
      (options.person ? ':' + options.person : '') +
      (options.gloss ? ':gloss' + options.gloss : '') +
      (options.freckled ? ':freckled' + options.freckled : '') +
      (options.hide ? ':hide' + (options.motion ? ':' + options.motion.key : '') : '') +
      (lambert ? ':lambert' : '') +
      (leaf && !useTranslucency ? ':notrans' : '') +
      (!useRelief ? ':norelief' : '') +
      (options.planked ? ':planked' : '') +
      (wornBy ? ':worn' + wornBy : '') +
      (rock ? ':rock' : '') +
      (triPlain && options.grain ? ':grain' : '');
    const cacheKey =
      (triPlain
        ? 'surf:tri:' + [!!options.flat, useLamp].join(':') + (lampWash ? '' : ':nolamp')
        : isWall
          ? 'surf:wall:' + [!!options.flat, !!options.tag, !!options.skin, skinTagSteps, useLamp].join(':') + (lampWash ? '' : ':nolamp')
          : roof
            ? 'surf:roof:' +
              [!!options.flat, !!options.tag, !!options.night, !!options.skin, skinTagSteps, useLamp].join(':') +
              (lampWash ? '' : ':nolamp')
            : 'surf:' +
              [
                options.kind,
                !!options.moss,
                !!options.fine,
                options.beds || 0,
                !!options.flat,
                !!options.tag,
                !!options.wash,
                !!options.skin,
                skinTagSteps,
                useLamp,
                useLampWall,
                !!options.night,
              ].join(':') +
              (lampWash ? '' : ':nolamp')) +
      variantSuffix +
      (useMatte ? ':matte' : '');

    const relief = rock
      ? useRelief
        ? rockRelief(BUMP)
        : ''
      : (useRelief ? surfaceRelief({ height: 'gH', strength: BUMP, fadeStart: '14.0', fadeEnd: '60.0' }) : '') +
        (triPlain ? wallTiltGLSL : options.kind === 'tile' || options.kind === 'roof' ? trueLie : '') +
        (wornBy ? wornNormal : '');
    const hasWallTag = triPlain || !!options.tag;
    const mat = createProjectedMaterial(parameters, {
      cacheKey,
      lambert,
      uniforms,
      vertex: {
        declarations:
          (leaf
            ? '\nattribute float aLeaf; attribute vec3 aBark; varying float vLeaf; varying vec3 vCard; varying vec3 vBark; uniform float uTime; uniform vec3 uWind; uniform vec2 uWindAxis;' +
              WIND_SWAY_GLSL +
              TREE_SWAY_GLSL +
              LEAF_CARD_VERTEX_GLSL
            : '') +
          (hasWallTag ? '\nattribute float aTag; varying float vWy;' + (triPlain ? ' flat varying float vLevel;' : '') : '') +
          (options.planked ? TIMBER_VERTEX.declarations : '') +
          (isWall
            ? '\nattribute vec4 aDress; attribute float aDressFront; attribute vec3 aDressDrum; flat varying vec4 vDress; flat varying float vDressFront; flat varying vec3 vDressDrum;'
            : '') +
          (wornBy ? '\n' + wornEdgeVertex : '') +
          (figure?.vertexDeclarations ?? '') +
          (useLamp ? '\nuniform sampler2D uLampMap; uniform vec4 uLampR; uniform float uNight; varying float vLamp;' : ''),
        // a plant sways whole in the wind, wood and leaf by one field (TREE_SWAY_GLSL); a leaf card flutters besides, each
        // corner on its own beat, as much as the wind blows (none in a calm)
        deformInstance: leaf
          ? `transformed += treeSway(instanceMatrix, position, aLeaf);
          if (aLeaf > 1.5) {
            float beat = dot(position, vec3(1.7, 2.3, 1.3)) + instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.17;
            transformed += vec3(sin(uTime * 4.1 + beat), sin(uTime * 3.3 + beat * 1.3), cos(uTime * 3.7 + beat)) * (0.03 * min(length(uWind.xy), 2.0) * (0.5 + uWind.z));
          }`
          : '',
        assign: `${leaf ? ' vLeaf = clamp(aLeaf, 0.0, 1.0); vCard = leafCardOf(aLeaf); vBark = aBark;' : ''}${hasWallTag ? ' vWy = position.y - aTag;' : ''}${triPlain ? LEVEL_ASSIGN : ''}${options.planked ? TIMBER_VERTEX.assign : ''}${wornBy ? wornEdgeAssign(marksInNormal) : ''}${isWall ? WALL_DRESS_ASSIGN : ''}${
          figure?.vertexAssign ?? ''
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
        `\nuniform sampler2D uTex;${uniforms.uGrain ? ' uniform sampler2D uGrain;' : ''} uniform float uNight, uNightSky, uDamp;${lampWash ? ' uniform vec3 uGas;' : ''} uniform vec4 uLook, uMore, uFloors; ` +
        projectedVaryings +
        (leaf
          ? ' varying float vLeaf; varying vec3 vCard; varying vec3 vBark; uniform float uSunLight; uniform sampler2D uLeafCards; uniform mediump sampler2DArray uBark;'
          : '') +
        (hasWallTag ? ' varying float vWy;' : '') +
        (triPlain ? ' flat varying float vLevel; vec3 gTilt = vec3(0.0);' : '') +
        (options.planked ? TIMBER_DECLARATIONS : '') +
        (wornBy ? wornEdgeDeclarations : '') +
        (rock ? ROCK_DECLARATIONS : '') +
        (isWall
          ? PANE_MIRROR_GLSL +
            '\nfloat gGlass = 0.0; // how much of a far window is bare pane: its cloth, shutter and boards taken off it\nflat varying vec4 vDress; flat varying float vDressFront; flat varying vec3 vDressDrum;\n' +
            WINDOW_DRESS_GLSL
          : '') +
        (useLamp ? ' varying float vLamp;' : '') +
        (useCityLight ? ' uniform sampler2D uLampMap;' : '') +
        (roof ? LOW_LIGHT_REFLECTANCE : '') +
        (figure?.declarations ?? '') +
        '\nfloat beam(float d, float hw, float a) { return 1.0 - smoothstep(hw - a, hw + a, d); }' +
        '\nfloat gWin = 0.0; float gLit = 0.0; float gWarm = 0.5; float gPower = 1.0; float gGlow = 0.0; float gWindow = 0.0; float gH = 0.5; vec3 gTint = vec3(1.0);' +
        (lampWash ? lampWashGLSL({ includeCityLight: useCityLight }) : ''),
      color: wornBy ? map + rubbedEdges(wornBy) : map,
      normal: figure ? figure.normal(relief) : relief && `/* glsl */\n        \n${relief}\n        `,
      finish(shader) {
        // three.js colours a fragment after its map; a plank has to have its own colour before salt and wear are laid over it
        if (options.planked) {
          const again = shader.fragmentShader.lastIndexOf(OWN_COLOUR);
          shader.fragmentShader = shader.fragmentShader.slice(0, again) + shader.fragmentShader.slice(again + OWN_COLOUR.length);
        }
        const lampEmissive = lampWash
          ? ' + (uGas * gGlow + vec3(1.0, 0.6, 0.28) * diffuseColor.rgb * gWindow * 1.1) * uNight * (1.0 - gWin)'
          : '';
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `/* glsl */
#include <emissivemap_fragment>
        ${roof ? `diffuseColor.rgb = lowLightReflectance(diffuseColor.rgb, uNight * ${roofNightAdaptation});` : ''}
        ${hasCloudShade ? 'diffuseColor.rgb *= cloudShade(vCW);' : ''}
        ${wetSurface({ dampness: 'uDamp', darkening: '(0.14 + 0.16 * up)', roughness: '0.3', sheen: '0.6' })}      // the same drifting cloud shadows as the ground under them; rain darkens stone, and wets what faces the sky
        totalEmissiveRadiance += mix(vec3(1.0, 0.5, 0.2), vec3(1.0, 0.8, 0.5), gWarm) * gTint * gPower * gLit * uNight * 1.35${lampEmissive}${
          // an unlit pane mirrors the sky on its wall's own normal (the geometric one, before relief), as the kit's glass does (facade-glass-material.js's PANE)
          isWall ? ' + gGlass * paneMirror(nonPerturbedNormal) * paneShare(nonPerturbedNormal)' : ''
        };${
          useLamp
            ? '\n        totalEmissiveRadiance += uGas * diffuseColor.rgb * (vLamp * uNight * 1.5 * (0.25 + clamp(0.5 + 0.6 * dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), 0.0, 1.0)));      // lamps hang above: brows, cheeks and shoulders catch their light, the underside of a jaw does not'
            : ''
        }${
          roof
            ? '\n        totalEmissiveRadiance += diffuseColor.rgb * vec3(0.1, 0.13, 0.2) * uNight * (0.45 + 0.55 * clamp(normalize(vLN).y, 0.0, 1.0));      // the night sky on the slopes, so roofs seen from above are not holes'
            : ''
        }${figure?.emissive ?? ''}`,
        );
        if (useMatte) {
          if (skyOcclusion) skyOcclusion(shader, '');
          patchMatteSurfaceLight(shader, matteLight.uniforms, {
            skyOpenExpr: skyOcclusion ? 'skyOpen(normal)' : null,
            extraIrradiance: nightIrradiance,
            extraOutgoing: useTranslucency
              ? lightThrough(0.4, 0.3, leafGlow).replace('#include <opaque_fragment>', '') + leafCardGlowGLSL(true)
              : '',
            dropPointShadows: matteLight.dropPointShadows ?? true,
            oneTapShadow: !!matteLight.oneTapShadow,
          });
        } else if (skyOcclusion) {
          skyOcclusion(shader, nightIrradiance);
        } else if (nightIrradiance) {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <lights_fragment_begin>',
            `#include <lights_fragment_begin>\n#if defined( RE_IndirectDiffuse )\n  ${nightIrradiance}\n#endif`,
          );
        }
        if (useTranslucency && !useMatte)
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            leafCardGlowGLSL(false) + lightThrough(0.4, 0.3, leafGlow),
          );
        if (figure) {
          shader.fragmentShader = figure.finish(shader.fragmentShader);
          if (figure.vertex) shader.vertexShader = figure.vertex(shader.vertexShader);
        } else {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <roughnessmap_fragment>',
            `/* glsl */
#include <roughnessmap_fragment>
        ${surfaceMicroRoughness({ height: 'gH', strength: '0.15', fadeStart: '8.0', fadeEnd: '36.0' })}`,
          );
        }
      },
    });
    if (figure) Object.assign(mat.userData, figure.handed);
    if (wornBy) mat.userData.wornMarks = 'normal'; // where its corners say which edges are worn (tools/natural-forms.cjs)
    if (leaf) mat.userData.shadowCut = LEAF_CARD_SHADOW; // leaf cards cast leaf-shaped shade (installShadowDepth)
    // Foliage keeps backlit sun transmission inside the lean program via `translucency`.
    if (leanLit) {
      leanLit.adopt(mat, {
        irradiance: nightIrradiance,
        plainColor: !!options.leanPlain,
        translucency: leaf && useTranslucency ? 0.3 : 0,
        role: figure || options.skin ? 'figure' : leaf ? 'leaf' : 'built',
      });
    }
    return mat;
  }

  return { surfaceMaterial, lightThrough };
}
