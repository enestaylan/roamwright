/**
 * Short films in a world: the camera flies a way of its own round a place while a few lines are read, between two dark curtains, and the
 * visitor is then where they were. A film is data: rows for the camera and rows for the lines, and in one with people who act, who they are
 * (`cast`), what they do (`steps`) and what they handle (`things`), all as `createFilmStage` (`rendering/films/film-stage.js`) takes it.
 *
 * ```js
 * const films = createWorldFilms({
 *   camera,
 *   groundAt,
 *   films: [
 *     {
 *       name: 'Morning in the street',
 *       x: 0,
 *       z: 0,
 *       camera: [[0, -60, 14, 20, 0, 3, 0], [9, 40, 6, 12, 0, 3, 0]],
 *       lines: [[1, 8, 'The street wakes before the hills do.']],
 *     },
 *   ],
 * });
 * films.play('Morning in the street');
 * films.update(1 / 60); // each frame, after the visitor's
 * ```
 *
 * @level page
 * @need films: the camera flies its own way while lines are read
 * @module
 */
import * as THREE from 'three';
import { checkRows } from '../../runtime/kinds/check-rows.js';
import { lineAt } from '../../runtime/films/film-rows.js';
import { createCurtain } from '../../runtime/loading/curtain.js';
import { addPageStyle, pageElement, themed } from '../../runtime/pages/page-theme.js';
import { createCameraTrackSampler } from '../camera/camera-track.js';

const FADE = 430, // milliseconds of each curtain
  LEAST = 0.6, // metres the camera keeps over the ground
  BREAST = 1.2; // metres over the ground at which a wall stops one who acts, and the lens

/** The style put into the page once, with the first films. */
export const WORLD_FILMS_CSS = `
.fm-screen {
  position: fixed;
  z-index: 40;
  inset: 0;
  pointer-events: none;
}
.fm-screen::before,
.fm-screen::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  height: 9%;
  background: #000;
}
.fm-screen::before {
  top: 0;
}
.fm-screen::after {
  bottom: 0;
}
.fm-fade {
  position: absolute;
  inset: 0;
  background: #000;
  opacity: 0;
}
.fm-line {
  position: absolute;
  z-index: 1;
  left: 50%;
  bottom: calc(9% + 18px);
  width: max-content;
  max-width: min(680px, 86%);
  margin: 0;
  transform: translateX(-50%);
  padding: 8px 16px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.55);
  color: ${themed('text')};
  font: 19px/1.45 ${themed('display')};
  text-align: center;
}
.fm-line:empty {
  display: none;
}
.fm-end {
  position: absolute;
  z-index: 1;
  right: calc(var(--sr, env(safe-area-inset-right, 0px)) + 14px);
  bottom: calc(var(--sb, env(safe-area-inset-bottom, 0px)) + 10px);
  padding: 6px 14px;
  border: 1px solid ${themed('line')};
  border-radius: 10px;
  background: ${themed('paper')};
  color: ${themed('text')};
  font: 14px ${themed('font')};
  cursor: pointer;
  pointer-events: auto;
}
.fm-dark {
  position: fixed;
  z-index: 41;
  inset: 0;
  background: #000;
  opacity: 0;
  pointer-events: none;
  transition: opacity ${FADE}ms;
}
`;

/** The words a visitor reads in a film. */
export const FILM_WORDS = Object.freeze({ end: 'Leave the film' });

