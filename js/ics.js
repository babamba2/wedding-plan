// 캘박: 휴대폰 캘린더에 넣기 위한 .ics 파일과 구글 캘린더 링크
(function (root) {
  "use strict";

  const compact = (iso) => iso.replace(/-/g, "");
  const nextDay = (iso) => {
    const d = new Date(`${iso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  };
  const escapeText = (v) => String(v).replace(/\\/g, "\\\\").replace(/[;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

  // 한 줄은 75바이트까지. 넘으면 다음 줄을 공백으로 시작한다.
  function fold(line) {
    const bytes = new TextEncoder();
    let out = "";
    let size = 0;
    for (const ch of line) {
      const n = bytes.encode(ch).length;
      if (size + n > 75) {
        out += "\r\n ";
        size = 1;
      }
      out += ch;
      size += n;
    }
    return out;
  }

  // 시간이 있으면 1시간짜리, 없으면 하루 종일 일정
  function span(item) {
    if (!/^\d{2}:\d{2}$/.test(item.time || "")) return { allDay: true, start: compact(item.date), end: compact(nextDay(item.date)) };
    const end = new Date(`${item.date}T${item.time}:00Z`);
    end.setUTCHours(end.getUTCHours() + 1);
    return { allDay: false, start: `${compact(item.date)}T${item.time.replace(":", "")}00`,
      end: end.toISOString().slice(0, 19).replace(/[-:]/g, "") };
  }

  function buildIcs(items, now = new Date()) {
    const stamp = now.toISOString().slice(0, 19).replace(/[-:]/g, "") + "Z";
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//wedding-plan//KO", "CALSCALE:GREGORIAN"];
    for (const item of items) {
      const s = span(item);
      const kind = s.allDay ? ";VALUE=DATE" : "";
      lines.push("BEGIN:VEVENT", `UID:${item.uid}@wedding-plan`, `DTSTAMP:${stamp}`,
        `DTSTART${kind}:${s.start}`, `DTEND${kind}:${s.end}`, `SUMMARY:${escapeText(item.title)}`);
      if (item.note) lines.push(`DESCRIPTION:${escapeText(item.note)}`);
      // 하루 종일 일정은 전날 오전 9시, 시간 일정은 3시간 전에 알림
      lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escapeText(item.title)}`,
        `TRIGGER:${s.allDay ? "-PT15H" : "-PT3H"}`, "END:VALARM", "END:VEVENT");
    }
    lines.push("END:VCALENDAR");
    return lines.map(fold).join("\r\n") + "\r\n";
  }

  function googleUrl(item) {
    const s = span(item);
    const q = new URLSearchParams({ action: "TEMPLATE", text: item.title, dates: `${s.start}/${s.end}`, details: item.note || "" });
    if (!s.allDay) q.set("ctz", "Asia/Seoul");
    return `https://calendar.google.com/calendar/render?${q}`;
  }

  const api = { buildIcs, googleUrl };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Ics = api;
})(this);
