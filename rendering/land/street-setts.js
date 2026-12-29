/**
 * The paving of a town laid on a land's own ground, as steps of the ground's shader: setts laid by hand in swaying courses, flagged
 * footways along the house fronts of its broad avenues with a gutter at their edge, the ruts of the carts, stretches dug up and relaid,
 * courtyards of beaten earth, straw round the stalls; and gardens with turf and gravel walks. Near by each stone is told from the next;
 * further off they go over into their mean, so nothing shimmers.
 *
 * Where the town is paved comes from a mask (`bakeGroundMask`), the lines of its avenues from {@link avenueUniforms}. A town whose houses
 * are known lays two maps over it too (the define `USE_STREETMAP`): `uStreet` (how far the nearest wall is, a sixth of a metre to one;
 * beaten earth; straw; the gutter down a lane's middle) and `uGarden` (turf, walks), both over `uStreetR`.
 *
 * ```js
 * const uniforms = avenueUniforms({ along: [[0, -40, 40]] });
 * const paving = streetSettsGLSL();
 * ```
 *
 * @level matter
 * @need a town's paving of small stones, with footways along the houses
 * @module
 */

import * as THREE from 'three';
import { glslFloat, glslVec3 } from '../gpu/glsl-literal.js';

/** The colours of a town's ground, in linear light. */
export const TOWN_GROUND_TONES = Object.freeze({
  turf: [0.125, 0.2, 0.07],
  gravel: [0.36, 0.32, 0.25],
  joint: 0.62, // how dark the joints lie beside their stones, 0 to 1
  warm: [0.07, 0, -0.12], // what one stone in five has more of red and less of blue,
  cool: [-0.1, -0.07, 0], // and one in eight the other way
  grating: [0.03, 0.03, 0.032], // the iron over the drains
  damp: [0.55, 0.6, 0.5], // what a wall's foot is multiplied by
  soil: [0.21, 0.17, 0.115], // the courtyards' beaten earth
  straw: [0.5, 0.41, 0.2],
});

/** How broad a town's avenues are on either side of their middle, metres: whole to the first, gone at the second. */
export const AVENUE_WIDTHS = Object.freeze({ along: [8, 9.5], across: [4.6, 5.6] });

const NOWHERE = 1e6; // metres: where an avenue the town has not lies

/**
 * What the shader reads of a town's avenues.
 * @param {object} options
 * @param {number[]} [options.along=[]] - The z of up to three avenues that run along x.
 * @param {Array<{ x: number, lean: number }>} [options.across=[]] - Up to three that run along z: the x of each at `leansFrom`, and the
 *   metres it goes over for a metre of z.
 * @returns {Record<string, { value: THREE.Vector3 }>} The uniforms `uAvenues`, `uCrossings` and `uCrossingsLean`.
 */
export function avenueUniforms({ along = [], across = [] } = {}) {
  const three = (rows, valueOf, none) => new THREE.Vector3(...[0, 1, 2].map(i => (i < rows.length ? valueOf(rows[i]) : none)));
  return {
    uAvenues: { value: three(along, z => z, NOWHERE) },
    uCrossings: { value: three(across, ({ x }) => x, NOWHERE) },
    uCrossingsLean: { value: three(across, ({ lean }) => lean, 0) },
  };
}

/**
 * The step that lays turf and gravel walks where the garden map has them; it leaves `lawn`, how much of the place is garden.
 * @param {object} [tones=TOWN_GROUND_TONES] - The colours of its `turf` and `gravel`.
 * @returns {string} GLSL for a `map_fragment` layer.
 */
export const gardenGLSL = ({ turf, gravel } = TOWN_GROUND_TONES) => `/* glsl */
      float lawn = 0.0, walk = 0.0;                           // turf inside garden walls, and gravel walks across it, from the garden map
      #ifdef USE_STREETMAP
        vec2 guv = (vWP.xz - uStreetR.xy) * uStreetR.zw;
        if (min(guv.x, guv.y) > 0.0 && max(guv.x, guv.y) < 1.0) { vec2 gm = texture2D(uGarden, guv).rg; lawn = gm.r; walk = gm.g; }
      #endif
      if (lawn > 0.01) {
        float tuft = texture2D(map, vWP.xz * 0.83).g, worn = texture2D(map, vWP.xz * 0.041 + 0.2).r, grit = texture2D(map, vWP.xz * 1.9 + 0.4).r;
        vec3 turf = ${glslVec3(turf)} * (0.55 + 0.95 * tuft) * (0.78 + 0.5 * worn), gravel = ${glslVec3(gravel)} * (0.5 + 1.0 * grit) * (0.85 + 0.3 * worn);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(turf, gravel, walk), lawn); gTH = mix(gTH, mix(tuft, grit, walk), lawn);
      }`;

