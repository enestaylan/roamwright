/**
 * Spares the posing of a cast's actors that the camera does not see: one wholly outside the view is posed one frame in several,
 * and given at once the time of the frames it was not posed, so it moves as far as if it had been posed each frame.
 *
 * ```js
 * const spare = createPoseSpare(4); // one frame in four for whoever is not seen
 * ```
 *
 * @level world
 * @need a film with a large cast that does not pose who is out of the picture
 * @module
 */
import * as THREE from 'three';

const OFF_SCREEN_BALL = 3; // metres (at the figure's own scale) round a body's middle that must lie wholly outside the view

/**
 * A pose spare for a cast manager's frame loop: `begin(camera)` once a frame, then `owed(actor, dt)` for each actor about to
 * be posed. An actor's turn among the frames is set by its place in the cast (`castIndex`), so the spared ones are spread over
 * the frames; one resting on its way to being stilled (`restFrames`) is posed each frame, so it is baked as it stands.
 * @param {number | (() => number)} every - Frames to one pose for an actor off screen (a preset's own, read each frame when a
 *   function); 1 poses every actor every frame.
 * @returns {{ rememberTurn: () => (() => void), begin: (camera: THREE.Camera) => void, owed: (actor: object, dt: number) => number }} `owed` gives the seconds to
 *   pose the actor by now (its own `dt` and those of the frames it was spared), or -1 when it is spared this frame.
 */
export function createPoseSpare(every) {
  const view = new THREE.Frustum(),
    viewProjection = new THREE.Matrix4(),
    ball = new THREE.Sphere();
  let turn = 0,
    step = 1;
  // whether the actor's body (a ball round its middle) lies wholly outside the view set up for this frame
  const offScreen = a => {
    const size = a.group.scale.y;
    ball.center.set(a.x, a.y + size, a.z);
    ball.radius = OFF_SCREEN_BALL * size;
    return !view.intersectsSphere(ball);
  };
  return {
    // A replay must spare exactly the same actors on its first frame.
    rememberTurn() {
      const start = turn;
      return () => {
        turn = start;
      };
    },
    begin(camera) {
      step = typeof every === 'function' ? every() : every;
      if (!(step > 1) || !camera?.projectionMatrix) {
        step = 1;
        return;
      }
      camera.updateMatrixWorld();
      view.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      turn++;
    },
    owed(a, dt) {
      const owed = (a.poseOwed ?? 0) + dt;
      if (step > 1 && !a.restFrames && (turn + a.castIndex) % step !== 0 && offScreen(a)) {
        a.poseOwed = owed;
        return -1;
      }
      a.poseOwed = 0;
      return owed;
    },
  };
}
