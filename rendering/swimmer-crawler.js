import * as THREE from 'three';
import { geometryOf } from '../geometry/builder.js';
import { fishBody, fishJoints } from '../geometry/fish-body.js';
import { scorpionBody, scorpionLayout } from '../geometry/scorpion.js';
import { scorpionGait } from '../motion/scorpion-gait.js';
import { createJointedFigure } from './jointed-figure.js';

function skins(joints, form, body, material, prepared) {
  const low = new THREE.SkinnedMesh(geometryOf(prepared?.[0] ?? body(form, true)), material);
  const figure = createJointedFigure({
    joints,
    geometry: geometryOf(prepared?.[1] ?? body(form, false)),
    material,
    scale: form.length,
    others: [low],
  });
  low.visible = false;
  return { ...figure, hi: figure.mesh, lo: low };
}

/** Bind prepared far/near fish skins, or build both from the form. Length is in metres. */
export function createFishFigure(form, material, prepared) {
  const figure = skins(fishJoints(), form, fishBody, material, prepared);
  const { jaw, ...spine } = figure.bones;
  const rig = { spine: Object.values(spine), jaw, phase: 0, gape: 0 };
  return { ...figure, rig };
}

/** Bind the scorpion's two skin details to the same skeleton and planted-leg controller. */
export function createScorpionFigure(form, material, prepared) {
  const layout = scorpionLayout(form);
  const figure = skins(layout.joints, form, scorpionBody, material, prepared);
  return { ...figure, step: scorpionGait(layout, figure.bones) };
}
