/**
 * The ways into buildings whose insides are spaces of their own, shown by the buildings themselves: a building's outline is
 * drawn as a soft line of light, which from the air marks it out among the roofs and dims as the visitor comes close, and a
 * faint glow hangs down its walls from it, so the building shines a little, brighter at its edges; both breathe slowly, as a
 * lamp's flame does. A pillar of light can stand beside the doorway, rising over the building. The doorway takes a visitor
 * inside, on foot or flying in to it, and so does the building itself, wherever they walk into its walls or fly through them
 * or its roof (`runtime/towns/building-bodies.js`).
 *
 * An outline may be set down long after its land stands, by a building raised as the visitor nears it. So that its light is not
 * the first drawn with its programs, in the visitor's sight, each space with a doorway draws both lights once, with no area,
 * behind the loading screen it stands behind, and keeps them. A pillar needs none of this: it is raised with its doorway.
 *
 * ```js
 * const doors = createDoorwayLights({
 *   places: [{ id: 'mill', enter: 'cellar', x: 40, z: -20, door: [0, 4] }],
 *   spaces: { world: spaces.space },
 *   isBuilt: id => id === 'world',
 *   getSpace: () => spaces.space,
 *   root: scene,
 * });
 * console.log(typeof doors);
 * ```
 *
 * @level place
 * @need buildings one can enter, told by a soft light on their edges
 * @module
 */
import { Group } from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { bodyOfOutline, bodyOfPlan, createWayIn } from '../../runtime/towns/building-bodies.js';
import { findClearExit, stepDoorwayTrigger } from '../../runtime/visitor/doorways.js';
import { glowLines } from '../light/glow-lines.js';
import { glowShell } from '../light/glow-shell.js';
import { createPackedMaterialWarmer } from '../loading/settlement-quarter-warm.js';

const BREATH_PACE = 0.9, // radians a second of the slow breathing
  LOOK_EVERY = 60, // frames between looks for doorways whose place has been set out since
  MOVED = 0.05; // metres a doorway's ground must have moved for its light to follow
const SHELL_ORDER = 17,
  LINE_ORDER = 18;

/** How a doorway's lights look unless a world says otherwise. */
export const DOORWAY_LOOK = Object.freeze({
  color: 0xffc27a, // warm, as lamplight
  breath: 0.12, // how much the lights brighten and dim
  // the outline: its half width in CSS pixels, its strength, and how much of it is left within `near` metres, rising to all of
  // it at `far`
  line: Object.freeze({ width: 2.4, alpha: 0.85, close: 0.3, near: 25, far: 110 }),
  // the walls' glow: its strength by night and by day (against sunlit walls a light must be stronger to be seen), its wash over
  // a wall faced squarely and its rim where the walls turn away, and how much of it is left close to (it is there to be found
  // from afar, and is quiet beside the door)
  shine: Object.freeze({ night: 0.5, day: 2.6, wash: 0.08, rim: 0.7, close: 0.55 }),
});

/**
 * @param {object} options
 * @param {object[]} options.places Every place of the world; those with `enter` have a doorway. A place gives `id`, `enter` (the
 *   space it leads into), `space` (the one it stands in, `home` unless said), and where it is: `x` and `z`, or `off` from its
 *   space's origin. It may give `door` (the doorway's offset, in metres), `doorY`, `dynamicY` (its ground rises and falls),
 *   `out` (where one who leaves stands, from the origin), `inside` (the arrival within), `reach` and `rearm` (metres), and
 *   `when` (the name of the `conditions` entry that says whether it is open).
 * @param {string} [options.home='world'] Id of the space of places that name none.
 * @param {Record<string, object>} options.spaces Spaces by id: `id`, `origin`, `ground(x, z)`, `group`.
 * @param {(id: string) => boolean} options.isBuilt
 * @param {() => object} options.getSpace The space the visitor is in.
 * @param {{ add: Function }} options.root What holds the lights of a space with no group of its own.
 * @param {Map<string, number[]>} options.outlines Each building's outline by its place's id (`geometry/meshes/outline-segments.js`),
 *   and `options.shines` those whose walls glow.
 * @param {Map<string, number[]>} options.shines
 * @param {Record<string, object | object[] | string>} [options.bodies] By place, the building behind its doorway where that is
 *   not as solid as its outline: a plan or several (`bodyOfPlan`, from the place's own point), or the id of the place whose
 *   outline is this building's too.
 * @param {(space: object, x: number, z: number) => object | null} [options.raisePillar] Makes the pillar of light beside a
 *   doorway, an object to be placed at its foot.
 * @param {{ position: object }} options.camera
 * @param {{ width: number, height: number, clientWidth: number }} options.canvas
 * @param {{ frame: number, elapsed: number, mode: string, panel: any, fly: boolean }} options.page
 * @param {{ x: number, y: number, z: number }} options.player
 * @param {(out: object) => void} [options.wish] The way the visitor asks to go (`createPlayer`'s `wish`).
 * @param {object} [options.wayIn] Over `WAY_IN`: how a visitor goes in anywhere but by the door.
 * @param {() => number} [options.getDay] 0 by night to 1 by day.
 * @param {(x: number, z: number, radius: number) => boolean} options.collide
 * @param {number} [options.eyeHeight=1.7]
 * @param {(space: string, how: { at?: string, out: object }) => void} options.onEnter A visitor has gone in: which space, where
 *   they arrive, and where they stand when they come out.
 * @param {Record<string, (space: object) => boolean>} [options.conditions] What a place's `when` names, so that places stay plain data.
 * @param {object} [options.look] Over `DOORWAY_LOOK`.
 * @returns {{ build: () => void, update: () => void, disarm: () => void, release: (id: string) => void,
 *   buildingWithin: (distance: number) => object | null }} `build()` raises the
 *   lights of what stands now; `update()` runs each frame; `disarm()` as the visitor arrives anywhere, so that nobody is taken
 *   straight back through a door; `release(id)` when a space is let go, its lights with it; `buildingWithin(distance)` is the
 *   nearest place whose door is open and whose walls can be gone into, that many metres about the visitor or nearer.
 */
