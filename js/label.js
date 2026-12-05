// 3D 공간에 떠 있는 글자 표지 (닉네임, 방 이름). 캔버스에 글자를 그려서 항상 카메라를 보는 판으로 만든다.
import * as THREE from "three";

const FONT = '56px "Black Han Sans", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

// height: 표지 세로 크기(미터). 돌려주는 sprite에 setText(글자)가 붙어 있다.
export function makeLabel(text, { height = 0.42, color = "#f5ecd7", bg = "rgba(20,12,6,0.72)" } = {}) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
  sprite.setText = (t) => {
    const cv = document.createElement("canvas"), c = cv.getContext("2d");
    c.font = FONT;
    cv.width = Math.ceil(c.measureText(t).width) + 56;
    cv.height = 88;
    c.font = FONT; // 캔버스 크기를 바꾸면 글꼴 설정이 초기화된다
    c.fillStyle = bg;
    c.beginPath(); c.roundRect(0, 0, cv.width, cv.height, 28); c.fill();
    c.fillStyle = color; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(t, cv.width / 2, cv.height / 2 + 4); // fillText는 글자를 그대로 그린다 (<b> 같은 것도 글자로)
    sprite.material.map?.dispose();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    sprite.material.map = tex;
    sprite.material.needsUpdate = true;
    sprite.scale.set((height * cv.width) / cv.height, height, 1);
  };
  sprite.setText(text);
  return sprite;
}
