/**
 * A person's skeleton and the figure put together on it (createFigureAssembler): the bones every figure is skinned to
 * (geometry/bodies/figure-bones.js), the near and far meshes of its body (geometry/people/figure-body.js) bound to them, the grips of its hands,
 * and the mount it rides.
 *
 * ```js
 * const { assembleFigure } = createFigureAssembler({ material });
 * const look = { h: 1, c1: 0x4a3626, c2: 0x8a6a4a };
 * const [far, near] = [1, 0].map(detail => buildBody(look, 7, detail)).map(body => ({ ...body, geo: geometryOf(body.parts) }));
 * const figure = assembleFigure(look, 'human', far, near);
 * scene.add(figure.group);
 * ```
 *
 * @level whole
 * @need a body on a skeleton that can walk, ride and fight
 * @module
 */
import * as THREE from 'three';
import { toolCarried } from '../../geometry/people/figure-gear.js';
import { handSizeOf } from '../../geometry/people/figure-limbs.js';
import { headSizeOf } from '../../geometry/people/head-traits.js';
import { ofPeople } from '../../geometry/people/people-look.js';
import { BOW, TIP_BACK, bowGrip } from '../../geometry/people/figure-bow.js';
import { headOffset, proportionsOf } from '../../geometry/people/body-proportions.js';
import { bendingHands, handOf } from '../../motion/people/figure-fingers.js';
import { hangFingers, newGrip } from '../../motion/people/figure-grip.js';
import { fitPosedBounds } from '../bodies/posed-bounds.js';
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
  HEAD_JOINT,
  HIPS,
  ITEM_L,
  ITEM_R,
  JAW,
  LEG_L,
  LEG_R,
  LIDS,
  MOUTH_L,
  MOUTH_R,
  NAPE,
  NECK,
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
  ARM_BONES,
  THIGH,
  TOE_L,
  TOE_R,
  UPPER_ARM,
  FIGURE_HEIGHT,
  RIDER,
} from '../../geometry/bodies/figure-bones.js';
import { FollowingBone, armOut } from '../../motion/bodies/arm-follow.js';
import { NeckBone } from '../../motion/bodies/neck-turn.js';
import { hangFolds, poseFolds } from '../../motion/people/figure-folds.js';
import { isRightHanded } from '../../geometry/people/handedness.js';
import { HABITS } from '../../motion/people/crowd-idle.js';
import { figureBody, habitsClear } from '../../motion/crowds/habits-clear.js';
import { spreadHandTurn } from './forearm-turn.js';
import { skinAboutMesh } from '../../motion/bodies/skin-about-mesh.js';
import { createIrisMoods } from '../../motion/people/iris-moods.js';
import { WOUNDS } from '../materials/figure-wounds.js';
import { NO_SKIN, giveNearSkins, hangHeadSkins } from './figure-near-skins.js';

// The near mesh may come later than the far one: until it does, it has no skin of its own (NO_SKIN) and stays hidden.
// Where each joint is, in figure units (a figure of full size stands 1.8 m): the neck, the cloak's hang, the belt (the arms'
// joints are figure-bones.js's).
const CLOAK_AT = [0, 1.47, -0.03],
  CLOAK_SEAT = [0, 0.95, -0.12], // the lower cape's hinge: where the cape falls onto the seat, behind it
  BELT_AT = 1.03,
  KNOWN_FELT = 0.5, // of the plain face's movements for a feeling, how much a known person's makes (motion/people/figure-head.js)
  JAW_AT = [1.655, -0.005]; // the jaw's hinge: height and depth
const HIDDEN = 0.001; // the scale of a bone whose part is not shown: too small to see, never zero
// The middle of an archer's grip on the bow, from the bone of what the bow hand holds (figure-bow.js).
function bowGripOf(sx, hold) {
  const grip = bowGrip(sx, hold.r);
  return [grip[0] + sx, grip[1] - (SHOULDERS - UPPER_ARM - FOREARM - GRIP), grip[2]];
}
const Y_AXIS = new THREE.Vector3(0, 1, 0),
  _aim = new THREE.Vector3();
