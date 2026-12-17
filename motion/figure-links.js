/**
 * Coupled physical attachments between two people's figures in a scene:
 * - 'carry': `host` cradles an unconscious `subject` across both forearms.
 * - 'shoulderCarry' drapes the subject over the host's shoulder. 'drag' pulls a body by the shoulders while walking backward.
 * - 'ankleDrag': `host` faces and walks forward, gripping one ankle low behind the hip with its free hand (leaving the other
 *   hand free for a weapon); `subject` lies on its back along the path, feet foremost at the hand and head trailing on the ground.
 * - 'armDrag': as 'ankleDrag', but the hand holds one wrist: `subject` lies on its back head foremost, that arm stretched up
 *   over its head to the hand, the shoulders lifted a little and the legs trailing on the ground.
 * - 'wristsDrag': as 'armDrag', with both its wrists in the one hand and both arms over its head: a body towed through water.
 * - 'travois': the subject lies on its back on a travois drawn behind the host (and a partner abreast of the host) from
 *   shoulder slings, head foremost, the frame's tail on the ground; setDown rests its head end against a wall instead.
 * - 'rideBack' seats a rider on the host's backSeat bone, easing onto it over duration seconds (zero starts aboard).
 * - 'pillion': `subject` rides astride the croup behind a mounted `host`, holding `host`'s waist.
 * - 'holdBack': `host` braces behind or beside `subject`, gripping `subject`'s shoulders or arms.
 * - 'climbArm': a small creature `subject` climbs along `host`'s forearm to the knuckles; 'cradle': it sits cradled in both arms.
 * One person can also hold a fixed point with both hands (gripAt): the hilt of a sword driven into the ground, a stake, a
 * spar; the hands close one above the other on it while the body keeps its pose.
 * They are kept once a frame right after each actor's pose is solved, with no allocation in the frame. Lengths are metres
 * unless named figure units; angles radians.
 * @module
 */
import * as THREE from 'three';
import { ONE_HAND_DRAGS as ONE_HAND_DRAG, ankleDragLeft, hangArms, placeBodyLink } from './figure-body-links.js';
import { clamp, sstep } from '../math/scalar.js';

const SHOULDER_GRIP = 0.042, // metres: the radius a hand closes on at a shoulder, a waist, and a carried body
  WAIST_GRIP = 0.035,
  CARRY_GRIP = 0.048,
  PLANTED_GRIP = 0.022, // a hilt's or a haft's radius
  PLANTED_SPAN = 0.095; // metres between the two hands on a planted grip, one above the other, at full size
// The links that pose their subject's arms (hanging limp, trailing, or on a rider's waist), and those whose host grips with both hands.
const POSES_SUBJECT_ARMS = {
    carry: true,
    shoulderCarry: true,
    drag: true,
    ankleDrag: true,
    armDrag: true,
    wristsDrag: true,
    pillion: true,
  },
  HOST_BOTH_HANDS = { carry: true, drag: true, holdBack: true };
/**
 * The links between a world's people.
 * @param {object} options
 * @param {function(...*): void} options.reachArm - The figure's arm solver (arm-reach.js createArmReach).
 * @param {{closeHand: Function, openHand: Function, inHand: Function}} options.hands - The hands' grip (figure-arms.js).
 * @param {(x: number, z: number) => number} [options.ground] Ground elevation under a trailing body.
 * @returns {object} linkActors(subject, host, kind, duration, partner): attaches `subject` to `host` with mode `kind` ('carry',
 *   'pillion', 'holdBack', 'climbArm', 'cradle', 'rideBack', 'drag', 'ankleDrag', 'armDrag', 'wristsDrag', 'shoulderCarry' or
 *   'travois', which `partner` helps draw; a climb takes `duration` seconds), kept as `subject.link` and `host.hosting`; setDown(subject, x, y, z, yaw, seconds): rests a
 *   travois's head end at a point; unlinkActor(actor): releases any link it is in, as subject or host; clearActorLinks(); applyActorLinks(dt):
 *   each frame, after the cast is posed, places and poses each linked pair that is active, built and in one space; holdsArm(arm):
 *   whether a link poses that upper arm each frame (carried bodies hang limp, carriers' hands grip); gripAt(actor, x, y, z, seconds):
 *   both hands close on a fixed world point over `seconds`, the left hand there and the right just under it, until
 *   releaseGrip(actor).
 */
