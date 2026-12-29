/**
 * The ground of a city out to the horizon, as a shader's text: streets and avenues on their grid with lanes, crossings, parked and driving cars and rows of trees, the
 * yards inside the blocks, water that mirrors the sky, woods and lawns of a park, and the small roofs of the low towns on the far banks. Whatever is smaller than a pixel goes over into
 * its mean.
 *
 * @level matter
 * @module
 */

/** What the ground reads: `uGrid` the crossing the grid begins at, metres, and the way of its long side; `uPitch` a block's sides and the streets between them; `uOwn` the stretch
 * of the grid that has ground of its own; `uAreas` how far a place is inside water (red), inside a park (green) and inside the city of blocks (blue), `uAreaRect` where that map lies; `uSeconds` moves the cars. */
export const horizonDeclarations = /* glsl */ `
uniform sampler2D uDetail, uSkyMap, uAreas; uniform vec4 uGrid, uPitch, uOwn, uAreaRect; uniform vec3 uLampColour, uDaylight;
uniform float uSkyLevel, uNight, uSeconds, uAreaSpan;
float gHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float within(float d, float half_, float px) { return clamp((half_ - abs(d)) / px + 0.5, 0.0, 1.0); }
vec3 groundLight; float groundRough, groundOpen;
// cars on one line: s metres along it, d across; so many slots of the line are taken; its colour, and how much of the pixel it covers
vec4 carsOn(float s, float d, float line, float slot, float full, float cabs, float px) {
  float n = floor(s / slot), h = gHash(vec2(n, line)), k = gHash(vec2(n, line + 7.3)), at = (fract(s / slot) - 0.5) * slot;
  float cover = step(h, full) * within(at, k > 0.93 ? 4.6 : 2.3, px) * within(d, 0.95, px);
  vec3 paint = k < cabs ? vec3(0.66, 0.38, 0.02) : k < 0.5 ? vec3(0.45) : k < 0.72 ? vec3(0.03) : k < 0.86 ? vec3(0.22, 0.23, 0.25) : k < 0.93 ? vec3(0.17, 0.03, 0.03) : vec3(0.5);
  paint *= 1.0 - 0.75 * within(at - 0.3, 1.25, px) * step(k, 0.93) * (1.0 - within(at + 0.2, 0.7, px)); // the panes before and behind the roof
  float mean = full * 4.6 * 1.9 / (slot * 3.2), gone = smoothstep(1.6, 4.5, px);
  return vec4(mix(paint, vec3(0.19, 0.18, 0.16), gone), mix(cover, mean, gone));
}
`;

