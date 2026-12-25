/**
 * A horse, a cow or another hoofed beast of a breed as a figure that is told in words what it does: it walks, trots and gallops by how fast it is moved, grazes,
 * lies down and gets up, rears or tosses its horns, turns its head to a point, and falls by its own weight.
 * @level whole
 * @module
 */
import * as THREE from 'three';
import { BREED_DETAIL, PLAIN_CLOTH } from '../../geometry/animals/family-hoofed.js';
import { cycleDelta } from '../../math/numbers/periodic.js';
import { TAU, clamp } from '../../math/numbers/scalar.js';
import { horsePose } from '../../motion/animals/animal-bearing.js';
import {
  HORSE_LIE_SECONDS,
  HORSE_REAR_SECONDS,
  HORSE_RISE_SECONDS,
  HORSE_STAMP_SECONDS,
  HORSE_TOSS_SECONDS,
  SCENE_HORSE_IDLE,
  standingAct,
} from '../../motion/animals/horse-action.js';
import { HorseFall } from '../../motion/animals/horse-fall.js';
import { rigCattle } from './animal-cattle-figure.js';
import { rigHorse } from './animal-horse-figure.js';
import { creatureMaterial } from './creature-material.js';

const BETWEEN = 1.1, // seconds between two blows, or two stamps, of one that goes on with them
  ROLLS_BACK = 1.6, // radians a second one that was thrown comes back onto its breast
  NECK_TURNS = 1.1, // radians it turns its head to a point at the most
  HEAD_SHARE = 0.87, // what the bearing's turn of the head is to the angle all the joints of the neck make of it
  LOOKS_ROUND = 3; // a second, how soon it has turned its head

/** How each strikes: a horse goes up on its hind legs, one with horns throws them up. */
const BLOWS = { horse: ['rear', HORSE_REAR_SECONDS], cattle: ['toss', HORSE_TOSS_SECONDS] };

const rigged = {
  horse: ({ numbers, coat, tack, options }, material, [far, near]) =>
    rigHorse(material, {
      ...{ hex: coat.color, cloth: tack?.cloth ?? PLAIN_CLOTH, tack: !!tack, build: numbers, marked: coat.seed ?? true },
      ...{ detail: BREED_DETAIL, parts: [near, far], options, apart: true },
    }),
  cattle({ numbers, options }, material, [far, near]) {
    const beast = rigCattle(numbers, [near, far], options, true);
    beast.mesh.material = beast.farMesh.material = material;
    return beast;
  },
};

/**
 * One hoofed beast.
 *
 * @param {object} breed What `breedKind` (geometry/animals/breeds.js) gives.
 * @param {object} options
 * @param {THREE.Material} [options.material] What it is drawn with; `creatureMaterial` if not given.
 * @param {[object, object]} options.skins Its far and its near skin, as `breedSkins` makes them.
 * @param {number} options.seed 0 to 1: which leg it rests, and when it does what it does by itself.
 * @param {number} options.size Its size against its kind's.
 * @returns {{ group: THREE.Group, hi: THREE.SkinnedMesh, lo: THREE.SkinnedMesh, rig: object, beast: object, move: (dt: number, act: object, ground?: Function) => void }}
 *   `hi` and `lo`, its near and its far skin, one of them shown; `beast`, what `rigHorse` or `rigCattle` gives, with a horse's `seat`; `move`, as
 *   `createCreature` has it.
 */
