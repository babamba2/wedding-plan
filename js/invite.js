// 모바일 청첩장 만들기. 화면 미리보기와 배포용 HTML 파일이 같은 코드를 쓴다.
// 개인정보는 여기에 적지 않는다. 모든 값은 입력받아 넘겨받는다.
(function (root) {
  "use strict";

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const THEMES = [["candy", "파스텔"], ["letter", "편지"], ["journal", "포토 저널"],
    ["celine", "숲속 초대장"], ["editorial", "매거진"], ["party", "밤의 파티"], ["usagi", "버터 노트"],
    ["plum", "딥 퍼플"], ["tangerine", "오렌지 포스터"], ["ticket", "탑승권"], ["retro", "레트로 하트"],
    ["polaroid", "폴라로이드"], ["numeral", "세로 날짜"], ["aster", "미니멀 화이트"], ["doodle", "손글씨 낙서"]];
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
.inv .kicker,.inv .bigdate,.inv .stub{display:none}
.inv .photo{position:relative}
.inv .kicker span+span::before{content:" · "}.inv.ticket .kicker span+span::before{content:none}
.inv.retro .kicker span,.inv.polaroid .kicker span{display:none}
.inv.retro .kicker::before{content:"저희,\\A결혼합니다!";white-space:pre}.inv.polaroid .kicker::before{content:"save the date"}
/* 딥 퍼플: 회색 종이 위 흑백 사진, 아래는 짙은 보라 */
.inv.plum{--bg:#e9e9e5;--ink:#2a1630;--sub:#6e6273;--accent:#3d1e45;--panel:#3d1e45;--title:"Nanum Myeongjo","AppleMyungjo","Noto Serif KR",serif}
.inv.plum .cover{padding:40px 0 36px}.inv.plum .kicker{display:block;font-size:10px;letter-spacing:.3em;color:var(--sub);margin-bottom:18px}
.inv.plum .photo{width:58%;margin:0 auto}.inv.plum .cover img,.inv.plum .ph{filter:grayscale(1);aspect-ratio:4/5}
.inv.plum .names{font-style:italic;font-weight:400;font-size:30px}
.inv.plum .cover+section,.inv.plum .panel{background:#3d1e45;color:#efe7f2}.inv.plum .cover+section h2,.inv.plum .panel h2{color:#d8bfe6}
.inv.plum .cover+section span,.inv.plum .panel .cal b{color:#bba8c4}.inv.plum .panel .cal .on{background:#efe7f2;color:#3d1e45}
.inv.plum .panel .count b{color:#fff}.inv.plum .panel details{background:#4d2a57}
/* 오렌지 포스터: 큰 대문자 이름을 세로로 쌓고 흑백 사진 */
.inv.tangerine{--bg:#f6f1ea;--ink:#1a1a1a;--sub:#5a4a40;--accent:#ff5a1f;--panel:#ff5a1f;--title:"Nanum Myeongjo","AppleMyungjo","Noto Serif KR",serif}
.inv.tangerine .cover{display:flex;flex-direction:column;background:#ff5a1f;padding:34px 0 0}
.inv.tangerine .title{order:0;padding:0 20px 28px}.inv.tangerine .photo{order:1}
.inv.tangerine .cover img,.inv.tangerine .ph{filter:grayscale(1) contrast(1.05);aspect-ratio:4/3.6}
.inv.tangerine .names{display:flex;flex-direction:column;font-weight:400;font-size:46px;line-height:1.05;margin:0 0 16px}
.inv.tangerine .names i{font-size:0;margin:6px 0}.inv.tangerine .names i::after{content:"&";font-size:24px;color:#1a1a1a}
.inv.tangerine .when{color:#1a1a1a}.inv.tangerine .panel .cal .on{background:#1a1a1a}.inv.tangerine .panel h2,.inv.tangerine .panel .count b{color:#1a1a1a}
/* 탑승권: 남색 바탕에 절취선 있는 티켓 */
.inv.ticket{--bg:#13233f;--ink:#f4efe6;--sub:#aab4c8;--accent:#e8c98a;--panel:rgba(255,255,255,.06);--on:#13233f;--title:"Nanum Myeongjo","AppleMyungjo","Noto Serif KR",serif}
.inv.ticket .cover{margin:24px 18px 8px;padding:22px 18px 20px;background:#f4efe6;color:#13233f;border-radius:16px;
  -webkit-mask:radial-gradient(circle 13px at 0 74%,#0000 97%,#000) left/51% 100% no-repeat,radial-gradient(circle 13px at 100% 74%,#0000 97%,#000) right/51% 100% no-repeat;
  mask:radial-gradient(circle 13px at 0 74%,#0000 97%,#000) left/51% 100% no-repeat,radial-gradient(circle 13px at 100% 74%,#0000 97%,#000) right/51% 100% no-repeat}
.inv.ticket .kicker{display:flex;justify-content:space-between;font-size:10px;letter-spacing:.25em;font-weight:800;margin-bottom:14px}
.inv.ticket .cover img,.inv.ticket .ph{border-radius:10px;aspect-ratio:4/3}.inv.ticket .names{font-weight:400;font-size:28px;margin-top:18px}
.inv.ticket .names i{color:#c0392b}.inv.ticket .title .when{color:#4b5770}
.inv.ticket .stub{display:grid;grid-template-columns:1fr 1fr 1.4fr;gap:6px;margin-top:22px;padding-top:18px;border-top:2px dashed #b9b2a5;text-align:left;font-size:13px;font-weight:700}
.inv.ticket .stub small{display:block;font-size:9px;letter-spacing:.2em;color:#7b8396;font-weight:800}
.inv.ticket .panel{margin:0 18px;border-radius:16px}
/* 레트로 하트: 크림 종이, 빨간 세리프, 물결 테두리 사진 */
.inv.retro{--bg:#fdf3e4;--ink:#3a2420;--sub:#7d5a50;--accent:#c23b3b;--panel:#f8e5cf;--title:"Nanum Myeongjo","AppleMyungjo","Noto Serif KR",serif}
.inv.retro .cover{padding:34px 34px 40px}.inv.retro .kicker{display:block;font:800 34px/1.15 var(--title);color:#c23b3b;margin-bottom:26px;letter-spacing:-.02em}
.inv.retro .cover img,.inv.retro .ph{border-radius:46% 54% 42% 58%/52% 44% 56% 48%;box-shadow:0 0 0 7px #fdf3e4,0 0 0 10px #c23b3b}
.inv.retro .names{font-size:24px;color:#c23b3b}.inv.retro .names i{color:#3a2420}
.inv.retro .panel{margin:0 16px;border-radius:12px;border:2px solid #c23b3b}
/* 폴라로이드: 테이프로 붙인 기울어진 흑백 사진 */
.inv.polaroid{--bg:#f2efe9;--ink:#2b2b2b;--sub:#6d6a64;--accent:#2b2b2b;--panel:#fff;--title:"Nanum Myeongjo","AppleMyungjo","Noto Serif KR",serif}
.inv.polaroid .cover{padding:30px 34px 40px}.inv.polaroid .kicker{display:block;font:italic 400 30px/1.2 Georgia,serif;margin-bottom:22px}
.inv.polaroid .photo{background:#fff;padding:12px 12px 46px;transform:rotate(-2.5deg);box-shadow:0 10px 24px -8px rgba(0,0,0,.35)}
.inv.polaroid .photo::before{content:"";position:absolute;z-index:1;top:-12px;left:50%;width:90px;height:26px;margin-left:-45px;background:rgba(230,222,200,.85);transform:rotate(3deg)}
.inv.polaroid .cover img,.inv.polaroid .ph{filter:grayscale(1);aspect-ratio:1}
.inv.polaroid .names{font-style:italic;font-weight:400;font-size:28px;margin-top:30px}
.inv.polaroid .title::after{content:"♥";display:block;margin:12px auto 0;width:140px;border-top:1px solid var(--ink);line-height:0;font-size:12px}
.inv.polaroid .panel{margin:0 20px;box-shadow:0 6px 18px -10px rgba(0,0,0,.4)}
/* 세로 날짜: 커다란 가는 숫자 세 줄과 세로선 */
.inv.numeral{--bg:#fafaf8;--ink:#2f4a36;--sub:#6c7a70;--accent:#4c7a57;--panel:#eef2ec;--title:"Nanum Myeongjo","AppleMyungjo","Noto Serif KR",serif}
.inv.numeral .cover{padding:40px 28px;text-align:left}
.inv.numeral .bigdate{display:grid;grid-template-columns:auto 1fr;align-items:center;margin:0 0 30px 18px;padding-left:22px;border-left:1px solid var(--ink)}
.inv.numeral .bigdate b{grid-column:1;font:300 76px/.98 var(--title);color:var(--accent)}
.inv.numeral .bigdate span{grid-column:2;grid-row:1/4;writing-mode:vertical-rl;font-size:11px;letter-spacing:.4em;margin-left:14px}
.inv.numeral .photo{margin-left:40px}.inv.numeral .cover img,.inv.numeral .ph{aspect-ratio:4/5}
.inv.numeral .title{text-align:right}.inv.numeral .names{font-style:italic;font-weight:400;font-size:32px}
/* 미니멀 화이트: 작은 사진과 넉넉한 여백 */
.inv.aster{--bg:#efebe4;--ink:#222;--sub:#5f5b55;--accent:#222;--panel:#f7f4ef;--title:"Nanum Myeongjo","AppleMyungjo","Noto Serif KR",serif}
.inv.aster .cover{padding:64px 0 56px}.inv.aster .kicker{display:block;font-size:10px;letter-spacing:.35em;margin-bottom:22px}
.inv.aster .photo{width:46%;margin:0 auto}.inv.aster .cover img,.inv.aster .ph{aspect-ratio:3/4.2}
.inv.aster .names{font-weight:400;font-size:26px;margin-top:22px}.inv.aster .names i{color:var(--ink);font-size:16px}
.inv.aster .title::before{content:"";display:block;width:110px;margin:22px auto 0;border-top:1px solid #bdb6ab}
.inv.aster .when{font-size:12px;letter-spacing:.12em}.inv.aster h2{letter-spacing:.3em;font-size:11px}
/* 손글씨 낙서: 흑백 사진 위로 분홍 이름과 낙서 */
.inv.doodle{--bg:#f1f1ef;--ink:#1c1c1c;--sub:#555;--accent:#ff4f8b;--panel:#fff;--title:inherit}
.inv.doodle .cover{padding:22px 18px 36px}.inv.doodle .cover img,.inv.doodle .ph{filter:grayscale(1);aspect-ratio:3/4}
.inv.doodle .photo::before,.inv.doodle .photo::after{content:"";position:absolute;z-index:1;width:54px;height:54px;background:no-repeat center/contain}
.inv.doodle .photo::before{top:14px;right:12px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40' fill='none' stroke='%23ff4f8b' stroke-width='2.4' stroke-linecap='round'%3E%3Cpath d='M20 4l4 11 12 1-9 8 3 12-10-7-10 7 3-12-9-8 12-1z'/%3E%3C/svg%3E")}
.inv.doodle .photo::after{top:38%;left:10px;width:46px;height:46px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40' fill='none' stroke='%23ff4f8b' stroke-width='2.4' stroke-linecap='round'%3E%3Cpath d='M20 34C8 25 3 18 6 11c3-6 11-6 14 1 3-7 11-7 14-1 3 7-2 14-14 23z'/%3E%3C/svg%3E")}
.inv.doodle .title{position:relative;z-index:2;margin-top:-58px}
.inv.doodle .names{font-size:44px;font-weight:900;font-style:italic;color:#ff4f8b;letter-spacing:-.04em;line-height:1.05;-webkit-text-stroke:1px #ff4f8b;transform:rotate(-4deg)}
.inv.doodle .names i{color:#1c1c1c}.inv.doodle h2{font-style:italic;font-size:18px}
.inv.doodle .panel{margin:0 14px;border-radius:4px;border:2px solid #1c1c1c}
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

  const safe = (photos) => photos.filter((p) => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p));
  const themeOf = (d) => (THEMES.some(([k]) => k === d.theme) ? d.theme : "candy");

  // 첫 화면. 디자인 고르기 미리보기도 이것을 그대로 쓴다.
  function cover(d, photo) {
    const groom = d.groom || "신랑";
    const bride = d.bride || "신부";
    const place = [d.venueName, d.hall].filter(Boolean).join(" ");
    const date = isIso(d.date) ? d.date.split("-") : null;
    return `<section class="cover"><p class="kicker"><span>WEDDING DAY</span>${date ? `<span>${date.join(".")}</span>` : ""}</p>
        ${date ? `<div class="bigdate"><b>${date[2]}</b><b>${date[1]}</b><b>${date[0].slice(2)}</b><span>SAVE THE DATE</span></div>` : ""}
        <div class="photo">${photo ? `<img src="${photo}" alt="${esc(groom)}와 ${esc(bride)}">` : '<div class="ph">대표 사진 자리</div>'}</div>
        <div class="title"><p class="names">${esc(groom)}<i>♥</i>${esc(bride)}</p>
        <p class="when">${esc(when(d))}</p><p class="when">${esc(place)}</p></div>
        ${date ? `<div class="stub"><p><small>DATE</small>${date[1]}.${date[2]}</p><p><small>TIME</small>${esc(/^\d{2}:\d{2}$/.test(d.time || "") ? d.time : "-")}</p><p><small>PLACE</small>${esc(d.venueName || "-")}</p></div>` : ""}</section>`;
  }

  const thumb = (d, photo) => `<div class="inv ${themeOf(d)}">${cover(d, safe(photo ? [photo] : [])[0])}</div>`;

  function body(d, photos = []) {
    const theme = themeOf(d);
    const [first, ...rest] = safe(photos);
    const groom = d.groom || "신랑";
    const bride = d.bride || "신부";
    const map = d.address || d.venueName;
    const account = accounts("신랑측 계좌", d.accountsGroom) + accounts("신부측 계좌", d.accountsBride);
    const calls = [[groom, tel(d.phoneGroom)], [bride, tel(d.phoneBride)]].filter(([, n]) => n);
    const family = parents(d.groomFather, d.groomMother, "아들", groom) + parents(d.brideFather, d.brideMother, "딸", bride);
    return `<div class="inv ${theme}">
      ${cover(d, first)}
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

  const api = { THEMES, GREETING, CSS, body, page, thumb, countText };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Invite = api;
})(typeof window !== "undefined" ? window : globalThis);
