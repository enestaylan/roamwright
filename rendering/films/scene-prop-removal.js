/**
 * Takes away what people hold, wear or sit at when a scene or a place ends.
 *
 * @level world
 * @module
 */

/**
 * Prop registration removal and the flag that says whether an actor still carries anything.
 * Kept apart from the larger scene-prop registry so a space can forget only what it owns.
 *
 * @param {object} options
 * @param {Record<string, object>} options.props Registered prop records by name.
 * @param {object[]} options.propList The same records in registration order.
 * @param {Map<string, object>} options.propOrders Pending prop orders by name.
 * @param {(name: string) => void} options.hide Hide a prop before removing it.
 * @returns {{ remove: (name: string, obj?: object|null) => boolean, syncCarryingProp: (actor: object) => void }}
 */
export function createScenePropRemoval({ props, propList, propOrders, hide }) {
  // Remove one space's registration without replacing another space's prop that now uses the same name.
  function remove(name, obj = null) {
    const prop = props[name];
    if (!prop || (obj && prop.obj !== obj)) return false;
    hide(name);
    prop.obj.removeFromParent();
    const at = propList.indexOf(prop);
    if (at >= 0) propList.splice(at, 1);
    propOrders.delete(name);
    delete props[name];
    return true;
  }

  function syncCarryingProp(actor) {
    if (!actor) return;
    let held = false;
    for (const k in props) {
      const q = props[k];
      if (q.obj.visible && q.hand === actor) {
        held = true;
        break;
      }
    }
    actor.carryingProp = held;
  }

  return { remove, syncCarryingProp };
}
