/**
 * The one material of every small plant (`geometry/plants/plant-parts.js`): grass and corn, flowers, shrubs, reeds. It gives blades and
 * stalks their width (never thinner than about a pixel, however far), tints and dries each part, shades a plant from its foot to
 * its tips, lets the sun through its leaves, bends it in the shared wind and under a foot by how limber it is.
 *
 * ```js
 * const { material: grass, shrubMaterial } = createSmallPlants();
 * ```
 *
 * @level whole
 * @need grass, corn and shrubs that bend in the wind and part before whoever walks through
 * @module
 */
import * as THREE from 'three';
import { PLANT_BATCH_GLSL, PLANT_FADE } from './plant-batch.js';
import {
  DARK_MASS_PART,
  DRIFT_LIGHT,
  DRIFT_PART,
  LIMBER_STEPS,
  LOOSE_MOST,
  MASS_PART,
  SPRAY_APART,
  STALK_PARTS,
} from '../../geometry/plants/plant-parts.js';
import { HERBS } from '../../geometry/plants/herb-kinds.js';
import { herbGeometry } from '../../geometry/plants/plant-herb.js';
import { TUFT_DETAIL, tuftGeometry } from '../../geometry/plants/plant-tuft.js';
import { shadeGeometry } from '../../geometry/plants/plant-shade.js';
import { SHADE_PLANTS } from '../../geometry/plants/shade-kinds.js';
import { marshGeometry } from '../../geometry/plants/plant-marsh.js';
import { MARSH_PLANTS } from '../../geometry/plants/marsh-kinds.js';
import { BED_PLANTS, bedGeometry } from '../../geometry/plants/plant-vegetable.js';
import { WIND_SWAY_GLSL } from '../../motion/weather/wind.js';
import { PRESSED_ANY, createPressedDiscs, pressedDiscsPars, pressedOverGLSL, pressedStandingGLSL } from './pressed-cover.js';
import { patchMatteSurfaceLight, thinSurfaceLight } from '../materials/surface-light.js';

/** Default tuning of {@link createPlantMaterial}. */
export const PLANT_SHADER = Object.freeze({
  /** Steady downwind lean of a blade of grass as a share of its height (up to 2.6 times that in a full gust), and the metres up
   *  within which a stalk hardly bends: it is a beam fixed at its foot. */
  lean: 0.052,
  footing: 0.14,
  /** Wave amplitude in multiples of twice the steady lean. */
  wave: 0.45,
  /** Speed in radians a second at which the gust wave travels across the plants. */
  waveRate: 1.0,
  /** Swing across the wind as a share of height; its speed in radians a second for the most limber plant (a stiff one quivers
   *  faster, and less far), and how fast its phase changes across the ground (low: neighbours move together). */
  flutter: 0.016,
  flutterRate: 2.1,
  flutterSpread: 0.35,
  /** How fast a blade or a leaf swings by itself beside its plant, from the slowest to the quickest of them, and the metres from the
   *  eye beyond which that is not made out and is left off. */
  stirRate: Object.freeze([1.1, 2.3]),
  stirTo: 30,
  /** How much paler a stand shows where a gust bows it over, for each share of its height that it leans. */
  sheen: 1.1,
  /** How far over a foot lays the grass, radians, and a bush as limber as grass. */
  trodden: 1.43,
  brushed: 0.75,
  /** Half-width a blade is drawn at, at least, as a share of the half-height of the view at its distance, so that a sward far off
   *  keeps its cover; and a stalk's, in pixels of the picture, so that none breaks up into dots. A flower that is less than that
   *  across is drawn so wide and the fewer of them stand, or a meadow's flowers would grow with their distance. */
  farBlade: 0.0019,
  farStalk: 0.6,
  /** Light left at a plant's foot, among its neighbours, and at its tips, as multiples of its colour. */
  shade: Object.freeze([0.3, 1.42]),
  /** The least share of the sun a leaf takes, however it is turned: it lets light through. */
  leastSun: 0.4,
  /** Forward-scattering glow against a low sun. */
  glow: 1.0,
  /** Shares of a pressed disc's radius within which a shrub is gone, and beyond which it stands whole. */
  cleared: Object.freeze({ fromRadii: 1.2, toRadii: 1.7 }),
});

const WRACKS = ['rockweed', 'strandline']; // what of a sea shore's weed is found about the walker (`createWrack`)

// A number as a shader writes it.
const glsl = value => Number(value).toFixed(5);