/**
 * The step that paves the town. The step before it leaves `cm`, how much of the place is paved, and `vd`, metres from the eye.
 * @param {object} [options]
 * @param {number} [options.leansFrom=0] - The z at which the avenues that run along z stand at their own x.
 * @param {{ along: number[], across: number[] }} [options.widths=AVENUE_WIDTHS] - How broad they are.
 * @param {object} [options.tones=TOWN_GROUND_TONES] - The colours of the ground.
 * @returns {string} GLSL for a `map_fragment` layer.
 */
export function streetSettsGLSL({ leansFrom = 0, widths = AVENUE_WIDTHS, tones = TOWN_GROUND_TONES } = {}) {
  const edge = ([whole, gone]) => `${glslFloat(whole)}, ${glslFloat(gone)}`;
  return `/* glsl */
      if (cm > 0.01) {                                        // cobbled streets
        float nearK = 1.0 - smoothstep(22.0, 75.0, vd), farK = 1.0 - smoothstep(110.0, 240.0, vd);
        float dw = 6.0, kennel = 0.0, earth = 0.0, straw = 0.0, mapped = 0.0;                        // where the town's houses are known, the paving knows where the walls are
        #ifdef USE_STREETMAP
          vec2 suv = (vWP.xz - uStreetR.xy) * uStreetR.zw;
          if (min(suv.x, suv.y) > 0.0 && max(suv.x, suv.y) < 1.0) { vec4 sm = texture2D(uStreet, suv); dw = sm.r * 6.0; earth = sm.g; straw = sm.b; kennel = sm.a; mapped = 1.0; }
        #endif
        vec3 az3 = vWP.z - uAvenues, ax3 = abs(vWP.x - (uCrossings + uCrossingsLean * (vWP.z - ${glslFloat(leansFrom)})));
        float zo = abs(az3.x) < abs(az3.y) ? (abs(az3.x) < abs(az3.z) ? az3.x : az3.z) : (abs(az3.y) < abs(az3.z) ? az3.y : az3.z);       // offset from the nearest avenue's centre line
        float wide = mapped * max(1.0 - smoothstep(${edge(widths.along)}, abs(zo)), 1.0 - smoothstep(${edge(widths.across)}, min(ax3.x, min(ax3.y, ax3.z))));
        float zw = zo + (d3.r - 0.5) * 1.1;                                                        // cart wheels have worn two pairs of tracks along each avenue
        float rut = max(1.0 - smoothstep(0.06, 0.2, abs(abs(zw) - 0.78)), 0.8 * (1.0 - smoothstep(0.06, 0.2, abs(abs(zw) - 2.25)))) * mapped * (1.0 - smoothstep(3.4, 4.2, abs(zo))) * smoothstep(0.2, 0.45, d2.g);
        float pave = wide * (1.0 - smoothstep(0.98, 1.05, dw)), gut = wide * (1.0 - smoothstep(0.09, 0.17, abs(dw - 1.16)));               // flagged footways along the house fronts, and a gutter at their edge
        vec2 pcell = floor(vWP.xz / vec2(5.3, 3.7)); float prnd = fract(sin(dot(pcell, vec2(91.7, 37.3))) * 43758.5453), relaid = step(0.87, prnd) * mapped * (1.0 - pave);    // a stretch dug up and relaid another way
        float pixelM = length(abs(groundX) + abs(groundY)), wk = cm * farK * mapped;
        float rnd = 0.0, stone = 0.0;
        if (nearK > 0.0 || (wk > 0.003 && earth > 0.0)) {
          float settsPerM = relaid > 0.5 ? 4.3 : pave > 0.5 ? 3.1 : 5.2;
          vec2 q = (relaid > 0.5 ? vWP.zx * 4.3 : pave > 0.5 ? vWP.xz * vec2(2.3, 3.1) : vWP.xz * 5.2) + (d1.rg - 0.5) * 0.35;          // setts about a hand and a half across, laid a little unevenly
          // laid by hand, a course at a time: the courses sway a little over a few metres, and each is cut from its own stone, a
          // little longer or shorter than the next and begun wherever the setter began it, so no joint lines up with the course
          // beside it and the eye finds no lattice running across a square
          q.y += (d3.g - 0.5) * 3.0 + (d2.b - 0.5) * 0.8;
          float course = floor(q.y), cr = fract(sin(course * 78.233) * 43758.5453);
          q.x = q.x * (0.8 + 0.4 * cr) + cr * 17.0; q.x += 0.22 * sin(q.x * 1.37 + cr * 40.0);          // and stone to stone along a course, one longer, the next shorter
          vec2 ci = floor(q), f = fract(q) - 0.5; rnd = fract(sin(dot(ci, vec2(127.1, 311.7))) * 43758.5453);
          stone = smoothstep(0.5, 0.4, max(abs(f.x) * (0.92 + rnd * 0.16), abs(f.y) * (0.92 + fract(rnd * 7.3) * 0.16)));
          if (nearK > 0.0) {
            // the setts and their joints fade to their mean before a pixel spans half a sett: without anti-aliasing they were a black and white stipple
            float settFade = smoothstep(0.15, 0.55, pixelM * settsPerM * 1.2);
            // each sett its own stone: most grey, one in five a shade warmer, one in eight a shade bluer and darker
            float hue = fract(rnd * 13.7), warm = step(0.8, hue), cool = step(0.675, hue) - warm;
            vec3 settTone = (0.84 + rnd * 0.4) * (vec3(1.0) + warm * ${glslVec3(tones.warm)} + cool * ${glslVec3(tones.cool)});
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(mix(mix(vec3(${glslFloat(tones.joint)}), settTone, stone), vec3(0.96), settFade), vec3(0.9), rut * 0.6), cm * nearK * (1.0 - 0.75 * earth));
            gTH += cm * nearK * (1.0 - settFade) * stone * (1.0 - dot(f, f) * 1.6) * 0.9 * (1.0 - 0.6 * rut) * (1.0 - 0.8 * earth);
          }
        }
        if (wk > 0.003) {
          vec3 pv = diffuseColor.rgb * (1.0 + 0.1 * pave + 0.8 * relaid * (prnd - 0.92)) * (0.84 + 0.3 * d3.g);
          pv *= 1.0 - 0.3 * rut - 0.42 * gut - 0.4 * kennel * (1.0 - earth);
          float grate = gut * step(fract((vWP.x + vWP.z) / 13.0), 0.04);                           // an iron grating over the drain, every dozen paces
          float bars = mix(step(0.5, fract((vWP.x - vWP.z) * 7.0)), 0.5, smoothstep(0.15, 0.55, pixelM * 10.0));        // the bars blur to grey before they are finer than a pixel
          pv = mix(pv, ${glslVec3(tones.grating)} * (1.0 + bars), grate);
          float foot = 1.0 - smoothstep(0.0, 0.25 + 0.55 * d2.r, dw);                              // damp and dirt gather at the foot of every wall
          pv = mix(pv, pv * ${glslVec3(tones.damp)}, foot * 0.85);
          vec3 soil = ${glslVec3(tones.soil)} * (0.65 + 0.7 * d1.r) * (0.8 + 0.4 * d2.g);           // courtyards are beaten earth with a few old flags showing through
          pv = mix(pv, soil, earth * (1.0 - 0.5 * step(0.8, rnd) * stone));
          if (straw > 0.0) {
            float strawG = hasD0 ? d0.g : textureGrad(map, fineUv, uvDx * 5.3, uvDy * 5.3).g;
            pv = mix(pv, ${glslVec3(tones.straw)}, straw * step(0.62, strawG) * 0.8);                  // straw and chaff trodden in round the stalls
          }
          diffuseColor.rgb = mix(diffuseColor.rgb, pv, wk);
          gTH -= wk * nearK * (gut * 0.55 + kennel * 0.45 + rut * 0.2);
        }
      }`;
}
