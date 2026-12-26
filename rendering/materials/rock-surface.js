/**
 * The look of bare rock: broken faces lit by their own slopes, stains where water has run, paler weathered tops, blotches of iron and
 * lichen each a metre or two across, moss where it is damp, and the light the ground throws back at a face turned from the sun. For the
 * surface materials' `rock` option (surface-material.js), with the tile of math/textures/fractured-rock.js as its texture.
 *
 * Every colour here is a multiple of the stone's own, so that a red rock stays red and a black one black; only moss brings its own.
 *
 * @level matter
 * @module
 */
import { STEEPEST } from '../../math/textures/fractured-rock.js';
import { glslVec3 } from '../gpu/glsl-literal.js';

const MEAN = 0.5, // how bright the stone lies beside its own colour, for a gain of 1, where the tile is of its middle tone: a gain of 2 gives the colour itself
  BUMP = 6, // the `bump` that lights the tile's slopes as steep as they are
  FINE_REACH = [8, 45], // metres from the eye over which the fine grain fades
  CRUMB_REACH = [1.2, 4], // metres from the eye over which the crumbs of the face fade: past them they are finer than a pixel
  CRUMB = 5.3, // how much finer the crumbs are than the fine grain, which within a stride is drawn wider than its own dots and lies soft
  RUNS_REACH = 160, // metres to which the runs of water are drawn
  GROUND_LIGHT = [0.4, 0.345, 0.265]; // what open ground throws back of the sun that falls on it, less the stone's own shade on it

// Beds: how far they rise to a metre east and south, how far they are bent, and how far apart faults have parted them, metres.
const BED_DIP = [0.055, -0.03],
  BED_BENT = 5,
  FAULTS_APART = 41,
  FAULT_SLIP = 1.9;

/** What the fragment shader declares for {@link rockColor} and {@link rockRelief}. */
export const ROCK_DECLARATIONS = `/* glsl */
vec3 gSlope = vec3(0.0); // how the face rises along each axis of the piece, metres to a metre
// The three readings of the tile over a place, as the rise along each axis and, last, the tone.
vec4 rockRead(sampler2D tile, vec3 q, vec3 bw) {
  vec3 a = texture2D(tile, q.zy).rgb, b = texture2D(tile, q.xz).rgb, c = texture2D(tile, q.xy).rgb;
  a.xy -= 0.5; b.xy -= 0.5; c.xy -= 0.5;
  return vec4((vec3(0.0, a.y, a.x) * bw.x + vec3(b.x, 0.0, b.y) * bw.y + vec3(c.x, c.y, 0.0) * bw.z) * ${(2 * STEEPEST).toFixed(2)},
              a.z * bw.x + b.z * bw.y + c.z * bw.z);
}
float rockLot(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5453); } // a lot from 0 to 1 for each whole number
`;

/**
 * Shader statements for the beds a rock was laid down in, on its faces: no two of one thickness or tone, dipping, bent, slipped along
 * faults, each worn round at its lips and parted by joints into blocks of its own width. They work on `shade` and `gSlope`, and are let
 * go one after the other as they near a pixel, joints first, so that a far face keeps its broad beds and no stripes.
 */
