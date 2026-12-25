'use strict';

/**
 * Flies a page's visitor along one surveyed line, always at the same height, hour and speed, so that two builds of a world can be
 * measured over the same ground.
 * @module
 */

/** Set the flight lens, height above ground and fixed lighting once for live and frozen measurements. */
function createFlightPath({ debugName, centre, viewport, altitude, pitch, hour, fixedRoute }) {
  const game = window[debugName];
  const { player, space } = game;
  game.holdQuality(true);
  game.holdSize?.(viewport.width, viewport.height, 2);
  game.setFly(true);
  if (fixedRoute) {
    game.env.flow = false;
    game.env.time = hour;
  }
  const z = centre[1];
  function move(position, direction) {
    game.placePlayer(position, z, (-direction * Math.PI) / 2);
    player.y = space.ground(position, z) + altitude;
    player.pitch = pitch;
  }
  const nextFrame = () => new Promise(requestAnimationFrame);
  return { move, nextFrame };
}

/** Drive a surveyed flight in the traced page. Optional held windows face back down the same route. */
async function executeFlight({
  debugName,
  centre,
  fixedRoute,
  legMs,
  directions = [1, -1],
  settleMs = 3500,
  without,
  halfSpan,
  speedMs,
  path,
  shownCard,
  passTimer,
  heldOffsets,
  heldMs,
}) {
  const game = window[debugName],
    [x, z] = centre,
    { move, nextFrame } = path;
  move(x - halfSpan, 1);
  await new Promise(resolve => setTimeout(resolve, settleMs));
  if (without === 'shadows') game.renderer.shadowMap.autoUpdate = false;
  if (without === 'mirror') game.mirror.off = true;
  const profiles = [];
  for (const direction of directions) {
    const start = await nextFrame();
    const startX = game.camera.position.x;
    let time = start;
    const mark = performance.mark('city.start.' + direction);
    if (window.flightProfile) profiles.push(window.flightProfile.begin(mark.startTime));
    if (passTimer) profiles.at(-1).passes = passTimer.begin();
    while (time - start < legMs) {
      move(x + direction * (-halfSpan + (time - start) * speedMs), direction);
      time = await nextFrame();
      window.flightProfile?.sample();
    }
    passTimer?.end();
    window.flightProfile?.end();
    performance.mark('city.end.' + direction);
    if (fixedRoute) {
      const travelled = direction * (game.camera.position.x - startX);
      const minTravel = Math.min(halfSpan * 2, legMs * speedMs) - 20;
      if (!Number.isFinite(travelled) || travelled < minTravel) throw new Error('Camera did not cross the city on this leg');
      if (game.state.mode !== 'play' || !game.state.fly || document.querySelector(shownCard)) {
        throw new Error('Expected free flight with the arrival card closed');
      }
    }
  }
  const held = [];
  if (heldOffsets.length) {
    for (const [index, offset] of heldOffsets.entries()) {
      move(x + offset, -1);
      await new Promise(resolve => setTimeout(resolve, 2000));
      const mark = performance.mark('city.start.held' + index);
      const work = window.flightProfile.begin(mark.startTime);
      const frames = passTimer?.begin();
      while (performance.now() - mark.startTime < heldMs) {
        await nextFrame();
        window.flightProfile.sample();
      }
      window.flightProfile.end();
      performance.mark('city.end.held' + index);
      passTimer?.end();
      held.push({ offset, work, frames });
    }
    await passTimer?.finish();
  }
  const gl = game.renderer.getContext();
  const gpu = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    profiles,
    ...(held.length && { held }),
    centre: [x, z],
    quality: game.state.quality,
    resolution: game.post.drawn,
    gpu: gpu && gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL),
  };
}

module.exports = { createFlightPath, executeFlight };