// The leaves of a crown's mass: over the patch lie three sheets of pointed leaves, each leaf in a cell of its own, turned and
// toned by the cell's own numbers; the first sheet that has one at a point is seen. Of a spray only the leaves whose middle lies
// within its ragged round are kept. Where `at` lies far under nought the leaves are forked sprigs, their edges broken by needles as far
// as these are broader than a `pixel`. Returns a leaf's tone, how yellow it is, and whether there is one at all.
const LEAF_MASS_GLSL = `
vec3 leafMass(vec2 at, bool spray, float pixel) {
  bool sprigs = at.x < ${glsl(-SPRAY_APART / 2)};
  vec2 middle = floor(at / ${glsl(SPRAY_APART)} + 0.5) * ${glsl(SPRAY_APART)};
  float radius = middle.y / ${glsl(SPRAY_APART)};
  for (float sheet = 0.0; sheet < 3.0; sheet++) {
    float turn = 0.4 + sheet * 1.13, close = 1.0 + sheet * 0.13;
    mat2 turned = mat2(cos(turn), -sin(turn), sin(turn), cos(turn));
    vec2 p = turned * at * close + sheet * 7.31, cell = floor(p);
    vec2 own = fract(sin(vec2(dot(cell, vec2(12.9898, 78.233)), dot(cell, vec2(39.346, 11.135))) + sheet * 3.7) * 43758.5453);
    vec2 q = fract(p) - 0.5 + (own - 0.5) * 0.24;
    if (spray && length(at - middle - q * turned / close) > (radius - 0.5) * (0.62 + 0.38 * own.y)) continue;
    turn = own.x * 6.2832;
    q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * q;
    float width = 0.31 * (1.0 - 4.0 * q.y * q.y), aside = abs(q.x);
    if (sprigs) { // a twig that forks twice, its edges broken by the needles
      float up = q.y + 0.46, fork = up < 0.24 ? up : up - 0.24;
      aside = min(aside, abs(aside - fork * 0.62)), width = (0.075 + (pixel < 0.06 ? 0.05 * fract(q.y * 9.0 + own.y) : 0.025)) * step(abs(q.y), 0.46) * step(abs(q.x), 0.4);
    }
    if (aside < width)
      return vec3((1.18 - 0.2 * sheet) * (0.72 + 0.5 * own.y) * (q.x > 0.0 ? 1.12 : 0.9), fract(own.x * 7.7 + own.y), 1.0);
  }
  return vec3(0.4, 0.5, 0.0);
}`;

// How far the wind bows a plant at a vertex: `bow`, in metres across the ground, from `plantPlace`, `transformed` and `tallScale`.
const bowGLSL =
  cfg => /* glsl */ `float yields = abs(aPlant.w) - 1.0, limber = floor(yields) * ${glsl(1 / LIMBER_STEPS)}, high = max(transformed.y, 0.0) * tallScale;
          float rate = ${glsl(cfg.flutterRate)} / sqrt(max(limber, 0.06));
          vec2 plantLot = fract(plantPlace.xz * vec2(7.31, 9.17));
          vec2 bow = windSway(plantPlace, high * high / (high + ${glsl(cfg.footing)}) * limber, ${glsl(cfg.lean)}, ${glsl(cfg.wave)}, ${glsl(cfg.waveRate)}, ${glsl(cfg.flutter)}, rate, ${glsl(cfg.flutterSpread)}, plantLot.x * 1.6);`;
// And how much lower its tip comes for it.
const BOWED_GLSL = 'transformed.y -= min(dot(bow, bow) / max(high, 0.05) * 0.5, high * 0.6) / tallScale;';

/**
 * What the plants of a batch cast shadows with: their plain depth, bowed by the same wind as their leaves, so that a bush's shadow moves
 * with the bush.
 * @param {object} batch - The uniforms of the batch (`rendering/plants/plant-batch.js`).
 * @param {object} [options] - {@link createPlantMaterial}'s clock, wind and tuning.
 * @returns {THREE.MeshDepthMaterial}
 */
