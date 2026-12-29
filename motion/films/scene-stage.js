/**
 * A scene's stage: what its first second sets (its cast where the script puts them, its air, its clock and first steps) and what
 * its end clears (everything its steps changed in the world). The director begins and ends scenes with them; the scene player's
 * seek rewinds with both, so a scene taken back to its start stands as it stood when it began.
 *
 * ```js
 * const lamp = new THREE.Mesh(geometry, material);
 * const putBack = rememberPlace(lamp);
 * lamp.position.set(4, 0, 0); // a scene moves it
 * putBack();
 * ```
 *
 * @level world
 * @need everything back in its place after a film
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { sceneSeat } from '../../runtime/films/scene-script.js';
import { rememberCastMotion } from './cast-rewind.js';

// The ground at a scene's anchor is snow or ice as far as its linear albedo's luminance is this pale. Fresh snow and glacier
// ice reflect most of the light that falls on them, pale sand and dry turf much less.
const SNOW_PALE = [0.48, 0.6];

const runAll = (hooks, ...told) => {
  for (const hook of [hooks].flat()) hook(...told);
};

/**
 * Marks where something of the world's own hangs or stands, that a film can move.
 * @param {import('three').Object3D} object
 * @param {import('three').Vector3} [at] A place of its own that its motion is worked out from, where that is not the object's.
 * @returns {() => void} Puts it back, turned as it was.
 */
export function rememberPlace(object, at = object.position) {
  const place = at.clone(),
    { x, y, z } = object.rotation;
  return () => {
    at.copy(place);
    object.position.copy(place);
    object.rotation.set(x, y, z);
  };
}

/**
 * @param {object} options
 * @param {object} options.playback The scene being played: `ev` (its record), `A` (its anchor), `t`, `cap`, `spaceState`, `away` (who was sent off for it), `cut` and `blend` (how far its camera has come from the visitor's).
 * @param {{ reset: Function, advance: Function }} options.cues Cursor over the scene's steps (`runtime/films/cue-cursor.js`).
 * @param {(step: any[]) => void} options.runStep Performs one step (`motion/films/scene-performer.js`).
 * @param {(event: object, key: null, out: object) => void} options.anchorAt Writes where the scene is set into `out`.
 * @param {(height: any, x: number, z: number) => number} options.heightAt A height as the script writes it, in the world.
 * @param {(x: number, z: number, out: number[]) => number[]} [options.groundColour] The ground's linear colour; without it no
 *   scene stands on snow.
 * @param {Record<string, object>} options.actors Actor table by id.
 * @param {object} options.figures What moves the cast: `raiseActor`, `actorPlace`, `actorHome`, `settlePose`, `releaseCast`,
 *   `giveGear`, `setAfoot`, `setCarrier`, `linkActors`, `clearLinks`, `resetWear`, `motionOf`, and
 *   `rememberPoseTurn` (whose turn it is to be posed; answers what puts it back).
 * @param {() => number} [options.labelRange] Metres at which the cast's names are read, at most.
 * @param {object} options.air The day and weather a scene sets (`rendering/sky/day-cycle.js` reads them).
 * @param {{ elapsed: number }} options.clock The world's clock, in seconds.
 * @param {{ clear: () => void }} [options.fade] The scene's own fade (`runtime/films/scene-fade.js`), lifted as it ends.
 * @param {() => object} options.getSpace The space being shown.
 * @param {() => () => void} [options.rememberSky] Marks what of the world's own a script can move; answers what puts it back (`rememberPlace`, for one thing that hangs there).
 * @param {(share: number) => void} [options.onOvercast]
 * What runs at a moment is one function or a list of them, run in turn.
 * @param {Function | Function[]} [options.onPlaced] `(event)`: the cast and air are set, before the first steps: the crowds and the marks
 *   of an earlier scene are seen to.
 * @param {Function | Function[]} [options.onOpen] The first steps have run: the title card and captions stand as at a scene's start.
 * @param {Function | Function[]} [options.onClear] `(event, again)`: what the world keeps of a scene is cleared: props, beams,
 *   scars, fights, lights.
 * @param {(when: 'end' | 'begin', event: object) => void} [options.onAgain] A scene taken back ends, and begins, once more.
 * @returns {{ stage: Function, clear: Function, rewind: () => void, rememberOpening: () => void }} `stage(event, glide)` sets a
 *   scene's first second; `clear(event, again)` undoes it all, keeping the cast for a scene staged `again`; `rewind()` takes the
 *   scene being played back to its first second; `rememberOpening()` keeps, once a scene, how its cast stood then.
 */