const rockBeds = (texture, beds) => `/* glsl */
        if (${beds} > 0.0) {
          float bend = texture2D(${texture}, rq.xz * 0.0061 + 0.43, 1.0).b, lot = floor(dot(rq.xz, vec2(0.8, 0.6)) / ${FAULTS_APART.toFixed(1)} + 3.0 * bend);
          float lie = (rq.y + dot(rq.xz, vec2(${BED_DIP.join(', ')})) + (bend - 0.5) * ${(BED_BENT * 2).toFixed(1)} + (rockLot(lot) - 0.5) * ${(FAULT_SLIP * 2).toFixed(1)}) * ${beds};
          float w = lie + 0.55 * sin(lie * 0.83 + 1.0) + 0.2 * sin(lie * 2.1 + 2.0); // drawn out here and pressed there: thick beds and thin
          float bed = floor(w), up = w - bed, own = rockLot(bed), soft = rockLot(bed + 0.5);
          float px = length(vec2(dFdx(rq.y), dFdy(rq.y))) * ${beds} * 1.5 + 1e-4;
          float seen = (1.0 - smoothstep(0.5, 0.82, abs(vLN.y))) * (1.0 - smoothstep(0.3, 1.0, px));
          if (seen > 0.0) {
            float open = smoothstep(0.38, 0.56, face.w * 0.5 + patchy * 0.5); // here a bed's parting stands open, there it is closed
            float lip = min(up, 1.0 - up), thin = 0.02 + 0.05 * soft * open;
            shade *= mix(1.0, 0.84 + 0.3 * own, seen);
            shade *= 1.0 - 0.5 * seen * (0.35 + 0.65 * open) * (1.0 - smoothstep(thin, thin + 0.03 + px, lip)) * clamp(thin / px, 0.0, 1.0);
            gSlope.y += seen * (0.35 + 0.65 * open) * 1.1 * (smoothstep(0.2, 0.0, up) - smoothstep(0.82, 1.0, up));
            // joints down through a bed: its blocks a stride or several wide, none under the joint of the bed above
            float wide = (0.9 + 2.2 * rockLot(bed + 0.25)) / ${beds}, run = (bw.x > bw.z ? rq.z : rq.x) / wide + own * 17.0;
            float block = floor(run), at = run - block - 0.5 - 0.55 * (rockLot(block + bed * 7.0) - 0.5), jpx = px / (wide * ${beds});
            float joint = (1.0 - smoothstep(0.012, 0.03 + jpx, abs(at))) * clamp(0.02 / jpx, 0.0, 1.0) * step(0.3, rockLot(block * 3.0 + bed));
            shade *= 1.0 - 0.45 * seen * joint;
            shade *= 1.0 + 0.1 * seen * (rockLot(floor(run + 0.5 - 0.55 * (rockLot(block + bed * 7.0) - 0.5)) + bed * 5.0) - 0.5) * (1.0 - smoothstep(0.1, 0.4, jpx));
          }
        }`;

/**
 * Shader statements that turn `diffuseColor`, the stone's own colour, into rock, and set `gSlope` and `gH` for the relief.
 *
 * @param {object} options Each a shader expression.
 * @param {string} options.texture The tile's sampler.
 * @param {string} options.scale Repeats of the tile in a metre.
 * @param {string} options.gain What the colour is multiplied by.
 * @param {string} options.fine Repeats of the tile in a metre for the grain seen close to, 0 for none.
 * @param {string} options.moss How much moss grows where it is damp, 0 to 1.
 * @param {string} options.beds How many beds it is laid in to a metre, on the average, 0 for a rock without any.
 * @returns {string} The statements.
 */
