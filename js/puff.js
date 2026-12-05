// 오려 낸 사진(배경이 투명한 PNG)을 풍선처럼 부풀려 입체로 만든다.
// 사진 가장자리에서 안쪽으로 들어갈수록 두껍게 해서 앞판과 뒤판을 맞붙인다. 모습은 사진 그대로인데 옆에서 보면 두께가 있다.
import * as THREE from "three";

// 사진을 격자 크기로 줄여서 어느 칸이 사람(불투명)인지 읽는다.
function readMask(image, gw, gh) {
  const cv = document.createElement("canvas");
  cv.width = gw; cv.height = gh;
  const c = cv.getContext("2d", { willReadFrequently: true });
  c.drawImage(image, 0, 0, gw, gh);
  const alpha = c.getImageData(0, 0, gw, gh).data;
  return Uint8Array.from({ length: gw * gh }, (_, i) => (alpha[i * 4 + 3] > 128 ? 1 : 0));
}

// 사람 칸이 가장자리에서 얼마나 안쪽인지 재서, 안쪽일수록 두껍게 만든다. 칸마다의 두께(0~thick)를 돌려준다.
function depthOf(mask, gw, gh, thick, round) {
  const d = Float32Array.from(mask, (m) => (m ? 1e9 : 0)); // 가장 가까운 빈 칸까지의 거리
  const at = (x, y) => (x < 0 || y < 0 || x >= gw || y >= gh ? 0 : d[y * gw + x]);
  // 왼쪽 위에서 한 번, 오른쪽 아래에서 한 번 훑으면 모든 칸의 거리가 구해진다
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    d[y * gw + x] = Math.min(d[y * gw + x], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.4, at(x + 1, y - 1) + 1.4);
  }
  for (let y = gh - 1; y >= 0; y--) for (let x = gw - 1; x >= 0; x--) {
    d[y * gw + x] = Math.min(d[y * gw + x], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.4, at(x - 1, y + 1) + 1.4);
  }
  // 거리를 둥근 단면(원호)으로 바꾼다
  return d.map((v) => { const k = 1 - Math.min(1, v / round); return thick * Math.sqrt(1 - k * k); });
}

// 사진의 가장자리 색을 바깥으로 번지게 한 그림을 만든다.
// 앞판과 뒤판이 만나는 이음매가 투명하게 뚫리지 않고 옷 색으로 메워진다.
function bleed(image) {
  const canvas = () => { const cv = document.createElement("canvas"); cv.width = image.width; cv.height = image.height; return cv; };
  const ring = (r, a) => [Math.round(Math.cos((a * Math.PI) / 4) * r), Math.round(Math.sin((a * Math.PI) / 4) * r)];
  // 1) 가장자리 3픽셀을 깎아 낸다 (배경이 묻은 테두리를 없앤다): 여덟 방향으로 밀어 본 것과 모두 겹치는 곳만 남긴다
  const core = canvas(), c1 = core.getContext("2d");
  c1.drawImage(image, 0, 0);
  c1.globalCompositeOperation = "destination-in";
  for (let a = 0; a < 8; a++) c1.drawImage(image, ...ring(3, a));
  // 2) 깎은 그림의 색을 바깥으로 번지게 한다: 이미 그려진 곳은 두고 빈 곳에만 그린다
  const out = canvas(), c2 = out.getContext("2d");
  c2.drawImage(core, 0, 0);
  c2.globalCompositeOperation = "destination-over";
  for (let r = 2; r <= 16; r += 2) for (let a = 0; a < 8; a++) c2.drawImage(core, ...ring(r, a));
  const tex = new THREE.CanvasTexture(out);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// src: 배경이 투명한 사진 / gw, gh: 부풀릴 때 쓰는 격자 점 수(가로×세로)
// thick: 가장 두꺼운 곳의 한쪽 두께(가로 크기에 대한 비율) / round: 가장자리에서 이만큼(칸) 들어가면 최대 두께가 된다
// 돌려주는 group은 가로 1 × 세로 1 크기라서, 쓰는 쪽에서 scale로 실제 크기를 정한다. mat의 색으로 밝기를 바꿀 수 있다.
export function makePuffed(src, { gw, gh, thick = 0.1, round = 13 }) {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const img = new Image();
  img.onload = () => {
    mat.map = bleed(img); mat.needsUpdate = true;
    const mask = readMask(img, gw, gh), depth = depthOf(mask, gw, gh, thick, round);
    // 사람이 걸친 삼각형만 남긴다 (사진 바깥의 빈 삼각형은 버린다). 가장자리 삼각형이 앞뒤를 이어 붙여 빈틈이 없다.
    const base = new THREE.PlaneGeometry(1, 1, gw - 1, gh - 1), all = base.index.array, keep = [];
    for (let i = 0; i < all.length; i += 3) {
      if (mask[all[i]] || mask[all[i + 1]] || mask[all[i + 2]]) keep.push(all[i], all[i + 1], all[i + 2]);
    }
    // 앞판은 앞으로, 뒤판은 뒤로 부풀려서 맞붙인다
    for (const side of [1, -1]) {
      const geo = base.clone();
      geo.setIndex(keep);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setZ(i, side * depth[i]);
      geo.computeVertexNormals();
      group.add(new THREE.Mesh(geo, mat));
    }
  };
  img.src = src;
  return { group, mat };
}
