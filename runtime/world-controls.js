/**
 * Generic first-person world input bindings: touch virtual joystick + look drag + tap picking,
 * mouse drag + Pointer Lock with release cooldown + double-click escape, keyboard movement key
 * tracking with double-Space flight toggle, and press-and-hold vertical flight buttons.
 * Worker-safe: all DOM targets and browser hosts enter via parameters.
 * @module
 */

const DEFAULT_TAP = Object.freeze({ ms: 300, px: 10 });
const DEFAULT_DOUBLE = Object.freeze({ ms: 350, px: 8 });
const DEFAULT_LOCK_COOLDOWN_MS = 1600;
const DEFAULT_DOUBLE_SPACE_MS = 320;
const DEFAULT_JOY_RADIUS = 50;

/**
 * Binds touch, mouse, pointer-lock, and keyboard movement controls for exploring a 3D world.
 * World-specific hotkeys remain in the caller's `onKeyDown` callback.
 *
 * @param {object} options
 * @param {HTMLElement} options.canvas Primary world canvas receiving pointer events.
 * @param {Set<string>} options.keys Mutable set of currently pressed `KeyboardEvent.code` values.
 * @param {object} options.pad Mutable pointer/joystick pad state (`joyId`, `lookId`, `x0`, `y0`, `x`, `y`, `up`, `lx`, `ly`, `downX`, `downY`, `downT`, `joyT`, `mouseDown`, `lockFail`).
 * @param {() => boolean} options.isPlaying Returns true when world movement/look input is active.
 * @param {(dx: number, dy: number, sensitivity: number) => void} options.look Applies look delta to the camera/player.
 * @param {(x: number, y: number) => void} [options.onTap] Called on tap or unlocked/locked click on the world.
 * @param {() => void} [options.onDoubleClick] Called on a left-button mouse double-click on the world.
 * @param {(event: KeyboardEvent) => boolean | void} [options.onKeyDown] World-specific key handler; return `true` if handled (suppresses default key insertion).
 * @param {(event: KeyboardEvent) => void} [options.onAfterKeyDown] Called after `keys.add(e.code)` for world shortcuts.
 * @param {() => boolean} [options.canDoubleSpace] Returns true when double-pressing Space should call `onDoubleSpace`.
 * @param {() => void} [options.onDoubleSpace] Called on rapid double-press of Space (e.g. take off / land).
 * @param {(event: PointerEvent) => boolean} [options.isDoubleClickTarget] Tests whether a pointerdown target participates in double-click escape (defaults to `e.target === canvas`).
 * @param {(locked: boolean) => void} [options.onPointerLockChange] Called when canvas pointer lock toggles.
 * @param {(event: PointerEvent) => { x: number, y: number }} [options.pointerPoint] Event coordinates in the stage frame.
 * @param {() => { width: number, height: number }} [options.viewportSize] Live stage dimensions in CSS pixels.
 * @param {{ container?: HTMLElement | null, knob?: HTMLElement | null, hint?: HTMLElement | null, maxRadius?: number }} [options.joystick]
 * @param {{ up?: HTMLElement | null, down?: HTMLElement | null }} [options.flyButtons]
 * @param {{ ms: number, px: number }} [options.tap]
 * @param {{ ms: number, px: number }} [options.doubleClick]
 * @param {number} [options.lockCooldownMs=1600]
 * @param {number} [options.doubleSpaceMs=320]
 * @param {object} [options.host=globalThis]
 * @returns {{ dispose: () => void, resetDoubleSpace: () => void }}
 */
