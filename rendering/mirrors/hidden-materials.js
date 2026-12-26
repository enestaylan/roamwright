/**
 * The materials a mirror must not see while its picture is drawn: hidden for the one drawing, and shown again as they were.
 *
 * @level part
 * @module
 */

/**
 * The materials hidden for one drawing after another.
 *
 * @returns {{ hide: (list?: import('three').Material[] | null) => void, showAgain: () => void }} `hide` hides a list's materials, each once
 *   however many lists it is in; `showAgain` gives every hidden one back the `visible` it had.
 */
export function createHiddenMaterials() {
  const hiddenList = [];
  const hiddenWasVisible = [];

  function hide(list) {
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      const mat = list[i];
      if (!mat || mat._mirrorHidden) continue;
      mat._mirrorHidden = true;
      hiddenList.push(mat);
      hiddenWasVisible.push(mat.visible);
      mat.visible = false;
    }
  }

  function showAgain() {
    for (let i = 0; i < hiddenList.length; i++) {
      const mat = hiddenList[i];
      mat.visible = hiddenWasVisible[i];
      mat._mirrorHidden = false;
    }
    hiddenList.length = 0;
    hiddenWasVisible.length = 0;
  }

  return { hide, showAgain };
}
