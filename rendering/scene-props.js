/**
 * Scene prop registry and kinematics: lazy construction and pre-warming by name, show/hide/move/spin,
 * single- and two-handed actor grips, vessel palm orientation, timed contact handoffs, catch and
 * tumbling ballistic throws, tied multi-actor props, and camera sightline occlusion checks.
 * @module
 */

import * as THREE from 'three';
import { placeWornProp } from './worn-props.js';
import { sstep } from '../math/scalar.js';
import { sampleBallisticArc } from '../motion/ballistic-arc.js';
import { createPropCarry } from '../motion/prop-carry.js';
import { advanceTranslation, createPropCarriers } from './prop-carriers.js';
import { createPropContact } from '../motion/prop-contact.js';
import { createPropRoll } from '../motion/prop-roll.js';
import { createScenePropRemoval } from './scene-prop-removal.js';

const SMALL_GRIP = 0.012, // default finger grip radius in metres
  MOUTH = new THREE.Vector3(0, 0.1, 0.09), // mouth offset from head bone in figure units
  BEFORE_PALM = 0.5,
  UP = new THREE.Vector3(0, 1, 0);

/**
 * Creates a named scene prop registry bound to `scene` and actor hand/IK helpers.
 * A two-handed load can give its left and right palm centres as two `[x, y, z]` points in its own unscaled frame
 * (`userData.carryGrips`). A load without fixed contact points can give a grip half-span in metres (`carrySpan`).
 * `carryOffset` places the origin in the carrier's frame and `carryYaw` adds a turn in radians.
 * @param {object} options
 * @param {THREE.Object3D} options.scene Scene receiving registered prop objects.
 * @param {(x: number, z: number) => number} [options.groundAt] Ground height sampler for thrown-prop bounces and tabletop slides.
 * @param {Record<string, () => THREE.Object3D>} [options.makers] Lazy prop builder table keyed by name.
 * @param {Record<string, number>} [options.spins] Default spin speeds in rad/s per prop name.
 * @param {Record<string, number>} [options.solidRadii] Occlusion radii in metres for standing props that block close-up sightlines.
 * @param {() => Record<string, () => THREE.Object3D> | undefined} [options.getSpaceMakers] Returns the current space's optional prop-maker map.
 * @param {(name: string) => Promise<(() => THREE.Object3D) | undefined>} [options.resolveAsyncMaker] Optional lazy async maker fallback (e.g. dynamic chunk of gift props).
 * @param {(obj: THREE.Object3D) => Promise<void>} [options.warmShaders] Optional shader warm-up hook invoked before showing a newly built prop.
 * @param {() => boolean} [options.anyFrameDrawn] Returns true once the renderer has drawn a frame (gates GPU upload hand-over).
 * @param {(objs: THREE.Object3D[]) => Promise<void>} [options.handToCard] Optional GPU upload hand-over helper.
 * @param {(actor: object, radius: number, snap: boolean, left?: boolean) => boolean} [options.closeHand] Closes an actor's fingers around a held prop.
 * @param {(actor: object, left?: boolean) => void} [options.openHand] Opens an actor's hand when releasing a prop.
 * @param {(actor: object, radius: number, out: THREE.Vector3, left?: boolean) => void} [options.inHand] Writes world grip position inside an actor's hand.
 * @param {Function} [options.reachArm] Two-bone arm IK solver for timed handoffs and placements.
 * @param {(light: object) => { move: (position: THREE.Vector3, power: number) => void, release: () => void }} [options.makeLight]
 * Attaches a prop's `userData.light` record to an existing light budget. The record supplies a local `offset` and a `power`.
 * @returns {object} Prop registry controller. `carrierPosition(name)` registers a translating prop and returns its
 * live position. wear(name, actor, joint) attaches a garment to a bone until it is taken or thrown; leave(name) lets it stay where
 * it is. Call `advanceCarriers(dt)` before updating its passengers.
 */
