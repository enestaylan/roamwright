/**
 * Animated layered storm wall effect (sandstorm, dust wall, or blizzard curtain): concentric curved sheets displaced
 * downwind and torn by multi-scale drifting tiling noise, lit from sky and sun by day or night, with an inside-wall
 * dust-density readout for atmospheric thickening.
 *
 * ```js
 * const storm = createStormWall({ parent: scene, x: -700, z: -400, radius: 800, height: 260 });
 * storm.update(seconds, 1);
 * ```
 *
 * @level part
 * @need a sandstorm or a blizzard that comes over the horizon like a wall
 * @module
 */

import * as THREE from 'three';
import { STORM_WALL_DEFAULTS, stormWallArrays } from '../../geometry/land/storm-wall.js';
import { createNoise } from '../../math/numbers/noise.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { glslFloat, glslVec3 } from '../gpu/glsl-literal.js';
import { pixelTextureWork } from '../gpu/textures.js';

/** Default linear RGB colours for a sunlit sand-and-dust storm wall. */
export const STORM_WALL_COLORS = {
  shade: [0.17, 0.09, 0.045],
  lit: [0.95, 0.72, 0.45],
  haze: [0.78, 0.62, 0.46],
  sun: [1, 0.93, 0.82],
};

// A wall whose strength has eased below this is not drawn: its curtains no longer show.
const SPENT = 0.002;

const DEFAULT_NOISE_SCALES = [
  [3, 5, 811],
  [6, 5, 823],
  [12, 4, 839],
];
// The foot of the curtains, where they meet the ground: over `fade` metres above it a curtain thins raggedly (the billows' noise
// moves the line up and down) to `floor` of its body, and takes the haze's colour, so it reads as dust churned off the land
// and never ends in a hard line where its sheet cuts the ground. Uses the fragment's n2 and n3 and its alpha `a`.
// What the floor leaves goes too where the ground lies close behind it along the look (`touchShader`), after all that thickens the
// curtain: a sheet of any body at all draws its cut with the ground as a line. From the air that is a tall band, as the look comes down
// on the ground soon behind the sheet; along the ground it is none, and the wall stands on the plain with no light under it.
const footShader = (fade, floor) => `
        float dustFoot = 1.0 - smoothstep(0.0, ${glslFloat(fade)} * (0.45 + 0.9 * n2), vAbove + (n3 - 0.5) * ${glslFloat(fade * 0.35)});
        a *= mix(1.0, ${glslFloat(floor)}, dustFoot);`;
const TOUCH = 3; // metres of dust before the ground that hide its cut, to a metre of the foot's fade
const touchShader = fade => `
        float behind = max(vAbove, 0.0) / max((cameraPosition.y - vHigh) / vDist, 0.001);      // metres on to the ground, were it level
        a *= smoothstep(0.0, ${glslFloat(fade * TOUCH)} * (0.5 + 0.9 * n2), behind);`;

// Curtains near the eye stand thicker: `gain` times more of their body within reach[0] metres, none past reach[1]. Uses the
// fragment's distance from the eye and its alpha `a`.
const nearBodyShader = ({ reach: [near, far], gain }) => `
        a = min(1.0, a * (1.0 + ${glslFloat(gain)} * (1.0 - smoothstep(${glslFloat(near)}, ${glslFloat(far)}, vDist))));`;

/**
 * Generates a tileable 3-channel procedural noise CanvasTexture (coarse, medium, and fine fBm) used to tear and billow
 * storm-wall curtains.
 * @param {object} [options]
 * @param {(u: number, v: number, period: number, octaves: number, seed: number) => number} [options.tfbm] - Tiling fractal Brownian motion, noise in octaves that repeats (`createNoise().tfbm`).
 * @param {number} [options.size=256] - Texture width and height in pixels.
 * @param {number} [options.floor=0.28] - Lower fBm value mapped to 0.
 * @param {number} [options.span=0.44] - fBm range mapped to `[0, 1]`.
 * @param {Array<[number, number, number]>} [options.scales] - Three `[period, octaves, seed]` entries for R, G, B channels.
 * @returns {THREE.CanvasTexture} Repeating RGBA noise texture.
 */
export function stormWallNoise(options) {
  return atOnce(stormWallNoiseWork(options));
}

