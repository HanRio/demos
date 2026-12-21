// 두 페이지(three.html, sculta.html)가 같이 쓰는 화면 + 3D 무대.
// 다른 건 캔을 만드는 방법(makeCan) 하나뿐이라 비교가 공정해요.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeSky } from './sky.js?v=4';

export const FLAVORS = [
  { id: 'citrus', name: 'Green Tangerine', ko: '청귤 에이드', desc: '아침 공기처럼 새콤한 첫 모금.',
    time: '08:00 AM', temp: 22, hi: 24, lo: 17, sky: 'morning', label: '#c9e86b', ink: '#1f4d2b', accent: '#ff9f1c' },
  { id: 'peach', name: 'Peach Soda', ko: '복숭아 소다', desc: '한낮의 햇볕을 닮은 달큰한 탄산.',
    time: '12:30 PM', temp: 31, hi: 33, lo: 25, sky: 'noon', label: '#ffb3a7', ink: '#8a1c3b', accent: '#ffe066' },
  { id: 'omija', name: 'Omija Sparkling', ko: '오미자 스파클링', desc: '다섯 가지 맛이 톡 터지는 오후.',
    time: '03:00 PM', temp: 28, hi: 30, lo: 22, sky: 'afternoon', label: '#e63946', ink: '#fff3e6', accent: '#ffd6a5' },
  { id: 'barley', name: 'Barley Cold Brew', ko: '보리 콜드브루', desc: '노을 질 무렵의 고소한 한 잔.',
    time: '06:40 PM', temp: 24, hi: 27, lo: 19, sky: 'sunset', label: '#f1e3c6', ink: '#5a3714', accent: '#d98e32' },
];

// 캔 라벨: 1024x512 캔버스를 몸통에 한 바퀴 감아요. 같은 그림을 두 번 그려 어느 쪽에서 봐도 보이게.
export function makeLabelTexture(f) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = f.label; g.fillRect(0, 0, 1024, 512);
  for (const ox of [0, 512]) {
    g.save(); g.translate(ox, 0);
    g.fillStyle = f.accent;
    g.beginPath(); g.arc(256, 150, 62, 0, Math.PI * 2); g.fill();
    g.fillStyle = f.ink; g.textAlign = 'center';
    g.font = '700 30px "Space Grotesk", sans-serif';
    g.fillText('S O R A', 256, 62);
    const words = f.name.toUpperCase().split(' ');
    g.font = '800 64px "Space Grotesk", sans-serif';
    const lines = words.length > 2 ? [words[0], words.slice(1).join(' ')] : words;
    lines.forEach((w, i) => g.fillText(w, 256, 290 + i * 70, 470));
    g.font = '600 22px "Space Grotesk", sans-serif';
    g.fillText('SPARKLING · 355ml', 256, 462);
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

// 차가운 캔에 맺힌 물방울: 노멀맵(볼록한 모양) + 러프니스맵(물방울만 반들반들)을 캔버스로 한 번 만들어요.
let wet = null;
function wetMaps() {
  if (wet) return wet;
  const W = 1024, H = 512;
  const n = new Uint8ClampedArray(W * H * 4);
  const r = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    n.set([128, 128, 255, 255], i * 4);
    r.set([255, 255, 255, 255], i * 4);
  }
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const drop = (cx, cy, rad, stretch = 1) => {
    const ry = rad * stretch;
    for (let dy = -Math.ceil(ry); dy <= ry; dy++) {
      const y = Math.round(cy + dy);
      if (y < 0 || y >= H) continue;
      for (let dx = -Math.ceil(rad); dx <= rad; dx++) {
        const ux = dx / rad, uy = dy / ry, d = ux * ux + uy * uy;
        if (d > 1) continue;
        const i = (y * W + ((Math.round(cx + dx) % W) + W) % W) * 4;
        n.set([ux * 127 + 128, uy * 127 + 128, Math.sqrt(1 - d) * 255], i); // 행이 커질수록 위(v↑)
        r.set([30, 30, 30], i);
      }
    }
  };
  for (let k = 0; k < 750; k++) drop(rnd() * W, rnd() * H, 0.8 + rnd() * 1.6);          // 잔 물방울
  for (let k = 0; k < 110; k++) drop(rnd() * W, rnd() * H, 2.5 + rnd() * 3.5, 1.15 + rnd() * 0.3); // 큰 물방울
  for (let k = 0; k < 9; k++) {                                                           // 흘러내린 자국
    const x = rnd() * W; const y = H * (0.5 + rnd() * 0.5); const len = 40 + rnd() * 120;
    for (let t = 0; t < len; t += 3) drop(x + Math.sin(t * 0.05) * 2, y - t, 1.6 - t / len);
    drop(x, y - len, 4, 1.3);
  }
  const tex = (data) => {
    const t = new THREE.DataTexture(data, W, H);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true;
    return t;
  };
  wet = { normal: tex(n), rough: tex(r) };
  return wet;
}

export const labelMaterial = (tex) => new THREE.MeshPhysicalMaterial({
  map: tex, metalness: 0, roughness: 0.62, clearcoat: 0.2, clearcoatRoughness: 0.4, envMapIntensity: 0.6,
  normalMap: wetMaps().normal, normalScale: new THREE.Vector2(1.2, 1.2), roughnessMap: wetMaps().rough,
});