export const rockColor = ({ texture, scale, gain, fine, moss, beds }) => `/* glsl */
      {
        vec3 bw = abs(vLN); bw *= bw; bw *= bw; bw /= (bw.x + bw.y + bw.z);
        vec3 rq = vL + vec3(vSeed, 0.0, vSeed * 0.618);
        float rFar = length(vViewPosition);
        vec4 face = rockRead(${texture}, rq * ${scale}, bw);
        gSlope = face.xyz; gH = face.w;
        float shade = 0.3 + 1.4 * face.w;
        if (${fine} > 0.0) {
          float close = 1.0 - smoothstep(${FINE_REACH[0].toFixed(1)}, ${FINE_REACH[1].toFixed(1)}, rFar);
          if (close > 0.0) {
            vec4 grain = rockRead(${texture}, rq.zyx * vec3(1.0, 0.83, 1.0) * ${fine} + 0.37, bw.zyx);
            gSlope += grain.zyx * 0.42 * close;
            shade *= mix(1.0, 0.45 + 1.1 * grain.w, close * 0.8);
            gH = mix(gH, 0.4 * gH + 0.6 * grain.w, close);
          }
          if (rFar < ${CRUMB_REACH[1].toFixed(1)}) { // the face at arm's length: its crystals and crumbs
            float near = 1.0 - smoothstep(${CRUMB_REACH[0].toFixed(1)}, ${CRUMB_REACH[1].toFixed(1)}, rFar);
            vec4 crumb = rockRead(${texture}, rq.yzx * vec3(1.0, 0.89, 1.0) * (${fine} * ${CRUMB.toFixed(1)}) + 0.71, bw.yzx);
            gSlope += crumb.zxy * 0.36 * near;
            shade *= mix(1.0, 0.5 + crumb.w, near * 0.8);
          }
        }
        // blotches, read slantwise through the stone so that they cross its edges: one some metres over, one of a stride
        vec2 slant = vec2(rq.x + 0.71 * rq.z, rq.y + 0.37 * rq.z - 0.29 * rq.x);
        float broad = texture2D(${texture}, slant * 0.027 + 0.21, 1.0).b, patchy = texture2D(${texture}, slant.yx * 0.093 + 0.63, 1.0).b;
        float iron = smoothstep(0.5, 0.64, broad + 0.3 * (patchy - 0.5)), lichen = smoothstep(0.55, 0.63, patchy + 0.35 * (face.w - 0.5));
        vec3 hue = mix(vec3(0.95, 0.985, 1.04), vec3(1.09, 0.98, 0.84), iron);
        hue *= mix(vec3(1.0), vec3(1.2, 1.21, 1.13), lichen * (0.55 + 0.45 * bw.y));
${rockBeds(texture, beds)}
        // the sky's side is bleached and dusty; what hangs over is darker and damp
        shade *= 1.0 + 0.14 * smoothstep(0.2, 0.9, vLN.y) - 0.16 * smoothstep(0.1, 0.8, -vLN.y);
        if (rFar < ${RUNS_REACH.toFixed(1)}) { // where rain runs down a steep face it leaves the stone dark
          float runs = texture2D(${texture}, vec2((rq.x + rq.z) * 0.19 + 0.5 * broad, rq.y * 0.021), 1.0).b;
          shade *= 1.0 - 0.3 * smoothstep(0.5, 0.62, runs) * (1.0 - smoothstep(0.35, 0.8, abs(vLN.y))) * (1.0 - smoothstep(${(RUNS_REACH * 0.5).toFixed(1)}, ${RUNS_REACH.toFixed(1)}, rFar));
        }
        diffuseColor.rgb *= hue * (shade * ${gain} * ${MEAN.toFixed(2)});
        if (${moss} > 0.0) { // cushions on tops and ledges, spreading over the faces turned from the sun (north is -z), and first of all in the cracks
          vec3 tint = vec3(1.0); // the vertex colour laid on after this: moss keeps its own
          #ifdef USE_COLOR
            tint = max(vColor.rgb, vec3(0.08));
          #endif
          float up = smoothstep(0.35, 0.9, vLN.y + 0.35 * gSlope.y), damp = max(up * 0.7, smoothstep(0.1, 0.8, -vLN.z) * (1.0 - up) * 0.8);
          float grows = 0.5 + 2.4 * (broad - 0.5) + 1.6 * (patchy - 0.5) + 0.9 * (0.5 - face.w);
          float cover = smoothstep(0.78 - 0.4 * damp, 0.94 - 0.4 * damp, grows) * (0.25 + 0.75 * damp) * smoothstep(0.04, 0.14, dot(tint, vec3(0.333))) * ${moss};
          vec3 green = mix(vec3(0.075, 0.12, 0.02), vec3(0.17, 0.18, 0.05), clamp(patchy * 1.6 - 0.3, 0.0, 1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, green * (0.5 + gH) / tint, cover);
          gSlope *= 1.0 - 0.6 * cover;
        }
      }`;

/**
 * Shader statements that light the face by its slopes (`gSlope`). They need no derivative of what was read from the tile, so nothing
 * glitters far off, and none of it need fade: the tile's smaller copies are already smooth.
 *
 * @param {string} strength A shader expression: the material's `bump`, ${BUMP} for slopes as steep as they are.
 * @returns {string} The statements, which change `normal`.
 */
export const rockRelief = strength => `/* glsl */
        {
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec3 risen = abs(det) * normal - (${strength} * ${(1 / BUMP).toFixed(4)}) * sign(det) * (dot(gSlope, dFdx(vL)) * r1 + dot(gSlope, dFdy(vL)) * r2);
          float l2 = dot(risen, risen);
          if (l2 > 1e-20) normal = risen * inversesqrt(l2); // never normalise a zero vector: one bad pixel becomes a black block after bloom
        }`;

/** Shader statements that add to the sky's `irradiance` the sun's light thrown back by the ground, which a face turned from the sun lives by. */
export const GROUND_BOUNCE = `/* glsl */
  #if NUM_DIR_LIGHTS > 0
  {
    vec3 upward = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
    irradiance += directionalLights[0].color * ${glslVec3(GROUND_LIGHT)} * max(dot(directionalLights[0].direction, upward), 0.0) * (0.5 - 0.5 * dot(normal, upward));
  }
  #endif`;
