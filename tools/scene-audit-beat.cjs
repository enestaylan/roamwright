// Pure helpers, constants, and page-side beat inspection for `scene-audit.cjs`.
// Measures whether active cast members are visible, on screen, submitted to the renderer,
// contributing frame triangles, and changing pixels above the temporal anti-aliasing noise floor.
'use strict';

/** Default fractional timestamps along each scene's duration. */
const DEFAULT_BEATS = [0.1, 0.35, 0.6, 0.85];
/** Default scenes per contact sheet before splitting into numbered parts. */
const ROWS_PER_SHEET = 20;
/** Flag for a beat with active cast but zero figures on screen or zero cast triangles. */
const NO_CAST_DRAWN = 'NO-CAST-DRAWN';
/** Flag for cast triangles drawn whose hiding changed no more pixels than frame noise. */
const NO_CAST_PIXELS = 'NO-CAST-PIXELS';
/** Flag for errors or warnings in the page log or console during a scene. */
const PAGE_ERROR = 'PAGE-ERROR';
/** Flag for a scene that timed out or threw while playing. */
const FAILED = 'FAILED';
/** Log entry kinds treated as page errors. */
const ERROR_KINDS = ['error', 'warn', 'console'];
/** Temporal anti-aliasing lens jitter cycle length in frames. */
const LENS_CYCLE = 8;
/** Frames to keep the cast hidden so temporal history clears cleanly (two lens cycles). */
const HIDDEN_FRAMES = 16;
/** Per-channel RGB delta threshold (0..255) above which a pixel counts as changed. */
const PIXEL_DELTA = 20;

const splitList = text =>
  String(text)
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

/**
 * Formats an error into a compact single-line summary.
 *
 * @param {unknown} error
 * @returns {string}
 */
function describeError(error) {
  return String(error?.message || error)
    .replace(/\s+/g, ' ')
    .slice(0, 240);
}

/**
 * Parses CLI flags for the scene audit tool.
 *
 * @param {string[]} argv Raw CLI arguments.
 * @param {object} [options]
 * @param {Record<string, string>} [options.landAliases] Optional map from CLI alias to canonical land id.
 * @returns {{ list: boolean, allowParallel: boolean, lands: string[], only: string[], beats: number[], rows: number, sample: number, seed: string, avoid: string[], lastSampleFile: string }}
 */
function parseAuditArgs(argv, { landAliases = {} } = {}) {
  const flags = argv.filter(a => a.startsWith('--'));
  const unknown = flags.filter(f => !/^--(lands|only|beats|rows|list|allow-parallel|sample|seed|avoid|last-sample-file)(=|$)/.test(f));
  if (unknown.length) throw new Error(`unknown option ${unknown.join(', ')}`);
  const bare = flags.filter(f => f !== '--list' && f !== '--allow-parallel' && !f.includes('='));
  if (bare.length) throw new Error(`${bare.join(', ')} wants a value, as --only=scene1,scene2`);
  const valueOf = name => {
    const flag = flags.find(f => f.startsWith(`--${name}=`));
    return flag ? flag.slice(name.length + 3) : '';
  };
  const beats = valueOf('beats') ? splitList(valueOf('beats')).map(Number) : DEFAULT_BEATS;
  if (!beats.length || beats.some(b => !(b > 0 && b < 1))) {
    throw new Error('--beats wants fractions of a scene between 0 and 1, as 0.1,0.35,0.6,0.85');
  }
  const rows = Number(valueOf('rows')) || ROWS_PER_SHEET;
  const rawSample = valueOf('sample');
  const sample = rawSample ? Number(rawSample) : 0;
  if (rawSample && (!Number.isInteger(sample) || sample < 1)) {
    throw new Error('--sample wants a positive integer, as --sample=3');
  }
  return {
    list: flags.includes('--list'),
    allowParallel: flags.includes('--allow-parallel'),
    lands: splitList(valueOf('lands')).map(land => landAliases[land] ?? land),
    only: splitList(valueOf('only')),
    beats: [...beats].sort((a, b) => a - b),
    rows: Math.max(1, Math.floor(rows)),
    sample,
    seed: valueOf('seed') || 'default',
    avoid: splitList(valueOf('avoid')),
    lastSampleFile: valueOf('last-sample-file'),
  };
}

/**
 * Converts fractional beat positions into deduplicated timestamps rounded to a tenth of a second.
 *
 * @param {number} dur Scene duration in seconds.
 * @param {number[]} beats Fractional positions in (0, 1).
 * @returns {number[]}
 */
