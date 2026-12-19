/**
 * A person's skeleton and the figure put together on it (createFigureAssembler): the bones every figure is skinned to
 * (motion/figure-bones.js), the near and far meshes of its body (geometry/figure-body.js) bound to them, the grips of its hands,
 * and the mount it rides.
 * @module
 */
import * as THREE from 'three';
import { FIGURE_HOLDS } from '../geometry/figure-gear.js';
import { handGirth } from '../geometry/figure-limbs.js';
import { BOW, TIP_BACK, bowGrip } from '../geometry/figure-bow.js';
import { HAND_JOINTS, bendingHands } from '../motion/figure-fingers.js';
import { hangFingers, newGrip } from '../motion/figure-grip.js';
import { fitPosedBounds } from './posed-bounds.js';
import {
  ANKLE,
  ARM_L,
  ARM_R,
  BALL,
  BELT,
  BROW_L,
  BROW_R,
  CAPE_L,
  CAPE_R,
  CHEST,
  CHEST_AT,
  CLOAK,
  CLOAK_LOW,
  EYE_L,
  EYE_R,
  FOOT_L,
  FOOT_R,
  FOREARM,
  FORE_L,
  FORE_R,
  GRIP,
  HAIR,
  HAND_L,
  HAND_R,
  HEAD,
  HIPS,
  ITEM_L,
  ITEM_R,
  JAW,
  LEG_L,
  LEG_R,
  LIDS,
  MOUTH_L,
  MOUTH_R,
  OPEN_L,
  OPEN_R,
  PELVIS,
  ROOT,
  SHANK,
  SHIN_L,
  SHIN_R,
  SHOULDERS,
  STOWED,
  STRING_DOWN,
  STRING_UP,
  THIGH,
  TOE_L,
  TOE_R,
  UPPER_ARM,
} from '../motion/figure-bones.js';
import { hangFolds, poseFolds } from '../motion/figure-folds.js';
import { skinAboutMesh } from './skin-about-mesh.js';
import { WOUNDS } from './figure-wounds.js';

// The near mesh may come later than the far one: until it does, it has no skin of its own (NO_SKIN) and stays hidden.
// Where each joint is, in figure units (a figure of full size stands 1.8 m): the neck, the cloak's hang, the belt (the arms'
// joints are figure-bones.js's).
const NECK = 1.53,
  CLOAK_AT = [0, 1.47, -0.03],
  CLOAK_SEAT = [0, 0.95, -0.12], // the lower cape's hinge: where the cape falls onto the seat, behind it
  BELT_AT = 1.03,
  JAW_AT = [1.655, -0.005], // the jaw's hinge: height and depth
  NAPE = [1.5, -0.07], // where hanging hair swings from: height and depth
  CHILD_HEAD = 1.22; // how much larger a child's head is than an adult's on a body of the same height (a look's `child`)
/** Metres a figure of full size (`h: 1`) stands: its crown over the ground its soles stand on. The body's own units are these
 * metres (a bone 1.53 up stands 1.53 m), so whatever a figure draws, sits on or rides is solved in them; a look's `h` scales
 * the whole figure from here. */
const FIGURE_HEIGHT = 1.8,
  // how much higher a rider's crown is than the same figure's standing: the saddle (1.53 m) and the hips' rise above a seat
  // (0.092 m), less their standing height (0.93 m), with the riding lean
  RIDER = 0.675,
  HIDDEN = 0.001; // the scale of a bone whose part is not shown: too small to see, never zero
// The middle of an archer's grip on the bow, from the bone of what the bow hand holds (figure-bow.js).
function bowGripOf(sx, hold) {
  const grip = bowGrip(sx, hold.r);
  return [grip[0] + sx, grip[1] - (SHOULDERS - UPPER_ARM - FOREARM - GRIP), grip[2]];
}
const Y_AXIS = new THREE.Vector3(0, 1, 0),
  _aim = new THREE.Vector3();
