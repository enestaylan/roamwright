/** The world's hour and weather, told to the town's surfaces and windows, until the engine's own sky does it for towns of today. @module */
import { createSkyPanorama } from 'roamwright';
import { awakeAt } from 'roamwright/rendering/towns/city-glass.js';

const SKIES = {
  day: { zenith: [0.24, 0.42, 0.64], horizon: [0.74, 0.81, 0.86], ground: [0.42, 0.41, 0.38], cloudCover: 0.5 },
  night: { zenith: [0.045, 0.065, 0.13], horizon: [0.2, 0.18, 0.21], ground: [0.03, 0.03, 0.035], cloudCover: 0.5 },
};

const LATE = 0.42; // of its rooms are lit all night: nobody sleeps here

/**
 * @param {{ uniforms: object, glassUniforms: object, noise: object }} o What the town's surfaces share.
 * @returns {(sky: object) => void} Once a frame.
 */
export function createTownAir({ uniforms, glassUniforms, noise }) {
  const skies = Object.fromEntries(Object.entries(SKIES).map(([name, look]) => [name, createSkyPanorama(noise, look)]));
  return ({ env, getHour }) => {
    const day = Math.min(1, Math.max(0, env.day)),
      hour = getHour() < 6 ? getHour() + 24 : getHour(); // past midnight
    uniforms.uNight.value = 1 - day;
    uniforms.uWet.value = env.wet ?? 0;
    glassUniforms.uSkyMap.value = day > 0.4 ? skies.day : skies.night;
    glassUniforms.uSkyLevel.value = day > 0.4 ? 0.4 + 0.6 * day : 1 + day;
    glassUniforms.uDaylight.value = [0.8, 0.86, 0.92].map(part => 0.013 + part * day);
    glassUniforms.uFacing.value = [0.24, 0.21, 0.18].map(part => 0.02 + part * day);
    glassUniforms.uHour.value = hour;
    glassUniforms.uAwake.value = awakeAt(hour).map(share => Math.max(share, LATE * (1 - day)));
  };
}
