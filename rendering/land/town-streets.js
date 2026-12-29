/**
 * The ground of towns laid out street by street, as steps of the ground's shader: flagstones in courses where a town is paved, beaten earth
 * with its ruts in the lanes, blown sand over buried ways, pools of lantern light by night, and the trodden earth and rough setts round a
 * town that has no plan. The plans lie side by side in one atlas, each in its own town's frame: paving in red, beaten earth in green,
 * lantern light in blue, and alpha within the walls. A pixel looks on one plan alone, that of the town nearest its triangle.
 *
 * ```js
 * const atlas = createStreetAtlas(2); // room for two towns
 * const step = nearestTownGLSL(2);
 * ```
 *
 * @level matter
 * @need flagstones and beaten earth in a town's streets, light under its lanterns
 * @module
 */

import * as THREE from 'three';
import { glslFloat, glslVec3 } from '../gpu/glsl-literal.js';

/**
 * A town's flagstones: the stone's colour in linear light; whether each stone has its own wear and the weather has stained them; how much of
 * them the ground's own dust hides; what the ground's colour is multiplied by in the joints, and the metres over which a joint ends.
 */
export const FLAGSTONES = Object.freeze({
  tone: [0.74, 0.68, 0.58],
  weathered: false,
  dust: 0,
  joint: [0.62, 0.56, 0.47],
  joints: [0.012, 0.035],
});

/** The colour a lantern lays on the ground, in linear light, and how bright its pool is. */
export const LANTERN_POOL = Object.freeze({ tone: [1, 0.6, 0.28], strength: 0.9 });

const NOWHERE = 1e9; // metres: where the frame of a slot that no town fills lies

/** Finds a place in a town's frame, and on that town's plan. */
export const STREET_FRAMES = `/* glsl */
vec2 cityAt(vec4 F, vec2 p) { vec2 q = p - F.xy; return vec2(q.x * F.z - q.y * F.w, -q.x * F.w - q.y * F.z); } // (u, v) in a city's frame
vec2 mapAt(vec2 c, vec4 S) { return vec2((c.x + S.x) * S.z, c.y * S.w); } // where that falls on its map: 0 to 1 inside`;

/**
 * Declares the towns' frames, in the vertex shader and in the fragment's.
 * @param {number} slots - How many towns the atlas has room for.
 * @returns {{ vertex: string, fragment: string }} The declarations.
 */
export const streetDeclarations = slots => ({
  vertex: `flat varying float vCity; uniform vec4 uStreetF[${slots}], uStreetS[${slots}];\n${STREET_FRAMES}`,
  fragment: `uniform sampler2D uStreet; uniform vec4 uStreetF[${slots}], uStreetS[${slots}], uStreetA[${slots}];
      ${STREET_FRAMES}
      flat varying float vCity;`,
});

/**
 * The vertex shader's step that finds the town nearest a corner.
 * @param {number} slots - How many towns the atlas has room for.
 * @returns {string} The step's GLSL.
 */
export const nearestTownGLSL = slots => `/* glsl */
// the city nearest by, for a pixel to look on its map alone: they stand far apart beside the ground's triangles
vCity = 0.0;
float cityOff = 1e9;
for (int i = 0; i < ${slots}; i++) {
  vec2 off = max(abs(mapAt(cityAt(uStreetF[i], vWP.xz), uStreetS[i]) - 0.5) - 0.5, 0.0) / uStreetS[i].zw;
  if (max(off.x, off.y) < cityOff) { cityOff = max(off.x, off.y); vCity = float(i); }
}`;

