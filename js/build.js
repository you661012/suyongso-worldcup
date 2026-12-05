// 3D 물건을 만들 때 여러 파일이 같이 쓰는 작은 도구: 색, 재질, 도형 붙이기, 캔버스 무늬.
import * as THREE from "three";

export const RED = 0xd3261f, NEON = 0xd7f23a, STEEL = 0x8d949b, IRON = 0x1d1f23, YELLOW = 0xf2c230;
export const lam = (color, flat = false) => new THREE.MeshLambertMaterial({ color, flatShading: flat });
export const glow = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1 });

// 도형 하나를 만들어 부모에 붙인다
export function add(parent, geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
// 묶음 하나를 만들어 자리에 놓는다
export function place(scene, x, z, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z); g.rotation.y = ry;
  scene.add(g);
  return g;
}

// 캔버스에 그림을 그려 무늬로 쓴다. 글꼴이 늦게 불러와지면 한 번 더 그린다.
export function paint(w, h, draw) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const redraw = () => { draw(cv.getContext("2d"), w, h); tex.needsUpdate = true; };
  redraw();
  document.fonts?.load('40px "Black Han Sans"').then(redraw, () => {});
  return tex;
}
