/**
 * Plays one scene, then puts the world back: makes ready what the scene needs (its place, set, script, people and props) behind
 * the visitor's view or behind the dark, begins it on its first shot, runs its steps and captions as their time comes, and gives
 * the visitor back the world where they were.
 *
 * A scene costs a visitor who only walks or flies nothing: all it needs is asked for when it is to be played, never ahead of it.
 *
 * ```js
 * const director = createSceneDirector({
 *   ...{ playback: { ev: null, t: 0 }, cues: { advance() {} }, runStep() {}, page: { mode: 'play' } },
 *   ...{ places: { spaces: {} }, sets: {}, cast: {}, fetchScript: async () => {}, prepareProps: async () => {} },
 *   ...{ passage: {}, stage: {}, visitor: player, curtain: createCurtain({ element: () => document.body }) },
 * });
 * ```
 *
 * @level world
 * @need to play a film in the world and put the visitor back where he was
 * @module
 */
import { captionIndexAt } from './scene-zones.js';

// The steps a scene's preparation shows on the loading bar when its place, set or people must be made: place, set, people,
// first shot.
const PREP_STEPS = 4;
const FAR = 170; // metres from the visitor's eyes to a scene's first shot from which it is cut to, not flown to
const SENT_AWAY = 75; // metres round a scene in which those who are not in it are sent off while it plays
const SHOTS_APART = 15; // metres between the eyes of two shots for the second to be drawn behind the curtain as well
const SHOTS_AHEAD = 12, // seconds of a scene whose shots have their cameras settled before the curtain lifts,
  SHOTS_WAIT = 1200; // and the most milliseconds it waits for them
const SLOW_MS = 150; // how long a scene close by may take before the visitor is shown that it is coming
const CARD_LASTS = 4.2; // seconds a scene's title card stays
const FAILED_SHOWS = 5; // seconds a failure is told for

const WORDS = {
  place: 'Raising its place',
  set: 'Raising its set',
  people: 'Bringing its people',
  shot: 'Setting the first shot',
  near: ev => `Preparing ${ev.title}`,
  failed: ev => `${ev.title} could not be prepared. Open the scene to try again.`,
  back: 'Returning to the world',
};

