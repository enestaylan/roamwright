/**
 * The names of a world's places, written over them as the visitor goes about: each stands above its own roof, is read from as far off as the
 * thing is tall, and goes when nothing of the place itself can be seen or one stands on it; under a roof any wall between hides it. They keep clear of one another and of the page's small map and keys.
 * `createWorld` makes them of its `places`; `names: false` leaves them out.
 *
 * ```js
 * const names = createWorldNames({
 *   renderer,
 *   camera,
 *   canvas,
 *   spaces: createSpaces({ id: 'square', flyable: true, ground: (x, z) => 0, bound: 200 }),
 *   places: [{ name: 'The clock tower', x: 12, z: -40, h: 34 }],
 * });
 * names.update(1 / 60); // each frame
 * ```
 *
 * @level page
 * @need the names of a small world's places over their roofs
 * @module
 */
import * as THREE from 'three';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { createStageView } from '../../runtime/pages/stage-view.js';
import { createPlaceNames, DEFAULT_PLACE_TAG_STYLES } from '../marks/place-names.js';
import { createSightRay } from './world-tells.js';

const OVER = 2.5, // metres a name stands above its roof
  LEAST = Object.freeze({ landmark: 5, district: 9 }), // and at least above the ground
  SKYLINE = { far: 16000, scale: 0.76, priority: 2 }, // smaller than a roof name, read after the nearer roofs
  SKY = 460, // metres above the ground from which a roof is looked for
  FROM_AFAR = Object.freeze({ perMetre: 40, least: 260, most: 4000 }), // how far off a name is read, for each metre of its height
  TOO_NEAR = 0.8, // of its height: from nearer it would hang over one's head
  OWN = 1.4, // of its reach: a wall so near its middle is its own
  PARTS = Object.freeze([1, 0.55, 0.1]), // shares of its height at which one looks for the place itself
  EYES = 1.2, // metres above the ground from which on something of it may be seen
  NO_ROOF = 0.4, // of the height of its name: how high a place is taken for that has nothing solid in its middle
  REACH = 10, // metres, where its row says none
  ROOF = 60, // metres over one's head up to which a ceiling is looked for
  ASKED = Object.freeze({ every: 0.3, apart: 0.037 }), // seconds between two looks at one name, and between two names
  LOOKS = 1.5, // milliseconds of a frame for looking whether walls hide them, one of them at least: with many coming into view at once some are read a frame or two later
  AHEAD = 0.5, // a street's name lies this much before the eyes, as the cosine of its turn from where they look
  LAID_OUT = 1; // seconds after which the page's own corners are measured again

const STREET = Object.freeze({ over: 4.4, far: 95, near: 9 }); // metres a street's name stands over it, from how far it is read, and how near it goes away

/**
 * Where a street's name stands along it: rows of places, one for each stretch, so that whoever is in it anywhere has the name before them.
 *
 * ```js
 * streetNameRows([{ name: 'Mill Lane', line: [[0, 0], [130, 0]] }]).map(({ x }) => x); // [32.5, 97.5]
 * ```
 *
 * @param {{ name?: string, line: number[][] }[]} streets Lines of `[x, z]`; one street may have several, and one without a name has none.
 * @param {{ apart?: number }} [options={}] `apart`: metres from one to the next at the most.
 * @returns {{ name: string, kind: 'district', street: true, x: number, z: number, h: number, far: number }[]}
 */
export function streetNameRows(streets, { apart = 80 } = {}) {
  const rows = [];
  for (const { name, line } of streets) {
    if (!name) continue;
    const parts = line
        .slice(1)
        .map(([x, z], i) => ({ from: line[i], way: [x - line[i][0], z - line[i][1]], long: Math.hypot(x - line[i][0], z - line[i][1]) })),
      whole = parts.reduce((sum, { long }) => sum + long, 0),
      count = Math.max(1, Math.ceil(whole / apart));
    for (let i = 0; i < count; i++) {
      let left = (whole * (i + 0.5)) / count;
      const part = parts.find(({ long }) => left <= long || ((left -= long), false)) ?? parts.at(-1),
        share = part.long ? Math.min(1, left / part.long) : 0,
        [x, z] = part.from.map((from, axis) => from + part.way[axis] * share);
      if (rows.some(row => row.name === name && Math.hypot(row.x - x, row.z - z) < apart * 0.6)) continue;
      rows.push({ name, kind: 'district', street: true, x, z, h: STREET.over, far: STREET.far });
    }
  }
  return rows;
}