export function createDoorwayLights({
  places,
  home = 'world',
  spaces,
  isBuilt,
  getSpace,
  root,
  outlines,
  shines,
  bodies = {},
  raisePillar = () => null,
  camera,
  canvas,
  page,
  player,
  wish,
  wayIn,
  getDay = () => 1,
  collide,
  eyeHeight = 1.7,
  onEnter,
  look = {},
  conditions = {},
}) {
  const { color, breath, line, shine } = { ...DOORWAY_LOOK, ...look },
    doors = [],
    buildings = [], // the doors of one space that lead to the same inside are one building's
    entry = createWayIn({ player, wish, eyeHeight, rule: wayIn }),
    made = new Set(), // the places whose doorway has been made
    warmed = new Set(), // the spaces whose lights' programs are built
    warm = createPackedMaterialWarmer({ loading: () => page.mode !== 'play' && page.mode !== 'scene' });

  // Builds the programs of the lights a space's doorways may have, by one of each with no area.
  function warmLights(own) {
    if (warmed.has(own.id)) return;
    warmed.add(own.id);
    const holder = new Group(),
      line = glowLines([0, 0, 0, 0, 0, 0], color),
      sheet = glowShell([0, 1, 0, 1, 1, 0], () => 0, color);
    holder.name = 'doorway lights, warmed';
    line.material.uniforms.width.value = 0;
    sheet.geometry.attributes.position.array.fill(0);
    for (const { geometry, material } of [line, sheet]) warm(holder, material, { geometry, castShadow: false, receiveShadow: false });
    (own.group || root).add(holder);
  }

  function outsideOf(door) {
    const { out } = door.place;
    if (!out) return findClearExit(door.x, door.z, collide, (x, z) => getSpace().ground(x, z), { eyeHeight });
    const origin = spaces[door.land]?.origin,
      x = (origin?.x ?? 0) + out[0],
      z = (origin?.z ?? 0) + out[1];
    return { x, y: getSpace().ground(x, z) + eyeHeight, z, yaw: Math.atan2(door.x - x, door.z - z) };
  }

  // Where a place's doorway lies, or null while its place is not set out.
  function doorwayOf(place) {
    const own = spaces[place.space ?? home],
      [dx, dz] = place.door ?? [0, 0];
    if (place.x !== undefined) return { x: place.x + dx, z: place.z + dz };
    // An offset from a named landmark must wait until the landmark is set out: the space's origin can be kilometres away.
    if (place.at || !place.off || !own?.origin) return null;
    return { x: own.origin.x + place.off[0] + dx, z: own.origin.z + place.off[1] + dz };
  }

  const groundOf = (place, own, x, z) => (place.doorY !== undefined ? place.doorY : own.ground(x, z));

  function standPillar(door, own) {
    door.shaft = raisePillar(own, door.x, door.z);
    if (!door.shaft) return;
    door.shaft.position.set(door.x, door.y, door.z);
    (own.group || root).add(door.shaft);
  }

  function setHeight(door, y) {
    for (const body of door.bodies) body.lift += y - door.y;
    door.y = y;
    if (door.shaft) door.shaft.position.y = y;
  }

  function light(door, own, segments) {
    const group = own.group || root;
    door.lines = glowLines(segments, color);
    door.lines.renderOrder = LINE_ORDER;
    group.add(door.lines);
    // the glow hangs to the ground, or to the outline's lowest line where that stands higher (on a plinth, a wall's top)
    let lowest = Infinity;
    for (let i = 1; i < segments.length; i += 3) lowest = Math.min(lowest, segments[i]);
    const walls = shines.get(door.place.id);
    door.shine = walls ? glowShell(walls, (x, z) => Math.max(own.ground(x, z), lowest), color) : null;
    if (!door.shine) return;
    door.shine.renderOrder = SHELL_ORDER;
    door.shine.material.uniforms.wash.value = shine.wash;
    door.shine.material.uniforms.rim.value = shine.rim;
    group.add(door.shine);
  }

  function buildingOf(door) {
    let building = buildings.find(b => b.land === door.land && b.enter === door.place.enter);
    if (!building) buildings.push((building = { land: door.land, enter: door.place.enter, doors: [], armed: false, left: 0, pushed: 0 }));
    building.doors.push(door);
    return building;
  }

  // What stands behind a door: as its plan says, or once its builder has set its outline down.
  function raiseBodies(door) {
    const { id, door: [dx, dz] = [0, 0] } = door.place,
      body = bodies[id] ?? id;
    if (typeof body !== 'string') {
      door.bodies = [body].flat().map(plan => bodyOfPlan(plan, door.x - dx, door.z - dz, door.y));
      door.solid = true;
      return;
    }
    const segments = outlines.get(body),
      solid = segments && bodyOfOutline(segments, door.y);
    if (solid) door.bodies = [solid];
    door.solid = !!segments;
  }

  function build() {
    for (const place of places) {
      if (!place.enter || made.has(place) || !isBuilt(place.space ?? home)) continue;
      warmLights(spaces[place.space ?? home]);
      const at = doorwayOf(place);
      if (!at) continue;
      made.add(place);
      const own = spaces[place.space ?? home],
        door = { place, land: own.id, x: at.x, y: groundOf(place, own, at.x, at.z), z: at.z, armed: false, open: false };
      door.lines = door.shine = door.shaft = null;
      door.solid = false;
      door.bodies = [];
      door.rearm = place.rearm;
      door.building = buildingOf(door);
      // one pillar to a building in a space: a second way into the same space (a hatch in its roof) has none
      door.pillar = !doors.some(d => d.land === own.id && d.shaft && d.place.enter === place.enter);
      if (door.pillar) standPillar(door, own);
      doors.push(door);
    }
    // An outline may come later than its doorway: what stands on a land can be raised as the visitor nears it. And a doorway's
    // pillar and outline stand in the space its building is in: built again after that space was let go, they are raised again.
    for (const door of doors) {
      if (!isBuilt(door.land)) continue;
      const own = spaces[door.land];
      warmLights(own);
      const y = groundOf(door.place, own, door.x, door.z);
      if (Math.abs(y - door.y) > MOVED) setHeight(door, y);
      if (door.pillar && !door.shaft) standPillar(door, own);
      if (!door.solid) raiseBodies(door);
      const segments = outlines.get(door.place.id);
      if (!door.lines && segments) light(door, own, segments);
    }
  }

  function takeIn(door) {
    onEnter(door.place.enter, { at: door.place.inside, out: outsideOf(door) });
  }

  function update() {
    if (page.frame % LOOK_EVERY === 0) build();
    if (!doors.length) return;
    const breathing = 1 + breath * Math.sin(page.elapsed * BREATH_PACE),
      pixels = canvas.width / Math.max(1, canvas.clientWidth), // pixels of the picture to a CSS pixel
      shining = shine.night + (shine.day - shine.night) * getDay(),
      space = getSpace(),
      shown = page.mode !== 'scene',
      { x: cx, y: cy, z: cz } = camera.position;
    for (let i = 0; i < doors.length; i++) {
      const door = doors[i],
        { place, lines, shaft } = door;
      if (door.land !== space.id) continue;
      const active = shown && (!place.when || !!conditions[place.when](space));
      door.open = active;
      if (shaft) shaft.visible = active;
      if (lines) lines.visible = active;
      if (door.shine) door.shine.visible = active;
      if (!active) continue;
      if (place.dynamicY) {
        const y = space.ground(door.x, door.z);
        if (Number.isFinite(y)) setHeight(door, y);
      }
      const far = sstep(line.near, line.far, Math.hypot(door.x - cx, door.y - cy, door.z - cz));
      if (lines) {
        const u = lines.material.uniforms;
        u.screen.value.set(canvas.width, canvas.height);
        u.width.value = line.width * pixels;
        u.opacity.value = line.alpha * breathing * (line.close + (1 - line.close) * far);
      }
      if (door.shine) door.shine.material.uniforms.opacity.value = shining * breathing * (shine.close + (1 - shine.close) * far);
      if (page.mode !== 'play' || page.panel) continue;
      if (stepDoorwayTrigger(door, player, page.fly, { eyeHeight, rearm: place.rearm, reach: place.reach })) {
        entry.wentIn(door.building, door.rearm);
        takeIn(door);
        return;
      }
    }
    if (page.mode !== 'play') entry.disarm();
    else if (page.panel) entry.rest(page.elapsed);
    else {
      const door = entry.step(buildings, space.id, page.elapsed, page.fly);
      if (door) takeIn(door);
    }
  }

  return {
    build,
    update,
    buildingWithin(distance) {
      const land = getSpace().id;
      let nearest = null,
        reach = distance;
      for (const { place, land: own, open, bodies, x, z } of doors) {
        const apart = Math.hypot(x - player.x, z - player.z);
        if (own !== land || !open || !bodies.length || apart > reach) continue;
        nearest = place;
        reach = apart;
      }
      return nearest;
    },
    disarm() {
      for (const door of doors) door.armed = false;
      entry.disarm();
    },
    release(id) {
      warmed.delete(id);
      for (const door of doors) if (door.land === id) door.shaft = door.lines = door.shine = null;
    },
  };
}
