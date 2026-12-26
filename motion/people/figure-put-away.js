/**
 * What a hand carries, put away: a crossbow, a staff, a spear or a cane slung on the back, laid on the ground, or let fall, and
 * taken up again. The acts do it as their hand comes to the place (`sheathe`, `putDown`, `letFall`, and `draw`, `pickUp` to have
 * it again: figure-acts.js); from there the thing goes to where it lies by degrees, and what falls falls as fast as things do.
 * What a dead hand lets go of falls the same way (figure-own-gear.js).
 *
 * Lengths are metres in the world and figure units on the back; `a.away` keeps where a thing is while it is not in the hand.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { CHEST } from '../../geometry/bodies/figure-bones.js';
import { acrossOf } from '../bodies/body-side.js';

const GRAVITY = 9.8,
  LIES_AT = 0.03, // metres what lies on the ground is over it: half a haft's thickness
  FALL_ASIDE = 0.3, // metres beside the foot a thing let fall comes down,
  LAID_ASIDE = 0.34, // and one laid down by its owner,
  LAID_AHEAD = 0.42,
  TO_BACK = 0.34, // seconds from the hand over the shoulder to the back, and from there to the hand
  TO_GROUND = 0.28, // from the stooping hand to the ground, and up into it
  LEAST_FALL = 0.12,
  // on the back: the middle of the grip beside the spine, up the body and behind it, and the way the thing runs, its head up
  // over the right shoulder
  ON_BACK = { at: [0.02, 1.2, -0.2], along: [0.42, 0.9, -0.05] };
const ALONG = new THREE.Vector3(0, 0, 1), // what a hand holds runs along its bone's z
  _way = new THREE.Vector3(),
  _at = new THREE.Vector3(),
  _turn = new THREE.Quaternion(),
  _flat = new THREE.Euler(0, 0, 0, 'YXZ');

/**
 * Where a thing goes as a hand lets go of it: `to` is 'back', 'ground' or 'fall'; or, as it takes it again, 'hand'. Told by an
 * act's cue; the next frame begins it (createPutAway's `step`).
 * @param {object} a - The actor.
 * @param {'back'|'ground'|'fall'|'hand'} to
 */
function sendThing(a, to) {
  if (!a.hold || a.hold.stow || a.hold.bow || !a.itemR || a.drop || a.gearTaken) return; // a blade has its sheath, a bow its own ways
  if (to === 'hand' ? !a.away : a.away) return;
  if (to === 'hand') a.away.next = to;
  else a.away = { to, next: to, going: null, home: null, from: null, t: 0, span: 0, fall: null, position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: 1 }; // prettier-ignore
}

/**
 * Whether what the actor carries is out of the hand just now, on the back, on the ground or on its way.
 *
 * @param {object} a The figure.
 */
const isAway = a => !!a.away;

/**
 * Sizes what an actor holds, wherever it is: a thing that has left a right-handed body for the world keeps that body's mirror
 * (body-side.js), or its faces would be drawn inside out.
 * @param {object} a - The actor.
 * @param {THREE.Object3D} item
 * @param {number} size
 */
function sizeThing(a, item, size) {
  const { away, drop } = a;
  item.scale.set(drop || away?.going === 'ground' || away?.going === 'fall' ? acrossOf(a) * size : size, size, size);
}

/**
 * @param {object} options
 * @param {function(object): THREE.Object3D} options.dropInto - What a thing on the ground lies in.
 * @param {(x: number, z: number) => number} options.ground - The ground's height (metres) at (x, z).
 * @returns {{ step: function(object, number): boolean, fallFrom: function(object, THREE.Vector3, THREE.Quaternion): object,
 *   fallOn: function(THREE.Object3D, object, number): boolean, takeBack: function(object): void }} step(a, dt): a frame of a
 *   thing being put away or taken up, true when it has just left the hand or come back to it; fallFrom(item, place, turn): the
 *   fall of an item, already in the world, to a place and a turn there; fallOn(item, fall, dt): a frame of it, true once it
 *   lies; takeBack(a): it is in the hand again at once, as at a scene's start.
 */