/** The statements that set the colour of that ground, `body`, and `groundLight`, `groundRough` and `groundOpen`: streets with their marks and cars, lots, park and water. */
export const horizonColour = /* glsl */ `
  groundLight = vec3(0.0); groundRough = 0.92; groundOpen = 1.0;
  {
    vec2 from = vL.xz - uGrid.xy, q = vec2(from.x * uGrid.z + from.y * uGrid.w, -from.x * uGrid.w + from.y * uGrid.z);
    if (q.x > uOwn.x && q.x < uOwn.y && q.y > uOwn.z && q.y < uOwn.w) discard;
    vec3 ray = normalize(vL - cameraPosition); float away = length(vL - cameraPosition), px = max(max(length(dFdx(vL.xz)), length(dFdy(vL.xz))), 0.02), thin = max(0.02, min(length(dFdx(vL.xz)), length(dFdy(vL.xz))));
    px = mix(px, thin, 0.6);
    vec4 broad = texture2D(uDetail, vL.xz * 0.0023), mid = texture2D(uDetail, vL.xz * 0.021), fine = texture2D(uDetail, vL.xz * 0.13);
    vec3 areas = (texture2D(uAreas, (vL.xz - uAreaRect.xy) * uAreaRect.zw).rgb - 0.5) * uAreaSpan; float water = clamp(areas.x / px + 0.5, 0.0, 1.0), park = clamp(areas.y / px + 0.5, 0.0, 1.0), low = 1.0 - clamp(areas.z / px + 0.5, 0.0, 1.0);
    vec2 pitch = uPitch.xy + uPitch.zw, cell = floor(q / pitch + 0.5), d = q - cell * pitch, half_ = uPitch.zw * 0.5, road = half_ - vec2(5.2, 4.6), a = abs(d);
    float avenue = clamp((road.x - a.x) / px + 0.5, 0.0, 1.0), street = clamp((road.y - a.y) / px + 0.5, 0.0, 1.0), paved = max(avenue, street);
    float open = max(clamp((half_.x - a.x) / px + 0.5, 0.0, 1.0), clamp((half_.y - a.y) / px + 0.5, 0.0, 1.0));
    vec3 body = vec3(0.115, 0.112, 0.108) * (0.8 + 0.4 * mid.r); // yards and what lies between the houses
    body = mix(body, vec3(0.06, 0.085, 0.035), smoothstep(0.62, 0.75, fine.r * 0.5 + mid.g * 0.5));
    body = mix(body, vec3(0.22, 0.215, 0.205) * (0.85 + 0.3 * mid.g), open);
    vec3 tar = vec3(0.105, 0.106, 0.11) * (0.78 + 0.45 * mid.r) * (0.9 + 0.2 * fine.g);
    // lanes along an avenue, broken lines between them; bars over it where a street crosses
    float lanes = floor(road.x * 2.0 / 3.2), wide = road.x * 2.0 / lanes, lane = (d.x + road.x) / wide, seam = (fract(lane + 0.5) - 0.5) * wide, marks = 1.0 - smoothstep(0.35, 1.3, px);
    float crossing = within(a.y - half_.y + 1.4, 1.7, px), before = step(half_.y + 1.0, a.y);
    tar = mix(tar, vec3(0.62), marks * 0.7 * avenue * before * within(seam, 0.09, px) * step(0.3, lane) * step(lane, lanes - 0.3) * step(fract(d.y / 9.0), 0.36));
    tar = mix(tar, vec3(0.66), (marks * 0.85 + (1.0 - marks) * 0.18) * avenue * crossing * mix(0.5, within(fract(d.x / 1.25) * 1.25 - 0.6, 0.32, px), marks));
    tar = mix(tar, vec3(0.66), (marks * 0.85 + (1.0 - marks) * 0.18) * street * within(a.x - half_.x + 1.6, 1.7, px) * mix(0.5, within(fract(d.y / 1.25) * 1.25 - 0.6, 0.32, px), marks));
    body = mix(body, tar, paved);
    // cars: along the avenue they drive in waves between the lights, along a street one lane creeps between those that park
    float busy = smoothstep(90.0, 190.0, away) * smoothstep(0.0, 30.0, max(max(uOwn.x - q.x, q.x - uOwn.y), max(uOwn.z - q.y, q.y - uOwn.w))), number = floor(lane), way = mod(cell.x, 2.0) < 0.5 ? 1.0 : -1.0;
    vec4 car = carsOn(q.y - way * uSeconds * (7.5 + 2.0 * gHash(vec2(number, cell.x))), (fract(lane) - 0.5) * wide, number + cell.x * 17.0, 11.0, 0.34 + 0.3 * step(0.5, fract(q.y * 0.0022 - way * uSeconds * 0.0165)), 0.3, px);
    car.a *= avenue;
    float turn = mod(cell.y, 2.0) < 0.5 ? 1.0 : -1.0; vec4 creeps = carsOn(q.x - turn * uSeconds * 3.4, d.y, cell.y * 3.0 + 91.0, 13.0, 0.4, 0.2, px), parks = carsOn(q.x, a.y - road.y + 1.1, cell.y * 5.0 + sign(d.y), 6.1, 0.8, 0.02, px);
    parks.a *= step(half_.x + 7.0, a.x); vec4 other = creeps.a > parks.a ? creeps : parks; other.a *= street * (1.0 - avenue);
    if (other.a > car.a) car = other;
    car.a *= busy; body = mix(body, car.rgb, car.a); groundRough = mix(groundRough, 0.35, car.a);
    // rows of trees at the kerbs, their crowns lit from the side the sun stands on
    float row = a.x > half_.x + 4.0 ? 1.0 : 0.0; vec2 t = row > 0.5 ? vec2(q.x, a.y - half_.y + 2.4) : vec2(q.y, a.x - half_.x + 2.6); float stand = floor(t.x / 8.5), tree = gHash(vec2(stand, dot(cell, vec2(7.0, 13.0)) + (row > 0.5 ? sign(d.y) : 3.0 * sign(d.x))));
    vec2 leaf = vec2((fract(t.x / 8.5) - 0.5) * 8.5, t.y); float crown = 1.4 + 1.6 * tree, green = step(0.45 - 0.2 * row, tree) * clamp((crown - length(leaf) + (fine.g - 0.5) * 1.6) / px + 0.5, 0.0, 1.0);
    green = mix(green, 0.14 * open * (1.0 - paved), smoothstep(2.5, 6.0, px)); vec3 leaves = mix(vec3(0.05, 0.085, 0.022), vec3(0.17, 0.14, 0.03), step(0.72, fract(tree * 7.0))) * (0.6 + 0.9 * fine.r);
    body = mix(body, leaves, green * smoothstep(60.0, 160.0, away));
    // the lamps along the kerbs by night, and the lamps of the cars
    float pools = 0.35 + 0.65 * exp(-pow((fract(q.y / 32.0) - 0.5) * 32.0 / 8.0, 2.0)), row2 = 0.3 + 0.7 * exp(-pow((fract(q.x / 34.0) - 0.5) * 34.0 / 7.0, 2.0)), blur = smoothstep(8.0, 22.0, px);
    float glow = max(open * step(a.x, half_.x) * mix(pools, 0.6, blur), open * step(a.y, half_.y) * mix(row2, 0.5, blur) * 0.7);
    groundLight = uLampColour * body * glow * 0.62 * uNight + (d.x * way > 0.0 ? vec3(1.0, 0.9, 0.7) : vec3(0.9, 0.06, 0.03)) * uNight * busy * avenue * car.a * 0.55;
    // the far banks: roofs of low houses in rows
    if (low > 0.0) {
      vec2 field = vec2(q.x / 82.0, q.y / 13.0), side = fract(field); float house = gHash(vec2(floor(field.x * 2.0), floor(field.y))), gone = smoothstep(4.0, 14.0, px), way2 = max(step(side.x, 0.14), step(fract(q.y / 210.0), 0.07));
      vec3 roofs = mix(mix(vec3(0.1, 0.095, 0.09), vec3(0.3, 0.29, 0.28), step(0.5, house)), vec3(0.17, 0.08, 0.055), step(0.8, house)); roofs = mix(roofs, vec3(0.05, 0.075, 0.025), step(0.6, mid.g) * 0.8);
      roofs = mix(mix(roofs, vec3(0.2, 0.19, 0.185), way2), vec3(0.15, 0.145, 0.12) * (0.75 + 0.5 * broad.r), gone);
      body = mix(body, roofs, low); groundLight = mix(groundLight, uLampColour * uNight * mix(0.06 * step(0.9, gHash(floor(q / 9.0))) * way2, 0.004, gone), low); groundRough = mix(groundRough, 0.92, low);
    }
    groundOpen = mix(mix(0.45, 0.62, avenue), 1.0, low);
    // the park: crowns of trees in woods, lawns between them, paths
    if (park > 0.0) {
      vec2 c = vL.xz / 7.5, id = floor(c), g = fract(c) - 0.5 - (vec2(gHash(id), gHash(id + 5.0)) - 0.5) * 0.5; float wood = smoothstep(0.42, 0.52, broad.r * 0.65 + mid.b * 0.35), round_ = 1.0 - smoothstep(0.1, 0.62, length(g) + (fine.g - 0.5) * 0.3);
      vec3 lawn = vec3(0.1, 0.155, 0.04) * (0.8 + 0.4 * mid.r), trees = mix(vec3(0.03, 0.05, 0.014), mix(vec3(0.075, 0.115, 0.028), vec3(0.2, 0.13, 0.025), step(0.74, gHash(id + 2.0))), mix(round_, 0.55, smoothstep(3.0, 9.0, px)));
      vec3 grows = mix(lawn, trees, wood); float path = within(abs(mid.g - 0.5) * 46.0, 0.0, max(px, 2.2)) * (1.0 - wood) * 0.4; grows = mix(grows, vec3(0.33, 0.3, 0.25), path); grows = mix(grows, vec3(dot(grows, vec3(0.3))), 0.7 * uNight);
      body = mix(body, grows, park); groundOpen = mix(groundOpen, 1.0, park); groundLight *= 1.0 - park; groundLight += uLampColour * park * uNight * 0.012 * step(0.93, gHash(floor(vL.xz / 24.0)));
    }
    // the rivers: dark, a little of the sky in every ripple
    if (water > 0.0) {
      vec2 drift = vec2(uSeconds * 0.35, uSeconds * 0.2); vec2 wave = (texture2D(uDetail, (vL.xz + drift) * 0.011).rg + texture2D(uDetail, (vL.xz - drift.yx) * 0.047).gr - 1.0) * mix(0.1, 0.02, smoothstep(2.0, 20.0, px));
      vec3 up = normalize(vec3(wave.x, 1.0, wave.y)), r = reflect(ray, up); r.y = abs(r.y); float graze = pow(1.0 - max(dot(-ray, up), 0.0), 5.0);
      vec3 sky = textureLod(uSkyMap, vec2(atan(r.z, r.x) / 6.2831853 + 0.5, asin(clamp(r.y, 0.03, 1.0)) / 3.14159265 + 0.5), 0.0).rgb * uSkyLevel;
      body = mix(body, vec3(0.012, 0.022, 0.022), water); groundRough = mix(groundRough, 0.24, water); groundLight = mix(groundLight, sky * (0.035 + 0.965 * graze) , water);
    }
    diffuseColor.rgb = body;
  }`;