/**
 * As {@link stormWallNoise}, in steps (runtime/frames/in-steps.js): a wall raised while the page draws has its noise made over frames first and
 * is given it (`createStormWall`'s `noiseTexture`).
 * @param {object} [options]
 * @param {(u: number, v: number, period: number, octaves: number, seed: number) => number} [options.tfbm] - Tiling fractal Brownian motion, noise in octaves that repeats; `createNoise(0)`'s if not given.
 * @param {number} [options.size=256] - Texture width and height in pixels.
 * @param {number} [options.floor=0.28] - Lower fBm value mapped to 0.
 * @param {number} [options.span=0.44] - fBm range mapped to `[0, 1]`.
 * @param {Array<[number, number, number]>} [options.scales] - Three `[period, octaves, seed]` entries for R, G, B channels.
 * @returns {Generator<void, THREE.CanvasTexture>} The texture's work.
 */
export function* stormWallNoiseWork({ tfbm, size = 256, floor = 0.28, span = 0.44, scales = DEFAULT_NOISE_SCALES } = {}) {
  const sample = tfbm ?? createNoise(0).tfbm;
  const full = v => 255 * clamp((v - floor) / span, 0, 1);
  const [first, second, third] = scales;
  return yield* pixelTextureWork(
    size,
    (u, v, out) => {
      out[0] = full(sample(u, v, first[0], first[1], first[2]));
      out[1] = full(sample(u, v, second[0], second[1], second[2]));
      out[2] = full(sample(u, v, third[0], third[1], third[2]));
    },
    { data: true },
  );
}

/**
 * Builds a Three.js `BufferGeometry` for a curved layered storm wall using `stormWallArrays`.
 * @param {object} [options] - Geometry parameters forwarded to `stormWallArrays`.
 * @returns {THREE.BufferGeometry} Indexed geometry with `position`, `uv`, `aEdge` and `aFoot` attributes.
 */
export function stormWallGeometry(options = {}) {
  const { position, uv, aEdge, aFoot, index } = stormWallArrays(options);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aEdge', new THREE.BufferAttribute(aEdge, 2));
  geo.setAttribute('aFoot', new THREE.BufferAttribute(aFoot, 1));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  return geo;
}

