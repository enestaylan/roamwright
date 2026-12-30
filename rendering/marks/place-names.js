/**
 * Floating 3D world-space place-name sprites with staggered canvas creation and next-frame GPU
 * texture upload (preventing first-frame hitches), priority + distance sorting with zero per-frame
 * allocations, HUD-margin and other-label avoidance, terrain/skyline occlusion, and smooth opacity fading.
 *
 * ```js
 * const names = createPlaceNames({
 *   camera,
 *   renderer,
 *   getLocations: () => [{ id: 'mill', name: 'The Old Mill', kind: 'landmark', x: 40, z: -20 }],
 *   getSpace: () => spaces.space,
 *   getSpaces: () => spaces.spaces,
 *   isBuilt: () => true,
 *   isShown: () => true,
 *   getViewport: () => ({ width: 1280, height: 720 }),
 *   getHudBounds: () => ({ top: 60, rightLeft: 1200, rightBottom: 300 }),
 * });
 * console.log(names.pending()); // names still to be drawn, one in a frame
 * ```
 *
 * @level page
 * @need the names of places over the world, clear of the page and of one another
 * @module
 */
import * as THREE from 'three';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { DEFAULT_MAP_FONT } from '../maps/map-glyphs.js';

const TAG = { wide: 512, high: 96, middle: 256, line: 44, next: 46 }; // a name's canvas, its middle, the height its first line is set at and how far under it the second, pixels

/**
 * Default `[maxRange, minRange, heightAboveGround, scale, priority]` tuples for open-land place kinds.
 * @type {Readonly<Record<string, readonly [number, number, number, number, number]>>}
 */
export const DEFAULT_PLACE_TAG_STYLES = Object.freeze({
  city: [6000, 150, 78, 1.2, 0],
  region: [760, 240, 110, 1.1, 1],
  landmark: [260, 34, 30, 0.95, 2],
  district: [230, 60, 40, 0.9, 3],
});

/**
 * Default `[maxRange, minRange, heightAboveGround, scale, priority]` tuples inside compact spaces.
 * @type {Readonly<Record<string, readonly [number, number, number, number, number]>>}
 */
export const DEFAULT_SMALL_TAG_STYLES = Object.freeze({
  landmark: [150, 4, 7, 0.9, 2],
  district: [170, 22, 13, 0.9, 3],
});

const HALO = 'rgba(4,6,8,.9)';
const TEXT_W = 468;

function edged(ctx, stroke) {
  ctx.shadowBlur = 22;
  ctx.strokeStyle = 'rgba(4,6,8,.7)';
  ctx.lineWidth = 18;
  stroke();
  ctx.shadowBlur = 4;
  ctx.strokeStyle = 'rgba(4,6,8,1)';
  ctx.lineWidth = 6;
  stroke();
  ctx.shadowBlur = 0;
}

function drawDoorwayMark(ctx, x, y) {
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(x - 9, y + 15);
    ctx.lineTo(x - 9, y - 4);
    ctx.arc(x, y - 4, 9, Math.PI, 0);
    ctx.lineTo(x + 9, y + 15);
  };
  edged(ctx, () => {
    trace();
    ctx.stroke();
  });
  ctx.strokeStyle = '#ffc27a';
  ctx.lineWidth = 3.5;
  trace();
  ctx.stroke();
}

/**
 * A name as it stands on its sign: on one line, or, where that is wider than the sign, on two as even as its words allow.
 * @param {string} name
 * @param {(text: string) => number} widthOf How wide a text is.
 * @param {number} most How wide a line may be, in the same measure.
 * @returns {string[]} One line or two; a single long word stays whole.
 */
export function nameLines(name, widthOf, most) {
  if (widthOf(name) <= most) return [name];
  let lines = [name],
    widest = Infinity;
  for (let at = name.indexOf(' '); at > 0; at = name.indexOf(' ', at + 1)) {
    const pair = [name.slice(0, at), name.slice(at + 1)],
      wide = Math.max(...pair.map(widthOf));
    if (wide < widest) [lines, widest] = [pair, wide];
  }
  return lines;
}

const goesAfter = (a, b) => a.pr > b.pr || (a.pr === b.pr && a.d > b.d);