/** Reads the plan at a place: `street`, and `cityUv`, `cityDx` and `cityDy`, the place in the town's frame and how it runs across a pixel. */
export const READ_STREET = `/* glsl */
      int city = int(vCity + 0.5);
      vec4 streetF = uStreetF[city], streetS = uStreetS[city], atlas = uStreetA[city]; vec2 cityUv = cityAt(streetF, vWP.xz), suv = mapAt(cityUv, streetS);
      vec2 cityDx = vec2(0.0), cityDy = vec2(0.0); vec4 street = vec4(0.0);
      if (min(suv.x, suv.y) >= 0.0 && max(suv.x, suv.y) <= 1.0) {
        cityDx = vec2(spanX.x * streetF.z - spanX.y * streetF.w, -spanX.x * streetF.w - spanX.y * streetF.z);
        cityDy = vec2(spanY.x * streetF.z - spanY.y * streetF.w, -spanY.x * streetF.w - spanY.y * streetF.z);
        street = textureGrad(uStreet, atlas.xy + suv * atlas.zw, cityDx * streetS.zw * atlas.zw, cityDy * streetS.zw * atlas.zw);
      }`;

/**
 * The step that lays flagstones and beaten earth where the plan has them.
 * @param {object} [stones] - The flagstones; what is not given is {@link FLAGSTONES}.
 * @returns {string} The step's GLSL.
 */
export function streetPavingGLSL(stones = {}) {
  const flags = { ...FLAGSTONES, ...stones },
    flag = glslVec3(flags.tone) + (flags.weathered ? ' * (0.85 + 0.22 * rnd * rnd) * (0.86 + 0.28 * d3.b)' : '');
  return `/* glsl */
      if (street.a > 0.02) {                                     // a city laid to its plan: flagstones where it is paved, beaten earth in its lanes
        float paved = street.r * street.a, earth = street.g * street.a * (1.0 - street.r), blurM = length(abs(cityDx) + abs(cityDy));
        if (paved > 0.0) {
          float course = 0.72, row = floor(cityUv.y / course), rr = fract(sin(row * 91.7 + 3.1) * 43758.5453);
          float len = 0.85 + 0.55 * rr, fx = (cityUv.x + rr * 5.0) / len, cell = floor(fx);
          float rnd = fract(sin(dot(vec2(cell, row), vec2(127.1, 311.7))) * 43758.5453);
          vec2 f = vec2(fract(fx) - 0.5, fract(cityUv.y / course) - 0.5);
          float gap = min((0.5 - abs(f.x)) * len, (0.5 - abs(f.y)) * course), sharp = 1.0 - smoothstep(0.03, 0.12, blurM), joint = (1.0 - smoothstep(${glslFloat(flags.joints[0])}, ${glslFloat(flags.joints[1])} + blurM, gap)) * sharp;
          vec3 flag = ${flags.dust ? `mix(${flag}, base, ${glslFloat(flags.dust)})` : flag} * (0.84 + 0.26 * rnd) * (0.9 + 0.2 * d2.r) * (0.95 + 0.1 * d1.g) * (1.0 - 0.07 * (1.0 - dot(f, f) * 4.0) * sharp);
          diffuseColor.rgb = mix(mix(diffuseColor.rgb, flag, paved * 0.92), base * ${glslVec3(flags.joint)}, joint * paved); // flagstones and sand in the joints
          gTH += paved * sharp * (0.35 * (1.0 - dot(f, f) * 2.0) - 0.9 * joint);
        }
        if (earth > 0.0) {
          float rut = textureLod(map, cityUv * 0.043 + 0.17, max(0.0, wpLog - 4.54)).r, trod = smoothstep(0.35, 0.7, rut + 0.3 * d3.g);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.84, 0.79, 0.71) * (0.86 + 0.22 * d2.g), earth * (0.55 + 0.35 * trod));
          float pebbleFade = 1.0 - smoothstep(0.02, 0.06, blurM), pebble = pebbleFade > 0.0 ? smoothstep(0.66, 0.74, textureLod(map, cityUv * 2.1 + 0.53, max(0.0, wpLog + 1.07)).g) * pebbleFade : 0.0;
          diffuseColor.rgb *= 1.0 + earth * pebble * 0.18; gTH += earth * (pebble * 0.4 - trod * 0.15);
        }
      }`;
}

