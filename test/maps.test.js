const test = require("node:test");
const assert = require("node:assert");
const Maps = require("../js/maps.js");

test("빈 값은 링크를 만들지 않는다", () => {
  assert.equal(Maps.search("  "), "");
  assert.equal(Maps.embed(""), "");
  assert.equal(Maps.route([]), "");
});

test("한 줄에 한 곳씩 나눈다", () => {
  assert.deepEqual(Maps.stops(" 공항 \n\n호텔\n"), ["공항", "호텔"]);
  assert.equal(Maps.stops(Array.from({ length: 15 }, (_, i) => `곳${i}`).join("\n")).length, 10);
});

test("동선은 출발·경유·도착으로 나뉜다", () => {
  const url = new URL(Maps.route(["A 공항", "B", "C", "D 호텔"]));
  assert.equal(url.searchParams.get("origin"), "A 공항");
  assert.equal(url.searchParams.get("destination"), "D 호텔");
  assert.equal(url.searchParams.get("waypoints"), "B|C");
});

test("입력값이 주소를 깨지 않는다", () => {
  const url = new URL(Maps.embed('a&output=x"<b>'));
  assert.equal(url.searchParams.get("q"), 'a&output=x"<b>');
  assert.equal(url.searchParams.get("output"), "embed");
  assert.match(Maps.embedRoute(["가", "나&x", "다"]), /daddr=%EB%82%98%26x\+to:%EB%8B%A4/);
});
