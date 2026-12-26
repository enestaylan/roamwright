/**
 * Scrolling HUD compass strip with bearing-separated landmark marks, waypoint marker, and
 * centre-aligned active mark caption. Zero per-frame allocations once built.
 *
 * ```js
 * const strip = document.createElement('div');
 * strip.innerHTML = compassStripHtml({ pxPerDeg: 2 }); // three turns of points and ticks; `createCompassStrip` scrolls it
 * ```
 *
 * Worker-safe: DOM elements enter via parameters.
 * @level page
 * @need a compass at the head of the page, with the places near by on it
 * @module
 */

import { themed, themedShare } from '../pages/page-theme.js';

/**
 * The style of a compass at the head of the page: the points and ticks on its top row, the marks of places near by and of the waypoint under
 * them, and under those the name and distance of the mark nearest the middle. `cs-compass` is the clipping element, `cs-strip` the one that
 * scrolls in it.
 */
export const COMPASS_CSS = `
.cs-compass {
  position: absolute;
  top: calc(var(--st, 0px) + 10px);
  left: 50%;
  transform: translateX(-50%);
  width: min(300px, 46cqw);
  height: 38px;
  overflow: hidden;
  pointer-events: none;
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 20%, #000 80%, transparent);
  mask-image: linear-gradient(90deg, transparent, #000 20%, #000 80%, transparent);
}
.cs-strip {
  position: absolute;
  top: 0;
  left: 0;
  height: 38px;
  white-space: nowrap;
  will-change: transform;
}
.cs-strip > span {
  position: absolute;
  top: 0;
  width: 40px;
  margin-left: -20px;
  text-align: center;
  font: 600 12px/22px ${themed('font')};
  letter-spacing: 0.08em;
  color: ${themed('dim')};
  text-shadow: 0 1px 3px #000;
}
.cs-strip > span.c {
  color: ${themed('text')};
  font-size: 13px;
}
.cs-strip > span.n {
  color: ${themed('warm')};
}
.cs-strip > i {
  position: absolute;
  top: 8px;
  width: 1px;
  height: 6px;
  background: ${themedShare('text', 40)};
}
/* the heading: a small notch at the top of the middle */
.cs-compass::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 0;
  width: 0;
  height: 0;
  border: 4px solid transparent;
  border-top-color: ${themed('accent')};
  transform: translateX(-50%);
}
/* a mark: a small diamond at its bearing, larger for a city, the waypoint's in its own colour */
.cs-strip > .mk {
  position: absolute;
  top: 21px;
  width: 0;
  height: 0;
}
.cs-strip > .mk::before {
  content: '';
  position: absolute;
  left: -2.5px;
  top: -2.5px;
  width: 5px;
  height: 5px;
  transform: rotate(45deg);
  background: ${themed('text')};
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.55);
  opacity: 0.8;
}
.cs-strip > .mk:is(.city, .wp)::before {
  left: -3.5px;
  top: -3.5px;
  width: 7px;
  height: 7px;
}
.cs-strip > .mk.wp::before {
  background: ${themed('warm')};
}
.cs-strip > .mk:is(.wp, .on)::before {
  opacity: 1;
}
.cs-strip > .mk > b {
  display: none;
  position: absolute;
  top: 4px;
  left: 0;
  transform: translateX(-50%);
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
  font: 500 10.5px/13px ${themed('font')};
  letter-spacing: 0.02em;
  color: ${themed('text')};
  text-shadow:
    0 0 2px #000,
    0 1px 3px #000;
}
.cs-strip > .mk.on > b {
  display: block;
}
.cs-strip > .mk.wp > b {
  color: ${themed('warm')};
}
@container page (max-width: 600px) {
  .cs-compass {
    left: calc(50% - 22px);
    width: min(170px, 38cqw);
  }
}
`;

/**
 * Eight compass point labels in clockwise order starting at north.
 * @type {ReadonlyArray<string>}
 */
