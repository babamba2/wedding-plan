// node --test
const test = require("node:test");
const assert = require("node:assert");
const { createStore, merge, clean, syncWithGitHub, listVersions, loadVersion, toBase64, fromBase64 } = require("../js/store.js");

// GitHub contents API 흉내
function fakeGitHub() {
  const server = { file: null, sha: 0, beforePut: null };
  server.fetch = async (url, opts = {}) => {
    const reply = (status, body) => ({ status, json: async () => body });
    if (opts.method !== "PUT") {
      return server.file === null ? reply(404) : reply(200, { sha: String(server.sha), content: server.file });
    }
    if (server.beforePut) {
      const hook = server.beforePut;
      server.beforePut = null;
      await hook();
    }
    const body = JSON.parse(opts.body);
    if (server.file !== null && body.sha !== String(server.sha)) return reply(409);
    server.file = body.content;
    server.sha++;
    return reply(200, {});
  };
  server.data = () => JSON.parse(fromBase64(server.file));
  return server;
}

const cfg = { repo: "a/b", token: "test" };

test("한글 base64 왕복", () => {
  assert.strictEqual(fromBase64(toBase64("신랑과 신부 💍")), "신랑과 신부 💍");
});

test("병합은 칸 단위이고 순서와 무관하다", () => {
  const a = { "decision/q1/groom": ["휴식", 2], "meta/main/memo": ["옛것", 1] };
  const b = { "decision/q1/bride": ["사진", 1], "meta/main/memo": ["새것", 5] };
  assert.deepStrictEqual(merge(a, b), merge(b, a));
  assert.strictEqual(merge(a, b)["meta/main/memo"][0], "새것");
  assert.strictEqual(Object.keys(merge(a, b)).length, 3);
});

test("이상한 키와 값은 버린다", () => {
  assert.deepStrictEqual(clean(JSON.parse('{"__proto__":[1,1],"a/b":[1,1],"x/y/z":"no"}')), {});
});

test("상대 시계가 빨라도 보고 나서 고친 값이 이긴다", () => {
  const s = createStore({ "meta/main/memo": ["미래", 1000] }, null, () => 10);
  s.set("meta", "main", "memo", "지금");
  assert.strictEqual(s.all()["meta/main/memo"][1], 1001);
});

test("두 기기가 동기화하면 같은 내용이 되고 삭제도 전달된다", async () => {
  const gh = fakeGitHub();
  const groom = createStore({}, null, () => 100);
  const bride = createStore({}, null, () => 200);
  groom.set("guest", "g1", "name", "친구");
  await syncWithGitHub(groom, cfg, gh.fetch);
  bride.set("decision", "q1", "bride", "바다");
  await syncWithGitHub(bride, cfg, gh.fetch);
  await syncWithGitHub(groom, cfg, gh.fetch);
  assert.deepStrictEqual(groom.all(), bride.all());

  bride.remove("guest", "g1");
  await syncWithGitHub(bride, cfg, gh.fetch);
  assert.strictEqual(await syncWithGitHub(groom, cfg, gh.fetch), true);
  assert.deepStrictEqual(groom.ids("guest"), []);
});

test("저장이 겹치면 다시 읽고 합친다", async () => {
  const gh = fakeGitHub();
  const groom = createStore({}, null);
  const bride = createStore({}, null);
  groom.set("meta", "main", "groom", "A");
  await syncWithGitHub(groom, cfg, gh.fetch);
  groom.set("meta", "main", "memo", "신랑 메모");
  bride.set("meta", "main", "bride", "B");
  gh.beforePut = () => syncWithGitHub(bride, cfg, gh.fetch);
  await syncWithGitHub(groom, cfg, gh.fetch);
  assert.deepStrictEqual(Object.keys(gh.data()).sort(), ["meta/main/bride", "meta/main/groom", "meta/main/memo"]);
});

test("바뀐 것이 없으면 저장하지 않는다", async () => {
  const gh = fakeGitHub();
  const s = createStore({}, null);
  s.set("meta", "main", "groom", "A");
  await syncWithGitHub(s, cfg, gh.fetch);
  await syncWithGitHub(s, cfg, gh.fetch);
  assert.strictEqual(gh.sha, 1);
});

test("권한 오류와 깨진 파일은 덮어쓰지 않고 실패한다", async () => {
  await assert.rejects(syncWithGitHub(createStore({}), cfg, async () => ({ status: 401 })), /토큰/);
  const gh = fakeGitHub();
  gh.file = toBase64("{깨짐");
  const s = createStore({}, null);
  s.set("meta", "main", "groom", "A");
  await assert.rejects(syncWithGitHub(s, cfg, gh.fetch));
  assert.strictEqual(gh.sha, 0);
});

test("이전 버전으로 되돌리면 그 뒤에 생긴 것은 사라지고 상대에게도 전해진다", async () => {
  const gh = fakeGitHub();
  const groom = createStore({}, null);
  groom.set("meta", "main", "memo", "처음");
  const old = JSON.parse(JSON.stringify(groom.all()));
  groom.set("meta", "main", "memo", "나중");
  groom.set("guest", "g1", "name", "친구");
  const bride = createStore(JSON.parse(JSON.stringify(groom.all())), null);
  await syncWithGitHub(groom, cfg, gh.fetch);

  assert.strictEqual(groom.restore(old), 2);
  assert.strictEqual(groom.restore(old), 0);
  await syncWithGitHub(groom, cfg, gh.fetch);
  await syncWithGitHub(bride, cfg, gh.fetch);
  assert.strictEqual(bride.get("meta", "main", "memo"), "처음");
  assert.strictEqual(bride.get("guest", "g1", "name", "없음"), "없음");
  assert.deepStrictEqual(bride.ids("guest"), []);
});

test("저장 기록을 읽고, 권한이 없으면 실패한다", async () => {
  const commits = [{ sha: "abc", commit: { message: "직접 저장", committer: { date: "2026-12-14T00:00:00Z" } } }];
  const list = await listVersions(cfg, async () => ({ status: 200, json: async () => commits }));
  assert.deepStrictEqual(list, [{ sha: "abc", date: "2026-12-14T00:00:00Z", message: "직접 저장" }]);
  const data = await loadVersion(cfg, "abc", async () => ({ status: 200, json: async () => ({ content: toBase64('{"a/b/c":[1,2]}') }) }));
  assert.deepStrictEqual(data, { "a/b/c": [1, 2] });
  await assert.rejects(listVersions(cfg, async () => ({ status: 401 })), /토큰/);
});

test("받기만 할 때는 올리지 않는다", async () => {
  const gh = fakeGitHub();
  const groom = createStore({}, null, () => 100);
  const bride = createStore({}, null, () => 200);
  groom.set("meta", "main", "memo", "먼저");
  await syncWithGitHub(groom, cfg, gh.fetch);
  const before = gh.sha;
  bride.set("guest", "g1", "name", "친구");
  assert.strictEqual(await syncWithGitHub(bride, cfg, gh.fetch, undefined, { push: false }), true);
  assert.strictEqual(gh.sha, before);
  assert.strictEqual(bride.all()["meta/main/memo"][0], "먼저");
  assert.ok(!("guest/g1/name" in gh.data()));
});
