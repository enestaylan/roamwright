/**
 * The ground of an army's camp before a town, and of the siege round it: grass trodden thin between the tents and worn to mud along the
 * lanes, the narrow ways between the tents and the rings round the cookfires, a cart track with its ruts from the camp to the town, soot
 * where fire fell on the ground, and drifted ash. The marks are laid once, baked into distance fields, and drawn as a step of the ground's
 * shader; the shader's own noise is added to the distances, so an edge is ragged at any size.
 *
 * ```js
 * import { createCampGround } from 'roamwright/rendering/land/camp-ground.js';
 *
 * const camp = createCampGround({
 *   town: { x: 0, z: 0, r: 60 },
 *   camp: { x: 0, z: 160, r: 50 },
 *   tents: { from: -40, every: 5, rows: [-30, -14, 14, 30, 44] },
 * });
 * camp.marks.lanes[0].set(0, -40, 0, 40); // from (x, z) to (x, z), about the camp's middle
 * camp.marks.laneWidths[0] = 1.6; // half the lane's width, metres
 * camp.marks.fires[0].set(-8, 6);
 * camp.bake(); // once every mark is laid
 * // createSettledGround({ ..., camp }) draws it
 * ```
 *
 * @level part
 * @need ground trodden by a camp, burnt by a siege or rutted by carts
 * @module
 */

import * as THREE from 'three';
import { clamp } from '../../math/numbers/scalar.js';
import { glslFloat, glslVec3 } from '../gpu/glsl-literal.js';
import { groundField, groundMap } from './ground-maps.js';

/** The colours of trodden and burnt ground, in linear light; each pair is the darkest and the palest of it. */
export const CAMP_TONES = Object.freeze({
  mud: [
    [0.15, 0.118, 0.082],
    [0.27, 0.225, 0.165],
  ],
  wet: [0.07, 0.058, 0.045], // mud where the water stands
  dust: [
    [0.38, 0.33, 0.24],
    [0.56, 0.5, 0.37],
  ], // the camp's own ground, dry and bleached
  packed: [0.8, 0.77, 0.74], // what its colour is multiplied by along a lane
  rut: [0.085, 0.07, 0.054],
  hearth: [0.19, 0.18, 0.17],
  soot: [0.03, 0.027, 0.025],
  ash: [0.4, 0.385, 0.37],
});

/** How many marks of each sort a camp has room for. */
export const CAMP_MARKS = Object.freeze({ lanes: 16, scars: 24, fires: 6 });

const LANE_STEP = 0.25, // metres to a texel: the distance to a lane has a crease along its middle, which a coarser one would blur
  SCAR_STEP = 0.5,
  FAR = 64, // what a field holds where no mark is near
  STIR = 0.7, // the shader stirs a distance by at most so many metres
  TRODDEN_PAST = 8, // metres past the camp's radius its ground is counted from
  STEP_REACH = 5; // metres past the marks' reach within which a piece of ground may show them

/*
 * The lanes' field holds, of all lanes at a texel:
 *   R  the distance past the nearest lane's edge: worn = 1 - smoothstep(-0.4, 0.7, R + noise)
 * The bare core of a lane is 1 - smoothstep(0.3, 0.75, min over lanes of (distance + noise) / halfWidth). With the noise between -STIR and
 * STIR those are straight lines in the noise, and wherever no more than two lanes compete the lowest is one of the two that are lowest at
 * either end, so those two are kept:
 *   G  min over lanes of (distance - STIR) / halfWidth, with that lane's half width in the widths' R
 *   B  min over lanes of (distance + STIR) / halfWidth, with that lane's half width in their G
 * The widths jump from one lane to the next, so their map is read unblended.
 */
