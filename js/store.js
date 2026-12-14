// 데이터 저장, 병합, GitHub 동기화.
// 데이터는 { "종류/id/항목": [값, 수정시각] } 형태의 평평한 맵이다.
// 항목 단위로 "나중에 고친 쪽"이 이기므로 두 사람이 동시에 고쳐도 서로 다른 칸은 모두 남는다.
(function (root) {
  "use strict";

  const KEY_RE = /^[a-z]+\/[A-Za-z0-9_-]+\/[A-Za-z0-9_]+$/;

  function clean(data) {
    const out = {};
    if (!data || typeof data !== "object") return out;
    for (const k of Object.keys(data)) {
      const v = data[k];
      if (KEY_RE.test(k) && Array.isArray(v) && v.length === 2 && Number.isFinite(v[1])) out[k] = v;
    }
    return out;
  }

  function newer(a, b) {
    if (!a) return b;
    if (!b) return a;
    if (a[1] !== b[1]) return a[1] > b[1] ? a : b;
    return JSON.stringify(a[0]) >= JSON.stringify(b[0]) ? a : b;
  }

  function merge(a, b) {
    const out = {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) out[k] = newer(a[k], b[k]);
    return out;
  }

  function same(a, b) {
    const ka = Object.keys(a);
    return ka.length === Object.keys(b).length &&
      ka.every((k) => b[k] && b[k][1] === a[k][1] && JSON.stringify(b[k][0]) === JSON.stringify(a[k][0]));
  }

  function createStore(initial, persist, now = Date.now) {
    let data = clean(initial);
    const listeners = [];
    const save = () => persist && persist(data);
    return {
      all: () => data,
      onLocalChange: (fn) => listeners.push(fn),
      get(type, id, field, fallback = "") {
        const v = data[`${type}/${id}/${field}`];
        // null 은 "없는 칸"이다. 이전 버전을 불러올 때 그 뒤에 생긴 칸을 비우는 데 쓴다.
        return v === undefined || v[0] === null ? fallback : v[0];
      },
      set(type, id, field, value) {
        const k = `${type}/${id}/${field}`;
        const prev = data[k];
        if (prev && prev[0] === value) return;
        // 상대 기기 시계가 빨라도, 값을 보고 나서 고친 내용이 항상 이기게 한다.
        data[k] = [value, Math.max(now(), prev ? prev[1] + 1 : 0)];
        save();
        listeners.forEach((fn) => fn());
      },
      remove(type, id) {
        this.set(type, id, "_del", true);
      },
      ids(type) {
        const ids = new Set();
        for (const k of Object.keys(data)) {
          const [t, id] = k.split("/");
          if (t === type && data[k][0] !== null) ids.add(id);
        }
        return [...ids].filter((id) => !this.get(type, id, "_del", false));
      },
      /**
       * 이전 버전의 내용으로 되돌린다. 값을 지금 시각으로 다시 쓰므로 상대 기기에도 전해진다.
       * 바뀐 칸 수를 돌려준다.
       */
      restore(snapshot) {
        const old = clean(snapshot);
        let count = 0;
        for (const k of new Set([...Object.keys(data), ...Object.keys(old)])) {
          if (k === "meta/main/savedAt") continue;
          const value = old[k] ? old[k][0] : null;
          const [type, id, field] = k.split("/");
          if (data[k] ? data[k][0] === value : value === null) continue;
          this.set(type, id, field, value);
          count += 1;
        }
        return count;
      },
      /** 바깥에서 온 데이터를 합친다. 화면에 보이는 값이 바뀌었으면 true */
      absorb(remote) {
        const merged = merge(data, clean(remote));
        if (same(merged, data)) return false;
        data = merged;
        save();
        return true;
      },
    };
  }

  function toBase64(text) {
    let bin = "";
    for (const byte of new TextEncoder().encode(text)) bin += String.fromCharCode(byte);
    return btoa(bin);
  }

  function fromBase64(b64) {
    const bin = atob(b64.replace(/\s/g, ""));
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  }

  const apiUrl = (cfg, path) => `https://api.github.com/repos/${cfg.repo}/${path}`;
  const apiHeaders = (cfg) => ({ Authorization: `Bearer ${cfg.token}`, Accept: "application/vnd.github+json" });

  async function getJson(cfg, path, fetchFn) {
    const res = await fetchFn(apiUrl(cfg, path), { headers: apiHeaders(cfg), cache: "no-store" });
    if (res.status !== 200) throw new SyncError(res.status);
    return res.json();
  }

  /** 저장 기록. 최근 것부터 100개. */
  async function listVersions(cfg, fetchFn = fetch) {
    const commits = await getJson(cfg, "commits?path=plan.json&per_page=100", fetchFn);
    return commits.map((c) => ({ sha: c.sha, date: c.commit.committer.date, message: c.commit.message }));
  }

  async function loadVersion(cfg, sha, fetchFn = fetch) {
    const body = await getJson(cfg, `contents/plan.json?ref=${encodeURIComponent(sha)}`, fetchFn);
    return clean(JSON.parse(fromBase64(body.content)));
  }

  /** 비공개 저장소의 plan.json 과 한 번 맞춘다. */
  // push 가 false 면 받아서 합치기만 하고 올리지 않는다.
  async function syncWithGitHub(store, cfg, fetchFn = fetch, message = "결혼 플랜 업데이트", { push = true } = {}) {
    const url = apiUrl(cfg, "contents/plan.json");
    const headers = apiHeaders(cfg);
    let changed = false;

    for (let attempt = 0; attempt < 4; attempt++) {
      const res = await fetchFn(url, { headers, cache: "no-store" });
      let remote = {};
      let sha;
      if (res.status === 200) {
        const body = await res.json();
        sha = body.sha;
        // 파일이 깨졌으면 여기서 멈춘다. 빈 값으로 덮어쓰지 않기 위해서다.
        remote = clean(JSON.parse(fromBase64(body.content)));
      } else if (res.status !== 404) {
        throw new SyncError(res.status);
      }

      changed = store.absorb(remote) || changed;
      const local = store.all();
      if (same(local, remote) || !push) return changed;

      const put = await fetchFn(url, {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ message, content: toBase64(JSON.stringify(local, null, 1)), sha }),
      });
      if (put.status === 200 || put.status === 201) return changed;
      // 409/422: 그 사이 상대가 저장했다. 다시 읽고 합친다.
      if (put.status !== 409 && put.status !== 422) throw new SyncError(put.status);
    }
    throw new SyncError(409);
  }

  class SyncError extends Error {
    constructor(status) {
      const why = {
        401: "토큰이 틀렸거나 만료됐어요.",
        403: "토큰에 저장 권한이 없거나 요청이 너무 잦아요.",
        404: "저장소를 찾을 수 없어요. 저장소 이름과 토큰의 접근 대상을 확인하세요.",
        409: "상대와 동시에 저장이 겹쳤어요. 잠시 후 다시 맞춰요.",
      }[status];
      super(why || `GitHub 오류 (${status})`);
      this.status = status;
    }
  }

  const api = { createStore, merge, clean, syncWithGitHub, listVersions, loadVersion, toBase64, fromBase64 };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Store = api;
})(this);