/**
 * Builds a towering curved wall of wind-borne sand, dust, or snow with animated billowing curtains, daylight/moonlight
 * shading, and an inside-wall density readout.
 * @param {object} [options]
 * @param {THREE.Object3D | null} [options.parent=null] - Optional scene/group to attach the mesh to.
 * @param {number} [options.x=0] - Arc centre world X coordinate in metres.
 * @param {number} [options.z=0] - Arc centre world Z coordinate in metres.
 * @param {number} [options.radius=1200] - Mean arc radius in metres.
 * @param {number} [options.sweep=1.5] - Half-angle of the arc in radians.
 * @param {number} [options.width=150] - Radial thickness across all layers in metres.
 * @param {number} [options.height=300] - Curtain height in metres.
 * @param {[number, number]} [options.wind=[0.88, 0.47]] - Horizontal wind direction `[x, z]`.
 * @param {(x: number, z: number) => number} [options.ground] - Ground height sampler `(x, z) => y` in metres.
 * @param {(u: number, v: number, period: number, octaves: number, seed: number) => number} [options.tfbm] - Tiling fractal Brownian motion, noise in octaves that repeats.
 * @param {THREE.CanvasTexture} [options.noiseTexture] - The wall's noise, ready made (`stormWallNoiseWork`), its own from now on; made
 *   here at once from `tfbm` if not given.
 * @param {THREE.Camera | null} [options.camera=null] - Viewer camera used to compute inside-wall density.
 * @param {THREE.Color} [options.nightTintColor] - Sky/hemisphere colour blended onto the wall at night.
 * @param {() => number} [options.ambientRatio] - Returns ambient-to-noon light ratio (`0..1`) for moonlight/overcast floors.
 * @param {(inside: number) => void} [options.onInside] - Optional callback invoked each frame with inside-wall density (`0..1`).
 * @param {number} [options.layers=5] - Concentric curtain sheets.
 * @param {number} [options.along=150] - Segments along the arc.
 * @param {number} [options.up=10] - Vertical segments.
 * @param {number} [options.endFade=0.12] - Fraction of arc at each end over which the wall thins and sinks (0 for a whole ring,
 *   whose seam then closes at once).
 * @param {number} [options.billow=28] - Metres the wall's upper curtains billow in and out.
 * @param {number} [options.footFade=0] - Metres over the ground across which the curtains thin raggedly into ground-hugging dust
 *   of the haze colour, so no curtain meets the ground in a hard line seen from low air; 0 keeps a dense foot.
 * @param {number} [options.footFloor=0.22] - The share of its body a curtain keeps near the ground, with `footFade`; seen from the
 *   air nothing is left of it where it touches the ground.
 * @param {number} [options.footCurve=1] - Passed to `stormWallArrays`: more packs the vertical rows towards the foot.
 * @param {number} [options.uvScale=210] - Passed to `stormWallArrays`: metres of arc per repeat of the billows' noise. A small wall
 *   seen from close by (steam off a stretch of water, a dust devil) takes a few metres, so its billows are of its own size.
 * @param {[number, number]} [options.nearFade=[12, 90]] - Metres from the eye over which a curtain fades in: none of it nearer than
 *   the first, all of it past the second. The default keeps a flight through the wall from meeting flat sheets; a world whose
 *   people stand at the wall's foot brings it nearer, so the wall stands before them opaque and not as a thin haze.
 * @param {{ reach: [number, number], gain: number } | null} [options.nearBody=null] - Curtains stand thicker near the eye: by
 *   `gain` times more of their body (their foot's dust with them) within `reach[0]` metres, easing to none past `reach[1]`. A
 *   curtain seen face on from close by is one thin sheet, where from afar the layers overlap; this keeps a wall seen from its
 *   foot a wall of sand. None by default.
 * @param {number} [options.nightFloor=0.05] - Minimum fraction of noon light on a moonless night.
 * @param {number} [options.moonTint=0.55] - Blend weight toward `nightTintColor` at night.
 * @param {{ shade?: [number, number, number], lit?: [number, number, number], haze?: [number, number, number], sun?: [number, number, number] }} [options.colors] - Wall linear RGB palette.
 * @param {number} [options.renderOrder=7] - Transparent mesh render order.
 * @param {number | null} [options.layer=null] - Optional Three.js render layer index (`mesh.layers.set(layer)`).
 * @returns {{
 *   mesh: THREE.Mesh,
 *   material: THREE.ShaderMaterial,
 *   geometry: THREE.BufferGeometry,
 *   noiseTexture: THREE.CanvasTexture,
 *   update: (time: number, day: number, strength?: number) => number,
 *   setTint: (tint?: [number, number, number]) => void,
 *   setStrength: (strength: number) => void,
 *   setRise: (rise: number) => void,
 *   dispose: () => void,
 * }} Storm wall handle and zero-allocation per-frame updater returning inside-wall density in `[0, 1]` (`strength`, 0 to 1, is
 * eased towards over about fifty updates; a wall eased to nothing is not drawn); `setStrength` sets the strength at once (a
 * wall that stands or is gone in another moment of a story, not one that rises or falls before the eyes); `setTint` multiplies
 * the light the wall is lit by with a linear RGB tint from the next update on (a wall that has changed its colour, as when a
 * storm takes up a different earth), without a new program; `[1, 1, 1]`, or no argument, puts back its palette's own;
 * `setRise` stands the wall to that share of its built `height` from the next frame on (1 as built, 2 twice as tall: a storm
 * that towers up as it comes, eased by whoever calls it), its foot where it was.
 */