function createPlantDepthMaterial(batch, { uTime = { value: 0 }, uWind, uWindAxis, shader: tuning } = {}) {
  const cfg = { ...PLANT_SHADER, ...tuning },
    wind = { uTime, uWind: uWind ?? { value: new THREE.Vector3(1, 0, 0) }, uWindAxis: uWindAxis ?? { value: new THREE.Vector2(1, 0) } },
    material = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  material.extensions = { multiDraw: true };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, batch, wind);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n#define PLANTS_LEAN${PLANT_BATCH_GLSL}\nattribute vec4 aPlant; uniform float uTime; uniform vec3 uWind; uniform vec2 uWindAxis;${WIND_SWAY_GLSL}`,
      )
      .replace('void main() {', 'void main() {\nreadPlant();')
      .replace(
        '#include <begin_vertex>',
        `/* glsl */
        #include <begin_vertex>
        {
          mat4 plantFrame = modelMatrix * instanceMatrix;
          vec3 plantPlace = plantFrame[3].xyz;
          float tallScale = length(plantFrame[1].xyz);
          ${bowGLSL(cfg)}
          ${BOWED_GLSL}
          transformed.xz += inInstance(plantFrame, bow) / length(plantFrame[0].xyz);
        }`,
      );
  };
  material.customProgramCacheKey = () => 'planted-depth' + (tuning ? ':' + JSON.stringify(cfg) : '');
  return material;
}

/**
 * The material of every small plant. All made with one set of options draw through one program.
 *
 * Instance attributes besides `instanceMatrix` and `instanceColor` (what the plant's place tints its leaves):
 * - `aGrow`: x, the share of its leaves dried to straw; y, the share of its stalks that have risen; z, its blades' breadth
 *   beside their own (0 reads as 1);
 * - `aReach`: the metres from the eye between which a plant of a ring round the walker is drawn, zeros for a planted one.
 * @param {object} [options]
 * @param {{ value: number }} [options.uTime] - Elapsed clock uniform in seconds.
 * @param {{ value: number }} [options.uSunLight] - Sun intensity uniform (`0..1`).
 * @param {{ value: THREE.Vector3 }} [options.uWind] - World wind vector uniform.
 * @param {{ value: THREE.Vector2 }} [options.uWindAxis] - Fixed prevailing direction for travelling waves.
 * @param {ReturnType<typeof createPressedDiscs>} [options.pressed] - Shared pressed-cover discs: grass lies down in one and a shrub is gone; where somebody trod, grass lies down and a shrub gives a little.
 * @param {(sky: number, sun: number, glow: number, where: string) => string} [options.lightThrough] - Backlighting GLSL builder.
 * @param {{ uniforms: object, oneTapShadow?: boolean, dropPointShadows?: boolean } | null} [options.matteLight] - Plain diffuse
 *   light, as `patchMatteSurfaceLight` takes it: a leaf is too fine to show a sheen.
 * @param {boolean} [options.leafMass=false] - Whether it draws the leaf mass of shrubs' crowns, which cuts gaps between leaves: a
 *   program of its own, so that the grass, which has none, is spared it.
 * @param {object | null} [options.batch=null] - The uniforms of a batch (`rendering/plants/plant-batch.js`), where its plants are drawn.
 * @param {Partial<typeof PLANT_SHADER>} [options.shader] - Overrides to {@link PLANT_SHADER}.
 * @returns {THREE.MeshStandardMaterial}
 */
export function createPlantMaterial(options = {}) {
  const cfg = { ...PLANT_SHADER, ...options.shader },
    pressed = options.pressed ?? createPressedDiscs(8),
    uniforms = {
      uTime: options.uTime ?? { value: 0 },
      uSunLight: options.uSunLight ?? { value: 1 },
      uWind: options.uWind ?? { value: new THREE.Vector3(1, 0, 0) },
      uWindAxis: options.uWindAxis ?? { value: new THREE.Vector2(1, 0) },
      uPictureHigh: { value: 1080 }, // pixels
    },
    lightThrough =
      options.lightThrough ??
      ((sky, sun, glow, where) => thinSurfaceLight({ sky, sun, glow, where, sunlight: 'uSunLight', shadowed: false })),
    matteLight = options.matteLight ?? null,
    mass = !!options.leafMass,
    batch = options.batch ?? null,
    material = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide, vertexColors: true });
  if (batch) material.extensions = { multiDraw: true };
  material.onBeforeRender = renderer => {
    pressed.trodden.wanted();
    const target = renderer.getRenderTarget();
    uniforms.uPictureHigh.value = target ? target.height : renderer.domElement.height;
  };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, pressed.uniforms, uniforms, batch);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime, uPictureHigh; uniform vec3 uWind; uniform vec2 uWindAxis; ${pressedDiscsPars(pressed)}