function bakeLanes({ marks: { lanes, laneWidths }, camp, reach }) {
  const field = groundField({ x0: camp.x - reach, z0: camp.z - reach, x1: camp.x + reach, z1: camp.z + reach }, LANE_STEP, [
      FAR,
      FAR,
      FAR,
      0,
    ]),
    distances = field.data,
    widths = new Float32Array(field.columns * field.rows * 2).fill(1);
  lanes.forEach((lane, n) => {
    const halfWidth = laneWidths[n];
    if (!(halfWidth > 0)) return;
    const ax = camp.x + lane.x,
      az = camp.z + lane.y,
      along = lane.z - lane.x,
      down = lane.w - lane.y,
      lengthSquared = Math.max(along * along + down * down, 1e-4),
      margin = 2 * halfWidth + 2 + 2 * LANE_STEP; // its core still shows at 1.7 half widths with the noise
    field.near(
      Math.min(ax, ax + along) - margin,
      Math.min(az, az + down) - margin,
      Math.max(ax, ax + along) + margin,
      Math.max(az, az + down) + margin,
      (texel, x, z) => {
        const u = x - ax,
          v = z - az,
          t = clamp((u * along + v * down) / lengthSquared, 0, 1),
          distance = Math.hypot(u - along * t, v - down * t),
          k = texel * 4;
        if (distance - halfWidth < distances[k]) distances[k] = distance - halfWidth;
        if ((distance - STIR) / halfWidth < distances[k + 1]) {
          distances[k + 1] = (distance - STIR) / halfWidth;
          widths[texel * 2] = halfWidth;
        }
        if ((distance + STIR) / halfWidth < distances[k + 2]) {
          distances[k + 2] = (distance + STIR) / halfWidth;
          widths[texel * 2 + 1] = halfWidth;
        }
      },
    );
  });
  return { field, widths };
}

// The scars' field holds the smallest distance in scar radii: scar = 1 - smoothstep(0.25, 1.0, R + noise). None where nothing burnt.
function bakeScars(scars) {
  const burnt = scars.filter(({ z: radius }) => radius > 0),
    reach = ({ z: radius }) => radius * 1.5 + 2 * SCAR_STEP; // a burn fades out by 1.0 + 0.4 of the noise
  if (!burnt.length) return null;
  const field = groundField(
    {
      x0: Math.min(...burnt.map(scar => scar.x - reach(scar))),
      z0: Math.min(...burnt.map(scar => scar.y - reach(scar))),
      x1: Math.max(...burnt.map(scar => scar.x + reach(scar))),
      z1: Math.max(...burnt.map(scar => scar.y + reach(scar))),
    },
    SCAR_STEP,
    [FAR],
  );
  for (const scar of burnt) {
    const r = reach(scar);
    field.near(scar.x - r, scar.y - r, scar.x + r, scar.y + r, (texel, x, z) => {
      const distance = Math.hypot(x - scar.x, z - scar.y) / scar.z;
      if (distance < field.data[texel]) field.data[texel] = distance;
    });
  }
  return field;
}

