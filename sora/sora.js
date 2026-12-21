// SORA 화보 페이지: 라인업 사진 · 마키 · 3D 캔(첫 화면 1개, 마무리 4개) · 날씨 카드(../weather-can 재사용)
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { start, FLAVORS, makeLabelTexture, addCanLights } from '../weather-can/app.js?v=4';
import { threeCan, loadScultaCan } from '../weather-can/cans.js?v=4';

const NOTES = {
  citrus: { ing: 'Jeju green tangerine · Lime · Sea salt', text: '덜 익은 청귤의 쌉싸름한 향을 아침 바다처럼 맑게 담았어요. 첫 모금이 가장 상쾌해요.' },
  peach: { ing: 'White peach · Elderflower', text: '한여름 복숭아를 통째로 베어 문 듯한 단맛. 탄산은 부드럽게, 향은 진하게.' },
  omija: { ing: 'Omija berry · Hibiscus', text: '달고, 시고, 쓰고, 맵고, 짠 다섯 가지 맛이 오후의 구름처럼 겹겹이 퍼져요.' },
  barley: { ing: 'Roasted barley · Cacao nib', text: '볶은 보리를 차갑게 우려 고소하게. 노을 질 무렵 천천히 마시는 한 잔.' },
};
const DETAILS = ['d-drops', 'd-citrus', 'd-ice', 'd-omija', 'd-barley', 'd-peach'];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ── 라인업 · 마키 · 첫 화면 칩 ─────────────────────────────
document.querySelector('.rows').innerHTML = FLAVORS.map((f, i) => `
  <article class="row reveal" style="--c:${f.label}; --c-ink:${f.ink}" data-tint="${f.label}">
    <figure><img src="img/${f.id}.jpg" width="864" height="1092" alt="${esc(f.ko)} 캔 제품 사진" loading="lazy"></figure>
    <div class="row-copy">
      <p class="num">0${i + 1}</p>
      <h3>${esc(f.name)}</h3>
      <p class="ko">${esc(f.ko)}</p>
      <p class="notes">${esc(NOTES[f.id].ing)}</p>
      <p class="desc">${esc(NOTES[f.id].text)}</p>
      <p class="pair"><span>Best at</span> ${f.time} · ${f.temp}°</p>
    </div>
  </article>`).join('');

const tiles = DETAILS.map((d) => `<img src="img/${d}.jpg" width="360" height="360" alt="">`).join('');
document.querySelector('.marquee .track').innerHTML = tiles + tiles; // 두 번 이어 붙여 끊김 없이 흘러가요

const chips = document.querySelector('.chips');
chips.innerHTML = FLAVORS.map((f, i) =>
  `<button type="button" style="--c:${f.label}" data-i="${i}" aria-pressed="${i === 0}">${esc(f.ko)}</button>`).join('');

// ── 스크롤 등장 · 배경 물들이기 ──────────────────────────────
const reveal = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target); }
}, { threshold: 0.2 });
document.querySelectorAll('.reveal').forEach((el) => reveal.observe(el));

const tint = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) document.body.style.setProperty('--tint', e.target.dataset.tint);
}, { rootMargin: '-45% 0px -45% 0px' });
document.querySelectorAll('[data-tint]').forEach((el) => tint.observe(el));
new IntersectionObserver(([e]) => { if (e.isIntersecting) document.body.style.removeProperty('--tint'); },
  { rootMargin: '-45% 0px -45% 0px' }).observe(document.querySelector('.hero'));