export function createStormWall({
  parent = null,
  x = 0,
  z = 0,
  radius = 1200,
  sweep = 1.5,
  width = 150,
  height = 300,
  wind = [0.88, 0.47],
  ground = () => 0,
  tfbm,
  noiseTexture = stormWallNoise({ tfbm }),
  camera = null,
  nightTintColor = new THREE.Color(0.22, 0.28, 0.45),
  ambientRatio = () => 0,
  onInside = null,
  layers = 5,
  along = 150,
  up = 10,
  endFade = 0.12,
  billow = 28,
  footFade = 0,
  footFloor = 0.22,
  footCurve = 1,
  uvScale = STORM_WALL_DEFAULTS.uvScale,
  nearFade = [12, 90],
  nearBody = null,
  nightFloor = 0.05,
  moonTint = 0.55,
  colors = STORM_WALL_COLORS,
  renderOrder = 7,
  layer = null,
} = {}) {
  const palette = { ...STORM_WALL_COLORS, ...colors },
    fade = glslFloat(Math.max(endFade, 0.001)); // a float in the shader, and never an empty smoothstep
  const [sunR, sunG, sunB] = palette.sun;
  const geo = stormWallGeometry({ x, z, radius, sweep, width, height, ground, layers, along, up, footCurve, uvScale });
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uTime: { value: 0 },
      uWind: { value: new THREE.Vector2(wind[0], wind[1]) },
      uCentre: { value: new THREE.Vector2(x, z) }, // a curtain seen edge on fades, or it shows as a flat sheet
      uLight: { value: new THREE.Color() },
      uStrength: { value: 1 },
      uRise: { value: 1 }, // the share of its built height it stands to (setRise)
      uNoise: { value: noiseTexture },
    },
    vertexShader: `/* glsl */
      #include <common>
      #include <fog_pars_vertex>
      attribute vec2 aEdge; attribute float aFoot; uniform float uTime, uRise; uniform vec2 uWind, uCentre;
      varying vec2 vSt, vEdge; varying float vDist, vFace, vAbove, vHigh;
      void main(){
        vSt = uv; vEdge = aEdge; vAbove = (position.y - aFoot) * uRise;
        vec3 p = position;
        p.y = aFoot + vAbove;                                                                                  // risen or sunk from its built height
        float lift = uv.y * uv.y;
        p.xz += uWind * (lift * 70.0 + sin(uv.x * 3.1 + uTime * 0.21 + uv.y * 4.0) * 14.0 * uv.y);      // the crest leans downwind and billows
        vec3 across = normalize(vec3(position.x - uCentre.x, 0.0, position.z - uCentre.y));                    // the curtain faces out from the arc's middle
        // the wall billows out and in, along it and across it, more the higher it stands: where the ring turns away from the viewer
        // its side is then a ragged edge, not the straight upright line of a sheet seen edge on
        float b = uv.x * 0.9 + uTime * 0.03;
        p.xz += (across.xz * (sin(b * 1.7 + uv.y * 5.0) + 0.6 * sin(b * 3.9 - uv.y * 9.0)) +
                 vec2(-across.z, across.x) * (sin(b * 2.3 - uv.y * 6.5) + 0.5 * sin(b * 5.1 + uv.y * 11.0))) * ${billow.toFixed(1)} * (0.25 + uv.y);
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); vDist = length(mvPosition.xyz); vHigh = (modelMatrix * vec4(p, 1.0)).y;
        vFace = abs(dot(normalize(normalMatrix * across), mvPosition.xyz / vDist));
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `/* glsl */
      #include <common>
      #include <fog_pars_fragment>
      uniform float uTime, uStrength; uniform vec3 uLight; uniform sampler2D uNoise;
      varying vec2 vSt, vEdge; varying float vDist, vFace, vAbove, vHigh;
      void main(){
        float t = uTime;
        float tall = texture2D(uNoise, vec2(vSt.x * 0.045 + vEdge.y * 0.3, 0.3 + t * 0.002)).r;               // how high the wall stands here: towers and saddles along it
        vec2 rise = vec2(vSt.x, vSt.y * 0.42 - t * 0.016);                                                    // the sand streams upward and along
        float n1 = texture2D(uNoise, rise * vec2(0.12, 0.5) + vec2(-t * 0.006, 0.0)).r;
        float n2 = texture2D(uNoise, rise * vec2(0.37, 1.3) + vec2(-t * 0.014, n1 * 0.25)).g;
        float n3 = texture2D(uNoise, rise * vec2(1.2, 3.4) + vec2(-t * 0.03, n2 * 0.2)).b;
        float n = n1 * 0.5 + n2 * 0.32 + n3 * 0.18;
        // the same billows a little higher up: where they are thinner above, the billow's top faces the sky and takes the light
        vec2 above = rise + vec2(0.0, 0.035);
        float m1 = texture2D(uNoise, above * vec2(0.12, 0.5) + vec2(-t * 0.006, 0.0)).r;
        float m2 = texture2D(uNoise, above * vec2(0.37, 1.3) + vec2(-t * 0.014, m1 * 0.25)).g;
        float relief = clamp((n1 * 0.5 + n2 * 0.32) - (m1 * 0.5 + m2 * 0.32), -0.2, 0.2) * 2.5;
        float end = smoothstep(0.0, ${fade} * 1.5, vEdge.x + (n2 - 0.5) * ${fade} * 0.5);                           // the arc's ends thin away and sink, ragged
        float top = (0.42 + 0.56 * tall) * mix(0.3, 1.0, end), h = vSt.y / top;
        float crest = 1.0 - smoothstep(0.62 + 0.3 * n2, 1.0 + 0.12 * n3, h);                                  // torn into plumes at the top
        float body = smoothstep(0.18, 0.62, n + (1.0 - h) * 0.75);                                            // dense at the foot, in rags above
        // where the arc turns edge on to the viewer its curtains fade, raggedly by the billows, or the wall ends in a straight line
        float a = crest * body * smoothstep(0.0, ${fade}, vEdge.x) * end * smoothstep(${glslFloat(nearFade[0])}, ${glslFloat(nearFade[1])}, vDist) * smoothstep(0.03, 0.4, vFace * (0.4 + 1.2 * n)) * uStrength * (0.3 + 0.24 * vEdge.y);
${footFade > 0 ? footShader(footFade, footFloor) : ''}
${nearBody ? nearBodyShader(nearBody) : ''}
${footFade > 0 ? touchShader(footFade) : ''}
        float lit = smoothstep(0.2, 0.85, n * 0.55 + h * 0.35 + relief * 0.5);                                // the billows' tops catch the light; the hollows under them are in shade
        vec3 col = mix(${glslVec3(palette.shade)}, ${glslVec3(palette.lit)}, lit) * (0.82 + 0.3 * n3) * uLight;
        col = mix(col, ${glslVec3(palette.haze)} * uLight, (1.0 - vEdge.y) * 0.3);                               // the curtains deeper in are paler with the dust before them
        ${footFade > 0 ? 'col = mix(col, ' + glslVec3(palette.haze) + ' * uLight, dustFoot * 0.55);' : ''}
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = renderOrder;
  mesh.frustumCulled = false;
  mesh.userData.warmWhenEmpty = true; // a spent wall is hidden, and its program still compiled with the rest: it may rise again
  if (layer !== null) mesh.layers.set(layer);
  if (parent) parent.add(mesh);

  const u = mat.uniforms,
    tint = [1, 1, 1];
  function setTint([r, g, b] = [1, 1, 1]) {
    tint[0] = r;
    tint[1] = g;
    tint[2] = b;
  }
  function setRise(rise) {
    u.uRise.value = Math.max(0, rise);
  }
  function setStrength(strength) {
    u.uStrength.value = clamp(strength, 0, 1);
    mesh.visible = u.uStrength.value > SPENT;
  }
  function update(time, day, strength = 1) {
    const k = u.uStrength.value + clamp(strength - u.uStrength.value, -0.02, 0.02);
    u.uStrength.value = k;
    mesh.visible = k > SPENT;
    u.uTime.value = time;
    u.uLight.value
      .setRGB(sunR * tint[0], sunG * tint[1], sunB * tint[2])
      .lerp(nightTintColor, moonTint * (1 - day))
      .multiplyScalar(Math.max(nightFloor + (1 - nightFloor) * day, ambientRatio()));
    let inside = 0;
    if (camera) {
      const off = Math.abs(Math.hypot(camera.position.x - x, camera.position.z - z) - radius);
      const tall = height * u.uRise.value;
      inside = sstep(width * 0.9, width * 0.25, off) * sstep(tall, tall * 0.6, camera.position.y) * k;
    }
    if (onInside) onInside(inside);
    return inside;
  }

  // The same cloud over again, to be put, turned and scaled by itself, at no cost but a draw. With `shines`, a light's linear red, green and blue, it is
  // lit from within by a material of its own, whose `uniforms` (uTime, uStrength) its owner sets.
  function twin({ shines = null } = {}) {
    const own = shines ? mat.clone() : mat,
      copy = new THREE.Mesh(geo, own);
    if (shines) {
      own.uniforms.uNoise.value = noiseTexture;
      own.uniforms.uLight.value.setRGB(...shines);
      own.blending = THREE.AdditiveBlending;
    }
    copy.renderOrder = renderOrder + (shines ? 1 : 0);
    copy.layers.mask = mesh.layers.mask;
    copy.frustumCulled = Boolean(shines);
    return copy;
  }

  function dispose() {
    if (mesh.parent) mesh.parent.remove(mesh);
    geo.dispose();
    mat.dispose();
    noiseTexture.dispose();
  }

  return { mesh, material: mat, geometry: geo, noiseTexture, update, setTint, setStrength, setRise, twin, dispose };
}
