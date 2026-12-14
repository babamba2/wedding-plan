// 모바일 청첩장 만들기. 화면 미리보기와 배포용 HTML 파일이 같은 코드를 쓴다.
// 개인정보는 여기에 적지 않는다. 모든 값은 입력받아 넘겨받는다.
(function (root) {
  "use strict";

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const THEMES = [["candy", "파스텔"], ["letter", "편지"], ["journal", "포토 저널"],
    ["celine", "숲속 초대장"], ["editorial", "매거진"], ["party", "밤의 파티"], ["usagi", "버터 노트"]];
  const GREETING = "서로 다른 길을 걸어온 두 사람이\n이제 같은 길을 함께 걸으려 합니다.\n귀한 걸음으로 축복해 주세요.";
  const DAYS = ["일", "월", "화", "수", "목", "금", "토"];

  const CSS = `
.inv{--bg:#fff;--ink:#0c1937;--sub:#5d657a;--accent:#d93a7c;--panel:#ffe9f5;--on:#fff;--title:inherit;
  background:var(--bg);color:var(--ink);text-align:center;line-height:1.75;word-break:keep-all;overflow:hidden;font-size:15px;
  font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,sans-serif}
.inv.letter{--bg:#f0ebe2;--ink:#210c02;--sub:#6d5b4f;--accent:#c42121;--panel:#fbf8f2;--title:"AppleMyungjo","Nanum Myeongjo","Noto Serif KR",serif}
.inv.journal{--bg:#f0f0f0;--ink:#303030;--sub:#6b6b6b;--accent:#303030;--panel:#fff;--title:"Nanum Myeongjo","AppleMyungjo","Noto Serif KR",serif}
.inv.celine{--bg:#f3ece0;--ink:#173b22;--sub:#4f6a55;--accent:#173b22;--panel:#e9e0cf;--title:inherit}
.inv.editorial{--bg:#fff;--ink:#111;--sub:#6b6b6b;--accent:#111;--panel:#f5f3ef;--title:"Nanum Myeongjo","AppleMyungjo","Noto Serif KR",serif}
.inv.party{--bg:#1d1338;--ink:#f6efff;--sub:#c9b9ec;--accent:#ff9bd2;--panel:rgba(255,255,255,.08);--on:#1d1338;
  background:radial-gradient(circle at 12% 8%,#ff9bd2 0 3px,transparent 4px),radial-gradient(circle at 82% 14%,#ffd36b 0 3px,transparent 4px),
  radial-gradient(circle at 64% 4%,#8fd3ff 0 2px,transparent 3px),radial-gradient(circle at 30% 22%,#b8f28c 0 2px,transparent 3px),linear-gradient(#1d1338,#3a1f5c)}
.inv.usagi{--bg:#fffaf0;--ink:#4a2e21;--sub:#7a5f4f;--accent:#c4412c;--panel:#ffe7a6;--title:Jua,"Apple SD Gothic Neo",sans-serif;
  background:#fffaf0 radial-gradient(#f0dfc0 1.4px,transparent 1.6px) 0 0/20px 20px}
.inv *{box-sizing:border-box}
.inv p{margin:0}
.inv section{padding:44px 24px}
.inv h2{font:800 13px/1.4 inherit;color:var(--accent);margin:0 0 18px}
.inv .cover{padding:36px 0 40px}
.inv .cover img{display:block;width:100%;aspect-ratio:3/4;object-fit:cover}
.inv .ph{display:flex;align-items:center;justify-content:center;aspect-ratio:3/4;background:var(--panel);color:var(--sub);font-size:13px}
.inv.candy .cover{padding:18px 18px 40px}.inv.candy .cover img,.inv.candy .ph{border-radius:36px}
.inv.letter .cover{padding:28px 28px 40px}.inv.letter .cover img,.inv.letter .ph{border-radius:999px 999px 6px 6px}
.inv.journal .cover{padding:0 0 40px;border-bottom:1px solid var(--ink)}
.inv.celine section{text-align:left;padding:40px 28px}.inv.celine .cover{padding:28px 28px 36px}
.inv.celine .cover img,.inv.celine .ph{border-radius:20px}.inv.celine .names{font-weight:600;font-size:32px;letter-spacing:-.02em}
.inv.celine .btns,.inv.celine .cal{justify-content:flex-start;margin-left:0}.inv.celine .panel{margin:0 16px;border-radius:24px}
.inv.editorial .cover{position:relative;padding:0}.inv.editorial .cover img,.inv.editorial .ph{aspect-ratio:3/4.4}
.inv.editorial .title{position:absolute;left:0;right:0;bottom:0;padding:90px 20px 26px;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.55))}
.inv.editorial .title .when{color:rgba(255,255,255,.88)}.inv.editorial .names{font-weight:400;font-size:40px;margin:0 0 6px}
.inv.editorial .names i{color:#fff;font-style:italic}.inv.editorial h2{font-family:var(--title);font-size:22px;font-weight:400;color:var(--ink)}
.inv.editorial .panel{border-top:1px solid #e5e5e5;border-bottom:1px solid #e5e5e5}
.inv.party .cover{padding:22px 22px 40px}.inv.party .cover img,.inv.party .ph{border-radius:28px;box-shadow:0 0 0 3px #ff9bd2,0 18px 40px -10px rgba(255,155,210,.6)}
.inv.party .names{font-size:34px;letter-spacing:-.03em}.inv.party .panel{margin:0 14px;border-radius:28px}
.inv.party a.btn,.inv.party button{background:#ff9bd2;color:#1d1338}.inv.party details{background:rgba(255,255,255,.1)}
.inv.usagi .cover{padding:20px 18px 36px}.inv.usagi .cover img,.inv.usagi .ph{border-radius:26px;border:3px solid #4a2e21;box-shadow:0 5px 0 #4a2e21}
.inv.usagi .panel{margin:0 14px;border-radius:24px;border:2px solid #4a2e21;box-shadow:0 4px 0 #4a2e21}
.inv.usagi .names{font-weight:400;font-size:34px}.inv.usagi h2{font-family:var(--title);font-weight:400;font-size:17px}
.inv .names{font-family:var(--title);font-size:30px;font-weight:800;margin:26px 0 8px;line-height:1.3}
.inv .names i{font-style:normal;color:var(--accent);margin:0 8px;font-size:22px}
.inv.journal .names{font-weight:400;font-size:34px}
.inv .when{color:var(--sub)}
.inv .greeting{font-family:var(--title);white-space:pre-line;font-size:16px}
.inv .parents{margin-top:28px;font-size:15px}
.inv .parents span{color:var(--sub);margin:0 4px}
.inv .panel{background:var(--panel)}
.inv.candy .panel{margin:0 14px;border-radius:32px}
.inv.journal .panel{border-top:1px solid var(--ink);border-bottom:1px solid var(--ink)}
.inv .cal{display:grid;grid-template-columns:repeat(7,1fr);gap:4px 0;max-width:300px;margin:0 auto 18px;font-size:13px;font-variant-numeric:tabular-nums}
.inv .cal b{font-weight:700;color:var(--sub);font-size:11px}
.inv .cal span{display:flex;align-items:center;justify-content:center;width:32px;height:32px;margin:0 auto;border-radius:50%}
.inv .cal .on{background:var(--accent);color:var(--on);font-weight:800}
.inv .count b{color:var(--accent)}
.inv .gallery{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:0 14px 30px}
.inv .gallery img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px}
.inv.journal .gallery img{border-radius:0}
.inv .place{font-size:18px;font-weight:800;font-family:var(--title)}
.inv .info{color:var(--sub);white-space:pre-line;font-size:14px;margin-top:10px}
.inv .btns{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:18px}
.inv a.btn,.inv button{font:inherit;font-size:13px;font-weight:700;min-height:40px;display:inline-flex;align-items:center;border:0;border-radius:99px;
  padding:6px 18px;background:var(--ink);color:var(--bg);text-decoration:none;cursor:pointer}
.inv details{max-width:320px;margin:0 auto 10px;background:var(--bg);border-radius:18px;padding:12px 16px;text-align:left}
.inv summary{cursor:pointer;font-weight:800;min-height:28px}
.inv .acc{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;font-size:14px}
.inv footer{padding:30px 24px 40px;color:var(--sub);font-size:13px}
`;

  const isIso = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v);
  const toDate = (iso) => new Date(`${iso}T00:00:00`);

  function when(d) {
    if (!isIso(d.date)) return "예식일을 넣어 주세요";
    const t = toDate(d.date);
    let time = "";
    if (/^\d{2}:\d{2}$/.test(d.time || "")) {
      const h = Number(d.time.slice(0, 2));
      const m = Number(d.time.slice(3));
      time = ` ${h < 12 ? "오전" : "오후"} ${h % 12 || 12}시${m ? ` ${m}분` : ""}`;
    }
    return `${t.getFullYear()}년 ${t.getMonth() + 1}월 ${t.getDate()}일 ${DAYS[t.getDay()]}요일${time}`;
  }

  function calendar(iso) {
    if (!isIso(iso)) return "";
    const t = toDate(iso);
    const first = new Date(t.getFullYear(), t.getMonth(), 1).getDay();
    const length = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
    const cells = [...DAYS.map((x) => `<b>${x}</b>`), ...Array.from({ length: first }, () => "<span></span>"),
      ...Array.from({ length }, (_, i) => `<span class="${i + 1 === t.getDate() ? "on" : ""}">${i + 1}</span>`)];
    return `<div class="cal">${cells.join("")}</div>`;
  }

  const countText = (iso, today = new Date()) => {
    if (!isIso(iso)) return "";
    const from = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const n = Math.round((toDate(iso) - from) / 86400000);
    return n > 0 ? `예식까지 ${n}일` : n === 0 ? "오늘 결혼합니다" : "함께해 주셔서 고맙습니다";
  };

  const tel = (v) => String(v || "").replace(/[^0-9+]/g, "");
  const link = (v) => (/^https:\/\//i.test(v || "") ? v : "");

  // "관계 | 은행 계좌번호 | 예금주" 를 한 줄에 하나씩
  function accounts(title, text) {
    const rows = String(text || "").split("\n").map((l) => l.trim()).filter(Boolean);
    if (!rows.length) return "";
    return `<details><summary>${esc(title)}</summary>${rows.map((line) => {
      const parts = line.split("|").map((x) => x.trim()).filter(Boolean);
      const number = parts.length > 1 ? parts[1] : parts[0];
      return `<div class="acc"><span>${parts.map(esc).join("<br>")}</span><button type="button" data-copy="${esc(number)}">복사</button></div>`;
    }).join("")}</details>`;
  }

  function parents(father, mother, role, name) {
    const names = [father, mother].filter(Boolean).map(esc).join(" · ");
    return names ? `<p>${names}<span>의 ${role}</span> <b>${esc(name)}</b></p>` : "";
  }

  function body(d, photos = []) {
    const theme = THEMES.some(([k]) => k === d.theme) ? d.theme : "candy";
    const [cover, ...rest] = photos.filter((p) => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p));
    const groom = d.groom || "신랑";
    const bride = d.bride || "신부";
    const map = d.address || d.venueName;
    const account = accounts("신랑측 계좌", d.accountsGroom) + accounts("신부측 계좌", d.accountsBride);
    const calls = [[groom, tel(d.phoneGroom)], [bride, tel(d.phoneBride)]].filter(([, n]) => n);
    const family = parents(d.groomFather, d.groomMother, "아들", groom) + parents(d.brideFather, d.brideMother, "딸", bride);
    return `<div class="inv ${theme}">
      <section class="cover">${cover ? `<img src="${cover}" alt="${esc(groom)}와 ${esc(bride)}">` : '<div class="ph">대표 사진 자리</div>'}
        <div class="title"><p class="names">${esc(groom)}<i>♥</i>${esc(bride)}</p>
        <p class="when">${esc(when(d))}</p><p class="when">${esc([d.venueName, d.hall].filter(Boolean).join(" "))}</p></div></section>
      <section><h2>초대합니다</h2><p class="greeting">${esc(d.greeting || GREETING)}</p>${family ? `<div class="parents">${family}</div>` : ""}
        ${calls.length ? `<div class="btns">${calls.map(([n, p]) => `<a class="btn" href="tel:${p}">${esc(n)}에게 전화</a>`).join("")}</div>` : ""}</section>
      ${isIso(d.date) ? `<section class="panel"><h2>${esc(when(d))}</h2>${calendar(d.date)}<p class="count" data-date="${esc(d.date)}"><b>${countText(d.date)}</b></p></section>` : ""}
      ${rest.length ? `<section style="padding-bottom:18px"><h2>우리의 순간</h2></section><div class="gallery">${rest.map((p) => `<img src="${p}" alt="">`).join("")}</div>` : ""}
      <section><h2>오시는 길</h2><p class="place">${esc(d.venueName || "예식장 이름")}</p><p>${esc(d.hall)}</p><p class="info">${esc(d.address)}</p>
        ${d.transit ? `<p class="info">${esc(d.transit)}</p>` : ""}${d.parking ? `<p class="info">${esc(d.parking)}</p>` : ""}
        ${map ? `<div class="btns"><a class="btn" target="_blank" rel="noopener noreferrer" href="https://map.naver.com/p/search/${encodeURIComponent(map)}">네이버 지도</a>
          <a class="btn" target="_blank" rel="noopener noreferrer" href="https://map.kakao.com/link/search/${encodeURIComponent(map)}">카카오맵</a></div>` : ""}</section>
      ${link(d.rsvp) ? `<section class="panel"><h2>참석 여부</h2><p>식사 준비를 위해 알려 주세요.</p><div class="btns"><a class="btn" target="_blank" rel="noopener noreferrer" href="${esc(d.rsvp)}">참석 여부 알리기</a></div></section>` : ""}
      ${account ? `<section class="panel"><h2>마음 전하실 곳</h2>${account}</section>` : ""}
      <footer>${esc(groom)} · ${esc(bride)}</footer>
    </div>`;
  }

  // 혼자서도 열리는 배포용 파일
  const page = (d, photos) => {
    const title = esc(`${d.groom || "신랑"} ♥ ${d.bride || "신부"} 결혼합니다`);
    return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><meta name="format-detection" content="telephone=no">
<title>${title}</title><meta property="og:title" content="${title}"><meta property="og:description" content="${esc(when(d))}">
<style>body{margin:0;background:#ddd}.wrap{max-width:430px;margin:0 auto}${CSS}</style></head>
<body><div class="wrap">${body(d, photos)}</div>
<script>
document.addEventListener("click", function (e) {
  var b = e.target.closest("[data-copy]");
  if (!b) return;
  var done = function () { b.textContent = "복사됨"; };
  var fail = function () { prompt("길게 눌러 복사하세요", b.getAttribute("data-copy")); };
  if (navigator.clipboard) navigator.clipboard.writeText(b.getAttribute("data-copy")).then(done, fail); else fail();
});
var c = document.querySelector(".count");
if (c) {
  var t = new Date(), n = Math.round((new Date(c.getAttribute("data-date") + "T00:00:00") - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 86400000);
  c.firstChild.textContent = n > 0 ? "예식까지 " + n + "일" : n === 0 ? "오늘 결혼합니다" : "함께해 주셔서 고맙습니다";
}
</script></body></html>`;
  };

  const api = { THEMES, GREETING, CSS, body, page, countText };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Invite = api;
})(typeof window !== "undefined" ? window : globalThis);