// The bones, joined as a body is, with the near figure's eyes, brows and lids where its head put them. `hold`: how what
// the figure carries is held (a row of the holds), if anything; `bends`: which of its hands have fingers that bend
// (bendingHands), whose bones follow the body's own; `joints`: their fingers' bones (handOf).
function skeleton(near, hold, bends, joints) {
  const bone = [];
  for (let i = 0; i < bends.bones; i++) bone.push(new THREE.Bone());
  // the chest turns on the hips at the small of the back, and carries the head, the arms and the cloak; the hips carry the belt
  bone[PELVIS].position.set(0, HIPS, 0);
  bone[CHEST].position.set(0, CHEST_AT, 0);
  bone[HEAD].position.set(0, NECK - CHEST_AT, 0);
  bone[ARM_L].position.set(-near.sx, SHOULDERS - CHEST_AT, 0);
  bone[FORE_L].position.set(0, -UPPER_ARM, 0);
  bone[ARM_R].position.set(near.sx, SHOULDERS - CHEST_AT, 0);
  bone[CAPE_L].position.set(-near.sx, SHOULDERS - CHEST_AT, 0);
  bone[CAPE_R].position.set(near.sx, SHOULDERS - CHEST_AT, 0);
  bone[FORE_R].position.set(0, -UPPER_ARM, 0);
  bone[LEG_L].position.set(-near.lx, HIPS, 0);
  bone[SHIN_L].position.set(0, -THIGH, 0);
  bone[LEG_R].position.set(near.lx, HIPS, 0);
  bone[SHIN_R].position.set(0, -THIGH, 0);
  for (const [foot, toes] of [
    [FOOT_L, TOE_L],
    [FOOT_R, TOE_R],
  ]) {
    bone[foot].position.set(0, -SHANK, 0);
    bone[toes].position.set(0, -ANKLE, BALL); // on the ground under the ball of the foot, where the foot rolls up onto its toes
    bone[foot].add(bone[toes]);
  }
  bone[CLOAK].position.set(CLOAK_AT[0], CLOAK_AT[1] - CHEST_AT, CLOAK_AT[2]);
  bone[CLOAK_LOW].position.set(CLOAK_SEAT[0] - CLOAK_AT[0], CLOAK_SEAT[1] - CLOAK_AT[1], CLOAK_SEAT[2] - CLOAK_AT[2]);
  bone[LIDS].position.set(0, near.eyeP[1] - NECK, near.eyeP[2]);
  bone[JAW].position.set(0, JAW_AT[0] - NECK, JAW_AT[1]);
  bone[HAND_L].position.set(0, -FOREARM, 0);
  bone[HAND_R].position.set(0, -FOREARM, 0);
  bone[ITEM_R].position.set(0, -GRIP, 0);
  bone[ITEM_L].position.set(0, -GRIP, 0);
  bone[BELT].position.set(0, BELT_AT - HIPS, 0);
  bone[HAIR].position.set(0, NAPE[0] - CHEST_AT, NAPE[1]);
  bone[BROW_L].position.set(-near.browP[0], near.browP[1] - NECK, near.browP[2]);
  bone[BROW_R].position.set(near.browP[0], near.browP[1] - NECK, near.browP[2]);
  bone[EYE_L].position.set(-near.eyeP[0], near.eyeP[1] - NECK, near.eyeP[2]);
  bone[EYE_R].position.set(near.eyeP[0], near.eyeP[1] - NECK, near.eyeP[2]);
  // the legs hang from the root, not from the hips: the hips' turn and list move the legs' joints (motion/biped-leg.js)
  // without turning the legs, which are solved from joint to planted sole
  bone[ROOT].add(bone[PELVIS], bone[CHEST], bone[LEG_L], bone[LEG_R]);
  bone[PELVIS].add(bone[BELT]);
  bone[CHEST].add(bone[HEAD], bone[ARM_L], bone[ARM_R], bone[CLOAK], bone[CAPE_L], bone[CAPE_R], bone[HAIR]);
  bone[HEAD].add(bone[LIDS], bone[JAW], bone[BROW_L], bone[BROW_R], bone[MOUTH_L], bone[MOUTH_R], bone[EYE_L], bone[EYE_R]);
  bone[CLOAK].add(bone[CLOAK_LOW]);
  bone[ARM_L].add(bone[FORE_L]);
  bone[ARM_R].add(bone[FORE_R]);
  bone[LEG_L].add(bone[SHIN_L]);
  bone[LEG_R].add(bone[SHIN_R]);
  bone[SHIN_L].add(bone[FOOT_L]);
  bone[SHIN_R].add(bone[FOOT_R]);
  bone[FORE_L].add(bone[HAND_L]);
  bone[FORE_R].add(bone[HAND_R]);
  bone[HAND_R].add(bone[ITEM_R], bone[OPEN_R]);
  bone[HAND_L].add(bone[ITEM_L], bone[OPEN_L]);
  bone[BELT].add(bone[STOWED]);
  if (hold && hold.stow === 'back') {
    // what is slung across the back goes with the chest, not with the hips under it
    bone[STOWED].position.set(0, BELT_AT - CHEST_AT, 0);
    bone[CHEST].add(bone[STOWED]);
  }
  bone[ITEM_L].add(bone[STRING_UP], bone[STRING_DOWN]);
  if (hold && hold.bow) {
    // an archer: each half of the string hangs at a tip of the stave and runs to the string's middle, and the arrow (on the
    // bone of what a right hand would hold) is nocked there, in the bow hand's keeping
    const [x, y, z] = bowGripOf(near.sx, hold);
    bone[STRING_UP].position.set(x, y + TIP_BACK, z + BOW.half);
    bone[STRING_UP].quaternion.setFromUnitVectors(Y_AXIS, _aim.set(0, 0, -1));
    bone[STRING_DOWN].position.set(x, y + TIP_BACK, z - BOW.half);
    bone[STRING_DOWN].quaternion.setFromUnitVectors(Y_AXIS, _aim.set(0, 0, 1));
    bone[ITEM_R].position.set(x, y + TIP_BACK, z);
    bone[ITEM_L].add(bone[ITEM_R]);
  }
  if (bends.right >= 0) hangFingers(bone, HAND_R, bends.right, 1, joints);
  if (bends.left >= 0) hangFingers(bone, HAND_L, bends.left, -1, joints);
  return bone;
}
const ANY_POSE = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 2.4); // a figure's bounds, centre and radius, whatever its pose
/** The near mesh's geometry until its body has come: no skin of its own, so that it draws nothing. */
const NO_SKIN = new THREE.BufferGeometry();
// Two meshes on one skeleton: the full figure up close (near), and a version of about a sixth of the triangles from a distance
// (far). Returns the figure: its group, its meshes, the bones an actor moves and what it holds and wears. `near` may be null:
// the far body then sets the bones, which both bodies place alike.
function assembleFigure(own, L, kind, far, near) {
  const { sx, lx, robe } = far,
    hold = own.holds[L.item] || null,
    joints = own.fingerJoints?.(L) ?? HAND_JOINTS;
  const material = typeof own.material === 'function' ? own.material() : own.material,
    g = new THREE.Group(),
    mesh = new THREE.SkinnedMesh(near ? near.geo : NO_SKIN, material),
    farMesh = new THREE.SkinnedMesh(far.geo, material),
    bends = bendingHands(L, hold, joints),
    bone = skeleton(far, hold, bends, joints),
    folds = L.limbFolds ? hangFolds(bone, L.limbFolds, THREE.Bone) : null;
  mesh.add(bone[ROOT]);
  bone[ROOT].updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bone);
  mesh.bind(skel);
  farMesh.bind(skel, mesh.bindMatrix);
  skinAboutMesh(skel, mesh, [farMesh]); // exact far from the origin: both bodies stand where the near one does
  if (folds) poseFolds(folds);
  bone[LIDS].rotation.x = -far.lidA;
  if (hold && hold.stow) {
    bone[ITEM_R].scale.setScalar(HIDDEN);
    bone[ITEM_L].scale.setScalar(HIDDEN);
  }
  const hands = handGirth(L.w || 1),
    kept = hold && hold.r && !hold.stow ? hold.r : 0, // the radius of what a hand holds for good, which it is closed on from the start
    // the grips of the hands whose fingers bend (motion/figure-grip.js): open, but for a hand that holds something for good
    gripR = bends.right >= 0 ? newGrip(bone, bends.right, 1, joints, hands, hold && hold.left ? 0 : kept) : null,
    gripL = bends.left >= 0 ? newGrip(bone, bends.left, -1, joints, hands, hold?.left || hold?.both ? kept : 0) : null;
  if (L.handless) {
    // arms that end at the wrist
    bone[HAND_L].scale.setScalar(HIDDEN);
    bone[HAND_R].scale.setScalar(HIDDEN);
  } else
    for (const [hand, item] of [
      [HAND_L, ITEM_L],
      [HAND_R, ITEM_R],
    ]) {
      bone[hand].scale.setScalar(hands);
      bone[item].scale.multiplyScalar(1 / hands); // what is held keeps its own size in a larger hand
    }
  const wear = new THREE.Vector4(0, 0, 0, 0),
    wounds = new Float32Array(4 * WOUNDS), // where the figure was struck (rendering/figure-wounds.js)
    burn = new THREE.Vector4(0, 0, 0, 0), // the tint what it holds takes while it burns (rendering/blade-burn.js)
    applyActorWear = (renderer, passScene, _camera, _geometry, material) => {
      const state = material?.userData;
      if (passScene?.overrideMaterial || !state?.uActorWear) return;
      state.uActorWear.value.copy(wear);
      if (state.uActorWounds) state.uActorWounds.value.set(wounds);
      if (state.uActorBurn) state.uActorBurn.value.copy(burn);
      // The material is every figure's, and Three.js uploads a material's uniforms only when a draw changes program or
      // material, so a figure drawn after another would keep the other's wear. The program is let go of instead, never made
      // current here: the figure's draw is then a first use, at which Three.js uploads the camera, the lights and every
      // uniform, this wear among them. A program this hook made current itself looked current to Three.js, which then skipped
      // the camera: the figures were drawn with the lens and the place of an earlier shot, small and astray or out of sight,
      // while their shadows and labels stood right.
      renderer.state.useProgram(null);
    };
  for (const m of [mesh, farMesh]) {
    m.castShadow = true;
    m.receiveShadow = true;
    // bounds fitted to the pose each frame (posed-bounds.js), so a body beside or behind the camera is not drawn; any pose's
    // sphere until the body can be measured
    fitPosedBounds(m, { fallback: ANY_POSE });
    m.layers.set(1);
    m.onBeforeRender = applyActorWear;
    g.add(m);
  }
  // A child's head: larger for the body, about the neck. The head's scale is the pose's every frame (motion/figure-head.js,
  // `headSize`); the hair that hangs from the nape is scaled with it here, after binding, and moved to where the larger head's
  // nape is.
  const headSize = L.child ? CHILD_HEAD : 1;
  if (headSize !== 1) {
    bone[HAIR].position.set(0, NECK - CHEST_AT + headSize * (NAPE[0] - NECK), headSize * NAPE[1]);
    bone[HAIR].scale.setScalar(headSize);
  }
  mesh.visible = !!near;
  farMesh.visible = !near;
  const draped = L.cloak || L.hood || L.garb === 'fur', // a cloak's sides, or a mantle's, hang on bones of their own beside the arms
    tall = L.h || 1,
    wide = tall * (L.slim || 1); // a slender people are taller for their breadth
  g.scale.set(wide, tall, wide);
  // a rider: the mount hangs under the figure, unscaled by the rider's height; whoever moves the figure keeps it on the ground
  const mount = L.horse && own.mount ? own.mount(L, far) : null;
  if (mount) {
    mount.mesh.scale.setScalar(1 / (L.h || 1));
    mount.mesh.layers.set(1);
    g.add(mount.mesh);
  }
  return {
    group: g,
    hi: mesh,
    lo: farMesh,
    wear,
    wounds,
    burn,
    folds,
    mount,
    armL: bone[ARM_L],
    armR: bone[ARM_R],
    foreL: bone[FORE_L],
    foreR: bone[FORE_R],
    legL: bone[LEG_L],
    legR: bone[LEG_R],
    shinL: bone[SHIN_L],
    shinR: bone[SHIN_R],
    footL: bone[FOOT_L],
    footR: bone[FOOT_R],
    toesL: bone[TOE_L],
    toesR: bone[TOE_R],
    robe,
    armClear: far.clear || 0, // how far out its arms hang at rest to clear a robe (figure-clothes.js)
    sheaths: far.sheaths || null, // where a blade it wears lies put away, which it draws along its length
    cloak: L.cloak ? bone[CLOAK] : null,
    cloakLow: L.cloak ? bone[CLOAK_LOW] : null,
    capeL: draped ? bone[CAPE_L] : null,
    capeR: draped ? bone[CAPE_R] : null,
    head: bone[HEAD],
    headSize,
    root: bone[ROOT],
    pelvis: bone[PELVIS],
    chest: bone[CHEST],
    sx,
    lx,
    height: FIGURE_HEIGHT * (L.h || 1) + (mount ? RIDER : 0),
    kind,
    lid: far.lidA ? bone[LIDS] : null,
    lidA: far.lidA,
    jaw: bone[JAW],
    handL: bone[HAND_L],
    handR: bone[HAND_R],
    itemR: bone[ITEM_R],
    itemL: bone[ITEM_L],
    openR: bone[OPEN_R], // the open fingers of a hand whose weapon is put away, which show while it is
    openL: bone[OPEN_L],
    itemSize: 1 / hands, //   an item's scale in its hand, drawn
    gripR,
    gripL,
    worn: bone[BELT],
    sheath: bone[STOWED],
    hold,
    hair: far.hs,
    hairBone: far.hs ? bone[HAIR] : null, // what of their hair hangs below the nape swings on it,
    bow: hold && hold.bow ? { grip: new THREE.Vector3(...bowGripOf(far.sx, hold)), up: bone[STRING_UP], down: bone[STRING_DOWN] } : null, // an archer's
    gearSwings: L.item === 'satchel' || !!(hold && !hold.bare && (hold.stow === 'hip' || hold.stow === 'belt')), // and what hangs at the belt on the belt's
    nearBuilt: !!near,
    face: far.lidA
      ? {
          brow: [bone[BROW_L], bone[BROW_R]],
          corner: [bone[MOUTH_L], bone[MOUTH_R]],
          eye: [bone[EYE_L], bone[EYE_R]],
          browY: far.browP[1] - NECK,
          browX: far.browP[0],
          browZ: far.browP[2],
        }
      : null,
  };
}

