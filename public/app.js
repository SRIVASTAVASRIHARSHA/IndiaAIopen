const $ = (id) => document.getElementById(id);
const chat = location.pathname === "/chat",
  base = chat ? "/api/chat/" : "/api/ops/";
const labels = {
  CUSTOMER_NOT_REACHABLE: "Unreachable",
  CUSTOMER_REFUSED: "Refused",
  FUTURE_DELIVERY_REQUESTED: "Reschedule",
  COD_NOT_READY: "Cash unavailable",
  ADDRESS_ISSUE: "Address issue",
};
const language = {
  en: "English",
  hi: "हिन्दी",
  ta: "தமிழ்",
  te: "తెలుగు",
  hinglish: "Hinglish",
};
let items = [],
  id = location.hash.slice(1),
  offset = 0,
  timeline = false,
  detail,
  busy = false,
  last = "";
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const time = (at) =>
  new Date(at).toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  });
const badge = (s) =>
  '<span class="badge ' + esc(s.split(" ")[0]) + '">' + esc(s) + "</span>";
const num = (n) => n.toLocaleString("en-IN");
async function api(path, data) {
  const r = await fetch(
    base + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  if (!r.ok)
    throw Error(
      r.status === 409
        ? "Message blocked. Check takeover and brand policy."
        : "Could not load this request. Check the connection or chat link.",
    );
  return r.json();
}
function metrics(cost) {
  const done = items.filter((c) => ["Rescued", "Returned"].includes(c.state));
  const durations = done
    .map((c) => c.finished - c.started)
    .sort((a, b) => a - b);
  const n = done.length,
    rescued = done.filter((c) => c.state === "Rescued").length;
  const median = n
    ? (durations[Math.floor(n / 2)] + durations[Math.floor((n - 1) / 2)]) / 2
    : 0;
  const cards = [
    [
      "Contacted",
      num(items.length),
      num(items.filter((c) => c.responded).length) + " replied",
      "M3 4h18v13H9l-6 4z",
    ],
    ["Resolved", num(n), num(n - rescued) + " returned", "M4 12l5 5L20 6"],
    [
      "Rescue rate",
      items.length
        ? ((100 * rescued) / items.length).toFixed(
            rescued * 100 < items.length ? 2 : 1,
          ) + "%"
        : "—",
      num(rescued) +
        " rescued" +
        (rescued ? " · ₹" + (cost / rescued).toFixed(2) + " each (est.)" : ""),
      "M3 17l7-7 4 4 7-8m-6 0h6v6",
    ],
    [
      "Median resolution",
      n
        ? median < 60000
          ? Math.round(median / 1000) + "s"
          : Math.round(median / 60000) + "m"
        : "—",
      "Target under 2h",
      "M12 7v5l4 2 M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0",
    ],
  ];
  $("metrics").innerHTML = cards
    .map(
      ([k, v, n, d]) =>
        `<article><svg viewBox="0 0 24 24"><path d="${d}"/></svg>${k}<strong>${v}</strong><span>${n}</span></article>`,
    )
    .join("");
}
function list() {
  const q = $("query").value.toLowerCase();
  const matches = items.filter(
    (c) =>
      (!$("status").value || c.state === $("status").value) &&
      (!$("reason").value || c.reason === $("reason").value) &&
      [c.awb, c.brand, c.city].join(" ").toLowerCase().includes(q),
  );
  if (offset >= matches.length) offset = 0;
  $("count").textContent = num(matches.length);
  $("page").textContent = matches.length
    ? offset +
      1 +
      "–" +
      Math.min(offset + 25, matches.length) +
      " of " +
      num(matches.length)
    : "No matching shipments";
  $("prev").disabled = !offset;
  $("next").disabled = offset + 25 >= matches.length;
  $("list").innerHTML = matches
    .slice(offset, offset + 25)
    .map(
      (c) =>
        `<button class="shipment ${id === c.id ? "current" : ""}" data-id="${c.id}"><b class="mark m${c.brand.charCodeAt(0) % 5}">${esc(c.brand.slice(0, 2))}</b><span><b>${esc(c.brand)}</b><em>${esc(c.awb)}</em></span><span>${esc(labels[c.reason] || c.reason)}<em>${esc(c.city)}</em></span>${badge(c.state)}</button>`,
    )
    .join("");
}
function draw(c) {
  detail = c;
  $("identity").innerHTML =
    `<div class="row"><h2>${esc(c.brand)} · ${esc(c.awb)}</h2>${badge(c.state)}</div><div class="sub">${esc(c.city)} &nbsp; / &nbsp; ${esc(language[c.lang] || c.lang)} &nbsp; / &nbsp; ${esc(labels[c.reason] || c.reason)} · Attempt ${esc(c.attempt)}</div>`;
  $("preview").href = "/chat#" + c.id;
  const thread = $("thread"),
    html = c.events
      .filter((e) => timeline || e.role !== "system")
      .map(
        (e) =>
          `<div class="${e.role}"><small>${{ agent: "Relay", customer: "Customer", ops: "Delivery desk", system: "Event" }[e.role]} · ${time(e.at)}</small><div>${esc(e.text)}</div></div>`,
      )
      .join("");
  if (last !== html) {
    thread.innerHTML = html;
    last = html;
    thread.scrollTop = thread.scrollHeight;
  }
  $("take").hidden = chat || !["Human", "Active"].includes(c.state);
  $("take").textContent = c.state === "Human" ? "Resume agent" : "Take over";
  $("composer").hidden = chat ? c.state === "Opted out" : c.state !== "Human";
  if (chat) $("message").placeholder = "Write a message…";
  if (chat && !["Human", "Active"].includes(c.state))
    $("message").placeholder = "Conversation closed · Send STOP to opt out";
}
async function refresh(full = true) {
  try {
    if (!chat && full) {
      const r = await api("list");
      items = r.items.sort(
        (a, b) =>
          Number(b.state === "Human") - Number(a.state === "Human") ||
          b.updated - a.updated,
      );
      $("sync").textContent = "TMS · " + r.sync;
      $("clock").textContent = time(Date.now()) + " IST";
      id ||= items[0]?.id;
      metrics(r.cost);
      list();
    }
    if (id) {
      const c = await api(id);
      if (c.id === id) draw(c);
    }
  } catch (e) {
    $("error").textContent = e.message;
  }
}
async function act(mode, text) {
  if (busy || detail?.id !== id || (chat && location.hash.slice(1) !== id))
    return;
  busy = true;
  $("error").textContent = "";
  $("message").disabled = true;
  try {
    await api(id, { mode, text });
    $("message").value = "";
    await refresh();
  } catch (e) {
    $("error").textContent = e.message;
  } finally {
    busy = false;
    $("message").disabled = false;
    $("message").focus();
  }
}
if (chat) document.body.classList.add("chat");
for (const [v, k] of Object.entries(labels)) $("reason").add(new Option(k, v));
for (const k of ["status", "reason", "query"])
  $(k).oninput = () => {
    offset = 0;
    list();
    $("list").scrollTop = 0;
  };
for (const k of ["prev", "next"])
  $(k).onclick = () => {
    offset += k === "next" ? 25 : -25;
    list();
    $("list").scrollTop = 0;
  };
$("list").onclick = (e) => {
  const row = e.target.closest("button");
  if (!row || busy) return;
  $("identity").replaceChildren();
  $("thread").replaceChildren();
  $("preview").removeAttribute("href");
  $("take").hidden = true;
  $("composer").hidden = true;
  detail = null;
  last = "";
  id = row.dataset.id;
  location.hash = id;
  $("message").value = "";
  list();
  refresh(false);
  if (innerWidth < 850) $("detail").scrollIntoView({ behavior: "smooth" });
};
for (const k of ["timeline", "conversation"])
  $(k).onclick = () => {
    timeline = k === "timeline";
    $("timeline").classList.toggle("selected", timeline);
    $("conversation").classList.toggle("selected", !timeline);
    if (detail?.id === id) draw(detail);
  };
$("take").onclick = () => act(detail.state === "Human" ? "release" : "take");
$("composer").onsubmit = (e) => {
  e.preventDefault();
  if ($("message").value.trim()) act("ops", $("message").value);
};
// A new fragment can point to another customer even without a full navigation.
// Clear the old transcript and draft before accepting any further input.
window.addEventListener("hashchange", () => {
  if (location.hash.slice(1) !== id) {
    $("thread").replaceChildren();
    $("message").value = "";
    $("controls").hidden = true;
    location.reload();
  }
});
refresh();
setInterval(() => {
  if (!busy) refresh();
}, 4000);
