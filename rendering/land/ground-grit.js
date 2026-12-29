/**
 * What bare ground is made of, seen within a few paces: grit, and beds of small stones pressed into it.
 *
 * ```js
 * material.onBeforeCompile = shader => {
 *   shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + groundGritGLSL);
 * };
 * ```
 *
 * @level matter
 * @need small stones pressed into bare earth, seen at my feet
 * @module
 */

/**
 * `groundGrit(grain, metres, stony, sun)`: how much lighter or darker the ground is than its own tone, about nought. `grain` is a
 * ground's grain of packed grains of many sizes; `metres` the place; `stony`, 0 to 1, how far small stones lie open there; `sun` the
 * way to the light over the ground, no longer than one (gritSun). Each stone is lit on the side toward the light and dark on the
 * other: the grain is read a little way toward the light as well, and what rises from there to here faces it. Read without its broad
 * tones, which would come round again at every repeat and dimple the ground, and it fades by itself where the stones near a pixel.
 * Five readings of the grain: ask only near by. `gritSun()` is that way of the scene's first directional light.
 */
export const groundGritGLSL = /* glsl */ `
float groundGrit(sampler2D grain, vec2 metres, float stony, vec2 sun) {
  vec2 at = metres.yx * 2.7, alongX = dFdx(at), alongY = dFdy(at), near = fract(at);      // from its own repeat on: so small a way would be lost in the numbers of a place far out
  float grit = textureGrad(grain, near, alongX, alongY).r - textureGrad(grain, near + 0.006 * sun.yx, alongX, alongY).r;
  float stones = texture2D(grain, metres * 0.57).r, risen = stones - texture2D(grain, (metres + 0.011 * sun) * 0.57).r;
  return 3.0 * grit + (0.12 + 0.88 * stony) * (4.0 * (stones - textureLod(grain, metres * 0.57, 5.0).r) + 5.5 * risen);
}
#if NUM_DIR_LIGHTS > 0
#define gritSun() (vec4(directionalLights[0].direction, 0.0) * viewMatrix).xz
#else
#define gritSun() vec2(0.6, 0.4)
#endif`;
