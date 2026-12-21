// 카드 하늘: 카드마다 바다·하늘 영상(video/*.mp4)을 깔고,
// 그 위에 시간대별 색보정 · 해 번짐 · 빛줄기 · 흐르는 안개 · 반짝이는 먼지 · 렌즈 플레어를 셰이더로 얹어요.
import * as THREE from 'three';

const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return new THREE.Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

// 영상은 카드에 보이는 가로 띠만 잘라 둔 것(864x552). crop: [띠 안 세로 중심, 좌우 반전, 확대]
// sun: 카드 좌표(0~1, 밖으로 나가도 됨)  glint: 밝은 물결·구름 위 반짝임 세기
export const SKIES = {
  morning: { src: 'video/morning.mp4', crop: [0.6, 0, 1.12], sun: [0.15, 1.2], shadow: '#8a8fab', mid: '#dcc6c4', high: '#fff4e8',
    gradeMix: 0.5, sat: 0.95, contrast: 0.9, haze: '#fbe9dd', hazeAmt: 0.2, rays: 0.3, mist: 0.35, flare: 0.15, glint: 0.5 },
  noon: { src: 'video/noon.mp4', crop: [0.42, 0, 1.12], sun: [0.85, 1.25], shadow: '#0f4c6b', mid: '#5cc3cf', high: '#fffaf0',
    gradeMix: 0.18, sat: 1.15, contrast: 1.08, haze: '#dff4ff', hazeAmt: 0.04, rays: 0.35, mist: 0.0, flare: 0.4, glint: 1.0 },
  afternoon: { src: 'video/afternoon.mp4', crop: [0.5, 1, 1.12], sun: [1.05, 0.95], shadow: '#3f4f66', mid: '#b7c1cc', high: '#fff1d6',
    gradeMix: 0.3, sat: 1.05, contrast: 1.05, haze: '#efe6da', hazeAmt: 0.1, rays: 0.7, mist: 0.15, flare: 0.3, glint: 0.2 },
  sunset: { src: 'video/sunset.mp4', crop: [0.5, 0, 1.12], sun: [0.5, 0.8], shadow: '#2a1207', mid: '#c8642a', high: '#ffe2a6',
    gradeMix: 0.45, sat: 1.1, contrast: 1.1, haze: '#ff9a55', hazeAmt: 0.08, rays: 1.0, mist: 0.1, flare: 0.7, glint: 1.0 },
};

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uVideo;
uniform vec2 uRes, uSun, uMouse;
uniform vec3 uCrop, uShadow, uMid, uHigh, uHaze;
uniform float uBleed, uRadius, uTime, uVidAspect, uGradeMix, uSat, uContrast, uHazeAmt, uRays, uMist, uFlare, uGlint, uAlpha;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; } return v; }

vec2 cardSize() { return vec2(uRes.x, uRes.y - 2.0 * uBleed); }

vec3 video(vec2 uv) {
  vec2 cs = cardSize();
  float span = (cs.y / cs.x) * uVidAspect / uCrop.z;
  float u = (uv.x - 0.5) / uCrop.z + 0.5;
  u = mix(u, 1.0 - u, uCrop.y);
  float v = uCrop.x + sin(uTime * 0.045 + uSun.x * 5.0) * 0.05 + (uv.y - 0.5) * span;
  return texture2D(uVideo, clamp(vec2(u, v), 0.001, 0.999)).rgb;
}

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

vec3 grade(vec3 c) {
  float l = luma(c);
  c = mix(vec3(l), c, uSat);
  c = (c - 0.5) * uContrast + 0.5;
  vec3 g = mix(uShadow, uMid, smoothstep(0.0, 0.55, l));
  g = mix(g, uHigh, smoothstep(0.45, 1.0, l));
  return mix(c, g, uGradeMix);
}