attribute vec4 aPlant; ${batch ? (mass ? '\n#define PLANTS_LEAN' : '') + PLANT_BATCH_GLSL : 'attribute vec4 aGrow; attribute vec2 aReach;'} varying float vLit;${mass ? ' varying vec3 vMass;' : ''}
${WIND_SWAY_GLSL}
vec2 plantHash(vec2 at, float part) {
  return fract(sin(vec2(dot(at, vec2(12.9898, 78.233)) + part * 5.173, dot(at, vec2(39.346, 11.135)) + part * 2.831)) * 43758.5453);
}`,
      )
      .replace(
        '#include <color_vertex>',
        `/* glsl */
        ${batch ? 'readPlant();' : ''}
        vec3 plantPlace = vec3(0.0);
        mat4 plantFrame = modelMatrix;
        #ifdef USE_INSTANCING
          plantFrame = modelMatrix * instanceMatrix;
        #endif
        plantPlace = plantFrame[3].xyz;
        float plantPart = floor(aPlant.z);
        vec2 plantOwn = plantHash(plantPlace.xz, plantPart);
        vec3 plantHue = color.rgb * color.rgb;
        vec3 plantTint = vec3(1.0);
        ${batch ? 'plantTint = plantColour;' : '#ifdef USE_INSTANCING_COLOR\n          plantTint = instanceColor.rgb;\n        #endif'}
        // some of its leaves have dried: paler, yellower, the same light
        plantTint = mix(plantTint, dot(plantTint, vec3(0.3, 0.5, 0.2)) * vec3(1.5, 1.29, 0.66), plantOwn.x < aGrow.x ? 0.85 : 0.0);
        vColor = vec4(plantHue * mix(vec3(1.0), plantTint, color.a) * (0.82 + 0.36 * plantOwn.y), 1.0);
        vLit = fract(aPlant.z);
        ${mass ? `vMass = plantPart == ${glsl(MASS_PART)} ? vec3(aPlant.xy, 1.0) : plantPart == ${glsl(DARK_MASS_PART)} ? vec3(aPlant.xy, 2.0) : plantPart == ${glsl(DRIFT_PART)} ? vec3(aPlant.xy, 3.0) : vec3(0.0);` : ''}`,
      )
      .replace(
        '#include <begin_vertex>',
        `/* glsl */
