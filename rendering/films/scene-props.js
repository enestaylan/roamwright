/**
 * Scene prop registry and kinematics: lazy construction and pre-warming by name, show/hide/move/spin,
 * single- and two-handed actor grips, vessel palm orientation, timed contact handoffs, catch and
 * tumbling ballistic throws, tied multi-actor props, and camera sightline occlusion checks.
 * @module
 */

import * as THREE from 'three';
import { placeWornProp } from '../people/worn-props.js';
import { sstep } from '../../math/numbers/scalar.js';
import { sampleBallisticArc } from '../../motion/physics/ballistic-arc.js';
import { cupShare, cupTaken, levelCups } from '../../motion/people/cup-in-hand.js';
import { createPropCarry } from '../../motion/people/prop-carry.js';
import { advanceTranslation, createPropCarriers } from './prop-carriers.js';
import { createPropContact } from '../../motion/people/prop-contact.js';
import { createPropRoll } from '../../motion/physics/prop-roll.js';
import { createScenePropRemoval } from './scene-prop-removal.js';
import { createPropSightline } from '../camera/prop-sightline.js';
import { createPropTops } from './prop-tops.js';
import { overFrames } from '../../runtime/frames/in-steps.js';

const SMALL_GRIP = 0.012, // default finger grip radius in metres
  MOUTH = new THREE.Vector3(0, 0.1, 0.09), // mouth offset from head bone in figure units
  BEFORE_PALM = 0.5,
  UP = new THREE.Vector3(0, 1, 0);

