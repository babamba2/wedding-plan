// 구글 지도 연결. API 키 없이 쓰는 공개 링크·임베드 주소만 만든다.
(function (root) {
  "use strict";

  const enc = encodeURIComponent;
  const clean = (v) => String(v ?? "").trim();
  // 한 줄에 한 곳. 빈 줄은 건너뛰고 구글이 받는 경유지 수(목적지 포함 10곳)까지만 쓴다.
  const stops = (text) => String(text ?? "").split("\n").map(clean).filter(Boolean).slice(0, 10);

  const search = (q) => (clean(q) ? `https://www.google.com/maps/search/?api=1&query=${enc(clean(q))}` : "");
  const directions = (q) => (clean(q) ? `https://www.google.com/maps/dir/?api=1&destination=${enc(clean(q))}` : "");

  function route(list) {
    if (list.length < 2) return search(list[0] || "");
    const mid = list.slice(1, -1);
    return `https://www.google.com/maps/dir/?api=1&origin=${enc(list[0])}&destination=${enc(list[list.length - 1])}`
      + (mid.length ? `&waypoints=${enc(mid.join("|"))}` : "");
  }

  const embed = (q, zoom = 12) => (clean(q) ? `https://maps.google.com/maps?q=${enc(clean(q))}&z=${zoom}&hl=ko&output=embed` : "");

  function embedRoute(list) {
    if (list.length < 2) return embed(list[0] || "", 14);
    return `https://maps.google.com/maps?saddr=${enc(list[0])}&daddr=${list.slice(1).map(enc).join("+to:")}&hl=ko&output=embed`;
  }

  const api = { stops, search, directions, route, embed, embedRoute };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Maps = api;
})(typeof window !== "undefined" ? window : globalThis);
