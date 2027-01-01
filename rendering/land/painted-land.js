/**
 * Draws a land many kilometres wide from one picture that is finest in its middle (`landCoverPicture`): near by with grain and small ribs of its own, its water shining, its streets glowing at
 * night; and the hills of its horizon, each line of them paler than the one before it.
 *
 * ```js
 * const land = ringLand({ hole: { x0: -600, z0: -600, x1: 600, z1: 600 }, reach: 9000, heightAt: () => 0 }),
 *   dots = new Uint8Array(4 * 64 * 64).fill(200), // red, green, blue and lamplight; `landCoverPicture` paints a real one
 *   uniforms = { uNight: { value: 0 }, uShown: { value: 1 } };
 * worldGroup.add(paintedLand({ ...land, dots, size: 64, sheet: [900, Math.log(11), 0, 0], uniforms }).mesh);
 * ```
 *
 * @level part
 * @need a land out to the horizon in one draw
 * @module
 */
import * as THREE from 'three';
import { cardOnly } from '../../geometry/rooms/card-only.js';
import { MIDWARD_GLSL } from '../../math/land/drawn-in-picture.js';
import { createNoise } from '../../math/numbers/noise.js';
import { createTextureBandUploader, onCardOnly } from '../gpu/textures.js';

const GRAIN = 128; // dots of the grain's side

// Grain that fits itself on all sides: how light, and how it leans east and south.
let grain = null;
function grainTexture() {
  if (grain) return grain;
  const { tfbm } = createNoise(11),
    at = (u, v) => tfbm(((u + GRAIN) % GRAIN) / GRAIN, ((v + GRAIN) % GRAIN) / GRAIN, 8, 4, 3),
    dots = new Uint8Array(GRAIN * GRAIN * 4);
  for (let v = 0, i = 0; v < GRAIN; v++)
    for (let u = 0; u < GRAIN; u++, i += 4) {
      const lean = value => Math.max(0, Math.min(255, 128 + value * 900));
      dots.set([at(u, v) * 255, lean(at(u + 1, v) - at(u - 1, v)), lean(at(u, v + 1) - at(u, v - 1)), 255], i);
    }
  grain = new THREE.DataTexture(dots, GRAIN, GRAIN);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.magFilter = THREE.LinearFilter;
  grain.minFilter = THREE.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.anisotropy = 4;
  grain.needsUpdate = true;
  return grain;
}

const BAND = 256; // rows of the picture that go to the card in one frame

const landColour = /* glsl */ `
  vec4 painted = texture2D(uPainted, midwardAt(vLand, uSheet));
  vec3 fine = texture2D(uGrain, vLand / 37.0).rgb - 0.5, knolls = texture2D(uGrain, vLand.yx / 131.0).rgb - 0.5, broad = texture2D(uGrain, vLand / 410.0).rgb - 0.5;
  float landWater = 1.0 - smoothstep(0.12, 0.42, painted.a);
  float dry = 1.0 - landWater;
  diffuseColor.rgb = painted.rgb * (1.0 + (fine.r * 0.62 + knolls.r * 0.5 + broad.r * 0.5) * dry);
`,
  landNormal = /* glsl */ `
#include <normal_fragment_maps>
  // furrows and small ribs, which the net of the land is too coarse for
  vec2 lean = (broad.gb * 0.6 + knolls.bg * 0.5 + fine.gb * 0.26) * dry;
  normal = normalize(normal - (viewMatrix * vec4(lean.x, 0.0, lean.y, 0.0)).xyz);
`,
  // however thick the haze, some of the land's own light comes through, as it does from the hills behind it
  hazed = /* glsl */ `
  vec3 landOwn = gl_FragColor.rgb;
  #include <fog_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, landOwn, 0.2 * smoothstep(4000.0, 11000.0, vFogDepth));
  gl_FragColor.rgb = mix(fogColor, gl_FragColor.rgb, uShown);
`;

/**
 * @param {object} o
 * @param {Float32Array} o.positions @param {Float32Array} o.normals @param {Uint32Array} o.index The net, as `ringLand` gives it.
 * @param {Uint8Array | Uint8ClampedArray} o.dots The picture: its colour, and as alpha how it is lit at night (`landCoverPicture`). @param {number} o.size Dots of its side.
 * @param {number[]} o.sheet The picture's `near`, `log(1 + reach / near)` and middle.
 * @param {{ uNight: { value: number }, uShown: { value: number } }} o.uniforms 0 by day to 1 at night, and how far the land has come out of the haze, 0 to 1.
 * @param {number} [o.anisotropy=8] How often the picture is looked up along the way of the eye.
 * @returns {{ mesh: THREE.Mesh, sending: (renderer: THREE.WebGLRenderer) => Generator, dispose: () => void }} `sending` is the work of bringing the picture to the card band by band, for
 *   `overFrames`: 2048 dots a side hold a frame for 30 ms where the draw that first shows them has to send them.
 */
