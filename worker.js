
function analyze(samples, marketOpen, metrics = {}) {
  if (!marketOpen) {
    return { signal: "WAIT", score: 0, reason: "بازار بسته است" };
  }

  const valid = (samples || []).filter(
    x => Number.isFinite(Number(x.price)) && Number(x.price) > 0
  );

  if (valid.length < 40) {
    return {
      signal: "WAIT",
      score: 0,
      reason: `داده کافی نیست: ${valid.length} از 40 نمونه`
    };
  }

  const data = valid.slice(-40);
  const avg = a => a.reduce((s, x) => s + Number(x.price), 0) / a.length;

  const fast = avg(data.slice(-5));
  const mid = avg(data.slice(-20));
  const prior = avg(data.slice(-40, -20));

  let score = 0;
  const reasons = [];

  const momentum = (fast / mid - 1) * 100;
  const trend = (mid / prior - 1) * 100;

  if (momentum > 0.06 && trend > 0.08) {
    score += 2;
    reasons.push("روند صعودی");
  } else if (momentum < -0.06 && trend < -0.08) {
    score -= 2;
    reasons.push("روند نزولی");
  }

  const gold = Number(metrics.goldChange);
  const usd = Number(metrics.usdChange);

  if (Number.isFinite(gold)) {
    if (gold > 0.25) score++;
    else if (gold < -0.25) score--;
  }

  if (Number.isFinite(usd)) {
    if (usd > 0.15) score++;
    else if (usd < -0.15) score--;
  }

  return {
    signal: score >= 3 ? "BUY" : score <= -3 ? "SELL" : "WAIT",
    score,
    reason: reasons.join("، ") || "شاخص‌ها هم‌جهت نیستند",
    samples: valid.length,
    timestamp: new Date().toISOString()
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const headers = {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Cache-Control": "no-store"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers });
    }

    if (url.pathname === "/api/prices") {
      try {
        const r = await fetch("https://talasanj.info/api/v1/prices");
        if (!r.ok) throw new Error("Price API error");

        const data = await r.json();

        if (!data?.prices?.gram18?.price || !data?.prices?.usd?.price) {
          throw new Error("Incomplete prices");
        }

        return Response.json(data, { headers });
      } catch (e) {
        return Response.json(
          { error: "خطا در دریافت قیمت واقعی" },
          { status: 502, headers }
        );
      }
    }

    if (url.pathname === "/api/analyze" && request.method === "POST") {
      try {
        const body = await request.json();

        if (!Array.isArray(body.samples) || body.samples.length > 1000) {
          return Response.json(
            { error: "نمونه‌های قیمت نامعتبر هستند" },
            { status: 400, headers }
          );
        }

        const result = analyze(
          body.samples,
          body.marketOpen === true,
          body.metrics || {}
        );

        return Response.json(result, { headers });
      } catch (e) {
        return Response.json(
          { error: "خطا در تحلیل اطلاعات" },
          { status: 400, headers }
        );
      }
    }

    return new Response("Gold Signal API is running");
  },

  async scheduled(event, env, ctx) {
    const response = await fetch("https://talasanj.info/api/v1/prices");

    if (!response.ok) {
      throw new Error("خطا در دریافت قیمت");
    }

    await response.json();
  }
};