// 해 쪽으로 밝은 구름을 모아 번지게 하는 빛줄기 (screen-space god rays)
float godRays(vec2 uv, vec2 asp) {
  vec2 step = (uSun - uv) / 26.0;
  vec2 p = uv;
  float acc = 0.0, w = 1.0;
  for (int i = 0; i < 26; i++) {
    p += step;
    bool inside = all(greaterThanEqual(p, vec2(0.0))) && all(lessThanEqual(p, vec2(1.0)));
    float l = inside ? smoothstep(0.6, 0.95, luma(video(p))) : 0.55;
    acc += l * w;
    w *= 0.93;
  }
  vec2 d = (uv - uSun) * asp;
  float ang = atan(d.y, d.x);
  float shimmer = 0.65 + 0.35 * noise(vec2(ang * 7.0, uTime * 0.35));
  return acc / 12.0 * shimmer;
}

float dust(vec2 uv, vec2 asp) {
  vec2 p = uv * asp * 16.0 + vec2(uTime * 0.25, uTime * 0.1);
  vec2 i = floor(p), f = fract(p) - 0.5;
  float h = hash(i);
  vec2 o = vec2(hash(i + 3.1), hash(i + 7.7)) - 0.5;
  float r = length(f - o * 0.7);
  float tw = 0.5 + 0.5 * sin(uTime * 1.7 + h * 40.0);
  return step(0.86, h) * smoothstep(0.07, 0.0, r) * tw;
}