/**
 * Creates a world-space place-name sprite controller.
 *
 * @param {object} options
 * @param {THREE.PerspectiveCamera} options.camera Active world camera.
 * @param {THREE.WebGLRenderer} options.renderer Active WebGL renderer (for next-frame `initTexture`).
 * @param {() => ReadonlyArray<object>} options.getLocations Returns all world locations.
 * @param {() => object} options.getSpace Returns the active space (`{ id, flyable, ground(x, z), origin }`).
 * @param {() => Record<string, object>} options.getSpaces Returns the map of all spaces by id.
 * @param {(id: string) => boolean} options.isBuilt Returns true when space `id` is built.
 * @param {() => number} [options.getNight] Night factor `0..1` (0 = full day, 1 = night).
 * @param {() => boolean} options.isShown Returns true when place names should be visible.
 * @param {(loc: object) => boolean} [options.isLocationShown] Returns true when a specific location may show its name.
 * @param {(loc: object) => boolean} [options.hasDoorway] Whether a name carries the sign of a building that can be entered: a
 *   place with `enter`, unless a world keeps some shut.
 * @param {() => { width: number, height: number }} options.getViewport Live stage viewport in CSS pixels.
 * @param {() => { top: number, rightLeft: number, rightBottom: number }} options.getHudBounds HUD exclusion bounds in CSS pixels.
 * @param {(x0: number, y0: number, x1: number, y1: number) => boolean} [options.isBlocked] Extra screen-space occlusion test (page pixels: left, top, right, bottom).
 * @param {(loc: object, x: number, y: number, z: number) => boolean} [options.isUnseen] Whether a wall hides the place whose name stands at that
 *   point; asked each frame for every name in sight, so it answers from memory.
 * @param {(loc: object) => readonly [number, number, number, number, number]} [options.styleOf] The tuple of one place on the open land, in
 *   place of its kind's.
 * @param {(x: number, z: number, space: object) => number} [options.skylineBoost] Extra roofline height in metres along sight lines (e.g. inside a city).
 * @param {(sprite: THREE.Sprite) => void} [options.onSpriteCreated] Called when a sprite is created (for example to attach it to an overlay scene).
 * @param {string} [options.font=DEFAULT_MAP_FONT]
 * @param {Record<string, readonly [number, number, number, number, number]>} [options.tagStyles=DEFAULT_PLACE_TAG_STYLES]
 * @param {Record<string, readonly [number, number, number, number, number]>} [options.smallTagStyles=DEFAULT_SMALL_TAG_STYLES]
 * @param {string} [options.defaultSpaceId='world']
 * @param {number} [options.maxVisible=6] Maximum simultaneous visible names.
 * @param {number} [options.tagsPerFrame=4] New tag sprites built per frame during warm-up.
 * @param {number} [options.nameHeight=0.036] Sprite height as a share of unit frustum height.
 * @param {number} [options.nameMinPx=28] Minimum height in CSS pixels.
 * @param {number} [options.dayLift=0.7] Luminance boost by day so white lettering reads against a bright sky.
 * @param {number} [options.hudLeftPx=120] Left HUD margin in CSS pixels.
 * @param {object} [options.host=globalThis]
 * @returns {{
 *   tags: Array<object>,
 *   update: (dt: number) => void,
 *   pending: () => boolean,
 *   refresh: () => void,
 *   releaseSpace: (spaceId: string) => number,
 *   dispose: () => void,
 * }}
 */