/**
 * @param {object} options
 * @param {object} options.playback The scene being played, kept by the world and read by all that follow it: `ev` (its record,
 *   null when none plays), `preparing` (the record being made ready), `ready`, `paused`, `ending`, `replay`, `t`, `cap` (caption
 *   showing), `cardOut`, `A` (its anchor), `away` (who was sent off), `back` (where the visitor goes back to), `stay` (they stay
 *   in its land), `cut`, `blend`, `fromPos` and `fromQuat` (their own view, blended from).
 * @param {{ advance: Function }} options.cues Cursor over the scene's steps (`runtime/films/cue-cursor.js`).
 * @param {(step: any[]) => void} options.runStep Performs one step (`motion/films/scene-performer.js`).
 * @param {object} options.page The page's own state: `mode` (`'play'`, `'preparing'` or `'scene'`), `arrivalFrame` (-1 settled,
 *   -2 hidden), `sceneCaption`, `sceneCard`.
 * @param {object} options.places Where scenes are set: `spaces` by id, `current()`, `isBuilt(id)`, `ensure(ev)` (builds the
 *   scene's space), `anchorAt(ev, key, out)`, `prepareZones(ev)`, `prepareShot(ev, space, eye)` (the steps, run in turn behind
 *   the curtain, that make the view from the first shot's `eye` ready).
 * @param {object} options.sets What a scene needs standing there: `stands(id)`, `fetch(id)`, `raise(id)` (resolves true once it
 *   stands), `settled()` (resolves once none is rising).
 * @param {object} options.cast `list`, `actors` by id, `order(ids)`, `prepare(ids)`, `release(ids)`.
 * @param {(ev: object) => Promise<any>} options.fetchScript Writes a scene's `steps`, `cast` and `cam` into its record.
 * @param {(ev: object, space: object) => Promise<any>} options.prepareProps
 * @param {object} options.passage `isDark()`, `fadeTo(share)`, `cutToBlack()`, `setSpace(space, keep)`, `stageArrival({ prepare,
 *   place })` (runs `prepare` and then `place` behind the curtain, and resolves once the view has settled).
 * @param {object} options.stage The scene's stage (`motion/films/scene-stage.js`): `stage`, `clear`, `rememberOpening`.
 * @param {object} options.visitor `eye()` (position), `view()` (camera: `position`, `quaternion`), `halt()` (lets go of what they
 *   hold down), `whereabouts()` (a record to go back by), `goBack(whereabouts)`, `standBy(anchor)`, `gaze(null)` (nobody is
 *   looked at), `takeOver()` (the view is theirs again).
 * @param {object} options.screen `clear()` (panels and cards make way), `progress(step, steps, text)`, `done()`, `open(ev)` and
 *   `close()` (the scene's own frame: its title, bars and captions), `caption(text, stillShowing)` (null for none), `cardOut()`,
 *   `say(text, seconds)`; and `crossing(ev, text)`, if it is given, before the first step of a scene whose space does not stand yet.
 * @param {(playback: object, ev: object, dt: number) => void} options.shoot Moves the scene's camera.
 * @param {{ autoUpdate: boolean }} options.shadows The sun's shadow.
 * @param {() => Promise<any>} options.nextFrame Resolves after a frame is drawn.
 * @param {(ev: object | null) => void} [options.fitView] What is drawn is fitted to the scene's views, or to the world's again.
 * @param {(ev: object) => void} [options.onBegin] A scene begins: what stands in its land shows as it stood then.
 * @param {(ev: object, first: boolean) => void} [options.onEnd] It is over and the world is the visitor's; `first` if they had
 *   not seen it before.
 * @param {() => void} [options.onChange] What marks the scenes in the world is to be looked at afresh.
 * @param {(dt: number, ev: object) => void} [options.onStep] Before a frame's steps run.
 * @param {(dt: number, ev: object) => void} [options.onPlayed] After a frame's steps, before its camera moves.
 * @param {(ev: object) => void} [options.onShot] After its camera has moved.
 * @param {(ev: object) => boolean} options.markSeen Notes that the scene has been seen; answers whether it had not been.
 * @param {Partial<typeof WORDS>} [options.words] What the visitor is told while a scene is made ready or fails.
 * @returns {{ start: Function, update: (dt: number) => void, end: () => void, placeLost: (id: string) => void,
 *   moved: (space: object) => void }} `start(ev, replay)` plays a scene (`replay`: asked for, not walked into); `placeLost(id)`:
 *   a space could not be built; `moved(space)`: the visitor is in another space.
 */
