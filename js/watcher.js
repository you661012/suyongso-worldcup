// 술래 덤벨맨: 오려 낸 사진을 풍선처럼 부풀려 만든 입체. 사진 그대로인데 두께가 있어서 돌려 보면 옆과 뒤가 보인다.
// 평소엔 낮게 떠서 천천히 돌고, 구호를 외칠 땐 등을 돌리고, 돌아볼 땐 벌떡 떠올라 이쪽을 본다.
import * as THREE from "three";

const SRC = "img/watcher.png";       // 흰 배경을 투명하게 만든 사진 (780×500)
const GW = 235, GH = 151;            // 부풀릴 때 쓰는 격자 점 수 (가로×세로)
const WIDTH = 3.6;                   // 방 안에서의 가로 크기(미터)
const THICK = 0.1;                   // 가장 두꺼운 곳의 한쪽 두께 (가로 크기에 대한 비율)
const ROUND = 13;                    // 가장자리에서 이만큼(칸) 들어가면 최대 두께가 된다

// 사진을 격자 크기로 줄여서 어느 칸이 사람(불투명)인지 읽는다.
function readMask(image) {
  const cv = document.createElement("canvas");
  cv.width = GW; cv.height = GH;
  const c = cv.getContext("2d", { willReadFrequently: true });
  c.drawImage(image, 0, 0, GW, GH);
  const alpha = c.getImageData(0, 0, GW, GH).data;
  return Uint8Array.from({ length: GW * GH }, (_, i) => (alpha[i * 4 + 3] > 128 ? 1 : 0));
}

// 사람 칸이 가장자리에서 얼마나 안쪽인지 재서, 안쪽일수록 두껍게 만든다. 칸마다의 두께(0~THICK)를 돌려준다.
function puff(mask) {
  const d = Float32Array.from(mask, (m) => (m ? 1e9 : 0)); // 가장 가까운 빈 칸까지의 거리
  const at = (x, y) => (x < 0 || y < 0 || x >= GW || y >= GH ? 0 : d[y * GW + x]);
  // 왼쪽 위에서 한 번, 오른쪽 아래에서 한 번 훑으면 모든 칸의 거리가 구해진다
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    d[y * GW + x] = Math.min(d[y * GW + x], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.4, at(x + 1, y - 1) + 1.4);
  }
  for (let y = GH - 1; y >= 0; y--) for (let x = GW - 1; x >= 0; x--) {
    d[y * GW + x] = Math.min(d[y * GW + x], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.4, at(x - 1, y + 1) + 1.4);
  }
  // 거리를 둥근 단면(원호)으로 바꾼다
  return d.map((v) => { const k = 1 - Math.min(1, v / ROUND); return THICK * Math.sqrt(1 - k * k); });
}

// 사진의 가장자리 색을 바깥으로 번지게 한 그림을 만든다.
// 앞판과 뒤판이 만나는 이음매가 투명하게 뚫리지 않고 옷 색으로 메워진다.
function bleed(image) {
  const canvas = () => { const cv = document.createElement("canvas"); cv.width = image.width; cv.height = image.height; return cv; };
  const ring = (r, a) => [Math.round(Math.cos((a * Math.PI) / 4) * r), Math.round(Math.sin((a * Math.PI) / 4) * r)];
  // 1) 가장자리 3픽셀을 깎아 낸다 (흰 배경이 묻은 테두리를 없앤다): 여덟 방향으로 밀어 본 것과 모두 겹치는 곳만 남긴다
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

// 각도 a를 b 쪽으로 가까운 방향으로 조금 돌린다
const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export function makeWatcher() {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const img = new Image();
  img.onload = () => {
    mat.map = bleed(img); mat.needsUpdate = true;
    const mask = readMask(img), depth = puff(mask);
    // 사람이 걸친 삼각형만 남긴다 (사진 바깥의 빈 삼각형은 버린다). 가장자리 삼각형이 앞뒤를 이어 붙여 빈틈이 없다.
    const base = new THREE.PlaneGeometry(1, 1, GW - 1, GH - 1), all = base.index.array, keep = [];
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
  img.src = SRC;
  group.scale.set(WIDTH, (WIDTH * 500) / 780, WIDTH);

  let y = 1.2, size = 1, bright = 0.9, yaw = 0;
  return {
    group,
    // watching — true: 돌아본다 / false: 등을 돌린다 / null: 평소
    update(dt, watching, t) {
      const look = watching === true, k = Math.min(1, dt * 9);
      y += ((look ? 2.6 : 1.2) - y) * k;
      size += ((look ? 1.35 : 1) - size) * k;
      bright += ((look ? 1.25 : watching === false ? 0.45 : 0.9) - bright) * k;
      if (watching === null) yaw += dt * 0.7;                       // 평소엔 천천히 돈다
      else yaw = turnTo(yaw, watching ? 0 : Math.PI, k);            // 정면 / 뒤돌기
      group.position.y = y + (look ? Math.sin(t * 45) * 0.04 : Math.sin(t * 2) * 0.06);
      group.rotation.y = yaw;
      group.rotation.z = look ? Math.sin(t * 38) * 0.03 : 0;        // 노려볼 땐 부들부들
      group.scale.set(WIDTH * size, ((WIDTH * 500) / 780) * size, WIDTH * size);
      mat.color.setScalar(bright);
    },
  };
}