function createFigureLinks({ reachArm, hands, ground = () => 0 }) {
  const { closeHand, inHand, openHand } = hands;
  const activeLinks = [],
    planted = []; // the people holding a fixed point with both hands
  const _zero = new THREE.Vector3(),
    _grip = new THREE.Vector3(),
    _targetL = new THREE.Vector3(),
    _targetR = new THREE.Vector3(),
    _ptA = new THREE.Vector3(),
    _ptB = new THREE.Vector3(),
    _axisX = new THREE.Vector3(),
    _axisY = new THREE.Vector3(),
    _axisZ = new THREE.Vector3(),
    _basis = new THREE.Matrix4(),
    _quat = new THREE.Quaternion();

  function guideActorHand(actor, left, worldTarget, weight, gripRadius) {
    const arm = left ? actor.armL : actor.armR,
      fore = left ? actor.foreL : actor.foreR,
      wrist = left ? actor.handL : actor.handR;
    if (!arm || !fore || !wrist) return;
    arm.parent.updateWorldMatrix(true, false);
    inHand(actor, gripRadius, _grip, left);
    wrist.worldToLocal(_grip);
    reachArm(arm, fore, wrist, _zero, _grip, worldTarget, left ? -1 : 1, weight);
    arm.updateWorldMatrix(false, true);
  }

  function linkActors(subject, host, kind, duration = 0.8, partner = null) {
    if (!subject || !host || subject === host) return;
    if (kind === 'rideBack' && !host.backSeat) return;
    unlinkActor(subject);
    const link = {
      subject,
      host,
      kind,
      elapsed: 0,
      duration: Math.max(0.05, duration),
    };
    if (kind === 'travois') link.partner = partner;
    if (kind === 'rideBack' || kind === 'shoulderCarry' || kind === 'drag' || ONE_HAND_DRAG[kind] || kind === 'travois') {
      link.duration = Math.max(0, duration);
      link.fromPosition = subject.group.position.clone();
      link.fromRotation = subject.group.quaternion.clone();
      if (ONE_HAND_DRAG[kind]) link.left = ankleDragLeft(host);
      if (kind === 'rideBack') {
        host.backSeat.getWorldPosition(_ptA);
        link.side =
          (subject.group.position.x - _ptA.x) * Math.cos(host.yaw) - (subject.group.position.z - _ptA.z) * Math.sin(host.yaw) > 0 ? 1 : -1;
      }
      subject.move = null;
    }
    subject.link = link;
    host.hosting = link;
    if (kind === 'carry' || kind === 'shoulderCarry' || kind === 'drag') {
      closeHand(host, CARRY_GRIP, false, true);
      closeHand(host, CARRY_GRIP, false, false);
    } else if (ONE_HAND_DRAG[kind]) {
      closeHand(host, CARRY_GRIP, false, link.left);
    } else if (kind === 'holdBack') {
      closeHand(host, SHOULDER_GRIP, false, true);
      closeHand(host, SHOULDER_GRIP, false, false);
    } else if (kind === 'pillion') {
      closeHand(subject, WAIST_GRIP, false, true);
      closeHand(subject, WAIST_GRIP, false, false);
    }
    activeLinks.push(link);
  }

  // Releases any coupled attachment on `actor` (either as `subject` or as `host`).
  function unlinkActor(actor) {
    if (!actor) return;
    for (let i = activeLinks.length - 1; i >= 0; i--) {
      const link = activeLinks[i];
      if (link.subject !== actor && link.host !== actor) continue;
      if (link.kind === 'carry' || link.kind === 'holdBack' || link.kind === 'shoulderCarry' || link.kind === 'drag') {
        openHand(link.host, true);
        openHand(link.host, false);
      } else if (ONE_HAND_DRAG[link.kind]) {
        openHand(link.host, link.left);
      } else if (link.kind === 'pillion') {
        openHand(link.subject, true);
        openHand(link.subject, false);
      }
      if (link.subject.link === link) link.subject.link = null;
      if (link.host.hosting === link) link.host.hosting = null;
      activeLinks.splice(i, 1);
    }
  }

  // Sets a travois down: its head end eases over `seconds` to rest at (x, y, z), the frame pointing along `yaw` from its tail.
  function setDown(subject, x, y, z, yaw, seconds = 1.2) {
    const link = subject?.link;
    if (link?.kind !== 'travois') return;
    link.rest = { x, y, z, yaw, at: link.elapsed, seconds: Math.max(0.05, seconds) };
  }

  // Whether a link poses this upper arm every frame, after the cast is posed: a carried body's limp arms, the hands a carrier, a
  // dragger or a restrainer grips with, a pillion rider's on the waist. A reach a world makes from its own frame step (a set's)
  // would fight the link for it, frame by frame, so createFigurePose's reachArm leaves such an arm to the link.
  function holdsArm(arm) {
    for (let i = 0; i < planted.length; i++) if (arm === planted[i].armL || arm === planted[i].armR) return true;
    for (let i = 0; i < activeLinks.length; i++) {
      const { host, kind, subject } = activeLinks[i];
      if (POSES_SUBJECT_ARMS[kind] && (arm === subject.armL || arm === subject.armR)) return true;
      if (HOST_BOTH_HANDS[kind] && !(kind === 'carry' && host.carrySocket) && (arm === host.armL || arm === host.armR)) return true;
      if (kind === 'shoulderCarry' && arm === host.armR) return true;
      if (ONE_HAND_DRAG[kind] && arm === (activeLinks[i].left ? host.armL : host.armR)) return true;
    }
    return false;
  }

  function clearActorLinks() {
    while (activeLinks.length) unlinkActor(activeLinks[activeLinks.length - 1].subject);
    while (planted.length) releaseGrip(planted[planted.length - 1]);
  }

  function gripAt(actor, x, y, z, duration = 0.5) {
    if (!actor) return;
    const g = (actor.planted ??= { at: new THREE.Vector3(), elapsed: 0, duration: 0 });
    g.at.set(x, y, z);
    g.elapsed = 0;
    g.duration = duration;
    if (!planted.includes(actor)) planted.push(actor);
    closeHand(actor, PLANTED_GRIP, false, true);
    closeHand(actor, PLANTED_GRIP, false, false);
  }

  function releaseGrip(actor) {
    const i = planted.indexOf(actor);
    if (i < 0) return;
    planted.splice(i, 1);
    openHand(actor, true);
    openHand(actor, false);
  }

  // Both hands on a planted grip, the left over the right, eased on over the grip's seconds.
  function applyPlanted(a, dt) {
    const g = a.planted;
    g.elapsed += dt;
    const weight = g.duration ? sstep(0, g.duration, g.elapsed) : 1;
    a.group.updateWorldMatrix(true, true);
    _targetL.copy(g.at);
    _targetR.copy(g.at);
    _targetR.y -= PLANTED_SPAN * a.group.scale.y;
    guideActorHand(a, true, _targetL, weight, PLANTED_GRIP);
    guideActorHand(a, false, _targetR, weight, PLANTED_GRIP);
  }

  function applyCarry(link) {
    const { subject, host } = link,
      hostScale = host.group.scale.y,
      sin = Math.sin(host.yaw),
      cos = Math.cos(host.yaw),
      forward = 0.37 * hostScale,
      lift = 1.05 * hostScale;
    host.group.updateWorldMatrix(true, false);

    // Place the carried figure across the carrier's forearms well clear of the carrier's ribcage.
    if (host.carrySocket) {
      // A fitted attachment on the rig carries the subject at mid-torso.
      // Its local +Y points towards the head and +Z out through the chest.
      host.carrySocket.getWorldPosition(_grip);
      host.carrySocket.getWorldQuaternion(_quat);
    } else {
      _grip.set(host.group.position.x + sin * forward, host.group.position.y + lift, host.group.position.z + cos * forward);
      _axisY.set(0.94, 0.31, -0.14).normalize();
      _axisZ.set(0.12, 0.78, -0.61).normalize();
      _axisX.crossVectors(_axisY, _axisZ).normalize();
      _axisZ.crossVectors(_axisX, _axisY).normalize();
      _basis.makeBasis(_axisX, _axisY, _axisZ);
      _quat.setFromRotationMatrix(_basis).premultiply(host.group.quaternion);
    }
    const { x: wx, y: wy, z: wz } = _grip;
    subject.x = subject.px = wx;
    subject.y = wy;
    subject.z = subject.pz = wz;
    subject.yaw = host.yaw;
    subject.unconscious = 1;

    // Offset along -_axisY so the carried figure's mid-torso (y ~ 0.92 figure units) sits centered at (wx, wy, wz).
    const midOffset = 0.88 * subject.group.scale.y;
    _ptA.set(0, -midOffset, 0).applyQuaternion(_quat);
    subject.group.position.set(wx + _ptA.x, wy + _ptA.y, wz + _ptA.z);
    subject.group.quaternion.copy(_quat);

    if (subject.legL && subject.shinL) {
      // Drape knees over the carrier's left forearm so shins hang naturally instead of sticking out rigid.
      subject.legL.rotation.set(-0.78, 0, -0.08);
      subject.legR.rotation.set(-0.68, 0, 0.08);
      subject.shinL.rotation.x = 1.32;
      subject.shinR.rotation.x = 1.22;
      if (subject.footL) subject.footL.rotation.set(0.38, 0, 0);
      if (subject.footR) subject.footR.rotation.set(0.42, 0, 0);
    }
    if (subject.head) subject.head.rotation.set(0.16, -0.28, -0.2);
    subject.group.updateMatrixWorld(true);
    hangArms(subject, host, 1);

    if (host.carrySocket) return; // the socket already follows the posed limb
    // Guide carrier's right arm under the shoulders and left arm under the knees.
    _targetR.set(0.22 * hostScale, 0.9 * hostScale, 0.42 * hostScale).applyMatrix4(host.group.matrixWorld);
    _targetL.set(-0.25 * hostScale, 0.82 * hostScale, 0.44 * hostScale).applyMatrix4(host.group.matrixWorld);
    guideActorHand(host, false, _targetR, 0.92, CARRY_GRIP);
    guideActorHand(host, true, _targetL, 0.92, CARRY_GRIP);
  }

  function applyPillion(link) {
    const { subject, host } = link,
      sin = Math.sin(host.yaw),
      cos = Math.cos(host.yaw),
      aft = 0.43 * host.group.scale.y;
    host.group.updateWorldMatrix(true, true);

    // Ride on the croup directly behind the lead rider, sharing the horse's exact stride bob and pitch.
    const wx = host.group.position.x - sin * aft,
      wy = host.group.position.y - 0.02,
      wz = host.group.position.z - cos * aft;
    subject.x = subject.px = wx;
    subject.y = host.y;
    subject.z = subject.pz = wz;
    subject.yaw = host.yaw;
    subject.group.position.set(wx, wy, wz);
    subject.group.rotation.set(host.group.rotation.x + 0.06, host.yaw, 0, 'YXZ');

    if (subject.legL && subject.shinL) {
      // Spread thighs wide around the horse's hindquarters so boots and shins clear the barrel cleanly.
      subject.legL.rotation.set(-0.98, 0, -0.58);
      subject.legR.rotation.set(-0.98, 0, 0.58);
      subject.shinL.rotation.x = 1.18;
      subject.shinR.rotation.x = 1.18;
      if (subject.footL) subject.footL.rotation.set(-0.08, 0, 0);
      if (subject.footR) subject.footR.rotation.set(-0.08, 0, 0);
    }
    subject.group.updateMatrixWorld(true);

    // Clasp hands onto the lead rider's waist to hold steady at a gallop.
    if (host.pelvis) {
      host.pelvis.updateWorldMatrix(true, false);
      _targetL.set(-0.16, 0.12, -0.04).applyMatrix4(host.pelvis.matrixWorld);
      _targetR.set(0.16, 0.12, -0.04).applyMatrix4(host.pelvis.matrixWorld);
      guideActorHand(subject, true, _targetL, 0.9, WAIST_GRIP);
      guideActorHand(subject, false, _targetR, 0.9, WAIST_GRIP);
    }
  }

  function applyHoldBack(link) {
    const { subject, host } = link,
      blend = sstep(0, 0.35, link.elapsed);
    const dx = subject.x - host.x,
      dz = subject.z - host.z,
      dist = Math.hypot(dx, dz);
    // Keep physical arm's-reach separation so chests/shoulders never interpenetrate.
    if (dist > 0.01 && (dist < 0.56 || dist > 0.86)) {
      const wanted = clamp(dist, 0.58, 0.78),
        ux = dx / dist,
        uz = dz / dist;
      host.x = host.px = subject.x - ux * wanted;
      host.z = host.pz = subject.z - uz * wanted;
      host.group.position.x = host.x;
      host.group.position.z = host.z;
      host.yaw = Math.atan2(dx, dz);
      host.group.rotation.y = host.yaw;
    }
    subject.group.updateMatrixWorld(true);
    host.group.updateMatrixWorld(true);
    if (subject.armL && subject.armR) {
      subject.armL.getWorldPosition(_targetL);
      subject.armR.getWorldPosition(_targetR);
      _targetL.y -= 0.06;
      _targetR.y -= 0.06;
      // Cross or match hands based on whether host stands behind or facing subject.
      const facingDot = Math.cos(host.yaw - subject.yaw);
      if (facingDot > 0) {
        guideActorHand(host, true, _targetL, 0.88 * blend, SHOULDER_GRIP);
        guideActorHand(host, false, _targetR, 0.88 * blend, SHOULDER_GRIP);
      } else {
        guideActorHand(host, true, _targetR, 0.88 * blend, SHOULDER_GRIP);
        guideActorHand(host, false, _targetL, 0.88 * blend, SHOULDER_GRIP);
      }
    }
  }

  function applyClimbArm(link) {
    const { subject, host, kind } = link;
    if (!host.foreR || !host.handR) return;
    host.group.updateWorldMatrix(true, true);
    if (kind === 'cradle' && host.foreL) {
      // A small creature nestled comfortably across both cupped forearms below the chin.
      host.foreL.getWorldPosition(_ptA);
      host.handR.getWorldPosition(_ptB);
      _ptA.lerp(_ptB, 0.52);
      _ptA.y -= 0.18;
      subject.x = subject.px = _ptA.x;
      subject.y = _ptA.y;
      subject.z = subject.pz = _ptA.z;
      subject.yaw = host.yaw + 0.55;
      subject.group.position.copy(_ptA);
      subject.group.rotation.set(-0.18, subject.yaw, 0, 'YXZ');
      if (subject.legL && subject.shinL) {
        subject.legL.rotation.set(-0.9, 0, -0.1);
        subject.legR.rotation.set(-0.9, 0, 0.1);
        subject.shinL.rotation.x = 1.3;
        subject.shinR.rotation.x = 1.3;
      }
      return;
    }
    const u = sstep(0, link.duration, link.elapsed);
    host.foreR.getWorldPosition(_ptA);
    host.handR.getWorldPosition(_ptB);
    _targetR.copy(_ptA).lerp(_ptB, u);
    _targetR.y += 0.045;
    const heading = Math.atan2(_ptB.x - _ptA.x, _ptB.z - _ptA.z);
    subject.x = subject.px = _targetR.x;
    subject.y = _targetR.y;
    subject.z = subject.pz = _targetR.z;
    subject.yaw = heading;
    subject.group.position.copy(_targetR);
    subject.group.rotation.set(-0.18 * (1 - u), heading, 0, 'YXZ');
  }

  function applyActorLinks(dt) {
    for (let i = activeLinks.length - 1; i >= 0; i--) {
      const link = activeLinks[i],
        { subject, host } = link;
      if (!subject.active || !host.active || !subject.built || !host.built || subject.space !== host.space) continue;
      link.elapsed += dt;
      if (link.kind === 'carry') applyCarry(link);
      else if (
        link.kind === 'shoulderCarry' ||
        link.kind === 'drag' ||
        ONE_HAND_DRAG[link.kind] ||
        link.kind === 'rideBack' ||
        link.kind === 'travois'
      )
        placeBodyLink(link, ground, guideActorHand);
      else if (link.kind === 'pillion') applyPillion(link);
      else if (link.kind === 'holdBack') applyHoldBack(link);
      else if (link.kind === 'climbArm' || link.kind === 'cradle') applyClimbArm(link);
    }
    for (let i = 0; i < planted.length; i++) {
      const a = planted[i];
      if (a.active && a.built && a.group.visible) applyPlanted(a, dt);
    }
  }

  return { applyActorLinks, clearActorLinks, gripAt, holdsArm, linkActors, releaseGrip, setDown, unlinkActor };
}

export { createFigureLinks };
