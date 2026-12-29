/**
 * More pictures that move, as shader text for `screen-pictures.js`, whose helpers they use: a drink that is poured and fizzes, a shoal of fish in lit water, balloons that rise,
 * fireworks over a dark shore, and a name that rolls by in bands. Each takes a place `q` counted from the picture's middle by the lesser of its sides, the seconds `t` since it was
 * cut to, a number of its own `s`, and three colours that go together.
 *
 * @level matter
 * @module
 */

/** GLSL: `shotPour`, `shotShoal`, `shotRise`, `shotSparks`, `shotRoll`. */
export const movingShots = /* glsl */ `
// a tall glass on a wet table: the drink climbs in it, a head stands on it, and bubbles go up for as long as one looks
vec3 shotPour(vec2 q, float t, float s, vec3 a, vec3 b, vec3 c, float grain) {
  float foot = -0.4, y = q.y - foot, tall = 0.78, wide = 0.15 + 0.055 * clamp(y / tall, 0.0, 1.0), soft = grain + 0.003;
  vec3 seen = mix(a, b, smoothstep(0.05, 0.95, length(q - vec2(0.0, 0.1)))); seen += c * 0.16 * exp(-9.0 * abs(length(q - vec2(0.0, 0.05)) - 0.4));
  if (y < 0.0) { seen *= 0.55 + 0.9 * y; float wet = smoothstep(0.24, 0.0, abs(q.x)) * smoothstep(-0.3, 0.0, y); return seen + mix(vec3(0.9, 0.5, 0.12), c, 0.2) * wet * 0.35; }
  float full = 0.14 + 0.46 * smoothstep(0.0, 3.0, t), swing = 0.012 * sin(q.x * 22.0 + t * 5.0) * (1.0 - smoothstep(2.5, 5.0, t)), level = 0.03 + full + swing, head = 0.03 + 0.05 * smoothstep(0.6, 4.0, t);
  float stream = smoothstep(soft, -soft, abs(q.x + 0.03 * sin(y * 9.0 + t * 7.0) * (1.0 - y)) - 0.018 * (0.8 + 0.3 * shotNoise(vec2(y * 9.0 + t * 12.0, 2.0)))) * step(level, y) * smoothstep(3.2, 2.8, t);
  vec3 drink = mix(vec3(0.95, 0.5, 0.08), mix(a, vec3(0.5, 0.12, 0.03), 0.4), step(0.55, shotHash(s + 4.0)));
  float in_ = smoothstep(soft, -soft, abs(q.x) - wide) * step(y, tall), n = q.x / wide, curve = sqrt(max(0.0, 1.0 - n * n));
  if (in_ > 0.0) {
    vec3 glass = seen * 0.72 + 0.09 + 0.42 * smoothstep(0.8, 1.0, abs(n)) + 0.3 * smoothstep(0.035, 0.0, y); float body = smoothstep(soft, -soft, y - level) * step(0.03, y), foam = smoothstep(soft, -soft, y - level - head) * step(level, y);
    vec3 inside = drink * (0.35 + 0.8 * curve * (0.6 + 0.6 * y)); vec2 cell = vec2(q.x * 34.0, y * 17.0 - t * (1.2 + 0.7 * shotHash(floor(q.x * 34.0)))), id = floor(cell), off = fract(cell) - 0.5; off.y *= 2.0;
    inside += vec3(1.0, 0.9, 0.7) * smoothstep(0.24, 0.12, length(off - 0.4 * (vec2(shotHash2(id), shotHash2(id + 7.0)) - 0.5))) * step(0.6, shotHash2(id + s * 9.0)) * 0.55;
    glass = mix(glass, inside, body * 0.94); glass = mix(glass, vec3(0.93, 0.88, 0.78) * (0.72 + 0.3 * shotNoise(q * 70.0 + vec2(0.0, -t * 0.4))) * (0.55 + 0.45 * curve), foam);
    glass += 0.5 * exp(-pow((n + 0.7) * 12.0, 2.0)) + 0.24 * exp(-pow((n - 0.78) * 14.0, 2.0)); glass += 0.3 * smoothstep(0.012, 0.0, abs(y - tall + 0.006)); // the light along its sides and its lip
    seen = mix(seen, glass, in_);
  }
  return mix(seen, drink * 1.05, stream);
}
// many fish that go about together in water with the sun over it
vec3 shotShoal(vec2 q, float t, float s, vec3 a, vec3 b, vec3 c, float grain) {
  vec3 deep = mix(vec3(0.0, 0.06, 0.13), b, 0.25), near = mix(vec3(0.02, 0.42, 0.52), a, 0.2), seen = mix(deep, near, smoothstep(-0.7, 0.7, q.y));
  float rays = shotNoise(vec2(q.x * 3.0 + q.y * 1.2 + t * 0.12, 3.0 + s)) * shotNoise(vec2(q.x * 7.0 + q.y * 2.6 - t * 0.16, 9.0)); seen += vec3(0.5, 0.85, 0.8) * rays * smoothstep(-0.5, 0.7, q.y) * 0.55;
  for (int i = 0; i < 3; i++) {
    float k = float(i), many = 9.0 - 2.4 * k, way = shotHash(s + 2.0) < 0.5 ? 1.0 : -1.0; vec2 p = vec2(q.x * way, q.y + 0.09 * sin(q.x * 3.0 + t * 0.5 + k)) * many - vec2(t * (0.75 + 0.3 * k), 0.0); p.x += 0.5 * mod(floor(p.y), 2.0);
    vec2 id = floor(p); float h = shotHash2(id + k * 31.0 + s); if (h < 0.36 + 0.4 * smoothstep(0.1, 0.55, abs(q.y + 0.1 * sin(q.x * 2.0 + s)))) continue;
    vec2 at = fract(p) - 0.5 - 0.22 * (vec2(shotHash2(id + 3.0), shotHash2(id + 5.0)) - 0.5); at.y += 0.05 * sin(at.x * 7.0 + t * 7.0 + h * 40.0) * smoothstep(0.2, -0.4, at.x);
    float soft = grain * many + 0.012, trunk = length(vec2(at.x * 0.86, at.y * (2.7 + 0.6 * h))) - 0.24, tail = max(abs(at.y) - 0.5 * max(0.0, -at.x - 0.2) - 0.012, max(-at.x - 0.4, at.x + 0.2)), fish = smoothstep(soft, -soft, min(trunk, tail));
    vec3 scale_ = mix(mix(c, vec3(0.75, 0.85, 0.85), 0.35), deep, 0.25 + 0.5 * smoothstep(-0.02, 0.1, at.y)) + 0.16 * smoothstep(0.03, 0.0, abs(at.y + 0.03)); scale_ = mix(scale_, vec3(0.01), smoothstep(0.03, 0.02, length(at - vec2(0.17, 0.012))));
    seen = mix(seen, mix(seen, scale_, 0.5 + 0.24 * k), fish);
  }
  return seen;
}
// balloons over low clouds: the near ones larger, quicker and clearer
vec3 shotRise(vec2 q, float t, float s, vec3 a, vec3 b, vec3 c, float grain) {
  vec3 sky = mix(vec3(0.72, 0.84, 0.93), mix(vec3(0.12, 0.4, 0.78), a, 0.25), smoothstep(-0.6, 0.7, q.y)); float cloud = shotNoise(q * vec2(1.6, 4.0) + vec2(t * 0.04, s * 9.0)) * 0.6 + shotNoise(q * vec2(4.0, 9.0) + t * 0.05) * 0.4;
  vec3 seen = mix(sky, vec3(0.94, 0.95, 0.97), smoothstep(0.5, 0.8, cloud) * smoothstep(0.5, -0.3, q.y));
  for (int i = 0; i < 4; i++) {
    float k = float(i), many = 5.2 - 1.05 * k; vec2 p = vec2(q.x * many + s * 17.0 + k * 3.7, q.y * many * 0.62 - t * (0.1 + 0.05 * k)), id = floor(p); float h = shotHash2(id + k * 13.0 + s * 5.0); if (h < 0.42) continue;
    vec2 at = (fract(p) - vec2(0.5 + 0.2 * (shotHash2(id + 2.0) - 0.5) + 0.05 * sin(t * 0.7 + h * 30.0), 0.6)) * vec2(1.0, 1.61); float soft = grain * many + 0.006, r = 0.2 + 0.07 * fract(h * 7.0);
    vec2 egg = at / vec2(r, r * (at.y > 0.0 ? 1.08 : 1.26)); float off = length(egg); vec3 skin = fract(h * 23.0) < 0.3 ? a : fract(h * 23.0) < 0.55 ? mix(b, a, 0.4) : fract(h * 23.0) < 0.8 ? c : vec3(0.9, 0.24, 0.1);
    seen = mix(seen, vec3(0.86), 0.6 * smoothstep(soft + 0.004, 0.0, abs(at.x - 0.014 * sin(at.y * 22.0 + t))) * step(at.y, -r * 1.2) * step(-0.85, at.y));
    float light = 0.42 + 0.62 * clamp(1.0 - length(egg - vec2(-0.34, 0.42)) * 0.62, 0.0, 1.0); skin = skin * light + 0.5 * smoothstep(0.2, 0.05, length((egg - vec2(-0.4, 0.46)) * vec2(1.0, 0.7))) + skin * 0.25 * smoothstep(0.75, 1.0, off);
    seen = mix(seen, mix(sky, skin, 0.62 + 0.12 * k), smoothstep(soft / r, -soft / r, off - 1.0));
  }
  return seen;
}
// sparks that burst, hang and fall, and the water under them
vec3 shotSparks(vec2 q, float t, float s, vec3 a, vec3 b, vec3 c, float grain) {
  float shore = -0.34; bool wet = q.y < shore; vec2 p = q; if (wet) { p.y = 2.0 * shore - q.y; p.x += 0.05 * (shotNoise(vec2(q.x * 12.0, q.y * 60.0 - t * 1.6)) - 0.5); }
  vec3 seen = mix(vec3(0.035, 0.03, 0.075), mix(vec3(0.004, 0.006, 0.02), b, 0.08), smoothstep(shore, 0.5, p.y)); if (p.y < shore + 0.03 + 0.05 * shotNoise(vec2(p.x * 7.0 + s * 9.0, 1.0))) seen = vec3(0.004, 0.004, 0.008);
  for (int i = 0; i < 4; i++) {
    float k = float(i), beat = t * 0.42 + k * 0.27 + s * 3.0, n = floor(beat), age = fract(beat), h = shotHash(n * 1.7 + k * 5.0 + s); vec2 at = vec2((h - 0.5) * 1.15, 0.1 + 0.3 * shotHash(h * 91.0)); vec3 ink = h < 0.35 ? mix(c, a, 0.2) : h < 0.7 ? mix(a, vec3(1.0, 0.7, 0.3), 0.45) : vec3(1.0, 0.78, 0.45);
    if (age < 0.16) { float up = age / 0.16; vec2 off = p - vec2(at.x, mix(shore, at.y, up)); seen += vec3(1.0, 0.75, 0.45) * exp(-abs(off.x) * 190.0) * smoothstep(-0.12, 0.0, off.y) * step(off.y, 0.0); continue; }
    float life = (age - 0.16) / 0.84, spread = (0.31 + 0.12 * fract(h * 9.0)) * (1.0 - exp(-life * 4.2)); vec2 off = p - at + vec2(0.0, 0.16 * life * life); float angle = atan(off.y, off.x), arms = 26.0 + floor(h * 12.0), arm = floor(angle / 6.28319 * arms), w = shotHash(arm + n * 3.0 + k);
    float out_ = length(off) / (spread * (0.72 + 0.28 * w) + 1e-3), across = abs(fract(angle / 6.28319 * arms) - 0.5) * length(off) * 6.28319 / arms, thin = 0.0035 + grain * 0.7;
    float trail = smoothstep(thin * 2.4, 0.0, across) * smoothstep(0.35 + 0.4 * life, 0.98, out_) * smoothstep(1.04, 0.99, out_), glint = 0.7 + 0.6 * step(0.5, shotHash2(vec2(arm, floor(t * 11.0))));
    seen += ink * trail * pow(1.0 - life, 1.4) * 2.3 * glint + ink * 0.5 * exp(-length(off) * 9.0) * exp(-life * 9.0);
  }
  return wet ? seen * 0.55 + vec3(0.003, 0.005, 0.014) : seen;
}
// a name that rolls by over and over, each band the other way
vec3 shotRoll(vec2 q, vec2 size, float t, float s, vec3 a, vec3 b, vec3 c, float name, float grain) {
  float lean = 0.12 * (shotHash(s + 1.0) - 0.5); vec2 p = vec2(q.x + lean * q.y, q.y - lean * q.x); float rows = size.y > 1.3 ? 5.0 : 3.0, high = 1.15 * size.y / rows, row = floor(p.y / high + 0.5), in_ = p.y - row * high; bool odd = mod(abs(row), 2.0) > 0.5;
  vec3 ground = odd ? a : mix(b, a, 0.15), ink = shotInk(odd ? c : a, b, ground); float tall = high * 0.66, long_ = shotLong(name) * tall + 0.34 * high, x = p.x + (odd ? 1.0 : -1.0) * t * 0.16 + row * 0.37 * long_ + s * 3.0;
  return mix(ground, ink, shotWord(name, vec2(mod(x, long_) - 0.5 * long_, in_), tall, grain)) * (0.9 + 0.1 * cos(in_ / high * 6.28319));
}
`;
