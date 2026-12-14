const test = require("node:test");
const assert = require("node:assert");
const { buildIcs, googleUrl } = require("../js/ics.js");

test("하루 종일 일정은 다음 날에 끝나고 알림이 붙는다", () => {
  const ics = buildIcs([{ uid: "a", date: "2027-12-31", title: "예약; 스냅, 영상" }], new Date(0));
  assert.match(ics, /DTSTART;VALUE=DATE:20271231\r\nDTEND;VALUE=DATE:20280101/);
  assert.ok(ics.includes("SUMMARY:" + String.raw`예약\; 스냅\, 영상`));
  assert.match(ics, /TRIGGER:-PT15H/);
});

test("시간 일정은 한 시간, 자정을 넘기면 날짜도 넘어간다", () => {
  const ics = buildIcs([{ uid: "a", date: "2027-01-01", time: "23:30", title: "x" }]);
  assert.match(ics, /DTSTART:20270101T233000\r\nDTEND:20270102T003000/);
});

test("긴 한글 줄은 75바이트 이하로 접고 내용은 유지한다", () => {
  const title = "본식 스냅과 영상을 예약하세요 ".repeat(8);
  const ics = buildIcs([{ uid: "a", date: "2027-01-01", title }]);
  for (const line of ics.split("\r\n")) assert.ok(Buffer.byteLength(line) <= 75, line);
  assert.ok(ics.replace(/\r\n /g, "").includes(`SUMMARY:${title}`));
});

test("구글 캘린더 링크", () => {
  const url = new URL(googleUrl({ date: "2027-03-02", title: "스냅 예약" }));
  assert.strictEqual(url.searchParams.get("dates"), "20270302/20270303");
  assert.strictEqual(url.searchParams.get("text"), "스냅 예약");
});