export function createSceneProps({
  scene,
  groundAt = () => 0,
  makers = {},
  spins = {},
  solidRadii = {},
  getSpaceMakers = () => undefined,
  resolveAsyncMaker = null,
  warmShaders = null,
  anyFrameDrawn = () => false,
  handToCard = null,
  closeHand = () => true,
  openHand = () => {},
  inHand = (a, _r, out) => out.set(a.x, a.y + 1.1, a.z),
  reachArm = () => {},
  makeLight = null,
} = {}) {
  const props = {},
    propList = [],
    propOrders = new Map(),
    _mouth = new THREE.Vector3(),
    _palm = new THREE.Vector3(),
    _arm = new THREE.Vector3(),
    _neck = new THREE.Vector3(),
    _wide = new THREE.Vector3(),
    _turn = new THREE.Matrix4(),
    _catchPoint = new THREE.Vector3(),
    _elbow = new THREE.Vector3(),
    _vecScratch = new THREE.Vector3(),
    _quatScratch = new THREE.Quaternion(),
    placeCarriedProp = createPropCarry(inHand, reachArm),
    contactHelpers = { inHand, closeHand, openHand, reachArm, groundAt },
    { clearCarriers, ...carry } = createPropCarriers(name => propOf(name));

  function add(name, obj, spin = spins[name] || 0) {
    obj.visible = false;
    if (!obj.name) obj.name = name;
    scene?.add(obj);
    props[name] = {
      obj,
      spin,
      tw: null,
      s: 1,
      bone: null,
      hand: null,
      left: false,
      onForearm: false,
      taken: false,
      takenOther: false,
      warmed: false,
      warming: false,
      contact: null,
      carrier: false,
      worn: null,
      replaces: null,
      tick: obj.userData.tick || null,
      roll: null,
      rollRest: 0,
      light: null,
      lightSpec: obj.userData.light || null,
      vessel: obj.userData.vessel || null,
      twoHanded: !!obj.userData.twoHanded,
      carrySpan: obj.userData.carrySpan || 0,
      carryGrips: obj.userData.carryGrips || null,
      carryOffset: obj.userData.carryOffset || null,
      carryYaw: obj.userData.carryYaw || 0,
      grip: obj.userData.grip || obj.userData.vessel?.thin || SMALL_GRIP,
    };
    if (propList.length) propList.push(props[name]);
    return props[name];
  }

  const { remove, syncCarryingProp } = createScenePropRemoval({ props, propList, propOrders, hide });

  function letGo(p) {
    p.bone = null;
    p.contact = null;
    const previous = p.hand;
    if (previous) {
      if (!p.onForearm) openHand(previous, p.left);
      supportGrip(p, false, false);
    }
    p.hand = null;
    p.onForearm = false;
    syncCarryingProp(previous);
  }

  function supportGrip(p, hold, snap) {
    if (hold === p.takenOther) return;
    if (hold) p.takenOther = closeHand(p.hand, p.grip * p.s, snap, !p.left);
    else {
      openHand(p.hand, !p.left);
      p.takenOther = false;
    }
  }

  async function buildSceneProp(name, sp) {
    if (props[name]?.warmed) return;
    let obj = props[name]?.obj ?? sp?.props?.[name];
    if (!obj) {
      const make = sp?.propMakers?.[name] ?? makers[name] ?? (resolveAsyncMaker ? await resolveAsyncMaker(name) : null);
      if (!make) throw new Error('Unknown scene prop ' + name);
      obj = make();
    }
    if (warmShaders) await warmShaders(obj);
    const p = props[name] ?? add(name, obj, spins[name] || 0);
    p.warmed = true;
    if (!anyFrameDrawn() || !handToCard) return;
    // The uploader exposes the group before the scene enters its space. Its effects start with the scene.
    p.warming = true;
    const hidden = [];
    obj.traverse(o => {
      if (o !== obj && o.isMesh && o.visible) {
        o.visible = false;
        hidden.push(o);
      }
    });
    if (!obj.isMesh) obj.visible = true;
    try {
      await handToCard([obj]);
    } finally {
      for (const o of hidden) o.visible = true;
      if (!p.hand && !p.tw) obj.visible = false;
      p.warming = false;
    }
  }

  function prepare(ev, sp) {
    let wait;
    for (const step of ev.steps ?? []) {
      const name = step[2];
      if (step[1] !== 'prop' || step[3] === 'hide' || props[name]?.warmed) continue;
      if (!propOrders.has(name)) {
        propOrders.set(
          name,
          buildSceneProp(name, sp).finally(() => propOrders.delete(name)),
        );
      }
      (wait ??= new Set()).add(propOrders.get(name));
    }
    return wait ? Promise.all(wait) : null;
  }

  function propOf(name) {
    if (!props[name]) {
      const make = getSpaceMakers()?.[name] ?? makers[name];
      if (make) add(name, make(), spins[name] || 0);
    }
    return props[name];
  }

  function show(name, x, y, z, s = 1) {
    const p = propOf(name);
    p.obj.position.set(x, y, z);
    p.obj.scale.setScalar(s);
    if (p.obj.userData.rollRadius) p.obj.quaternion.identity();
    p.obj.visible = true;
    p.tw = null;
    p.roll = null;
    p.rollRest = 0;
    p.s = s;
    letGo(p);
  }

  // A costume piece follows its joint until a hand takes it or a scene throws it clear.
  function wear(name, actor, joint = 'head') {
    const bone = actor?.[joint];
    if (!bone?.isObject3D) return;
    show(name, actor.x, actor.y, actor.z, actor.group.scale.y);
    const p = propOf(name);
    p.bone = bone;
    placeWornProp(p);
  }

  // A worn or held prop is left where and as it is: a travois set down under the one who climbs off it.
  function leave(name) {
    const p = propOf(name);
    letGo(p);
    p.tw = null;
    p.roll = null;
    p.rollRest = 0;
  }

  function holdInHand(name, actor, s = 1, seconds = 0, how) {
    const p = propOf(name);
    p.roll = null;
    p.rollRest = 0;
    if (seconds && p.obj.visible) {
      if (how === 'catch' && p.hand) {
        const start = p.obj.position.clone();
        letGo(p);
        p.tw = { start, catchBy: actor, t: 0, dur: seconds };
        return;
      }
      p.contact = createPropContact(
        p,
        seconds,
        {
          at: p.hand ? null : p.obj.position.clone(),
          to: actor,
          toLeft: how === 'left',
          slideHeight: how?.slideHeight,
          turn: p.obj.userData.blade ? p.obj.quaternion.clone() : null,
        },
        contactHelpers,
      );
      return;
    }
    p.obj.scale.setScalar(s);
    p.obj.visible = true;
    p.tw = null;
    p.s = s;
    letGo(p);
    p.hand = actor;
    p.left = how === 'left';
    p.onForearm = how === 'forearm';
    // The prop stands in for the first owner's gear for the rest of the scene, even if they pass it on.
    if (!p.replaces && !actor.sceneItemStored && p.obj.userData.replaces && p.obj.userData.replaces === actor.def.look.item) {
      p.replaces = actor;
      actor.sceneItemStored = true;
    }
    syncCarryingProp(actor);
    if (p.obj.userData.worn === actor.def.look.item && p.obj.userData.worn && actor.sheath) {
      p.worn = actor.sheath;
      p.worn.scale.setScalar(0.001);
    }
    p.taken = p.onForearm || closeHand(actor, p.grip * s, false, p.left);
    supportGrip(p, p.twoHanded && !p.onForearm && !p.obj.userData.blade, false);
  }

  function tie(name, list) {
    const p = propOf(name);
    p.obj.position.set(0, 0, 0);
    p.obj.scale.setScalar(1);
    p.obj.userData.tie(list);
    p.obj.visible = true;
    p.tw = null;
    p.roll = null;
    p.rollRest = 0;
    letGo(p);
  }

  function hide(name) {
    const p = props[name];
    if (!p) return;
    p.obj.visible = false;
    p.tw = null;
    p.roll = null;
    p.rollRest = 0;
    p.light?.release();
    p.light = null;
    if (p.replaces) {
      p.replaces.sceneItemStored = false;
      p.replaces = null;
    }
    if (p.worn) {
      p.worn.scale.setScalar(1);
      p.worn = null;
    }
    letGo(p);
  }

  function clear() {
    for (const k in props) hide(k);
    clearCarriers();
  }

  function moveTo(name, x, y, z, s, dur) {
    const p = propOf(name),
      o = p.obj;
    letGo(p);
    p.roll = null;
    p.rollRest = 0;
    p.tw = { x0: o.position.x, y0: o.position.y, z0: o.position.z, s0: o.scale.x, x, y, z, s, t: 0, dur };
  }

  function vesselInHand(p, a) {
    const hand = a.handR.matrixWorld,
      o = p.obj,
      { wide, tall, thin } = p.vessel;
    _palm.setFromMatrixColumn(hand, 0).normalize().negate();
    _arm.setFromMatrixColumn(hand, 1).normalize();
    a.head.updateWorldMatrix(false, false);
    a.head.localToWorld(_mouth.copy(MOUTH)).sub(o.position).normalize();
    _neck.copy(_mouth).addScaledVector(_palm, -_mouth.dot(_palm));
    const aside = _neck.length();
    if (aside < BEFORE_PALM) _neck.addScaledVector(_wide.setFromMatrixColumn(hand, 2).normalize(), BEFORE_PALM - aside);
    _neck.normalize();
    _wide.crossVectors(_neck, _palm);
    o.quaternion.setFromRotationMatrix(_turn.makeBasis(_wide, _neck, _palm));
    const below = Math.hypot(tall * _neck.dot(_arm), wide * _wide.dot(_arm));
    o.position.addScaledVector(_arm, (below - thin) * p.s);
  }

  function positionForRelease(p) {
    // A supported load leaves from the position drawn across both hands or on the forearm.
    if (p.hand && !p.onForearm && !(p.twoHanded && p.hand.pose === 'carry')) inHand(p.hand, p.grip * p.s, p.obj.position, p.left);
  }

  function throwProp(name, x, y, z, dur = 0.6, dropToGround = true) {
    const p = propOf(name);
    p.obj.visible = true;
    positionForRelease(p);
    const start = p.obj.position.clone(),
      end = _vecScratch.set(x, y, z).clone();
    letGo(p);
    p.roll = null;
    p.rollRest = 0;
    p.tw = { start, end, tumble: true, dropToGround, t: 0, dur: Math.max(0.1, dur) };
  }

  function roll(name, x, z, seconds) {
    const p = propOf(name),
      radius = p.obj.userData.rollRadius * p.s;
    if (!(radius > 0)) throw new RangeError('Scene prop needs a positive roll radius: ' + name);
    positionForRelease(p);
    letGo(p);
    p.tw = null;
    p.roll = createPropRoll(p.obj, { x, z, radius, seconds, groundAt });
    p.rollRest = radius;
  }

  function lay(name, x, y, z, yaw, seconds) {
    const p = propOf(name);
    p.roll = null;
    p.rollRest = 0;
    if (!p.obj.visible) {
      // A prop placed directly without prior show/hold starts visible at its resting mark.
      p.obj.position.set(x, y, z);
      p.obj.quaternion.setFromAxisAngle(UP, yaw);
      p.obj.visible = true;
      p.tw = null;
      if (!p.hand) {
        letGo(p);
        return;
      }
    }
    p.contact = createPropContact(
      p,
      seconds,
      {
        at: _vecScratch.set(x, y, z).clone(),
        turn: _quatScratch.setFromAxisAngle(UP, yaw).clone(),
      },
      contactHelpers,
    );
  }

  function update(dt) {
    if (propList.length === 0) for (const k in props) propList.push(props[k]);
    for (let i = 0; i < propList.length; i++) {
      const p = propList[i];
      if (p.warming || !p.obj.visible) continue;
      if (p.spin) p.obj.rotation.y += p.spin * dt;
      if (p.contact) {
        const prevFrom = p.contact.from,
          prevTo = p.contact.to;
        // The contact solver owns the reaching arms. Release the support grip while its owner is still the giver.
        supportGrip(p, false, false);
        if (p.contact.advance(dt)) p.contact = null;
        syncCarryingProp(prevFrom);
        syncCarryingProp(prevTo);
      }
      if (p.bone) {
        placeWornProp(p);
      } else if (p.hand) {
        const wrist = p.left ? p.hand.handL : p.hand.handR;
        const elbow = p.left ? p.hand.foreL : p.hand.foreR,
          carrying = p.hand.pose === 'carry',
          twoHands = p.twoHanded && !p.onForearm && !p.contact;
        supportGrip(p, twoHands && (carrying || !p.obj.userData.blade), true);
        if (p.onForearm && wrist && elbow) {
          wrist.getWorldPosition(p.obj.position);
          elbow.getWorldPosition(_elbow);
          p.obj.position.lerp(_elbow, 0.27);
        } else {
          if (!p.taken) p.taken = closeHand(p.hand, p.grip * p.s, true, p.left);
          inHand(p.hand, p.grip * p.s, p.obj.position, p.left);
        }
        if (twoHands && carrying && p.hand.handL && p.hand.handR) {
          placeCarriedProp(p);
        } else if (p.obj.userData.blade && wrist) {
          const heldFrame = p.replaces === p.hand && !p.left ? (p.hand.itemR ?? wrist) : wrist;
          heldFrame.getWorldQuaternion(p.obj.quaternion);
          const c = p.contact;
          if (c?.turn) {
            const u = c.phase;
            if (!c.to) p.obj.quaternion.slerp(c.turn, c.approach);
            else if (p.hand === c.from) c.turn.copy(p.obj.quaternion);
            else p.obj.quaternion.slerp(c.turn, 1 - sstep(0.55, 1, u));
          }
        } else if (p.vessel && p.hand.head) vesselInHand(p, p.hand);
        else if (!p.spin) p.obj.quaternion.setFromAxisAngle(UP, p.hand.yaw);
      } else if (p.roll) {
        if (p.roll(dt)) p.roll = null;
      } else if (p.tw) {
        const w = p.tw;
        if (w.end || w.catchBy || !p.carrier) w.t += dt;
        const u = Math.min(1, w.t / w.dur);
        if (w.catchBy) {
          inHand(w.catchBy, p.grip * p.s, _catchPoint);
          sampleBallisticArc(p.obj.position, w.start, _catchPoint, u, w.dur);
          if (u === 1) {
            p.hand = w.catchBy;
            p.left = false;
            syncCarryingProp(p.hand);
            p.taken = closeHand(p.hand, p.grip * p.s, false);
          }
        } else if (w.end) {
          sampleBallisticArc(p.obj.position, w.start, w.end, u, w.dur);
          const yaw = Math.atan2(w.end.x - w.start.x, w.end.z - w.start.z);
          if (w.tumble) p.obj.rotation.set(u * 10.5, yaw, u * 3.8);
          if (u >= 1 && w.dropToGround) {
            const gx = w.end.x + Math.sin(yaw) * 0.34,
              gz = w.end.z + Math.cos(yaw) * 0.34,
              gy = groundAt(gx, gz) + 0.035;
            p.tw = { start: w.end.clone(), end: _vecScratch.set(gx, gy, gz).clone(), tumble: false, dropToGround: false, t: 0, dur: 0.36 };
            p.obj.rotation.set(0, yaw + 0.55, 0);
            if (p.obj.userData.foldOnLanding) p.obj.scale.set(p.s * 1.2, p.s * 0.025, p.s * 1.25);
            continue;
          }
        } else if (!p.carrier) advanceTranslation(p, w, u);
        if (u >= 1) p.tw = null;
      } else if (p.rollRest) p.obj.position.y = groundAt(p.obj.position.x, p.obj.position.z) + p.rollRest;
      if (p.tick) p.tick(dt);
      if (p.lightSpec && makeLight) {
        const { offset, power } = p.lightSpec;
        _vecScratch.set(offset[0], offset[1], offset[2]);
        p.obj.localToWorld(_vecScratch);
        (p.light ??= makeLight(p.lightSpec)).move(_vecScratch, power);
      }
    }
  }

  function inTheWay(p, at) {
    const dx = at.x - p.x,
      dz = at.z - p.z,
      reach = Math.hypot(dx, dz);
    if (reach < 0.5) return false;
    const ux = dx / reach,
      uz = dz / reach;
    for (const name in solidRadii) {
      const entry = props[name];
      if (!entry?.obj.visible || entry.hand) continue;
      const r = solidRadii[name] * entry.s,
        ox = entry.obj.position.x - p.x,
        oz = entry.obj.position.z - p.z,
        along = ox * ux + oz * uz,
        aside = Math.abs(ox * uz - oz * ux);
      if (
        along > -r * 0.4 &&
        along < reach - 0.5 &&
        aside < r &&
        p.y + (at.y - p.y) * Math.max(0, along / reach) < entry.obj.position.y + 4 * entry.s
      )
        return true;
    }
    return false;
  }

  const placement = { show, wear, leave, inHand: holdInHand, lay, throwProp, roll, tie };
  return { props, add, remove, prepare, ...placement, hide, clear, moveTo, update, inTheWay, ...carry };
}
