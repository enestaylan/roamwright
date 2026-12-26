/**
 * Shader snippets that open a beast's pupils as it grows dark. A deep eye's iris is drawn in rings (geometry/animals/creature-iris.js), and the tag of each says
 * how dark it has to be for the pupil to reach it (geometry/bodies/eye-tags.js); so nothing is posed, and a slit by day is a wide round pupil by night.
 *
 * @level matter
 * @module
 */
import { glslFloat as f } from '../gpu/glsl-literal.js';
import { PUPIL_TAG } from '../../geometry/bodies/eye-tags.js';
import { EYE_TAG } from '../../geometry/animals/animal-skin.js';

const FROM = EYE_TAG + PUPIL_TAG.from,
  SLACK = 0.02, // of a tag, on either side of the band
  NEVER = 9, // what a point that is of no pupil carries, so far off that no triangle's middle comes near the band
  WIDEST = 0.92; // how far a night opens it: a rim of the iris is always left

/** The snippets, by the place of the shader they go in; the host declares `uNight`, 0 by day to 1 by night. */
export const eyeDark = {
  vertexDeclarations: '\nvarying float vPupil;',
  // the ball is as wet at every ring
  vertexAssign: `
        vPupil = ${f(NEVER)};
        if (aTag > ${f(FROM - SLACK)} && aTag < ${f(FROM + PUPIL_TAG.span + SLACK)}) { vPupil = (aTag - ${f(FROM)}) / ${f(PUPIL_TAG.span)}; vSk = ${f(EYE_TAG)}; }`,
  declarations: ' varying float vPupil;',
  color: `
      if (vPupil < 1.5) {
        float opened = ${f(WIDEST)} * smoothstep(0.05, 0.85, uNight), edge = fwidth(vPupil) + 1e-4;
        diffuseColor.rgb = mix(vec3(0.0015), diffuseColor.rgb, smoothstep(opened - edge, opened + edge, vPupil + edge));
      }`,
};
