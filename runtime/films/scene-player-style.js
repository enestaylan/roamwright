/**
 * The look of a scene player's bar (`scene-player-bar.js`), apart from it, so that a page whose stylesheet has it already fetches it once.
 *
 * @module
 *
 * ```js
 * const style = document.createElement('style');
 * style.textContent = SCENE_PLAYER_CSS;
 * ```
 *
 * @level page
 * @need the look of a film's bar with its play button and its line of time
 */
import { themed, themedShare } from '../pages/page-theme.js';

/**
 * The bar's style, for a `root` with the class `spb-bar` at the foot of the picture: light letters on a thin veil, a warm knob. It fades once
 * left alone while the scene plays, and comes back with the pointer, a touch or a key.
 */
export const SCENE_PLAYER_CSS = `
.spb-bar {
  position: absolute;
  left: 50%;
  bottom: calc(var(--sb, 0px) + 6px);
  transform: translateX(-50%);
  width: min(calc(100cqw - var(--sl, 0px) - var(--sr, 0px) - 24px), 720px);
  height: 30px;
  padding: 0 8px 0 2px;
  border-radius: 8px;
  background: rgba(4, 8, 10, 0.35);
  display: flex;
  align-items: center;
  gap: 6px;
  color: ${themed('text')};
  font: 500 12px ${themed('font')};
  font-variant-numeric: tabular-nums;
  pointer-events: auto;
  z-index: 2;
  transition: opacity 0.5s;
  user-select: none;
  -webkit-user-select: none;
}
.spb-bar[hidden] {
  display: none;
}
.spb-bar.idle {
  opacity: 0;
  pointer-events: none;
}
.spb-btn {
  flex: none;
  min-width: 34px;
  height: 26px;
  padding: 0 7px;
  border: 1px solid ${themedShare('text', 22)};
  border-radius: 6px;
  background: rgba(4, 8, 10, 0.55);
  color: ${themed('text')};
  font: inherit;
  cursor: pointer;
  touch-action: manipulation;
}
.spb-btn:hover,
.spb-btn:focus-visible {
  border-color: ${themedShare('warm', 70)};
  color: ${themed('warm')};
  outline: none;
}
.spb-play::before {
  content: '❚❚';
  letter-spacing: -0.12em;
}
.paused > .spb-play::before {
  content: '▶';
}
.spb-now,
.spb-len {
  flex: none;
  min-width: 34px;
  text-align: center;
}
.spb-len {
  color: ${themed('dim')};
}
.spb-track {
  position: relative;
  flex: 1;
  height: 30px;
  cursor: pointer;
  touch-action: none;
}
.spb-track::before,
.spb-fill {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: 3px;
  margin-top: -1.5px;
  border-radius: 2px;
  background: ${themedShare('text', 24)};
}
.spb-fill {
  background: ${themed('text')};
  transform-origin: left;
  transform: scaleX(0);
}
.spb-knob {
  position: absolute;
  top: 50%;
  width: 12px;
  height: 12px;
  margin: -6px 0 0 -6px;
  border-radius: 50%;
  background: ${themed('warm')};
  box-shadow: 0 0 6px ${themedShare('warm', 55)};
  transition: transform 0.15s;
}
.dragging .spb-knob,
.spb-track:hover .spb-knob {
  transform: scale(1.3);
}
.seeking .spb-knob {
  animation: spb-seeking 0.8s ease-in-out infinite alternate;
}
@keyframes spb-seeking {
  to {
    opacity: 0.35;
  }
}
/* a phone: the buttons a finger's width */
body.phone .spb-bar {
  height: 34px;
  gap: 4px;
}
body.phone .spb-btn {
  min-width: 40px;
  height: 32px;
}
`;