/**
 * Makes the names.
 *
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer
 * @param {THREE.PerspectiveCamera} options.camera
 * @param {HTMLElement} options.canvas What they are seen on.
 * @param {object} options.spaces What `createSpaces` gave: the ground, and the walls that hide.
 * @param {(x: number, z: number) => number} [options.groundAt] The ground between the eye and a place, where that of `spaces` feels every kerb: a line over a whole campus would have all its kerbs worked out.
 * @param {object[]} [options.places=[]] Rows of `PLACE_FIELDS`. `h` is how high above the ground its name stands (else over the roof found there),
 *   `far` from how far it is read. A landmark with `sight: [x, y, z]` is named just above that point in world metres,
 *   with a smaller name. Its own x and z are the lookout, used for travel.
 * @param {{ name?: string, line: number[][] }[]} [options.streets=[]] Streets that are named as well, each along its line (`streetNameRows`); a place of the same
 *   name then stands on the map alone.
 * @param {number} [options.most=6] How many are read at once.
 * @param {string} [options.font] As `createPlaceNames` takes it.
 * @param {() => boolean} [options.mayShow] Whether any may be read just now (not in a film, nor under a map).
 * @param {(x: number, z: number) => number | null} [options.farGround] The relief for sight lines beyond the local land, null where `groundAt` holds.
 * @param {() => boolean} [options.farStands] Whether the far land that the `sight`s lie in is drawn yet: until then none of them is named, for the name would hang over nothing.
 * @param {() => number} [options.getNight] 0 by day, 1 at night.
 * @param {() => Array<HTMLElement | null | undefined>} [options.keepClear] What of the page they keep off.
 * @param {(sprite: THREE.Sprite) => void} [options.add] Where a name is put: the overlay of the picture, or a scene.
 * @param {ReturnType<typeof import('../../runtime/pages/stage-view.js').createStageView>} [options.stage] The page as it is seen, on a phone that turns it on its side.
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {{ names: object, shown: () => string[], update: (seconds: number) => void, dispose: () => void }} `names` is what `createPlaceNames`
 *   gave; `shown`, those that are read just now.
 */
