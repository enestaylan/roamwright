/**
 * What a figure's surface adds to a world's surface material (surface-material.js): the cloth, hair, coat and skin pattern of
 * a dressed body, or a near person's own flesh and hair, as the pieces of shader text each stage takes.
 *
 * @level part
 * @module
 */

import * as THREE from 'three';
import { withCoat } from './coat-hairs.js';
import { coatMarks } from './coat-marks.js';
import { eyeDark } from './eye-dark.js';
import { HELD_ASSIGN, HELD_VARYING, figureStateUniforms } from './figure-wounds.js';
import { hideStages } from './creature-hide.js';
import { figureWear, garmentShader } from './garment-material.js';
import { hairShader } from './hair-strands.js';
import { HAIR_LOCKS, HAIR_LOCKS_FINE, LOCKS_UNTOLD } from './living-surface.js';
import { personSkin } from './person-skin.js';
import { personStrands } from './person-strands.js';
import { skinPatternShader } from './skin-pattern.js';

// a person's uniforms set as each head is drawn (figure-near-skins.js)
const SET_BY_HEAD = ['uBroader', 'uPixel', 'uFaceMarks', 'uFacePaint', 'uIris', 'uSkull', 'uJaw'];

/** Shader text after one of three.js's own includes, which stays. */
const after = (fragment, include, text) => fragment.replace(`#include <${include}>`, `#include <${include}>\n${text}`);

// A near person's own flesh and hair have stages of their own in place of a garment's, and no texture of the world's.
function personStages(person) {
  return {
    textured: false,
    uniforms: person.uniforms,
    vertexDeclarations: person.vertexDeclarations,
    vertexAssign: person.vertexAssign,
    declarations: person.declarations,
    color: '',
    normal: () => person.normal,
    emissive: '',
    finish(fragment) {
      const colored = after(fragment, 'color_fragment', person.color);
      const rough = after(colored, 'roughnessmap_fragment', person.roughness);
      return after(after(rough, 'lights_physical_pars_fragment', person.lights), 'aomap_fragment', person.closed);
    },
  };
}

// A crowd's figures carry their tags in whole steps (`tagSteps`) and go without what only a figure drawn as itself shows:
// strands of hair, a pattern on the skin, pupils that open in the dark, wounds and a held item alight.
function dressedStages({ garment, hair, skinPat, tagSteps, folds }) {
  const own = !tagSteps;
  const lie = own ? hair.lie : '';
  return {
    textured: true,
    uniforms: { uFolds: { value: folds } },
    vertexDeclarations:
      '\nattribute float aTag; varying float vSk;' +
      (own
        ? skinPat.vertexDeclarations + eyeDark.vertexDeclarations + hair.vertexDeclarations + coatMarks.vertexDeclarations + HELD_VARYING
        : ' varying float vShort;'),
    vertexAssign: own
      ? skinPat.vertexAssign + eyeDark.vertexAssign + hair.vertexAssign + coatMarks.vertexAssign + HELD_ASSIGN
      : ` vSk = aTag / ${tagSteps.toFixed(1)}; ${LOCKS_UNTOLD}`,
    declarations:
      ' varying float vSk;' +
      (own ? skinPat.declarations + eyeDark.declarations : ' varying float vShort;') +
      garment.declarations +
      hair.declarations +
      (own ? coatMarks.declarations : ''),
    color: garment.color + (own ? hair.strands + eyeDark.color : ''),
    normal: relief => `/* glsl */
        ${garment.normal}${relief && '\n' + relief}
        ${lie}`,
    emissive: '\n' + garment.emissive,
    vertex: vertex =>
      own
        ? vertex.replace('#include <shadowmap_vertex>', `${hair.vertexShadow}\n#include <shadowmap_vertex>\n${hair.vertexShadowed}`)
        : vertex,
    finish(fragment) {
      const patterned = own ? coatMarks.colour(after(fragment, 'color_fragment', skinPat.color)) : fragment;
      const lit = own ? after(patterned, 'lights_physical_fragment', hair.skim) : patterned;
      return after(
        lit.replace(
          '#include <roughnessmap_fragment>',
          `/* glsl */
#include <roughnessmap_fragment>
        ${garment.roughness}
        ${own ? hair.sheen : ''}
        ${own ? skinPat.roughness : ''}`,
        ),
        'metalnessmap_fragment',
        garment.metalness,
      );
    },
  };
}

/**
 * Creates the maker of figures' stages for one world's looks.
 *
 * @param {object} config
 * @param {string} config.scale GLSL expression of the texture's scale.
 * @param {number} config.threads Woven thread count per texture tile.
 * @param {object} [config.wear] Per-actor wear tints (`garmentShader`).
 * @param {object} [config.hairLook] Hair strand options (`hairShader`).
 * @param {object} [config.skinPattern] Skin pattern options (`skinPatternShader`).
 * @returns {(o: object) => object | null} From a surface's options (`skin`, `person` with the `gloss` of their hair or how many are `freckled`, `hide` with its `motion`, `tagSteps`, `folds`), the figure's
 *   shader text by stage, its `uniforms`, those of them `handed` on in the material's `userData`, and `finish`, which sets
 *   its colour, roughness and light into the fragment shader; null for a surface that is no figure's.
 */
export function createFigureStages({ scale, threads, wear, hairLook, skinPattern }) {
  const hair = withCoat(hairShader(hairLook));
  const skinPat = skinPatternShader(skinPattern);

  function stagesOf({ person, gloss, freckled, tagSteps, folds }) {
    if (person === 'flesh') return personStages(personSkin({ wear: figureWear(wear, '(gKind > 1.5 ? 2.0 : 1.0)'), freckled }));
    if (person === 'strands') return personStages(personStrands({ wear: figureWear(wear), gloss }));
    const garment = garmentShader({
      scale,
      threads,
      smoothness: hair.smoothOf('vSk'),
      facing: 'vLN',
      wear,
      patternMask: tagSteps ? '0.0' : 'vPat',
      itemTint: !tagSteps,
      wounds: !tagSteps,
      living: tagSteps ? HAIR_LOCKS : HAIR_LOCKS_FINE,
    });
    return dressedStages({ garment, hair, skinPat, tagSteps, folds: folds[0] });
  }

  return function figureStages(o) {
    if (!o.skin) return null;
    if (o.hide) return hideStages(o.motion);
    const stages = stagesOf(o);
    const uActorWear = { value: new THREE.Vector4(0, 0, 0, 0) };
    const handed = { uActorWear, ...(o.tagSteps ? null : figureStateUniforms()) }; // with its wear (figure-skeleton.js)
    const uniforms = { ...stages.uniforms, uCrumple: { value: o.folds[1] }, ...handed };
    for (const name of SET_BY_HEAD) if (stages.uniforms[name]) handed[name] = stages.uniforms[name];
    return { ...stages, uniforms, handed };
  };
}
