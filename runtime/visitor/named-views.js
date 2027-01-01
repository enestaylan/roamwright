/**
 * The named views of a world, without a button on the page: each has a number key, and the first is where the world opens: there the visitor
 * is on the wing at once, just over the ground. `#view=square` behind the page's address opens it at another, for whoever makes the world and
 * wants just that picture. There the camera drifts slowly about what it looks at until the visitor takes it, by a drag, a key or a finger,
 * and goes on from there on foot or on the wing.
 *
 * ```js
 * const views = createNamedViews({
 *   views: [{ name: 'square', eye: [4, 1.7, 30], look: [0, 3, 0], hour: 18.2 }, { name: 'roofs', eye: [40, 34, 60], look: [0, 6, 0] }],
 *   camera: new THREE.PerspectiveCamera(50, 16 / 9),
 *   groundAt: (x, z) => 0,
 *   setHour: hour => console.log(`it is ${hour}`), // `setHour` of a `createWorldSky`
 * });
 * views.open(); // the one `#view=` names, else the first
 * views.hover(views.views[1]); // hold the lens here without drifting
 * views.update(1 / 60); // each frame, before the picture
 * ```
 *
 * @level world
 * @need views of a world by name and number key, with a camera that drifts until somebody takes it
 * @module
 */
import { checkOptions } from '../kinds/check-options.js';
import { checkWholeRows } from '../kinds/check-rows.js';

/** What a view's row holds: where the eye is and what it looks at as `[x, up, z]`, metres, `up` over the ground or the open water there, or over the view's own `level`. */
export const VIEW_FIELDS = Object.freeze({
  name: 'text',
  eye: 'numbers',
  look: 'numbers',
  'level?': 'number',
  'hour?': 'number',
  'rain?': 'number',
  'fov?': 'number',
  'drift?': 'number',
  'fly?': 'boolean',
  'begins?': 'boolean',
  'place?': 'text', // the place it is the view of, by its name: whoever travels there stands here
  'free?': 'object',
});

/**
 * How the camera drifts, metres and seconds: it swings to either side by a share of how far off it looks, no more than `most`, or `onFoot` where
 * the eye is as low as a walker's, who has houses beside them, and never into a wall; it comes a little nearer and rises a little, each in its own time, so that no
 * turn is seen again soon.
 */
export const VIEW_DRIFT = Object.freeze({ share: 0.035, most: 9, onFoot: 1.2, near: 0.5, rise: 0.12, seconds: [46, 61, 37], comes: 5 });