export const COMPASS_POINTS = Object.freeze(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']);

/**
 * Generates the static HTML markup for a 3-turn scrolling compass strip (0 to 1080 degrees,
 * ticks every 15 degrees, cardinal/intercardinal labels every 45 degrees).
 *
 * @param {object} [options]
 * @param {number} [options.pxPerDeg=2] Horizontal strip scale in CSS pixels per degree.
 * @param {ReadonlyArray<string>} [options.names=COMPASS_POINTS] Eight compass point labels.
 * @returns {string}
 */
export function compassStripHtml({ pxPerDeg = 2, names = COMPASS_POINTS } = {}) {
  let html = '';
  for (let degrees = 0; degrees <= 1080; degrees += 15) {
    const x = degrees * pxPerDeg;
    if (degrees % 45 === 0) {
      const n = names[(degrees / 45) % 8];
      html += `<span class="${n.length === 1 ? 'c' : ''}${n === 'N' ? ' n' : ''}" style="left:${x}px">${n}</span>`;
    } else {
      html += `<i style="left:${x}px"></i>`;
    }
  }
  return html;
}

/**
 * Creates a zero-allocation HUD compass strip controller.
 *
 * @param {object} options
 * @param {() => HTMLElement} options.getStrip Returns the scrolling strip element.
 * @param {() => HTMLElement} options.getContainer Returns the clipping outer compass element.
 * @param {() => ReadonlyArray<object>} options.getLocations Returns all candidate world locations.
 * @param {() => { x: number, z: number, yaw: number }} options.getCamera Returns current camera X, Z, and Y-axis rotation (radians).
 * @param {() => { pos: { x: number, z: number }, title: string } | null} [options.getWaypoint] Active waypoint in the current space, or null.
 * @param {(loc: object) => { reach: number, weight: number, marked: number } | null} options.kindOf
 * @param {(loc: object, out: { x: number, z: number }) => boolean} options.placeOf Writes `(x, z)` into `out` and returns true if `loc` lies in the active space.
 * @param {(dx: number, dz: number) => number} options.bearingOf Compass bearing in degrees `[0, 360)`.
 * @param {(d: number) => number} options.roundDistance Rounds distance in metres for caption caching.
 * @param {(m: number) => string} options.formatDistance Formats rounded distance in metres.
 * @param {(loc: object) => boolean} [options.isDynamic] Returns true if `loc` moves each frame (for example a drifting fortress).
 * @param {number} [options.pxPerDeg=2]
 * @param {number} [options.maxMarks=4] Maximum landmark marks shown besides the waypoint.
 * @param {number} [options.markSeparationDeg=9] Minimum bearing separation between two marks, degrees.
 * @param {number} [options.labelDeg=12] Half-angle from strip centre within which the nearest mark displays its caption.
 * @param {number} [options.closeDistance=25] Metres below which a non-city landmark is omitted as already reached.
 * @param {number} [options.pickEvery=0.5] Seconds between re-selecting which places are marked.
 * @param {(tag: string) => HTMLElement} [options.createElement] Element factory (defaults to `document.createElement`).
 * @returns {{ build: () => void, update: (dt: number) => void }}
 */
export function createCompassStrip({
  getStrip,
  getContainer,
  getLocations,
  getCamera,
  getWaypoint = () => null,
  kindOf,
  placeOf,
  bearingOf,
  roundDistance,
  formatDistance,
  isDynamic = () => false,
  pxPerDeg = 2,
  maxMarks = 4,
  markSeparationDeg = 9,
  labelDeg = 12,
  closeDistance = 25,
  pickEvery = 0.5,
  createElement = tag => globalThis.document.createElement(tag),
}) {
  const state = { heading: 999, width: 0, pickT: 0, labelled: -1 };
  const marks = [];
  const waypointIndex = maxMarks;
  const chosen = new Array(maxMarks).fill(null);
  const chosenBearing = new Float64Array(maxMarks + 1);
  const placePos = { x: 0, z: 0 };

  function build() {
    const strip = getStrip();
    strip.innerHTML = compassStripHtml({ pxPerDeg });
    marks.length = 0;
    for (let i = 0; i <= maxMarks; i++) {
      const element = createElement('div');
      const cap = createElement('b');
      element.className = i === waypointIndex ? 'mk wp' : 'mk';
      element.hidden = true;
      element.appendChild(cap);
      strip.appendChild(element);
      marks.push({ el: element, cap, loc: null, pos: null, name: '', x: 0, z: 0, d: 0, left: NaN, m: -1 });
    }
  }

  function crowded(bearing, count, hasWaypoint) {
    for (let i = 0; i <= maxMarks; i++) {
      if (i < maxMarks ? i >= count : !hasWaypoint) continue;
      let diff = Math.abs(chosenBearing[i] - bearing);
      if (diff > 180) diff = 360 - diff;
      if (diff < markSeparationDeg) return true;
    }
    return false;
  }

  function setMark(slot, loc, pos, name) {
    if (slot.loc === loc && slot.pos === pos) return;
    slot.loc = loc;
    slot.pos = pos;
    slot.name = name;
    slot.m = -1;
    slot.el.classList.toggle('city', !!loc && kindOf(loc).weight > 1);
  }

  function pickMarks(cx, cz) {
    const waypoint = getWaypoint();
    const hasWp = !!(waypoint && waypoint.pos);
    setMark(marks[waypointIndex], null, hasWp ? waypoint.pos : null, hasWp ? waypoint.title : '');
    if (hasWp) chosenBearing[maxMarks] = bearingOf(waypoint.pos.x - cx, waypoint.pos.z - cz);
    const locations = getLocations();
    let count = 0;
    for (; count < maxMarks; count++) {
      let best = null;
      let bestScore = Infinity;
      let bestBearing = 0;
      for (let i = 0; i < locations.length; i++) {
        const loc = locations[i];
        const kind = kindOf(loc);
        if (!kind || !kind.marked || !placeOf(loc, placePos)) continue;
        const dx = placePos.x - cx;
        const dz = placePos.z - cz;
        const d = Math.sqrt(dx * dx + dz * dz);
        const score = d / kind.weight;
        if (d > kind.marked || d < (loc.kind === 'city' ? kind.reach : closeDistance) || score >= bestScore) continue;
        const bearing = bearingOf(dx, dz);
        if (crowded(bearing, count, hasWp)) continue;
        bestScore = score;
        best = loc;
        bestBearing = bearing;
      }
      if (!best) break;
      chosen[count] = best;
      chosenBearing[count] = bestBearing;
    }
    for (let k = 0; k < maxMarks; k++) {
      const loc = k < count ? chosen[k] : null;
      setMark(marks[k], loc, null, loc ? loc.name : '');
      if (loc && placeOf(loc, placePos)) {
        marks[k].x = placePos.x;
        marks[k].z = placePos.z;
      }
    }
  }

  function update(dt) {
    const cam = getCamera();
    let heading = ((-cam.yaw * 180) / Math.PI) % 360;
    if (heading < 0) heading += 360;
    state.pickT -= dt;
    if (state.pickT <= 0) {
      state.pickT = pickEvery;
      const w = getContainer().clientWidth;
      if (w !== state.width) {
        state.width = w;
        state.heading = 999;
      }
      pickMarks(cam.x, cam.z);
    }
    if (Math.abs(heading - state.heading) > 0.25) {
      state.heading = heading;
      getStrip().style.transform = `translateX(${(state.width / 2 - (heading + 360) * pxPerDeg).toFixed(1)}px)`;
    }
    const cx = cam.x;
    const cz = cam.z;
    let label = -1;
    let nearest = labelDeg;
    for (let i = 0; i <= maxMarks; i++) {
      const slot = marks[i];
      const on = !!(slot.loc || slot.pos);
      if (slot.el.hidden === on) slot.el.hidden = !on;
      if (!on) continue;
      if (slot.pos) {
        slot.x = slot.pos.x;
        slot.z = slot.pos.z;
      } else if (isDynamic(slot.loc) && placeOf(slot.loc, placePos)) {
        slot.x = placePos.x;
        slot.z = placePos.z;
      }
      const dx = slot.x - cx;
      const dz = slot.z - cz;
      slot.d = Math.sqrt(dx * dx + dz * dz);
      let relative = bearingOf(dx, dz) - heading;
      if (relative > 180) relative -= 360;
      else if (relative < -180) relative += 360;
      const left = Math.round((heading + relative + 360) * pxPerDeg * 2) / 2;
      if (left !== slot.left) {
        slot.left = left;
        slot.el.style.left = left + 'px';
      }
      const off = Math.abs(relative);
      if (off < nearest) {
        nearest = off;
        label = i;
      }
    }
    if (label !== state.labelled) {
      if (state.labelled >= 0) marks[state.labelled].el.classList.remove('on');
      if (label >= 0) {
        marks[label].el.classList.add('on');
        marks[label].m = -1;
      }
      state.labelled = label;
    }
    if (label >= 0) {
      const slot = marks[label];
      const metres = roundDistance(slot.d);
      if (metres !== slot.m) {
        slot.m = metres;
        slot.cap.textContent = `${slot.name} · ${formatDistance(metres)}`;
      }
    }
  }

  return { build, update };
}
