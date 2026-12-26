/**
 * Depth of field, as a long lens has it in a scene's closer shot: the subject sharp, what stands behind softening the further it lies,
 * and what passes close before the lens soft too. A scene's shot names its focus each frame (focusOn); with none named this frame the
 * pass is skipped and costs nothing. The picture is gathered at half size, each pixel from a disk of samples as wide as its circle of
 * confusion, each sample counting only as far as its own circle reaches this pixel (so a sharp subject does not smear over the blurred
 * ground behind it); the final pass mixes that in by the circle.
 *
 * ```js
 * const lens = createDepthOfField();
 * lens.focusOn(4.5); // metres, each frame the shot asks for it
 * ```
 *
 * @level part
 * @need a lens that is sharp on one face and soft behind it
 * @module
 */

import * as THREE from 'three';
import { DOF_COC, QUAD_VS } from './post-shaders.js';

/**
 * How soft what lies far behind the subject gets: its circle of confusion, as a share of the picture's height (a long lens at an open
 * stop).
 */
const DOF_BLUR = 0.0045, // the circle of confusion far behind the subject, as a share of the picture's height (a 30-degree lens near f/2.8)
  DOF_MOST = 0.009, //     the widest circle, as a share of the picture's height (what passes close before the lens)
  TAPS = 16; //        samples in the gather's disk, laid out on a golden-angle spiral

const DOF_FS = `/* glsl */ uniform sampler2D tScene, tDepth; uniform vec4 uDof; uniform vec2 uNF, uPx; varying vec2 vUv;
  float viewDepth(vec2 uv){ return -uNF.x * uNF.y / ((uNF.y - uNF.x) * texture2D(tDepth, uv).x - uNF.y); }
  ${DOF_COC}
  void main(){
    float blurRadius = cocAt(viewDepth(vUv));
    vec3 sum = texture2D(tScene, vUv).rgb; float totalWeight = 1.0;
    for (int i = 1; i < ${TAPS}; i++) {
      float sampleFraction = float(i) / ${TAPS}.0, sampleAngle = float(i) * 2.39996;
      vec2 sampleOffset = vec2(cos(sampleAngle), sin(sampleAngle)) * sqrt(sampleFraction) * max(blurRadius, 0.5);
      vec2 uv = vUv + sampleOffset * uPx;
      float sampleRadius = cocAt(viewDepth(uv)), sampleDistance = length(sampleOffset);
      float sampleWeight = clamp(min(sampleRadius, blurRadius) - sampleDistance + 1.0, 0.0, 1.0);  // a sample counts as far as its own circle, and this one's, reach here
      sum += clamp(texture2D(tScene, uv).rgb, 0.0, 48.0) * sampleWeight; totalWeight += sampleWeight;
    }
    gl_FragColor = vec4(sum / totalWeight, 1.0);
  }`;
/**
 * The pass that softens what lies before and behind the subject of a shot, for `createPostProcessing`.
 *
 * @param {object} [options]
 * @param {number} [options.rackRate=5.5] How fast the focus moves to a new subject, a second.
 * @returns {object} `dof` holds the pass's target and material; `focusOn(metres, frame, options)` names the distance that is sharp
 *   this frame. Where nobody names one, the pass costs nothing.
 */
export function createDepthOfField({ rackRate = 5.5 } = {}) {
  const dof = {
    target: null,
    material: new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      vertexShader: QUAD_VS,
      fragmentShader: DOF_FS,
      uniforms: {
        tScene: { value: null },
        tDepth: { value: null },
        uDof: { value: new THREE.Vector4() },
        uNF: { value: new THREE.Vector2() },
        uPx: { value: new THREE.Vector2() },
      },
    }),
    focus: 0, // metres to what the lens is focused on, while a shot names one
    targetFocus: 0,
    strength: 1,
    named: -1, // the frame it was last named on
    weight: 0, // eased in and out, so the background softens as the shot settles
  };
  // The shot's focus for this frame: racks smoothly across conversational focus shifts and snaps immediately on camera cuts.
  function focusOn(metres, frame, options) {
    const inactive = dof.named < 0 || frame - dof.named > 2 || dof.focus <= 0,
      snap = Boolean(options?.snap) || inactive,
      dt = options?.dt ?? 1 / 60;
    dof.targetFocus = metres;
    dof.strength = options?.strength ?? 1;
    dof.focus = snap ? metres : dof.focus + (metres - dof.focus) * Math.min(1, Math.max(0, dt) * rackRate);
    dof.named = frame;
  }

  return { dof, focusOn };
}

export { DOF_BLUR, DOF_MOST };