/**
 * @param {object} options
 * @param {ReadonlyArray<{ name: string, x: number, z: number, camera?: Array<Array<number>>, lines?: Array<[number, number, string]>,
 *   cast?: object, steps?: any[][], things?: object, desc?: string }>} options.films Each its name; the place its rows are measured from, at the ground's
 *   height there; the camera's rows `[second, x, y, z, lookX, lookY, lookZ, cut?, lens?]` (`cameraKeyAt`), which a film with a `cast` can do without; its lines,
 *   from which second to which; and who acts in it, for `createFilmStage`, with all else that takes.
 * @param {(films: ReadonlyArray<object>, more: object) => Promise<object>} [options.raiseStage] Makes the stage of those with a `cast` (`createFilmStage`), as this
 *   is made; a world without such films fetches none of it.
 * @param {object} [options.stage] More for that stage: `underfoot`, `performer`, `people` ...
 * @param {THREE.PerspectiveCamera} options.camera
 * @param {(x: number, z: number) => number} options.groundAt
 * @param {(at: { x: number, z: number }) => Promise<void> | null} [options.readyBefore] Has what is seen from a film's place ready before its curtain opens
 *   (`world.readyBefore`); nothing is waited for unless given.
 * @param {(film: object | null) => void} [options.onChange] Told as the first curtain opens on a film, and with null as the last does on the world.
 * @param {Partial<typeof FILM_WORDS>} [options.words] What is said round a film, in the world's language.
 * @param {HTMLElement} [options.mount] What the lines of a film are put into; the page's body unless given.
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {{ films: ReadonlyArray<object>, ready: Promise<void>, play: (name: string) => Promise<void>, end: () => Promise<void>, isPlaying: () => boolean,
 *   update: (seconds: number) => boolean, dispose: () => void }} `ready` is kept once the stage of those with a cast stands; `play` resolves when
 *   the film is over; `update` moves the camera and answers
 *   whether a film has it.
 * @throws {TypeError} In one line, for a film that is wrong, or one to play that is not there.
 */