// The step that wears the camp and the siege into the ground's colour and relief.
function campGLSL({ rows, reach, tones }) {
  const { fires } = CAMP_MARKS;
  return `/* glsl */
      float pd = length(vWP.xz - uBesieged.xy);
      if (pd < ${glslFloat(reach)}) {                                       // a siege's ground: churned mud and cart ruts, soot where the walls fell, drifted ash
        float flatK = smoothstep(0.55, 0.8, vWN.y);
        float n1 = texture2D(map, vWP.xz * 0.013 + 0.61).r, n2 = texture2D(map, vWP.xz * 0.09 + 0.17).g, n3 = texture2D(map, vWP.xz * 0.47).b;
        vec2 ta = vWP.xz - uTrack.xy, tb = uTrack.zw - uTrack.xy; float tl = length(tb), th = clamp(dot(ta, tb) / (tl * tl), 0.0, 1.0), td = length(ta - tb * th);
        // the camp: grass trodden thin between the tents, worn to bare mud along the lanes, the narrow ways between tents and round the cookfires
        vec2 cq = vWP.xz - uCamp.xy; float cr = length(cq) / uCamp.z, campIn = 1.0 - smoothstep(0.5, 1.3, cr + (n1 - 0.5) * 0.75 + (n2 - 0.5) * 0.25), worn = 0.0, core = 0.0, hearth = 0.0;
        if (campIn > 0.01) {
          vec2 lu = (vWP.xz - uCampLanesR.xy) * uCampLanesR.zw; vec3 lf = texture2D(uCampLanes, lu).rgb; vec2 lw = texture2D(uCampWidths, lu).rg;         // distances to the nearest lane, baked
          float nw = (n2 - 0.5) * 1.4;
          worn = 1.0 - smoothstep(-0.4, 0.7, lf.r + nw); core = 1.0 - smoothstep(0.3, 0.75, min(lf.g + (nw + 0.7) / lw.x, lf.b + (nw - 0.7) / lw.y));
          core *= 1.0 - smoothstep(3.5, 6.0, min(lw.x, lw.y));       // the wide forecourts are stood on, not churned along one line: no wet core
          for (int r = 0; r < ${rows}; r++) { float dv = abs(cq.y - uCampRow[r]); if (dv < 6.0) { float gi = floor((cq.x - uCampGrid.x) / uCampGrid.y), gu = uCampGrid.x + (gi + 0.5) * uCampGrid.y;      // the gaps between the tents of a row, two in three of them walked through
            float use_ = step(mod(gi + float(r), 3.0), 1.5); worn = max(worn, use_ * (1.0 - smoothstep(0.3, 0.75, abs(cq.x - gu + sin(cq.y * 0.9) * 0.15) + (n3 - 0.5) * 0.3)) * (1.0 - smoothstep(5.0, 5.9, dv))); } }
          for (int i = 0; i < ${fires}; i++) { float fd = length(cq - uCampFire[i]) + (n2 - 0.5) * 0.8; worn = max(worn, 1.0 - smoothstep(3.3, 4.6, fd)); core = max(core, 0.7 * smoothstep(1.3, 2.0, fd) * (1.0 - smoothstep(2.4, 3.2, fd))); hearth = max(hearth, 1.0 - smoothstep(0.9, 1.7, fd)); }
        }
        // away from the lanes the grass is only trodden thin, bare in patches where men stand about, and more so toward the middle
        float tread = campIn * smoothstep(0.34, 0.72, n2 * 0.55 + n1 * 0.3 + n3 * 0.15 + 0.22 * (1.0 - smoothstep(0.2, 0.9, cr)));
        float campMud = max(campIn * worn, 0.6 * tread);
        float mud = max(campMud, 1.0 - smoothstep(9.0, 30.0, td + (n1 - 0.5) * 24.0));
        mud = max(mud, 0.8 * (1.0 - smoothstep(uBesieged.z + 20.0, uBesieged.z + 58.0, pd + (n1 - 0.5) * 50.0)) * smoothstep(uBesieged.z - 1.0, uBesieged.z + 4.0, pd));
        mud = max(mud, 0.72 * smoothstep(0.36, 0.6, n1 * 0.7 + n2 * 0.3) * (1.0 - smoothstep(190.0, 330.0, pd)) * smoothstep(uBesieged.z - 1.0, uBesieged.z + 4.0, pd)) * flatK;      // trampled bare for a long way out
        if (mud > 0.01) {
          float pud = smoothstep(0.62, 0.3, n2 * 0.55 + n1 * 0.45);
          vec3 earth = mix(${glslVec3(tones.mud[0])}, ${glslVec3(tones.mud[1])}, n3) * (0.7 + 0.6 * n2);
          earth = mix(earth, ${glslVec3(tones.wet)}, max(pud * 0.7, core * smoothstep(0.62, 0.38, n2 * 0.6 + n3 * 0.4) * 0.75));      // trodden lanes hold the wet
          // the camp's ground is dry and sun-bleached, packed a shade darker along the lanes, wet only in the ruts down their middles
          vec3 dust = mix(${glslVec3(tones.dust[0])}, ${glslVec3(tones.dust[1])}, n3) * (0.85 + 0.3 * n2);
          dust = mix(dust, dust * ${glslVec3(tones.packed)}, worn);
          dust = mix(dust, ${glslVec3(tones.rut)}, core * smoothstep(0.56, 0.36, n2 * 0.6 + n3 * 0.4) * 0.7);
          earth = mix(earth, dust, campIn);
          earth *= 1.0 - 0.16 * worn * campIn; earth = mix(earth, ${glslVec3(tones.hearth)} * (0.7 + 0.5 * n3), hearth * 0.85);                  // packed darker where feet go; grey ash round the hearths
          float along = dot(ta, tb) / tl, lat = (tb.x * ta.y - tb.y * ta.x) / tl + sin(along * 0.047) * 3.2 + sin(along * 0.0131 + 1.0) * 5.0, lane = floor(lat / 1.5);
          float rut = smoothstep(0.16, 0.06, abs(fract(lat / 1.5) - 0.5)) * (1.0 - smoothstep(7.0, 20.0, td)) * step(0.35, fract(lane * 0.618 + 0.2)) * smoothstep(0.02, 0.2, th);
          earth *= 1.0 - 0.62 * rut;
          diffuseColor.rgb = mix(diffuseColor.rgb, earth, mud * 0.92);
          gTH = mix(gTH, n3 * 0.9 + n2 * 0.5 - rut * 1.3, mud);
        }
        float sc = 1.0 - smoothstep(0.25, 1.0, texture2D(uCampScars, (vWP.xz - uCampScarsR.xy) * uCampScarsR.zw).r + (n2 - 0.5) * 0.5 + (n1 - 0.5) * 0.3);      // distance to the nearest scar, baked
        diffuseColor.rgb = mix(diffuseColor.rgb, ${glslVec3(tones.soot)} * (0.5 + n3), sc * 0.9);
        float ash = smoothstep(0.6, 0.78, n2 * 0.5 + n3 * 0.5) * (1.0 - smoothstep(110.0, 230.0, pd)) * flatK * (1.0 - mud);
        diffuseColor.rgb = mix(diffuseColor.rgb, ${glslVec3(tones.ash)} * (0.6 + 0.6 * n3), ash * 0.4);
      }`;
}

