/**
 * The visitor of a world that shows films: what the director asks of them (`runtime/films/scene-director.js`, its `visitor`). They let go
 * of what they hold down as a film begins, are remembered where they stood, set down there again or beside the film's place after it,
 * and have their own view back.
 *
 * ```js
 * import { createFilmVisitor } from 'roamwright/motion/films/film-visitor.js';
 *
 * const player = { x: 4, y: 1.7, z: 9, yaw: 0, pitch: 0 },
 *   guest = createFilmVisitor({ camera, player, space: () => ({ id: 'yard' }) });
 * const before = guest.whereabouts();
 * player.x = 90;
 * guest.goBack(before);
 * player.x; // 4
 * ```
 * @level world
 * @need a visitor who is handed to a film and set down again after it
 * @module
 */

/**
 * @param {object} options
 * @param {{ position: object, rotation: { order?: string } }} options.camera The view the visitor and the film share.
 * @param {{ x: number, y: number, z: number, yaw: number, pitch: number }} options.player The visitor's own record (`createPlayer`).
 * @param {() => object} options.space The space they are in; one that is `flyable` is come back to on the wing.
 * @param {(x: number, z: number, yaw: number) => void} [options.place] Sets them down at a point of the space.
 * @param {() => void} [options.applyCamera] Puts the camera at their eyes.
 * @param {() => boolean} [options.isFlying]
 * @param {(on: boolean) => void} [options.setFlying] Has them fly or walk, without telling them of it.
 * @param {{ clear: () => void }} [options.keys] The keys held down.
 * @param {{ x: number, y: number }} [options.pad] The touch stick.
 * @param {(actors: object[] | null, look?: object) => void} [options.gaze] Whom the people round a film look at; null for nobody.
 * @param {() => void} [options.onHandBack] The film is over and the view about to be theirs: what a film changed about the place is put back.
 * @param {() => void} [options.onView] The camera is at their eyes again: the ground there is made ready.
 * @param {number} [options.aside=6] Metres from a film's place, each way, at which who came for the film is set down after it.
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {{ eye: () => object, view: () => object, halt: () => void, whereabouts: () => object, goBack: (whereabouts: object) => void,
 *   standBy: (anchor: { x: number, z: number }) => void, gaze: Function, takeOver: () => void }}
 */
export function createFilmVisitor({
  camera,
  player,
  space,
  place = () => {},
  applyCamera = () => {},
  isFlying = () => false,
  setFlying = () => {},
  keys = null,
  pad = null,
  gaze = () => {},
  onHandBack = () => {},
  onView = () => {},
  aside = 6,
  host = globalThis,
}) {
  return {
    eye: () => camera.position,
    view: () => camera,
    halt() {
      keys?.clear();
      if (pad) pad.x = pad.y = 0;
      const page = host.document;
      if (page?.pointerLockElement) page.exitPointerLock();
    },
    whereabouts: () => ({ sp: space(), x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch, fly: isFlying() }),
    goBack(back) {
      setFlying(!!back.fly);
      player.x = back.x;
      player.y = back.y;
      player.z = back.z;
      player.yaw = back.yaw;
      player.pitch = back.pitch;
    },
    // beside the film's place, looking at it
    standBy(anchor) {
      setFlying(!!space().flyable);
      place(anchor.x + aside, anchor.z + aside, Math.atan2(aside, aside));
    },
    gaze,
    takeOver() {
      onHandBack();
      camera.rotation.order = 'YXZ';
      applyCamera();
      onView();
    },
  };
}
