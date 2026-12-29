/**
 * Shared nameplate anchors for crowds, formations, or flocks: each named group attaches
 * one anchor record and offers its members each frame so the nearest visible standing
 * member carries the group's single nameplate.
 *
 * ```js
 * const plates = createNameplateGroups({ labelRange: createLabelRange(5, 60), getCamera: () => camera, getFrame: () => frame });
 * const watch = plates.attachGroup({}, { name: 'Harbour Watch', sub: 'Third Company', color: '#88d0ff' });
 * ```
 *
 * @level world
 * @need one name over a troop, a crowd or a flock, held by its nearest member
 * @module
 */

const DEFAULT_HEAD_CLEARANCE = 0.35; // metres above member top where the label attaches

/**
 * Creates a manager for group nameplate anchors bound to a label fade range, camera, and
 * frame counter. Zero allocations per frame in `considerMember`.
 *
 * @param {object} config
 * @param {{ far: number, selection: () => { accept: Function, distance: Function } }} config.labelRange - Label visibility range (`createLabelRange`).
 * @param {() => THREE.Camera} config.getCamera - Returns the active camera.
 * @param {() => number} config.getFrame - Returns the current frame counter.
 * @param {number} [config.headClearance=0.35] - Vertical offset (metres) above a member's height for frustum testing.
 * @returns {{ groupList: object[], attachGroup: (group: object, def: object) => object, considerMember: (anchor: object, x: number, y: number, z: number, height: number) => void, releaseGroup: (group: object) => void, clearGroups: () => void }}
 */
export function createNameplateGroups({ labelRange, getCamera, getFrame, headClearance = DEFAULT_HEAD_CLEARANCE }) {
  const groupList = [];

  /**
   * Attaches a shared nameplate anchor record to `group` using metadata `def` (`{ name, sub, color, plateScale? }`).
   * Stores the anchor on `group.bodyPlate` and registers it in `groupList`.
   *
   * @param {object} group - Crowd or flock object receiving the anchor.
   * @param {object} def - Group nameplate definition.
   * @returns {object} The passed `group` for chaining.
   */
  function attachGroup(group, def) {
    // Keep one monomorphic shape matching cast actor nameplate fields so rendering/marks/nameplates.js shares one hot path.
    const anchor = {
      bodyDef: def,
      range: labelRange.far,
      selection: labelRange.selection(),
      x: 0,
      y: 0,
      z: 0,
      height: 0,
      dist: Infinity,
      sx: 0,
      sy: 0,
      ph: 0,
      want: 0,
      plate: null,
      plateH: 1,
      plateOnCard: false,
      plateA: 0,
      plateBeside: false,
    };
    groupList.push(anchor);
    group.bodyPlate = anchor;
    return group;
  }

  /**
   * Offers a member's resolved world position to its group's anchor; retains the nearest
   * member whose label point falls inside the camera frustum for the current frame.
   *
   * @param {object} anchor - Group anchor (`group.bodyPlate`).
   * @param {number} x - Member world X (metres).
   * @param {number} y - Member base world Y (metres).
   * @param {number} z - Member world Z (metres).
   * @param {number} height - Member height (metres).
   */
  function considerMember(anchor, x, y, z, height) {
    if (!anchor.selection.accept(getFrame(), getCamera(), x, y + height * 0.5, z, y + height + headClearance)) return;
    anchor.x = x;
    anchor.y = y;
    anchor.z = z;
    anchor.height = height;
  }

  /**
   * Takes the anchor of a group that is let go, if it has one.
   *
   * @param {object} group - Crowd or flock object {@link attachGroup} was handed.
   */
  function releaseGroup(group) {
    const at = groupList.indexOf(group.bodyPlate);
    if (at >= 0) groupList.splice(at, 1);
    group.bodyPlate = null;
  }

  /**
   * Removes all registered group anchors.
   */
  function clearGroups() {
    groupList.length = 0;
  }

  return { groupList, attachGroup, considerMember, releaseGroup, clearGroups };
}
