/**
 * The way through a world's films: a marker stands where each is set and starts it when somebody walks in, a pointer on the page leads to
 * the one suggested next, and a line says what to do. The markers are `createSceneMarkers`'; here is when they stand, what they start and
 * what the page says.
 *
 * ```js
 * import { createLabelRange } from 'roamwright/rendering/marks/label-range.js';
 * import { createStoryGuide } from 'roamwright/rendering/marks/story-guide.js';
 *
 * const valley = { id: 'valley', flyable: true, ground: groundAt },
 *   guide = createStoryGuide({
 *     films: [{ title: 'The ford at dusk', space: 'valley', marker: [2, 0] }],
 *     markers: { camera, defaultParent: scene, getViewport: () => ({ width: 1280, height: 720 }), labelRange: createLabelRange(4, 30) },
 *     space: () => valley,
 *     spaceOf: () => valley,
 *     placeOf: (film, out) => Object.assign(out, { x: 40, y: 0, z: -12 }),
 *     isSeen: () => false,
 *     begin: film => console.log(film.title), // somebody has stepped into its ring
 *     visitor: { player: { x: 0, y: 1.7, z: 0 }, isFlying: () => false },
 *   });
 * guide.stand();
 * guide.refresh();
 * guide.update(1 / 60, seconds); // each frame
 * ```
 * @level world
 * @need the films of a world to be found by walking up to them
 * @module
 */
import { createSceneMarkers, projectWaypoint } from './scene-markers.js';

const WADED = 1.5, // metres of water a visitor still walks through
  LINE_EVERY = 0.35; // seconds between two looks at what the line should say

/** What the guide tells the visitor. `titleOf` puts a film's name behind the first two. */
export const STORY_GUIDE_WORDS = Object.freeze({
  stepIn: 'Step into the ring',
  stepBack: 'Step out and back into the ring',
  allSeen: 'The tale is told · wander freely',
  leave: 'Leave this place when you are ready',
});

/**
 * The height at which a marker stands: on the ground, or on water shallow enough to wade, where its ring would else lie on the bed and show
 * only at the banks.
 * @param {{ ground: (x: number, z: number) => number, group?: { userData: object } }} space Its group holds its sheets of water as
 *   `userData.waters`, each with its level `y` and the box it lies in, `over` ([least x, least z, most x, most z]).
 * @param {number} x In metres.
 * @param {number} z In metres.
 * @returns {number} In metres.
 */
export function markerFoot({ ground, group }, x, z) {
  const bed = ground(x, z);
  let foot = bed;
  for (const { y, over } of group?.userData?.waters ?? [])
    if (over && y - bed < WADED && x > over[0] && x < over[2] && z > over[1] && z < over[3]) foot = Math.max(foot, y);
  return foot;
}

/**
 * @param {object} options
 * @param {object[]} options.films Each with its `space` (an id), its `title` and its `marker` ([east, south] of its place, metres). The guide
 *   notes where a marker stands as the film's `pos`.
 * @param {object} options.markers For `createSceneMarkers`: `camera`, `getViewport`, `labelRange`, `createBeam` and all else it takes.
 * @param {() => { id: string, flyable?: boolean }} options.space The space the visitor is in.
 * @param {(id: string) => object | null} options.spaceOf A space that stands, by its id, or null for one that does not.
 * @param {(film: object, out: { x: number, y: number, z: number }) => void} options.placeOf Writes where a film is set.
 * @param {(space: object, x: number, z: number) => number | null} [options.roofAt] The clear height over a point, null under the sky.
 * @param {(film: object) => boolean} options.isSeen
 * @param {(film: object) => void} options.begin Starts a film: somebody has walked into its marker.
 * @param {{ player: object, isFlying: () => boolean, isAbout?: () => boolean, isBusy?: () => boolean, inFilm?: () => boolean }} options.visitor
 *   `isAbout`: they walk or fly in the world; `isBusy`: a panel or the dark is over it; `inFilm`: a film plays or is made ready, and no marker
 *   shows.
 * @param {{ next: object | null }} [options.story] Where the film suggested next is kept, for a world that reads it elsewhere.
 * @param {() => object | null} [options.suggest] The film suggested next; the first not seen unless given.
 * @param {(part: 'line' | 'pointer' | 'map' | 'bar') => HTMLElement | null} [options.element] What the page has of the guide: the line, the
 *   pointer to the next film, the map's button (class `pulse` while the next film is in another land) and the buttons' column, which the
 *   pointer keeps right of. A page without one has nothing told there.
 * @param {(film: object) => string} [options.titleOf] A film's name in the line.
 * @param {Partial<typeof STORY_GUIDE_WORDS> | (() => Partial<typeof STORY_GUIDE_WORDS>)} [options.words]
 * @param {number} [options.edgeGap=34] Pixels the pointer keeps from the page's edge and from the buttons.
 * @param {(beam: object | null) => void} [options.favour] Told of the beam over the next film, for a world that thins its beams out.
 * @returns {{ story: { next: object | null }, markers: object[], stand: () => void, refresh: () => void, suggest: () => void,
 *   update: (dt: number, seconds: number) => void, arrived: () => void, letGo: (space: string) => void }} `stand` sets a marker at each film whose space stands
 *   and has none; `refresh` shows those that can be played; `suggest` picks the next anew; `arrived` disarms them, so that a light is stepped
 *   into and never woken in; `letGo` forgets those of a space that is gone.
 */
