// One physically based material for the whole world, with its detail made in the shader:
// layered 3-D noise for colour and bumps, wind, light through leaves, feathers, wet banks, caustics
// and the shared haze / underwater colour. Ground, bark and rock use the scans in assets/.
import * as THREE from 'three';
import { T } from './assets.js';

// Values every shader shares. main.js and world.js write to them once per frame.
export const U = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.5, 0.5, 0.5) },
  uSunCol: { value: new THREE.Color(1, 0.9, 0.7) },
  uSkyTop: { value: new THREE.Color() }, uSkyBot: { value: new THREE.Color() },
  uLens: { value: new THREE.Vector4(0, 0, 1, 0) },    // where the camera looks; w = 1 while the water line runs across the lens
  uUnder: { value: 0 },                               // 1 when the camera is under water
  uTeal: { value: new THREE.Color(0x6cb0b0) },        // water lit from above
  uAbyss: { value: new THREE.Color(0x174a50) },       // water looking down
  uDay: { value: 1 },
  uFogK: { value: 0.0007 },
  uLevel: { value: 0 },                               // height of the river; it rises in the monsoon
  uFoul: { value: 0 },                                // how dirty the river is here, 0 … 1
  uBloom: { value: 0 },                               // water choked by hyacinth, 0 … 1
  uRain: { value: 0 },                                // 0 dry … 1 downpour
  uMist: { value: 0 },                                // morning mist lying on the water, 0 … 0.03
  uDry: { value: 0 },                                 // the dry months: straw-coloured grass, and some trees in yellow flower
  uDither: { value: 0 },                              // shifts see-through dots each frame, so they melt into a smooth fade
  uPeek: { value: new THREE.Vector4(0, -99, 0, 0) },  // where the sitting bird is; w: how far leaves in front of it fade
};

export const NOISE = /* glsl */`
  float hash3(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float vnoise(vec3 p){
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p){ return vnoise(p) * 0.55 + vnoise(p * 2.13 + 7.1) * 0.3 + vnoise(p * 4.41 + 3.7) * 0.15; }
`;

// Half in, half out: a pixel is under water if its spot on the lens, a hand's breadth in front of the eye, is below the ripples.
export const LINE = /* glsl */`
  float lineY(vec2 p){ return uLevel + 0.011 * sin(p.x * 7.0 + uTime * 1.9) + 0.008 * sin(p.y * 9.0 - uTime * 2.3) + 0.005 * sin((p.x + p.y) * 19.0 + uTime * 3.1); }
  float overLine(vec3 d, vec3 eye){ vec3 q = eye + d * (0.35 / max(dot(d, uLens.xyz), 0.2)); return q.y - lineY(q.xz); }
`;

// The colour of distance: warm haze toward the sun in air, a teal-to-dark gradient under water.
export const HAZE = /* glsl */`
  uniform float uTime, uUnder, uDay, uFogK, uLevel, uRain, uFoul, uBloom, uMist, uDry; uniform vec4 uLens;
  uniform vec3 uSunDir, uSunCol, uSkyTop, uSkyBot, uTeal, uAbyss;
  ${LINE}
  bool wet(vec3 d, vec3 eye){ return uLens.w > 0.5 ? overLine(d, eye) < 0.0 : uUnder > 0.5; }
  // shafts of sun let in by the ripples: they fan out from where the sun stands, and slide as you swim
  float beams(vec3 d){
    vec3 s = normalize(vec3(uSunDir.x * 0.75, max(uSunDir.y, 0.35) + 0.35, uSunDir.z * 0.75)), u = normalize(cross(s, vec3(0.31, 0.0, 0.95))), v = cross(s, u);
    float a = atan(dot(d, u), dot(d, v)) + (cameraPosition.x + cameraPosition.z) * 0.05, t = uTime * 0.16;
    float k = sin(a * 9.0 + t * 1.7) + sin(a * 17.0 - t * 2.3 + 1.0) + sin(a * 31.0 + t * 1.3 + 4.0) * 0.8 + sin(a * 53.0 - t * 3.1) * 0.5;
    return smoothstep(0.35, 2.4, k) * smoothstep(-0.55, 0.55, d.y) * smoothstep(1.0, 0.93, abs(dot(d, s)));
  }
  vec3 waterCol(vec3 d){
    vec3 w = mix(uAbyss, uTeal, smoothstep(-0.75, 0.30, d.y)); float open = (1.0 - uFoul) * (1.0 - uBloom) * (1.0 - uRain * 0.85); if (open > 0.02) w *= 1.0 + 0.75 * open * beams(d);
    w = mix(w, dot(w, vec3(0.33)) * vec3(0.98, 0.88, 0.46), uFoul * 0.75); // dirty water is greyer and browner
    return mix(w, mix(vec3(0.020, 0.017, 0.007), vec3(0.105, 0.096, 0.036), smoothstep(-0.6, 0.35, d.y)), uBloom * 0.94) * uDay; // under a mat of weed: the brown dusk of rotting leaves
  }
  vec3 airCol(vec3 d){
    float s = max(dot(d, uSunDir), 0.0);
    return uSkyBot * 0.8 + uSunCol * (pow(s, 6.0) * 0.30 + pow(s, 40.0) * 0.45);
  }
  vec3 haze(vec3 col, vec3 world, vec3 eye){
    vec3 d = world - eye; float L = length(d); d /= max(L, 1e-3);
    if (wet(d, eye)) return mix(waterCol(d), col, exp(-L * (vec3(0.050, 0.036, 0.038) + uFoul * 0.125 + uBloom * vec3(0.17, 0.19, 0.25))));
    float k = 1.0 - exp(-L * uFogK * exp(-max(world.y, 0.0) * 0.006 * (1.0 - uRain)) - L * uMist * exp(-0.055 * (max(world.y, 0.0) + max(eye.y, 0.0))));
    vec3 air = airCol(d); if (uMist > 0.0001) air = mix(air, vec3(dot(air, vec3(0.3, 0.5, 0.2))) * vec3(1.0, 1.0, 1.02), 0.45 * min(uMist * 60.0, 1.0)); // mist is paler than haze
    return mix(col, air, k * 0.92);
  }
`;