export function createWorldControls({
  canvas,
  keys,
  pad,
  isPlaying,
  look,
  onTap = () => {},
  onDoubleClick = () => {},
  onKeyDown,
  onAfterKeyDown,
  canDoubleSpace = () => false,
  onDoubleSpace,
  isDoubleClickTarget = e => e.target === canvas,
  onPointerLockChange = () => {},
  pointerPoint = e => ({ x: e.clientX, y: e.clientY }),
  viewportSize = () => ({ width: canvas.clientWidth || 1, height: canvas.clientHeight || 1 }),
  joystick = {},
  flyButtons = {},
  tap = DEFAULT_TAP,
  doubleClick = DEFAULT_DOUBLE,
  lockCooldownMs = DEFAULT_LOCK_COOLDOWN_MS,
  doubleSpaceMs = DEFAULT_DOUBLE_SPACE_MS,
  host = globalThis,
}) {
  const win = host.window ?? host;
  const doc = host.document;
  const perf = host.performance ?? globalThis.performance;
  const joyMax = joystick.maxRadius ?? DEFAULT_JOY_RADIUS;
  const cleanups = [];

  let spaceAt = -Infinity;
  let lockFreed = -1e9;
  const lastClick = { t: -1e9, x: 0, y: 0 };

  const on = (target, type, fn, opts) => {
    if (!target?.addEventListener) return;
    target.addEventListener(type, fn, opts);
    cleanups.push(() => target.removeEventListener(type, fn, opts));
  };

  const isTap = (pt, t, x, y) => perf.now() - t < tap.ms && Math.hypot(pt.x - x, pt.y - y) < tap.px;

  function lockRefused() {
    if (perf.now() - lockFreed > lockCooldownMs) pad.lockFail = true;
  }

  function noteClick(e) {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    if (!isDoubleClickTarget(e)) return;
    const pt = pointerPoint(e);
    const locked = doc?.pointerLockElement === canvas;
    const near = locked || Math.hypot(pt.x - lastClick.x, pt.y - lastClick.y) < doubleClick.px;
    if (perf.now() - lastClick.t < doubleClick.ms && near) {
      lastClick.t = -1e9;
      onDoubleClick();
      e.stopPropagation();
      return;
    }
    lastClick.t = perf.now();
    lastClick.x = pt.x;
    lastClick.y = pt.y;
  }

  on(win, 'keydown', e => {
    if (onKeyDown?.(e) === true) return;
    keys.add(e.code);
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (e.code === 'Space' && onDoubleSpace && canDoubleSpace()) {
      if (e.timeStamp - spaceAt < doubleSpaceMs) {
        spaceAt = -Infinity;
        onDoubleSpace(e);
      } else {
        spaceAt = e.timeStamp;
      }
    }
    onAfterKeyDown?.(e);
  });
  on(win, 'keyup', e => keys.delete(e.code));
  on(win, 'pointerdown', noteClick, true);
  on(win, 'blur', () => keys.clear());
  on(canvas, 'contextmenu', e => e.preventDefault());

  on(canvas, 'pointerdown', e => {
    if (!isPlaying()) return;
    const pt = pointerPoint(e);
    const vp = viewportSize();
    if (e.pointerType === 'touch') {
      if (pad.joyId < 0 && pt.x < vp.width * 0.42 && pt.y > vp.height * 0.32) {
        pad.joyId = e.pointerId;
        pad.x0 = pt.x;
        pad.y0 = pt.y;
        pad.x = pad.y = 0;
        pad.joyT = perf.now();
        if (joystick.container) {
          joystick.container.hidden = false;
          joystick.container.style.left = pt.x + 'px';
          joystick.container.style.top = pt.y + 'px';
        }
        if (joystick.knob) joystick.knob.style.transform = '';
        if (joystick.hint) joystick.hint.style.display = 'none';
      } else if (pad.lookId < 0) {
        pad.lookId = e.pointerId;
        pad.lx = pt.x;
        pad.ly = pt.y;
        pad.downX = pt.x;
        pad.downY = pt.y;
        pad.downT = perf.now();
      }
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
    } else {
      pad.mouseDown = true;
      pad.lx = pt.x;
      pad.ly = pt.y;
      pad.downX = pt.x;
      pad.downY = pt.y;
      pad.downT = perf.now();
      if (doc?.pointerLockElement === canvas) {
        onTap(vp.width / 2, vp.height / 2);
      } else if (!pad.lockFail && canvas.requestPointerLock) {
        try {
          const p = canvas.requestPointerLock();
          if (p && p.catch) p.catch(lockRefused);
        } catch {
          lockRefused();
        }
      }
    }
  });

  on(canvas, 'pointermove', e => {
    const pt = pointerPoint(e);
    if (e.pointerType === 'touch') {
      if (e.pointerId === pad.joyId) {
        let dx = pt.x - pad.x0;
        let dy = pt.y - pad.y0;
        const len = Math.hypot(dx, dy);
        if (len > joyMax) {
          dx *= joyMax / len;
          dy *= joyMax / len;
        }
        pad.x = dx / joyMax;
        pad.y = dy / joyMax;
        if (joystick.knob) joystick.knob.style.transform = `translate(${dx}px,${dy}px)`;
      } else if (e.pointerId === pad.lookId) {
        if (isPlaying()) look(pt.x - pad.lx, pt.y - pad.ly, 0.0052);
        pad.lx = pt.x;
        pad.ly = pt.y;
      }
    } else if (isPlaying()) {
      if (doc?.pointerLockElement === canvas) {
        look(e.movementX, e.movementY, 0.0023);
      } else if (pad.mouseDown) {
        look(pt.x - pad.lx, pt.y - pad.ly, 0.0042);
        pad.lx = pt.x;
        pad.ly = pt.y;
      }
    }
  });

  const end = e => {
    const pt = pointerPoint(e);
    if (e.pointerType === 'touch') {
      if (e.pointerId === pad.joyId) {
        pad.joyId = -1;
        pad.x = pad.y = 0;
        if (joystick.container) joystick.container.hidden = true;
        if (isTap(pt, pad.joyT, pad.x0, pad.y0)) onTap(pt.x, pt.y);
      } else if (e.pointerId === pad.lookId) {
        pad.lookId = -1;
        if (isTap(pt, pad.downT, pad.downX, pad.downY)) onTap(pt.x, pt.y);
      }
    } else {
      if (
        pad.mouseDown &&
        doc?.pointerLockElement !== canvas &&
        perf.now() - pad.downT < tap.ms &&
        Math.hypot(pt.x - pad.downX, pt.y - pad.downY) < 6 &&
        pad.lockFail
      ) {
        onTap(pt.x, pt.y);
      }
      pad.mouseDown = false;
    }
  };
  on(canvas, 'pointerup', end);
  on(canvas, 'pointercancel', end);

  on(doc, 'pointerlockchange', () => {
    const locked = doc.pointerLockElement === canvas;
    onPointerLockChange(locked);
    if (!doc.pointerLockElement) lockFreed = perf.now();
  });
  on(doc, 'pointerlockerror', lockRefused);

  const bindHold = (el, value) => {
    if (!el) return;
    on(el, 'pointerdown', e => {
      pad.up = value;
      e.preventDefault();
    });
    const release = () => {
      pad.up = 0;
    };
    on(el, 'pointerup', release);
    on(el, 'pointerleave', release);
    on(el, 'pointercancel', release);
  };
  bindHold(flyButtons.up, 1);
  bindHold(flyButtons.down, -1);

  return {
    resetDoubleSpace() {
      spaceAt = -Infinity;
    },
    dispose() {
      for (const off of cleanups) off();
      cleanups.length = 0;
    },
  };
}
