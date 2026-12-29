/**
 * Takes a visitor from one space of a world to another and back, behind the dark: into a room or a vision set apart from the
 * land, through a second room by a door, out again to where they stood, and from one land to the next.
 *
 * It keeps where the visitor goes back to and the order of what happens (the dark, the space made ready, the visitor set down,
 * the view drawn until it is whole, the dark lifted), and gives the screen back when any of it fails. What a space is made of,
 * and what is shown when it is entered, is the world's.
 *
 * ```js
 * const spaces = { land: { id: 'land', ground: groundAt }, hut: { id: 'hut', ground: groundAt, spawn: { x: 0, z: 2, yaw: 0 } } };
 * let here = spaces.land;
 * const passage = createPassage({
 *   page: { mode: 'play', fly: false },
 *   places: { spaces, root: spaces.land, current: () => here, isLand: id => id === 'land', isRoom: id => id === 'hut', nameOf: id => id, ensure: async () => {}, show: to => (here = to), release() {} },
 *   visitor: { at: player, eye: 1.7, place: (x, z, yaw) => Object.assign(player, { x, z, yaw }), look() {}, setFly() {} },
 *   ...{ curtain: createCurtain({ element: () => document.createElement('div') }), screen: { clear() {}, progress() {}, done() {}, handOn() {}, say() {} } },
 *   stageArrival: async ({ place }) => place(),
 * });
 * await passage.enter('hut'); // behind the dark; `passage.leave()` brings him back to where he stood
 * ```
 *
 * @level world
 * @need a visitor who goes through a door into a room and comes back out
 * @module
 */

const INTRO_SECONDS = 7; // a space's own opening words stay this long, and longer where there is more to read:
const READING = 22; // letters a second
const WELCOME_SECONDS = 4.5;
const FAILED_SECONDS = 5;

const WORDS = {
  entering: name => `Entering ${name}`,
  preparing: name => `Preparing ${name}`,
  leaving: name => `Leaving ${name}`,
  returning: name => `Returning to ${name}`,
  welcome: 'Walk to the glowing marker to see what happened here.',
  failed: name => `${name} could not be reached. Try again when the network answers.`,
};

/**
 * @param {object} options
 * @param {{ mode: string, fly: boolean }} options.page The page's own state. A passage begins only in mode `'play'`, and holds the
 *   mode at `'preparing'` until the visitor has arrived.
 * @param {object} options.places
 * @param {Record<string, object>} options.places.spaces The spaces by id: `flyable`, `ground(x, z)`, `spawn` and `spawns` by name
 *   (`{ x, z, yaw, pitch, onGround, up }`), `arrive(at)` (told of the way in before the visitor is set down), `intro`, `group`.
 * @param {() => object} options.places.current The space the visitor is in.
 * @param {object} options.places.root The land every other land is left for.
 * @param {(id: string) => boolean} options.places.isLand Whether a space is a land, which is not left by a way back into it.
 * @param {(id: string) => boolean} options.places.isRoom Whether a space is entered by a door in the land: who leaves it flies.
 * @param {(id: string) => string} options.places.nameOf A space's name in the words shown.
 * @param {(id: string) => string | undefined} [options.places.openingOf] What a visitor reads as they arrive in a space, over its
 *   own `intro`.
 * @param {(id: string, arrival?: object) => Promise<any>} options.places.ensure Builds a space that does not stand.
 * @param {(space: object) => void} options.places.show Draws and walks another space from now on: its light, sky and air.
 * @param {(id: string) => any} options.places.release Lets go a space that has been left.
 * @param {(door?: string) => boolean} [options.places.leaveAlone] Leaves a space that has no land behind it on this page; true if it
 *   was one, and the visitor is on their way.
 * @param {(space: object) => ({ x: number, y: number, z: number, yaw: number, pitch: number, changed: boolean } | null)}
 *   [options.places.view] A better view to arrive by than the space's own `spawn`, with `changed` true.
 * @param {object} options.visitor
 * @param {{ x: number, y: number, z: number, yaw: number, pitch: number, vx: number, vy: number, vz: number }} options.visitor.at
 * @param {number} options.visitor.eye Their eye's height over the ground, metres.
 * @param {(x: number, z: number, yaw: number) => void} options.visitor.place Sets them down on the space they are in.
 * @param {() => void} options.visitor.look Turns the camera to where they stand.
 * @param {(on: boolean) => void} options.visitor.setFly
 * @param {(space: object) => void} [options.visitor.returned] They stand again where they stood in a space.
 * @param {{ fadeTo: (share: number) => Promise<void>, isHeld: () => boolean }} options.curtain As `createCurtain`'s.
 * @param {object} options.screen `clear()` (panels and cards make way), `progress(step, steps, text)`, `done()`, `handOn()` (another
 *   job takes the bar over), `say(text, seconds)`: an empty text takes away what was said.
 * @param {(options: { place: () => any }) => Promise<any>} options.stageArrival As `createVeiledArrival` makes.
 * @param {Partial<typeof WORDS>} [options.words]
 * @returns {{ enter: Function, enterLand: (id: string) => void, leave: (door?: string) => void,
 *   leaveTo: (x: number, y: number, z: number, yaw: number) => void, setSpace: (space: object, keepFrom?: boolean) => void,
 *   lost: () => void, failed: (name: string, error: Error) => void }}
 *   - `enter(id, { at, out, stand })` resolves when the visitor is there. `at`: another of the space's ways in (`spawns`). `out`:
 *     where leaving it sets them down instead of where they stood (`{ x, y, z, yaw }`, the eye's height for `y`): outside the
 *     doorway they went in by. `stand()`: sets them down elsewhere in the space, behind the dark, which stays until it resolves.
 *   - `enterLand(id)`: with no dark and no arrival; the caller places the visitor and has made sure the land stands.
 *   - `leave(door)`: back to where they stood. `leaveTo(x, y, z, yaw)`: to a spot of the land it was entered from.
 *   - `setSpace(space, keepFrom)`: only what is drawn and walked on changes; `keepFrom` keeps the space left standing.
 *   - `lost()`: a space could not be built. `failed(name, error)`: a journey that asked for one tells the visitor.
 */
