/**
 * Dolls of wood in front of the courtyard, for the scenes page: a child, somebody with four arms, a troll and a giant walk round, each by its own
 * lengths and in its own mood, and the one in the middle does one movement after another, the last of them told by this page.
 * @module
 */
import * as THREE from 'three';
import { GeometryBuilder } from 'roamwright';
import { rod } from 'roamwright/geometry/shapes/rod.js';
import { jointsOf, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';
import { createMovement } from 'roamwright/motion/people/movement.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const AT = { x: 0.4, z: 10.2 }, // metres
  EACH = 3.2, // seconds the one in the middle takes over each
  WALKERS = [
    { round: 1.5, skeleton: skeletonOf({ high: 1.05 }), colour: [0.62, 0.3, 0.16], mood: 'glad' },
    { round: 2.3, skeleton: skeletonOf({ high: 1.9, shoulders: [1.43, 1.2] }), colour: [0.16, 0.34, 0.46], pace: 1.1, reach: 1.2 },
    { round: 3.2, skeleton: skeletonOf({ high: 2.3, arm: 1.35, leg: 0.8 }), colour: [0.24, 0.38, 0.18], mood: 'angry', weight: 0.8 },
    { round: 4.2, skeleton: skeletonOf({ high: 3.4 }), colour: [0.42, 0.34, 0.24], weight: 0.4 },
  ],
  TURN = [
    ['stand'],
    ['bow'],
    ['reach', { to: [0.35, 1.9, 0.35] }],
    ['reach', { to: [0.3, 0.45, 0.55] }],
    ['kneel'],
    ['ground'],
    ['salute'],
    ['jig', { reach: 1 }],
    ['fall', { seed: 0.3 }],
  ];

const SALUTE = { ra: -1.1, rz: 0.75, fr: -2.1 }; // radians: the arm up and out, the elbow bent
// This page's own two: one done once, by a table of moments, and one that goes on, by a function of the time.
defineKind('movement', 'salute', {
  title: 'Salute',
  act: [
    2.6,
    'right',
    [
      [0.25, SALUTE],
      [0.75, SALUTE],
    ],
  ],
});
defineKind('movement', 'jig', {
  title: 'Dance a jig',
  pose({ root, arms, legs }, { t, pace, reach }) {
    const beat = Math.sin(t * 9 * pace);
    root.position.y += 0.05 * Math.abs(beat) * reach;
    for (const { side, upper, fore } of arms) {
      upper.rotation.set(0.2, 0, side * 0.7);
      fore.rotation.x = -1.6;
    }
    for (const { side, thigh, shin } of legs) {
      const up = Math.max(0, side * beat) * reach;
      thigh.rotation.x = -0.9 * up;
      shin.rotation.x = 1.3 * up;
    }
  },
});

// A doll: a group for each joint, and the wood between it and the next.
function doll({ skeleton, colour, parent, material }) {
  const bones = {},
    lengths = new Map(skeleton.limbs.flatMap(({ bones: names, long }) => names.slice(0, 3).map((name, i) => [name, long[i]]))),
    thick = skeleton.high / 1.8;
  for (const { name, on, at } of jointsOf(skeleton)) {
    const bone = (bones[name] = new THREE.Group()),
      into = new GeometryBuilder(),
      down = new THREE.Matrix4().makeRotationX(Math.PI / 2), // a rod goes out along z, and a limb hangs
      up = new THREE.Matrix4().makeRotationX(-Math.PI / 2),
      long = lengths.get(name);
    bone.position.set(...at);
    (on ? bones[on] : parent).add(bone);
    const ring = (along, r, deep = r) => [along * thick, r * thick, deep * thick, colour];
    if (name === skeleton.trunk.head)
      rod(into, { at: up }, [ring(-0.02, 0.05), ring(0.05, 0.07, 0.08), ring(0.15, 0.09, 0.105), ring(0.24, 0.05, 0.06)], 10);
    else if (name === skeleton.trunk.chest)
      rod(into, { at: up }, [ring(-0.02, 0.12, 0.09), ring(0.2, 0.17, 0.11), ring(0.34, 0.06, 0.05)], 10);
    else if (name === skeleton.trunk.root) {
      const hips = skeleton.limbs[0].at[1] / thick;
      rod(
        into,
        { at: up },
        [ring(hips - 0.05, 0.1, 0.08), ring(hips + 0.06, 0.14, 0.1), ring(skeleton.chestAt / thick - 0.01, 0.1, 0.08)],
        10,
      );
    } else if (name.startsWith('foot')) into.box(0, -long, 0.06 * thick, 0.09 * thick, long * 0.8, 0.24 * thick, colour);
    else if (long) {
      const r = name.startsWith('leg') ? 0.062 : name.startsWith('shin') ? 0.05 : 0.038;
      rod(into, { at: down }, [ring(0, r * 0.8), ring(0.05, r), [long * 0.75, r * 0.8 * thick, r * 0.8 * thick, colour], [long * 0.97, r * 0.55 * thick, r * 0.55 * thick, colour]], 8); // prettier-ignore
    }
    if (into.count) into.mesh(material, bone, true);
  }
  return bones;
}

/**
 * Sets the dolls out.
 * @param {object} options
 * @param {THREE.Object3D} options.parent What they stand in.
 * @param {THREE.Material} options.material What they are drawn with, by the colours of their points.
 * @param {(x: number, z: number) => number} options.groundAt The ground's height, metres.
 * @returns {{ update: (seconds: number) => void }} Poses them all at a moment.
 */
export function addDolls({ parent, material, groundAt }) {
  const walkers = WALKERS.map(({ round, skeleton, colour, ...how }, i) => {
      const group = new THREE.Group();
      parent.add(group);
      return {
        group,
        round,
        from: i * 1.7,
        walk: createMovement('walk', { skeleton, bones: doll({ skeleton, colour, parent: group, material }), ...how }),
      };
    }),
    middle = new THREE.Group(),
    skeleton = skeletonOf(),
    bones = doll({ skeleton, colour: [0.55, 0.42, 0.24], parent: middle, material }),
    turn = TURN.map(([name, how]) => createMovement(name, { skeleton, bones, ...how }));
  parent.add(middle);
  middle.position.set(AT.x, groundAt(AT.x, AT.z), AT.z);
  return {
    update(seconds) {
      for (const { group, round, from, walk } of walkers) {
        const way = from + (walk.travels * seconds) / round,
          x = AT.x + round * Math.sin(way),
          z = AT.z + round * Math.cos(way);
        group.position.set(x, groundAt(x, z), z);
        group.rotation.y = way + Math.PI / 2;
        walk.pose(seconds);
      }
      const now = seconds % (EACH * turn.length);
      turn[Math.floor(now / EACH)].pose(now % EACH);
    },
  };
}
