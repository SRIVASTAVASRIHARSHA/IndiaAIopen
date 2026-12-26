import { pathToFileURL } from "node:url";

// No real orders, calls, or shipment writes. Guest mode creates a sandbox.
export async function verify(origin, expected, guest = false) {
  let cookie = "";
  async function check(path, status = 200, body) {
    const res = await fetch(new URL(path, origin), {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify(body), signal: AbortSignal.timeout(90000), redirect:"error",
    });
    if (res.status !== status) throw Error(path + " returned HTTP " + res.status);
    if (res.headers.has("set-cookie")) cookie = res.headers.get("set-cookie").split(";")[0];
    return path === "/" ? res.text() : res.json();
  }
  const health = await check("/health");
  if (!health.ok || !["Connected","Syncing","Polling paused"].includes(health.sync))
    throw Error("Check TMS polling");
  await check("/ready");
  if (expected && (!/^[a-f0-9]{12,40}$/.test(expected) || expected.slice(0,12)!==health.revision))
    throw Error("Deployment revision mismatch");
  if (!(await check("/")).includes('id="runTour"')) throw Error("Judge controls missing");
  await check("/api/admin/list",401);
  await check("/api/eval/conversations",400,{});
  await check("/api/eval/conversations/00000000-0000-0000-0000-000000000000/messages",404,{text:"hello"});
  if (guest) {
    await check("/api/auth/judge",200,{});
    try {
      const report = await check("/api/demo/report");
      if (report.role !== "judge" || !report.items?.length) throw Error("Judge workspace unavailable");
      health.guestMode = report.sync;
      await check("/api/demo/users",403);
    } finally {
      await check("/api/auth/logout",200,{});
    }
  }
  return health;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(await verify(process.env.BASE_URL || "https://relay-ndr-rescue-mkfu.onrender.com",
      process.env.EXPECTED_SHA, process.argv.includes("--guest")));
  } catch (error) {
    console.error("Deployment check failed", error.message);
    process.exitCode = 1;
  }
}
