/**
 * Stands a set up in a world that is being drawn (`runtime/loading/lazy-sets.js` says when): its builder runs over several frames, what it
 * makes is compiled and put on the graphics card a share at a time, and only then shown.
 *
 * ```js
 * const land = { group: new THREE.Group(), nearGroups: [], ticks: [], holding: 0 };
 * const { raise } = createSetRaise({
 *   ...{ land: () => land, showNear() {}, breather: () => async () => {}, drawn: () => true, unseen: () => false },
 *   ...{ gatherCrowds: async () => {}, warm: async () => {}, toCard: async () => {} },
 * });
 * await raise('camp', async space => void space.group.add(new THREE.Mesh(geometry, material))); // hidden until the card has it
 * ```
 *
 * @level place
 * @need a new part of the world that comes in without a jerk while the visitor walks
 * @module
 */
import { childrenAddedTo, createBuildVeil } from '../../runtime/loading/lazy-sets.js';

/**
 * Hides a set's meshes until its hand-over has drawn each, a frame's share at a time: shown at once, the next frame would put every
 * one of them on the card (180 to 250 ms for a camp of a few hundred).
 *
 * Meanwhile the land's near groups stand as they are (`land.holding`, which the land's own look at them heeds), so that one the
 * builder narrowed (a far level that gives way to the near) is not hidden before what takes its place is shown, and the set's own
 * container groups stay visible so their children can be handed over (never an entry whose `group` is itself a mesh).
 *
 * A LOD is held still too until the set's programs are compiled (`warmed`): its own update shows the level it chooses at every
 * draw, which would draw a held level before then, in whichever pass draws first (a mirror's, at the distance its camera sees it
 * from: 100 to 120 ms, its program linked in the frame). It is let go before the hand-over: held through it, every level of every
 * figure would go up at once, where a free one puts up only the level it chooses.
 * @param {{ holding: number }} land
 * @param {object[]} made What the builder added to the land.
 * @param {Array<{ group?: object }>} nearGroups The entries it added to the land's near groups.
 * @param {(land: object) => void} showNear Shows each near group within its range of the camera.
 * @returns {{ shown: object[], warmed: () => void, show: () => void }}
 */
function holdBack(land, made, nearGroups, showNear) {
  const hidden = [],
    lods = [];
  for (const { group } of nearGroups) if (group && !group.isMesh) group.visible = true;
  // Walk only visible branches so drawables the builder explicitly left hidden (scene-only props, inactive eras) stay
  // outside `shown` and never stall a live frame warming pipelines nobody is about to see.
  for (const root of made)
    root.traverseVisible(object => {
      if (object.isMesh || object.isPoints || object.isLine || object.isSprite) hidden.push(object);
      if (object.isLOD && object.autoUpdate) lods.push(object);
    });
  for (const object of hidden) object.visible = false;
  for (const lod of lods) lod.autoUpdate = false;
  land.holding++;
  const warmed = () => {
    for (const lod of lods) lod.autoUpdate = true;
    lods.length = 0;
  };
  return {
    shown: hidden,
    warmed,
    show() {
      warmed();
      for (const object of hidden) object.visible = true;
      land.holding--;
      showNear(land); // now, not at the land's next look at its groups a few frames on
    },
  };
}

/**
 * @param {object} options
 * @param {() => { group: object, nearGroups: object[], ticks: Function[], holding: number }} options.land The land sets stand on.
 * @param {(land: object) => void} options.showNear Shows each near group within its range of the camera.
 * @param {() => () => Promise<void>} options.breather A breather for one raise (`createBreather`).
 * @param {() => boolean} options.drawn Whether any frame of the world has been drawn: before that (a visitor arriving at the set's own
 *   place) no frame stalls, and the hand-over puts what it took back as it found it, so nothing is held back.
 * @param {() => boolean} options.unseen Whether a curtain is closed over the world.
 * @param {(breathe: Function) => Promise<any>} options.gatherCrowds Joins the people a set brings to the world's crowds, over frames.
 * @param {(space: object, made: object[], breathe: Function) => Promise<any>} [options.tell] Tells the people of `space` of what was
 *   built there, its furniture say (`readTops`), while its meshes still hold their corners.
 * @param {(made: object[], options: { blocking: boolean }) => Promise<any>} options.warm Compiles what was made, all at once or a
 *   program at a time.
 * @param {(made: object[]) => Promise<any>} options.toCard Puts it on the card, at once and not when the visitor first looks that way.
 * @returns {{ raise: (id: string, build: Function) => Promise<void>, raiseHosted: (host: object, build: Function) => Promise<void> }}
 *   - `raise(id, build)`: `build(land, breathe)` adds its meshes to the land's group and may return a function run every frame, or the
 *     promise of one.
 *   - `raiseHosted({ space, group, ready }, build)`: for a set in a group of its own which only its scene shows
 *     (`createSceneOnlyHost`): made while the scene's screen is dark, then `ready` is told.
 */
export function createSetRaise({ land: landOf, showNear, breather, drawn, unseen, gatherCrowds, tell, warm, toCard }) {
  // The people join the crowds with a frame given back on either side: at once, a set's last parts and the crowds' rebuild could
  // share a frame.
  async function finish(space, made, breathe, held) {
    // In a drawn world (not behind a closed curtain), compile and hand over only the drawables `holdBack` will reveal;
    // drawables left hidden by the builder stay out of live pipeline warm-ups until a closed curtain prepares them.
    const targets = held && !unseen() ? held.shown : made;
    await breathe();
    await tell?.(space, made, breathe);
    await gatherCrowds(breathe);
    await breathe();
    if (targets.length) await warm(targets, { blocking: unseen() }); // behind a curtain all at once: no frame is drawn to hold
    held?.warmed(); // its LODs choose again: what they show is compiled now
    if (targets.length) await toCard(targets);
  }
  async function raise(id, build) {
    const land = landOf(),
      added = childrenAddedTo(land.group),
      groupsBefore = land.nearGroups.length,
      breathe = breather(),
      // what the builder adds is hidden at each breath until it stands, so no frame it gives back draws a mesh not compiled yet
      veil = createBuildVeil(land.group, breathe),
      tick = await Promise.resolve(build(land, veil.breathe)).finally(veil.lift),
      made = added(),
      held = drawn() ? holdBack(land, made, land.nearGroups.slice(groupsBefore), showNear) : null;
    try {
      // anything else (a room's group, say) would be called every frame, and its throw would stop every set's tick after it
      if (tick != null && typeof tick !== 'function')
        throw new TypeError(`the set ${id}'s builder returned ${tick?.constructor?.name || typeof tick}: return nothing, or its tick`);
      await finish(land, made, breathe, held);
      if (tick) land.ticks.push(tick);
    } finally {
      held?.show();
    }
  }
  async function raiseHosted({ space, group, ready }, build) {
    const added = childrenAddedTo(group),
      breathe = breather();
    await build(space, breathe);
    await finish(space, added(), breathe);
    ready?.();
  }
  return { raise, raiseHosted };
}