export function paintedLand({ positions, normals, index, dots, size, sheet, uniforms, anisotropy = 8 }) {
  const picture = new THREE.DataTexture(new Uint8Array(dots.buffer), size, size);
  Object.assign(picture, {
    ...{ colorSpace: THREE.SRGBColorSpace, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter },
    ...{ generateMipmaps: true, anisotropy, needsUpdate: true },
  });
  onCardOnly(picture, { isOwn: true });
  const geometry = new THREE.BufferGeometry(),
    material = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  cardOnly(geometry, { isOwn: true });
  material.customProgramCacheKey = () => 'painted-land';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms, {
      uPainted: { value: picture },
      uGrain: { value: grainTexture() },
      uSheet: { value: new THREE.Vector4(...sheet) },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLand;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLand = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec2 vLand; uniform sampler2D uPainted, uGrain; uniform vec4 uSheet; uniform float uNight, uShown;${MIDWARD_GLSL}`,
      )
      .replace('#include <map_fragment>', landColour)
      .replace('#include <normal_fragment_maps>', landNormal)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(1.0, 0.16, landWater);')
      .replace(
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.66, 0.36) * max(painted.a - 0.52, 0.0) * uNight * 0.9;',
      )
      .replace('#include <fog_fragment>', hazed);
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 3; // whatever stands on it hides most of it
  function* sending(renderer) {
    const upload = createTextureBandUploader(renderer),
      letDotsGo = picture.onUpdate;
    picture.onUpdate = null; // only after the last of them
    for (let y = 0; y < size && !isGone; y += BAND) {
      upload(picture, y, Math.min(BAND, size - y));
      yield Promise.resolve(); // a frame for each: handed over in no time, several at once fill what the card reads from, and whatever is sent next waits for it
    }
    letDotsGo();
  }
  let isGone = false;
  return {
    mesh,
    sending,
    dispose() {
      isGone = true;
      geometry.dispose();
      picture.dispose();
      material.dispose();
      mesh.removeFromParent();
    },
  };
}

/**
 * The hills on the horizon, in the light of the hour and nearly lost in its haze.
 *
 * @param {object} o
 * @param {Float32Array} o.positions Pairs of crest and foot, in order along each line. @param {Float32Array} o.behind Which line each corner is of, 0 the nearest. @param {Uint16Array} o.index
 * @param {{ uShown: { value: number } }} o.uniforms @param {number} [o.colour=0x7c7a68] What grows on them, `0xrrggbb`.
 * @param {number} [o.clear=0.3] How much of the nearest line's own light comes through the haze; each line behind has two thirds of the one before it.
 * @returns {{ mesh: THREE.Mesh, dispose: () => void }}
 */
export function horizonHills({ positions, behind, index, uniforms, colour = 0x7c7a68, clear = 0.3 }) {
  const geometry = new THREE.BufferGeometry(),
    material = new THREE.MeshStandardMaterial({ color: colour, roughness: 1, side: THREE.DoubleSide });
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  // Air settles in the valleys. Light from the ridge falls away towards its foot, where the next slope meets it.
  const light = Float32Array.from(behind, (line, i) => (i % 2 ? 0 : clear * 0.66 ** line));
  geometry.setAttribute('aClear', new THREE.BufferAttribute(light, 1));
  // lit as slopes that lean to the middle
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < positions.length; i += 3) {
    const long = Math.hypot(positions[i], positions[i + 2]) * 1.4 || 1;
    normals.set([-positions[i] / long, 0.7, -positions[i + 2] / long], i);
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  cardOnly(geometry, { isOwn: true });
  material.customProgramCacheKey = () => 'horizon-hills';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aClear; varying float vClear;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvClear = aClear;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vClear; uniform float uShown;')
      .replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;')
      .replace(
        '#include <fog_fragment>',
        'vec3 hills = gl_FragColor.rgb;\n#include <fog_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, hills, vClear * uShown);',
      );
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 4;
  return {
    mesh,
    dispose() {
      geometry.dispose();
      material.dispose();
      mesh.removeFromParent();
    },
  };
}