function beatTimes(dur, beats) {
  return [...new Set(beats.map(b => Math.round(dur * b * 10) / 10))];
}

/**
 * Formats the still filename for a scene beat (`<id>-<t>.jpg`, decimal point replaced by underscore).
 *
 * @param {string} id Scene identifier.
 * @param {number} t Beat timestamp in seconds.
 * @returns {string}
 */
function stillName(id, t) {
  return `${id}-${String(t).replace('.', '_')}.jpg`;
}

/**
 * Classifies visibility defects on a single beat's measurements.
 *
 * @param {{ active: number, onScreen: number, tris: number, px: number, noise: number }} beat
 * @returns {string[]}
 */
function flagsOfBeat(beat) {
  if (beat.active > 0 && (beat.onScreen === 0 || beat.tris <= 0)) return [NO_CAST_DRAWN];
  if (beat.active > 0 && beat.px >= 0 && beat.px <= beat.noise * 1.2 + 24) return [NO_CAST_PIXELS];
  return [];
}

/**
 * Aggregates beat and page-log flags for an audited scene result.
 *
 * @param {{ status: string, beats: object[], problems: Array<{ kind: string }> }} result
 * @returns {string[]}
 */
function flagsOfScene(result) {
  if (result.status !== 'ok') return [FAILED];
  const flags = [...new Set(result.beats.flatMap(flagsOfBeat))];
  if (result.problems.some(p => ERROR_KINDS.includes(p.kind))) flags.push(PAGE_ERROR);
  return flags;
}

/**
 * Holds the frame loop, counts visible/on-screen/submitted cast members, and captures two baseline
 * frames one lens cycle apart to establish the temporal noise floor.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug?: string, token: number, lensCycle: number, holdKey?: string, auditKey?: string }} arg
 * @returns {object}
 */
function beginBeatInPage({ debug = 'APP', token, lensCycle, holdKey = '__sceneAuditHold', auditKey = '__sceneAudit' }) {
  const CHEST_M = 1.2;
  const MARGIN = 1.05;
  const LEAST_TALL_PX = 4;
  const G = window[debug];
  const director = G.director;
  const ev = director.ev;
  window[holdKey] = token;
  G.state.measuring = true;
  const cam = G.camera;
  cam.updateMatrixWorld();
  cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  const gl = G.renderer.getContext();
  const width = gl.drawingBufferWidth;
  const height = gl.drawingBufferHeight;
  const halfTan = Math.tan((cam.fov * Math.PI) / 360);
  const V = G.THREE.Vector3;
  const feet = new V();
  const chest = new V();
  const crown = new V();
  const view = new V();
  const chestN = new V();
  const crownN = new V();
  const project = (world, out) => {
    view.copy(world).applyMatrix4(cam.matrixWorldInverse);
    if (view.z >= 0) return false;
    out.copy(world).project(cam);
    return out.z > -1 && out.z < 1;
  };
  const inFrame = p => Math.abs(p.x) <= MARGIN && Math.abs(p.y) <= MARGIN;
  const frustum = new G.THREE.Frustum().setFromProjectionMatrix(
    new G.THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
  );
  const isBone = bone => Boolean(bone) && typeof bone.getWorldPosition === 'function';
  const ids = ev ? Object.keys(ev.cast || {}) : [];
  const actors = [];
  const live = [];
  let active = 0;
  let shown = 0;
  let onScreen = 0;
  let submitted = 0;
  let missing = 0;
  for (const id of ids) {
    const a = G.actors[id];
    if (!a || !a.group) {
      missing++;
      actors.push({ id, missing: true });
      continue;
    }
    let seen = Boolean(a.active);
    for (let o = a.group; seen && o; o = o.parent) if (!o.visible) seen = false;
    a.group.getWorldPosition(feet);
    if (isBone(a.chest)) a.chest.getWorldPosition(chest);
    else chest.copy(feet).setY(feet.y + CHEST_M);
    if (isBone(a.head)) a.head.getWorldPosition(crown);
    else crown.copy(feet).setY(feet.y + (a.height || 1.8));
    const chestIn = project(chest, chestN);
    const crownIn = project(crown, crownN);
    const tall = ((a.height || 1.8) * height * 0.5) / (Math.max(0.05, cam.position.distanceTo(chest)) * halfTan);
    const inSight = seen && tall >= LEAST_TALL_PX && ((chestIn && inFrame(chestN)) || (crownIn && inFrame(crownN)));
    let draws = 0;
    a.group.traverse(o => {
      if (!o.isMesh || !o.geometry || !o.layers.test(cam.layers)) return;
      for (let p = o; p; p = p.parent) if (!p.visible) return;
      if (!o.frustumCulled || frustum.intersectsObject(o)) draws++;
    });
    if (a.active) {
      active++;
      live.push([a, a.group.visible]);
      if (seen) shown++;
      if (draws) submitted++;
    }
    if (inSight) onScreen++;
    actors.push({
      id,
      active: Boolean(a.active),
      shown: Boolean(a.active && seen),
      onScreen: inSight,
      submitted: draws > 0,
      tall: Math.round(tall),
      chestFromFeet: +chest.distanceTo(feet).toFixed(1),
      at: [+chestN.x.toFixed(2), +chestN.y.toFixed(2), +chestN.z.toFixed(2)],
    });
  }
  const grab = () => {
    const pixels = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    return pixels;
  };
  const lightOf = pixels => {
    let sum = 0;
    for (let i = 1; i < pixels.length; i += 4) sum += pixels[i];
    return Math.round(sum / (pixels.length / 4));
  };
  let first = null;
  let second = null;
  let light = -1;
  let unread = '';
  try {
    G.draw();
    first = grab();
    for (let i = 0; i < lensCycle; i++) G.draw();
    second = grab();
    light = lightOf(second);
    if (light === 0) unread = 'the image read back is black';
  } catch (error) {
    first = second = null;
    light = -1;
    unread = String(error?.message || error).slice(0, 160);
  }
  window[auditKey] = { live, first, second, light, unread, trisOn: G.renderer.info.render.triangles };
  return {
    at: +director.t.toFixed(2),
    playing: Boolean(ev && director.ready && !director.ending && G.state.mode === 'scene'),
    fps: Number(G.frameStats.fps.toFixed(1)),
    active,
    shown,
    onScreen,
    submitted,
    missing,
    actors,
    unread,
  };
}