const MODES = { plain: 0, terrain: 1, leaf: 2, feather: 3, rock: 4, bank: 5, bark: 6, far: 7, stone: 8 };

// surface({ color, map, … , mode, detail, scale, bump, wind, hole })
export function surface(params = {}) {
  const { blooms = false, mode = 'plain', detail = 0.25, scale = 3, bump = 0.02, wind = 0, hole = null, veil = -1, thin = 0, card = false, relief = 1.2, ...rest } = params;
  if (mode === 'bark' && !rest.map) { rest.map = T.bark; rest.normalMap = T.bark_n; }
  if (mode === 'leaf' && rest.map) rest.alphaToCoverage = true;
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0, envMapIntensity: 0.62, ...rest });
  const own = { uDetail: { value: detail }, uScale: { value: scale }, uBump: { value: bump }, uWind: { value: wind }, uHole: { value: hole || new THREE.Vector3(0, -999, 0) }, uKeep: { value: 0 } };
  mat.userData.keep = own.uKeep;
  const defs = `#define MODE ${MODES[mode]}\n${card ? '#define CARD\n' : ''}${blooms ? '#define BLOOMS\n' : ''}${wind ? '#define WIND\n' : ''}${hole ? '#define HOLE\n' : ''}${thin ? `#define THIN ${thin.toFixed(2)}\n` : ''}${veil >= 0 ? `#define VEIL ${veil}.0\n` : ''}`;
  mat.fog = false; if (rest.normalMap) mat.normalScale.setScalar(relief);
  if (mode === 'terrain') Object.assign(own, { tGrass: { value: T.leafy }, tLitter: { value: T.litter }, tSand: { value: T.sand }, tMud: { value: T.mud }, tRock: { value: T.rock }, tPebble: { value: T.pebbles }, tNoise: { value: T.ripple } });
  if (mode === 'bank') Object.assign(own, { tSoil: { value: T.laterite }, tSand: { value: T.sand } });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, own);
    sh.vertexShader = defs + `varying vec3 vW; varying vec3 vWN; varying float vSeed;
      ${mode === 'feather' ? 'attribute vec2 plume; varying vec2 vPlume;' : ''}
      uniform float uTime, uWind;\n` + sh.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wO = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #ifdef USE_INSTANCING
          wO = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #endif
        vSeed = fract(wO.x * 0.137 + wO.z * 0.291);
        #ifdef WIND
          float reach = length(position); reach *= reach;
          vec2 gust = vec2(sin(uTime * 1.3 + wO.x * 0.25 + position.y * 0.6), cos(uTime * 1.1 + wO.z * 0.3 + position.x * 0.8));
          gust += 0.35 * vec2(sin(uTime * 4.1 + position.z * 3.0 + wO.x), cos(uTime * 4.7 + position.x * 3.0 + wO.z));
          transformed.xz += gust * uWind * reach;
        #endif
        #ifdef CARD // turn the card to the eye, about its own trunk
          vec3 toC = cameraPosition - wO.xyz; toC.y = 0.0; toC = normalize(toC); vec3 rt = vec3(toC.z, 0.0, -toC.x);
          vec3 c0 = instanceMatrix[0].xyz, c1 = instanceMatrix[1].xyz, c2 = instanceMatrix[2].xyz; float cs = length(c0), sideX = position.x * cs * (vSeed > 0.5 ? 1.0 : -1.0);
          transformed = vec3(dot(c0, rt) / dot(c0, c0), dot(c1, rt) / dot(c1, c1), dot(c2, rt) / dot(c2, c2)) * sideX + vec3(0.0, position.y, 0.0);
          vNormal = normalize((viewMatrix * vec4(rt * normal.x * (vSeed > 0.5 ? 1.0 : -1.0) + vec3(0.0, normal.y, 0.0) + toC * normal.z, 0.0)).xyz);
        #endif
        vec4 wPos = vec4(transformed, 1.0);
        vec3 wNor = normal;
        #ifdef USE_INSTANCING
          wPos = instanceMatrix * wPos; wNor = mat3(instanceMatrix) * wNor;
        #endif
        vW = (modelMatrix * wPos).xyz; vWN = normalize(mat3(modelMatrix) * wNor);
        ${mode === 'feather' ? 'vPlume = plume;' : ''}`);
    sh.fragmentShader = defs + `varying vec3 vW; varying vec3 vWN; varying float vSeed;
      ${mode === 'feather' ? 'varying vec2 vPlume;' : ''}
      uniform float uDetail, uScale, uBump, uKeep, uDither; uniform vec3 uHole; uniform vec4 uPeek;
      ${mode === 'terrain' ? 'uniform sampler2D tGrass, tLitter, tSand, tMud, tRock, tPebble, tNoise; float tn(vec2 p){ return clamp((texture2D(tNoise, p).b - 0.5) * 1.15 + 0.5, 0.0, 1.0); }' : mode === 'bank' ? 'uniform sampler2D tSoil, tSand;' : ''}
      ${NOISE} ${HAZE}
      // one picture at two sizes, mixed in patches, so the eye never finds the repeat
      vec3 patchy(sampler2D t, vec2 p, float k){ return mix(texture2D(t, p).rgb, texture2D(t, mat2(0.8, 0.6, -0.6, 0.8) * p * 0.43 + 0.37).rgb, k); }
      vec3 bumped(vec3 p, vec3 N, float h, float k){
        vec3 sx = dFdx(p), sy = dFdy(p); vec3 r1 = cross(sy, N), r2 = cross(N, sx); float det = dot(sx, r1);
        return normalize(abs(det) * N - sign(det) * k * (dFdx(h) * r1 + dFdy(h) * r2));
      }\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `
        float eyeD = distance(vW, cameraPosition);
        #if MODE == 2 || MODE == 6
          if (uPeek.w > 0.02) { // see-through leaves (and a trunk) between the camera and a bird on its branch; what is under its feet stays
            vec3 pa = uPeek.xyz - cameraPosition, pr = vW - cameraPosition; float pL = length(pa), pt = dot(pr, pa) / max(pL, 0.01), off = length(pr - pa / max(pL, 0.01) * pt);
            float gap = (MODE == 2 ? (1.0 - smoothstep(0.34, 0.62, off)) * smoothstep(-0.155, -0.085, dot(pr - pa / max(pL, 0.01) * pt, vec3(viewMatrix[0].y, viewMatrix[1].y, viewMatrix[2].y))) : 1.0 - smoothstep(0.12, 0.20, off)) * step(0.0, pt) * step(pt, pL + (MODE == 2 ? -0.10 : -0.45));
            #if MODE == 2
              if (pL < 4.0) gap = max(gap, 1.0 - smoothstep(0.30, 0.85, eyeD));
            #endif
            if (gap * uPeek.w > fract(uDither + 52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 0.98 + 0.01) discard;
          }
        #endif
        #ifdef HOLE
          if (distance(vW.zy, uHole.zy) < uHole.x + 0.05 * (vnoise(vW * 9.0) - 0.5)) discard;
        #endif
        #ifdef VEIL
          // a fast wing: solid near the body, then a stack of see-through moments of the beat toward the tip
          float solid = 1.0 - 0.38 * smoothstep(0.45, 1.0, vPlume.x) * smoothstep(0.35, 0.6, uKeep), coin = fract(uDither + 52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (VEIL < 0.5 && coin > solid) discard;
        #endif
        float bumpH = 0.0, gloss = 0.0, thin = 0.0;
        #if MODE == 1
          // vColor holds masks: r = rock, g = forest floor, b = paddy, or below zero: a bank of clean sand
          float dune = clamp(-vColor.b, 0.0, 1.0), wetland = max(vColor.b, 0.0);
          float n = tn(vW.xz * 0.021) * 0.65 + tn(vW.xz * 0.063 + 0.3) * 0.35, nf = tn(vW.xz * 0.16 + vW.y * 0.11), ng = tn(vW.zx * 0.9 + vW.y * 0.7), slope = 1.0 - normalize(vWN).y; // noise read from a picture: far cheaper than computing it
          vec2 g = vW.xz; float pk = smoothstep(0.4, 0.6, tn(g * 0.017 + 0.6)); vec3 aN = abs(normalize(vWN));
          vec3 grassC = patchy(tGrass, g / 2.4, pk) * vec3(0.50, 0.82, 0.33) * (0.65 + 0.7 * n); grassC = mix(grassC, dot(grassC, vec3(0.4, 0.5, 0.1)) * vec3(1.75, 1.32, 0.62), uDry * (0.35 + 0.45 * smoothstep(0.35, 0.65, n)));
          vec3 litter = patchy(tLitter, g / 2.1, pk) * vec3(0.62, 0.60, 0.46) * (0.7 + 0.6 * nf); litter = mix(litter, grassC * 0.85, smoothstep(0.34, 0.62, nf + n * 0.3) * 0.85);
          vec3 land = mix(mix(grassC, litter, clamp(vColor.g * 1.15, 0.0, 1.0)), patchy(tMud, g / 1.6, pk) * vec3(0.60, 0.52, 0.36), wetland);
          vec3 rk = (aN.x > aN.z ? patchy(tRock, vW.zy / 3.4, pk) : patchy(tRock, vW.xy / 3.4, pk)); rk = mix(rk, patchy(tRock, g / 3.4, pk), smoothstep(0.55, 0.8, aN.y));
          float strata = tn(vec2(vW.x + vW.z, vW.y * 2.4) * 0.045); vec3 rockC = rk * mix(0.45, 1.15, strata) * (0.7 + 0.5 * n);
          rockC = mix(rockC, vec3(0.045, 0.075, 0.014) * (0.6 + 1.2 * ng), smoothstep(0.55, 0.95, normalize(vWN).y + nf * 0.6 - 0.15) * 0.85);
          vec3 col = mix(land, rockC, max(vColor.r, smoothstep(0.42, 0.62, slope)));
          vec3 sand = mix(patchy(tSand, g / 2.0, pk) * vec3(1.0, 0.93, 0.80), patchy(tMud, g / 2.2, pk), smoothstep(0.45, 0.62, tn(g * 0.045 + 0.8)));
          col = mix(col, sand, (1.0 - smoothstep(0.12, 0.55, vW.y - 0.25 + nf * 0.5 - smoothstep(0.52, 0.66, tn(g * 0.012 + 0.2)) * 0.9)) * (1.0 - vColor.r * 0.85)); if (dune > 0.0) { vec3 river = mix(patchy(tSand, g / 2.0, pk), patchy(tSand, g / 0.7, pk), 0.35) * mix(vec3(1.34, 1.32, 1.22), vec3(1.10, 1.06, 0.96), smoothstep(0.35, 0.65, tn(g * 0.06))); col = mix(col, river * (0.94 + 0.12 * sin(g.y * 9.0 + 6.0 * tn(g * 0.11))), dune); }
          vec3 bed = mix(patchy(tPebble, g / 1.7, pk) * vec3(0.72, 0.70, 0.52), patchy(tMud, g / 2.6, pk) * vec3(0.8, 0.85, 0.55), smoothstep(0.38, 0.6, n + nf * 0.25));
          bed = mix(bed, patchy(tSand, g / 1.9, pk) * vec3(1.05, 0.96, 0.74), smoothstep(0.50, 0.62, tn(g * 0.031 + 0.15) + ng * 0.08) * (1.0 - uFoul * 0.8)); // clean sand shows between the stones
          bed = mix(bed, patchy(tMud, g / 2.6, pk) * vec3(0.42, 0.36, 0.20) * (0.7 + 0.5 * nf), max(uFoul * 0.75, uBloom) * smoothstep(0.15, 0.6, normalize(vWN).y)); // silt lies over it where nobody cleans
          col = mix(col, bed, smoothstep(-0.05, -1.1, vW.y));
          float wet = 1.0 - smoothstep(0.04, 0.42, vW.y - uLevel + nf * 0.2);
          col *= mix(1.0, 0.5, max(wet, uRain * 0.6)); gloss = max(wet * step(0.0, vW.y - uLevel), uRain * 0.55 * smoothstep(0.35, 0.6, nf + n * 0.2));
          col = mix(col, mix(vec3(0.03, 0.065, 0.015), vec3(0.09, 0.15, 0.03), nf), smoothstep(40.0, 130.0, eyeD) * smoothstep(1.6, 3.4, vW.y) * (1.0 - wetland)); // canopy from afar
          diffuseColor.rgb = col; bumpH = nf * 0.5 + dot(col, vec3(0.8)) * (1.0 - smoothstep(12.0, 40.0, eyeD)) + (strata * 3.0 + nf * 2.0) * vColor.r;
        #else
          #include <color_fragment>
          vec3 q = vW * uScale;
          #if MODE == 3
            q = vec3(vMapUv * vec2(3.0, 2.0), vPlume.y * 40.0);
          #elif MODE == 5
            q = vec3(vW.z, vW.y * 2.4, vW.x) * uScale;
          #endif
          #if MODE == 2
            float nd = vnoise(q);
          #else
            float nd = fbm(q);
          #endif
          diffuseColor.rgb *= 1.0 + (nd - 0.5) * 2.0 * uDetail; bumpH = nd;
          #ifdef THIN
            thin = THIN; if (vW.y < uLevel + 0.01) { float lit = 1.0 - smoothstep(0.0, 0.5, uLevel - vW.y); thin *= 0.25; diffuseColor.rgb = (diffuseColor.rgb * vec3(0.62, 0.52, 0.34) + vec3(0.020, 0.015, 0.006)) * (0.42 + 0.30 * lit) * (0.75 + 0.5 * nd); } // below the water line: slime and rot
          #endif
          #if MODE == 2
            thin = 1.0;
            diffuseColor.rgb = pow(diffuseColor.rgb, vec3(0.86)) * vec3(0.66, 0.92, 0.44) * (0.70 + 0.5 * vSeed); diffuseColor.r *= 0.72 + 0.5 * fract(vSeed * 7.3);
            if (vW.y < uLevel - 0.05) { float ill = max(uFoul * 0.7, uBloom); diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.5)) * vec3(0.62, 0.50, 0.22) + vec3(0.012, 0.010, 0.004), ill); thin *= 1.0 - 0.7 * ill; } // water plants under dirt: brown and furred
            if (uDry > 0.01 && vW.y > uLevel) { float gr = dot(diffuseColor.rgb, vec3(0.4, 0.5, 0.1));
              #ifdef BLOOMS
                float own = fract(vSeed * 13.7), leafy = smoothstep(-0.01, 0.03, diffuseColor.g - diffuseColor.r); diffuseColor.rgb = mix(diffuseColor.rgb, own > 0.90 ? vec3(2.9, 1.95, 0.10) * (gr + 0.03) : gr * vec3(1.45, 1.15, 0.42), uDry * leafy * (own > 0.90 ? smoothstep(0.42, 0.55, nd + 0.12) : own < 0.35 ? 0.55 : 0.15)); // golden konna, teak losing its green, and the rest hardly changed
              #else
                diffuseColor.rgb = mix(diffuseColor.rgb, gr * vec3(1.5, 1.2, 0.5), uDry * 0.28);
              #endif
            }
            // keep leaf edges from thinning out at a distance
            diffuseColor.a = clamp((diffuseColor.a - 0.5) / max(fwidth(diffuseColor.a), 1e-3) + 0.5, 0.0, 1.0) * step(0.18, diffuseColor.a);
          #elif MODE == 3
            // structural colour: blues slide toward violet-blue edge-on and toward green facing the light
            vec3 ev = normalize(cameraPosition - vW); float face = abs(dot(ev, normalize(vWN))), blue = smoothstep(0.02, 0.25, diffuseColor.b - diffuseColor.r);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(0.5, 0.72, 1.18), vec3(0.95, 1.12, 1.0), face), blue);
            diffuseColor.a = clamp((diffuseColor.a - 0.5) / max(fwidth(diffuseColor.a), 1e-3) + 0.5, 0.0, 1.0) * step(0.15, diffuseColor.a); thin = 0.35 + 0.42 * (1.0 - blue) * smoothstep(0.0, 0.3, vPlume.x); // the brown quills of the hand let the sun through
          #elif MODE == 6
            diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.4, 0.45, 0.15))) * vec3(1.06, 1.0, 0.90), diffuseColor.rgb, 0.35); // weathered: grey, not red
            float grain = dot(diffuseColor.rgb, vec3(1.4)), lichen = smoothstep(0.60, 0.74, fbm(vW * 4.0 + 9.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.37, 0.29) * (0.45 + grain), lichen * 0.5);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.085, 0.014) * (0.35 + grain * 1.3), smoothstep(0.45, 1.0, normalize(vWN).y * 0.6 + nd * 0.7) * 0.75); diffuseColor.rgb *= 1.0 - 0.35 * uRain; // moss on top, dark when wet
            float w6 = 1.0 - smoothstep(0.0, 0.3, vW.y - uLevel); diffuseColor.rgb *= mix(1.0, 0.5, w6); gloss = max(w6, uRain * 0.4);
          #elif MODE == 8
            // river stones: each its own colour, speckled, some with a pale vein; algae in the hollows, silt on top in dirty water
            float s1 = fract(vSeed * 17.13), s2 = fract(vSeed * 41.7), sp = vnoise(vW * 60.0), up8 = normalize(vWN).y;
            vec3 b8 = s1 < 0.32 ? vec3(0.36, 0.22, 0.11) : s1 < 0.58 ? vec3(0.50, 0.36, 0.19) : s1 < 0.70 ? vec3(0.23, 0.21, 0.18) : s1 < 0.84 ? vec3(0.42, 0.37, 0.28) : s1 < 0.94 ? vec3(0.32, 0.13, 0.07) : vec3(0.66, 0.57, 0.42);
            b8 *= (0.70 + 0.6 * s2) * (0.74 + 0.34 * nd + 0.24 * sp); float vein8 = abs(dot(vW, normalize(vec3(s1 - 0.5, s2 - 0.3, 0.4))) * 9.0 + nd * 1.6); vein8 = fract(vein8 * 0.35 + s2); b8 = mix(b8, vec3(0.60, 0.56, 0.47), smoothstep(0.035, 0.0, abs(vein8 - 0.5)) * step(0.62, s2) * 0.6);
            b8 = mix(b8, vec3(0.085, 0.115, 0.030), smoothstep(0.50, 0.80, fbm(vW * 3.1)) * 0.45); b8 = mix(b8, vec3(0.105, 0.088, 0.048) * (0.7 + 0.5 * nd), max(uFoul * 0.8, uBloom) * smoothstep(-0.25, 0.45, up8 + nd * 0.3));
            diffuseColor.rgb = b8 * mix(0.72, 1.0, smoothstep(-0.7, 0.3, up8)); gloss = 0.6; bumpH = nd * 0.8 + sp * 0.35;
          #elif MODE == 4
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.060, 0.012) * (0.5 + nd), smoothstep(0.6, 1.0, normalize(vWN).y + nd * 0.8 - 0.3));
            float w4 = 1.0 - smoothstep(0.0, 0.35, vW.y - uLevel); diffuseColor.rgb *= mix(1.0, 0.45, max(w4, uRain * 0.5)); gloss = max(w4, uRain * 0.6);
          #elif MODE == 5
            // a cut river bank: sandy layers, cracks, pebbles, dark damp soil under the turf
            float layer = fbm(vec3(vW.z * 0.16, vW.y * 1.5 + 0.35 * vnoise(vW * 0.6), 1.0)), clod = fbm(vW * 5.0), fineS = vnoise(vW * 70.0), warp = fbm(vW * 1.7);
            float crack = abs(fbm(vec3(vW.z * 1.3 + warp * 2.0, vW.y * 0.8 - warp, 4.0)) - 0.5), rare = smoothstep(0.42, 0.62, vnoise(vW * 0.8 + 3.0)); crack = mix(1.0, smoothstep(0.0, 0.012, crack), rare);
            float seam = smoothstep(0.42, 0.5, layer) - smoothstep(0.5, 0.58, layer);
            vec2 sq = vW.zy / 1.9; vec3 soil = patchy(tSoil, sq, smoothstep(0.4, 0.6, vnoise(vW * 0.5))), pale = patchy(tSand, sq * 1.2, 0.3); vec3 ochre = vec3(0.34, 0.225, 0.125) * (0.45 + 2.4 * dot(soil, vec3(0.6, 0.3, 0.1))); vec3 b5 = mix(ochre, pale * vec3(0.95, 0.78, 0.55), smoothstep(0.44, 0.66, layer) * 0.8) * (0.62 + 0.62 * clod);
            b5 = mix(b5, vec3(0.36, 0.33, 0.28) * (0.7 + 0.5 * clod), seam * 0.12); b5 *= 0.5 + 0.5 * crack;
            float peb = smoothstep(0.80, 0.86, vnoise(vW * 17.0)); b5 = mix(b5, vec3(0.45, 0.38, 0.29), peb);
            b5 = mix(b5, vec3(0.07, 0.045, 0.025) * (0.6 + clod), smoothstep(5.2, 6.1, vW.y + clod * 0.7));
            b5 *= mix(0.5, 1.0, smoothstep(0.0, 0.7, vW.y - uLevel + clod * 0.3)) * (1.0 - 0.3 * uRain);
            diffuseColor.rgb = b5; bumpH = clod * 1.5 + crack * 0.35 + peb * 0.3 + layer * 1.0 + dot(b5, vec3(1.6)) * (1.0 - smoothstep(4.0, 14.0, eyeD));
          #elif MODE == 7
            diffuseColor.rgb = mix(vec3(0.028, 0.06, 0.018), vec3(0.085, 0.14, 0.035), fbm(vW * 0.035)) * (0.85 + 0.3 * vnoise(vW * 0.16));
            bumpH = fbm(vW * 0.05) * 16.0;
          #endif
        #endif`)
      .replace('#include <map_fragment>', '#ifdef USE_MAP\n diffuseColor *= texture2D(map, vMapUv, -0.7);\n#endif') // pictures one step sharper than the drawn size asks for
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, MODE == 1 ? 0.46 : 0.24, gloss);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #if MODE == 2
          normal = normalize(vNormal); gloss = uRain * 0.6; // soft, canopy-shaped shading instead of per-card facets
        #else
          normal = bumped(-vViewPosition, normal, bumpH, uBump * (1.0 - smoothstep(25.0, 90.0, eyeD) * float(MODE != 7)));
        #endif`)
      .replace('#include <opaque_fragment>', `
        vec3 toSun = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz), toEye = normalize(vViewPosition);
        // leaves and feather edges glow when the sun is behind them
        outgoingLight += diffuseColor.rgb * uSunCol * thin * (0.40 * max(dot(-normal, toSun), 0.0) + 0.16 + 1.1 * pow(max(dot(-toEye, toSun), 0.0), 4.0)) * (MODE == 3 ? vec3(0.95, 0.78, 0.60) : (0.35 + 0.9 * vnoise(vW * 0.7)) * vec3(0.92, 1.05, 0.62));
        #if MODE == 2
          outgoingLight -= reflectedLight.directSpecular * 0.82; // a leaf against a low sun shines, it does not turn white
          outgoingLight += diffuseColor.rgb * uSkyBot * 0.20 * vec3(0.95, 1.1, 0.55); // green light passed down from the canopy
        #endif
        #if MODE != 2 && MODE != 3
          outgoingLight += diffuseColor.rgb * (uSkyBot * 0.13 + uSunCol * vec3(0.05, 0.055, 0.03)) * (1.15 - 0.55 * normalize(vWN).y) * uDay; // light thrown back by ground and water
        #endif
        #if MODE == 3
          float rim = pow(1.0 - max(dot(normal, toEye), 0.0), 3.0);
          outgoingLight += diffuseColor.rgb * (0.10 + 0.34 * blue + rim * 0.9 * max(dot(-toEye, toSun), 0.12)) * mix(vec3(1.0), uSunCol, 0.6) * uDay;
          outgoingLight += diffuseColor.rgb * uSunCol * blue * 0.9 * pow(max(dot(reflect(-toSun, normal), toEye), 0.0), 7.0); // silky glint
        #endif
        if (vW.y < uLevel) { // sunlight through ripples, and light lost with depth
          outgoingLight -= (reflectedLight.directSpecular * 0.9 + reflectedLight.indirectSpecular * 0.85) * smoothstep(0.0, 0.12, uLevel - vW.y); // nothing is glossy under water
          float deep = uLevel - vW.y, t = uTime * 0.85, seen = 1.0 - smoothstep(14.0, 34.0, eyeD), open = (1.0 - uFoul * 0.75) * (1.0 - uBloom * 0.97) * (1.0 - uRain * 0.8);
          if (seen * open > 0.02) { // the bright net: two sheets of ripples, each a lens, crossing
            vec2 c = vW.xz + uSunDir.xz * deep * 0.5, p1 = c * 2.6, p2 = mat2(0.83, 0.56, -0.56, 0.83) * c * 3.9 + 4.0;
            p1 += 0.85 * sin(p1.yx * vec2(1.05, 0.88) + vec2(t, -t * 0.8)); p1 += 0.42 * sin(p1.yx * 2.1 + vec2(-t * 1.3, t));
            p2 += 0.80 * sin(p2.yx * vec2(0.92, 1.1) + vec2(-t * 0.9, t * 1.2)); p2 += 0.38 * sin(p2.yx * 2.3 + vec2(t * 1.1, t * 0.7));
            float n1 = 1.0 - min(abs(sin(p1.x) + cos(p1.y)) * 0.62, 1.0), n2 = 1.0 - min(abs(sin(p2.x) + cos(p2.y)) * 0.62, 1.0), net = pow(n1, 7.0) + pow(n2, 7.0) * 0.7 + 1.6 * n1 * n1 * n2 * n2 * n1;
            outgoingLight *= 1.0 + (net * 2.1 - 0.32) * seen * open * smoothstep(-0.35, 0.65, vWN.y) * smoothstep(0.0, 0.35, deep) * exp(-deep * 0.16) * min(uDay, 1.0);
          }
          outgoingLight *= exp(-deep * vec3(0.095, 0.034, 0.046)) * mix(vec3(1.50, 1.36, 1.18), vec3(0.62, 0.58, 0.50), uBloom);
        }
        outgoingLight = haze(outgoingLight, vW, cameraPosition);
        #ifdef VEIL
          if (VEIL > 0.5) diffuseColor.a *= (1.0 - solid) * 0.42;
        #endif
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => defs;
  return mat;
}

// ---------------------------------------------------------------- textures painted at start-up
function paint(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const R = (a, b) => a + Math.random() * (b - a);
// A small body feather, root at the bottom. Nearly white: the bird's own colours tint it.
export function contourFeather() {
  return paint(128, 256, (g, w, h) => {
    g.fillStyle = 'rgba(205,205,205,0)'; g.fillRect(0, 0, w, h); g.lineCap = 'round';
    const wide = (v) => w * 0.47 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.30 + v * 0.66)), 0.55) * (v > 0.86 ? Math.sqrt(Math.max(0, 1 - Math.pow((v - 0.86) / 0.14, 2))) : 1);
    g.fillStyle = 'rgba(178,178,178,0.95)'; g.beginPath(); for (let i = 0; i <= 60; i++) g.lineTo(w / 2 - wide(i / 60) * 0.93, h * (1 - i / 60 * 0.96)); for (let i = 60; i >= 0; i--) g.lineTo(w / 2 + wide(i / 60) * 0.93, h * (1 - i / 60 * 0.96)); g.fill();
    for (let i = 0; i < 150; i++) for (const s of [-1, 1]) { const v = i / 150, x = wide(Math.min(1, v + 0.14)) * R(0.88, 1.04), l = R(150, 255) | 0; g.strokeStyle = `rgba(${l},${l},${l},0.8)`; g.lineWidth = R(0.8, 2.0); g.beginPath(); g.moveTo(w / 2, h * (1 - v * 0.93)); g.quadraticCurveTo(w / 2 + s * x * 0.6, h * (1 - v * 0.93 - 0.02), w / 2 + s * x, h * (1 - Math.min(1, v + 0.12) * 0.95)); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, h * 0.12); g.stroke();
  });
}
// A long wing or tail feather: narrow leading web, wide trailing web, dark shaft.
export function flightFeather() {
  return paint(128, 1024, (g, w, h) => {
    g.fillStyle = 'rgba(205,205,205,0)'; g.fillRect(0, 0, w, h); const sx = w * 0.36, L = 0.975;
    const edge = (v, s) => (s < 0 ? w * 0.32 : w * 0.60) * Math.min(1, 0.45 + v * 2.2) * (v > 0.88 ? Math.sqrt(Math.max(0, 1 - Math.pow((v - 0.88) / 0.12, 2))) : 1);
    g.fillStyle = 'rgba(190,190,190,0.97)'; g.beginPath(); for (let i = 0; i <= 90; i++) g.lineTo(sx - edge(i / 90, -1) * 0.97, h * (1 - i / 90 * L)); for (let i = 90; i >= 0; i--) g.lineTo(sx + edge(i / 90, 1) * 0.97, h * (1 - i / 90 * L)); g.fill();
    for (let i = 0; i < 520; i++) for (const s of [-1, 1]) { const v = i / 520, v2 = Math.min(1, v + (s < 0 ? 0.035 : 0.06)), l = R(150, 250) | 0; g.strokeStyle = `rgba(${l},${l},${l},0.7)`; g.lineWidth = R(0.8, 1.8); g.beginPath(); g.moveTo(sx, h * (1 - v * L)); g.lineTo(sx + s * edge(v2, s), h * (1 - v2 * L)); g.stroke(); }
    g.strokeStyle = 'rgba(45,38,34,0.95)'; g.lineWidth = 5; g.beginPath(); g.moveTo(sx, h); g.lineTo(sx + 4, h * 0.05); g.stroke(); g.strokeStyle = 'rgba(210,200,190,0.5)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(sx - 1, h); g.lineTo(sx + 3, h * 0.05); g.stroke();
  });
}
