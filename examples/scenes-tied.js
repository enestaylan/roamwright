/**
 * Three people who walk tied to one rope, for the scenes page.
 * @module
 */

import { createTiedRope } from 'roamwright/rendering/people/tied-rope.js';

// Three marching figures along the western edge of the courtyard tied together at the waist by a
// slack hemp rope (rendering/people/tied-rope.js) that sways and sags between them as they step.
const LINE_X = -6.2,
  SPAN = 1.65,
  WALK_SPAN = 2.4,
  SPEED = 0.42;

/**
 * Spawns three figures linked by `createTiedRope` and returns a per-frame updater.
 * @param {{ parent: import('three').Object3D, spawnActor: Function, actorList: Array<object>, groundAt: (x: number, z: number) => number }} options
 * @returns {{ update: (elapsed: number) => void }}
 */
export function addTiedDemo({ parent, spawnActor, actorList, groundAt }) {
  const looks = [
    { h: 1.0, w: 0.96, skin: 0xc29a78, hair: 0x2e2319, hairStyle: 'short', garb: 'tunic', c1: 0x7b6a52, c2: 0x3b3127 },
    { h: 0.97, w: 0.94, skin: 0xb28765, hair: 0x473322, hairStyle: 'long', garb: 'tunic', c1: 0x5c574d, c2: 0x332b24 },
    { h: 1.02, w: 0.98, skin: 0xc7a07e, hair: 0x3a2d22, hairStyle: 'short', garb: 'tunic', c1: 0x6f5a46, c2: 0x2e2721 },
  ];
  const captives = looks.map((look, i) => {
    const a = spawnActor(`captive${i + 1}`, look, LINE_X, -SPAN + i * SPAN, 0);
    a.pose = 'walk';
    a.speed = 0.72;
    actorList.push(a);
    return a;
  });
  const rope = createTiedRope({ most: 4, slack: 1.18 });
  rope.userData.tie(captives);
  parent.add(rope);

  return {
    update(elapsed) {
      const wave = Math.sin(elapsed * SPEED);
      const dir = Math.cos(elapsed * SPEED) >= 0 ? 0 : Math.PI;
      const baseZ = wave * WALK_SPAN;
      for (let i = 0; i < captives.length; i++) {
        const a = captives[i],
          z = baseZ + (i - 1) * SPAN,
          x = LINE_X + Math.sin(elapsed * 0.9 + i * 1.1) * 0.14;
        a.x = x;
        a.z = z;
        a.y = groundAt(x, z);
        a.yaw = dir;
        a.group.position.set(x, a.y, z);
        a.group.rotation.y = dir;
      }
      rope.userData.tick();
    },
  };
}