/**
 * Creates a named scene prop registry bound to `scene` and actor hand/IK helpers.
 * A two-handed load can give its left and right palm centres as two `[x, y, z]` points in its own unscaled frame
 * (`userData.carryGrips`). A load without fixed contact points can give a grip half-span in metres (`carrySpan`).
 * `carryOffset` places the origin in the carrier's frame and `carryYaw` adds a turn in radians.
 * A cup, mug or bowl gives how high over its origin a hand goes round it and where its foot is (`userData.cup`, `{ held, foot }`, metres; `grip` its
 * radius there): it is held level by its side, and set down on its foot. A handle stands along its `+X`.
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
 * @param {() => object[] | undefined} [options.getTops] The furniture tops of the place shown, told of the boards and sides of the props that stand there or carry people.
 * @param {(actor: object, radius: number, snap: boolean, left?: boolean) => boolean} [options.closeHand] Closes an actor's fingers around a held prop.
 * @param {(actor: object, left?: boolean) => void} [options.openHand] Opens an actor's hand when releasing a prop.
 * @param {(actor: object, radius: number, out: THREE.Vector3, left?: boolean) => void} [options.inHand] Writes world grip position inside an actor's hand.
 * @param {Function} [options.reachArm] Two-bone arm IK solver for timed handoffs and placements.
 * @param {(light: object) => { move: (position: THREE.Vector3, power: number) => void, release: () => void }} [options.makeLight]
 * Attaches a prop's `userData.light` record to an existing light budget. The record supplies a local `offset` and a `power`.
 * @param {(object: object | null) => void} [options.onCarrier] Told of the prop that carries the cast (null: none now), for what
 * must know that it moves under them: temporal anti-aliasing's `carryHistory`.
 * @returns {object} Prop registry controller. `makerOf(name, space)` resolves to what makes a prop, or null when nothing does.
 * `carrierPosition(name)` registers a translating prop and returns its
 * live position. wear(name, actor, joint) attaches a garment to a bone until it is taken or thrown; leave(name) lets it stay where
 * it is. Call `advanceCarriers(dt)` before updating its passengers. `guideHands(dt)` brings hands to what they take up or set down:
 * give it to a cast's `guideLimbs`, so that their arms stay out of the table; without it `update(dt)`, once the cast is posed, does.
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
  getTops = () => undefined,
  closeHand = () => true,
  openHand = () => {},
  inHand = (a, _r, out) => out.set(a.x, a.y + 1.1, a.z),
  reachArm = () => {},
  makeLight = null,
  onCarrier = undefined,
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
    propTops = createPropTops(getTops),
    contactHelpers = { inHand, closeHand, openHand, reachArm, groundAt },
    { clearCarriers, ...carry } = createPropCarriers(name => propOf(name), onCarrier);

  function add(name, obj, spin = spins[name] || 0) {
    obj.visible = false;
    propTops.read(obj);
    if (!obj.name) obj.name = name;
    scene?.add(obj);
    props[name] = {
      obj,
      made: obj.quaternion.clone(), // how it is turned as it is made: so it lies again whenever a scene begins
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
      guided: false,
      carrier: false,
      worn: null,
      replaces: null,
      tick: obj.userData.tick || null,
      roll: null,
      rollRest: 0,
      light: null,
      lightSpec: obj.userData.light || null,
      vessel: obj.userData.vessel || null,
      cup: obj.userData.cup || null,
      cupWith: null, // whose hand has been told that it holds this cup, and which
      cupLeft: false,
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

  // Tells the hand a cup is in that it holds one, and the hand it was in that it does not.
  function tellHand(prop) {
    if (!prop.cup) return;
    const holder = prop.obj.visible && !prop.onForearm ? prop.hand : null;
    if (prop.cupWith && (prop.cupWith !== holder || prop.cupLeft !== prop.left)) cupTaken(prop.cupWith, prop.cupLeft, null);
    prop.cupWith = holder;
    prop.cupLeft = prop.left;
    if (holder) cupTaken(holder, prop.left, (prop.cup.held - prop.cup.foot) * prop.s);
  }

  function letGo(prop) {
    prop.bone = null;
    prop.contact = null;
    const previous = prop.hand;
    if (previous) {
      if (!prop.onForearm) openHand(previous, prop.left);
      supportGrip(prop, false, false);
    }
    prop.hand = null;
    prop.onForearm = false;
    tellHand(prop);
    syncCarryingProp(previous);
  }

  function supportGrip(prop, hold, snap) {
    if (hold === prop.takenOther) return;
    if (hold) prop.takenOther = closeHand(prop.hand, prop.grip * prop.s, snap, !prop.left);
    else {
      openHand(prop.hand, !prop.left);
      prop.takenOther = false;
    }
  }

  // What makes a prop: the space's own maker, the world's, or one fetched. Null when nothing makes a prop of that name.
  async function makerOf(name, sp) {
    return sp?.propMakers?.[name] ?? makers[name] ?? (await resolveAsyncMaker?.(name)) ?? null;
  }

  async function buildSceneProp(name, sp) {
    if (props[name]?.warmed) return;
    let obj = props[name]?.obj ?? sp?.props?.[name];
    if (!obj) {
      const make = await makerOf(name, sp);
      if (!make) throw new Error('Unknown scene prop ' + name);
      obj = make();
    }
    if (warmShaders) await warmShaders(obj);
    if (anyFrameDrawn()) await overFrames(propTops.readWork(obj));
    const prop = props[name] ?? add(name, obj, spins[name] || 0);
    prop.warmed = true;
    if (!anyFrameDrawn() || !handToCard) return;
    // The uploader exposes the group before the scene enters its space. Its effects start with the scene.
    prop.warming = true;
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
      if (!prop.hand && !prop.tw) obj.visible = false;
      prop.warming = false;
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

  function clearRoll(p) {
    p.roll = null;
    p.rollRest = 0;
  }

  function show(name, x, y, z, s = 1) {
    const p = propOf(name);
    p.obj.position.set(x, y, z);
    p.obj.scale.setScalar(s);
    if (p.obj.userData.rollRadius) p.obj.quaternion.identity();
    p.obj.visible = true;
    p.tw = null;
    clearRoll(p);
    p.s = s;
    letGo(p);
    propTops.stand(p.obj);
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
    clearRoll(p);
  }

  function holdInHand(name, actor, scale = 1, seconds = 0, how) {
    const prop = propOf(name);
    clearRoll(prop);
    if (seconds && prop.obj.visible) {
      if (how === 'catch' && prop.hand) {
        const start = prop.obj.position.clone();
        letGo(prop);
        prop.tw = { start, catchBy: actor, t: 0, dur: seconds };
        return;
      }
      prop.contact = createPropContact(
        prop,
        seconds,
        {
          // a worn piece is reached for where its joint carries it, and stays on the joint until the hand has it
          at: prop.hand ? null : prop.bone ? prop.obj.position : prop.obj.position.clone(),
          to: actor,
          toLeft: how === 'left',
          slideHeight: how?.slideHeight,
          turn: prop.obj.userData.blade ? prop.obj.quaternion.clone() : null,
        },
        contactHelpers,
      );
      return;
    }
    prop.obj.scale.setScalar(scale);
    prop.obj.visible = true;
    prop.tw = null;
    prop.s = scale;
    letGo(prop);
    prop.hand = actor;
    prop.left = how === 'left';
    prop.onForearm = how === 'forearm';
    // The prop stands in for the first owner's gear for the rest of the scene, even if they pass it on.
    if (!prop.replaces && !actor.sceneItemStored && prop.obj.userData.replaces && prop.obj.userData.replaces === actor.def.look.item) {
      prop.replaces = actor;
      actor.sceneItemStored = true;
    }
    syncCarryingProp(actor);
    if (prop.obj.userData.worn === actor.def.look.item && prop.obj.userData.worn && actor.sheath) {
      prop.worn = actor.sheath;
      prop.worn.scale.setScalar(0.001);
    }
    prop.taken = prop.onForearm || closeHand(actor, prop.grip * scale, false, prop.left);
    supportGrip(prop, prop.twoHanded && !prop.onForearm && !prop.obj.userData.blade, false);
  }

  function tie(name, list) {
    const p = propOf(name);
    p.obj.position.set(0, 0, 0);
    p.obj.scale.setScalar(1);
    p.obj.userData.tie(list);
    p.obj.visible = true;
    p.tw = null;
    clearRoll(p);
    letGo(p);
  }

  function hide(name) {
    const prop = props[name];
    if (!prop) return;
    prop.obj.visible = false;
    propTops.takeAway(prop.obj);
    prop.tw = null;
    clearRoll(prop);
    prop.light?.release();
    prop.light = null;
    if (prop.replaces) {
      prop.replaces.sceneItemStored = false;
      prop.replaces = null;
    }
    if (prop.worn) {
      prop.worn.scale.setScalar(1);
      prop.worn = null;
    }
    letGo(prop);
  }

  function clear() {
    for (const k in props) {
      hide(k);
      props[k].obj.quaternion.copy(props[k].made);
    }
    clearCarriers();
  }

  function moveTo(name, x, y, z, s, dur) {
    const p = propOf(name),
      o = p.obj;
    letGo(p);
    clearRoll(p);
    p.tw = { x0: o.position.x, y0: o.position.y, z0: o.position.z, s0: o.scale.x, x, y, z, s, t: 0, dur };
  }

  // A cup stands in the hand along the way from its little finger to its thumb, its handle, if it has one, out of the palm.
  function cupInHand(prop) {
    const wrist = prop.left ? prop.hand.handL : prop.hand.handR,
      hand = wrist.matrixWorld;
    levelCups(prop.hand, 0); // (a hand that reaches has moved since its figure was posed)
    inHand(prop.hand, prop.grip * prop.s, prop.obj.position, prop.left);
    _neck
      .setFromMatrixColumn(hand, 2)
      .normalize()
      .lerp(UP, 1 - cupShare(prop.hand, prop.left))
      .normalize();
    _palm.setFromMatrixColumn(hand, 0).multiplyScalar(prop.left ? 1 : -1);
    _palm.addScaledVector(_neck, -_palm.dot(_neck)).normalize();
    _wide.crossVectors(_palm, _neck);
    prop.obj.quaternion.setFromRotationMatrix(_turn.makeBasis(_palm, _neck, _wide));
    prop.obj.position.addScaledVector(_neck, -prop.cup.held * prop.s);
  }

  function vesselInHand(prop, a) {
    const hand = a.handR.matrixWorld,
      object = prop.obj,
      { wide, tall, thin } = prop.vessel;
    _palm.setFromMatrixColumn(hand, 0).normalize().negate();
    _arm.setFromMatrixColumn(hand, 1).normalize();
    a.head.updateWorldMatrix(false, false);
    a.head.localToWorld(_mouth.copy(MOUTH)).sub(object.position).normalize();
    _neck.copy(_mouth).addScaledVector(_palm, -_mouth.dot(_palm));
    const aside = _neck.length();
    if (aside < BEFORE_PALM) _neck.addScaledVector(_wide.setFromMatrixColumn(hand, 2).normalize(), BEFORE_PALM - aside);
    _neck.normalize();
    _wide.crossVectors(_neck, _palm);
    object.quaternion.setFromRotationMatrix(_turn.makeBasis(_wide, _neck, _palm));
    const below = Math.hypot(tall * _neck.dot(_arm), wide * _wide.dot(_arm));
    object.position.addScaledVector(_arm, (below - thin) * prop.s);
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
    clearRoll(p);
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
    const prop = propOf(name);
    clearRoll(prop);
    if (!prop.obj.visible) {
      // A hidden prop placed directly starts visible at its resting mark.
      prop.obj.position.set(x, y, z);
      prop.obj.quaternion.setFromAxisAngle(UP, yaw);
      prop.obj.visible = true;
      prop.tw = null;
      if (!prop.hand) return letGo(prop);
    }
    const at = _vecScratch.set(x, y, z).clone(),
      turn = _quatScratch.setFromAxisAngle(UP, yaw).clone();
    prop.contact = createPropContact(prop, seconds, { at, turn }, contactHelpers);
  }

  function fillList() {
    if (propList.length === 0) for (const k in props) propList.push(props[k]);
  }

  // A hand that takes a prop up, gives it or sets it down goes a step further on its way.
  function advanceContact(p, dt) {
    const { from, to } = p.contact;
    // The contact solver owns the reaching arms. Release the support grip while its owner is still the giver.
    supportGrip(p, false, false);
    if (p.contact.advance(dt)) p.contact = null;
    syncCarryingProp(from);
    syncCarryingProp(to);
  }

  // The same for a cast's `guideLimbs`: before the arms are eased and kept out of the furniture, and out of the props that stand
  // about or carry people, wherever these are by now. `update` then only carries the props.
  function guideHands(dt) {
    fillList();
    for (let i = 0; i < propList.length; i++) {
      const p = propList[i];
      if (p.warming || !p.obj.visible) continue;
      propTops.follow(p.obj, !(p.hand || p.bone || p.roll || p.contact || p.tw?.start));
      if (!p.contact) continue;
      advanceContact(p, dt);
      p.guided = true;
    }
  }

  function update(dt) {
    fillList();
    for (let i = 0; i < propList.length; i++) {
      const prop = propList[i];
      tellHand(prop);
      if (prop.warming || !prop.obj.visible) continue;
      if (prop.spin) prop.obj.rotation.y += prop.spin * dt;
      if (prop.contact && !prop.guided) advanceContact(prop, dt);
      prop.guided = false;
      if (prop.bone) {
        placeWornProp(prop);
      } else if (prop.hand) {
        const wrist = prop.left ? prop.hand.handL : prop.hand.handR;
        const elbow = prop.left ? prop.hand.foreL : prop.hand.foreR,
          carrying = prop.hand.pose === 'carry',
          twoHands = prop.twoHanded && !prop.onForearm && !prop.contact;
        supportGrip(prop, twoHands && (carrying || !prop.obj.userData.blade), true);
        if (prop.onForearm && wrist && elbow) {
          wrist.getWorldPosition(prop.obj.position);
          elbow.getWorldPosition(_elbow);
          prop.obj.position.lerp(_elbow, 0.27);
        } else {
          if (!prop.taken) prop.taken = closeHand(prop.hand, prop.grip * prop.s, true, prop.left);
          inHand(prop.hand, prop.grip * prop.s, prop.obj.position, prop.left);
        }
        if (twoHands && carrying && prop.hand.handL && prop.hand.handR) {
          placeCarriedProp(prop);
        } else if (prop.obj.userData.blade && wrist) {
          const heldFrame = prop.replaces === prop.hand && !prop.left ? (prop.hand.itemR ?? wrist) : wrist;
          heldFrame.getWorldQuaternion(prop.obj.quaternion);
          const c = prop.contact;
          if (c?.turn) {
            const u = c.phase;
            if (!c.to) prop.obj.quaternion.slerp(c.turn, c.approach);
            else if (prop.hand === c.from) c.turn.copy(prop.obj.quaternion);
            else prop.obj.quaternion.slerp(c.turn, 1 - sstep(0.55, 1, u));
          }
        } else if (prop.cup && wrist) cupInHand(prop);
        else if (prop.vessel && prop.hand.head) vesselInHand(prop, prop.hand);
        else if (!prop.spin) prop.obj.quaternion.setFromAxisAngle(UP, prop.hand.yaw);
      } else if (prop.roll) {
        if (prop.roll(dt)) prop.roll = null;
      } else if (prop.tw) {
        const move = prop.tw;
        if (move.end || move.catchBy || !prop.carrier) move.t += dt;
        const u = Math.min(1, move.t / move.dur);
        if (move.catchBy) {
          inHand(move.catchBy, prop.grip * prop.s, _catchPoint);
          sampleBallisticArc(prop.obj.position, move.start, _catchPoint, u, move.dur);
          if (u === 1) {
            prop.hand = move.catchBy;
            prop.left = false;
            syncCarryingProp(prop.hand);
            prop.taken = closeHand(prop.hand, prop.grip * prop.s, false);
          }
        } else if (move.end) {
          sampleBallisticArc(prop.obj.position, move.start, move.end, u, move.dur);
          const yaw = Math.atan2(move.end.x - move.start.x, move.end.z - move.start.z);
          if (move.tumble) prop.obj.rotation.set(u * 10.5, yaw, u * 3.8);
          if (u >= 1 && move.dropToGround) {
            const gx = move.end.x + Math.sin(yaw) * 0.34,
              gz = move.end.z + Math.cos(yaw) * 0.34,
              gy = groundAt(gx, gz) + 0.035;
            prop.tw = {
              start: move.end.clone(),
              end: _vecScratch.set(gx, gy, gz).clone(),
              tumble: false,
              dropToGround: false,
              t: 0,
              dur: 0.36,
            };
            prop.obj.rotation.set(0, yaw + 0.55, 0);
            if (prop.obj.userData.foldOnLanding) prop.obj.scale.set(prop.s * 1.2, prop.s * 0.025, prop.s * 1.25);
            continue;
          }
        } else if (!prop.carrier) advanceTranslation(prop, move, u);
        if (u >= 1) prop.tw = null;
      } else if (prop.rollRest) prop.obj.position.y = groundAt(prop.obj.position.x, prop.obj.position.z) + prop.rollRest;
      if (prop.tick) prop.tick(dt);
      if (prop.lightSpec && makeLight) {
        const { offset, power } = prop.lightSpec;
        _vecScratch.set(offset[0], offset[1], offset[2]);
        prop.obj.localToWorld(_vecScratch);
        (prop.light ??= makeLight(prop.lightSpec)).move(_vecScratch, power);
      }
    }
  }

  const placement = { show, wear, leave, inHand: holdInHand, lay, throwProp, roll, tie };
  return {
    props,
    add,
    remove,
    makerOf,
    prepare,
    ...placement,
    hide,
    clear,
    moveTo,
    guideHands,
    update,
    inTheWay: createPropSightline(props, solidRadii),
    ...carry,
  };
}
