
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/prices") {
      try {
        const response = await fetch(
          "https://talasanj.info/api/v1/prices"
        );

        if (!response.ok) {
          return new Response("خطا در دریافت قیمت طلاسنج", {
            status: 502
          });
        }

        const data = await response.json();

        return new Response(JSON.stringify(data), {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": "no-store"
          }
        });

      } catch (error) {
        return new Response("خطا در اتصال به طلاسنج", {
          status: 502
        });
      }
    }

    return new Response("Gold Signal API is running");
  }
};
