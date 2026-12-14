const test = require("node:test");
const assert = require("node:assert");
const Invite = require("../js/invite.js");

test("입력값은 HTML 로 해석되지 않는다", () => {
  const html = Invite.body({ groom: "<img src=x>", accountsGroom: '아들 | "><script>', rsvp: "javascript:alert(1)" }, ['x" onerror="1']);
  assert.ok(!html.includes("<img src=x>"));
  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes("javascript:"));
  assert.ok(!html.includes("onerror"));
});

test("남은 날 문구", () => {
  const today = new Date(2026, 11, 14, 23, 0);
  assert.equal(Invite.countText("2026-12-16", today), "예식까지 2일");
  assert.equal(Invite.countText("2026-12-14", today), "오늘 결혼합니다");
});

test("배포 파일은 혼자서 열린다", () => {
  const html = Invite.page({ groom: "가", bride: "나", date: "2027-01-02", time: "15:30", theme: "letter" }, []);
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /오후 3시 30분/);
  assert.match(html, /class="inv letter"/);
  assert.ok(!/<link |<script src/.test(html));
});
