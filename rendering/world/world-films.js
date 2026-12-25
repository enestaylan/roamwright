/**
 * Short films in a world: the camera flies a way of its own round a place while a few lines are read, between two dark curtains, and the
 * visitor is then where they were. A film is data: rows for the camera and rows for the lines. For films with people who act there are the
 * scenes (`runtime/films/scene-director.js`).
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
 * @level world
 * @need films: the camera flies its own way while lines are read
 * @module
 */
import * as THREE from 'three';
import { checkRows } from '../../runtime/kinds/check-rows.js';
import { createCurtain } from '../../runtime/loading/curtain.js';
import { addPageStyle, pageElement, themed } from '../../runtime/pages/page-theme.js';
import { createCameraTrackSampler } from '../camera/camera-track.js';

const FADE = 430, // milliseconds of each curtain
  LEAST = 0.6; // metres the camera keeps over the ground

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
 * @param {ReadonlyArray<{ name: string, x: number, z: number, camera: Array<Array<number>>, lines?: Array<[number, number, string]>,
 *   desc?: string }>} options.films Each its name; the place its rows are measured from, at the ground's height there; the camera's rows
 *   `[second, x, y, z, lookX, lookY, lookZ, cut?, lens?]` (`cameraKeyAt`); its lines, from which second to which.
 * @param {THREE.PerspectiveCamera} options.camera
 * @param {(x: number, z: number) => number} options.groundAt
 * @param {(film: object | null) => void} [options.onChange] Told as the first curtain opens on a film, and with null as the last does on the world.
 * @param {Partial<typeof FILM_WORDS>} [options.words] What is said round a film, in the world's language.
 * @param {HTMLElement} [options.mount] What the lines of a film are put into; the page's body unless given.
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {{ films: ReadonlyArray<object>, play: (name: string) => Promise<void>, end: () => Promise<void>, isPlaying: () => boolean,
 *   update: (seconds: number) => boolean, dispose: () => void }} `play` resolves when the film is over; `update` moves the camera and answers
 *   whether a film has it.
 * @throws {TypeError} In one line, for a film that is wrong, or one to play that is not there.
 */
export function createWorldFilms({
  films,
  camera,
  groundAt,
  onChange = () => {},
  words = {},
  host = globalThis,
  mount = host.document.body,
}) {
  checkRows('createWorldFilms', 'films', films, {
    name: 'text',
    x: 'number',
    z: 'number',
    camera: 'rows',
    'lines?': 'rows',
    'desc?': 'text',
  });
  const doc = host.document,
    say = { ...FILM_WORDS, ...words },
    sample = createCameraTrackSampler(),
    aim = new THREE.Vector3(),
    origin = { x: 0, y: 0, z: 0 },
    before = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), fov: camera.fov };
  addPageStyle(doc, 'fm-style', WORLD_FILMS_CSS);
  const line = pageElement(doc, 'p', { className: 'fm-line', 'aria-live': 'polite' }),
    leave = pageElement(doc, 'button', { className: 'fm-end', type: 'button', textContent: say.end }),
    screen = pageElement(doc, 'div', { className: 'fm-screen', hidden: true }, line, leave),
    dark = pageElement(doc, 'div', { className: 'fm-dark' }),
    curtain = createCurtain({ element: () => dark, fadeMs: FADE });
  mount.append(screen, dark);
  let film = null,
    at = 0,
    isEnding = false,
    over = null; // what tells the one who asked for the film

  function lens(fov) {
    if (camera.fov === fov) return;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  function shoot() {
    const fov = sample(film.camera, at, origin, camera.position, aim);
    camera.position.y = Math.max(camera.position.y, groundAt(camera.position.x, camera.position.z) + LEAST);
    camera.lookAt(aim);
    lens(fov || before.fov);
    const now = film.lines?.find(([from, to]) => at >= from && at < to)?.[2] ?? '';
    if (line.textContent !== now) line.textContent = now;
  }
  async function end() {
    if (!film || isEnding) return;
    isEnding = true;
    await curtain.fadeTo(1);
    film = null;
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

  return {
    films,
    async play(name) {
      const next = films.find(each => each.name === name);
      if (!next)
        throw new TypeError(`createWorldFilms: there is no film "${name}", only: ${films.map(each => each.name).join(', ') || 'none'}`);
      await end();
      await curtain.fadeTo(1);
      before.position.copy(camera.position);
      before.quaternion.copy(camera.quaternion);
      before.fov = camera.fov;
      Object.assign(origin, { x: next.x, y: groundAt(next.x, next.z), z: next.z });
      film = next;
      at = 0;
      screen.hidden = false;
      shoot();
      onChange(film);
      const played = new Promise(resolve => (over = resolve));
      void curtain.fadeTo(0);
      await played;
    },
    end,
    isPlaying: () => film !== null,
    update(seconds) {
      if (!film) return false;
      const { camera: rows } = film,
        length = rows[rows.length - 1][0];
      at = Math.min(length, at + seconds);
      shoot();
      if (at >= length) void end();
      return true;
    },
    dispose() {
      host.removeEventListener('keydown', onKey, true);
      screen.remove();
      dark.remove();
    },
  };
}
