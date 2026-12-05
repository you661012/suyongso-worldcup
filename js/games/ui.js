// 게임 화면을 만들 때 같이 쓰는 작은 도구.

// 태그 하나를 만든다. h("div", { class: "a" }, "글자", 다른요소)
// 글자는 항상 글자 그대로 들어간다 (닉네임에 <b>가 있어도 태그로 바뀌지 않는다).
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") el.className = v;
    else if (k === "onTap") el.addEventListener("click", v);
    else el.setAttribute(k, v);
  }
  el.append(...kids.filter((k) => k != null));
  return el;
}
