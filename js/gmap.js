// 신혼여행 지도. 구글 지도 키는 비공개 저장소의 maps.json 에 두고, 로그인한 기기만 불러온다.
(function (root) {
  "use strict";

  const KEY_CACHE = "wedding-plan:maps-key";
  const GEO_CACHE = "wedding-plan:geo"; // 장소 이름 → 좌표. 같은 이름은 다시 찾지 않는다.
  let keyPromise = null;
  let apiPromise = null;

  const readJson = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };

  function api(local, path, init = {}) {
    return fetch(`https://api.github.com/repos/${local.repo}/contents/${path}`, {
      cache: "no-store", ...init,
      headers: { Authorization: `Bearer ${local.token}`, Accept: "application/vnd.github+json", ...(init.headers || {}) },
    });
  }

  function getKey(local) {
    const cached = localStorage.getItem(KEY_CACHE);
    if (cached) return Promise.resolve(cached);
    if (!local.token || !local.repo) return Promise.resolve("");
    if (!keyPromise) {
      keyPromise = api(local, "maps.json", { headers: { Accept: "application/vnd.github.raw" } })
        .then((res) => (res.status === 200 ? res.json() : {}))
        .then((d) => {
          const key = typeof d.key === "string" ? d.key.trim() : "";
          if (key) localStorage.setItem(KEY_CACHE, key);
          return key;
        })
        .catch(() => "")
        .finally(() => { keyPromise = null; });
    }
    return keyPromise;
  }

  async function saveKey(local, key) {
    const old = await api(local, "maps.json");
    if (old.status !== 200 && old.status !== 404) throw new Error(old.status);
    const sha = old.status === 200 ? (await old.json()).sha : undefined;
    const body = JSON.stringify({ key: key.trim() }, null, 1);
    const res = await api(local, "maps.json", { method: "PUT",
      body: JSON.stringify({ message: "구글 지도 키", content: btoa(body), sha }) });
    if (!res.ok) throw new Error(res.status);
    localStorage.setItem(KEY_CACHE, key.trim());
  }

  const forget = () => localStorage.removeItem(KEY_CACHE);

  function loadApi(key) {
    if (root.google?.maps?.Map) return Promise.resolve(root.google.maps);
    if (!apiPromise) {
      apiPromise = new Promise((resolve, reject) => {
        const cb = `__gmapReady${Date.now()}`;
        root[cb] = () => { delete root[cb]; resolve(root.google.maps); };
        root.gm_authFailure = () => reject(new Error("auth"));
        const s = document.createElement("script");
        s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&language=ko&region=KR&loading=async&callback=${cb}`;
        s.async = true;
        s.onerror = () => { apiPromise = null; reject(new Error("load")); };
        document.head.append(s);
      });
    }
    return apiPromise;
  }

  async function locate(maps, name) {
    const cache = readJson(GEO_CACHE);
    if (cache[name]) return cache[name];
    const geocoder = new maps.Geocoder();
    try {
      const { results } = await geocoder.geocode({ address: name });
      if (!results.length) return null;
      const loc = results[0].geometry.location;
      const point = [loc.lat(), loc.lng()];
      localStorage.setItem(GEO_CACHE, JSON.stringify({ ...readJson(GEO_CACHE), [name]: point }));
      return point;
    } catch {
      return null;
    }
  }

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

  // places: [{ name, kind, color, label?, group? }]. group 이 같은 곳은 순서대로 선으로 잇는다.
  async function draw(el, places, local, onStatus = () => {}) {
    const key = await getKey(local);
    if (!key) { onStatus("nokey"); return; }
    let maps;
    try { maps = await loadApi(key); } catch (e) { onStatus(e.message === "auth" ? "badkey" : "error"); return; }
    if (!el.isConnected) return;
    const map = new maps.Map(el, { center: { lat: 36.5, lng: 127.8 }, zoom: 5, mapTypeControl: false, streetViewControl: false, fullscreenControl: true, clickableIcons: false });
    const info = new maps.InfoWindow();
    const bounds = new maps.LatLngBounds();
    const lines = {};
    let found = 0;
    const missing = [];
    for (const p of places) {
      const point = await locate(maps, p.name);
      if (!el.isConnected) return;
      if (!point) { missing.push(p.name); continue; }
      const position = { lat: point[0], lng: point[1] };
      const marker = new maps.Marker({
        map, position, title: p.name,
        label: p.label ? { text: p.label, color: "#fff", fontSize: "11px", fontWeight: "700" } : undefined,
        icon: { path: maps.SymbolPath.CIRCLE, scale: p.label ? 11 : 8, fillColor: p.color, fillOpacity: 1, strokeColor: "#fff", strokeWeight: 2 },
      });
      marker.addListener("click", () => {
        info.setContent(`<div style="font:14px/1.5 sans-serif;min-width:140px"><b>${esc(p.name)}</b><br><span style="color:#666">${esc(p.kind)}</span><br>
          <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.name)}" target="_blank" rel="noopener noreferrer">구글 지도에서 열기 ↗</a></div>`);
        info.open({ map, anchor: marker });
      });
      bounds.extend(position);
      found++;
      if (p.group) (lines[p.group] ||= { color: p.color, path: [] }).path.push(position);
    }
    for (const { color, path } of Object.values(lines)) {
      if (path.length > 1) new maps.Polyline({ map, path, strokeColor: color, strokeOpacity: .8, strokeWeight: 3 });
    }
    if (found === 1) { map.setCenter(bounds.getCenter()); map.setZoom(13); } else if (found > 1) map.fitBounds(bounds, 40);
    onStatus(found ? "ok" : "empty", missing);
  }

  root.TripMap = { draw, getKey, saveKey, forget };
})(window);