function createPutAway({ dropInto, ground }) {
  // The item's place in its parent now, and where it is to be, from which each frame is reckoned.
  function setOff(away, item, span) {
    away.from = { position: item.position.clone(), quaternion: item.quaternion.clone(), scale: item.scale.y };
    away.t = 0;
    away.span = span;
  }
  function toBack(a, away) {
    const bind = a.hi?.skeleton?.boneInverses?.[CHEST];
    a.chest.attach(a.itemR);
    away.position.fromArray(ON_BACK.at);
    if (bind) away.position.applyMatrix4(bind);
    away.quaternion.setFromUnitVectors(ALONG, _way.fromArray(ON_BACK.along).normalize());
    away.scale = a.itemSize ?? 1;
    setOff(away, a.itemR, TO_BACK);
  }
  // On the ground beside the right foot, along the way its owner faces.
  function toGround(a, away, aside, ahead) {
    const sy = Math.sin(a.yaw),
      cy = Math.cos(a.yaw),
      mirror = acrossOf(a),
      out = mirror * aside;
    dropInto(a).attach(a.itemR);
    const x = a.x + out * cy + ahead * sy,
      z = a.z - out * sy + ahead * cy,
      floor = a.fixY ?? ground(x, z);
    away.position.set(x, floor + LIES_AT, z);
    away.quaternion.setFromEuler(_flat.set(0, a.yaw + mirror * (0.5 - a.seed), 0));
    away.scale = a.itemR.scale.y;
    setOff(away, a.itemR, TO_GROUND);
  }
  function toHand(a, away) {
    const { home } = away;
    home.parent.attach(a.itemR);
    away.position.copy(home.position);
    away.quaternion.copy(home.quaternion);
    away.scale = home.scale;
    setOff(away, a.itemR, away.to === 'back' ? TO_BACK : TO_GROUND);
  }
  function begin(a, away) {
    const { itemR: item } = a;
    away.home ??= { parent: item.parent, position: item.position.clone(), quaternion: item.quaternion.clone(), scale: item.scale.y };
    away.to = away.next === 'hand' ? away.to : away.next;
    if (away.next === 'back') toBack(a, away);
    else if (away.next === 'hand') toHand(a, away);
    else if (away.next === 'ground') toGround(a, away, LAID_ASIDE, LAID_AHEAD);
    else {
      toGround(a, away, FALL_ASIDE, 0.1);
      away.fall = fallFrom(a.itemR, away.position, away.quaternion);
    }
    const back = away.next === 'hand';
    away.going = away.next;
    away.next = null;
    return back;
  }

  function step(a, dt) {
    const { away } = a;
    if (!away) return false;
    const began = away.next ? begin(a, away) || away.going !== 'hand' : false,
      item = a.itemR;
    if (away.fall) {
      if (fallOn(item, away.fall, dt)) {
        away.fall = null;
        away.t = away.span;
      }
      return began;
    }
    if (away.t >= away.span) return began;
    away.t += dt;
    const k = sstep(0, away.span, away.t);
    item.position.lerpVectors(away.from.position, away.position, k);
    item.quaternion.slerpQuaternions(away.from.quaternion, away.quaternion, k);
    sizeThing(a, item, away.from.scale + (away.scale - away.from.scale) * k);
    if (k >= 1 && away.going === 'hand') a.away = null;
    return began;
  }

  function takeBack(a) {
    const home = a.away?.home;
    a.away = null;
    if (!home) return;
    home.parent.add(a.itemR);
    a.itemR.position.copy(home.position);
    a.itemR.quaternion.copy(home.quaternion);
    sizeThing(a, a.itemR, home.scale);
  }

  function fallFrom(item, place, turn) {
    const drop = Math.max(0, item.position.y - place.y);
    return { t: 0, span: Math.max(LEAST_FALL, Math.sqrt((2 * drop) / GRAVITY)), at: item.position.clone(), turned: item.quaternion.clone(), place: place.clone(), turn: turn.clone() }; // prettier-ignore
  }
  function fallOn(item, fall, dt) {
    fall.t += dt;
    const u = Math.min(1, fall.t / fall.span);
    _at.lerpVectors(fall.at, fall.place, u);
    _at.y = fall.at.y + (fall.place.y - fall.at.y) * u * u;
    item.position.copy(_at);
    item.quaternion.copy(_turn.slerpQuaternions(fall.turned, fall.turn, u));
    return u >= 1;
  }
  return { fallFrom, fallOn, step, takeBack };
}

export { createPutAway, isAway, sendThing, sizeThing };
