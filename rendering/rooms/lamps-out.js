/**
 * A room whose lamps can be put out, for a story that finds it dark or a visitor who blows them out: its flames are hidden, their lights taken from
 * the world, and the glow baked into its walls falls to almost nothing, so that the windows' light is left.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createRoomMaterials } from 'roamwright/rendering/rooms/room-materials.js';
 * import { lampsCanGoOut } from 'roamwright/rendering/rooms/lamps-out.js';
 *
 * const group = new THREE.Group(),
 *   space = { id: 'cellar', group, tick() {} }, // as `finishRoom` gives it
 *   sites = []; // the world's lights
 * lampsCanGoOut(space, { materials: createRoomMaterials(), sites }).setState('dark');
 * ```
 *
 * @level place
 * @need a room whose lamps go out, and are lit again
 * @module
 */

/**
 * Gives a finished room two states, 'lit' and 'dark': `space.setState(name)` changes it and `space.stateNow()` tells which it is in.
 *
 * @param {object} space The room as `finishRoom` gives it: its `id`, its `group` and its `tick`.
 * @param {object} world
 * @param {{ flame: import('three').Material, uniforms: { uLampGlow: { value: number } } }} world.materials The rooms' (`createRoomMaterials`).
 * @param {{ space?: string }[]} world.sites The world's list of lights, from which the room's are taken while it is dark.
 * @param {number} [world.left=0.05] The share of the lamps' baked glow a dark room keeps: what its walls gather from the stair.
 * @returns {object} The room.
 */
export function lampsCanGoOut(space, { materials: { flame, uniforms }, sites, left = 0.05 }) {
  const { tick } = space,
    flames = [],
    out = [];
  space.group.traverse(object => {
    if (object.material === flame) flames.push(object);
  });
  let isDark = false;
  space.stateNow = () => (isDark ? 'dark' : 'lit');
  space.setState = name => {
    if ((name !== 'dark' && name !== 'lit') || isDark === (name === 'dark')) return;
    isDark = !isDark;
    for (const mesh of flames) mesh.visible = !isDark;
    if (!isDark) return void sites.push(...out.splice(0));
    for (let i = sites.length - 1; i >= 0; i--) if (sites[i].space === space.id) out.push(...sites.splice(i, 1));
  };
  space.tick = dt => {
    tick(dt);
    if (isDark) {
      uniforms.uLampGlow.value *= left;
      if (uniforms.uLampAlone) uniforms.uLampAlone.value *= left;
    }
  };
  return space;
}