void main() {
  vec2 cs = cardSize();
  vec2 pc = gl_FragCoord.xy - vec2(0.0, uBleed);
  vec2 hs = cs * 0.5;
  vec2 q = abs(pc - hs) - (hs - uRadius);
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
  float alpha = clamp(0.5 - sd, 0.0, 1.0) * uAlpha;
  if (alpha <= 0.0) { gl_FragColor = vec4(0.0); return; }

  vec2 uv = pc / cs;
  vec2 asp = vec2(cs.x / cs.y, 1.0);
  vec2 suv = uv + uMouse * vec2(0.012, 0.02);

  vec3 col = grade(video(suv));
  col = mix(col, uHaze, uHazeAmt * (1.0 - uv.y * 0.8));

  // 흐르는 안개 두 겹 (속도가 달라 깊이감)
  float m1 = fbm(uv * asp * vec2(1.4, 2.6) + vec2(uTime * 0.035, uTime * 0.008));
  float m2 = fbm(uv * asp * vec2(2.8, 4.0) + vec2(uTime * 0.07, -uTime * 0.01) + 5.0);
  float mist = smoothstep(0.42, 0.85, m1 * 0.6 + m2 * 0.5) * (1.1 - uv.y * 0.7) * uMist;
  col = mix(col, mix(uHaze, uHigh, 0.6), mist * 0.4);

  float d = length((uv - uSun) * asp);
  vec3 sunCol = mix(uHigh, vec3(1.0, 0.86, 0.6), 0.5);
  col += sunCol * exp(-d * 2.4) * 0.35;
  col += sunCol * godRays(suv, asp) * 0.3 * uRays;

  // 렌즈 플레어: 해 → 가운데를 지나는 선 위의 옅은 원들
  vec2 axis = vec2(0.5) - uSun;
  for (int k = 1; k <= 3; k++) {
    float t = float(k) * 0.55;
    vec2 gp = uSun + axis * t * 1.6;
    float r = 0.05 + 0.04 * float(k);
    float g = smoothstep(r, r * 0.35, length((uv - gp) * asp));
    col += mix(vec3(1.0, 0.75, 0.45), vec3(0.6, 0.8, 1.0), float(k) / 3.0) * g * 0.07 * uFlare;
  }

  // 할레이션: 밝은 부분 주변이 따뜻하게 번지는 필름 느낌
  float bloom = 0.0;
  for (int k = 0; k < 8; k++) {
    float a = float(k) * 0.785;
    vec2 o = vec2(cos(a), sin(a)) / asp;
    bloom += smoothstep(0.7, 1.0, luma(video(suv + o * 0.025))) + smoothstep(0.7, 1.0, luma(video(suv + o * 0.06)));
  }
  col += mix(sunCol, vec3(1.0, 0.55, 0.35), 0.35) * bloom / 16.0 * 0.35;

  // 반짝임: 밝은 물결·구름 위에서만 강하게
  float bright = smoothstep(0.62, 0.95, luma(video(suv)));
  col += sunCol * dust(uv, asp) * (bright * uGlint * 1.6 + 0.12) * (0.5 + exp(-d * 1.5));

  // 글자 자리(왼쪽·오른쪽)만 살짝 눌러 읽기 좋게, 가장자리 비네팅, 필름 그레인
  col *= 1.0 - 0.07 * (smoothstep(0.42, 0.0, uv.x) + smoothstep(0.7, 1.0, uv.x));
  col *= 1.0 - 0.14 * smoothstep(0.3, 0.0, uv.y); // 아래쪽 작은 글자 자리
  col *= mix(0.93, 1.0, smoothstep(0.95, 0.35, length((uv - 0.5) * vec2(1.0, 0.85))));
  col += (hash(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5) * 0.035;

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), alpha);
}`;

// 카드마다 영상 하나. 화면에 보일 때만 재생해요(setPlaying).
function makeVideo(src) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const v = Object.assign(document.createElement('video'), {
    src: new URL(src, import.meta.url).href, muted: true, loop: true, playsInline: true, crossOrigin: 'anonymous', preload: 'none', // 카드가 화면 근처에 오면 그때 받아요
  });
  const state = { ready: false };
  v.addEventListener('loadeddata', () => {
    if (still) v.currentTime = 2;
    state.ready = true;
  }, { once: true });
  const tex = new THREE.VideoTexture(v);
  tex.colorSpace = THREE.NoColorSpace; // sRGB 값을 그대로 받아 그대로 내보내요
  state.tex = tex;
  state.setPlaying = (on) => {
    if (on && v.preload === 'none') { v.preload = 'auto'; v.load(); }
    if (still) return;
    if (on) v.play().catch(() => {}); // 자동재생이 막혀도 첫 프레임은 보여요
    else v.pause();
  };
  return state;
}

export function makeSky(skyName) {
  const s = SKIES[skyName];
  const vid = makeVideo(s.src);
  const tex = vid.tex;
  const uniforms = {
    uVideo: { value: tex }, uRes: { value: new THREE.Vector2(1, 1) }, uBleed: { value: 0 }, uRadius: { value: 0 },
    uTime: { value: 0 }, uVidAspect: { value: 864 / 552 }, uAlpha: { value: 0 },
    uMouse: { value: new THREE.Vector2() }, uSun: { value: new THREE.Vector2(...s.sun) },
    uCrop: { value: new THREE.Vector3(...s.crop) },
    uShadow: { value: hex(s.shadow) }, uMid: { value: hex(s.mid) }, uHigh: { value: hex(s.high) }, uHaze: { value: hex(s.haze) },
    uGradeMix: { value: s.gradeMix }, uSat: { value: s.sat }, uContrast: { value: s.contrast }, uHazeAmt: { value: s.hazeAmt },
    uRays: { value: s.rays }, uMist: { value: s.mist }, uFlare: { value: s.flare }, uGlint: { value: s.glint },
  };
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, transparent: true, depthTest: false, depthWrite: false }),
  );
  const scene = new THREE.Scene();
  scene.add(mesh);
  return {
    scene,
    camera: new THREE.Camera(),
    setPlaying: vid.setPlaying,
    // 매 프레임: 크기(px), 시간, 마우스
    update({ width, height, bleed, radius, time, mouse }) {
      uniforms.uRes.value.set(width, height);
      uniforms.uBleed.value = bleed;
      uniforms.uRadius.value = radius;
      uniforms.uTime.value = time;
      uniforms.uMouse.value.copy(mouse);
      if (vid.ready) uniforms.uAlpha.value = Math.min(1, uniforms.uAlpha.value + 0.03);
    },
  };
}
