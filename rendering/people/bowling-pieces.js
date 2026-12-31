/**
 * One rack drawn as instances of a single tenpin. The origin of a pin is
 * its foot, so the fall leaves its base on the boards.
 * @level place
 * @module
 */
import { InstancedMesh, Mesh, Object3D, Sphere } from 'three';
import { GeometryBuilder } from '../../geometry/builder/builder.js';
import { bowlingBall } from '../../geometry/props/ball-return.js';
import { tenpin } from '../../geometry/props/bowling-lanes.js';

/**
 * @param {object} game A mover from createBowlingGame with its `ball`, `bowling` rack and `figures`.
 * @param {import('three').Object3D} parent Group in world metres.
 * @param {import('three').Material} material The hall's lit finish.
 * @param {import('three').BufferGeometry} enamel Shared geometry of one pin.
 * @returns {object} A drawing updated after the player's pose.
 */
export function bowlingPieces(game, parent, material, enamel) {
  const { ball, bowling, figures } = game,
    { x, y, z, yaw, seed, grip, pins } = bowling,
    sphere = new GeometryBuilder(),
    rack = new InstancedMesh(enamel, material, pins.length),
    pose = new Object3D();
  bowlingBall(sphere, { seed });
  const mesh = new Mesh(sphere.build(), material);
  mesh.castShadow = rack.castShadow = true;
  rack.position.set(x, y, z);
  rack.rotation.y = yaw;
  rack.boundingSphere = new Sphere(undefined, 2); // includes the sweep into the pit
  pose.rotation.order = mesh.rotation.order = 'YXZ';
  mesh.rotation.y = yaw;
  parent.add(mesh, rack);
  let resting = false;
  return {
    follow(visible) {
      mesh.visible = visible && ball.on && (!ball.inHand || grip.frame >= 0);
      if (mesh.visible) {
        mesh.position.copy(ball.inHand ? grip : ball);
        mesh.rotation.x = ball.roll;
      }
      rack.visible = visible;
      if (!visible) return;
      const still = !figures[0].out || (pins[0].on && pins[0].tilt === 0 && pins[0].y === 0);
      if (resting && still) return;
      resting = still;
      rack.count = 0;
      for (let i = 0; i < pins.length; i++) {
        const p = pins[i];
        if (!p.on && !still) continue;
        pose.position.set(still ? p.across : p.x, still ? 0 : p.y, still ? -p.behind : p.z);
        pose.rotation.set(still ? 0 : -p.tilt, p.yaw, 0);
        pose.updateMatrix();
        rack.setMatrixAt(rack.count++, pose.matrix);
      }
      rack.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      rack.removeFromParent();
      rack.dispose();
    },
  };
}

/** @returns {import('three').BufferGeometry} Enamelled pin shared by all the games in a hall. */
export function pinGeometry() {
  const builder = new GeometryBuilder();
  tenpin(builder, {});
  return builder.build();
}