/** The step round a town: trodden earth, worn tracks from its gates, and rough setts above. */
export const TRODDEN_TOWN = `/* glsl */
      if (town > 0.02) {                                         // round a town: trodden earth, worn tracks from its gates, paving above
        float wear = textureLod(map, vWP.xz * 0.031 + 0.2, max(0.0, wpLog - 5.01)).r, nearK = 1.0 - smoothstep(12.0, 42.0, vd);
        float track = smoothstep(0.405, 0.47, cover.a) * (1.0 - smoothstep(0.52, 0.55, cover.a)) * smoothstep(0.25, 0.5, wear + 0.25 * d2.g);
        diffuseColor.rgb *= mix(1.0, 0.78 + 0.28 * wear, town * (1.0 - track));
        float gravel = gritSeen > 0.0 ? gravelAt(0.62, 0.72) * town * (1.0 - track) : 0.0;
        diffuseColor.rgb *= 1.0 - 0.1 * gravel; gTH += gravel * 0.25;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.15, 1.1, 1.02), track * town);
        gTH *= 1.0 - 0.6 * track * town;
        if (setts > 0.0 && nearK > 0.0) {
          float paved = setts * smoothstep(0.42, 0.6, wear + 0.25 * d3.b + 0.35);
          vec2 q = vWP.xz * 2.7 + (d1.rg - 0.5) * 0.4; q.x += 0.5 * mod(floor(q.y), 2.0);
          vec2 ci = mod(floor(q), CELL_WRAP), f = fract(q) - 0.5; float rnd = fract(sin(dot(ci, vec2(127.1, 311.7))) * 43758.5453), qw = length(fwidth(q));
          float stone = smoothstep(0.5 + qw, 0.4 - qw, max(abs(f.x) * (0.92 + rnd * 0.16), abs(f.y) * (0.92 + fract(rnd * 7.3) * 0.16)));
          nearK *= 1.0 - smoothstep(0.1, 0.3, qw);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(0.86, 0.94 + rnd * 0.1, stone), paved * nearK); gTH += paved * nearK * stone * (1.0 - dot(f, f) * 1.6) * 0.35;
        }
      }`;

/**
 * Makes the atlas of a land's towns.
 * @param {number} slots - How many towns it has room for.
 * @returns {{ uniforms: Record<string, { value: unknown }>, lay: Function, light: Function }} What the ground's shaders read;
 *   `lay(texture, towns)`, which lays the atlas with each town's place in it: `f`, its frame (x, z, yaw), `half`, half its width, `width`
 *   and `depth`, its plan's cells, `x0`, its first column, and `darkX0`, that of a second plan of it without lanterns; and
 *   `light(index, lit)`, which turns the lanterns of a town with two plans on or off.
 */
export function createStreetAtlas(slots) {
  const vectors = (...values) => Array.from({ length: slots }, () => new THREE.Vector4(...values)),
    uniforms = {
      uStreet: { value: null },
      uStreetF: { value: vectors(NOWHERE, NOWHERE, 1, 0) }, // a frame's origin and turn (x, z, cos, sin)
      uStreetS: { value: vectors(0, 0, 1, 1) }, // half a town's width, and its plan's cells to a metre
      uStreetA: { value: vectors(0, 0, 1, 1) }, // where its plan lies in the atlas (offset, scale)
    };
  let columns = [];
  return {
    uniforms,
    lay(texture, towns) {
      const { width: across, height: down } = texture.image,
        laid = towns.slice(0, slots);
      uniforms.uStreet.value = texture;
      columns = laid.map(({ x0, darkX0 = x0 }) => ({ lit: x0 / across, dark: darkX0 / across }));
      laid.forEach(({ f, half, width, depth, x0 }, i) => {
        uniforms.uStreetF.value[i].set(f.x, f.z, Math.cos(f.yaw), Math.sin(f.yaw));
        uniforms.uStreetS.value[i].set(half, 0, 1 / width, 1 / depth);
        uniforms.uStreetA.value[i].set(x0 / across, 0, width / across, depth / down);
      });
    },
    light(index, lit) {
      const column = columns[index];
      if (column) uniforms.uStreetA.value[index].x = lit ? column.lit : column.dark;
    },
  };
}