const OPENS_OVER = 0.1, // metres over the first view's own height, on the wing
  WALKS_UNDER = 3.4, // metres over the ground: from higher one sets off on the wing
  OFF_WALLS = 0.4, // metres the drifting eye keeps from what stands about it
  WIDE = 16 / 9, // keep the width of a long-lens view composed for a wide screen
  ACROSS = 42, // degrees a picture shows from side to side at the least, so that a phone held upright shows the subject whole,
  TALLEST = 78, //   and from top to bottom at the most for it
  NAMED = /(?:^#|&)view=([^&]+)/,
  SETS_OFF = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']),
  RADIANS = Math.PI / 180;

/**
 * Checks the rows of views.
 *
 * @param {string} call The function they were given to.
 * @param {object[]} views
 * @returns {object[]} The views, all right.
 * @throws {TypeError} In one line, for the first that is wrong.
 */
export function checkViews(call, views) {
  checkWholeRows(call, 'views', views, VIEW_FIELDS);
  if (!views.length) throw new TypeError(`${call}: views has no view`);
  views.forEach(({ name, ...view }, i) => {
    for (const field of ['eye', 'look'])
      if (view[field].length !== 3)
        throw new TypeError(`${call}: views[${i}] ("${name}"): ${field} is [x, up, z] in metres (it is ${JSON.stringify(view[field])})`);
  });
  return views;
}

/**
 * @param {Window} [host=globalThis]
 * @returns {?string} The view that the page's address names, if it names one.
 */
export function viewInAddress(host = globalThis) {
  const found = host.location?.hash?.match(NAMED);
  return found ? decodeURIComponent(found[1]) : null;
}

/**
 * Lays the views out.
 *
 * @param {object} options
 * @param {object[]} options.views The views, rows of {@link VIEW_FIELDS}: the first nine have the keys 1 to 9. `level` is the height that `up` counts
 *   from, for a view in a house, whose cellar lies in a pit of the land; from the ground there if it does not say. `hour` turns the day there, `rain`
 *   (0 to 1) lets it rain at once, or keeps it dry with 0, `fov` is the camera's angle, `drift` how much of the usual it drifts (0 holds it
 *   still), `fly` whether one sets off on the wing; by the height of the eye if it does not say; and `begins` that one sets off at once,
 *   with no camera that drifts before.
 * @param {import('three').PerspectiveCamera} options.camera
 * @param {(x: number, z: number) => number} options.groundAt The ground's height, metres.
 * @param {number | null} [options.waterLevel] The height of the open water, metres: over land that lies below it a view is measured from the water.
 * @param {{ distance: (x: number, y: number, z: number, reach?: number) => number }} [options.solids] What stands there (`createSpaces().solids`): the drift
 *   ends before it.
 * @param {object | null} [options.visitor=null] A `createWalkAndFly`, who takes the camera; its `onKey` hands the keys to `press`. Without one the
 *   camera is never taken, and the keys are heard here.
 * @param {(hour: number) => void} [options.setHour]
 * @param {(rain: number | null) => void} [options.setRain] Told of the rain of a view that has any, and null, for the weather as it comes, when it is left.
 * @param {HTMLElement | null} [options.canvas=null] What the visitor presses to take the camera.
 * @param {Partial<typeof VIEW_DRIFT>} [options.drift] Changes to {@link VIEW_DRIFT}.
 * @param {(view: object) => void} [options.onView] Told of each view that is gone to.
 * @param {(at: { x: number, y: number, z: number, place?: string, look: { x: number, y: number, z: number } }) => Promise<void | boolean> | null} [options.readyBefore] Has what is made only near the camera made round a view, and
 *   where it looks, before it is shown (`world.readyBefore`): the last one stays for that moment. Resolving to false cancels the change.
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {{ views: object[], now: () => object | null, standAt: (view: object) => { eye: number[], look: number[] }, open: () => void, hover: (view: object) => void, go: (name: string | number) => boolean, take: () => void,
 *   leave: () => void, press: (event: KeyboardEvent) => boolean, update: (seconds: number) => boolean, dispose: () => void }} `standAt` tells where a view stands and
 *   what it looks at, in heights of the world; `open` goes to the view that `#view=` names, or sets off on the wing at the first (on foot if that says `fly: false`, and drifting where there is no visitor); `go` to one by its name or its number from 0, and says whether there is one; `now` is the
 *   view on show, null once the visitor moves; `hover` opens a view at a prepared destination in flight, keeping its lens until movement, without waiting again for the ground;
 *   `take` gives the camera to the visitor, `leave` to nobody; `update` says whether
 *   it has moved the camera.
 */
export function createNamedViews({
  views,
  camera,
  groundAt,
  waterLevel = null,
  solids = { distance: () => Infinity },
  visitor = null,
  setHour = () => {},
  setRain = () => {},
  canvas = null,
  drift: changes = {},
  onView = () => {},
  readyBefore = () => null,
  host = globalThis,
}) {
  checkViews('createNamedViews', views);
  let isHeld = false; // whether the view now shown holds the rain
  const drift = { ...VIEW_DRIFT, ...checkOptions('createNamedViews, drift', changes, Object.keys(VIEW_DRIFT)) },
    usual = camera.fov,
    from = { x: 0, y: 0, z: 0 },
    to = { x: 0, y: 0, z: 0 };
  let now = null,
    hovering = false,
    next = null, // the pending trip, even when the same view is asked for twice
    isOpen = false, // at first all of it stands behind the loading
    clock = 0;

  const lay = ([x, up, z], level, out) =>
    Object.assign(out, { x, y: (level ?? Math.max(groundAt(x, z), waterLevel ?? -Infinity)) + up, z });
  function stand(aside, nearer, higher) {
    const [dx, dz] = [to.x - from.x, to.z - from.z],
      away = Math.hypot(dx, dz) || 1,
      [ux, uz] = [dx / away, dz / away];
    camera.position.set(from.x - uz * aside + ux * nearer, from.y + higher, from.z + ux * aside + uz * nearer);
    camera.lookAt(to.x, to.y, to.z);
  }
  function setAngle(wanted) {
    const half = Math.min(Math.tan((ACROSS / 2) * RADIANS), WIDE * Math.tan((wanted / 2) * RADIANS)),
      across = Math.atan(half / camera.aspect) / RADIANS,
      fov = now ? Math.max(wanted, Math.min(TALLEST, across * 2)) : wanted;
    if (Math.abs(camera.fov - fov) < 1e-4) return;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  // A view that tells of no rain leaves it as the visitor or the weather has it.
  function rainAs(rain) {
    if (rain !== undefined || isHeld) setRain(rain ?? null);
    isHeld = rain !== undefined;
  }
  function go(which) {
    const view = typeof which === 'number' ? views[which] : views.find(({ name }) => name === which);
    if (!view) return false;
    const ready = isOpen
      ? readyBefore({ ...lay(view.eye, view.level, {}), look: lay(view.look, view.level, {}), place: view.place })
      : null;
    if (ready) {
      const trip = (next = {});
      void ready.then(current => {
        if (next !== trip) return;
        if (current === false) next = null;
        else show(view);
      });
    } else show(view);
    return true;
  }
  function show(view, hover = false) {
    next = null;
    hovering = hover;
    if (!hover) visitor?.end();
    now = view;
    clock = 0;
    lay(view.eye, view.level, from);
    lay(view.look, view.level, to);
    setAngle(view.fov ?? usual);
    if (hover && visitor) visitor.hover({ eye: [from.x, from.y, from.z], look: [to.x, to.y, to.z] });
    else stand(0, 0, 0);
    if (view.hour !== undefined) setHour(view.hour);
    rainAs(view.rain);
    onView(view);
    if (!hover && view.begins) take();
  }
  const standAt = ({ eye, look, level }) => {
    const heightOf = point => Object.values(lay(point, level, {}));
    return { eye: heightOf(eye), look: heightOf(look) };
  };
  const named = () => viewInAddress(host);
  // The visit begins in the air, a little over where a walker's eyes would be, unless its first view says `fly: false`.
  function open() {
    begin();
    isOpen = true;
  }
  function begin() {
    if (go(named())) return;
    go(0);
    if (!now || !visitor) return; // it began by itself, or nobody is here to set off
    const isAloft = views[0].fly ?? true;
    leave();
    if (isAloft) camera.position.y += OPENS_OVER;
    visitor.begin(isAloft);
  }
  function leave() {
    next = null;
    if (!now) return;
    now = null;
    hovering = false;
    setAngle(usual);
    rainAs();
  }
  function take() {
    if (!now || !visitor) return;
    if (hovering) return leave();
    const isAloft = now.fly ?? now.eye[1] > WALKS_UNDER;
    leave();
    visitor.begin(isAloft);
  }
  function press(event) {
    if (event.repeat || event.target?.closest?.('input, textarea, select') || event.ctrlKey || event.metaKey || event.altKey) return false;
    if (now && visitor && (SETS_OFF.has(event.code) || event.code === 'KeyF')) {
      take();
      if (event.code !== 'KeyF') return false; // it goes on to the visitor, who walks by it
      visitor.begin(true); // up from the ground, or on through the air
      return true;
    }
    const number = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
    if (!number || !go(Number(number[1]) - 1)) return false;
    return true;
  }
  const follow = () => void (named() && go(named()));
  if (!visitor) host.addEventListener?.('keydown', press);
  host.addEventListener?.('hashchange', follow);
  canvas?.addEventListener?.('pointerdown', take, true); // before the visitor hears it, who then looks about by the same drag

  return {
    views,
    now: () => now,
    standAt,
    hover: view => show(view, true),
    open,
    go,
    take,
    leave,
    press,
    update(seconds) {
      if (hovering) {
        // Touch controls can set off without a key. The visitor keeps the camera throughout.
        if (camera.position.distanceToSquared(from) > 1e-6) leave();
        else setAngle(now.fov ?? usual);
        return false;
      }
      if (now && visitor?.going()) leave(); // a map or a search has set them down elsewhere
      if (!now) return false;
      clock += seconds;
      setAngle(now.fov ?? usual); // the page may have been turned
      const far = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z),
        wide = Math.min(now.eye[1] < WALKS_UNDER ? drift.onFoot : drift.most, far * drift.share) * (now.drift ?? 1),
        free = solids.distance(from.x, from.y, from.z, wide + OFF_WALLS) - OFF_WALLS,
        reach = Math.max(0, Math.min(wide, free)) * Math.min(1, clock / drift.comes),
        turned = i => Math.sin((clock / drift.seconds[i]) * Math.PI * 2);
      stand(turned(0) * reach, turned(1) * reach * drift.near, turned(2) * reach * drift.rise);
      return true;
    },
    dispose() {
      host.removeEventListener?.('keydown', press);
      host.removeEventListener?.('hashchange', follow);
      canvas?.removeEventListener?.('pointerdown', take, true);
    },
  };
}