export function createSceneStage({
  playback,
  cues,
  runStep,
  anchorAt,
  heightAt,
  groundColour,
  actors,
  figures,
  labelRange = () => Infinity,
  air,
  clock,
  fade,
  getSpace,
  rememberSky = () => () => {},
  onOvercast = () => {},
  onPlaced = [],
  onOpen = [],
  onClear = [],
  onAgain = () => {},
}) {
  // A script can change its anchor, move what hangs in the sky or glide the hour from the visitor's own. Keep the opening
  // values so even a seek into that first glide starts with the same light and camera.
  const openingMotion = [],
    colour = [0, 0, 0];
  let restoreSky = () => {},
    openingHour = 0,
    openingAnchor = null;

  function rememberOpening() {
    if (openingMotion.length) return;
    openingMotion.push(figures.rememberPoseTurn());
    for (const id in playback.ev.cast) openingMotion.push(rememberCastMotion(actors[id], figures.motionOf(actors[id])));
  }

  function snowUnder({ x, z }) {
    if (!groundColour) return 0;
    const [r, g, b] = groundColour(x, z, colour);
    return sstep(SNOW_PALE[0], SNOW_PALE[1], 0.2126 * r + 0.7152 * g + 0.0722 * b);
  }

  function placeCast(event) {
    const { A } = playback,
      range = labelRange();
    figures.clearLinks();
    for (const id in event.cast) {
      const placed = event.cast[id],
        a = actors[id];
      figures.raiseActor(a);
      figures.resetWear(a);
      figures.giveGear(a); // what an earlier scene took from them ('take') is theirs again
      a.inScene = true;
      a.space = event.space;
      a.range = Math.min(event.plates ?? range, range);
      const x = A.x + placed.p[0],
        z = A.z + placed.p[1];
      // a height naming the ground is read under the member's own place, as every step's is: read at the anchor, someone set
      // down a slope's length away on uneven ground stood over or under the ground there until a step moved them
      figures.actorPlace(
        a,
        x,
        z,
        placed.face ? Math.atan2(placed.face[0] - placed.p[0], placed.face[1] - placed.p[1]) : placed.yaw || 0,
        placed.y === undefined ? undefined : heightAt(placed.y, x, z),
      );
      figures.setAfoot(a, placed.afoot ?? false); // a rider this scene wants standing
      a.pose = placed.pose || 'idle';
      a.seat = placed.seat === undefined ? null : sceneSeat(placed.seat, event.space); // what they sit on, if the scene says
      a.mood = placed.mood || null;
      a.walks = placed.walks || null; // a limp, a wounded walk (gait-styles.js), and the leg it spares
      a.lame = placed.lame || null;
      a.warp = a.warpTo = 0;
      a.sinkIn = placed.sink ?? 0; // metres they tread down into soft ground: snow, mud
      a.active = !placed.hide;
      figures.settlePose(a);
    }
    for (const id in event.cast) {
      const couple = event.cast[id].couple;
      if (couple) figures.linkActors(actors[id], actors[couple[0]], couple[1], couple[2]);
    }
  }

  function setAir(event, glide) {
    air.sceneDust = event.dust ?? 0; // the air of a scene in blown sand, from its first frame: its storm is already blowing
    air.sceneRain = event.rain ?? 0; // and its rain, already falling from the first frame
    air.sceneCalm = !!event.calm; // a scene that asks for a dead calm: no leaf sways while it plays
    air.sceneRainComes = 0;
    // A scene starts in its own weather: the cloud, rain and wet ground the last scene or the land left still fade at their
    // own pace (motion/weather/weather.js), so clear them, and the staged rain above comes back on at once if called for.
    air.wet = air.rain = air.damp = air.gust = air.dustStorm = 0;
    air.sceneOvercast = event.overcast ?? 0; // and its overcast, the cloud without the rain: a night with no moon shadows
    air.sceneSnow = snowUnder(playback.A); // and whether it stands on snow or ice, which under that cloud by day is a whiteout
    onOvercast(air.sceneOvercast);
    air.ovPace = 0;
    if (event.time === undefined) return;
    if (glide) {
      air.override = air.override >= 0 ? air.override : air.time;
      air.ovTarget = event.time;
    } else air.override = event.time;
  }

  // Sets the scene's first second: cast placed, posed and linked, its air and hour, its clock at 0, its steps due at 0 run.
  // glide: the hour glides to the scene's own from the one the visitor had (a scene begun close by), else it is there at once.
  function place(event, glide) {
    placeCast(event);
    setAir(event, glide);
    playback.t = 0;
    cues.reset();
    playback.cap = -1;
    runAll(onPlaced, event);
    cues.advance(event.steps, 0, runStep);
    runAll(onOpen);
  }

  function clear(event, again) {
    fade?.clear();
    figures.clearLinks();
    if (playback.spaceState !== null) {
      getSpace().setState?.(playback.spaceState);
      playback.spaceState = null;
    }
    for (const id in event.cast) {
      figures.resetWear(actors[id]);
      if (event.carriedBy) figures.setCarrier(actors[id], null);
      figures.actorHome(actors[id]);
    }
    if (!again) {
      openingMotion.length = 0;
      openingAnchor = null;
      figures.releaseCast(Object.keys(event.cast));
      for (const a of playback.away) {
        figures.resetWear(a);
        figures.actorHome(a);
      }
      playback.away.length = 0;
    }
    runAll(onClear, event, again);
    const space = getSpace();
    air.ovTarget = -1;
    air.ovPace = 0;
    air.override = space.env ? space.env.time : -1;
    air.sceneDust = 0;
    air.sceneCalm = false;
    air.sceneRain = 0;
    air.sceneOvercast = 0;
    air.sceneSnow = 0;
    onOvercast(0);
  }

  return {
    stage(event, glide) {
      restoreSky = rememberSky();
      openingHour = air.override >= 0 ? air.override : air.time;
      openingAnchor = { x: playback.A.x, y: playback.A.y, z: playback.A.z };
      place(event, glide);
    },
    clear,
    // Everything its steps changed is cleared, what its sets keep moving is reset, and the cast stand where the script first
    // sets them, with their opening hour and camera blend.
    rewind() {
      const { ev: event } = playback;
      if (!event) return;
      // the world's clock goes back with the scene's: every update steps both alike, so a figure's gait or swing, timed by the
      // world's clock, stands at the same phase at each second of the scene as when it was played
      clock.elapsed -= playback.t;
      clear(event, true);
      onAgain('end', event);
      if (openingAnchor) {
        playback.A.x = openingAnchor.x;
        playback.A.y = openingAnchor.y;
        playback.A.z = openingAnchor.z;
      } else anchorAt(event, null, playback.A);
      restoreSky();
      onAgain('begin', event);
      if (!playback.cut && event.time !== undefined) air.override = openingHour;
      place(event, !playback.cut);
      for (const restore of openingMotion) restore();
      playback.blend = playback.cut ? 1 : 0;
    },
    rememberOpening,
  };
}