/**
 * A figure assembler: puts a person's figure together from the bodies a figure builder made of their look (createFigureBuilder's
 * buildBody, its `parts` made into a BufferGeometry `geo`): two skinned meshes on one skeleton, the near one up close and the far
 * one, of about a sixth of the triangles, from a distance, with the grips of the hands whose fingers bend and the mount it
 * rides. The meshes are drawn on layer 1, and the figure's `wear` (a Vector4), its `wounds` and the tint of what it holds
 * (`burn`) are handed to the material's `uActorWear`, `uActorWounds` and `uActorBurn` uniforms,
 * if it has one, before each is drawn.
 * @param {object} options
 * @param {THREE.Material|function(): THREE.Material} options.material - The skinned material both meshes are drawn with, or
 *   what gives it when a figure is first put together (for a page whose materials are made after its modules load).
 * @param {Object<string, object>} [options.holds=FIGURE_HOLDS] - How each kind of thing is carried: the figure builder's kit's.
 * @param {function(object): ?number[]} [options.fingerJoints] - The lengths of a look's finger bones: the builder's kit's.
 * @param {function(object, object): ?{mesh: THREE.Object3D}} [options.mount] - Builds the mount of a look that rides
 *   (`horse`), from the look and its far body; its mesh is hung under the figure.
 * @returns {{assembleFigure: function(object, string, object, ?object): object}} assembleFigure(look, kind, far, near): the
 *   figure, its group, meshes, bones, grips and mount; `near` may be null until the near body has come.
 */
function createFigureAssembler({ material, holds = FIGURE_HOLDS, fingerJoints, mount } = {}) {
  const own = { material, holds, fingerJoints, mount };
  return { assembleFigure: (L, kind, far, near) => assembleFigure(own, L, kind, far, near) };
}

export { FIGURE_HEIGHT, NO_SKIN, RIDER, createFigureAssembler };