export function createStoryGuide({
  films,
  markers: look,
  space,
  spaceOf,
  placeOf,
  roofAt = () => null,
  isSeen,
  begin,
  visitor: { player, isFlying, isAbout = () => true, isBusy = () => false, inFilm = () => false },
  story = { next: null },
  suggest = () => films.find(film => !isSeen(film)) ?? null,
  element = () => null,
  titleOf = film => film.title,
  words = {},
  edgeGap = 34,
  favour = () => {},
}) {
  const kit = createSceneMarkers(look),
    isOpen = film => !isSeen(film), // nothing is locked: the guide only suggests an order
    anchor = { x: 0, y: 0, z: 0 },
    at = { x: 0, y: 0, off: false, behind: false },
    shown = { line: undefined, pulse: undefined, x: undefined, y: undefined, off: undefined },
    keep = { clearLeft: edgeGap, edgeGap };
  let lineDue = 0;

  function stand() {
    const entries = [];
    for (const film of films) {
      const within = film.pos ? null : spaceOf(film.space);
      if (!within) continue;
      placeOf(film, anchor);
      const x = anchor.x + film.marker[0],
        z = anchor.z + film.marker[1],
        y = markerFoot(within, x, z);
      film.pos = { x, y, z };
      entries.push({
        ev: film,
        spaceId: film.space,
        parent: within.group || look.defaultParent,
        x,
        y,
        z,
        roof: roofAt(within, x, z),
        inside: !within.flyable,
      });
    }
    if (entries.length) kit.addMarkers(entries);
  }

  // What the line says now; empty for nothing.
  function lineFor(roomFilm) {
    const say = { ...STORY_GUIDE_WORDS, ...(typeof words === 'function' ? words() : words) };
    if (roomFilm && isAbout() && !isBusy()) return `${roomFilm.armed ? say.stepIn : say.stepBack} · ${titleOf(roomFilm.ev)}`;
    if (!story.next) return say.allSeen;
    return story.next.space !== space().id && !space().flyable ? say.leave : '';
  }
  function tell(roomFilm) {
    const bar = element('bar'),
      line = lineFor(roomFilm);
    if (bar) keep.clearLeft = bar.offsetLeft + bar.offsetWidth + edgeGap;
    // where beams crowd the view, the one of the film the story leads to stands first
    favour((story.next && kit.markers.find(marker => marker.ev === story.next)?.beam) || null);
    if (line !== shown.line) {
      shown.line = line;
      const sign = element('line');
      if (sign) {
        sign.textContent = line;
        sign.hidden = !line;
      }
    }
    const pulse = !line && !!story.next && story.next.space !== space().id && !!space().flyable;
    if (pulse !== shown.pulse) {
      shown.pulse = pulse;
      element('map')?.classList.toggle('pulse', pulse);
    }
  }
  function point() {
    const pointer = element('pointer');
    if (!pointer) return;
    const target = isAbout() && story.next?.space === space().id ? story.next.pos : null;
    if (!target) {
      if (!pointer.hidden) pointer.hidden = true;
      return;
    }
    projectWaypoint(target, look.camera, look.getViewport(), keep, at);
    if (pointer.hidden) pointer.hidden = false;
    if (at.x === shown.x && at.y === shown.y && at.off === shown.off) return;
    shown.x = at.x;
    shown.y = at.y;
    shown.off = at.off;
    pointer.style.transform = `translate(${at.x}px,${at.y}px)`;
    pointer.classList.toggle('edge', at.off);
  }

  return {
    story,
    markers: kit.markers,
    stand,
    refresh: () => kit.refresh({ shown: !inFilm(), isDone: isSeen, isEligible: isOpen }),
    suggest() {
      story.next = suggest();
      lineDue = 0;
    },
    update(dt, seconds) {
      const { triggered, roomEvent } = kit.update({
        time: seconds,
        spaceId: space().id,
        canTrigger: isAbout() && !isBusy(),
        player,
        flying: isFlying(),
        isEligible: isOpen,
        onTrigger: begin,
      });
      if (triggered) return;
      lineDue -= dt;
      if (lineDue <= 0) {
        lineDue = LINE_EVERY;
        tell(roomEvent);
      }
      point();
    },
    arrived: kit.disarmAll,
    letGo(id) {
      kit.releaseSpace(id);
      for (const film of films) if (film.space === id) film.pos = null;
    },
  };
}