export function createSceneDirector({
  playback: play,
  cues,
  runStep,
  page,
  places,
  sets,
  cast,
  fetchScript,
  prepareProps,
  passage,
  stage,
  visitor,
  screen,
  shoot,
  shadows,
  nextFrame,
  fitView = () => {},
  onBegin = () => {},
  onEnd = () => {},
  onChange = () => {},
  onStep = () => {},
  onPlayed = () => {},
  onShot = () => {},
  markSeen,
  words = {},
}) {
  const told = { ...WORDS, ...words };
  let preparedSteps = 0; // set while a scene made behind the dark goes on to its first shot

  const idsOf = ev => Object.keys(ev.cast ?? {});
  function failed(ev, error) {
    console.warn(ev.title, error);
    screen.say(told.failed(ev), FAILED_SHOWS);
  }

  // The scene's place, what it needs standing there, or its script is not there yet: all of it is made ready behind the dark
  // (its builders are fetched the first time, its set's while the screen fades, and its script meanwhile), then it begins.
  function makeBehindDark(scene, replay) {
    play.preparing = scene;
    const script = fetchScript(scene) // the cast's bodies are built on the workers meanwhile
      .then(() => cast.order(Object.keys(scene.cast)))
      .catch(() => {}); // a script that fails is the scene's to report, when it begins
    if (scene.set) sets.fetch(scene.set);
    screen.clear();
    // the visitor sees how far the scene has come from its first moment, through the fade and behind the dark, never a blank
    // screen (a land's own steps show meanwhile)
    preparedSteps = PREP_STEPS;
    if (!places.isBuilt(scene.space)) screen.crossing?.(scene, told.place);
    screen.progress(1, PREP_STEPS, told.place);
    passage
      .fadeTo(1)
      .then(() => {
        page.mode = 'preparing';
        page.arrivalFrame = -2; // behind the opaque veil: skip rendering the hidden departure scene while the set builds
        return places.ensure(scene);
      })
      .then(async () => {
        screen.progress(2, PREP_STEPS, told.set);
        const stands = !scene.set || (await sets.raise(scene.set)); // its pipelines built behind the curtain first
        await sets.settled(); // a set the visitor's approach was raising is finished behind the curtain too
        return stands;
      })
      .then(async stands => {
        screen.progress(3, PREP_STEPS, told.people);
        await script;
        if (stands && !scene.steps) throw new Error('its script could not be fetched'); // told below; begun again, it would ask for ever
        if (stands) await prepareProps(scene, places.spaces[scene.space]);
        return stands;
      })
      .catch(error => {
        failed(scene, error);
        return false;
      })
      .then(stands => {
        if (page.arrivalFrame === -2) page.arrivalFrame = -1;
        play.preparing = null;
        if (page.mode === 'preparing') page.mode = 'play';
        if (!stands) screen.done();
        if (stands) start(scene, replay); // the screen is dark, so it cuts to its first shot and fades in there
        if (play.ev !== scene && play.preparing !== scene) {
          // it did not begin (a set that could not be fetched has told the visitor so, or a panel was opened meanwhile)
          passage.fadeTo(0);
          cast.release(idsOf(scene));
        }
      });
  }

  function begin(scene, space, far, replay) {
    play.ev = scene;
    play.ready = false;
    visitor.gaze(null);
    play.replay = !!replay;
    play.ending = false;
    page.mode = far ? 'preparing' : 'scene';
    play.back = null;
    play.stay = false;
    const here = places.current();
    if (space !== here) {
      // back to where the visitor stood, if that place stands on this page; a scene that a crossing came for has nowhere to go
      // back to (the page was opened for it), so the visitor stays in the scene's land when it ends
      if (places.isBuilt(here.id)) play.back = visitor.whereabouts();
      else play.stay = true;
      passage.setSpace(space, true); // the scene ending returns to this space, so keep it while this one plays
    }
    onBegin(scene);
    const view = visitor.view();
    play.fromPos.copy(view.position);
    play.fromQuat.copy(view.quaternion);
    play.cut = far;
    play.blend = far ? 1 : 0;
    play.away.length = 0;
    for (const a of cast.list)
      if (!scene.cast[a.id] && a.active && a.space === scene.space && Math.hypot(a.x - play.A.x, a.z - play.A.z) < SENT_AWAY) {
        a.active = false;
        play.away.push(a);
      }
    stage.stage(scene, !far);
    shoot(play, scene, 0);
    onChange();
    screen.open(scene);
  }

  function start(scene, replay) {
    if (play.ev || play.preparing || page.mode !== 'play') return;
    if (!places.isBuilt(scene.space) || (scene.set && !sets.stands(scene.set)) || !scene.steps) {
      makeBehindDark(scene, replay);
      return;
    }
    const space = places.spaces[scene.space];
    places.anchorAt(scene, null, play.A);
    // from afar, or with the screen dark (a scene's address, or its place built behind the dark), it cuts to its first shot
    const opening = scene.cam[0],
      eye = visitor.eye(),
      far =
        space !== places.current() || passage.isDark() || Math.hypot(play.A.x + opening[1] - eye.x, play.A.z + opening[3] - eye.z) > FAR;
    play.preparing = scene;
    screen.clear();
    visitor.halt();
    if (far) {
      passage.cutToBlack();
      page.mode = 'preparing';
      // the last step of a scene's preparation, or its only one when its place, set and people already stood
      const steps = preparedSteps || 1;
      screen.progress(steps, steps, told.shot);
    }
    preparedSteps = 0;
    // Close by, with its place, set and script standing, the bar shows only if its cast or props take noticeable time.
    const slowNear = far ? 0 : setTimeout(() => play.preparing === scene && screen.progress(1, 1, told.near(scene)), SLOW_MS);
    Promise.all([places.prepareZones(scene), prepareProps(scene, space), cast.prepare(Object.keys(scene.cast))])
      .then(async () => {
        clearTimeout(slowNear);
        if (play.preparing !== scene) return screen.done();
        // Prepare the ground at the detail of the first shot, or it rebuilds under the opening titles.
        fitView(scene);
        if (!far) {
          play.preparing = null;
          screen.done();
          begin(scene, space, far, replay);
          play.ready = true;
          return;
        }
        // Stage the view across hidden frames behind the black curtain so opening a scene from afar never stalls a frame on
        // reveal. Keep `preparing` set until `place` hands off synchronously to `scene`, so readiness observers never see neither
        // while staging yields frames.
        const x = play.A.x + opening[1],
          z = play.A.z + opening[3],
          y = Math.max(space.ground(x, z), space.waterLevel ?? -Infinity) + Math.max(0, opening[2]);
        await passage.stageArrival({
          prepare: places.prepareShot(scene, space, { x, y, z }),
          place: () => {
            if (play.preparing !== scene) return;
            play.preparing = null;
            begin(scene, space, far, replay);
          },
        });
        if (play.ev !== scene) return screen.done();
        page.mode = 'scene';
        await drawShotsUnseen(scene);
        if (play.ev !== scene) return screen.done();
        onChange();
        play.ready = true;
        screen.done();
        passage.fadeTo(0);
      })
      .catch(error => {
        clearTimeout(slowNear);
        play.preparing = null;
        screen.done();
        fitView(null);
        if (page.mode === 'preparing') page.mode = 'play';
        onChange();
        failed(scene, error);
        if (passage.isDark()) passage.fadeTo(0);
        cast.release(idsOf(scene));
      });
  }

  // Behind the curtain, before it lifts: one frame drawn from the first moment of each of the scene's shots (the opening one and
  // every cut, but one whose eye stands within SHOTS_APART of a shot drawn already), so what a shot shows first (a near crowd, a
  // cast member's shadow, a lamp's) has its programs linked and its pipelines built in the dark, not in the shot's first frame.
  // The scene's steps are not run: its cast stand where it begins. Each shot is framed on a stand-in of the playback whose clock
  // reads the shot's time, so the scene's own clock stays at its start for all that watch it. The sun's shadow is drawn in each
  // of those frames, whatever the preset's cadence (a phone's every fourth), so the casters a shot brings into it are drawn too.
  async function drawShotsUnseen(scene) {
    const drawn = [],
      cadence = shadows.autoUpdate;
    shadows.autoUpdate = true;
    for (let i = 0; i < scene.cam.length; i++) {
      const row = scene.cam[i];
      if (i && !row[7]) continue;
      if (drawn.some(([x, y, z]) => Math.hypot(row[1] - x, row[2] - y, row[3] - z) < SHOTS_APART)) continue;
      drawn.push([row[1], row[2], row[3]]);
      if (!i) continue; // the opening shot is the one the curtain was drawn on
      shoot(Object.create(play, { t: { value: row[0], writable: true } }), scene, 0);
      await nextFrame();
      if (play.ev !== scene) break;
    }
    shadows.autoUpdate = cadence;
    // what the camera is to do in the first shots is made ready in the dark too, for as long as the visitor may wait
    const waits = performance.now() + SHOTS_WAIT;
    while (play.ev === scene && play.sight && !play.sight.settled(scene, SHOTS_AHEAD) && performance.now() < waits) {
      shoot(play, scene, 0);
      await nextFrame();
    }
    if (play.ev === scene) shoot(play, scene, 0);
  }

  function tellCaption(scene) {
    const now = captionIndexAt(play.t, scene.dur, scene.narration.length, scene.captionAt);
    if (now === play.cap) return;
    play.cap = now;
    page.sceneCaption = scene.narration[now] ?? null;
    screen.caption(page.sceneCaption, () => play.ev === scene && play.cap === now);
  }

  // Each frame of a scene: runs the steps that are due, moves the camera between its keys, and ends it at its length.
  function update(dt) {
    const { ev: scene } = play;
    if (!scene || !play.ready || play.ending) return;
    if (play.paused) {
      shoot(play, scene, 0);
      return;
    }
    if (play.t === 0) stage.rememberOpening();
    onStep(dt, scene);
    play.t += dt;
    cues.advance(scene.steps, play.t, runStep);
    // a scene's `bloodMost` ({ id: 0..1 }) holds the blood a fight leaves on someone to a spatter, where the story splashes him
    // but does not paint him: every kill close by adds to it (motion/fights/melee-exchange.js)
    for (const id in scene.bloodMost) {
      const w = cast.actors[id]?.wear;
      if (w && w.z > scene.bloodMost[id]) w.z = scene.bloodMost[id];
    }
    onPlayed(dt, scene);
    shoot(play, scene, dt);
    onShot(scene);
    tellCaption(scene);
    if (play.t > CARD_LASTS && !play.cardOut) {
      play.cardOut = true;
      screen.cardOut();
      page.sceneCard = false;
    }
    if (play.t >= scene.dur) end();
  }

  // Fades out of a scene and gives the visitor back the world where they were. A step of the putting away that fails is told, and the
  // others are taken all the same: whatever goes wrong at the end of a scene, nobody is left inside it.
  function end() {
    const { ev: scene } = play;
    if (!scene || play.ending) return;
    play.ending = true;
    page.sceneCard = false; // a scene skipped under its title card
    screen.progress(1, 1, told.back);
    const take = step => {
      try {
        return step();
      } catch (error) {
        console.error(`${scene.title}: at its end`, error);
      }
    };
    passage.fadeTo(1).then(() => {
      take(() => stage.clear(scene, false));
      const first = take(() => markSeen(scene));
      take(() => {
        if (play.back) {
          passage.setSpace(play.back.sp);
          visitor.goBack(play.back);
        } else if (play.stay) visitor.standBy(play.A);
      });
      take(() => screen.close());
      play.ev = null;
      play.ready = false;
      play.paused = false;
      take(() => visitor.gaze(null));
      page.mode = 'play';
      take(() => fitView(null));
      take(() => visitor.takeOver());
      take(() => onEnd(scene, first));
      take(() => screen.done());
      passage.fadeTo(0);
    });
  }

  return {
    start,
    update,
    end,
    // A place that could not be built leaves its scene's preparation waiting for ever: give the world back, so the visitor can
    // walk on and open another scene.
    placeLost(id) {
      const scene = play.preparing;
      if (!scene || scene.space !== id) return;
      play.preparing = null;
      fitView(null);
      // the preparation held the frame behind its veil; the veil lifts with nothing prepared, so the world moves and draws
      // again, or the visitor would be left before a still picture
      if (page.arrivalFrame === -2) page.arrivalFrame = -1;
      if (page.mode === 'preparing') page.mode = 'play';
      cast.release(idsOf(scene));
      onChange();
    },
    // A scene is over once the visitor is somewhere else (a vision left, a journey begun as the scene started): its caption and
    // Skip go with it, and nobody is carried back to where it began.
    moved(space) {
      if (!play.ev || !play.ready || play.ending || space.id === play.ev.space) return;
      play.back = null;
      play.stay = false;
      end();
    },
  };
}
