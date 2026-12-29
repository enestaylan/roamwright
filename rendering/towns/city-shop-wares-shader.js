/**
 * What the shops of a square full of visitors sell, as shader text: gifts, sweets, gadgets, hot meals, scents, bags and toys, each drawn by the pixel as
 * `city-shop-shader.js` draws loaves and shoes. Nothing bears a name.
 *
 * @level part
 * @module
 */

import { GOODS } from '../../geometry/towns/shop-trades.js';

const trade = name => `trade == ${GOODS[name]}`;

/** How far apart each stands on its shelf, metres. */
export const WARE_ROOM = Object.freeze({ gifts: 0.2, sweets: 0.17, gadgets: 0.21, meals: 0.24, scents: 0.13, bags: 0.36, toys: 0.25 });

/** GLSL for the room of a ware by its trade; 0.31 for all others. */
export const wareRoom = Object.entries(WARE_ROOM).reduceRight((rest, [name, wide]) => `${trade(name)} ? ${wide} : ${rest}`, '0.31');

/**
 * `squareWare(p, trade, kin, px, thing)`: how much of the pixel one covers at `p`, metres from the middle of its foot, and its colour; `kin`, 0 to
 * 1, is which of its kind it is. It wants `shopStep`, `shopBox` and `paneHash` before it.
 */
