// 배경음악. 곡은 비공개 데이터 저장소의 music/ 폴더에 두고, 로그인한 기기에서만 받아 튼다.
// 브라우저는 사용자가 화면을 한 번 누르기 전에는 소리를 내지 못하게 막으므로, 첫 터치에 재생을 시작한다.
(function () {
  "use strict";

  const LOCAL_KEY = "wedding-plan:local";
  const MUSIC_KEY = "wedding-plan:music";
  const box = document.getElementById("player");
  const label = box.querySelector("[data-music-label]");
  const toggle = box.querySelector('[data-music="toggle"]');
  const audio = new Audio();
  audio.preload = "auto";

  const read = (key) => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
  const state = { on: true, track: 0, ...read(MUSIC_KEY) };
  const save = () => { try { localStorage.setItem(MUSIC_KEY, JSON.stringify(state)); } catch { /* 저장 못 해도 재생은 된다 */ } };

  let tracks = [];      // [{ name, url }]
  let started = false;  // 첫 터치 뒤 재생을 시작했는지
  let ready = null;     // 곡 목록을 받는 중인 약속

  async function api(path, accept) {
    const { token, repo } = read(LOCAL_KEY);
    const res = await fetch(`https://api.github.com/repos/${repo}/contents/${path}`,
      { headers: { Authorization: `Bearer ${token}`, Accept: accept } });
    if (!res.ok) throw new Error(res.status);
    return res;
  }

  async function load() {
    const list = await (await api("music", "application/vnd.github+json")).json();
    tracks = list.filter((f) => /\.(mp3|m4a|ogg)$/i.test(f.name)).sort((a, b) => a.name.localeCompare(b.name))
      .map((f) => ({ name: f.name, url: "" }));
    if (!tracks.length) return;
    box.hidden = false;
    state.track %= tracks.length;
    show();
  }

  async function urlOf(i) {
    const t = tracks[i];
    if (!t.url) t.url = URL.createObjectURL(await (await api(`music/${encodeURIComponent(t.name)}`, "application/vnd.github.raw")).blob());
    return t.url;
  }

  function show() {
    label.textContent = tracks.length ? `${state.track + 1}/${tracks.length}` : "";
    toggle.classList.toggle("on", state.on);
    toggle.setAttribute("aria-pressed", String(state.on));
    toggle.setAttribute("aria-label", state.on ? "배경음악 끄기" : "배경음악 켜기");
  }

  async function play() {
    if (!tracks.length) return;
    const url = await urlOf(state.track);
    if (audio.src !== url) audio.src = url;
    try { await audio.play(); } catch { /* 아직 터치 전이면 다음 터치에 다시 시도 */ }
  }

  function go(step) {
    state.track = (state.track + step + tracks.length) % tracks.length;
    save();
    show();
    if (state.on) play();
  }

  // 한 곡이 끝나면 다음 곡으로. 곡이 하나면 같은 곡을 다시 튼다.
  audio.addEventListener("ended", () => go(1));

  box.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || !tracks.length) return;
    if (b.dataset.music === "toggle") {
      state.on = !state.on;
      save();
      show();
      if (state.on) play(); else audio.pause();
    } else {
      go(b.dataset.music === "next" ? 1 : -1);
    }
  });

  function init() {
    const { token, repo } = read(LOCAL_KEY);
    if (!token || !repo || ready) return;
    ready = load().catch(() => { ready = null; });
  }

  // 첫 터치에 켜기. 버튼을 눌러 시작한 경우에는 위 click 처리가 알아서 한다.
  addEventListener("pointerdown", async (e) => {
    init();
    if (started || box.contains(e.target)) return;
    await ready;
    if (!tracks.length) return;
    started = true;
    if (state.on) play();
  }, true);

  // 로그인하거나 로그아웃하면 플레이어를 보이거나 숨긴다.
  new MutationObserver(() => {
    if (document.body.classList.contains("locked")) {
      audio.pause();
      box.hidden = true;
      tracks = [];
      ready = null;
      started = false;
    } else {
      init();
    }
  }).observe(document.body, { attributes: true, attributeFilter: ["class"] });

  // 다른 탭으로 가면 멈추고, 돌아오면 이어서 튼다.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) audio.pause();
    else if (started && state.on) play();
  });

  init();
})();
