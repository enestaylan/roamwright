/**
 * What one film keeps while it plays: which one it is, where it is set, how far it has come, where its lens is and what the visitor
 * goes back to. The director (`runtime/films/scene-director.js`), the performer, the stage and the shots all read and write this one
 * record, so none of them needs another to know where the film stands.
 *
 * ```js
 * import { createScenePlayback } from 'roamwright/rendering/films/scene-playback.js';
 *
 * const { playback, cues } = createScenePlayback();
 * playback.ev; // null: nothing plays
 * cues.nextIndex; // 0, the first step
 * ```
 * @level world
 * @need the state one film plays by, shared by all that play it
 * @module
 */
import * as THREE from 'three';
import { CueCursor } from '../../runtime/films/cue-cursor.js';

/**
 * @returns {{ playback: object, cues: CueCursor }} `cues`: the cursor over the film's steps. `playback`: `ev` (the film's record, null
 *   when none plays), `preparing`, `ready`, `paused`, `held` (its player holds the world still: paused, or seeking behind its curtain),
 *   `ending`, `replay`; `A` (where it is set, metres), `t` (seconds into it), `si` (its next step), `cap` (the caption showing, -1 for
 *   none), `spaceState` (the space's own state before a step raised another); `rig`, `p` and `l` (its camera, that one's place and what it
 *   looks at), `drawn` (metres it stands back on a narrow window, -1 before the first shot), `cut`, `blend`, `fromPos` and `fromQuat` (the
 *   visitor's own view, blended from), `back` (where they go back to) and `away` (who was sent off for it).
 */
export function createScenePlayback() {
  const cues = new CueCursor(),
    playback = {
      away: [],
      ev: null,
      preparing: null,
      ready: false,
      paused: false,
      held: false,
      spaceState: null,
      t: 0,
      get si() {
        return cues.nextIndex;
      },
      cap: -1,
      replay: false,
      back: null,
      A: { x: 0, y: 0, z: 0 },
      blend: 0,
      cut: false,
      fromPos: new THREE.Vector3(),
      fromQuat: new THREE.Quaternion(),
      rig: new THREE.PerspectiveCamera(),
      p: new THREE.Vector3(),
      l: new THREE.Vector3(),
      drawn: -1,
      ending: false,
    };
  return { playback, cues };
}
