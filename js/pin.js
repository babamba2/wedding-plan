// 4자리 비밀번호로 저장소 이름과 토큰을 잠그고 푼다.
// 잠근 값은 공개 저장소에 올라가므로, 내려받은 사람이 1만 번 시도하면 풀린다. 계산을 느리게 할 뿐이다.
(function (root) {
  "use strict";

  const ROUNDS = 600000;
  const b64 = (bytes) => btoa(String.fromCharCode(...bytes));
  const raw = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

  async function keyFor(pin, salt) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ROUNDS },
      base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }

  async function seal(pin, value) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await keyFor(pin, salt),
      new TextEncoder().encode(JSON.stringify(value)));
    return { salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(data)) };
  }

  /** 비밀번호가 틀리면 예외 */
  async function open(pin, box) {
    const data = await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw(box.iv) }, await keyFor(pin, raw(box.salt)), raw(box.data));
    return JSON.parse(new TextDecoder().decode(data));
  }

  const api = { seal, open };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Pin = api;
})(this);
