export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const headers = {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Cache-Control": "no-store"
    };
    if (request.method === "OPTIONS") return new Response(null, { headers });
    if (url.pathname === "/api/prices") {
      if (request.method !== "GET") {
        return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });
      }
      try {
        const response = await fetch("https://talasanj.info/api/v1/prices", {
          headers: { "Accept": "application/json" }
        });
        if (!response.ok) {
          return new Response(JSON.stringify({ error: "خطا در دریافت قیمت طلاسنج" }), { status: 502, headers });
        }
        const data = await response.json();
        if (!data?.prices?.gram18?.price || !data?.prices?.usd?.price) {
          return new Response(JSON.stringify({ error: "داده قیمت ناقص است" }), { status: 502, headers });
        }
        return new Response(JSON.stringify(data), { status: 200, headers });
      } catch (error) {
        return new Response(JSON.stringify({ error: "خطا در اتصال به طلاسنج" }), { status: 502, headers });
      }
    }
    return new Response("Gold Signal API is running", {
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }
};