export const squareWares = /* glsl */ `
vec3 wareHue(float h) { return h < 0.2 ? vec3(0.66, 0.05, 0.05) : h < 0.36 ? vec3(0.05, 0.19, 0.5) : h < 0.5 ? vec3(0.78, 0.55, 0.06) : h < 0.62 ? vec3(0.72, 0.7, 0.66) : h < 0.74 ? vec3(0.06, 0.36, 0.3) : h < 0.86 ? vec3(0.76, 0.24, 0.42) : vec3(0.04, 0.04, 0.045); }
float wareRound(float x, float half_) { return 0.5 + 0.6 * sqrt(max(0.0, 1.0 - x * x / (half_ * half_))); }
float gift(vec2 p, float kin, float px, out vec3 thing) {
  float x = abs(p.x), h = fract(kin * 7.0); vec3 hue = wareHue(h);
  if (kin < 0.34) { // a mug with a heart on it
    vec2 q = vec2(p.x + 0.012, p.y - 0.052), heart = vec2(abs(q.x), q.y + 0.004 - 0.6 * abs(q.x)); thing = mix(vec3(0.74, 0.72, 0.68), hue, step(0.6, fract(kin * 23.0))) * wareRound(q.x, 0.044);
    thing = mix(thing, vec3(0.7, 0.04, 0.05), shopStep(length(heart), 0.02, px)); float ring = shopStep(abs(length((p - vec2(0.044, 0.052)) * vec2(1.0, 0.85)) - 0.021), 0.005, px) * step(0.03, p.x);
    if (ring > 0.5) thing = vec3(0.6, 0.58, 0.54); return max(shopBox(q, vec2(0.042, 0.048), px), ring);
  }
  if (kin < 0.56) { // a globe of glass with a town and snow in it
    float r = length(p - vec2(0.0, 0.092)), glass = shopStep(r, 0.054, px), foot = shopBox(p - vec2(0.0, 0.02), vec2(0.045 - 0.25 * p.y, 0.022), px); float roof = 0.075 + 0.04 * paneHash(vec2(floor(p.x / 0.013), kin * 91.0));
    thing = mix(vec3(0.2, 0.42, 0.66) + 0.5 * smoothstep(0.05, 0.14, p.y), vec3(0.05, 0.07, 0.12), step(p.y, roof)); thing = mix(thing, vec3(0.86), max(step(p.y, 0.062), step(0.86, paneHash(floor(p * 210.0))))); thing += 0.5 * exp(-pow(length(p - vec2(-0.02, 0.116)) * 90.0, 2.0));
    if (foot > 0.5) thing = hue * 0.7; return max(glass, foot);
  }
  if (kin < 0.76) { // a tower in brass, or in green copper
    float y = p.y / 0.24, step_ = y < 0.12 ? 0.034 : y < 0.55 ? 0.022 : y < 0.76 ? 0.014 : 0.0045; thing = mix(vec3(0.5, 0.34, 0.1), vec3(0.18, 0.36, 0.29), step(0.6, h)) * wareRound(p.x, step_ + 0.004) * (0.75 + 0.35 * step(0.4, fract(p.x * 180.0))); return shopStep(x, step_, px) * shopStep(y, 1.0, px * 4.0);
  }
  // a shirt folded square, a mark on its breast
  thing = hue * (0.85 + 0.15 * sin(p.x * 60.0)); vec2 mark = p - vec2(0.0, 0.105); thing = mix(thing, h > 0.5 && h < 0.62 ? vec3(0.62, 0.05, 0.05) : vec3(0.78, 0.76, 0.72), max(shopBox(mark, vec2(0.05, 0.009), px), max(shopStep(length(vec2(abs(mark.x), mark.y + 0.028 - 0.5 * abs(mark.x))), 0.016, px), shopBox(mark + vec2(0.0, 0.055), vec2(0.035, 0.005), px))));
  thing *= 1.0 - 0.6 * shopStep(length((p - vec2(0.0, 0.2)) * vec2(1.0, 1.5)), 0.034, px); return shopBox(p - vec2(0.0, 0.1), vec2(0.086, 0.1), px);
}
float jarOfSweets(vec2 p, float kin, float px, out vec3 thing) {
  float half_ = 0.068, up = p.y; vec2 cell = vec2(p.x / 0.017 + 0.5 * mod(floor(up / 0.0145), 2.0), up / 0.0145), f = fract(cell) - 0.5; float h = paneHash(floor(cell) + kin * 53.0), fill = 0.15 + 0.05 * fract(kin * 5.0);
  vec3 one = wareHue(fract(kin * 3.0)), other = wareHue(fract(kin * 3.0 + 0.3)); thing = up < fill ? mix(mix(one, other, step(0.55, h)), vec3(0.8), step(0.86, h)) * mix(0.5 + 0.8 * sqrt(max(0.0, 1.0 - 3.6 * dot(f, f))), 0.95, smoothstep(0.004, 0.012, px)) * 1.25 : vec3(0.32, 0.31, 0.29);
  thing *= wareRound(p.x, half_ + 0.01); thing += 0.45 * exp(-pow((p.x + 0.04) * 130.0, 2.0)) * step(0.01, up); float lid = shopBox(p - vec2(0.0, 0.222), vec2(0.058, 0.014), px), knob = shopStep(length(p - vec2(0.0, 0.246)), 0.012, px); if (max(lid, knob) > 0.5) thing = vec3(0.6, 0.58, 0.55) * wareRound(p.x, 0.07);
  return max(shopBox(p - vec2(0.0, 0.106), vec2(half_, 0.106), px), max(lid, knob));
}
float gadget(vec2 p, float kin, float px, out vec3 thing) {
  float h = fract(kin * 7.0); vec3 hue = wareHue(fract(kin * 13.0));
  if (kin < 0.5) { // a telephone or a tablet that leans on its stand, its screen alight
    vec2 half_ = kin < 0.34 ? vec2(0.037, 0.078) : vec2(0.092, 0.068), q = p - vec2(0.0, half_.y + 0.012), in_ = q / half_; thing = vec3(0.03); vec3 glows = mix(hue + 0.12, wareHue(fract(kin * 13.0 + 0.35)) + 0.2, smoothstep(-0.8, 0.9, in_.y + 0.5 * sin(in_.x * 2.0 + kin * 40.0)));
    if (max(abs(in_.x), abs(in_.y)) < 0.93) thing = glows * 1.7 + 0.9 * shopStep(length(q - vec2(0.0, half_.y * 0.35)), 0.013, px); return shopBox(q, half_, px);
  }
  if (kin < 0.74) { // a pair of headphones on a post
    float r = length((p - vec2(0.0, 0.135)) * vec2(1.0, 0.95)), band = shopStep(abs(r - 0.068), 0.007, px) * step(0.12, p.y), cup = shopStep(length((vec2(abs(p.x), p.y) - vec2(0.066, 0.105)) * vec2(1.7, 1.0)), 0.036, px), post = max(shopBox(p - vec2(0.0, 0.1), vec2(0.006, 0.1), px), shopBox(p - vec2(0.0, 0.006), vec2(0.045, 0.007), px));
    thing = cup > 0.5 ? hue * (0.7 + 6.0 * max(0.0, p.y - 0.08)) : band > 0.5 ? hue * 0.7 : vec3(0.42); return max(post, max(band, cup));
  }
  // a watch round its cushion
  float strap = shopBox(p - vec2(0.0, 0.07), vec2(0.014, 0.066), px), r = length(p - vec2(0.0, 0.075)), face = shopStep(r, 0.029, px); thing = hue * 0.8; vec2 q = p - vec2(0.0, 0.075); if (face > 0.5) thing = r > 0.024 ? vec3(0.62, 0.6, 0.56) : mix(vec3(0.05), vec3(1.3), max(shopBox(q - vec2(0.0, 0.007), vec2(0.0015, 0.009), px), shopBox(q - vec2(0.006, 0.0), vec2(0.007, 0.0015), px))); return max(strap, face);
}
float meal(vec2 p, float kin, float px, out vec3 thing) {
  float x = p.x, y = p.y; if (y < 0.012) { thing = vec3(0.5, 0.48, 0.45); return shopStep(abs(x), 0.115, px); }
  if (kin < 0.36) { // a slice stood up: crust, cheese, red rounds
    float t = clamp((y - 0.015) / 0.19, 0.0, 1.0), half_ = 0.012 + 0.084 * t; vec2 cell = vec2(x / 0.04 + 0.5, y / 0.045), f = fract(cell) - 0.5; float there = shopStep(abs(x), half_, px) * shopStep(y, 0.215, px); thing = vec3(0.82, 0.5, 0.12) * (0.85 + 0.25 * paneHash(floor(p * 160.0))); if (paneHash(floor(cell) + kin) > 0.35) thing = mix(thing, vec3(0.5, 0.06, 0.03), shopStep(length(f), 0.36, px * 24.0)); if (t > 0.88) thing = vec3(0.5, 0.27, 0.09); return there;
  }
  if (kin < 0.66) { // bread, green, meat and cheese in a bun
    float half_ = 0.066, t = (y - 0.012) / 0.105, dome = t > 0.55 ? sqrt(max(0.0, 1.0 - pow((t - 0.55) / 0.46, 2.0))) : 1.0; thing = t < 0.2 ? vec3(0.6, 0.35, 0.12) : t < 0.38 ? vec3(0.15, 0.06, 0.03) : t < 0.44 ? vec3(0.85, 0.55, 0.06) : t < 0.55 ? vec3(0.18, 0.36, 0.05) : vec3(0.66, 0.38, 0.13) * (0.6 + 0.8 * t); thing = mix(thing, vec3(0.85, 0.75, 0.55), step(0.62, t) * step(0.86, paneHash(floor(p * 190.0)))); return shopStep(abs(x), half_ * dome * (t > 0.38 && t < 0.55 ? 1.09 : 1.0), px) * step(t, 1.0);
  }
  // a cup with its lid and straw, or a cone of fried strips
  bool cup = kin < 0.86; float t = clamp((y - 0.012) / 0.15, 0.0, 1.0), half_ = mix(0.03, 0.045, t); if (cup) { thing = mix(vec3(0.72, 0.7, 0.66), wareHue(fract(kin * 11.0)), step(0.3, t) * step(t, 0.78)) * wareRound(x, half_ + 0.01); if (t > 0.94) thing = vec3(0.7); float straw = shopStep(abs(x - 0.01 - 0.1 * (y - 0.16)), 0.004, px) * step(0.16, y) * step(y, 0.225); if (straw > 0.5) thing = vec3(0.6, 0.06, 0.05); return max(straw, shopStep(abs(x), half_, px) * shopStep(y, 0.166, px)); }
  float id = floor(x / 0.012), top = 0.13 + 0.05 * paneHash(vec2(id, kin * 31.0)); thing = y < 0.105 ? vec3(0.66, 0.07, 0.05) * wareRound(x, 0.06) : vec3(0.82, 0.55, 0.13) * (0.7 + 0.5 * fract(x / 0.012)); return shopStep(abs(x), y < 0.105 ? half_ + 0.006 : 0.046, px) * step(y, top);
}
float scent(vec2 p, float kin, float px, out vec3 thing) {
  float form = fract(kin * 5.0), wide = form < 0.35 ? 0.03 : form < 0.7 ? 0.04 : 0.024, high = form < 0.35 ? 0.088 : form < 0.7 ? 0.07 : 0.12; vec2 q = p - vec2(0.0, high * 0.5); vec3 tint = mix(vec3(0.95, 0.6, 0.3), mix(vec3(0.9, 0.42, 0.5), vec3(0.36, 0.6, 0.72), step(0.6, fract(kin * 11.0))), step(0.4, fract(kin * 7.0)));
  float body = form > 0.35 && form < 0.7 ? shopStep(length(q / vec2(wide, high * 0.5)), 1.0, px / wide) : shopBox(q, vec2(wide, high * 0.5), px), cap = shopBox(p - vec2(0.0, high + 0.018), vec2(0.0125, 0.018), px), glass = step(max(abs(q.x) - wide, abs(q.y) - high * 0.5), -0.005);
  thing = mix(vec3(0.78), tint * (0.75 + 0.8 * smoothstep(0.0, high, p.y)) * step(p.y, high * 0.84) + vec3(0.7) * step(high * 0.84, p.y), glass); thing = mix(thing, vec3(0.85, 0.83, 0.78), shopBox(q + vec2(0.0, 0.006), vec2(wide * 0.5, 0.011), px)); thing += 0.5 * exp(-pow((p.x + wide * 0.6) * 260.0, 2.0)) * (1.0 - smoothstep(0.003, 0.01, px));
  if (cap > 0.5) thing = (kin < 0.6 ? vec3(0.62, 0.44, 0.16) : vec3(0.05)) * wareRound(p.x, 0.014) * 1.3; return max(body, cap);
}
float handbag(vec2 p, float kin, float px, out vec3 thing) {
  float wide = 0.1 + 0.04 * fract(kin * 3.0), high = 0.13 + 0.06 * fract(kin * 5.0), t = p.y / high, half_ = wide * (1.0 - 0.16 * t); vec3 hue = mix(vec3(0.34, 0.15, 0.06), wareHue(fract(kin * 7.0)), step(0.35, kin));
  float ring = length((p - vec2(0.0, high)) * vec2(1.0, 0.85)), grip = shopStep(abs(ring - wide * 0.5), 0.006, px) * step(high, p.y), body = shopStep(abs(p.x), half_, px) * shopStep(p.y, high, px); thing = hue * (0.6 + 0.5 * t) * (1.0 + 0.12 * sin(p.x * 40.0 + kin * 9.0)); float flap = high * (0.52 + 0.1 * cos(p.x / wide * 1.6));
  thing *= 1.0 - 0.45 * shopStep(abs(p.y - flap), 0.004, px); thing = mix(thing, vec3(0.75, 0.58, 0.26), shopBox(p - vec2(0.0, flap), vec2(0.012, 0.009), px)); if (body < 0.5) thing = hue * 0.65; return max(body, grip);
}
float toy(vec2 p, float kin, float px, out vec3 thing) {
  float x = abs(p.x), h = fract(kin * 7.0);
  if (kin < 0.46) { // a bear that sits: ears, muzzle, belly, feet
    vec3 fur = h < 0.45 ? vec3(0.42, 0.24, 0.1) : h < 0.7 ? vec3(0.68, 0.6, 0.48) : h < 0.85 ? vec3(0.7, 0.36, 0.46) : vec3(0.15, 0.14, 0.14); float body = length((p - vec2(0.0, 0.075)) / vec2(0.066, 0.078)), head = length((p - vec2(0.0, 0.175)) / vec2(0.053, 0.048)), ear = length(vec2(x, p.y) - vec2(0.041, 0.217)) / 0.021, foot = length((vec2(x, p.y) - vec2(0.062, 0.026)) / vec2(0.032, 0.027)), arm = length((vec2(x, p.y) - vec2(0.07, 0.1)) / vec2(0.02, 0.04)), near_ = min(min(min(body, head), min(ear, foot)), arm);
    thing = fur * (1.15 - 0.5 * near_ * near_) * (0.86 + 0.28 * paneHash(floor(p * 330.0))); float pale = min(min(length((p - vec2(0.0, 0.07)) / vec2(0.038, 0.046)), length((p - vec2(0.0, 0.163)) / vec2(0.025, 0.02))), length((vec2(x, p.y) - vec2(0.062, 0.026)) / vec2(0.018, 0.016))); thing = mix(thing, fur * 0.6 + 0.28, shopStep(pale, 1.0, px * 30.0));
    thing = mix(thing, vec3(0.02), max(shopStep(length(vec2(x, p.y) - vec2(0.019, 0.186)), 0.006, px), shopStep(length((p - vec2(0.0, 0.17)) * vec2(0.8, 1.2)), 0.0075, px))); return shopStep(near_, 1.0, px * 20.0);
  }
  if (kin < 0.66) { // blocks, one on another
    float row = floor(p.y / 0.062), wide = row < 1.0 ? 0.095 : row < 2.0 ? 0.064 : 0.031; vec2 q = vec2(p.x + wide, p.y - row * 0.062), id = vec2(floor(q.x / 0.0635), row), f = vec2(fract(q.x / 0.0635), q.y / 0.062) - 0.5; vec3 hue = wareHue(paneHash(id + kin * 17.0)); thing = max(abs(f.x), abs(f.y)) > 0.4 ? hue * 1.1 : mix(hue * 0.75, vec3(0.8, 0.77, 0.7), shopStep(length(f), 0.24, px * 16.0)); return row > 2.0 ? 0.0 : shopStep(x, wide, px);
  }
  if (kin < 0.84) { // a yellow car of the streets outside
    float roof = shopBox(p - vec2(-0.006, 0.066), vec2(0.056 - 0.45 * max(0.0, p.y - 0.056), 0.022), px), body = shopBox(p - vec2(0.0, 0.037), vec2(0.105, 0.019), px), wheel = length(vec2(x - 0.066, p.y - 0.018)); thing = vec3(0.84, 0.54, 0.02) * (0.8 + 4.0 * p.y); if (roof > 0.5 && abs(p.y - 0.067) < 0.013 && abs(x) > 0.004) thing = vec3(0.05, 0.08, 0.1); if (abs(p.y - 0.036) < 0.004) thing = mix(vec3(0.04), vec3(0.8), step(0.5, fract(p.x * 60.0))); if (wheel < 0.019) thing = wheel < 0.009 ? vec3(0.5) : vec3(0.025); return max(max(body, roof), shopStep(wheel, 0.019, px)); }
  // a ball with bands
  vec2 q = p - vec2(0.0, 0.075); float r = length(q) / 0.075, a = atan(q.y, q.x) + r * 1.2; thing = mix(wareHue(h), vec3(0.8, 0.78, 0.74), step(0.0, sin(a * 3.0))) * (1.05 - 0.55 * r * r) + 0.4 * exp(-pow(length(q - vec2(-0.026, 0.032)) * 60.0, 2.0)); return shopStep(r, 1.0, px * 13.0);
}
float squareWare(vec2 p, int trade, float kin, float px, out vec3 thing) {
  return ${trade('gifts')} ? gift(p, kin, px, thing) : ${trade('sweets')} ? jarOfSweets(p, kin, px, thing) : ${trade('gadgets')} ? gadget(p, kin, px, thing) : ${trade('meals')} ? meal(p, kin, px, thing) : ${trade('scents')} ? scent(p, kin, px, thing) : ${trade('bags')} ? handbag(p, kin, px, thing) : toy(p, kin, px, thing);
}`;
