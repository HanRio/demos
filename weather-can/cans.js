// 캔을 만드는 두 가지 방법. 페이지 아래 버튼으로 바꿔 볼 수 있어요.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { labelMaterial, aluMaterial } from './app.js?v=4';

// three.js만으로 만든 캔: 원기둥 몸통(라벨) + 회전체(Lathe) 위·아래 + 따개. 단위 m, Y가 위.
const R = 0.033;
const v = (r, y) => new THREE.Vector2(r, y);
const BOTTOM = [v(0, .0035), v(.024, 0), v(.027, 0), v(.0315, .004), v(R, .011)];
const SHOULDER = [v(R, .104), v(.0325, .108), v(.0275, .1175), v(.0272, .1215), v(.0262, .122), v(.025, .1195), v(0, .1195)];

export function threeCan(tex) {
  const can = new THREE.Group();
  const alu = aluMaterial();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, .093, 96, 1, true), labelMaterial(tex));
  body.position.y = .011 + .093 / 2;
  can.add(body);
  can.add(new THREE.Mesh(new THREE.LatheGeometry(BOTTOM, 96), alu));
  can.add(new THREE.Mesh(new THREE.LatheGeometry(SHOULDER, 96), alu));
  const tab = new THREE.Mesh(new THREE.BoxGeometry(.011, .0008, .022), alu);
  tab.position.set(0, .1202, -.0055);
  can.add(tab);
  return can;
}

// can.sculta → can.glb (Sculta CLI). 몸통 부품엔 UV가 없어서 원통 좌표로 UV를 붙여요.
function cylinderUV(geo) {
  const g = geo.toNonIndexed();
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const us = [0, 1, 2].map((k) => Math.atan2(p.getX(i + k), p.getZ(i + k)) / (2 * Math.PI) + .5);
    const wrap = Math.max(...us) - Math.min(...us) > .5; // 이음매를 가로지르는 삼각형
    us.forEach((u, k) => {
      uv[(i + k) * 2] = wrap && u < .5 ? u + 1 : u;
      uv[(i + k) * 2 + 1] = (p.getY(i + k) - min.y) / (max.y - min.y);
    });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// 처음 Sculta로 바꿀 때 한 번만 불러와요.
let loaded = null;
export async function loadScultaCan() {
  loaded ??= new GLTFLoader().loadAsync(new URL('./can.json', import.meta.url).href).then((gltf) => ({
    gltf, bodyGeo: cylinderUV(gltf.scene.getObjectByName('body').geometry),
  }));
  const { gltf, bodyGeo } = await loaded;
  return (tex) => {
    const can = gltf.scene.clone(true);
    const alu = aluMaterial({ withDrops: false });
    can.traverse((o) => {
      if (!o.isMesh) return;
      if (o.name === 'body') { o.geometry = bodyGeo; o.material = labelMaterial(tex); }
      else o.material = alu;
    });
    return can;
  };
}
