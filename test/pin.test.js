const test = require("node:test");
const assert = require("node:assert");
const Pin = require("../js/pin.js");

test("맞는 비밀번호로만 풀린다", async () => {
  const value = { repo: "a/b", token: "t" };
  const box = await Pin.seal("0412", value);
  assert.deepStrictEqual(await Pin.open("0412", box), value);
  await assert.rejects(Pin.open("0413", box));
  assert.ok(!JSON.stringify(box).includes("a/b"));
});