export function createPlaceNames({
  camera,
  renderer,
  getLocations,
  getSpace,
  getSpaces,
  isBuilt,
  getNight = () => 0,
  isShown,
  isLocationShown = () => true,
  hasDoorway = loc => !!loc.enter,
  getViewport,
  getHudBounds,
  isBlocked = () => false,
  isUnseen = () => false,
  styleOf = null,
  skylineBoost = () => 0,
  onSpriteCreated = () => {},
  font = DEFAULT_MAP_FONT,
  tagStyles = DEFAULT_PLACE_TAG_STYLES,
  smallTagStyles = DEFAULT_SMALL_TAG_STYLES,
  defaultSpaceId = 'world',
  maxVisible = 6,
  tagsPerFrame = 4,
  nameHeight = 0.036,
  nameMinPx = 28,
  dayLift = 0.7,
  hudLeftPx = 120,
  host = globalThis,
}) {
  const _v = new THREE.Vector3();
  const tags = [];
  const tagBox = new Float32Array(maxVisible * 2);
  const named = new Set();
  let measure = null;
  let drawnLast = null;
  let awaitingUpload = false;
  let unnamed = [];
  let listed = false;

  function tagText(loc) {
    const cap = loc.kind === 'region' || loc.kind === 'city';
    const text = cap ? loc.name.toUpperCase().split('').join('\u200a') : loc.name;
    const face = (loc.kind === 'district' ? 'italic ' : '') + (cap ? '400 38px ' : '400 44px ') + font;
    measure ??= host.document.createElement('canvas').getContext('2d');
    measure.font = face;
    const widthOf = line => measure.measureText(line).width,
      lines = nameLines(text, widthOf, TEXT_W);
    return { lines, font: face, w: Math.max(...lines.map(widthOf)), under: (lines.length - 1) * TAG.next };
  }

  function tagKind(loc, small) {
    if (!small) {
      if (styleOf) return styleOf(loc);
      const T = tagStyles[loc.kind];
      return loc.kind === 'landmark' && loc.h ? [T[0], T[1], loc.h, T[3], T[4]] : T;
    }
    const [range, nearest, h, size, pr] = smallTagStyles[loc.kind];
    return [loc.range ?? range, nearest, loc.h ?? h, size, pr];
  }

  const isRelativeLocation = loc => loc.x === undefined && !!loc.off;

  function nameable(loc) {
    const landId = loc.space ?? defaultSpaceId;
    if (!isBuilt(landId)) return false;
    const own = getSpaces()[landId];
    if (isRelativeLocation(loc)) return !!(smallTagStyles[loc.kind] && own?.origin);
    return !!(own?.flyable && tagStyles[loc.kind] && loc.x !== undefined);
  }

  function drawTag(t) {
    const loc = t.loc;
    const c = t.sp.material.map.image;
    const context = c.getContext('2d');
    const { lines, font: face, w: width, under } = tagText(loc);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineJoin = 'round';
    context.shadowColor = HALO;
    context.font = face;
    context.save();
    context.translate(TAG.middle, TAG.line);
    if (width > TEXT_W) context.scale(TEXT_W / width, 1);
    edged(context, () => lines.forEach((line, i) => context.strokeText(line, 0, i * TAG.next)));
    context.fillStyle = loc.kind === 'landmark' ? '#f3ecd9' : loc.kind === 'district' ? '#cfe9e2' : '#ffffff';
    lines.forEach((line, i) => context.fillText(line, 0, i * TAG.next));
    context.restore();
    if (hasDoorway(loc)) drawDoorwayMark(context, Math.max(18, TAG.middle - Math.min(width, TEXT_W) / 2 - 26), TAG.line + under / 2);
    if (loc.kind === 'landmark') {
      edged(context, () => context.strokeRect(TAG.middle - 1.5, 74 + under, 3, 18));
      context.fillStyle = '#62e6cb';
      context.fillRect(TAG.middle - 1.5, 74 + under, 3, 18);
    }
    t.sp.material.map.needsUpdate = true;
    t.drawn = true;
    drawnLast = t;
  }

  function toCard() {
    if (!drawnLast) return;
    renderer.initTexture(drawnLast.sp.material.map);
    drawnLast.onCard = true;
    drawnLast = null;
  }

  function makeTag(loc) {
    const land = loc.space ?? defaultSpaceId;
    const own = getSpaces()[land];
    const small = !own.flyable || isRelativeLocation(loc);
    const kind = tagKind(loc, small);
    const canvas = host.document.createElement('canvas');
    canvas.width = TAG.wide;
    const { w: width, under } = tagText(loc);
    canvas.height = TAG.high + under;
    loc.tw = Math.min(1, width / TEXT_W);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        depthTest: small,
        fog: false,
        opacity: 0,
        sizeAttenuation: false,
      }),
    );
    sprite.center.set(0.5, 0);
    sprite.scale.set((nameHeight * kind[3] * TAG.wide) / TAG.high, (nameHeight * kind[3] * canvas.height) / TAG.high, 1);
    sprite.renderOrder = 19;
    sprite.visible = false;
    onSpriteCreated(sprite);
    const x = small ? own.origin.x + loc.off[0] : (loc.sight?.[0] ?? loc.x);
    const z = small ? own.origin.z + loc.off[1] : (loc.sight?.[2] ?? loc.z);
    return {
      loc,
      sp: sprite,
      land,
      T: kind,
      x,
      z,
      a: 0,
      want: 0,
      d: 0,
      tw: loc.tw,
      rise: canvas.height / TAG.high, // how many times as high as a sign of one line
      y: (loc.sight?.[1] ?? own.ground(x, z)) + kind[2],
      pr: kind[4],
      drawn: false,
      onCard: false,
    };
  }

  function isHidden(t, space) {
    const cx = camera.position.x;
    const cy = camera.position.y;
    const cz = camera.position.z;
    const tx = t.x;
    const tz = t.z;
    const ty = t.y - t.T[2] + 6;
    const dx = tx - cx;
    const dz = tz - cz;
    const length = Math.sqrt(dx * dx + dz * dz);
    const n = Math.min(24, Math.ceil(length / 25));
    for (let i = 1; i < n; i++) {
      const u = i / n;
      if (u * length > length - 45) break;
      const x = cx + (tx - cx) * u;
      const z = cz + (tz - cz) * u;
      const sky = space.ground(x, z) + skylineBoost(x, z, space);
      if (cy + (ty - cy) * u < sky) return true;
    }
    return false;
  }

  function listUnnamed() {
    const cx = camera.position.x;
    const cz = camera.position.z;
    const far = loc => Math.hypot((loc.x ?? cx) - cx, (loc.z ?? cz) - cz);
    unnamed = getLocations()
      .filter(loc => !named.has(loc) && nameable(loc))
      .sort((a, b) => far(b) - far(a));
    listed = true;
  }

  function addTags() {
    for (let k = 0; k < tagsPerFrame && unnamed.length; k++) {
      const loc = unnamed.pop();
      named.add(loc);
      tags.push(makeTag(loc));
    }
  }

  function sortTags() {
    for (let i = 1; i < tags.length; i++) {
      const t = tags[i];
      let j = i - 1;
      for (; j >= 0 && goesAfter(tags[j], t); j--) tags[j + 1] = tags[j];
      tags[j + 1] = t;
    }
  }

  function update(dt) {
    const show = isShown();
    if (!listed) {
      if (!show) return;
      listUnnamed();
    }
    if (unnamed.length) addTags();
    const space = getSpace();
    const cx = camera.position.x;
    const cy = camera.position.y;
    const cz = camera.position.z;
    const asp = camera.aspect;
    const viewport = getViewport();
    const hud = getHudBounds();
    const halfW = viewport.width / 2;
    const halfH = viewport.height / 2;
    const hudTop = 1 - (2 * hud.top) / viewport.height;
    const hudLeft = -1 + (2 * hudLeftPx) / viewport.width;
    const hudRight = -1 + (2 * hud.rightLeft) / viewport.width;
    const hudRightBottom = 1 - (2 * hud.rightBottom) / viewport.height;
    const lens = 2 * Math.tan((camera.fov * Math.PI) / 360);
    const grow = Math.max(1, nameMinPx / ((nameHeight / lens) * viewport.height));
    toCard();
    let n = 0;
    let drawnNow = false;
    awaitingUpload = false;
    for (let i = 0; i < tags.length; i++) {
      const t = tags[i];
      const drawn = t.T;
      const dx = t.x - cx;
      const dy = t.y - cy;
      const dz = t.z - cz;
      const d = (t.d = Math.sqrt(dx * dx + dy * dy + dz * dz));
      t.want =
        show && t.land === space.id && isLocationShown(t.loc)
          ? sstep(drawn[1] * 0.6, drawn[1], d) * (1 - sstep(drawn[0] * 0.72, drawn[0], d))
          : 0;
    }
    if (show) {
      sortTags();
      for (let i = 0; i < tags.length; i++) {
        const t = tags[i];
        if (t.want < 0.02) continue;
        _v.set(t.x, t.y, t.z).project(camera);
        const tall = (2 * nameHeight * t.T[3] * grow * t.rise) / lens;
        const half = (nameHeight * t.T[3] * grow * t.tw * TEXT_W) / 96 / (lens * asp);
        if (
          _v.z > 1 ||
          Math.abs(_v.x) > 1.1 ||
          Math.abs(_v.y) > 1.1 ||
          _v.y + tall > hudTop ||
          (_v.x < hudLeft && _v.y > -0.25) ||
          (_v.x + half > hudRight && _v.y + tall > hudRightBottom)
        ) {
          t.want = 0;
          continue;
        }
        if ((!t.loc.sight && t.pr >= 2 && t.d > 120 && isHidden(t, space)) || isUnseen(t.loc, t.x, t.y, t.z)) {
          t.want = 0;
          continue;
        }
        const bx0 = (_v.x - half + 1) * halfW;
        const by0 = (1 - (_v.y + tall)) * halfH;
        const bx1 = (_v.x + half + 1) * halfW;
        const by1 = (1 - _v.y) * halfH;
        let ok = n < maxVisible && !isBlocked(bx0, by0, bx1, by1);
        for (let j = 0; j < n && ok; j++) {
          if (
            Math.abs(tagBox[j * 2] - _v.x) * Math.max(asp, 0.9) < 0.36 * grow &&
            Math.abs(tagBox[j * 2 + 1] - _v.y) < 0.11 * grow * t.rise
          ) {
            ok = false;
          }
        }
        if (!ok) {
          t.want = 0;
          continue;
        }
        tagBox[n * 2] = _v.x;
        tagBox[n * 2 + 1] = _v.y;
        n++;
        if (!t.onCard) {
          t.want = 0;
          awaitingUpload = true;
          if (!t.drawn && !drawnNow) {
            drawTag(t);
            drawnNow = true;
          }
        }
      }
    }
    const lift = 1 + dayLift * (1 - getNight());
    const k = Math.min(1, dt * 5);
    const fit = clamp(asp / 0.95, 0.72, 1);
    for (let i = 0; i < tags.length; i++) {
      const t = tags[i];
      t.a += (t.want - t.a) * k;
      const vis = t.a > 0.02;
      if (t.sp.visible !== vis) t.sp.visible = vis;
      if (vis) {
        const height = nameHeight * t.T[3] * fit * grow;
        t.sp.material.opacity = t.a;
        t.sp.material.color.setScalar(lift);
        t.sp.position.set(t.x, t.y, t.z);
        t.sp.scale.set((height * TAG.wide) / TAG.high, height * t.rise, 1);
      }
    }
  }

  return {
    tags,
    update,
    /** Whether any currently visible place-name tag still awaits canvas drawing or GPU texture upload. */
    pending() {
      return !!drawnLast || awaitingUpload;
    },
    refresh() {
      if (listed) listUnnamed();
    },
    // Forgets the names of a space let go (a place the viewer has left) and releases their tags: each sprite leaves its
    // parent and gives up its texture and material. Built again, the space is named afresh: its locations are listed once more.
    releaseSpace(spaceId) {
      let removed = 0;
      for (let i = tags.length - 1; i >= 0; i--) {
        const t = tags[i];
        if (t.land !== spaceId) continue;
        t.sp.material.map?.dispose();
        t.sp.material.dispose();
        t.sp.parent?.remove(t.sp);
        named.delete(t.loc);
        tags.splice(i, 1);
        removed++;
      }
      if (removed) {
        listed = false;
        if (drawnLast?.land === spaceId) drawnLast = null;
        awaitingUpload = false;
      }
      return removed;
    },
    dispose() {
      for (let i = 0; i < tags.length; i++) {
        tags[i].sp.material.map?.dispose();
        tags[i].sp.material.dispose();
        tags[i].sp.parent?.remove(tags[i].sp);
      }
      tags.length = 0;
      named.clear();
      unnamed.length = 0;
      drawnLast = null;
      listed = false;
    },
  };
}
