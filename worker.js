
function analyze(samples, marketOpen, metrics = {}) {
  if (!marketOpen) {
    return {
      signal: "WAIT",
      score: 0,
      reason: "بازار بسته است",
      samples: samples.length
    };
  }

  const valid = (samples || []).filter(
    x => Number.isFinite(Number(x.price)) && Number(x.price) > 0
  );

  if (valid.length < 40) {
    return {
      signal: "WAIT",
      score: 0,
      reason: `داده کافی نیست: ${valid.length} از 40 نمونه`,
      samples: valid.length
    };
  }

  const data = valid.slice(-40);
  const avg = a =>
    a.reduce((s, x) => s + Number(x.price), 0) / a.length;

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

function numberOrNull(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

async function getPrices() {
  const response = await fetch(
    "https://talasanj.info/api/v1/prices",
    { headers: { "Accept": "application/json" } }
  );

  if (!response.ok) {
    throw new Error("خطا در دریافت قیمت واقعی");
  }

  const data = await response.json();
  const prices = data?.prices;

  const gold = numberOrNull(prices?.gram18?.price);
  const usd = numberOrNull(prices?.usd?.price);

  if (gold === null || gold <= 0 || usd === null || usd <= 0) {
    throw new Error("قیمت دریافتی معتبر نیست");
  }

  return {
    data,
    gold,
    usd,
    goldChange: numberOrNull(prices?.gram18?.change),
    usdChange: numberOrNull(prices?.usd?.change)
  };
}

async function saveMarketSample(db, sample) {
  await db.prepare(`
    INSERT INTO market_samples
    (timestamp, gold_price, usd_price, gold_change, usd_change)
    VALUES (?, ?, ?, ?, ?)
  `).bind(
    new Date().toISOString(),
    sample.gold,
    sample.usd,
    sample.goldChange,
    sample.usdChange
  ).run();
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
        const result = await getPrices();
        return Response.json(result.data, { headers });
      } catch (error) {
        return Response.json(
          { error: "خطا در دریافت قیمت واقعی" },
          { status: 502, headers }
        );
      }
    }

    if (url.pathname === "/api/analyze" && request.method === "POST") {
      try {
        if (!env.DB) {
          throw new Error("اتصال D1 با نام DB پیدا نشد");
        }

        const body = await request.json();

        const result = await env.DB.prepare(`
          SELECT gold_price AS price,
                 gold_change,
                 usd_change
          FROM market_samples
          ORDER BY id DESC
          LIMIT 40
        `).all();

        const samples = (result.results || []).reverse();

        const latest = samples[samples.length - 1];

        const metrics = latest ? {
          goldChange: latest.gold_change,
          usdChange: latest.usd_change
        } : {};

        const analysis = analyze(
          samples,
          body.marketOpen === true,
          metrics
        );

        return Response.json(analysis, { headers });

      } catch (error) {
        return Response.json(
          { error: "خطا در تحلیل اطلاعات" },
          { status: 500, headers }
        );
      }
    }

    if (url.pathname === "/api/status") {
      try {
        const result = await env.DB.prepare(
          "SELECT COUNT(*) AS total FROM market_samples"
        ).first();

        return Response.json({
          connected: true,
          samples: result.total
        }, { headers });
      } catch (error) {
        return Response.json(
          { connected: false, error: "خطا در اتصال پایگاه داده" },
          { status: 500, headers }
        );
      }
    }

    return new Response("Gold Signal API is running");
  },

  async scheduled(event, env, ctx) {
    if (!env.DB) {
      throw new Error("اتصال D1 با نام DB پیدا نشد");
    }

    const sample = await getPrices();
    await saveMarketSample(env.DB, sample);
  }
};