export function createWorldNames({
  renderer,
  camera,
  canvas,
  spaces,
  groundAt = spaces.worldSpace.ground,
  places = [],
  streets = [],
  most = 6,
  font,
  mayShow = () => true,
  farGround,
  farStands = () => true,
  getNight = () => 0,
  keepClear = () => [],
  add = () => {},
  host = globalThis,
  stage = createStageView(host),
}) {
  const { solids } = spaces,
    along = streetNameRows(streets),
    firstOf = createSightRay({ groundAt, solids, far: FROM_AFAR.most }),
    skylineRay = farGround ? createSightRay({ groundAt: (x, z) => farGround(x, z) ?? groundAt(x, z), solids }) : firstOf,
    roofRay = createSightRay({ groundAt, solids, far: ROOF }),
    from = new THREE.Vector3(),
    way = new THREE.Vector3(),
    met = new THREE.Vector3(),
    DOWN = new THREE.Vector3(0, -1, 0),
    UP = new THREE.Vector3(0, 1, 0);

  function roofOver({ x, z }) {
    const ground = groundAt(x, z);
    return firstOf(from.set(x, ground + SKY, z), DOWN, met) === 'solid' ? met.y - ground : 0;
  }
  function styleOf(place) {
    if (place.sight) return [place.far ?? SKYLINE.far, 0, OVER, SKYLINE.scale, SKYLINE.priority];
    if (place.street) return [place.far, STREET.near, place.h, 0.8, 4];
    const { kind } = place,
      usual = DEFAULT_PLACE_TAG_STYLES[kind];
    if (!(kind in LEAST)) return place.h ? [usual[0], usual[1], place.h, usual[3], usual[4]] : usual;
    const height = place.h ?? Math.max(LEAST[kind], roofOver(place) + OVER),
      far = place.far ?? clamp(height * FROM_AFAR.perMetre, FROM_AFAR.least, FROM_AFAR.most);
    return [far, height * TOO_NEAR, height, usual[3], usual[4]];
  }

  // ── Whether a wall stands between: asked now and then, each name in its turn ──
  const looked = new Map();
  let now = 0,
    until = 0; // when this frame has had its looks: not before the first of them
  // Who stands on the place itself, under its name or a little over it, does not have it before his eyes.
  const isOn = ({ reach = 0 }, x, y, z) => {
    const { position } = camera;
    return Math.hypot(position.x - x, Math.max(0, position.y - y), position.z - z) < reach;
  };
  // Out of doors a house's own wall does not hide the name over its roof; who is within a house sees no name but through a window.
  const over = { is: false, next: 0 };
  function isUnderRoof() {
    if (now >= over.next) {
      over.next = now + ASKED.every;
      over.is = roofRay(from.copy(camera.position), UP, met) === 'solid';
    }
    return over.is;
  }
  // Whether something stands before a point; what stands within the place's own reach is the place, and hides nothing if that `counts`.
  function isHidden({ reach = REACH, sight }, x, y, z, counts) {
    from.copy(camera.position);
    const far = way.set(x, y, z).sub(from).length(),
      on = (sight ? skylineRay : firstOf)(from, way.divideScalar(far), met, far);
    return !!on && met.distanceTo(from) < far && !(counts && Math.hypot(met.x - x, met.z - z) <= reach * OWN);
  }
  function isUnseen(place, x, y, z) {
    if (place.street && named.get(place.name)?.row !== place) return true;
    if (place.sight && !farStands()) return true;
    if (isOn(place, x, y, z)) return true;
    let last = looked.get(place);
    if (!last) looked.set(place, (last = { is: true, next: 0 })); // (unread until it is looked for)
    if (now < last.next || performance.now() > until) return last.is;
    if (until === Infinity) until = performance.now() + LOOKS;
    last.next = now + ASKED.every + looked.size * ASKED.apart;
    // The far summit has a world height of its own, beyond the ground that can be walked.
    if (place.sight) {
      last.is = isHidden(place, x, place.sight[1], z, false);
      return last.is;
    }
    // out of doors it is the place that must be before the eyes, any part of it: its name over the roofs of others tells nobody anything
    const ground = groundAt(x, z) ?? y;
    last.top ??= roofOver(place) || (y - ground) * NO_ROOF;
    const roof = ground + Math.max(EYES, last.top);
    last.is = isUnderRoof()
      ? isHidden(place, x, y, z, false)
      : PARTS.every(share => isHidden(place, x, lerp(ground + EYES, roof, share), z, true));
    return last.is;
  }

  // ── A street's name: once, where it is nearest before the eyes ──
  const named = new Map(); // the row of each street that is read now
  let chosen = -Infinity;
  function chooseStretches() {
    if (now - chosen < ASKED.every) return;
    chosen = now;
    camera.getWorldDirection(way);
    named.clear();
    for (const row of along) {
      const [dx, dz] = [row.x - camera.position.x, row.z - camera.position.z],
        off = Math.hypot(dx, dz);
      if (off < STREET.near || off > STREET.far || dx * way.x + dz * way.z < off * AHEAD) continue;
      if (off < (named.get(row.name)?.off ?? Infinity)) named.set(row.name, { row, off });
    }
  }

  // ── What of the page is kept clear ──
  let corners = [],
    measured = -Infinity;
  function measureCorners() {
    if (now - measured < LAID_OUT) return;
    measured = now;
    const { left, top } = stage.rectOf(canvas);
    corners = keepClear()
      .filter(Boolean)
      .map(stage.rectOf)
      .filter(box => box.width)
      .map(box => [box.left - left, box.top - top, box.left - left + box.width, box.top - top + box.height]);
  }
  const isBlocked = (x0, y0, x1, y1) => corners.some(([left, top, right, bottom]) => x0 < right && x1 > left && y0 < bottom && y1 > top);

  const page = { width: 1, height: 1 },
    bounds = { top: 0, rightLeft: 1, rightBottom: 0 },
    isStreet = new Set(along.map(({ name }) => name)),
    rows = [...places.filter(({ name }) => !isStreet.has(name)).map(place => ({ kind: 'landmark', ...place })), ...along],
    names = createPlaceNames({
      ...{ camera, renderer, getNight, isBlocked, isUnseen, styleOf, host, maxVisible: most, hudLeftPx: 0 },
      ...(font && { font }),
      getLocations: () => rows,
      getSpace: () => spaces.space,
      getSpaces: () => spaces.spaces,
      defaultSpaceId: spaces.worldSpace.id,
      isBuilt: () => true,
      isShown: mayShow,
      getViewport: () => page,
      getHudBounds: () => bounds,
      onSpriteCreated: add,
    });

  return {
    names,
    shown: () => names.tags.filter(({ sp }) => sp.visible).map(({ loc }) => loc.name),
    update(seconds) {
      now += seconds;
      until = Infinity;
      page.width = bounds.rightLeft = canvas.clientWidth || 1;
      page.height = canvas.clientHeight || 1;
      measureCorners();
      chooseStretches();
      names.update(seconds);
    },
    dispose: names.dispose,
  };
}