export function createOne(breed, { material = creatureMaterial(), skins, seed, size }) {
  const beast = rigged[breed.family](breed, material, skins),
    { mesh, farMesh, rig } = beast,
    group = new THREE.Group(),
    [blow, blowLasts] = BLOWS[breed.family],
    cue = { kind: 'idle', time: 0, fall: new HorseFall() },
    placed = { aside: 0, up: 0 };
  let t = 40 * seed,
    fell = false,
    slid = 0; // metres it went on as it fell
  rig.seed = 100 * seed;
  farMesh.castShadow = farMesh.receiveShadow = true;
  farMesh.boundingSphere = mesh.boundingSphere;
  farMesh.visible = false;
  group.add(mesh, farMesh);
  group.scale.setScalar(size);

  // A thing it does again and again while it is told to.
  function again(kind, lasts, dt) {
    if (cue.kind !== kind) cue.time = -dt;
    cue.kind = kind;
    cue.time = (cue.time + dt) % (lasts + BETWEEN);
    return cue.time < lasts ? cue : SCENE_HORSE_IDLE;
  }

  function down(dt, killed) {
    const { fall } = cue;
    if (!fell) {
      fall.begin({
        ...{ leg: rig.leg, depth: rig.o.lieDepth, speed: Math.max(0, rig.v), side: seed < 0.5 ? 1 : -1, killed, seed },
      });
      fell = true;
      slid = 0;
    }
    if (killed) fall.killed = true;
    slid += fall.step(dt);
    beast.down = fall.slack > 0 ? 1 : 0;
    cue.kind = 'founder';
    return cue;
  }

  // Onto its breast again, if it lay on its side, and up on its legs.
  function up(dt) {
    const { fall } = cue;
    beast.down = 0;
    if (fell && fall.over > 0) {
      fall.over = Math.max(0, fall.over - ROLLS_BACK * dt);
      fall.neck = Math.max(0, fall.neck - ROLLS_BACK * dt);
      fall.slack = fall.kick = 0;
      return cue;
    }
    if (fell || cue.kind === 'lie') {
      // from as far down as it had come
      const left = fell ? 1 : Math.min(1, cue.time / HORSE_LIE_SECONDS);
      cue.time = (1 - left) * HORSE_RISE_SECONDS;
      cue.kind = 'rise';
      fell = false;
    }
    cue.time += dt;
    if (cue.time >= HORSE_RISE_SECONDS) cue.kind = 'idle';
    return cue;
  }

  function cueOf(dt, act) {
    if (act.dead || act.floored) return down(dt, !!act.dead);
    if (!fell && (act.rest || act.sit)) {
      if (cue.kind === 'rise') cue.time = Math.max(0, (1 - cue.time / HORSE_RISE_SECONDS) * HORSE_LIE_SECONDS);
      else if (cue.kind !== 'lie') cue.time = 0;
      cue.kind = 'lie';
      cue.time = Math.min(HORSE_LIE_SECONDS, cue.time + dt);
      return cue;
    }
    if (fell || cue.kind === 'lie' || cue.kind === 'rise') return up(dt);
    if (act.strike) return again(blow, blowLasts, dt);
    if (act.guard) return again('stamp', HORSE_STAMP_SECONDS, dt);
    cue.kind = 'idle';
    return rig.moving || act.graze || act.watch ? SCENE_HORSE_IDLE : standingAct(rig.seed, t);
  }

  function lookTo(point, dt) {
    const { position, rotation } = group,
      yaw = point ? cycleDelta(rotation.y, Math.atan2(point.x - position.x, point.z - position.z), TAU) : 0,
      // what is behind it does not have it wring its neck
      goal = clamp(yaw, -NECK_TURNS, NECK_TURNS) * HEAD_SHARE;
    beast.look = (beast.look ?? 0) + (goal - (beast.look ?? 0)) * Math.min(1, LOOKS_ROUND * dt);
  }

  return {
    ...{ group, hi: mesh, lo: farMesh, rig, beast, height: 1.25 * breed.high * size },
    move(dt, act, ground) {
      t += dt;
      const now = cueOf(dt, act),
        lying = now.kind === 'founder',
        { fall } = cue;
      if (lying) fall.place(placed);
      mesh.rotation.z = lying ? -fall.side * fall.over : 0;
      mesh.position.set(lying ? fall.side * placed.aside : 0, lying ? placed.up : 0, lying ? slid : 0);
      farMesh.rotation.z = mesh.rotation.z;
      farMesh.position.copy(mesh.position);
      lookTo(lying || now.kind === 'lie' ? null : act.watch, dt);
      beast.graze = act.graze ? 1 : 0;
      group.updateWorldMatrix(true, true);
      horsePose(beast, dt, t, 0, null, ground, now);
    },
  };
}