export function createWorldFilms({
  films,
  camera,
  groundAt,
  raiseStage,
  readyBefore = () => null,
  stage = {},
  onChange = () => {},
  words = {},
  host = globalThis,
  mount = host.document.body,
}) {
  checkRows('createWorldFilms', 'films', films, {
    name: 'text',
    x: 'number',
    z: 'number',
    'camera?': 'rows',
    'cast?': 'object',
    'steps?': 'rows',
    'things?': 'object',
    'lines?': 'rows',
    'desc?': 'text',
  });
  const acted = films.filter(each => each.cast),
    bare = films.find(each => !each.cast && !each.camera);
  if (bare) throw new TypeError(`createWorldFilms: the film "${bare.name}" has neither a camera nor a cast`);
  if (acted.length && !raiseStage)
    throw new TypeError(`createWorldFilms: the film "${acted[0].name}" has a cast: raiseStage makes its stage`);
  const doc = host.document,
    say = { ...FILM_WORDS, ...words },
    sample = createCameraTrackSampler(),
    aim = new THREE.Vector3(),
    origin = { x: 0, y: 0, z: 0 },
    before = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), fov: camera.fov };
  addPageStyle(doc, 'fm-style', WORLD_FILMS_CSS);
  const line = pageElement(doc, 'p', { className: 'fm-line', 'aria-live': 'polite' }),
    leave = pageElement(doc, 'button', { className: 'fm-end', type: 'button', textContent: say.end }),
    fade = pageElement(doc, 'div', { className: 'fm-fade' }), // the film's own black, under its bars and its words
    screen = pageElement(doc, 'div', { className: 'fm-screen', hidden: true }, fade, line, leave),
    dark = pageElement(doc, 'div', { className: 'fm-dark' }),
    curtain = createCurtain({ element: () => dark, fadeMs: FADE });
  mount.append(screen, dark);
  let film = null,
    made = null, // the stage of the films with a cast,
    acting = null, // while one of them plays
    shade = 0,
    at = 0,
    isEnding = false,
    over = null; // what tells the one who asked for the film

  function lens(fov) {
    if (camera.fov === fov) return;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  function tell() {
    const now = lineAt(film.lines, at);
    if (line.textContent !== now) line.textContent = now;
  }
  function darken(share) {
    if (share === shade) return;
    shade = share;
    fade.style.opacity = share;
  }
  function shoot() {
    const fov = sample(film.camera, at, origin, camera.position, aim);
    camera.position.y = Math.max(camera.position.y, groundAt(camera.position.x, camera.position.z) + LEAST);
    camera.lookAt(aim);
    lens(fov || before.fov);
    tell();
  }
  async function end() {
    if (!film || isEnding) return;
    isEnding = true;
    await curtain.fadeTo(1);
    film = null;
    acting?.close();
    acting = null;
    darken(0);
    screen.hidden = true;
    camera.position.copy(before.position);
    camera.quaternion.copy(before.quaternion);
    lens(before.fov);
    onChange(null);
    isEnding = false;
    over();
    await curtain.fadeTo(0);
  }
  function onKey(event) {
    if (!film || event.code !== 'Escape') return;
    event.stopPropagation();
    void end();
  }
  leave.addEventListener('click', end);
  host.addEventListener('keydown', onKey, true);

  /** One frame of a film whose people act. */
  function act(seconds) {
    const goesOn = acting.update(seconds);
    at = acting.playback.t;
    darken(acting.darkness);
    tell();
    if (!goesOn) void end();
  }
  const ready = acted.length ? raiseStage(acted, stage).then(it => void (made = it)) : Promise.resolve();

  return {
    films,
    ready,
    async play(name) {
      const next = films.find(each => each.name === name);
      if (!next)
        throw new TypeError(`createWorldFilms: there is no film "${name}", only: ${films.map(each => each.name).join(', ') || 'none'}`);
      await end();
      await curtain.fadeTo(1);
      before.position.copy(camera.position);
      before.quaternion.copy(camera.quaternion);
      before.fov = camera.fov;
      await readyBefore({ x: next.x, z: next.z }); // behind the curtain
      if (next.cast) {
        await ready;
        await made.open(next);
        acting = made;
      }
      Object.assign(origin, { x: next.x, y: groundAt(next.x, next.z), z: next.z });
      film = next;
      at = 0;
      screen.hidden = false;
      if (acting) act(0);
      else shoot();
      onChange(film);
      const played = new Promise(resolve => (over = resolve));
      void curtain.fadeTo(0);
      await played;
    },
    end,
    isPlaying: () => film !== null,
    update(seconds) {
      if (!film) return false;
      if (acting) {
        act(seconds);
        return true;
      }
      const { camera: rows } = film,
        length = rows[rows.length - 1][0];
      at = Math.min(length, at + seconds);
      shoot();
      if (at >= length) void end();
      return true;
    },
    dispose() {
      host.removeEventListener('keydown', onKey, true);
      made?.dispose();
      screen.remove();
      dark.remove();
    },
  };
}

/**
 * The stage of the films whose people act, fetched only for a world that has one.
 *
 * @param {object[]} films
 * @param {object} options What the author gave for the stage, as `createFilmStage` takes it.
 * @param {object} [options.effects] Its effects, over the picture's depth, which a world with a picture gives them.
 * @param {{ world: object, renderer: object, fxScene: object, camera: object, worldGroup: object, kinds?: object, seed: number }} around
 * @returns {Promise<object>} As `createFilmStage` gives it.
 */
export async function raiseWorldStage(films, { effects, ...more }, { world, worldGroup: parent, ...around }) {
  const { createFilmStage } = await import('../films/film-stage.js'),
    { land, spaces, sky, picture, sound, people, workers } = world;
  return createFilmStage({
    ...around,
    ...{ films, parent, sound, workers, groundAt: land.groundAt, space: spaces.worldSpace },
    // what stops a walker, and the walls that keep a flyer out, felt a little over the ground
    collide: (x, z, radius) => spaces.collide(x, z, radius) || spaces.solids.distance(x, land.groundAt(x, z) + BREAST, z, radius) < radius,
    ...(sky && { air: sky.env, sun: sky.sun, hemi: sky.hemi, wind: sky.wind?.wind }),
    crowds: people?.crowds?.crowds ?? [],
    ...more,
    effects: { ...(picture && { sceneDepth: picture.pipeline.sceneDepth }), ...effects },
  });
}