#include <begin_vertex>
        {
          vec3 toEye = plantPlace - cameraPosition;
          float away = length(toEye), wideScale = length(plantFrame[0].xyz), tallScale = length(plantFrame[1].xyz);
          float standing = 1.0;
          if (plantPart >= ${glsl(STALK_PARTS)} && plantOwn.x >= aGrow.y) standing = 0.0;   // a stalk that has not risen here
          if (plantPart == ${glsl(DRIFT_PART)}) transformed.xz = inInstance(plantFrame, uWindAxis * transformed.x + vec2(-uWindAxis.y, uWindAxis.x) * transformed.z);
          // its half-width: the blade's own way across, or for a round stalk the viewer's
          float breadth = ${mass ? 'vMass.z > 0.0 ? 0.0 : ' : ''}length(aPlant.xy);
          if (breadth > 0.0) {
            vec2 across = aPlant.xy / breadth;
            if (aPlant.w < 0.0) across = sign(aPlant.x) * inInstance(plantFrame, normalize(vec2(-toEye.z, toEye.x)));
            else breadth *= aGrow.z > 0.0 ? aGrow.z : 1.0;
            float least = away / projectionMatrix[1][1] * (aPlant.w < 0.0 ? ${glsl(cfg.farStalk * 2)} / uPictureHigh : ${glsl(cfg.farBlade)});
            // of flowers (their place tints them not at all) finer than that, as many stand as cover what all of them would
            ${mass ? '' : 'if (aPlant.w < 0.0 && color.a < 0.02) least *= 1.0 - smoothstep(0.9, 1.0, plantOwn.x * least / breadth);'}
            transformed.xz += across * max(breadth, least) / wideScale;
          }
          // the wind: it bends from its foot, each plant by how limber it is, and the farther it leans the lower its tip comes
          ${bowGLSL(cfg)}
          float leans = length(bow) / max(high, 0.05);
          // a stand is paler where a gust has bowed it
          vColor.rgb *= 1.0 + (leans - ${glsl(cfg.lean * 1.3)} * limber) * ${glsl(cfg.sheen)} * vLit;
          // and every blade and leaf swings about its own foot besides, each in its own time, the more the harder it is blown
          if (away < ${glsl(cfg.stirTo)}) {
            float clock = uTime * rate * mix(${glsl(cfg.stirRate[0])}, ${glsl(cfg.stirRate[1])}, plantOwn.y) + plantOwn.x * 6.2832;
            float stir = fract(yields) * ${glsl(LOOSE_MOST)} * wideScale * min(length(uWind.xy), 1.6) * (0.35 + 6.0 * leans / max(limber, 0.1))
              * (sin(clock) + 0.45 * sin(clock * 1.71 + plantOwn.y * 9.0)) * smoothstep(${glsl(cfg.stirTo)}, ${glsl(cfg.stirTo * 0.6)}, away);
            bow += (plantOwn.yx * 2.0 - 1.0) * stir * 1.3;
            transformed.y += stir * 0.5 / tallScale;
          }
          ${BOWED_GLSL}
          // under a foot it is pushed over from its own foot, out from what stands there, not quite the way its neighbour falls
          if (${PRESSED_ANY}) {
            ${pressedOverGLSL(pressed, 'plantPlace.xz', 'pushed')}
            if (pushed.z > 0.0) {
              float fall = pushed.z * (aReach.y > 0.0 ? ${glsl(cfg.trodden)} * (0.86 + 0.14 * plantLot.x) : ${glsl(cfg.brushed)} * limber), aside = (plantLot.y - 0.5) * 1.7;
              float over = high * sin(fall);
              bow = bow * (1.0 - pushed.z) + mat2(cos(aside), sin(aside), -sin(aside), cos(aside)) * pushed.xy * over;
              transformed.y -= high * (1.0 - cos(fall)) / tallScale;
            }
          }
          transformed.xz += inInstance(plantFrame, bow) / wideScale;
          if (aReach.y > 0.0) {
            float ringed = length(toEye * vec3(1.0, ${glsl(PLANT_FADE.lift)}, 1.0));
            standing *= 1.0 - smoothstep(aReach.y * ${glsl(PLANT_FADE.from)}, aReach.y, ringed);
            if (aReach.x > 0.0) standing *= smoothstep(aReach.x * ${glsl(PLANT_FADE.from)}, aReach.x, ringed);
          } else {
            ${pressedStandingGLSL(pressed, 'plantPlace.xz', 'clears', cfg.cleared.fromRadii, cfg.cleared.toRadii)}
            standing *= clears;
          }
          transformed *= standing;
        }`,
      );
    const through = lightThrough(0, 0, cfg.glow, 'vLit');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying float vLit; uniform float uSunLight;${mass ? ' varying vec3 vMass;' + LEAF_MASS_GLSL : ''}`,
      )
      .replace(
        '#include <map_fragment>',
        `diffuseColor.rgb *= mix(${glsl(cfg.shade[0])}, ${glsl(cfg.shade[1])}, vLit);
        ${
          mass
            ? `
        // far off, where a leaf is less than about a pixel, the mass closes and takes its leaves' mean tone
        float leafPixel = max(length(dFdx(vMass.xy)), length(dFdy(vMass.xy))), leafFine = smoothstep(0.3, 0.8, leafPixel);
        if (vMass.z > 2.5) {
          // blown sand thins out toward its rim, in tongues and at last in grains
          float outward = (${glsl(DRIFT_LIGHT[0])} - vLit) / ${glsl(DRIFT_LIGHT[0] - DRIFT_LIGHT[1])};
          outward += 0.2 * sin(vMass.x * 19.0 + 3.0 * sin(vMass.y * 13.0)) * sin(vMass.y * 23.0 + 2.0 * sin(vMass.x * 11.0));
          vec2 grain = floor(vMass.xy * 140.0);
          float loose = fract(sin(dot(grain, vec2(12.9898, 78.233))) * 43758.5453);
          if (outward > mix(0.35 + 0.6 * loose, 0.66, smoothstep(0.004, 0.012, length(fwidth(vMass.xy))))) discard;
        } else if (vMass.z > 0.5) {
          bool spray = vMass.z < 1.5;
          vec3 leaf = leafFine < 1.0 ? leafMass(vMass.xy, spray, leafPixel) : vec3(0.9, 0.5, 1.0); // closed quite, its leaves are not worked out
          if (spray) {
            vec2 middle = floor(vMass.xy / ${glsl(SPRAY_APART)} + 0.5) * ${glsl(SPRAY_APART)};
            if (leafFine < 0.5) {
              if (leaf.z < 0.5) discard;
            } else {
              // closed, its rim is still leaves' ends and no circle: it runs in and out by the spray's own numbers
              vec2 off = vMass.xy - middle;
              float bearing = atan(off.y, off.x), own = middle.x * 0.37, out2 = length(off) * ${glsl(SPRAY_APART)} / middle.y;
              if (out2 > 0.66 + 0.07 * sin(bearing * 3.0 + own) + 0.09 * sin(bearing * 11.0 + own * 1.7) + 0.09 * sin(bearing * 19.0 - own * 2.3)) discard;
              diffuseColor.rgb *= mix(1.0, 0.74 + 0.42 * out2, leafFine * 2.0 - 1.0); // and its middle lies in the shade of its ends
            }
          }
          diffuseColor.rgb *= mix(leaf.x * mix(vec3(0.94, 1.0, 0.9), vec3(1.14, 1.04, 0.86), leaf.y), vec3(0.9), leafFine);
        }`
            : ''
        }`,
      )
      // a leaf is lit alike on both its sides: its own softened normal, not turned round on the back
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
    if (matteLight)
      patchMatteSurfaceLight(shader, matteLight.uniforms, {
        extraOutgoing: through.replace('#include <opaque_fragment>', ''),
        leastSunExpr: glsl(cfg.leastSun),
        dropPointShadows: matteLight.dropPointShadows ?? true,
        oneTapShadow: !!matteLight.oneTapShadow,
      });
    else shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', through);
  };
  const own = (mass ? ':leaf-mass' : '') + (batch ? ':batch' : '') + (options.shader ? ':' + JSON.stringify(cfg) : '');
  material.customProgramCacheKey = () => 'small-plants' + own + (matteLight ? (matteLight.oneTapShadow ? ':matte:one-tap' : ':matte') : '');
  return material;
}