/**
 * Makes the ground of a camp and its siege.
 * @param {object} options
 * @param {{ x: number, z: number, r: number }} options.town - The town the camp lies before: its middle and its walls' radius, metres.
 * @param {{ x: number, z: number, r: number }} options.camp - The camp: its middle and how far its tents stand from it.
 * @param {{ from: number, every: number, rows: number[] }} options.tents - Its rows of tents, about its middle: the x they begin at, the
 *   metres from one tent to the next, and the z of each row's middle.
 * @param {number} [options.reach=340] - Metres from the town's middle to the end of the trampled ground.
 * @param {object} [options.tones=CAMP_TONES] - The colours of the ground; those not given are the engine's.
 * @returns {{ marks: object, uniforms: Record<string, { value: unknown }>, declarations: string, step: string, reaches: Function, bake: Function }}
 *   `marks`, to lay before the bake: `lanes` (from x, z to x, z about the camp's middle) with `laneWidths` (half widths, 0 for none), `fires`
 *   (x, z about it), `track` (the cart track, from x, z to x, z on the land) and `scars` (x, z, radius on the land, radius 0 for none);
 *   what its shader reads, declares and does; `reaches(x0, z0, x1, z1)`, whether it shows on a piece of ground; and `bake()`.
 */
export function createCampGround({ town, camp, tents, reach = 340, tones = CAMP_TONES }) {
  const fill = (count, Vector) => Array.from({ length: count }, () => new Vector()),
    marks = {
      lanes: fill(CAMP_MARKS.lanes, THREE.Vector4),
      laneWidths: new Array(CAMP_MARKS.lanes).fill(0),
      fires: fill(CAMP_MARKS.fires, THREE.Vector2),
      track: new THREE.Vector4(0, 0, 1, 0),
      scars: fill(CAMP_MARKS.scars, THREE.Vector4),
    },
    trodden = camp.r + TRODDEN_PAST,
    uniforms = {
      uBesieged: { value: new THREE.Vector3(town.x, town.z, town.r) },
      uCamp: { value: new THREE.Vector3(camp.x, camp.z, trodden) },
      uTrack: { value: marks.track },
      uCampLanes: { value: null },
      uCampLanesR: { value: new THREE.Vector4(0, 0, 0, 0) },
      uCampWidths: { value: null },
      uCampScars: { value: null },
      uCampScarsR: { value: new THREE.Vector4(0, 0, 0, 0) },
      uCampFire: { value: marks.fires },
      uCampRow: { value: tents.rows },
      uCampGrid: { value: new THREE.Vector2(tents.from, tents.every) },
    };
  return {
    marks,
    uniforms,
    declarations: `uniform vec3 uCamp; uniform vec4 uTrack; uniform sampler2D uCampLanes, uCampWidths, uCampScars; uniform vec4 uCampLanesR, uCampScarsR; uniform vec2 uCampFire[${CAMP_MARKS.fires}]; uniform float uCampRow[${tents.rows.length}]; uniform vec2 uCampGrid;`,
    step: campGLSL({ rows: tents.rows.length, reach, tones: { ...CAMP_TONES, ...tones } }),
    reaches: (x0, z0, x1, z1) => Math.hypot(clamp(town.x, x0, x1) - town.x, clamp(town.z, z0, z1) - town.z) < reach + STEP_REACH,
    bake() {
      const { field, widths } = bakeLanes({ marks, camp, reach: 1.5 * trodden + 4 }), // the camp's worn ground fades out by 1.2 + 0.3 of its radius
        scars = bakeScars(marks.scars);
      uniforms.uCampLanesR.value.copy(field.rect);
      uniforms.uCampLanes.value = groundMap(field.data, field.columns, field.rows);
      uniforms.uCampWidths.value = groundMap(widths, field.columns, field.rows, { channels: 2, blended: false });
      if (!scars) return;
      uniforms.uCampScarsR.value.copy(scars.rect);
      uniforms.uCampScars.value = groundMap(scars.data, scars.columns, scars.rows, { channels: 1 });
    },
  };
}