// ── 3D 무대 (첫 화면, 마무리) ───────────────────────────────
// 트래버틴 받침: 캔과 같은 3D 장면에 있어야 캔이 정확히 올라서 보여요.
function stoneTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#e6dac7'; g.fillRect(0, 0, 512, 256);
  let seed = 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 70; i++) { // 가로로 흐르는 결
    g.strokeStyle = `rgba(150,120,80,${0.04 + rnd() * 0.08})`;
    g.lineWidth = 1 + rnd() * 3;
    const y = rnd() * 256;
    g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + rnd() * 8 - 4, 340, y + rnd() * 8 - 4, 512, y + rnd() * 6 - 3); g.stroke();
  }
  for (let i = 0; i < 260; i++) { // 작은 구멍
    g.fillStyle = `rgba(120,95,60,${0.08 + rnd() * 0.15})`;
    g.beginPath(); g.ellipse(rnd() * 512, rnd() * 256, 1 + rnd() * 4, 0.6 + rnd() * 1.5, 0, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function contactShadow() { // 캔 바닥 아래 부드러운 그림자
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(50,35,15,.55)'); grd.addColorStop(1, 'rgba(50,35,15,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
}

function makeView(host, slots) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  addCanLights(scene);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 30);
  // 캔 바닥(y=-0.5)이 받침 윗면에 닿고, 기울여도 바닥을 축으로 흔들려요.
  const groups = slots.map((x) => {
    const g = new THREE.Group();
    g.position.set(x, -0.5, 0);
    scene.add(g);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.5), contactShadow());
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(x, -0.498, 0.02);
    scene.add(shadow);
    return g;
  });
  const span = Math.max(...slots) - Math.min(...slots) + 0.8; // 캔 줄 전체 폭
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(span + 0.5, 0.55, 1.1),
    new THREE.MeshStandardMaterial({ map: stoneTexture(), color: 0xcdbb9e, roughness: 0.92, envMapIntensity: 0.5 }),
  );
  base.position.y = -0.5 - 0.275;
  scene.add(base);
  const view = { renderer, scene, camera, groups, visible: true };
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const tan = Math.tan(THREE.MathUtils.degToRad(14));
    const fitH = 1.5 / (2 * tan);                         // 캔(1) + 받침 윗부분 + 여백
    const fitW = (span + 0.7) / (2 * tan * camera.aspect); // 받침까지 폭에 맞춤
    const d = Math.max(fitH, fitW);
    camera.position.set(0, 0.35, d);
    camera.lookAt(0, -0.17, 0);
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(host);
  resize();
  new IntersectionObserver(([e]) => { view.visible = e.isIntersecting; }).observe(host);
  return view;
}

function fit(can) {
  const box = new THREE.Box3().setFromObject(can);
  const size = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  can.position.set(-c.x, -box.min.y, -c.z); // 바닥을 y=0에
  const g = new THREE.Group();
  g.add(can);
  g.scale.setScalar(1 / size.y);
  return g;
}

await document.fonts.load('800 64px "Space Grotesk"').catch(() => {});
const labels = FLAVORS.map(makeLabelTexture);
const hero = makeView(document.querySelector('.hero-can'), [0]);
const finale = makeView(document.querySelector('.finale-cans'), [-1.65, -0.55, 0.55, 1.65]);
const makers = { three: async () => threeCan, sculta: loadScultaCan };
let make = threeCan;
let heroIndex = 0;

// 갈아 끼울 때 이전 캔의 GPU 자원을 풀어요(라벨·물방울 텍스처는 계속 같이 써서 두고).
function swap(group, can) {
  group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  group.clear();
  group.add(fit(can));
}
const placeHero = () => swap(hero.groups[0], make(labels[heroIndex]));
const placeFinale = () => finale.groups.forEach((g, i) => swap(g, make(labels[i])));
placeHero();
placeFinale();

document.querySelectorAll('[data-can]').forEach((b) => b.addEventListener('click', async () => {
  make = await makers[b.dataset.can]();
  placeHero();
  placeFinale();
}));

// 칩을 누르거나 4.5초마다 맛이 바뀌고, 바뀔 때 캔이 한 바퀴 휙 돌아요.
let spin = 0;
let auto = !still;
const pick = (i) => {
  heroIndex = i;
  spin = 0.32;
  placeHero();
  chips.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.i) === i)));
};
chips.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  auto = false;
  pick(Number(b.dataset.i));
});
setInterval(() => { if (auto && hero.visible) pick((heroIndex + 1) % FLAVORS.length); }, 4500);

const target = new THREE.Vector2();
const mouse = new THREE.Vector2();
addEventListener('pointermove', (e) => target.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5));
let heroRot = -Math.PI / 2;
const tick = (t) => {
  mouse.lerp(target, 0.06);
  spin *= 0.94;
  if (!still) heroRot += 0.004 + spin;
  if (hero.visible) {
    const g = hero.groups[0];
    g.rotation.set(mouse.y * 0.06, heroRot + mouse.x * 0.8, -mouse.x * 0.05);
    hero.renderer.render(hero.scene, hero.camera);
  }
  if (finale.visible) {
    finale.groups.forEach((g, i) => {
      g.rotation.y = -Math.PI / 2 + (still ? 0 : Math.sin(t * 0.0006 + i * 0.9) * 0.6) + mouse.x * 0.9;
    });
    finale.renderer.render(finale.scene, finale.camera);
  }
  requestAnimationFrame(tick);
};
requestAnimationFrame(tick);

// ── 오늘의 하늘: 기존 날씨 카드 그대로 ─────────────────────────
start({ cans: makers });
