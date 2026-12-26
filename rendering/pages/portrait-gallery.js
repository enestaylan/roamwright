/**
 * Portraits for the lists and cards of a page: a painted picture where there is one, else a photograph from the portrait studio,
 * taken one at a time and only for the cards that are on screen.
 *
 * ```js
 * const portraits = createPortraitGallery({
 *   renderer,
 *   loadFaces: async () => ({ FACES: {}, FACE_OF: {} }), // painted pictures, where there are any
 *   withActor: async (id, take) => take({ group: scene, height: 1.8 }), // else a figure stands for its photograph
 *   painted: async () => {},
 * });
 * console.log(typeof portraits);
 * ```
 *
 * @level page
 * @need portraits for lists and cards, taken only of who is on screen
 * @module
 */
import * as THREE from 'three';
import { createPortraitStudio } from './portrait-studio.js';

/**
 * @typedef {object} PortraitView Where the camera stands for a kind of figure that is not framed by a person's head.
 * @property {number[]} eye Where the camera stands, `[x, y, z]`: to the figure's left, up, ahead of it. @property {number[]} look What it looks at.
 * @property {'scale' | 'height'} [unit='scale'] What the numbers are multiplied by: the figure's own scale, or its height in metres.
 * @property {'feet' | 'head'} [from='feet'] What they are measured from: the ground it stands on, or its head bone, wherever its build carries it.
 */

const _origin = new THREE.Vector3();

/**
 * Sets a camera before a figure that stands at the origin and faces +Z.
 *
 * @param {object} actor The figure: `group`, `height` in metres, and for a view from the head `rig.bones.head`.
 * @param {THREE.PerspectiveCamera} camera The camera that is set.
 * @param {PortraitView | undefined} view Where it stands.
 * @returns {boolean} Whether it was set: false without a view, and for a view from the head of a figure that has no head bone.
 */
export function framePortrait(actor, camera, view) {
  if (!view) return false;
  _origin.set(0, 0, 0);
  if (view.from === 'head') {
    const head = actor.rig?.bones?.head;
    if (!head) return false;
    actor.group.updateMatrixWorld(true);
    head.getWorldPosition(_origin).sub(actor.group.position);
  }
  const unit = view.unit === 'height' ? actor.height : actor.group.scale.y,
    [eyeX, eyeY, eyeZ] = view.eye,
    [lookX, lookY, lookZ] = view.look;
  camera.position.set(_origin.x + eyeX * unit, _origin.y + eyeY * unit, _origin.z + eyeZ * unit);
  camera.lookAt(_origin.x + lookX * unit, _origin.y + lookY * unit, _origin.z + lookZ * unit);
  return true;
}

/**
 * Makes the gallery of a page.
 *
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer The renderer that photographs the figures.
 * @param {THREE.Scene} [options.matchScene] The scene whose compiled shaders the studio uses again.
 * @param {Record<string, PortraitView>} [options.views={}] The views by a figure's `kind`; any other is framed by its head, as a person is.
 * @param {() => Promise<{ FACES: Record<string, string>, FACE_OF: Record<string, string> }>} options.loadFaces Fetches the painted pictures:
 *   WebP in base64 by name, and the name of the picture for an id that has not its own. A fetch that failed is asked for again the next time.
 * @param {(id: string, take: (actor: object) => unknown) => Promise<string>} options.withActor Makes the figure of an id, hands it to `take`,
 *   clears it away and gives what `take` gave.
 * @param {() => Promise<void>} options.painted Resolves when the page has drawn its next frame, so that work is spread over frames.
 * @returns {{ hasPortraits: () => boolean, loadPortraits: () => Promise<void>, paintedPortrait: (id: string) => string,
 *   portraitOf: (id: string, current: () => boolean) => Promise<string>, observePortraits: (body: HTMLElement) => void }} Whether the painted
 *   pictures are there; their fetch; the painted picture of an id as a data URL, or ''; any picture of an id, or '' when there is none or
 *   `current` says it is no longer wanted; and the watch over the elements of `body` with `data-portrait`, each replaced by its picture once seen.
 */
export function createPortraitGallery({ renderer, matchScene, views = {}, loadFaces, withActor, painted }) {
  const studio = createPortraitStudio({
      renderer,
      matchScene,
      frameActor: (actor, camera) => framePortrait(actor, camera, views[actor.kind]),
    }),
    visibleCards = new Set();
  let faces = null,
    fetching = null,
    observer = null,
    painting = false;

  function loadPortraits() {
    fetching ??= loadFaces().then(
      loaded => {
        faces = loaded;
      },
      error => {
        fetching = null;
        throw error;
      },
    );
    return fetching;
  }

  function paintedPortrait(id) {
    const picture = faces?.FACES[faces.FACE_OF[id] || id];
    return picture ? 'data:image/webp;base64,' + picture : '';
  }

  async function photograph(id, current) {
    if (!current()) return '';
    try {
      return await withActor(id, actor => (current() ? studio.getCachedAsync(id, actor) : ''));
    } catch {
      // a figure that could not be made must not stop the rest of a list
      return '';
    }
  }

  async function portraitOf(id, current) {
    try {
      if (!faces) await loadPortraits();
    } catch {
      // the text stays in place when the pictures could not be fetched
      return '';
    }
    const url = paintedPortrait(id) || studio.getCached(id, null);
    if (url || !current()) return url;
    await painted();
    return photograph(id, current);
  }

  async function paintCard(card) {
    const onScreen = () => card.isConnected && card.getClientRects().length > 0;
    if (!onScreen()) return;
    const id = card.dataset.portrait,
      url = paintedPortrait(id) || studio.getCached(id, null) || (await photograph(id, onScreen));
    if (!url || !card.isConnected) return;
    const picture = document.createElement('img');
    picture.className = card.className;
    picture.style.cssText = card.style.cssText;
    picture.alt = '';
    picture.src = url;
    card.replaceWith(picture);
    observer.unobserve(card);
  }

  // a list can hold hundreds of people: one at a time, and only those on screen
  async function paintVisibleCards() {
    if (painting) return;
    painting = true;
    try {
      if (!faces) await loadPortraits().catch(() => {}); // nobody who has a painted picture is photographed before it comes
      while (visibleCards.size) {
        await painted();
        const [card] = visibleCards;
        if (!card) break;
        visibleCards.delete(card);
        await paintCard(card);
      }
    } finally {
      painting = false;
    }
  }

  function observePortraits(body) {
    observer ??= new window.IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting && target.isConnected) visibleCards.add(target);
        else visibleCards.delete(target);
      }
      void paintVisibleCards();
    });
    observer.disconnect();
    visibleCards.clear();
    for (const card of body.querySelectorAll('[data-portrait]')) observer.observe(card);
  }

  return { hasPortraits: () => !!faces, loadPortraits, paintedPortrait, portraitOf, observePortraits };
}