export function createPassage({ page, places, visitor, curtain, screen, stageArrival, words = {} }) {
  const { spaces, root, isLand } = places,
    told = { ...WORDS, ...words };
  // Where the visitor stood before going elsewhere: in the root land, in the land a space was entered from, and outside each
  // door gone through on the way in. Only the way back is kept, never a space or its meshes.
  const stand = () => ({ id: root.id, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, fly: false, valid: false });
  const inRoot = stand(),
    inLand = stand(),
    byDoor = [];

  function remember(into) {
    const { x, y, z, yaw, pitch } = visitor.at;
    Object.assign(into, { id: places.current().id, x, y, z, yaw, pitch, fly: page.fly, valid: true });
  }
  function wayBack() {
    if (isLand(places.current().id)) return inRoot;
    return byDoor.at(-1) ?? (inLand.valid ? inLand : inRoot);
  }
  function setSpace(space, keepFrom = false) {
    const from = places.current();
    places.show(space);
    if (!keepFrom) places.release(from.id);
  }
  function goBack(to, fly) {
    setSpace(spaces[to.id]);
    if (to.valid) {
      const { x, y, z, yaw, pitch } = to;
      Object.assign(visitor.at, { x, y, z, yaw, pitch, vx: 0, vy: 0, vz: 0 });
    }
    visitor.setFly(fly);
    visitor.look();
    visitor.returned?.(places.current());
  }
  // The same view opens from an address and from a visit within the world. Some places need a standing view (under a ship's
  // rigging) even when the visitor arrives in flight.
  function setDown(to, at) {
    const spawn = (at && to.spawns?.[at]) || to.spawn;
    visitor.setFly(!!to.flyable);
    to.arrive?.(at);
    if (!spawn) return;
    const view = at ? null : places.view?.(to);
    if (view?.changed) {
      visitor.place(view.x, view.z, view.yaw);
      visitor.at.y = view.y;
      visitor.at.pitch = view.pitch;
    } else {
      visitor.place(spawn.x, spawn.z, spawn.yaw);
      if (spawn.onGround) visitor.at.y = to.ground(spawn.x, spawn.z) + visitor.eye;
      if (spawn.up) visitor.at.y += spawn.up;
      if (spawn.pitch !== undefined) visitor.at.pitch = spawn.pitch;
    }
    visitor.look();
  }
  function welcome(to) {
    const words = places.openingOf?.(to.id) || to.intro;
    if (words) screen.say(words, Math.max(INTRO_SECONDS, words.length / READING));
    else screen.say(told.welcome, WELCOME_SECONDS);
  }
  function giveBack() {
    screen.done();
    if (page.mode === 'preparing') page.mode = 'play';
    curtain.fadeTo(0);
  }

  // They are there already, behind a dark that was cut to: only the view is opened.
  function openHere(to, at, stand) {
    if (!curtain.isHeld()) return Promise.resolve(stand?.());
    screen.progress(1, 1, told.entering(places.nameOf(to.id)));
    setDown(to, at);
    const lift = () => {
      screen.done();
      curtain.fadeTo(0);
    };
    return Promise.resolve(stand?.())
      .then(() => places.ensure(to.id)) // it stands; what is fetched with it, as its opening words, may not be here yet
      .then(() => {
        welcome(to);
        lift();
      })
      .catch(error => {
        lift();
        throw error;
      });
  }
  function enter(id, { at, out = null, stand = null } = {}) {
    if (page.mode !== 'play') return Promise.resolve(stand?.());
    if (places.current().id === id) return openHere(spaces[id], at, stand);
    page.mode = 'preparing'; // panels, scenes and the world's controls stay closed until this one destination stands
    screen.clear();
    screen.progress(1, 2, told.entering(places.nameOf(id)));
    return curtain
      .fadeTo(1)
      .then(() => places.ensure(id, at ? { kind: 'set', id, at } : undefined))
      .then(async () => {
        const to = spaces[id];
        screen.progress(2, 2, told.preparing(places.nameOf(id)));
        await stageArrival({
          place() {
            const from = places.current();
            if (from === root) remember(inRoot);
            if (isLand(from.id)) remember(inLand);
            if (out) byDoor.push({ id: from.id, ...out, pitch: 0, fly: false, valid: true });
            else byDoor.length = 0;
            setSpace(to);
            setDown(to, at);
            return stand?.(); // they stand at their place before the settling frames, behind the dark
          },
        });
        page.mode = 'play';
        welcome(to);
        if (curtain.isHeld()) screen.handOn();
        else {
          screen.done();
          curtain.fadeTo(0);
        }
      })
      .catch(error => {
        giveBack();
        throw error; // the journey that asked for this place names the failure to the visitor
      });
  }
  function enterLand(id) {
    const to = spaces[id],
      from = places.current();
    if (from === to) return;
    byDoor.length = 0;
    if (from === root) remember(inRoot);
    if (!from.flyable) visitor.setFly(false);
    setSpace(to);
  }
  function leave(door) {
    const from = places.current();
    if (from === root || page.mode !== 'play') return;
    page.mode = 'preparing'; // asked again while the land is rebuilt, it must not take another door
    screen.clear();
    screen.progress(1, 2, told.leaving(places.nameOf(from.id)));
    curtain
      .fadeTo(1)
      .then(async () => {
        if (places.openingOf?.(from.id)) screen.say(''); // what was said of the place stays in it
        if (places.leaveAlone?.(door)) return;
        const to = wayBack();
        screen.progress(2, 2, told.returning(places.nameOf(to.id)));
        await places.ensure(to.id);
        if (to === byDoor.at(-1)) byDoor.pop();
        goBack(to, places.isRoom(places.current().id) && spaces[to.id].flyable ? true : to.fly);
        page.mode = 'play';
        screen.done();
        curtain.fadeTo(0);
      })
      .catch(giveBack);
  }
  function leaveTo(x, y, z, yaw) {
    Object.assign(wayBack(), { x, y, z, yaw, pitch: 0, fly: false, valid: true });
    leave();
  }
  function failed(name, error) {
    screen.done();
    console.warn(name + ' could not be reached.', error);
    screen.say(told.failed(name), FAILED_SECONDS);
    curtain.fadeTo(0);
  }
  return { enter, enterLand, failed, leave, leaveTo, lost: giveBack, setSpace };
}