// The bones, joined as a body is, with the near figure's eyes, brows and lids where its head put them. `hold`: how what
// the figure carries is held (a row of the holds), if anything; `bends`: which of its hands have fingers that bend
// (bendingHands), whose bones follow the body's own; `hand`: which hands they are (handOf).
function skeleton(near, hold, bends, hand) {
  const bone = [];
  for (let i = 0; i < bends.bones; i++) bone.push(i === NECK ? new NeckBone(bone[HEAD]) : new THREE.Bone());
  // the chest turns on the hips at the small of the back, and carries the head, the arms and the cloak; the hips carry the belt
  bone[PELVIS].position.set(0, HIPS, 0);
  bone[CHEST].position.set(0, CHEST_AT, 0);
  bone[HEAD].position.set(0, HEAD_JOINT[1] - CHEST_AT, HEAD_JOINT[2]);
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
  bone[LIDS].position.set(0, near.eyeP[1] - HEAD_JOINT[1], near.eyeP[2] - HEAD_JOINT[2]);
  bone[JAW].position.set(0, JAW_AT[0] - HEAD_JOINT[1], JAW_AT[1] - HEAD_JOINT[2]);
  bone[HAND_L].position.set(0, -FOREARM, 0);
  bone[HAND_R].position.set(0, -FOREARM, 0);
  bone[ITEM_R].position.set(0, -GRIP, 0);
  bone[ITEM_L].position.set(0, -GRIP, 0);
  bone[BELT].position.set(0, BELT_AT - HIPS, 0);
  bone[HAIR].position.set(0, NAPE[0] - CHEST_AT, NAPE[1]);
  bone[BROW_L].position.set(-near.browP[0], near.browP[1] - HEAD_JOINT[1], near.browP[2] - HEAD_JOINT[2]);
  bone[BROW_R].position.set(near.browP[0], near.browP[1] - HEAD_JOINT[1], near.browP[2] - HEAD_JOINT[2]);
  bone[EYE_L].position.set(-near.eyeP[0], near.eyeP[1] - HEAD_JOINT[1], near.eyeP[2] - HEAD_JOINT[2]);
  bone[EYE_R].position.set(near.eyeP[0], near.eyeP[1] - HEAD_JOINT[1], near.eyeP[2] - HEAD_JOINT[2]);
  // the legs hang from the root, not from the hips: the hips' turn and list move the legs' joints (motion/walking/biped-leg.js)
  // without turning the legs, which are solved from joint to planted sole
  bone[ROOT].add(bone[PELVIS], bone[CHEST], bone[LEG_L], bone[LEG_R]);
  bone[PELVIS].add(bone[BELT]);
  bone[CHEST].add(bone[HEAD], bone[NECK], bone[ARM_L], bone[ARM_R], bone[CLOAK], bone[CAPE_L], bone[CAPE_R], bone[HAIR]);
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
  if (bends.right >= 0) hangFingers(bone, HAND_R, bends.right, 1, hand);
  if (bends.left >= 0) hangFingers(bone, HAND_L, bends.left, -1, hand);
  if (near.moreArms) hangArms(bone, near.moreArms, bends);
  return bone;
}
// The bones of further arms (geometry/people/more-arms.js), each following the first arm of the other side; a finger that has none there to follow
// goes with the one it is a copy of.
function hangArms(bone, { from, each, at }, bends) {
  at.forEach(([x, y], place) => {
    const left = place % 2 === 0,
      other = left ? [ARM_R, FORE_R, HAND_R] : [ARM_L, FORE_L, HAND_L],
      own = left ? bends.left : bends.right,
      across = left ? bends.right : bends.left,
      shoulder = new THREE.Object3D(), // holds the arm out from the body, once the skin is bound
      made = other.map(first => new FollowingBone(bone[first]));
    shoulder.position.set(x, y - CHEST_AT, 0);
    made[1].position.set(0, -UPPER_ARM, 0);
    made[2].position.set(0, -FOREARM, 0);
    bone[CHEST].add(shoulder);
    shoulder.add(made[0]);
    made[0].add(made[1]);
    made[1].add(made[2]);
    for (let i = 0; i < each - ARM_BONES; i++) {
      const copied = own < 0 ? null : bone[own + i],
        parent = copied ? bone.indexOf(copied.parent) - own : -1,
        finger = copied ? new FollowingBone(across < 0 ? copied : bone[across + i], { mirrored: across >= 0 }) : new THREE.Bone();
      if (copied) finger.position.copy(copied.position);
      (parent >= 0 && parent < i ? made[ARM_BONES + parent] : made[2]).add(finger);
      made.push(finger);
    }
    made.forEach((one, i) => (bone[from + place * each + i] = one));
  });
}
const ANY_POSE = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 2.4); // a figure's bounds, centre and radius, whatever its pose
// Two meshes on one skeleton: the full figure up close (near), and a version of about a sixth of the triangles from a distance
// (far). Returns the figure: its group, its meshes, the bones an actor moves and what it holds and wears. `near` may be null:
// the far body then sets the bones, which both bodies place alike.
function assembleFigure(own, look, kind, far, near, seed) {
  const { sx, lx, robe } = far,
    hold = toolCarried(look, own.kinds)?.hold ?? null,
    hand = handOf(look.hands?.joints, look.hands?.fingers);
  const material = typeof own.material === 'function' ? own.material() : own.material,
    group = new THREE.Group(),
    mesh = new THREE.SkinnedMesh(NO_SKIN, material),
    farMesh = new THREE.SkinnedMesh(far.geo, material),
    bends = bendingHands(look, hold, hand),
    bone = skeleton(far, hold, bends, hand),
    folds = look.limbFolds ? hangFolds(bone, look.limbFolds, THREE.Bone) : null,
    rightHanded = isRightHanded(look, seed);
  mesh.add(bone[ROOT]);
  bone[ROOT].updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bone);
  mesh.bind(skel);
  farMesh.bind(skel, mesh.bindMatrix);
  // a known person's near head has skins of its own beside the body's (figure-near-skins.js), given with it
  const headSkins = far.known ? hangHeadSkins(mesh, own.head()) : [];
  if (near) giveNearSkins(mesh, near.geo);
  skinAboutMesh(skel, mesh, [farMesh, ...headSkins]); // exact far from the origin: every skin stands where the near body does
  spreadHandTurn(skel, [
    [FORE_L, HAND_L],
    [FORE_R, HAND_R],
  ]);
  if (folds) poseFolds(folds);
  far.moreArms?.at.forEach((_, place) => (bone[far.moreArms.from + place * far.moreArms.each].parent.rotation.z = armOut(place)));
  // the figure is made with its strong hand on its left (motion/bodies/body-side.js): a right-handed one is its mirror image, the bones with it
  if (rightHanded) mesh.scale.x = farMesh.scale.x = -1;
  bone[LIDS].rotation.x = -far.lidA;
  if (hold && hold.stow) {
    bone[ITEM_R].scale.setScalar(HIDDEN);
    bone[ITEM_L].scale.setScalar(HIDDEN);
  }
  const hands = handSizeOf(look),
    kept = hold && hold.r && !hold.stow ? hold.r : 0, // the radius of what a hand holds for good, which it is closed on from the start
    // the grips of the hands whose fingers bend (motion/people/figure-grip.js): open, but for a hand that holds something for good
    gripR = bends.right >= 0 ? newGrip(bone, bends.right, { side: 1, hand, girth: hands, radius: hold && hold.left ? 0 : kept }) : null,
    gripL =
      bends.left >= 0 ? newGrip(bone, bends.left, { side: -1, hand, girth: hands, radius: hold?.left || hold?.both ? kept : 0 }) : null;
  if (look.handless) {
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
    wounds = new Float32Array(4 * WOUNDS), // where the figure was struck (rendering/materials/figure-wounds.js)
    burn = new THREE.Vector4(0, 0, 0, 0), // the tint what it holds takes while it burns (rendering/effects/blade-burn.js)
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
    group.add(m);
  }
  const iris = far.known && look.person?.irisBy ? createIrisMoods(look.person.irisBy) : null; // eyes that change with the mood
  for (const m of headSkins) Object.assign(m.userData, { wear: applyActorWear, iris: iris?.tint });
  // A child's head: larger for the body, about the neck. The head's scale is the pose's every frame (motion/people/figure-head.js,
  // `headSize`); the hair that hangs from the nape is scaled with it here, after binding, and moved to where the larger head's
  // nape is.
  // A known person's is as large as such a head is: a tall man's little larger than a short one's.
  const headSize = headSizeOf({ child: look.child, h: look.h || 1, proportions: look.proportions }, far.known);
  if (headSize !== 1) {
    bone[HEAD].scale.setScalar(headSize);
    bone[HAIR].position.set(
      0,
      HEAD_JOINT[1] - CHEST_AT + headSize * (NAPE[0] - HEAD_JOINT[1]),
      HEAD_JOINT[2] + headSize * (NAPE[1] - HEAD_JOINT[2]),
    );
    bone[HAIR].scale.setScalar(headSize);
  }
  if (look.proportions) {
    // a neck longer or shorter, more upright or more bent than a middling one, after binding likewise
    const [up, forward] = headOffset(proportionsOf(look));
    for (const hung of [bone[HEAD], bone[HAIR]]) {
      hung.position.y += up;
      hung.position.z += forward;
    }
  }
  mesh.visible = !!near;
  farMesh.visible = !near;
  const draped = look.cloak || look.hood || look.garb === 'fur', // a cloak's sides, or a mantle's, hang on bones of their own beside the arms
    tall = look.h || 1,
    wide = tall * (look.slim || 1); // a slender people are taller for their breadth
  group.scale.set(wide, tall, wide);
  // a rider: the mount hangs under the figure, unscaled by the rider's height; whoever moves the figure keeps it on the ground
  const mount = look.horse && own.mount ? own.mount(look, far) : null;
  if (mount) {
    mount.mesh.scale.setScalar(1 / (look.h || 1));
    mount.mesh.layers.set(1);
    group.add(mount.mesh);
  }
  let habits = null;
  return {
    group: group,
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
    moreArms: far.moreArms // the arms past the first two, the left one of a pair before the right one; their bones follow the first two's (motion/bodies/arm-follow.js)
      ? far.moreArms.at.map((_, place) =>
          bone.slice(far.moreArms.from + place * far.moreArms.each, far.moreArms.from + place * far.moreArms.each + ARM_BONES),
        )
      : [],
    // what its hands do at rest, clear of its own body: worked out for whoever asks, since it takes longer than all the rest and somebody may be told habits of their own
    get habits() {
      return (habits ??= kind === 'human' ? habitsClear(HABITS, figureBody((near ?? far).geo), sx, handSizeOf(look)) : null);
    },
    armClear: Math.max(far.clear || 0, near?.clear || 0), // how far out its arms hang at rest to clear what it wears, near by and far off (person-dress.js)
    capeOut: far.capeOut || 0, // how far out the sides of its cloak hang at the least (body-build.js, eased)
    sheaths: far.sheaths || null, // where a blade it wears lies put away, which it draws along its length
    cloak: look.cloak ? bone[CLOAK] : null,
    cloakLow: look.cloak ? bone[CLOAK_LOW] : null,
    capeL: draped ? bone[CAPE_L] : null,
    capeR: draped ? bone[CAPE_R] : null,
    head: bone[HEAD],
    headSize,
    root: bone[ROOT],
    pelvis: bone[PELVIS],
    chest: bone[CHEST],
    sx,
    lx,
    rightHanded,
    height: FIGURE_HEIGHT * (look.h || 1) + (mount ? RIDER : 0),
    kind,
    lid: far.lidA ? bone[LIDS] : null,
    lidA: far.lidA,
    lidRest: far.lidRest,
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
    blown: look.wind ?? 1, // how much the wind does to it, times a common person's
    hairBone: far.hs ? bone[HAIR] : null, // what of their hair hangs below the nape swings on it,
    bow: hold && hold.bow ? { grip: new THREE.Vector3(...bowGripOf(far.sx, hold)), up: bone[STRING_UP], down: bone[STRING_DOWN] } : null, // an archer's
    gearSwings: look.item === 'satchel' || !!(hold && !hold.bare && (hold.stow === 'hip' || hold.stow === 'belt')), // and what hangs at the belt on the belt's
    nearBuilt: !!near,
    face: far.lidA
      ? {
          brow: [bone[BROW_L], bone[BROW_R]],
          corner: [bone[MOUTH_L], bone[MOUTH_R]],
          eye: [bone[EYE_L], bone[EYE_R]],
          browY: far.browP[1] - HEAD_JOINT[1],
          browX: far.browP[0],
          browZ: far.browP[2] - HEAD_JOINT[2],
          felt: far.known ? KNOWN_FELT : 1,
          iris,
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
 * @param {function(): {flesh: THREE.Material, hair: THREE.Material}} [options.head] - What a known person's near head is drawn
 *   with (figure-near-skins.js): the surface material's `person: 'flesh'`, and `person: 'strands'` seen from both sides. Needed
 *   where the builder's kit has `faces`.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] - The world's own list of kinds, the figure builder's kit's, where a page has
 *   more than one world.
 * @param {function(object, object): ?{mesh: THREE.Object3D}} [options.mount] - Builds the mount of a look that rides
 *   (`horse`), from the look and its far body; its mesh is hung under the figure.
 * @returns {{assembleFigure: function(object, string, object, ?object, number=): object}} assembleFigure(look, kind, far, near,
 *   seed): the figure, its group, meshes, bones, grips and mount; `near` may be null until the near body has come; the seed
 *   draws which hand is its own (motion/bodies/body-side.js), and without one it is the right.
 */
function createFigureAssembler({ material, head, kinds, mount } = {}) {
  const own = { material, head, kinds, mount };
  return { assembleFigure: (look, kind, far, near, seed) => assembleFigure(own, ofPeople(look, kinds), kind, far, near, seed) };
}

export { createFigureAssembler };