/**
 * Hides active cast groups while freezing shadows, reads back pixel delta against the baseline frame,
 * then measures triangle contribution and restores cast visibility and shadow updates.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug?: string, hiddenFrames: number, pixelDelta: number, auditKey?: string }} arg
 * @returns {{ px: number, noise: number, tris: number, unread: string }}
 */
function endBeatInPage({ debug = 'APP', hiddenFrames, pixelDelta, auditKey = '__sceneAudit' }) {
  const REDRAWS = 8;
  const G = window[debug];
  const audit = window[auditKey];
  const live = audit.live;
  const shadows = G.renderer.shadowMap;
  const shadowsWere = shadows.autoUpdate;
  const gl = G.renderer.getContext();
  const width = gl.drawingBufferWidth;
  const height = gl.drawingBufferHeight;
  const hide = () => {
    for (const [a] of live) a.group.visible = false;
  };
  const restore = () => {
    for (const [a, was] of live) a.group.visible = was;
  };
  const changed = (p, q) => {
    let count = 0;
    for (let i = 0; i < p.length; i += 4) {
      const delta = Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2]));
      if (delta > pixelDelta) count++;
    }
    return count;
  };
  const out = { px: -1, noise: -1, tris: 0, unread: '' };
  try {
    if (audit.second && audit.light > 0) {
      shadows.autoUpdate = false;
      try {
        hide();
        for (let i = 0; i < hiddenFrames; i++) G.draw();
        const hidden = new Uint8Array(width * height * 4);
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, hidden);
        out.px = changed(audit.second, hidden);
        if (audit.first) out.noise = changed(audit.first, audit.second);
      } catch (error) {
        out.px = out.noise = -1;
        out.unread = String(error?.message || error).slice(0, 160);
      } finally {
        restore();
        shadows.autoUpdate = shadowsWere;
      }
    } else out.unread = audit.unread || '';
    try {
      hide();
      G.draw();
      G.draw();
      out.tris = Math.max(0, audit.trisOn - G.renderer.info.render.triangles);
    } finally {
      restore();
    }
  } finally {
    restore();
    shadows.autoUpdate = shadowsWere;
    for (let i = 0; i < REDRAWS; i++) G.draw();
    window[auditKey] = null;
  }
  return out;
}

module.exports = {
  DEFAULT_BEATS,
  ROWS_PER_SHEET,
  NO_CAST_DRAWN,
  NO_CAST_PIXELS,
  PAGE_ERROR,
  FAILED,
  ERROR_KINDS,
  LENS_CYCLE,
  HIDDEN_FRAMES,
  PIXEL_DELTA,
  describeError,
  parseAuditArgs,
  beatTimes,
  stillName,
  flagsOfBeat,
  flagsOfScene,
  beginBeatInPage,
  endBeatInPage,
};
