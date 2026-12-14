(function () {
  "use strict";

  const DATA_KEY = "wedding-plan:data";
  const LOCAL_KEY = "wedding-plan:local"; // 이 기기에만 남는 설정 (토큰 포함)
  const { TASKS, PHASE_DAYS, QUESTIONS, BUDGET, VENDOR_TYPES, GUIDES, ROLES, TIMELINE, TRIP_TASKS, PACK, HIDDEN } = window.Content;

  const main = document.getElementById("main");
  const syncBadge = document.getElementById("sync");

  const readJson = (key) => {
    try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
  };
  const local = readJson(LOCAL_KEY);
  const saveLocal = () => localStorage.setItem(LOCAL_KEY, JSON.stringify(local));
  const store = Store.createStore(readJson(DATA_KEY), (d) => localStorage.setItem(DATA_KEY, JSON.stringify(d)));

  // ---------- 공통 ----------
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const num = (v) => Number(v) || 0;
  const won = (v) => `${v.toLocaleString("ko-KR", { maximumFractionDigits: 1 })}만원`;
  const newId = () => `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const meta = (field, fallback = "") => store.get("meta", "main", field, fallback);
  const groom = () => meta("groom") || "신랑";
  const bride = () => meta("bride") || "신부";

  const toDate = (iso) => new Date(`${iso}T00:00:00`);
  const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const isIso = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v);
  const daysBetween = (from, to) => Math.round((toDate(to) - toDate(from)) / 86400000);

  // 오늘부터 예식까지 남은 날
  function dday() {
    const date = meta("date");
    return date ? daysBetween(toIso(new Date()), date) : null;
  }

  // 남은 날을 D-000 모양으로
  const dLabel = (n) => `D${n < 0 ? "+" : "-"}${String(Math.abs(n)).padStart(3, "0")}`;
  const dLabelFor = (iso) => (meta("date") ? dLabel(daysBetween(iso, meta("date"))) : "");

  const addDays = (iso, n) => {
    const d = toDate(iso);
    d.setDate(d.getDate() + n);
    return toIso(d);
  };
  const dueIso = (before) => (meta("date") ? addDays(meta("date"), -before) : "");
  const tripStart = () => (isIso(meta("tripStart")) ? meta("tripStart") : "");

  const shortDate = (iso) => `${Number(iso.slice(5, 7))}.${Number(iso.slice(8))}`;
  const longDate = (iso) => `${iso.slice(0, 4)}.${shortDate(iso)}`;
  const isLate = (t) => !t.done && isIso(t.date) && t.date < toIso(new Date());

  // 입력칸. data-k 가 저장 위치다.
  function input(type, id, field, { kind = "text", placeholder = "", label = "", cls = "" } = {}) {
    const value = store.get(type, id, field);
    const attrs = `data-k="${type}/${id}/${field}" aria-label="${esc(label || placeholder)}" class="${cls}"`;
    if (kind === "area") return `<textarea ${attrs} placeholder="${esc(placeholder)}" rows="3">${esc(value)}</textarea>`;
    if (kind === "check") return `<input type="checkbox" ${attrs} ${value === true ? "checked" : ""}>`;
    const extra = kind === "number" ? 'min="0" step="any" inputmode="decimal"' : "";
    return `<input type="${kind}" ${attrs} ${extra} value="${esc(value)}" placeholder="${esc(placeholder)}">`;
  }

  function select(type, id, field, options, label, fallback) {
    const value = store.get(type, id, field, fallback ?? options[0]);
    return `<select data-k="${type}/${id}/${field}" aria-label="${esc(label)}">${options
      .map((o) => `<option ${o === value ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
  }

  const owners = () => ["함께", groom(), bride()];
  // 이름이 나중에 바뀌어도 담당이 유지되도록 역할 코드로 저장한다.
  const OWNER_CODES = ["both", "groom", "bride"];
  function ownerSelect(id) {
    const value = store.get("task", id, "owner", "both");
    return `<select data-k="task/${id}/owner" aria-label="담당">${OWNER_CODES
      .map((c, i) => `<option value="${c}" ${c === value ? "selected" : ""}>${esc(owners()[i])}</option>`).join("")}</select>`;
  }

  const bar = (pct) => `<div class="bar"><span style="width:${Math.min(100, pct)}%"></span></div>`;
  const delButton = (type, id) => `<button type="button" class="del" data-del="${type}/${id}">삭제</button>`;

  // ---------- 계산 ----------
  function tasks() {
    // 신행 날짜를 넣으면 출발일 기준 할 일이 생기고, 예식 기준의 겹치는 항목은 감춘다.
    const covered = tripStart() ? ["t-b3", "t-c4", "t-f5"] : [];
    const builtIn = [...TASKS, ...(tripStart() ? TRIP_TASKS : [])]
      .filter((t) => !store.get("task", t.id, "_del", false))
      .filter((t) => !covered.includes(t.id) || store.get("task", t.id, "done", false) === true)
      .map((t) => ({ ...t, before: num(store.get("task", t.id, "before", t.before)) }));
    const custom = store.ids("task").filter((id) => store.get("task", id, "custom", false)).map((id) => ({
      id, custom: true, title: store.get("task", id, "title"), act: store.get("task", id, "title"),
      tip: store.get("task", id, "tip"), must: store.get("task", id, "must", false) === true,
      before: num(store.get("task", id, "before", 30)), phase: store.get("task", id, "phase"),
    }));
    // 직접 바꾼 날짜가 있으면 그것, 없으면 예식일에서 계산한 권장일
    return [...builtIn, ...custom]
      .map((t) => ({ ...t, done: store.get("task", t.id, "done", false) === true,
        date: store.get("task", t.id, "date") || (t.trip ? addDays(tripStart(), -t.before) : dueIso(t.before)) }))
      .sort((x, y) => x.date.localeCompare(y.date) || y.before - x.before);
  }

  function budgetRows() {
    const builtIn = [...BUDGET, ...HIDDEN].filter((b) => !store.get("budget", b.id, "_del", false));
    const custom = store.ids("budget").filter((id) => store.get("budget", id, "custom", false))
      .map((id) => ({ id, custom: true, name: store.get("budget", id, "name") }));
    return [...builtIn, ...custom];
  }

  const PAYERS = () => [["groom", groom()], ["bride", bride()], ["joint", "공동 통장"],
    ["groomFam", `${groom()} 부모님`], ["brideFam", `${bride()} 부모님`]];
  const SPLITS = () => [["both", "함께"], ["groom", groom()], ["bride", bride()]];
  const PAY_KINDS = ["계약금", "중도금", "잔금", "일시불", "추가금", "정산"];

  const payments = () => store.ids("pay").map((id) => ({
    id, label: store.get("pay", id, "label"), amount: num(store.get("pay", id, "amount")),
    date: store.get("pay", id, "date"), item: store.get("pay", id, "item"), kind: store.get("pay", id, "kind", "일시불"),
    payer: store.get("pay", id, "payer", "joint"), split: store.get("pay", id, "split", "both"),
    done: store.get("pay", id, "done", false) === true,
  })).sort((a, b) => Number(a.done) - Number(b.done) || String(a.date || "9").localeCompare(String(b.date || "9")));

  const paidFor = (itemId) => payments().filter((p) => p.done && p.kind !== "정산" && p.item === itemId)
    .reduce((sum, p) => sum + p.amount, 0);

  const groomPercent = () => (meta("groomShare") === "" ? 50 : num(meta("groomShare")));

  // 값과 보이는 이름이 다른 선택 상자
  const pick = (key, value, pairs, label) => `<select ${key} aria-label="${esc(label)}">${pairs
    .map(([v, l]) => `<option value="${esc(v)}" ${v === value ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;

  const bookings = () => store.ids("book").map((id) => ({
    id, type: store.get("book", id, "type", "기타"), title: store.get("book", id, "title"),
    date: store.get("book", id, "date"), amount: num(store.get("book", id, "amount")),
    cancel: store.get("book", id, "cancel"), done: store.get("book", id, "status") === "예약 완료",
  }));
  const tripBooked = () => bookings().filter((b) => b.done).reduce((sum, b) => sum + b.amount, 0);
  // 신혼여행 확정 금액을 직접 적지 않았으면 예약 완료한 금액의 합을 쓴다.
  const actualOf = (id) => num(store.get("budget", id, "actual")) || (id === "b-trip" ? tripBooked() : 0);

  const skipped = (id) => store.get("budget", id, "skip", false) === true;
  // 확정 → 내가 적은 예상 → 공개 조사 평균 순으로 쓴다.
  function costOf(row) {
    if (skipped(row.id)) return { value: 0, from: "skip" };
    const actual = actualOf(row.id);
    if (actual) return { value: actual, from: "actual" };
    const estimate = num(store.get("budget", row.id, "estimate"));
    if (estimate) return { value: estimate, from: "estimate" };
    return row.typical ? { value: row.typical, from: "typical" } : { value: 0, from: "none" };
  }

  function budgetTotals() {
    const t = { actual: 0, estimate: 0, typical: 0, unknown: 0, paid: 0, expected: 0, planned: 0, big: 0 };
    for (const r of budgetRows()) {
      const { value, from } = costOf(r);
      if (from === "none") { if (r.hidden) t.unknown += 1; continue; }
      if (from === "skip") continue;
      t[from] += value;
      t.planned += value;
      // 합계는 확정한 금액만 더한다. 예상·보통 금액은 참고로만 따로 센다.
      if (from !== "actual") continue;
      t.expected += value;
      if (r.big) t.big += value;
    }
    t.paid = payments().filter((p) => p.done && p.kind !== "정산").reduce((sum, p) => sum + p.amount, 0);
    t.target = num(meta("budget"));
    return t;
  }

  function guestTotals() {
    const t = { groom: 0, bride: 0, attending: 0, declined: 0, invited: 0, giftGroom: 0, giftBride: 0, thanks: 0 };
    for (const id of store.ids("guest")) {
      const count = num(store.get("guest", id, "count", 1));
      const status = store.get("guest", id, "attend", "미정");
      // 참석하지 않아도 축의금은 보낼 수 있다.
      const gift = num(store.get("guest", id, "gift"));
      t[store.get("guest", id, "side", "groom") === "bride" ? "giftBride" : "giftGroom"] += gift;
      if (gift > 0 && store.get("guest", id, "thanked", false) !== true) t.thanks += 1;
      if (status === "불참") { t.declined += count; continue; }
      t[store.get("guest", id, "side", "groom")] += count;
      if (status === "참석") t.attending += count;
      if (store.get("guest", id, "invited", false) === true) t.invited += count;
    }
    t.total = t.groom + t.bride;
    return t;
  }

  function decisionState(id) {
    const g = String(store.get("decision", id, "groom")).trim();
    const b = String(store.get("decision", id, "bride")).trim();
    if (String(store.get("decision", id, "final")).trim()) return ["done", "합의 완료"];
    if (g && b) return ["talk", "이야기할 차례"];
    if (g || b) return ["wait", `${g ? bride() : groom()} 답 기다리는 중`];
    return ["empty", "아직 안 적음"];
  }

  function decisions() {
    const custom = store.ids("decision").filter((id) => store.get("decision", id, "custom", false))
      .map((id) => ({ id, custom: true, q: store.get("decision", id, "q") }));
    return [...QUESTIONS.filter((q) => !store.get("decision", q.id, "_del", false)), ...custom];
  }

  // 업체 비교에서 "계약" 상태인 웨딩홀
  const venue = () => store.ids("vendor")
    .filter((id) => store.get("vendor", id, "type") === "웨딩홀" && store.get("vendor", id, "status") === "계약")
    .map((id) => store.get("vendor", id, "name"))[0] || "";

  // 날짜별 일정: 예식, 직접 넣은 일정, 업체 방문, 할 일 마감
  function calendarItems() {
    const items = [];
    if (meta("date")) items.push({ uid: "wedding", date: meta("date"), kind: "wedding", time: meta("time"), title: venue() ? `결혼식 · ${venue()}` : "결혼식" });
    for (const id of store.ids("event")) {
      items.push({ uid: id, date: store.get("event", id, "date"), kind: "event", id,
        title: store.get("event", id, "title"), time: store.get("event", id, "time") });
    }
    for (const id of store.ids("vendor")) {
      if (store.get("vendor", id, "status") === "제외") continue;
      items.push({ uid: id, date: store.get("vendor", id, "visit"), kind: "vendor", href: "#vendors",
        title: `${store.get("vendor", id, "type")} · ${store.get("vendor", id, "name")}` });
    }
    const end = meta("tripEnd");
    if (tripStart()) items.push({ uid: "trip-start", date: tripStart(), kind: "trip", href: "#trip", title: "신혼여행 출발", must: true });
    if (isIso(end)) items.push({ uid: "trip-end", date: end, kind: "trip", href: "#trip", title: "신혼여행 귀국" });
    for (const b of bookings()) {
      const name = b.title || b.type;
      items.push({ uid: b.id, date: b.date, kind: "trip", href: "#trip", title: `${b.type} · ${name}` });
      items.push({ uid: `${b.id}-cancel`, date: b.cancel, kind: "trip", href: "#trip", must: true, title: `${name} 무료 취소 마감` });
    }
    for (const p of payments()) {
      items.push({ uid: p.id, id: p.id, date: p.date, kind: "pay", href: "#budget", done: p.done, must: true,
        title: p.kind === "정산" ? `정산 송금 ${won(p.amount)}` : `${p.label} ${p.kind} ${won(p.amount)} 내기` });
    }
    for (const t of tasks()) {
      items.push({ uid: t.id, id: t.id, date: t.date, kind: "task", href: "#checklist",
        title: t.act, note: t.tip, done: t.done, must: t.must });
    }
    const order = ["wedding", "trip", "event", "pay", "vendor", "task"];
    return items.filter((i) => isIso(i.date)).sort((x, y) => x.date.localeCompare(y.date) ||
      order.indexOf(x.kind) - order.indexOf(y.kind) || String(x.time || "").localeCompare(String(y.time || "")));
  }

  const KIND = { wedding: "예식", event: "일정", vendor: "방문", task: "할 일", pay: "결제", trip: "신행" };
  let month = toIso(new Date()).slice(0, 7);
  let picked = toIso(new Date());

  const canBeLate = (i) => i.kind === "task" || i.kind === "pay";
  // 권장일이 지난 할 일은 지난 날짜 대신 오늘에 담아야 알림을 받는다.
  const forPhone = (i) => (canBeLate(i) && isLate(i)
    ? { ...i, date: toIso(new Date()), title: `[서둘러요] ${i.title}` } : i);

  // 캘박 버튼: 구글 캘린더 링크와 휴대폰용 파일
  const calbak = (i) => `<span class="calbak">
    <a href="${esc(Ics.googleUrl(forPhone(i)))}" target="_blank" rel="noopener noreferrer" aria-label="${esc(i.title)} 구글 캘린더에 추가">구글</a>
    <button type="button" data-ics="${esc(i.uid)}" aria-label="${esc(i.title)} 휴대폰 캘린더 파일 받기">캘박</button></span>`;

  const agenda = (i) => `<li class="${i.done ? "done" : ""} ${isLate(i) && canBeLate(i) ? "late" : ""}">
    ${canBeLate(i) ? `<input type="checkbox" data-k="${i.kind}/${i.id}/done" aria-label="${esc(i.title)} 완료" ${i.done ? "checked" : ""}>` : ""}
    <span class="kind ${i.kind}">${i.kind === "task" ? "권장" : KIND[i.kind]}</span>
    <span class="what">${i.must ? '<b class="star">★</b> ' : ""}${i.href ? `<a href="${i.href}">${esc(i.title)}</a>` : esc(i.title)}${i.time ? ` <small>${esc(i.time)}</small>` : ""}</span>
    <small>${longDate(i.date)}${meta("date") ? ` · <b>${dLabelFor(i.date)}</b>` : ""}</small>${calbak(i)}</li>`;

  function download(name, text, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  // 오늘 이후의 끝나지 않은 일정
  const ahead = () => calendarItems().filter((i) => !i.done && i.date >= toIso(new Date()));
  // 캘박할 것: 위 일정에 밀린 할 일을 더한다.
  const toExport = () => [...calendarItems().filter((i) => canBeLate(i) && isLate(i)), ...ahead()].map(forPhone);

  const roles = () => [
    ...ROLES.filter((r) => !store.get("role", r.id, "_del", false)),
    ...store.ids("role").filter((id) => store.get("role", id, "custom", false)).map((id) => ({ id, name: store.get("role", id, "name") })),
  ];

  // 도우미에게 보낼 글
  const rolesText = () => [`[결혼식 당일 담당] ${meta("date")} ${meta("time")} ${venue()}`.trim(),
    ...roles().filter((r) => String(store.get("role", r.id, "person")).trim())
      .map((r) => `- ${r.name}: ${[store.get("role", r.id, "person"), store.get("role", r.id, "phone"), store.get("role", r.id, "memo")].filter(Boolean).join(" / ")}`),
  ].join("\n");

  const destination = () => store.ids("dest")
    .filter((id) => store.get("dest", id, "status") === "확정").map((id) => store.get("dest", id, "name"))[0] || "";
  const tripNights = () => (tripStart() && isIso(meta("tripEnd")) ? daysBetween(tripStart(), meta("tripEnd")) : -1);
  const tripRange = () => `${longDate(tripStart())}${tripNights() >= 0 ? ` ~ ${shortDate(meta("tripEnd"))} · ${tripNights()}박 ${tripNights() + 1}일` : " 출발"}`;
  const tripLabel = () => {
    if (!tripStart()) return "언제 갈까?";
    const n = daysBetween(toIso(new Date()), tripStart());
    return n >= 0 ? dLabel(n) : "다녀왔어요";
  };
  const BOOK_TYPES = ["항공", "숙소", "교통", "식당·스파", "보험·통신", "기타"];
  const packs = () => [
    ...PACK.filter((p) => !store.get("pack", p.id, "_del", false)),
    ...store.ids("pack").filter((id) => store.get("pack", id, "custom", false)).map((id) => ({ id, name: store.get("pack", id, "name") })),
  ];

  // ---------- 모바일 청첩장 ----------
  // 사진은 용량이 커서 동기화하지 않고 이 기기에만 둔다.
  const PHOTO_KEY = "wedding-plan:photos";
  const photos = () => { const p = readJson(PHOTO_KEY); return Array.isArray(p) ? p : []; };
  const savePhotos = (list) => {
    try { localStorage.setItem(PHOTO_KEY, JSON.stringify(list)); return true; } catch { return false; }
  };
  const INVITE_FIELDS = ["theme", "greeting", "groomFather", "groomMother", "brideFather", "brideMother", "hall",
    "address", "transit", "parking", "rsvp", "phoneGroom", "phoneBride", "accountsGroom", "accountsBride"];
  const inviteData = () => ({
    groom: meta("groom"), bride: meta("bride"), date: meta("date"), time: meta("time"),
    venueName: store.get("invite", "main", "venueName") || venue(),
    ...Object.fromEntries(INVITE_FIELDS.map((f) => [f, store.get("invite", "main", f)])),
  });
  document.head.append(Object.assign(document.createElement("style"), { textContent: Invite.CSS }));

  // 긴 변 1080px JPEG 로 줄인다.
  const shrink = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, 1080 / Math.max(img.width, img.height));
        const canvas = Object.assign(document.createElement("canvas"), { width: img.width * scale, height: img.height * scale });
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  async function addPhotos(files) {
    const list = photos();
    for (const file of files) {
      try {
        list.push(await shrink(file));
        if (!savePhotos(list)) { list.pop(); alert("저장 공간이 부족해요. 사진 수를 줄여 주세요."); break; }
      } catch { alert("읽을 수 없는 사진이 있어요. JPG 나 PNG 로 올려 주세요."); }
    }
    render();
  }

  // 홈 D-day 뒤의 구름과 두 사람 스티커
  const buddy = (cls) => `<svg class="buddy flower ${cls}" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="30"/><circle cx="50" cy="22" r="18"/><circle cx="77" cy="42" r="18"/><circle cx="67" cy="74" r="18"/>
    <circle cx="33" cy="74" r="18"/><circle cx="23" cy="42" r="18"/>
    <ellipse class="eye" cx="41" cy="48" rx="5" ry="9"/><ellipse class="eye" cx="59" cy="48" rx="5" ry="9"/></svg>`;
  const bunny = (cls, extra, back) => `<svg class="buddy bun ${cls}" viewBox="0 0 100 104" aria-hidden="true">${back}
    <path class="fur" d="M50 40c24 0 36 16 36 30 0 16-16 24-36 24S14 86 14 70c0-14 12-30 36-30z"/>
    <circle class="dot" cx="37" cy="65" r="3.5"/><circle class="dot" cx="63" cy="65" r="3.5"/>
    <path class="pen" d="M45 73q2.5 4 5 0q2.5 4 5 0"/>
    <ellipse class="blush" cx="27" cy="75" rx="6" ry="3.5"/><ellipse class="blush" cx="73" cy="75" rx="6" ry="3.5"/>${extra}</svg>`;
  // 우사기 테마 홈: 직접 그린 예식장 마당 위에 신랑·신부 그림을 세운다.
  // 그림 파일 이름이 groom- 으로 시작하면 신랑, bride- 로 시작하면 신부 자리에 쓴다.
  const SCENE = `<svg class="scene" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <defs><linearGradient id="sc-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe0f7"/><stop offset="1" stop-color="#eef7fd"/></linearGradient></defs>
    <rect width="400" height="300" fill="url(#sc-sky)"/>
    <g fill="#fff" opacity=".95"><ellipse cx="62" cy="52" rx="34" ry="12"/><ellipse cx="80" cy="44" rx="20" ry="13"/>
      <ellipse cx="338" cy="66" rx="36" ry="12"/><ellipse cx="322" cy="58" rx="20" ry="13"/></g>
    <g class="sc-line">
      <path fill="#f4ecdf" d="M128 300V170l72-46 72 46v130z"/>
      <path fill="#7d93b8" d="M120 176l80-58 80 58-8 6-72-52-72 52z"/>
      <path fill="#f4ecdf" d="M186 124V86h28v38z"/><path fill="#7d93b8" d="M180 90l20-26 20 26z"/>
      <path fill="none" d="M200 64V48M193 54c0-6 7-8 7-2 0-6 7-4 7 2s-7 9-7 9-7-3-7-9z"/>
      <path fill="#ffd6e2" d="M193 100a7 7 0 0 1 14 0v14h-14z"/>
      <circle cx="200" cy="160" r="14" fill="#cfe3ff"/><path fill="none" d="M200 146v28M186 160h28"/>
      <path fill="#a97a55" d="M176 300v-54a24 24 0 0 1 48 0v54z"/><path fill="none" d="M200 224v76"/>
      <path fill="#cfe3ff" d="M146 230v-22a9 9 0 0 1 18 0v22zM236 230v-22a9 9 0 0 1 18 0v22z"/>
    </g>
    <g fill="#ffc9d8"><circle cx="30" cy="196" r="34"/><circle cx="70" cy="180" r="30"/><circle cx="96" cy="212" r="26"/>
      <circle cx="372" cy="192" r="34"/><circle cx="330" cy="178" r="28"/><circle cx="306" cy="212" r="26"/></g>
    <path fill="#e8d8c2" d="M150 300l26-54h48l26 54z"/>
    <g class="sc-line"><g fill="#9fcf86"><ellipse cx="40" cy="282" rx="64" ry="34"/><ellipse cx="362" cy="282" rx="64" ry="34"/></g>
      <g fill="#ffb3c7"><circle cx="20" cy="266" r="11"/><circle cx="58" cy="258" r="10"/><circle cx="86" cy="284" r="10"/><circle cx="344" cy="262" r="10"/><circle cx="380" cy="270" r="11"/><circle cx="318" cy="286" r="10"/></g>
      <g fill="#fff"><circle cx="38" cy="292" r="9"/><circle cx="364" cy="292" r="9"/></g></g>
    <g fill="#ffb3c7" opacity=".9"><ellipse cx="118" cy="92" rx="5" ry="3" transform="rotate(30 118 92)"/><ellipse cx="292" cy="112" rx="5" ry="3" transform="rotate(-20 292 112)"/>
      <ellipse cx="250" cy="40" rx="4" ry="2.5" transform="rotate(40 250 40)"/><ellipse cx="150" cy="30" rx="4" ry="2.5"/><ellipse cx="350" cy="140" rx="5" ry="3" transform="rotate(15 350 140)"/></g>
  </svg>`;
  const role = (prefix) => stickers.find((s) => String(s.name || "").toLowerCase().startsWith(prefix));
  function couple() {
    const pick = (prefix, i, cls) => {
      const s = role(prefix);
      return `<img class="buddy bun ${cls} ${s ? "cut" : ""}" src="${s ? esc(s.url) : art(i)}" alt="">`;
    };
    return pick("groom-", 0, "g") + pick("bride-", 1, "b");
  }
  const sky = () => (currentTheme() === "bunny" && stickers.length ? SCENE : "") + `<svg class="cloud" viewBox="0 0 660 250" aria-hidden="true">
    <ellipse cx="330" cy="165" rx="290" ry="75"/><circle cx="170" cy="135" r="75"/><circle cx="285" cy="100" r="95"/>
    <circle cx="410" cy="110" r="88"/><circle cx="505" cy="150" r="66"/></svg>${buddy("g")}${buddy("b")}`
    + (stickers.length ? couple() : bunny("g", `<path class="bow" d="M50 90l-15-7v16zM50 90l15-7v16z"/><circle class="bow" cx="50" cy="91" r="4"/>`,
      `<path class="fur" d="M36 45C20 42 16 10 27 8s18 20 19 36z"/><path class="fur" d="M57 44c-1-20 8-32 18-31s14 14 8 25c-4 6-10 3-9-3 1-5-2-8-6-4-3 3-4 8-3 14z"/>`)
    + bunny("b", `<circle class="bloom" cx="29" cy="49" r="7"/><circle class="bloom" cx="39" cy="43" r="5"/>`,
      `<path class="veil" d="M50 36C18 38 8 74 10 100h80C92 74 82 38 50 36z"/><path class="fur" d="M38 45C26 30 26 7 36 6s14 22 12 38z"/><path class="fur" d="M53 44c-2-18 4-37 14-37s9 24-4 39z"/>`));
  let infoOpen = false;

  // 우사기 테마의 그림. 공개 저장소에 두지 않고, 비공개 데이터 저장소의 stickers/ 폴더에 있는 것을 모두 가져다 쓴다.
  const STICKERS_KEY = "wedding-plan:stickers";
  const readStickers = () => { const list = readJson(STICKERS_KEY); return Array.isArray(list) ? list : []; };
  let stickers = readStickers();
  const decor = () => stickers.filter((s) => !/^(groom|bride)-/i.test(s.name || "")).concat(stickers).slice(0, Math.max(1, stickers.filter((s) => !/^(groom|bride)-/i.test(s.name || "")).length));
  const art = (i) => { const list = decor(); return esc(list[i % list.length].url); };
  async function loadStickers() {
    if (!local.token || !local.repo) return;
    const get = async (path) => {
      const res = await fetch(`https://api.github.com/repos/${local.repo}/contents/${path}`,
        { headers: { Authorization: `Bearer ${local.token}`, Accept: "application/vnd.github+json" }, cache: "no-store" });
      if (res.status !== 200) throw new Error(res.status);
      return res.json();
    };
    try {
      const files = (await get("stickers")).filter((f) => /\.(png|jpe?g|gif|webp)$/i.test(f.name) && f.size <= 700000).slice(0, 30);
      const list = [];
      for (const f of files) {
        const had = stickers.find((x) => x.sha === f.sha);
        if (had) { list.push({ ...had, name: f.name }); continue; }
        const ext = f.name.split(".").pop().toLowerCase().replace("jpg", "jpeg");
        const body = await get(`stickers/${encodeURIComponent(f.name)}`);
        list.push({ sha: f.sha, name: f.name, url: `data:image/${ext};base64,${body.content.replace(/\s/g, "")}` });
      }
      if (list.map((x) => x.sha).join() === stickers.map((x) => x.sha).join()) return;
      stickers = list;
      try { localStorage.setItem(STICKERS_KEY, JSON.stringify(list)); } catch { /* 공간이 부족하면 이번에만 보여 준다. */ }
      render();
    } catch { /* 못 가져오면 직접 그린 토끼를 그대로 쓴다. */ }
  }

  // 화면 곳곳에 그림을 흩어 놓는다.
  const DAY_COLORS = ["#e5484d", "#f08c00", "#2f9e44", "#1c7ed6", "#7048e8", "#d6336c", "#0c8599"];
  function tripPlaces() {
    const out = [];
    for (const id of store.ids("dest")) {
      const name = String(store.get("dest", id, "name")).trim();
      const status = store.get("dest", id, "status");
      if (name && status !== "제외") out.push({ name, kind: `여행지 · ${status || "후보"}`, color: status === "확정" ? "#4a2e21" : "#9a8f87" });
    }
    for (const b of bookings()) {
      const name = String(store.get("book", b.id, "place")).trim();
      if (name) out.push({ name, kind: `${store.get("book", b.id, "type") || "예약"} · ${store.get("book", b.id, "title")}`, color: "#3b5bdb" });
    }
    const n = tripNights();
    if (n >= 0 && n <= 30) {
      for (let i = 0; i <= n; i++) {
        const iso = addDays(tripStart(), i);
        const color = DAY_COLORS[i % DAY_COLORS.length];
        Maps.stops(store.get("day", iso.replace(/-/g, ""), "places")).forEach((name, j) =>
          out.push({ name, kind: `${i + 1}일차 · ${j + 1}번째`, color, label: String(i + 1), group: `d${i}` }));
      }
    }
    return out;
  }

  function drawTripMap() {
    const el = document.getElementById("tripMap");
    const note = document.getElementById("tripMapNote");
    if (!el) return;
    const places = tripPlaces();
    if (!places.length) { el.hidden = true; note.textContent = "여행지나 숙소 주소, 날짜별 가는 곳을 적으면 여기 지도에 핀으로 나와요."; return; }
    TripMap.draw(el, places, local, (state, missing = []) => {
      if (!note.isConnected) return;
      const msg = {
        nokey: '구글 지도 키가 아직 없어요. <a href="#admin">관리자 화면</a>에서 넣어 주세요.',
        badkey: '구글 지도 키가 맞지 않거나 이 사이트 주소에서 쓸 수 없어요. <a href="#admin">관리자 화면</a>에서 확인해 주세요.',
        error: "지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.",
        empty: "적어 둔 장소를 지도에서 찾지 못했어요. 주소나 정확한 이름으로 적어 보세요.",
        ok: `저장한 장소 ${places.length - missing.length}곳이 지도에 나와요. 같은 날 장소는 선으로 이어져요.`,
      }[state];
      if (state === "nokey" || state === "badkey" || state === "error") el.hidden = true;
      note.innerHTML = msg + (state === "ok" && missing.length ? ` 못 찾은 곳: ${esc(missing.join(", "))}` : "");
    });
  }

  function decorate(name) {
    if (currentTheme() !== "bunny" || !stickers.length) return;
    const img = (i, cls = "") => `<img class="usagi ${cls}" src="${art(i)}" alt="">`;
    const order = Object.keys(VIEWS).indexOf(name);
    main.querySelector("header.page")?.insertAdjacentHTML("beforeend", img(order, "corner"));
    main.querySelector(".urgent, .alert")?.insertAdjacentHTML("beforeend", img(order + 2, "peek"));
    main.insertAdjacentHTML("beforeend", `<div class="parade" aria-hidden="true">${
      [0, 1, 2, 3, 4, 5].map((i) => img(order + i, i % 2 ? "flip" : "")).join("")}</div>`);
  }

  const THEMES = [
    ["pastel", "파스텔", "#d9e4ff", "#ffe2f5", "#1b1b1b"],
    ["bunny", "우사기", "#ffe7a6", "#fffaf0", "#4a2e21"],
    ["rose", "로즈", "#ffdce7", "#fffafb", "#8f1d4c"],
    ["forest", "숲", "#dcebd2", "#fbfcf8", "#1f4a30"],
    ["night", "밤하늘", "#25315a", "#12141c", "#eef0f8"],
  ];
  // 우사기 테마는 토큰을 넣은 기기에서만 고를 수 있다.
  const themes = () => THEMES.filter(([id]) => id !== "bunny" || (local.token && local.repo));
  // 따로 고르지 않은 기기는 토끼 테마로 시작한다.
  const currentTheme = () => (themes().some(([id]) => id === local.theme) ? local.theme : local.token && local.repo ? "bunny" : "pastel");
  function applyTheme() {
    document.documentElement.dataset.theme = currentTheme();
    const paper = getComputedStyle(document.documentElement).getPropertyValue("--paper").trim();
    document.querySelector('meta[name="theme-color"]').content = paper;
  }

  // ---------- 화면 ----------
  // live 는 입력 중에도 다시 그려도 되는 요약 영역이다.
  const VIEWS = {
    home: {
      render() {
        const d = meta("date");
        return `<section class="hero"><div id="hero"></div></section>
          <div id="week" class="strip"></div>
          <section class="card urgent"><h2>놓치지 마세요</h2><p id="late"></p><ul id="next" class="next"></ul></section>
          <div id="summary" class="grid bento"></div>
          <details class="card" id="info" ${infoOpen || !d ? "open" : ""}><summary>예식 정보 수정</summary>
            <div class="row">
              <label>신랑 이름 ${input("meta", "main", "groom", { placeholder: "신랑 이름" })}</label>
              <label>신부 이름 ${input("meta", "main", "bride", { placeholder: "신부 이름" })}</label>
              <label>예식일 ${input("meta", "main", "date", { kind: "date", label: "예식일" })}</label>
              <label>예식 시간 ${input("meta", "main", "time", { kind: "time", label: "예식 시간" })}</label>
            </div>
            ${d ? "" : '<p class="hint">예식일을 넣으면 할 일마다 마감 날짜가 표시돼요.</p>'}
          </details>
          <section class="card"><h2>우리의 약속 · 메모</h2>
            ${input("meta", "main", "memo", { kind: "area", placeholder: "서로에게 남기는 말, 잊지 말아야 할 것", label: "메모" })}
          </section>
          <footer class="sign" id="sign"></footer>`;
      },
      live() {
        const n = dday();
        const list = tasks();
        const done = list.filter((t) => t.done).length;
        const pct = list.length ? Math.round((done / list.length) * 100) : 0;
        const b = budgetTotals();
        const g = guestTotals();
        const qs = decisions();
        const agreed = qs.filter((q) => decisionState(q.id)[0] === "done").length;
        const talk = qs.filter((q) => decisionState(q.id)[0] === "talk").length;
        const next = list.filter((t) => !t.done).slice(0, 4);
        const items = calendarItems();
        const today = toDate(toIso(new Date()));
        const week = Array.from({ length: 7 }, (_, i) => {
          const day = new Date(today);
          day.setDate(today.getDate() + i);
          const iso = toIso(day);
          const kinds = items.filter((x) => x.date === iso && !x.done).slice(0, 3);
          const name = ["일", "월", "화", "수", "목", "금", "토"][day.getDay()];
          return `<button type="button" data-week="${iso}" class="${i ? "" : "today"} ${day.getDay() === 0 ? "sun" : ""}"
            aria-label="${day.getMonth() + 1}월 ${day.getDate()}일 ${name}요일 일정 ${kinds.length}개">
            <b>${day.getDate()}</b><small>${i ? name : "오늘"}</small><span class="dots">${kinds.map((k) => `<i class="${k.kind}"></i>`).join("")}</span></button>`;
        }).join("");
        const lateCount = list.filter(isLate).length + payments().filter(isLate).length;
        return {
          week,
          sign: `<b>${esc(groom())} ♥ ${esc(bride())}</b><span>${meta("date") ? esc(`${longDate(meta("date"))} ${meta("time")} ${venue()}`) : "우리 결혼 플랜"}</span>`,
          hero: `<div class="sky">${sky()}<p class="names">${esc(groom())} <i>&amp;</i> ${esc(bride())}</p>
            <p class="dday">${n === null ? "D-???" : dLabel(n)}</p>${n === 0 ? "<p>오늘은 결혼식!</p>" : ""}${venue() ? `<p class="venue">${esc(venue())}${meta("time") ? ` · ${esc(meta("time"))}` : ""}</p>` : ""}</div>`,
          summary: `<a class="card stat t-check" href="#checklist"><h3>체크리스트</h3><b>${pct}%</b>${bar(pct)}<small>${done} / ${list.length} 완료</small></a>
            <a class="card stat t-decide" href="#decide"><h3>함께 정하기</h3><b>${agreed} / ${qs.length}</b>${bar(qs.length ? (agreed / qs.length) * 100 : 0)}<small>이야기할 것 ${talk}개</small></a>
            <a class="card stat t-cost" href="#budget"><h3>예식 비용</h3><b>${won(b.expected - b.big)}</b>${bar(b.target ? (b.expected / b.target) * 100 : 0)}<small>확정 기준 · 낸 돈 ${won(b.paid)} · 예물·혼수·여행 ${won(b.big)} 별도${b.target ? ` · 목표 ${won(b.target)}` : ""}</small></a>
            <a class="card stat t-guest" href="#guests"><h3>하객</h3><b>${g.total}명</b><small>${esc(groom())} ${g.groom} · ${esc(bride())} ${g.bride}</small></a>
            <a class="card stat t-trip" href="#trip"><h3>신혼여행${destination() ? ` · ${esc(destination())}` : ""}</h3><b>${tripLabel()}</b><small>${tripStart() ? esc(tripRange()) : "날짜를 넣으면 예약할 때를 알려드려요"}</small></a>`,
          late: lateCount ? `<a class="warn" href="#calendar">권장일이 지난 일이 ${lateCount}개 있어요. 확인하기 →</a>`
            : meta("date") ? "" : "예식일을 넣으면 권장 날짜가 채워져요.",
          next: next.map((t) => `<li class="${isLate(t) ? "late" : ""}"><a href="#calendar">${t.must ? '<b class="star">★</b> ' : ""}${esc(t.act)}</a>
              <small>${isLate(t) ? "서둘러요 · " : ""}${esc(t.date ? `${longDate(t.date)}까지` : t.phase)}</small></li>`).join("") || "<li>모두 끝냈어요. 축하해요!</li>",
        };
      },
    },

    calendar: {
      render() {
        const [y, m] = month.split("-").map(Number);
        const first = new Date(y, m - 1, 1);
        const length = new Date(y, m, 0).getDate();
        const items = calendarItems();
        const today = toIso(new Date());
        const cells = Array.from({ length: first.getDay() }, () => "<span></span>");
        for (let day = 1; day <= length; day++) {
          const iso = `${month}-${String(day).padStart(2, "0")}`;
          const list = items.filter((i) => i.date === iso);
          const cls = ["day", iso === today && "today", iso === picked && "picked",
            iso === meta("date") && "wedding", new Date(y, m - 1, day).getDay() === 0 && "sun"].filter(Boolean).join(" ");
          cells.push(`<button type="button" class="${cls}" data-day="${iso}" aria-label="${m}월 ${day}일 ${dLabelFor(iso)} 일정 ${list.length}개">
            <b>${day}</b><small>${dLabelFor(iso)}</small>
            ${list.slice(0, 2).map((i) => `<em class="${i.kind} ${i.done ? "done" : ""}">${esc(i.title)}</em>`).join("")}
            ${list.length > 2 ? `<i>+${list.length - 2}</i>` : ""}</button>`);
        }
        const selected = items.filter((i) => i.date === picked);
        const late = items.filter((i) => canBeLate(i) && isLate(i)).sort((a, b) => b.must - a.must);
        const soon = ahead().slice(0, 5);
        const n = dday();
        return `<header class="page"><h1>캘린더</h1>
            <p>${n === null ? '<a href="#home">홈에서 예식일을 넣으면</a> 날짜마다 D-day가 표시돼요.' : `예식까지 <b class="big">${dLabel(n)}</b>`}</p></header>
          ${meta("date") ? "" : '<section class="card alert"><b>예식일을 먼저 넣어 주세요.</b><p>예식일이 있어야 "언제 무엇을 예약할지" 권장 날짜가 캘린더에 채워져요.</p><a href="#home">예식일 넣기 →</a></section>'}
          ${late.length ? `<section class="card alert"><h2>지금 바로 챙기세요 · 권장일이 지난 일 ${late.length}개</h2>
            <p class="hint">이미 끝낸 일은 체크하면 사라져요. ★ 는 놓치면 곤란한 일이에요.</p>
            <ul class="agenda">${late.slice(0, 5).map(agenda).join("")}</ul>
            ${late.length > 5 ? `<a href="#checklist">외 ${late.length - 5}개 모두 보기 →</a>` : ""}</section>` : ""}
          <section class="card"><h2>다음에 할 일</h2>
            <ul class="agenda">${soon.map(agenda).join("") || '<li class="hint">예정된 일정이 없어요.</li>'}</ul>
            ${toExport().length ? `<button type="button" data-ics="all">남은 일정 ${toExport().length}개 모두 캘박</button>
              <p class="hint">받은 파일을 열면 아이폰·갤럭시 캘린더에 한 번에 들어가요. 전날 알림도 함께 설정돼요. 날짜를 바꾼 뒤에는 다시 받아 주세요.</p>` : ""}
          </section>
          <section class="card calendar">
            <div class="month">
              <button type="button" class="ghost" data-month="-1" aria-label="이전 달">‹</button>
              <h2>${y}년 ${m}월</h2>
              <button type="button" class="ghost" data-month="1" aria-label="다음 달">›</button>
              <button type="button" class="ghost" data-go="${today}">오늘</button>
              ${meta("date") ? `<button type="button" class="ghost" data-go="${esc(meta("date"))}">예식일</button>` : ""}
            </div>
            <div class="week">${["일", "월", "화", "수", "목", "금", "토"].map((d) => `<span>${d}</span>`).join("")}</div>
            <div class="days">${cells.join("")}</div>
          </section>
          <section class="card"><h2>${Number(picked.slice(5, 7))}월 ${Number(picked.slice(8))}일 <small>${dLabelFor(picked)}</small></h2>
            <ul class="agenda">${selected.filter((i) => i.kind !== "event").map(agenda).join("")}</ul>
            ${selected.filter((i) => i.kind === "event").map((i) => `<div class="event">
              ${input("event", i.id, "title", { label: "일정 이름" })}
              ${input("event", i.id, "time", { kind: "time", label: "시간" })}
              ${input("event", i.id, "date", { kind: "date", label: "날짜" })}
              ${delButton("event", i.id)}</div>`).join("")}
            ${selected.length ? "" : '<p class="hint">이 날은 일정이 없어요.</p>'}
            <form class="add" data-add="event">
              <input name="title" required placeholder="새 일정 (예: 상견례, 드레스 피팅)" aria-label="새 일정">
              <input name="date" type="date" required value="${picked}" aria-label="날짜">
              <input name="time" type="time" aria-label="시간">
              <button>추가</button>
            </form>
          </section>`;
      },
    },

    checklist: {
      render() {
        const all = tasks();
        const filter = local.filter || "all";
        const shown = all.filter((t) => filter === "all" || (filter === "open" ? !t.done : store.get("task", t.id, "owner", "both") === filter));
        const phases = [...new Set([...TASKS.map((t) => t.phase), ...all.map((t) => t.phase)])];
        const chips = [["all", "전체"], ["open", "남은 일"], ["groom", groom()], ["bride", bride()], ["both", "함께"]]
          .map(([v, l]) => `<button type="button" class="chip ${v === filter ? "on" : ""}" data-filter="${v}">${esc(l)}</button>`).join("");
        const groups = phases.map((p) => {
          const items = shown.filter((t) => t.phase === p);
          if (!items.length) return "";
          return `<section class="card"><h2>${esc(p)}</h2>${items.map((t) => `
            <div class="task ${t.done ? "done" : ""} ${isLate(t) ? "late" : ""}">
              ${input("task", t.id, "done", { kind: "check", label: `${t.title} 완료` })}
              <div class="body"><p>${t.must ? '<b class="star">★</b> ' : ""}${esc(t.title)}</p>${t.tip ? `<small>${esc(t.tip)}</small>` : ""}
                <label class="due">권장일 <input type="date" data-k="task/${t.id}/date" value="${esc(t.date)}"></label>
                ${input("task", t.id, "note", { placeholder: "메모", cls: "note" })}</div>
              ${ownerSelect(t.id)}
              ${delButton("task", t.id)}
            </div>`).join("")}</section>`;
        }).join("");
        return `<header class="page"><h1>체크리스트</h1><div id="progress"></div></header>
          <div class="chips">${chips}</div>
          <form class="add" data-add="task">
            <input name="title" required placeholder="새로운 할 일" aria-label="새로운 할 일">
            <select name="phase" aria-label="시기">${[...new Set(TASKS.map((t) => t.phase))].map((p) => `<option>${esc(p)}</option>`).join("")}</select>
            <button>추가</button>
          </form>
          ${groups || '<p class="empty">해당하는 할 일이 없어요.</p>'}`;
      },
      live() {
        const list = tasks();
        const done = list.filter((t) => t.done).length;
        return { progress: `<small>${done} / ${list.length} 완료</small>${bar(list.length ? (done / list.length) * 100 : 0)}` };
      },
    },

    decide: {
      render() {
        return `<header class="page"><h1>함께 정하기</h1><p>각자 먼저 적고 이야기한 뒤 결론을 남겨요.</p></header>
          ${decisions().map((q) => `<section class="card">
            <div class="head"><h2>${esc(q.q)}</h2><span id="state-${q.id}"></span></div>
            <div class="pair">
              <label>${esc(groom())}의 생각${input("decision", q.id, "groom", { kind: "area" })}</label>
              <label>${esc(bride())}의 생각${input("decision", q.id, "bride", { kind: "area" })}</label>
            </div>
            <label class="final">우리의 결론${input("decision", q.id, "final", { kind: "area" })}</label>
            ${delButton("decision", q.id)}
          </section>`).join("")}
          <form class="add" data-add="decision">
            <input name="q" required placeholder="함께 정하고 싶은 질문" aria-label="새 질문">
            <button>질문 추가</button>
          </form>`;
      },
      live() {
        return Object.fromEntries(decisions().map((q) => {
          const [cls, label] = decisionState(q.id);
          return [`state-${q.id}`, `<span class="tag ${cls}">${esc(label)}</span>`];
        }));
      },
    },

    vendors: {
      render() {
        const ids = store.ids("vendor");
        const groups = VENDOR_TYPES.map((type) => {
          const list = ids.filter((id) => store.get("vendor", id, "type") === type);
          if (!list.length) return "";
          return `<h2 class="group">${esc(type)}</h2><div class="grid">${list.map((id) => {
            const link = String(store.get("vendor", id, "link"));
            return `<section class="card vendor">
              ${input("vendor", id, "name", { placeholder: "업체 이름", cls: "title" })}
              <div class="row">
                <label>상태${select("vendor", id, "status", ["후보", "상담·방문", "계약", "제외"], "상태")}</label>
                <label>견적(만원)${input("vendor", id, "price", { kind: "number" })}</label>
              </div>
              <div class="row">
                <label>${esc(groom())} 점수${select("vendor", id, "scoreGroom", ["-", "1", "2", "3", "4", "5"], "신랑 점수")}</label>
                <label>${esc(bride())} 점수${select("vendor", id, "scoreBride", ["-", "1", "2", "3", "4", "5"], "신부 점수")}</label>
              </div>
              <label>방문·상담일${input("vendor", id, "visit", { kind: "date", label: "방문일" })}</label>
              <label>링크${input("vendor", id, "link", { kind: "url", placeholder: "https://" })}</label>
              ${/^https?:\/\//i.test(link) ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer">링크 열기 ↗</a>` : ""}
              ${input("vendor", id, "memo", { kind: "area", placeholder: "장단점, 포함 항목, 위약 조건", label: "메모" })}
              ${delButton("vendor", id)}
            </section>`;
          }).join("")}</div>`;
        }).join("");
        return `<header class="page"><h1>업체 비교</h1><p>후보를 모으고 각자 점수를 매겨 비교해요.</p></header>
          <form class="add" data-add="vendor">
            <select name="type" aria-label="분류">${VENDOR_TYPES.map((t) => `<option>${esc(t)}</option>`).join("")}</select>
            <input name="name" required placeholder="업체 이름" aria-label="업체 이름">
            <button>추가</button>
          </form>
          ${groups || '<p class="empty">아직 후보가 없어요. 위에서 첫 업체를 추가해 보세요.</p>'}`;
      },
    },

    trip: {
      render() {
        // 지도는 펼칠 때만 불러온다. 장소 이름이 구글로 넘어가는 건 이때뿐이다.
        const mapBox = (src, label) => (src ? `<details class="map"><summary>${label}</summary>
            <iframe src="${esc(src)}" loading="lazy" referrerpolicy="no-referrer" title="${label}"></iframe></details>` : "");
        const mapLinks = (q) => (String(q).trim() ? `<p class="maplinks"><a href="${esc(Maps.search(q))}" target="_blank" rel="noopener noreferrer">구글 지도 ↗</a>
            <a href="${esc(Maps.directions(q))}" target="_blank" rel="noopener noreferrer">길찾기 ↗</a></p>` : "");
        const dests = store.ids("dest");
        const books = bookings().sort((a, b) => String(a.date || "9").localeCompare(String(b.date || "9")));
        const nights = tripNights();
        const days = nights >= 0 && nights <= 30 ? Array.from({ length: nights + 1 }, (_, i) => addDays(tripStart(), i)) : [];
        return `<header class="page"><h1>신혼여행</h1><p>업체 없이 둘이 직접 준비해요.</p></header>
          <section class="card trip-head">
            <div id="tripState"></div>
            <div class="row">
              <label>출발일 ${input("meta", "main", "tripStart", { kind: "date", label: "출발일" })}</label>
              <label>귀국일 ${input("meta", "main", "tripEnd", { kind: "date", label: "귀국일" })}</label>
            </div>
            <label>우리가 원하는 여행 ${input("meta", "main", "tripMemo", { kind: "area", placeholder: "휴식인지 관광인지, 꼭 하고 싶은 것, 피하고 싶은 것", label: "원하는 여행" })}</label>
            ${tripStart() ? '<p class="hint">출발일에 맞춘 할 일이 <a href="#checklist">체크리스트</a>와 <a href="#calendar">캘린더</a>에 들어갔어요.</p>'
              : '<p class="hint">출발일을 넣으면 항공·숙소를 언제 예약할지 캘린더가 알려줘요.</p>'}
          </section>

          <section class="card"><h2>여행 지도</h2>
            <div id="tripMap" class="gmap" role="region" aria-label="저장한 장소 지도"></div>
            <p class="hint" id="tripMapNote">여행지·숙소·날짜별 가는 곳이 핀으로 나와요. 같은 날 장소는 선으로 이어져요.</p>
          </section>

          <h2 class="group">여행지 후보</h2>
          <form class="add" data-add="dest"><input name="name" required placeholder="여행지 (나라·지역)" aria-label="여행지 후보"><button>추가</button></form>
          <div class="grid">${dests.map((id) => `<section class="card vendor">
              ${input("dest", id, "name", { placeholder: "여행지", cls: "title" })}
              <div class="row">
                <label>상태${select("dest", id, "status", ["후보", "확정", "제외"], "상태")}</label>
                <label>비행 시간${input("dest", id, "flight", { placeholder: "2시간" })}</label>
                <label>둘이 예상 비용(만원)${input("dest", id, "cost", { kind: "number" })}</label>
              </div>
              <div class="row">
                <label>${esc(groom())} 점수${select("dest", id, "scoreGroom", ["-", "1", "2", "3", "4", "5"], "신랑 점수")}</label>
                <label>${esc(bride())} 점수${select("dest", id, "scoreBride", ["-", "1", "2", "3", "4", "5"], "신부 점수")}</label>
              </div>
              ${input("dest", id, "memo", { kind: "area", placeholder: "날씨·태풍, 직항 여부, 가고 싶은 이유", label: "메모" })}
              ${mapBox(Maps.embed(store.get("dest", id, "name"), 8), "지도 보기")}${mapLinks(store.get("dest", id, "name"))}
              ${delButton("dest", id)}
            </section>`).join("")}</div>

          <h2 class="group">예약 현황</h2>
          <form class="add" data-add="book">
            <select name="type" aria-label="예약 종류">${BOOK_TYPES.map((t) => `<option>${esc(t)}</option>`).join("")}</select>
            <input name="title" required placeholder="항공편·숙소 이름" aria-label="예약 이름">
            <button>추가</button>
          </form>
          <div class="grid">${books.map((b) => {
            const link = String(store.get("book", b.id, "link"));
            return `<section class="card vendor">
              ${input("book", b.id, "title", { placeholder: "예약 이름", cls: "title" })}
              <div class="row">
                <label>종류${select("book", b.id, "type", BOOK_TYPES, "종류", "기타")}</label>
                <label>상태${select("book", b.id, "status", ["알아보는 중", "예약 완료"], "상태")}</label>
              </div>
              <div class="row">
                <label>이용일${input("book", b.id, "date", { kind: "date", label: "이용일" })}</label>
                <label>무료 취소 마감${input("book", b.id, "cancel", { kind: "date", label: "무료 취소 마감일" })}</label>
              </div>
              <div class="row">
                <label>금액(만원)${input("book", b.id, "amount", { kind: "number" })}</label>
                <label>예약번호${input("book", b.id, "ref", { placeholder: "예약번호" })}</label>
              </div>
              <label>주소·장소${input("book", b.id, "place", { placeholder: "숙소 주소나 이름, 공항 이름" })}</label>
              ${mapBox(Maps.embed(store.get("book", b.id, "place"), 15), "지도 보기")}${mapLinks(store.get("book", b.id, "place"))}
              <label>링크${input("book", b.id, "link", { kind: "url", placeholder: "https://" })}</label>
              ${/^https?:\/\//i.test(link) ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer">링크 열기 ↗</a>` : ""}
              ${input("book", b.id, "memo", { kind: "area", placeholder: "체크인 시간, 포함 사항, 취소 규정", label: "메모" })}
              ${delButton("book", b.id)}
            </section>`;
          }).join("")}</div>
          ${books.length ? "" : '<p class="empty">아직 예약이 없어요. 알아보는 항공편·숙소부터 넣어 보세요.</p>'}

          ${days.length ? `<section class="card"><h2>날짜별 일정</h2>
            <p class="hint">가는 곳을 순서대로 한 줄에 하나씩 적으면 그날 동선을 구글 지도로 볼 수 있어요.</p>${days.map((iso, i) => {
              const key = iso.replace(/-/g, "");
              const spots = Maps.stops(store.get("day", key, "places"));
              return `<div class="trip-day"><h3>${i + 1}일차 · ${shortDate(iso)}</h3>
                ${input("day", key, "plan", { kind: "area", placeholder: "이동, 숙소, 하고 싶은 것", label: `${i + 1}일차 일정` })}
                <label>가는 곳${input("day", key, "places", { kind: "area", placeholder: "한 줄에 한 곳: 숙소, 가 볼 곳, 저녁 먹을 곳", label: `${i + 1}일차 가는 곳` })}</label>
                ${spots.length ? `${mapBox(Maps.embedRoute(spots), spots.length > 1 ? `동선 지도 (${spots.length}곳)` : "지도 보기")}
                <p class="maplinks"><a href="${esc(Maps.route(spots))}" target="_blank" rel="noopener noreferrer">${spots.length > 1 ? "구글 지도로 동선 열기" : "구글 지도"} ↗</a></p>` : ""}</div>`;
            }).join("")}</section>` : ""}

          <section class="card"><h2>준비물</h2>
            <ul class="agenda">${packs().map((p) => `<li class="${store.get("pack", p.id, "done", false) === true ? "done" : ""}">
              ${input("pack", p.id, "done", { kind: "check", label: `${p.name} 챙김` })}
              <span class="what">${esc(p.name)}</span>${delButton("pack", p.id)}</li>`).join("")}</ul>
            <form class="add" data-add="pack"><input name="name" required placeholder="새 준비물" aria-label="새 준비물"><button>추가</button></form>
          </section>
          <p><a href="#guide-honeymoon">예약 전 확인할 것 보기 →</a></p>`;
      },
      live() {
        const list = bookings();
        const done = list.filter((b) => b.done).length;
        return { tripState: `<div class="figures">
            <div><small>출발까지</small><b>${tripLabel()}</b></div>
            <div><small>일정</small><b>${tripNights() >= 0 ? `${tripNights()}박 ${tripNights() + 1}일` : "-"}</b></div>
            <div><small>예약 완료</small><b>${done} / ${list.length}</b></div>
            <div><small>예약 금액</small><b>${won(tripBooked())}</b></div>
          </div>` };
      },
    },

    invite: {
      render() {
        const field = (name, label, placeholder = "", kind = "text") =>
          `<label>${label}${input("invite", "main", name, { kind, placeholder, label })}</label>`;
        const theme = store.get("invite", "main", "theme", "candy");
        return `<header class="page"><h1>모바일 청첩장</h1><p>채우면 아래 미리보기가 바로 바뀌어요.</p></header>
          <section class="card"><h2>디자인</h2>
            <p class="hint">분위기를 골라 주세요.</p>
            <div class="inv-picks">${Invite.THEMES.map(([id, name]) => `<button type="button" data-invite-theme="${id}" class="${theme === id ? "on" : ""}" aria-pressed="${theme === id}">
              <span class="mini" aria-hidden="true">${Invite.thumb({ ...inviteData(), theme: id }, photos()[0])}</span><b>${esc(name)}</b></button>`).join("")}</div>
            <label class="file">사진 올리기<input type="file" accept="image/*" multiple data-photos></label>
            <p class="hint">첫 사진이 대표 사진이에요. 사진은 이 기기에만 저장되고 동기화되지 않아요.</p>
            <div class="thumbs">${photos().map((p, i) => `<figure><img src="${p}" alt="${i + 1}번 사진">
              <button type="button" class="del" data-photo-del="${i}">빼기</button></figure>`).join("")}</div>
          </section>
          <section class="card"><h2>내용</h2>
            ${field("greeting", "초대 글", Invite.GREETING, "area")}
            <div class="row">${field("groomFather", "신랑 아버지")}${field("groomMother", "신랑 어머니")}</div>
            <div class="row">${field("brideFather", "신부 아버지")}${field("brideMother", "신부 어머니")}</div>
            <div class="row">${field("venueName", "예식장", venue())}${field("hall", "홀")}</div>
            ${field("address", "주소")}
            ${field("transit", "교통 안내", "지하철·버스·셔틀", "area")}
            ${field("parking", "주차 안내")}
            <div class="row">${field("phoneGroom", "신랑 연락처", "", "tel")}${field("phoneBride", "신부 연락처", "", "tel")}</div>
            ${field("rsvp", "참석 여부 받을 링크", "https:// 구글 설문 등", "url")}
            ${field("accountsGroom", "신랑측 계좌 (한 줄에 하나: 관계 | 은행 계좌번호 | 예금주)", "", "area")}
            ${field("accountsBride", "신부측 계좌", "", "area")}
          </section>
          <section class="card preview"><h2>미리보기</h2><div id="invitePreview"></div></section>
          <section class="card"><h2>배포</h2>
            <p>완성본을 파일 하나로 받아요. 예식일과 이름은 홈에서 넣은 값을 써요.</p>
            <button type="button" data-invite-export>청첩장 파일 받기</button>
            <p class="hint">하객에게 링크로 보내려면 이 파일을 웹에 올려야 해요. 올리는 순간 이름·연락처·계좌가 링크를 아는 누구에게나 보여요.</p>
          </section>`;
      },
      live() { return { invitePreview: Invite.body(inviteData(), photos()) }; },
    },

    budget: {
      render() {
        const rows = budgetRows();
        const items = [["", "항목 선택"], ...rows.map((r) => [r.id, r.name])];
        const list = payments();
        return `<header class="page"><h1>비용 · 정산</h1><p>단위는 만원이에요.</p></header>
          <section class="card">
            <label>우리의 목표 예산(만원)${input("meta", "main", "budget", { kind: "number", label: "목표 예산" })}</label>
            <div id="totals"></div>
          </section>
          <section class="card"><h2>둘 사이 정산</h2>
            <label>함께 쓰는 돈 중 ${esc(groom())} 부담 비율(%)${input("meta", "main", "groomShare", { kind: "number", placeholder: "50", label: "신랑 부담 비율" })}</label>
            <div id="settle"></div>
          </section>
          <section class="card"><h2>결제 내역 · 낼 돈</h2>
            <p class="hint">계약금·잔금을 날짜와 함께 넣으면 캘린더에 결제일이 표시돼요. 냈으면 체크하세요.</p>
            <form class="add" data-add="pay">
              <input name="label" required placeholder="어디에 (예: 드레스)" aria-label="결제 이름">
              <input name="amount" type="number" min="0" step="any" required placeholder="만원" aria-label="금액">
              <input name="date" type="date" aria-label="결제일">
              ${pick('name="item"', "", items, "예산 항목")}
              ${pick('name="kind"', "일시불", PAY_KINDS.filter((k) => k !== "정산").map((k) => [k, k]), "종류")}
              ${pick('name="payer"', "joint", PAYERS(), "내는 사람")}
              <button>추가</button>
            </form>
            ${list.length ? `<div class="scroll"><table>
              <thead><tr><th>냄</th><th>이름</th><th>금액</th><th>날짜</th><th>종류</th><th>낸 사람</th><th>부담</th><th>항목</th><th></th></tr></thead>
              <tbody>${list.map((p) => `<tr>
                <td>${input("pay", p.id, "done", { kind: "check", label: `${p.label} 냈음` })}</td>
                <td>${input("pay", p.id, "label", { label: "결제 이름" })}</td>
                <td>${input("pay", p.id, "amount", { kind: "number", label: "금액" })}</td>
                <td>${input("pay", p.id, "date", { kind: "date", label: "결제일" })}</td>
                <td>${pick(`data-k="pay/${p.id}/kind"`, p.kind, PAY_KINDS.map((k) => [k, k]), "종류")}</td>
                <td>${pick(`data-k="pay/${p.id}/payer"`, p.payer, PAYERS(), "낸 사람")}</td>
                <td>${pick(`data-k="pay/${p.id}/split"`, p.split, SPLITS(), "부담")}</td>
                <td>${pick(`data-k="pay/${p.id}/item"`, p.item, items, "예산 항목")}</td>
                <td>${delButton("pay", p.id)}</td></tr>`).join("")}</tbody>
            </table></div>` : '<p class="empty">아직 결제 내역이 없어요.</p>'}
          </section>
          ${[["기본 항목", rows.filter((r) => !r.hidden)], ["놓치기 쉬운 추가 비용", rows.filter((r) => r.hidden)]].map(([title, group]) => `
          <section class="card"><h2>${title}</h2>${group.map((r) => {
            const off = skipped(r.id);
            const paid = paidFor(r.id);
            const note = [r.hint, paid ? `낸 돈 ${won(paid)}` : "", !off && costOf(r).from === "typical" ? `보통 ${won(r.typical)} 정도` : ""].filter(Boolean).join(" · ");
            return `<div class="cost ${off ? "off" : ""}">
              <div class="name"><b>${esc(r.name)}</b>${note ? `<small>${esc(note)}</small>` : ""}</div>
              ${off ? "" : `<label>예상${input("budget", r.id, "estimate", { kind: "number", label: `${r.name} 예상`, placeholder: r.typical ? `${r.typical}` : "" })}</label>
              <label>확정${input("budget", r.id, "actual", { kind: "number", label: `${r.name} 확정`, placeholder: r.id === "b-trip" && tripBooked() ? `${tripBooked()}` : "" })}</label>`}
              <label class="skip">${input("budget", r.id, "skip", { kind: "check", label: `${r.name} 해당 없음` })} 해당 없음</label>
              ${r.custom ? delButton("budget", r.id) : ""}
            </div>`;
          }).join("")}</section>`).join("")}
          <form class="add" data-add="budget"><input name="name" required placeholder="새 예산 항목" aria-label="새 예산 항목"><button>추가</button></form>`;
      },
      live() {
        const t = budgetTotals();
        const over = t.target && t.expected > t.target;
        const s = Settle.settle(payments(), groomPercent());
        const [from, to] = s.net > 0 ? [bride(), groom()] : [groom(), bride()];
        return { totals: `<div class="figures">
            <div><small>총 비용 (확정)</small><b>${won(t.expected)}</b></div>
            <div><small>총 비용 (예상)</small><b>${won(t.planned)}</b></div>
            <div><small>낸 돈</small><b>${won(t.paid)}</b></div>
            <div><small>앞으로 낼 돈</small><b>${won(Math.max(0, t.expected - t.paid))}</b></div>
          </div><p class="hint">예상은 확정 ${won(t.actual)} + 내가 적은 예상 ${won(t.estimate)} + 아직 안 적은 항목의 보통 금액 ${won(t.typical)}</p>
          <p class="hint">확정한 예식 비용 ${won(t.expected - t.big)} · 예물·혼수·신혼여행 ${won(t.big)}</p>
          ${t.unknown ? `<p class="warn">금액을 아직 모르는 추가 비용 ${t.unknown}개가 있어요. 실제 총액은 이보다 커져요.</p>` : ""}
          ${t.target ? `${bar((t.expected / t.target) * 100)}<p class="${over ? "warn" : "hint"}">${over
            ? `목표를 ${won(t.expected - t.target)} 넘었어요.` : `목표까지 ${won(t.target - t.expected)} 여유가 있어요.`}</p>` : ""}`,
          settle: `<div class="figures">
            <div><small>${esc(groom())} 낸 돈</small><b>${won(s.groomPaid)}</b></div>
            <div><small>${esc(bride())} 낸 돈</small><b>${won(s.bridePaid)}</b></div>
            <div><small>공동 통장·부모님</small><b>${won(s.otherPaid)}</b></div>
          </div>${s.net
            ? `<p class="due-pay">${esc(from)} → ${esc(to)} <b>${won(Math.abs(s.net))}</b></p>
               <button type="button" data-settle="${s.net}">보냈어요 · 정산 완료로 기록</button>`
            : '<p class="hint">지금은 서로 주고받을 돈이 없어요.</p>'}` };
      },
    },

    guests: {
      render() {
        const ids = store.ids("guest").sort();
        const sides = [["groom", groom()], ["bride", bride()]];
        return `<header class="page"><h1>하객 · 축의금</h1><p>예식 후에는 받은 축의금과 감사 인사를 여기에 기록해요.</p></header>
          <section class="card">
            <label>홀 최소 보증인원${input("meta", "main", "guarantee", { kind: "number", label: "보증인원" })}</label>
            <div id="totals"></div>
          </section>
          <form class="add" data-add="guest">
            <select name="side" aria-label="어느 쪽">${sides.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join("")}</select>
            <input name="name" required placeholder="이름 또는 모임" aria-label="이름">
            <input name="count" type="number" min="1" value="1" aria-label="인원">
            <button>추가</button>
          </form>
          <section class="card scroll">${ids.length ? `<table>
            <thead><tr><th>이름</th><th>쪽</th><th>인원</th><th>관계</th><th>전달</th><th>참석</th><th>축의(만원)</th><th>감사 인사</th><th></th></tr></thead>
            <tbody>${ids.map((id) => `<tr>
              <td>${input("guest", id, "name", { label: "이름" })}</td>
              <td><select data-k="guest/${id}/side" aria-label="어느 쪽">${sides.map(([v, l]) =>
                `<option value="${v}" ${v === store.get("guest", id, "side") ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></td>
              <td>${input("guest", id, "count", { kind: "number", label: "인원" })}</td>
              <td>${input("guest", id, "relation", { placeholder: "친척·직장·친구", label: "관계" })}</td>
              <td>${input("guest", id, "invited", { kind: "check", label: "청첩장 전달" })}</td>
              <td>${select("guest", id, "attend", ["미정", "참석", "불참"], "참석 여부")}</td>
              <td>${input("guest", id, "gift", { kind: "number", label: "축의금" })}</td>
              <td>${input("guest", id, "thanked", { kind: "check", label: "감사 인사 완료" })}</td>
              <td>${delButton("guest", id)}</td></tr>`).join("")}</tbody>
          </table>` : '<p class="empty">아직 하객이 없어요.</p>'}</section>`;
      },
      live() {
        const g = guestTotals();
        const need = num(meta("guarantee"));
        return { totals: `<div class="figures">
            <div><small>${esc(groom())} 쪽</small><b>${g.groom}명</b></div>
            <div><small>${esc(bride())} 쪽</small><b>${g.bride}명</b></div>
            <div><small>참석 확정</small><b>${g.attending}명</b></div>
          </div><p class="${need && g.total < need ? "warn" : "hint"}">불참을 뺀 예상 ${g.total}명 · 청첩장 전달 ${g.invited}명${need
            ? ` · 보증인원 대비 ${g.total - need >= 0 ? "+" : ""}${g.total - need}명` : ""}</p>
          <div class="figures">
            <div><small>${esc(groom())} 쪽 축의</small><b>${won(g.giftGroom)}</b></div>
            <div><small>${esc(bride())} 쪽 축의</small><b>${won(g.giftBride)}</b></div>
            <div><small>축의 합계</small><b>${won(g.giftGroom + g.giftBride)}</b></div>
          </div>${g.thanks ? `<p class="warn">감사 인사를 아직 안 한 분이 ${g.thanks}건 있어요.</p>` : ""}` };
      },
    },

    day: {
      render() {
        const time = meta("time");
        const at = (offset) => {
          if (!/^\d{2}:\d{2}$/.test(time)) return offset ? `${offset > 0 ? "+" : "−"}${Math.abs(offset)}분` : "예식";
          const total = (Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) + offset + 1440) % 1440;
          return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
        };
        return `<header class="page"><h1>당일 담당표</h1><p>${meta("date") ? `${longDate(meta("date"))} ${esc(time)} ${esc(venue())}` : "예식일과 시간은 홈에서 넣어요."}</p></header>
          <section class="card"><h2>당일 시간표</h2>
            <ul class="agenda">${TIMELINE.map(([offset, what]) => `<li><b class="clock">${at(offset)}</b><span class="what">${esc(what)}</span></li>`).join("")}</ul>
            <p class="hint">일반적인 기준이에요. 예식장 안내에 맞춰 확인하세요.</p>
          </section>
          <section class="card"><h2>누가 맡나요</h2><div id="roleState"></div>
            ${roles().map((r) => {
              const phone = String(store.get("role", r.id, "phone")).replace(/[^0-9+]/g, "");
              return `<div class="role"><b>${esc(r.name)}</b>
                ${input("role", r.id, "person", { placeholder: "담당자", label: `${r.name} 담당자` })}
                ${input("role", r.id, "phone", { kind: "tel", placeholder: "연락처", label: `${r.name} 연락처` })}
                ${input("role", r.id, "memo", { placeholder: "메모", label: `${r.name} 메모` })}
                ${phone ? `<a href="tel:${phone}">전화</a>` : ""}
                ${delButton("role", r.id)}</div>`;
            }).join("")}
            <button type="button" data-copy-roles>담당표 복사 (카톡으로 보내기)</button> <small id="copied" role="status"></small>
          </section>
          <form class="add" data-add="role"><input name="name" required placeholder="새 역할" aria-label="새 역할"><button>추가</button></form>`;
      },
      live() {
        const open = roles().filter((r) => !String(store.get("role", r.id, "person")).trim()).length;
        return { roleState: open ? `<p class="warn">담당이 정해지지 않은 역할 ${open}개</p>` : '<p class="hint">모든 역할에 담당이 있어요.</p>' };
      },
    },

    guide: {
      render() {
        return `<header class="page"><h1>준비 가이드</h1><p>일반적인 안내예요. 조건은 업체와 계약서로 꼭 확인하세요.</p></header>
          <div class="chips">${GUIDES.map((g) => `<a class="chip" href="#guide-${g.id}">${esc(g.title)}</a>`).join("")}</div>
          ${GUIDES.map((g) => `<section class="card" id="guide-${g.id}"><h2>${esc(g.title)}</h2><p class="hint">${esc(g.intro)}</p>
            ${g.parts.map(([h, items]) => `<h3>${esc(h)}</h3><ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`).join("")}
            <label>우리 메모${input("guide", g.id, "memo", { kind: "area", placeholder: "알아본 내용을 적어 두세요" })}</label>
          </section>`).join("")}`;
      },
    },

    history: {
      render() {
        const head = '<header class="page"><h1>이전 버전</h1><p>저장할 때마다 기록이 남아요. 골라서 그때 내용으로 되돌릴 수 있어요.</p></header>';
        if (noToken()) return `${head}<section class="card alert"><b>기록을 볼 수 없어요</b><p>${NO_TOKEN}</p></section>`;
        if (!versions) return `${head}<p class="empty">기록을 읽는 중…</p>`;
        if (historyError) return `${head}<section class="card alert"><b>${esc(historyError)}</b></section>`;
        return `${head}<section class="card"><ul class="agenda">${versions.map((v, i) => {
          const manual = v.message.startsWith("직접 저장");
          const restored = v.message.startsWith("이전 버전");
          return `<li><span class="kind ${manual ? "event" : restored ? "trip" : ""}">${manual ? "직접 저장" : restored ? "되돌림" : "자동"}</span>
            <span class="what">${esc(stamp(v.date))}${restored ? `<br><small>${esc(v.message)}</small>` : ""}</span>
            ${i ? `<button type="button" class="chip" data-restore="${esc(v.sha)}">불러오기</button>` : '<small>지금 버전</small>'}</li>`;
        }).join("") || '<li class="hint">아직 기록이 없어요.</li>'}</ul>
          <p class="hint">불러와도 기록은 지워지지 않아서 다시 돌아올 수 있어요. 청첩장 사진은 기록에 포함되지 않아요.</p></section>`;
      },
    },

    admin: {
      render() {
        const head = '<header class="page"><h1>관리자</h1><p>동기화 연결과 비밀번호를 관리해요.</p></header>';
        if (!adminOpen()) return `${head}<section class="card"><form class="stack" data-admin>
            <label>관리자 비밀번호<input name="pw" type="password" inputmode="numeric" required autocomplete="off"></label>
            <button>열기</button><p class="warn" id="adminError"></p>
          </form></section>`;
        return `${head}
          <section class="card"><h2>둘이 함께 쓰기 (동기화)</h2>
            <p>입력한 내용은 이 기기에 먼저 남고, 저장을 눌러야 올라가요. 아래를 연결하면 <b>비공개</b> GitHub 저장소를 통해 두 사람의 기기가 같은 내용을 봐요.</p>
            <ol>
              <li>GitHub → Settings → Developer settings → Fine-grained tokens 에서 새 토큰 만들기</li>
              <li>Repository access: 데이터 저장소 <b>하나만</b> 선택</li>
              <li>Permissions → Contents: <b>Read and write</b></li>
              <li>두 기기에 같은 저장소 이름과 토큰 넣기</li>
            </ol>
            <form class="stack" data-connect>
              <label>데이터 저장소 (계정/이름)<input name="repo" required pattern="[A-Za-z0-9_.\\-]+/[A-Za-z0-9_.\\-]+" value="${esc(local.repo || defaultRepo())}" placeholder="account/wedding-plan-data"></label>
              <label>토큰<input name="token" type="password" ${local.token ? "" : "required"} autocomplete="off" placeholder="${local.token ? "저장됨 (바꾸려면 새로 입력)" : "github_pat_..."}"></label>
              <div class="row"><button>연결하고 맞추기</button>${local.token ? '<button type="button" class="ghost" data-disconnect>로그아웃</button>' : ""}</div>
            </form>
            <p class="hint">토큰은 비밀번호처럼 다뤄 주세요. 이 브라우저에만 저장되고 GitHub 말고는 어디에도 보내지 않아요.</p>
          </section>
          ${noToken() ? "" : `<section class="card"><h2>비밀번호 만들기</h2>
            <p>4자리 비밀번호를 정해 주세요. 사이트에 한 번 반영되면 다른 기기에서 비밀번호만으로 들어갈 수 있어요.</p>
            <p class="warn">반영한 값은 누구나 내려받을 수 있고 4자리는 다 넣어 보면 풀려요. 결혼식 뒤에는 GitHub 에서 토큰을 폐기하세요.</p>
            <form class="stack" data-pin>
              <label>비밀번호 4자리<input name="pin" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autocomplete="off"></label>
              <button>비밀번호 저장</button>
            </form>
          </section>`}
          ${noToken() ? "" : `<section class="card"><h2>구글 지도 키</h2>
            <p>신혼여행 지도에 쓰는 키예요. 공개 사이트가 아니라 <b>비공개 저장소의 maps.json</b>에 저장돼요.</p>
            <ol>
              <li>Google Cloud 콘솔에서 프로젝트를 만들고 결제 계정을 연결</li>
              <li>API 및 서비스 → 라이브러리에서 <b>Maps JavaScript API</b>와 <b>Geocoding API</b> 사용 설정</li>
              <li>사용자 인증 정보 → API 키 만들기</li>
              <li>키 제한: 애플리케이션 제한은 <b>웹사이트</b>, 주소는 <code>https://babamba2.github.io/*</code>. API 제한은 위 두 개만</li>
            </ol>
            <form class="stack" data-mapkey>
              <label>API 키<input name="key" type="password" required autocomplete="off" placeholder="${localStorage.getItem("wedding-plan:maps-key") ? "저장됨 (바꾸려면 새로 입력)" : "AIza..."}"></label>
              <button>키 저장</button>
            </form>
          </section>`}
          <p><button type="button" class="ghost" data-admin-close>관리자 화면 닫기</button></p>`;
      },
    },
    settings: {
      render() {
        return `<header class="page"><h1>설정</h1></header>
          <section class="card"><h2>테마</h2>
            <p class="hint">이 기기에만 적용돼요. 신랑과 신부가 서로 다르게 골라도 돼요.</p>
            <div class="themes">${themes().map(([id, name, ...colors]) => `<button type="button" data-theme-pick="${id}" class="${currentTheme() === id ? "on" : ""}" aria-pressed="${currentTheme() === id}">
              <i>${colors.map((c) => `<span style="background:${c}"></span>`).join("")}</i>${name}</button>`).join("")}</div>
          </section>
          <section class="card"><h2>휴대폰에서 쓰기</h2>
            <ul>
              <li><b>아이폰(Safari)</b>: 공유 버튼 → 홈 화면에 추가</li>
              <li><b>갤럭시(삼성 인터넷)</b>: 메뉴(≡) → 현재 페이지 추가 → 홈 화면</li>
              <li>홈 화면에서 연 뒤 저장이 비어 있으면 비밀번호를 한 번 더 넣어 주세요. 아이폰은 Safari와 저장 공간이 달라요.</li>
              <li>캘박 파일은 받은 뒤 열어서 캘린더에 추가해요. 홈 화면 앱에서 안 되면 Safari에서 해 주세요.</li>
            </ul>
          </section>
          <section class="card"><h2>백업</h2>
            <p>파일로 내려받아 보관하거나, 상대가 보낸 파일을 합칠 수 있어요. 같은 칸은 나중에 고친 쪽이 남아요.</p>
            <div class="row">
              <button type="button" data-export>백업 파일 받기</button>
              <label class="file">백업 파일 합치기<input type="file" accept="application/json,.json" data-import></label>
            </div>
          </section>
          <p><a href="#admin">관리자 화면 (동기화·비밀번호) →</a></p>`;
      },
    },
  };

  // github.io 에서 열었다면 "계정/wedding-plan-data" 를 기본값으로 쓴다.
  function defaultRepo() {
    const m = location.hostname.match(/^([^.]+)\.github\.io$/);
    return m ? `${m[1]}/wedding-plan-data` : "";
  }

  // ---------- 그리기 ----------
  let pendingRender = false;

  const route = () => {
    const h = location.hash.slice(1) || "home";
    const name = h.startsWith("guide-") ? "guide" : h;
    return { name: VIEWS[name] ? name : "home", anchor: h.startsWith("guide-") ? h : "" };
  };

  function refreshLive() {
    const n = dday();
    document.getElementById("dday").textContent = n === null ? "예식일 입력" : dLabel(n);
    document.getElementById("dday").href = n === null ? "#home" : "#calendar";
    const live = VIEWS[route().name].live;
    if (!live) return;
    for (const [id, html] of Object.entries(live())) {
      const el = document.getElementById(id);
      if (el) el.innerHTML = html;
    }
  }

  // 글을 쓰는 중에는 화면을 갈아엎지 않는다.
  const typing = () => {
    const el = document.activeElement;
    return main.contains(el) && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !["checkbox", "file", "submit"].includes(el.type)));
  };

  function render() {
    if (typing()) { pendingRender = true; refreshLive(); return; }
    pendingRender = false;
    const { name } = route();
    main.innerHTML = VIEWS[name].render();
    refreshLive();
    decorate(name);
    if (name === "trip") drawTripMap();
    document.querySelectorAll("nav a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === `#${name}`));
    moreButton.classList.toggle("on", Boolean(nav.querySelector("a.extra.on")));
  }

  const nav = document.querySelector("nav");
  const moreButton = nav.querySelector(".morebtn");
  const openMenu = (open) => {
    nav.classList.toggle("open", open);
    moreButton.setAttribute("aria-expanded", String(open));
  };
  moreButton.addEventListener("click", () => openMenu(!nav.classList.contains("open")));
  addEventListener("click", (e) => { if (!nav.contains(e.target)) openMenu(false); });
  main.addEventListener("toggle", (e) => { if (e.target.id === "info") infoOpen = e.target.open; }, true);

  function navigate() {
    openMenu(false);
    document.activeElement?.blur?.();
    // 화면을 옮길 때만 등장 효과를 준다. 입력 중 다시 그릴 때는 주지 않는다.
    main.classList.add("enter");
    clearTimeout(navigate.timer);
    navigate.timer = setTimeout(() => main.classList.remove("enter"), 700);
    render();
    if (route().name === "history") { versions = null; render(); loadHistory(); }
    const { anchor } = route();
    if (anchor) document.getElementById(anchor)?.scrollIntoView();
    else scrollTo(0, 0);
  }

  // ---------- 동기화 ----------
  let message = ""; // 다음 저장에 남길 기록 이름
  let running = Promise.resolve(true);

  const badge = (text, cls = "") => { syncBadge.textContent = text; syncBadge.className = cls; };

  // 겹치지 않게 차례로 맞춘다. 성공하면 true.
  // GitHub 에 올리는 건 저장 버튼을 눌렀을 때뿐이다(push). 나머지는 상대가 저장한 것만 받아 온다.
  const sync = (push = false) => (running = running.then(() => runSync(push)));
  const PENDING_KEY = "wedding-plan:pending";
  // 아직 올리지 않은 수정이 있는지. 새로 고쳐도 잊지 않게 기기에 적어 둔다.
  let pending = localStorage.getItem(PENDING_KEY) === "1";
  const UNSAVED = "저장 안 함 · 저장을 눌러 주세요";
  function setPending(on) {
    pending = on;
    if (on) localStorage.setItem(PENDING_KEY, "1"); else localStorage.removeItem(PENDING_KEY);
    saveButton.classList.toggle("dirty", on);
  }

  async function runSync(push) {
    if (!local.token || !local.repo) { badge("이 기기에만 저장"); return false; }
    badge("맞추는 중…");
    try {
      const label = message || undefined;
      if (await Store.syncWithGitHub(store, local, undefined, label, { push })) render();
      if (!push) { if (pending) badge(UNSAVED, "warn"); else badge("동기화됨", "ok"); return true; }
      if (label === message) message = "";
      setPending(false);
      badge("동기화됨", "ok");
      return true;
    } catch (e) {
      badge(e.status ? e.message : "연결 실패 · 이 기기에는 저장됨", "warn");
      return false;
    }
  }

  // ---------- 저장 버튼과 이전 버전 ----------
  const saveButton = document.getElementById("save");
  saveButton.classList.toggle("dirty", pending);
  const toast = document.getElementById("toast");

  function notify(html, cls = "") {
    toast.innerHTML = html;
    toast.className = `toast ${cls}`;
    toast.hidden = false;
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => { toast.hidden = true; }, cls === "error" ? 8000 : 4000);
  }

  const noToken = () => !local.token || !local.repo;
  const NO_TOKEN = 'GitHub 토큰이 없어요. <a href="#admin">관리자 화면에서 연결하기</a>';

  // 관리자 화면 잠금. 화면만 가리는 장치이고, 이 탭을 닫으면 다시 잠긴다.
  const ADMIN_HASH = "a1094d36088680e4ec53cc4d35d319ee506ec44f6c8661c8334dddc8025e1979";
  const ADMIN_KEY = "wedding-plan:admin";
  const adminOpen = () => { try { return sessionStorage.getItem(ADMIN_KEY) === "1"; } catch { return false; } };
  async function checkAdmin(pw) {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`wedding-plan-admin:${pw}`));
    return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("") === ADMIN_HASH;
  }

  async function save() {
    document.activeElement?.blur?.();
    if (noToken()) {
      badge("저장 안 됨 · 토큰 없음", "warn");
      notify(`<b>저장 실패</b><br>${NO_TOKEN}<br><small>입력한 내용은 이 기기에만 남아 있어요.</small>`, "error");
      return;
    }
    saveButton.disabled = true;
    saveButton.textContent = "저장 중";
    message = "직접 저장";
    store.set("meta", "main", "savedAt", Date.now());
    const ok = await sync(true);
    saveButton.disabled = false;
    saveButton.textContent = "저장";
    if (ok) notify('저장했어요. <a href="#history">이전 버전 보기</a>');
    else notify(`<b>저장 실패</b><br>${esc(syncBadge.textContent)} <a href="#settings">설정 확인</a>`, "error");
    versions = null;
    if (route().name === "history") loadHistory();
  }
  // 저장은 비밀번호(관리자 비밀번호와 같다)를 넣어야 한다. 화면에서 막는 장치일 뿐이다.
  const saveGate = document.getElementById("saveLock");
  const saveLockPw = document.getElementById("saveLockPw");
  const saveLockWarn = document.getElementById("saveLockWarn");
  saveButton.addEventListener("click", () => {
    if (noToken()) { save(); return; }
    saveLockPw.value = "";
    saveLockWarn.hidden = true;
    saveGate.showModal();
    saveLockPw.focus();
  });
  document.getElementById("saveLockCancel").addEventListener("click", () => saveGate.close());
  document.getElementById("saveLockForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!(await checkAdmin(saveLockPw.value))) {
      saveLockWarn.hidden = false;
      saveLockPw.select();
      return;
    }
    saveGate.close();
    save();
  });
  toast.addEventListener("click", () => { toast.hidden = true; });

  let versions = null; // 저장 기록 (아직 안 읽었으면 null)
  let historyError = "";

  async function loadHistory() {
    if (noToken()) return;
    historyError = "";
    try {
      versions = await Store.listVersions(local);
    } catch (e) {
      versions = [];
      historyError = e.status ? e.message : "기록을 읽지 못했어요. 인터넷 연결을 확인하세요.";
    }
    if (route().name === "history") render();
  }

  const stamp = (iso) => new Date(iso).toLocaleString("ko-KR", { month: "long", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit" });

  async function restoreVersion(sha) {
    const version = versions.find((v) => v.sha === sha);
    notify("불러오는 중…");
    try {
      const snapshot = await Store.loadVersion(local, sha);
      // 상대가 방금 고친 것까지 받은 뒤에 되돌려야 빠지는 칸이 없다.
      if (!(await sync())) throw new Error("sync");
      message = `이전 버전 불러오기 (${stamp(version.date)})`;
      const count = store.restore(snapshot);
      if (!count) message = "";
      notify(count ? `${stamp(version.date)} 버전을 불러왔어요. ${count}칸이 바뀌었어요.<br>저장을 눌러야 상대에게도 반영돼요.` : "지금 내용과 같은 버전이에요.");
      versions = null;
      render();
      loadHistory();
    } catch {
      notify("<b>불러오지 못했어요.</b><br>잠시 뒤에 다시 해 주세요.", "error");
    }
  }


  // ---------- 로그인 ----------
  // 토큰이 없으면 첫 화면만 보여 준다. 파일을 숨기는 것은 아니어서, 감출 것은 비공개 저장소에 둔다.
  const loginBox = document.getElementById("login");
  const tokenForm = document.getElementById("tokenForm");
  const pinForm = document.getElementById("pinForm");

  function gate() {
    const locked = noToken();
    document.body.classList.toggle("locked", locked);
    loginBox.hidden = !locked;
    if (!locked) return;
    pinForm.hidden = !window.LOCK;
    tokenForm.hidden = Boolean(window.LOCK);
    tokenForm.elements.repo.value = local.repo || defaultRepo();
  }

  // 토큰이 실제로 통하는지 확인하고 들어간다. 안 되면 이유를 돌려준다.
  async function enter(repo, token) {
    let res;
    try {
      res = await fetch(`https://api.github.com/repos/${repo}`,
        { headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" }, cache: "no-store" });
    } catch { return "연결하지 못했어요. 인터넷 연결을 확인하세요."; }
    if (res.status === 401) return "토큰이 틀렸거나 만료됐어요.";
    if (!res.ok) return "저장소를 열 수 없어요. 저장소 이름과 토큰의 접근 대상을 확인하세요.";
    if (!(await res.json()).private) return "비공개 저장소를 넣어 주세요.";
    local.repo = repo;
    local.token = token;
    saveLocal();
    tokenForm.reset();
    pinForm.reset();
    gate();
    applyTheme();
    navigate();
    sync();
    loadStickers();
    return "";
  }

  async function submitLogin(form, run) {
    const button = form.querySelector("button");
    const error = form.querySelector(".warn");
    button.disabled = true;
    error.textContent = "";
    error.textContent = await run();
    button.disabled = false;
  }

  tokenForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const { repo, token } = tokenForm.elements;
    submitLogin(tokenForm, () => enter(repo.value.trim(), token.value.trim()));
  });

  pinForm.addEventListener("submit", (e) => {
    e.preventDefault();
    submitLogin(pinForm, async () => {
      let value;
      try { value = await Pin.open(pinForm.elements.pin.value, window.LOCK); } catch { return "비밀번호가 달라요."; }
      return enter(value.repo, value.token);
    });
  });

  pinForm.querySelector("[data-use-token]").addEventListener("click", () => {
    pinForm.hidden = true;
    tokenForm.hidden = false;
  });

  // 잠근 값은 비공개 저장소의 lock.json 에 둔다. 사이트의 js/lock.js 로 한 번 옮겨야 다른 기기에서 쓸 수 있다.
  async function saveLock(pin) {
    const url = `https://api.github.com/repos/${local.repo}/contents/lock.json`;
    const headers = { Authorization: `Bearer ${local.token}`, Accept: "application/vnd.github+json" };
    const old = await fetch(url, { headers, cache: "no-store" });
    if (old.status !== 200 && old.status !== 404) throw new Error(old.status);
    const sha = old.status === 200 ? (await old.json()).sha : undefined;
    const box = await Pin.seal(pin, { repo: local.repo, token: local.token });
    const res = await fetch(url, { method: "PUT", headers,
      body: JSON.stringify({ message: "비밀번호 설정", content: Store.toBase64(JSON.stringify(box)), sha }) });
    if (!res.ok) throw new Error(res.status);
  }

  // ---------- 이벤트 ----------
  function write(el) {
    const [type, id, field] = el.dataset.k.split("/");
    store.set(type, id, field, el.type === "checkbox" ? el.checked : el.value);
  }

  store.onLocalChange(() => { if (!local.token) return; setPending(true); badge(UNSAVED, "warn"); });

  main.addEventListener("input", (e) => {
    if (!e.target.dataset.k) return;
    write(e.target);
    refreshLive();
  });

  main.addEventListener("change", (e) => {
    const el = e.target;
    if (el.dataset.k) {
      write(el);
      if (el.type === "checkbox" || el.tagName === "SELECT") render();
      else pendingRender = true;
    } else if (el.matches("[data-photos]")) {
      addPhotos([...el.files]);
    } else if (el.matches("[data-import]") && el.files[0]) {
      el.files[0].text().then((text) => {
        const data = Store.clean(JSON.parse(text));
        if (!Object.keys(data).length) throw new Error("empty");
        store.absorb(data);
        setPending(true);
        badge(UNSAVED, "warn");
        alert("백업 내용을 합쳤어요.");
      }).catch(() => alert("읽을 수 없는 파일이에요."));
      el.value = "";
    }
  });

  main.addEventListener("focusout", () => setTimeout(() => { if (pendingRender && !typing()) render(); }, 150));

  main.addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.target;
    const values = Object.fromEntries(new FormData(form));
    if (form.matches("[data-admin]")) {
      checkAdmin(values.pw).then((ok) => {
        if (!ok) { document.getElementById("adminError").textContent = "비밀번호가 달라요."; form.reset(); return; }
        try { sessionStorage.setItem(ADMIN_KEY, "1"); } catch { /* 이번 화면에서만 연다 */ }
        document.activeElement.blur();
        render();
      });
      return;
    }
    if (form.matches("[data-connect]")) {
      local.repo = values.repo.trim();
      local.token = values.token.trim() || local.token;
      setTimeout(() => { applyTheme(); render(); loadStickers(); });
      saveLocal();
      document.activeElement.blur();
      render();
      sync();
      return;
    }
    if (form.matches("[data-mapkey]")) {
      TripMap.saveKey(local, values.key).then(() => {
        form.reset();
        document.activeElement.blur();
        notify('지도 키를 저장했어요. <a href="#trip">신혼여행 지도 보기</a>');
        render();
      }).catch(() => notify("<b>저장하지 못했어요.</b><br>인터넷 연결을 확인하고 다시 해 주세요.", "error"));
      return;
    }
    if (form.matches("[data-pin]")) {
      saveLock(values.pin).then(() => {
        form.reset();
        document.activeElement.blur();
        notify("비밀번호를 저장했어요.");
      }).catch(() => notify("<b>저장하지 못했어요.</b><br>인터넷 연결을 확인하고 다시 해 주세요.", "error"));
      return;
    }
    const type = form.dataset.add;
    const id = newId();
    if (type === "task") values.before = PHASE_DAYS[values.phase];
    if (["task", "budget", "decision", "role", "pack"].includes(type)) values.custom = true;
    if (type === "pay") {
      // 낸 사람이 정해졌고 날짜가 지났거나 오늘이면 이미 낸 것으로 본다.
      values.done = values.date !== "" && values.date <= toIso(new Date());
      values.split = "both";
    }
    for (const [field, value] of Object.entries(values)) store.set(type, id, field, value);
    if (type === "event") {
      picked = values.date;
      month = picked.slice(0, 7);
    }
    document.activeElement.blur();
    render();
  });

  main.addEventListener("click", (e) => {
    const el = e.target.closest("button");
    if (!el) return;
    if (el.dataset.photoDel) {
      const list = photos();
      list.splice(Number(el.dataset.photoDel), 1);
      savePhotos(list);
      render();
    } else if (el.dataset.copy) {
      navigator.clipboard.writeText(el.dataset.copy).then(() => { el.textContent = "복사됨"; });
    } else if (el.matches("[data-invite-export]")) {
      download("invitation.html", Invite.page(inviteData(), photos()), "text/html;charset=utf-8");
    } else if (el.dataset.restore) {
      // 두 번 눌러야 되돌린다.
      if (!el.classList.contains("sure")) {
        el.classList.add("sure");
        el.textContent = "한 번 더";
        setTimeout(() => { el.classList.remove("sure"); el.textContent = "불러오기"; }, 3000);
        return;
      }
      el.disabled = true;
      restoreVersion(el.dataset.restore);
    } else if (el.matches("[data-del]")) {
      // 두 번 눌러야 지워진다.
      if (!el.classList.contains("sure")) {
        el.classList.add("sure");
        el.textContent = "한 번 더";
        setTimeout(() => { el.classList.remove("sure"); el.textContent = "삭제"; }, 3000);
        return;
      }
      store.remove(...el.dataset.del.split("/"));
      render();
    } else if (el.matches("[data-copy-roles]")) {
      const done = (text) => { document.getElementById("copied").textContent = text; };
      navigator.clipboard.writeText(rolesText()).then(() => done("복사했어요."), () => done("복사하지 못했어요."));
    } else if (el.dataset.settle) {
      const net = Number(el.dataset.settle);
      const record = { label: "정산 송금", amount: Math.abs(net), kind: "정산", payer: net > 0 ? "bride" : "groom", date: toIso(new Date()), done: true };
      const id = newId();
      for (const [field, value] of Object.entries(record)) store.set("pay", id, field, value);
      render();
    } else if (el.dataset.ics) {
      const all = el.dataset.ics === "all";
      const list = all ? toExport() : calendarItems().filter((i) => i.uid === el.dataset.ics).map(forPhone);
      download(all ? "wedding-plan.ics" : `${el.dataset.ics}.ics`, Ics.buildIcs(list), "text/calendar;charset=utf-8");
    } else if (el.dataset.week) {
      picked = el.dataset.week;
      month = picked.slice(0, 7);
      location.hash = "calendar";
    } else if (el.dataset.day) {
      picked = el.dataset.day;
      render();
    } else if (el.dataset.month) {
      const [y, m] = month.split("-").map(Number);
      month = toIso(new Date(y, m - 1 + Number(el.dataset.month), 1)).slice(0, 7);
      picked = `${month}-01`;
      render();
    } else if (el.dataset.go) {
      picked = el.dataset.go;
      month = picked.slice(0, 7);
      render();
    } else if (el.dataset.inviteTheme) {
      store.set("invite", "main", "theme", el.dataset.inviteTheme);
      render();
    } else if (el.dataset.themePick) {
      local.theme = el.dataset.themePick;
      saveLocal();
      applyTheme();
      render();
    } else if (el.dataset.filter) {
      local.filter = el.dataset.filter;
      saveLocal();
      render();
    } else if (el.matches("[data-admin-close]")) {
      try { sessionStorage.removeItem(ADMIN_KEY); } catch { /* 무시 */ }
      location.hash = "settings";
    } else if (el.matches("[data-disconnect]")) {
      delete local.token;
      TripMap.forget();
      stickers = [];
      localStorage.removeItem(STICKERS_KEY);
      applyTheme();
      saveLocal();
      badge("이 기기에만 저장");
      render();
      gate();
    } else if (el.matches("[data-export]")) {
      download(`wedding-plan-${toIso(new Date())}.json`, JSON.stringify(store.all(), null, 1), "application/json");
    }
  });

  // 같은 기기의 다른 탭에서 고친 내용 반영
  addEventListener("storage", (e) => {
    if (e.key === DATA_KEY && e.newValue && store.absorb(JSON.parse(e.newValue))) render();
  });
  addEventListener("hashchange", navigate);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") { render(); sync(); }
  });
  // 저장하지 않은 채 떠나려 하면 브라우저가 한 번 묻는다.
  window.addEventListener("beforeunload", (e) => { if (pending && local.token) e.preventDefault(); });
  setInterval(() => { if (document.visibilityState === "visible" && local.token) sync(); }, 45000);

  // 카카오톡 안의 브라우저는 저장 공간이 따로이고 파일을 받지 못하는 경우가 있다.
  if (/KAKAOTALK/i.test(navigator.userAgent)) {
    document.getElementById("inapp").hidden = false;
    document.getElementById("inapp-open").href = `kakaotalk://web/openExternal?url=${encodeURIComponent(location.origin + location.pathname)}`;
  }

  gate();
  applyTheme();
  navigate();
  sync();
  localStorage.removeItem("wedding-plan:sticker"); // 예전 한 장짜리 저장분
  loadStickers();
})();
