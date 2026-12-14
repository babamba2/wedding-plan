// 두 사람 사이의 비용 정산
(function (root) {
  "use strict";

  /**
   * payments: { amount, payer, split, kind, done }
   *   payer: groom | bride | joint | groomFam | brideFam
   *   split: both | groom | bride (누가 부담할 돈인가)
   * net > 0 이면 신부가 신랑에게, net < 0 이면 신랑이 신부에게 보낼 돈.
   */
  function settle(payments, groomPercent = 50) {
    const pct = Math.min(100, Math.max(0, groomPercent)) / 100;
    const out = { net: 0, groomPaid: 0, bridePaid: 0, otherPaid: 0 };
    for (const p of payments) {
      if (!p.done) continue;
      const amount = Number(p.amount) || 0;
      // 둘 사이에 주고받은 돈은 지출이 아니다.
      if (p.kind === "정산") {
        if (p.payer === "groom") out.net += amount;
        if (p.payer === "bride") out.net -= amount;
        continue;
      }
      // 공동 통장이나 부모님이 낸 돈은 둘 사이에 정산할 것이 없다.
      if (p.payer === "groom") {
        out.groomPaid += amount;
        out.net += amount * (p.split === "bride" ? 1 : p.split === "groom" ? 0 : 1 - pct);
      } else if (p.payer === "bride") {
        out.bridePaid += amount;
        out.net -= amount * (p.split === "groom" ? 1 : p.split === "bride" ? 0 : pct);
      } else out.otherPaid += amount;
    }
    out.net = Math.round(out.net * 100) / 100;
    return out;
  }

  const api = { settle };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Settle = api;
})(this);