/**
 * A world's small plants: their material and the shrubs' own, the discs that press it, and the geometry of everything a sward or a field grows.
 * @param {object} [options] - {@link createPlantMaterial}'s, and:
 * @param {number} [options.seed=5] - What the plants are grown from.
 * @param {Record<string, object>} [options.herbs=HERBS] - The flowers and weeds, by name.
 * @param {ReturnType<typeof createPressedDiscs>} [options.pressed=createPressedDiscs(8)] - What presses the plants down: eight
 *   discs of its own unless a world shares some.
 * @returns {{ material: THREE.MeshStandardMaterial, shrubMaterial: THREE.MeshStandardMaterial, pressed: ReturnType<typeof createPressedDiscs>,
 *   batchMaterial: (uniforms: object) => THREE.MeshStandardMaterial,
 *   shrubBatchMaterial: (uniforms: object) => THREE.MeshStandardMaterial, castMaterial: (uniforms: object) => THREE.MeshDepthMaterial, plants: string[],
 *   plantGeometry: (name: string, detail: number) => THREE.BufferGeometry | null }} `plantGeometry`: a herb by its name, what grows in
 *   shade (`SHADE_PLANTS`), a shore's weed, a square of a bed (`BED_PLANTS`), or a tuft (`TUFT_DETAIL`); `plants`: the names of them all. These and `batchMaterial` are what
 *   `createTuftPatch` asks for, and `shrubBatchMaterial` what `standPlants` does, with `castMaterial` for a stand that casts shadows.
 */
export function createSmallPlants({ seed = 5, herbs = HERBS, pressed = createPressedDiscs(8), ...options } = {}) {
  return {
    material: createPlantMaterial({ ...options, pressed }),
    shrubMaterial: createPlantMaterial({ ...options, pressed, leafMass: true }),
    batchMaterial: batch => createPlantMaterial({ ...options, pressed, batch }),
    shrubBatchMaterial: batch => createPlantMaterial({ ...options, pressed, batch, leafMass: true }),
    castMaterial: batch => createPlantDepthMaterial(batch, options),
    pressed,
    plants: [...Object.keys(TUFT_DETAIL), ...Object.keys(BED_PLANTS), ...Object.keys(SHADE_PLANTS), ...WRACKS, ...Object.keys(herbs)],
    plantGeometry(name, detail) {
      if (herbs[name]) return herbGeometry(herbs[name], { detail, seed });
      if (SHADE_PLANTS[name]) return shadeGeometry(SHADE_PLANTS[name], { detail, seed });
      if (WRACKS.includes(name)) return marshGeometry(MARSH_PLANTS[name], { detail, seed });
      return BED_PLANTS[name] ? bedGeometry(name, { detail, seed }) : tuftGeometry({ plant: name, detail, seed });
    },
  };
}