// withDrops: UV가 있는 몸체(three.js 캔)만 물방울을 얹어요. Sculta 금속 부품은 UV가 없어서 매끈하게.
export const aluMaterial = ({ withDrops = true } = {}) => new THREE.MeshPhysicalMaterial({
  color: 0xd9dbdf, metalness: 1, roughness: 0.3, clearcoat: 0.2,
  ...(withDrops && { normalMap: wetMaps().normal, normalScale: new THREE.Vector2(0.8, 0.8), roughnessMap: wetMaps().rough }),
});

function card(f, i) {
  return `
  <article class="card sky-${f.sky}" style="--i:${i}" data-id="${f.id}">
    <div class="info">
      <h2>${f.name}</h2>
      <p class="ko">${f.ko}</p>
      <p class="desc">${f.desc}</p>
      <p class="time">${f.time}</p>
    </div>
    <div class="stage" aria-label="${f.ko} 캔과 ${f.time} 하늘"></div>
    <div class="temp">
      <b data-temp="${f.temp}">0°</b>
      <span>H: ${f.hi}° &nbsp;L: ${f.lo}°</span>
    </div>
  </article>`;
}

function countUp(el) {
  const to = Number(el.dataset.temp);
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / 1100);
    el.textContent = Math.round(to * (1 - (1 - k) ** 3)) + '°';
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}


// 사진처럼: 왼쪽 위 창가의 따뜻한 햇빛 + 오른쪽 뒤 은은한 테두리빛
export function addCanLights(scene) {
  const key = new THREE.DirectionalLight(0xfff0d8, 2.2);
  key.position.set(-3, 4, 3);
  const rim = new THREE.DirectionalLight(0xdfe8ff, 1.1);
  rim.position.set(3, 1, -2.5);
  scene.add(key, rim);
}

function makeStage(host, skyName) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.autoClear = false;
  const sky = makeSky(skyName);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); // 큰 카드라 셰이더 부담을 줄여요
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  addCanLights(scene);

  const pivot = new THREE.Group();
  pivot.rotation.z = -0.12;
  scene.add(pivot);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 10);
  camera.position.set(0, 0.18, 2.4); // 캔이 카드 높이의 약 85%를 채우는 거리
  camera.lookAt(0, 0, 0);

  const stage = { renderer, scene, camera, pivot, sky, host, visible: true, radius: 0 };
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = host; // 등장 애니메이션의 scale 영향 없이
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.z = width / height < 2.2 ? 2.9 : 2.4; // 폰처럼 좁은 카드에선 캔을 조금 작게, 글자와 안 겹치게
    camera.updateProjectionMatrix();
    stage.radius = parseFloat(getComputedStyle(host.parentElement).borderRadius) || 0;
  };
  new ResizeObserver(resize).observe(host);
  resize();
  return stage;
}

// 어떤 방법으로 만든 캔이든 높이 1, 가운데 정렬로 맞춰 갈아 끼워요.
function setCan(stage, can) {
  stage.pivot.clear();
  const box = new THREE.Box3().setFromObject(can);
  const size = box.getSize(new THREE.Vector3());
  can.position.sub(box.getCenter(new THREE.Vector3()));
  const fit = new THREE.Group();
  fit.add(can);
  fit.scale.setScalar(1 / size.y);
  stage.pivot.add(fit);
}

// cans: { 이름: async () => (라벨 텍스처) => 캔 }  — 버튼(data-can)으로 바꿔요.
export async function start({ cans }) {
  await document.fonts.load('800 64px "Space Grotesk"').catch(() => {});
  const list = document.querySelector('#cards');
  list.innerHTML = FLAVORS.map(card).join('');

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('in');
      countUp(e.target.querySelector('[data-temp]'));
      io.unobserve(e.target);
    }
  }, { threshold: 0.4 });
  list.querySelectorAll('.card').forEach((el) => io.observe(el));

  const stages = FLAVORS.map((f) => makeStage(list.querySelector(`[data-id="${f.id}"] .stage`), f.sky));
  const labels = FLAVORS.map(makeLabelTexture);
  const buttons = document.querySelectorAll('[data-can]');
  const useCan = async (name) => {
    const make = await cans[name]();
    stages.forEach((s, i) => setCan(s, make(labels[i])));
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.can === name)));
  };
  buttons.forEach((b) => b.addEventListener('click', () => useCan(b.dataset.can)));
  await useCan('three');

  // 화면 밖 카드는 그리지 않아요.
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const st = stages.find((s) => s.host === e.target);
      st.visible = e.isIntersecting;
      st.sky.setPlaying(e.isIntersecting);
    }
  }, { rootMargin: '300px 0px' });
  stages.forEach((s) => seen.observe(s.host));

  const target = new THREE.Vector2();
  const mouse = new THREE.Vector2();
  addEventListener('pointermove', (e) => target.set(e.clientX / innerWidth - 0.5, 0.5 - e.clientY / innerHeight));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const size = new THREE.Vector2();
  const tick = (t) => {
    mouse.lerp(target, 0.05);
    stages.forEach((s, i) => {
      if (!s.visible) return;
      if (!still) {
        s.pivot.rotation.y = t * 0.0006 + i * 1.3 + mouse.x * 1.2;
      }
      const dpr = s.renderer.getPixelRatio();
      s.renderer.getDrawingBufferSize(size);
      s.sky.update({ width: size.x, height: size.y, bleed: 0, radius: s.radius * dpr,
        time: still ? 0 : t / 1000, mouse });
      s.renderer.clear();
      s.renderer.render(s.sky.scene, s.sky.camera);
      s.renderer.render(s.scene, s.camera);
    });
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
