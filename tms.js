import { setTimeout as sleep } from "node:timers/promises";
const buckets = new Map();
export function client(key, transport = fetch, wait = sleep, limits = buckets) {
  const bucket = limits.get(key) ?? { times: [], until: 0 };
  limits.set(key, bucket);
  async function request(path, body, id, onRetry = () => {}, deadline) {
    for (let i = 0; i < 6; i++) {
      for (;;) {
        deadline?.throwIfAborted();
        const now = Date.now();
        bucket.times = bucket.times.filter((t) => now - t < 60100);
        const delay =
          Math.max(
            bucket.until,
            bucket.times.length >= 30 ? bucket.times[0] + 60100 : 0,
          ) - now;
        if (delay <= 0) {
          bucket.times.push(now);
          break;
        }
        await wait(delay, undefined, {signal:deadline});
      }
      let status = 0;
      try {
        const r = await transport(
          "https://d2fx6o52qv8n2b.cloudfront.net/v1/" + path,
          {
            method: body ? "POST" : "GET",
            headers: {
              Authorization: "Bearer " + key,
              "Content-Type": "application/json",
              ...(id ? { "Idempotency-Key": id } : {}),
            },
            body: JSON.stringify(body),
            signal: deadline ? AbortSignal.any([deadline,AbortSignal.timeout(9000)]) : AbortSignal.timeout(9000),
            redirect: "error",
          },
        );
        status = r.status;
        if (r.ok) return r.status === 204 ? {} : await r.json();
        if (status === 429)
          bucket.until =
            Date.now() + 1000 * (Number(r.headers.get("Retry-After")) || 60);
      } catch {
        status = 0;
      }
      if (status >= 400 && status < 500 && ![408, 429].includes(status))
        throw Object.assign(Error("TMS rejected request"), { status });
      onRetry(status);
      if (i < 5) await wait(250 * 2 ** i + Math.random() * 200, undefined, {signal:deadline});
    }
    throw Error("TMS unavailable");
  }
  async function* pages() {
    let page = 1;
    while (page) {
      const r = await request("ndr?status=open&per_page=50&page=" + page);
      yield r.data;
      page = r.next_page;
    }
  }
  return { request, pages };
}
