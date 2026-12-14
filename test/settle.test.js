const test = require("node:test");
const assert = require("node:assert");
const { settle } = require("../js/settle.js");

const pay = (payer, amount, extra = {}) => ({ payer, amount, split: "both", done: true, ...extra });

test("반반이면 더 낸 쪽이 차액의 절반을 받는다", () => {
  assert.strictEqual(settle([pay("groom", 110), pay("bride", 50)]).net, 30);
});

test("부담 비율과 한 사람 부담", () => {
  assert.strictEqual(settle([pay("groom", 100)], 70).net, 30);
  assert.strictEqual(settle([pay("bride", 100)], 70).net, -70);
  assert.strictEqual(settle([pay("groom", 40, { split: "bride" }), pay("bride", 10, { split: "bride" })]).net, 40);
});

test("예정, 공동 통장, 부모님 돈은 정산에서 뺀다", () => {
  const s = settle([pay("groom", 100, { done: false }), pay("joint", 100), pay("brideFam", 30)]);
  assert.strictEqual(s.net, 0);
  assert.strictEqual(s.otherPaid, 130);
});

test("정산 송금을 기록하면 0이 된다", () => {
  const list = [pay("groom", 25)];
  assert.strictEqual(settle(list).net, 12.5);
  assert.strictEqual(settle([...list, pay("bride", 12.5, { kind: "정산" })]).net, 0);
});
