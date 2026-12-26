if (location.protocol === "file:") {
  location.replace("https://relay-ndr-rescue-mkfu.onrender.com/");
} else {
  startRelay();
}

function startRelay() {
const $ = (id) => document.getElementById(id);
const chat = location.pathname === "/chat",
  demo = location.pathname === "/",
  privateRoute = location.pathname === "/admin",
  base = chat ? "/api/chat/" : demo ? "/api/demo/" : privateRoute ? "/api/admin/" : "/api/ops/";
const icons = {
  inbox: "M4 4h16l2 10v5a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-5z M2 14h6l1 3h6l1-3h6",
  chart: "M4 20V10h4v10zM10 20V4h4v16zM16 20V8h4v12z",
  keyboard:
    "M3 5h18q1 0 1 1v12q0 1-1 1H3q-1 0-1-1V6q0-1 1-1M6 9h.1m3.9 0h.1m3.9 0h.1M18 9h.1M6 12h.1m3.9 0h.1m3.9 0h.1M18 12h.1M8 15.5h8",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  search: "M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5",
  filter:
    "M3 7h5m4 0h9M3 17h10m4 0h4M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  left: "M15 6l-6 6 6 6",
  right: "M9 6l6 6-6 6",
  x: "M6 6l12 12M6 18 18 6",
  chat: "M5 4h14q2 0 2 2v10q0 2-2 2H9l-6 4V6q0-2 2-2M7 9h10m-10 4h6",
  history: "M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v5l4 2",
  external:
    "M14 3h7v7M21 3 10 14M10 5H5a2 2 0 0 0-2 2v12q0 2 2 2h12q2 0 2-2v-5",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.5",
  send: "M21 3 3 10l8 3 3 8zM11 13 21 3",
  box: "M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
  check: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6",
  target:
    "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 12l9-9",
  copy: "M9 9h11v12H9zM5 15H3V3h11v2",
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  person: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2q0-5 8-5t8 5v2",
  robot:
    "M4 8q0-2 2-2h12q2 0 2 2v10q0 2-2 2H6q-2 0-2-2zM12 2v4M9 11v2m6-2v2M2 12v3m20-3v3M10 16h4",
  globe:
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20",
  truck:
    "M2 17V5h12v12H8m6-9h4l4 5v4h-2m-6 0h2M8 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0M20 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  alert: "M12 3 2 21h20zM12 10v4m0 3v.2",
  arrow: "M4 12h16m-6-6 6 6-6 6",
};
const icon = (k) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[k]}"/></svg>`;
document
  .querySelectorAll("[data-icon]")
  .forEach((e) => (e.outerHTML = icon(e.dataset.icon)));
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
const outcomes = {
  prepaid: "Prepaid requested",
  address_update: "Address updated",
  rto: "Return confirmed",
  reattempt: "Re-attempt scheduled",
  opt_out: "Opted out",
};
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const num = (n) => n.toLocaleString("en-IN"),
  pct = (a, b) => (b ? Number(((a * 100) / b).toFixed(2)) + "%" : "—");
const format = (opts) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...opts })
    .format;
const time = format({ hour: "2-digit", minute: "2-digit" }),
  date = format({ day: "numeric", month: "short", year: "numeric" });
function duration(ms) {
  const m = Math.floor(ms / 60000);
  return m < 1
    ? Math.max(0, Math.round(ms / 1000)) + "s"
    : m < 60
      ? m + "m"
      : m < 1440
        ? Math.floor(m / 60) + "h " + (m % 60) + "m"
        : Math.floor(m / 1440) + "d " + Math.floor((m % 1440) / 60) + "h";
}
const badge = (s) =>
  `<span class="badge ${esc(s.split(" ")[0])}">${esc(s === "Human" ? "Human" : s)}</span>`;
function mark(brand) {
  return `<b class="mark m${[...brand].reduce((s, a) => s + a.charCodeAt(0), 0) % 7}">${esc(
    brand
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0])
      .join("")
      .toUpperCase(),
  )}</b>`;
}
const markup = new Map();
const set = (k, v) => {
  if (markup.get(k) !== v) {
    $(k).innerHTML = v;
    markup.set(k, v);
  }
};
let items = [],
  matches = [],
  id = location.hash.slice(1),
  offset = 0,
  timeline = false,
  detail,
  busy = false,
  last = "",
  admin = false,
  report = [],
  stamp = 0,
  toastTimer,
  cost = 0;
const toast = (t) => {
  clearTimeout(toastTimer);
  $("notice").textContent = t;
  $("notice").hidden = false;
  toastTimer = setTimeout(() => ($("notice").hidden = true), 2600);
};
let authMode = "signup";
let role, simulated = false;
for(const id of ["auth","waiting"]) $(id).oncancel=e=>e.preventDefault();
$("leave").onclick=$("logout").onclick=async()=>{
  if(demo){location.assign("/account");return;}
  const r=await fetch("/api/auth/logout",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});
  if(r.ok) location.replace(location.pathname);
};
$("doneTeam").onclick=()=>$("members").close();
async function team(data){
  try{
    const r=await api("users",data);
    $("accounts").replaceChildren(...r.users.map(u=>{
      const row=document.createElement("p"),button=document.createElement("button");
      row.textContent=u.username+" · "+u.role+" ";
      button.textContent=u.role==="suspended"?"Restore":"Suspend";
      button.onclick=()=>team({username:u.username,role:u.role==="suspended"?"operator":"suspended"});
      row.append(button);
      return row;
    }));
    if(!r.users.length)$("accounts").textContent="No operator accounts yet.";
    if(!$("members").open)$("members").showModal();
  }catch{toast("Could not update operator access.");}
}
$("team").onclick=()=>team();
function openAuth() { if (!$('auth').open) $('auth').showModal(); }
$("authToggle").onclick = () => {
  authMode = authMode === "signup" ? "login" : "signup";
  $("authTitle").textContent = authMode === "signup" ? "Create your Relay account" : "Sign in to Relay";
  $("authPass").minLength=authMode==="signup"?8:1;
  $("authError").textContent="";
  $("authLead").textContent = authMode === "signup" ? "Save your own operator workspace." : "Use your Relay workspace credentials to continue.";
  $("authSubmit").textContent = authMode === "signup" ? "Create account" : "Sign in";
  $("authPass").autocomplete = authMode === "signup" ? "new-password" : "current-password";
  $("authToggle").textContent = authMode === "signup" ? "Already have an account? Sign in" : "New to Relay? Create an account";
};
if(privateRoute){
  $("authToggle").click();
  $("authToggle").hidden=true;
  $("authTitle").textContent="Administrator sign in";
  $("authUser").value="ops";
  $("authUser").readOnly=true;
}
async function boot(){
  if(!demo)return refresh();
  busy=true;
  $("sync").textContent="Preparing demo…";
  try{
    const r=await fetch("/api/auth/judge",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});
    if(!r.ok)throw Error();
    await refresh();
  }catch{
    $("sync").textContent="Demo unavailable";
    $("thread").textContent="Could not start the sandbox. Refresh to try again.";
  }finally{
    busy=false;
  }
}
$("authForm").onsubmit = async (e) => {
  e.preventDefault(); $("authError").textContent = "";
  try {
    const r = await fetch(`/api/auth/${authMode}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: $("authUser").value, password: $("authPass").value }) });
    const data = await r.json(); if (!r.ok) throw Error(data.error || "Unable to sign in");
    $("auth").close(); location.replace(data.role==="admin"?"/admin":"/account");
  } catch (err) { $("authError").textContent = err.message; }
};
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
  if (!r.ok) {
    if (!chat && [401,403].includes(r.status)) {
      if(demo){if(role)location.reload();else $("sync").textContent="Refresh to retry";}
      else if(role) location.reload();
      else if(r.status===401){$("waiting").close();openAuth();}
      else if(!$("waiting").open)$("waiting").showModal();
    }
    throw Error(
      r.status === 409
        ? "Message blocked. Check takeover and brand policy."
        : r.status === 401
          ? "Sign in to the operations desk to continue."
          : r.status === 404
            ? "Chat missing or expired. Request a fresh link."
            : "Connection interrupted. Retrying…",
    );
  }
  return r.json();
}
function summary(rows) {
  const done = rows.filter((c) => ["Rescued", "Returned"].includes(c.state)),
    n = done.length;
  const times = done.map((c) => c.finished - c.started).sort((a, b) => a - b);
  const rescued = done.filter((c) => c.state === "Rescued").length;
  return {
    total: rows.length,
    rescued,
    returned: n - rescued,
    resolved: n,
    replied: rows.filter((c) => c.responded).length,
    human: rows.filter((c) => c.state === "Human").length,
    median: n
      ? (times[Math.floor(n / 2)] + times[Math.floor((n - 1) / 2)]) / 2
      : null,
  };
}
function metrics() {
  const s = summary(items);
  const cards = [
    ["Contacted", num(s.total), num(s.replied) + " replied", "chat"],
    [
      "Resolved",
      num(s.resolved),
      num(s.rescued) + " rescued · " + num(s.returned) + " returned",
      "check",
    ],
    [
      "Rescue rate",
      pct(s.rescued, s.total),
      "Of all contacted shipments",
      "target",
    ],
    [
      "Median resolution",
      s.median === null ? "—" : duration(s.median),
      "Target under 2 hours",
      "clock",
    ],
  ];
  set(
    "metrics",
    cards
      .map(
        ([k, v, n, d]) =>
          `<article><i>${icon(d)}</i><div>${k}<strong>${v}</strong><small>${n}</small></div></article>`,
      )
      .join(""),
  );
  if (admin) analytics(s);
}
function analytics(s) {
  const count = (fn) => items.filter(fn).length;
  const states = [
    "Active",
    "Human",
    "Rescued",
    "Returned",
    "Opted out",
    "Closed",
    "Writing",
  ].map((state) => [state, count((c) => c.state === state)]);
  let start = 0;
  const chart = states
    .map(([state, n], i) => {
      const part = (n * 100) / (s.total || 1);
      const v = `<circle class="c${i}" cx="60" cy="60" r="50" pathLength="100" stroke-dasharray="${part} ${100 - part}" stroke-dashoffset="${-start}"/>`;
      start += part;
      return v;
    })
    .join("");
  const groups = Object.entries(labels)
    .map(([code, label]) => [code, label, count((c) => c.reason === code)])
    .sort((a, b) => b[2] - a[2]);
  const brands = [...new Set(items.map((c) => c.brand))];
  report = brands
    .map((b) => ({ brand: b, ...summary(items.filter((c) => c.brand === b)) }))
    .sort((a, b) => b.human - a.human || b.total - a.total);
  const overdue = count(
    (c) =>
      ["Active", "Human", "Writing"].includes(c.state) &&
      Date.now() - c.started >= 7200000,
  );
  const card = (title, value, body) =>
    `<div><small>${title}</small><strong>${value}</strong><small>${body}</small></div>`;
  const html = `<section class="panel workload"><h2>Queue health</h2><div class="ringwrap"><div class="ring"><svg viewBox="0 0 120 120">${chart}</svg><div><b>${num(s.total)}</b><small>Shipments</small></div></div><div class="legend">${states
    .filter(([k, n]) => n || k === "Human")
    .map(
      ([state, n]) =>
        `<button data-filter="status" data-value="${state}">${badge(state)}<b>${num(n)}</b></button>`,
    )
    .join("")}</div></div></section>
 <section class="panel"><h2>Failure reasons</h2><div class="bars">${groups.map(([key, label, n]) => `<button data-filter="reason" data-value="${key}"><span>${label}<b>${num(n)}</b></span><progress value="${n}" max="${s.total || 1}"></progress></button>`).join("")}</div></section>
 <section class="panel attention"><h2>Desk priorities</h2><button data-filter="status" data-value="Human">${card("Needs human review", num(s.human), "Open the human queue")}${icon("arrow")}</button>${card("Open for 2 hours or more", num(overdue), "Since the first message")}${card("Cost per rescue", s.rescued && cost ? "₹" + (cost / s.rescued).toFixed(2) : "—", cost ? "Estimated from configured costs" : "No pilot costs configured")}</section>
 <section class="panel breakdown"><div class="row"><h2>Brand performance</h2><small>${num(brands.length)} brands</small></div><div class="tablewrap"><table><thead><tr>${["Brand", "Contacted", "Replied", "Human", "Rescued", "Returned", "Rescue rate", "Median time"].map((t) => "<th>" + t + "</th>").join("")}</tr></thead><tbody>${report.map((r) => `<tr><td><button data-filter="brandFilter" data-value="${esc(r.brand)}">${mark(r.brand)}${esc(r.brand)}</button></td>${[r.total, r.replied, r.human, r.rescued, r.returned].map((n) => "<td>" + num(n) + "</td>").join("")}<td>${pct(r.rescued, r.total)}</td><td>${r.median === null ? "—" : duration(r.median)}</td></tr>`).join("")}</tbody></table></div><p>Rescues count accepted re-attempt, address and payment updates. Final delivery requires a courier scan.</p></section>`;
  set("admin", html);
  const recent = [...items].sort((a,b)=>b.updated-a.updated).slice(0,5);
  const delivered = items.filter(c=>c.finalScan==="Delivered").length;
  const returned = items.filter(c=>c.finalScan==="RTO").length;
  const unknown = items.filter(c=>c.state==="Rescued" && !c.finalScan).length;
  $("attribution").textContent = `Carrier results recorded by admins · ${delivered} delivered · ${returned} returned · ${unknown} awaiting a result`;
  $("benchResult").textContent = `${num(s.rescued)} rescues across ${num(s.total)} contacted shipments. These are workflow outcomes. Final delivery and avoided returns require carrier follow-up.`;
  set("insights", `<div class="funnel"><h2>Recovery breakdown</h2>${[
    ["Reply rate",s.replied,s.total,"contacted"],
    ["Resolved after reply",s.resolved,s.replied,"replies"],
    ["Rescued among resolved",s.rescued,s.resolved,"resolved"]
  ].map(([name,n,total,unit])=>`<div><strong>${name} · ${pct(n,total)}</strong><progress max="${total||1}" value="${n}"></progress><small>${n} of ${total} ${unit}</small></div>`).join("")}</div>
  <div><h2>Recent shipment history</h2>${recent.map(c=>`<button data-history="${esc(c.id)}"><span>${esc(c.brand)} · ${esc(c.awb)}<small>${esc(labels[c.reason])} · ${esc(outcomes[c.outcome] || (c.responded?"Customer replied":"Awaiting response"))}</small></span><span>${badge(c.state)}<small>${date(c.updated)} · ${time(c.updated)} IST</small></span></button>`).join("")||"No shipment activity yet."}</div>`);
  $("asof").textContent =
    "All shipments · Updated " + time(Date.now()) + " IST";
}
function list() {
  const q = $("query").value.trim().toLowerCase();
  const filters = [
    ["status", "state"],
    ["reason", "reason"],
    ["brandFilter", "brand"],
    ["langFilter", "lang"],
  ];
  matches = items.filter(
    (c) =>
      filters.every(([k, f]) => !$(k).value || c[f] === $(k).value) &&
      [c.awb, c.brand, c.city].join(" ").toLowerCase().includes(q),
  );
  const sort = $("sort").value;
  matches.sort((a, b) =>
    sort === "old"
      ? a.started - b.started
      : (sort === "priority"
          ? Number(b.state === "Human") - Number(a.state === "Human")
          : 0) || b.updated - a.updated,
  );
  if (offset >= matches.length) offset = 0;
  $("filters").classList.toggle(
    "filtered",
    !!($("brandFilter").value || $("langFilter").value || sort !== "priority"),
  );
  $("count").textContent = num(matches.length);
  $("page").textContent = matches.length
    ? num(offset + 1) +
      "–" +
      num(Math.min(offset + 25, matches.length)) +
      " of " +
      num(matches.length)
    : "0 shipments";
  $("prev").disabled = offset === 0;
  $("next").disabled = offset + 25 >= matches.length;
  const rows = matches
    .slice(offset, offset + 25)
    .map(
      (c) =>
        `<button class="shipment ${id === c.id ? "current" : ""}" aria-pressed="${id === c.id}" data-id="${c.id}">${mark(c.brand)}<span class="summary"><span class="row"><strong>${esc(c.brand)}</strong>${badge(c.state)}</span><span class="awbid">${esc(c.awb)}</span><span class="issue">${esc(labels[c.reason] || c.reason)} · ${esc(c.city)}</span></span></button>`,
    )
    .join("");
  set(
    "list",
    rows ||
      '<div class="empty"><b>No shipments found</b><p>Try a different search or filter.</p><button id="clearAll">Clear filters</button></div>',
  );
}
function facts(c) {
  const rows = [
    ["box", "Tracking ID", c.awb],
    ["pin", "Destination", c.city],
    ["globe", "Language", language[c.lang] || c.lang],
    ["truck", "Attempt", c.attempt],
    ["clock", "Opened", date(c.started) + " · " + time(c.started)],
  ];
  const events = c.events
    .filter((e) => e.role === "system")
    .reverse()
    .slice(0, 3);
  return `<div class="illustration"><svg viewBox="0 0 288 108" aria-hidden="true" fill="none">
 <path d="M0 103V70h14V50h16v53h10V30h25v73h12V58h22v45h94V49h16V30h17v73h10V56h24V39h15v64" fill="#dcdffc"/>
 <path d="M0 103V84h27V65h30v38h12V81h19v22h117V70h28v33h22V77h26v26" fill="#c8cdf8"/>
 <path d="M12 31C62 -2 136 13 135 25s-47 9-24-1 49 10 71 14 37-32 79-9" stroke="#9594e7" stroke-width="2" stroke-dasharray="4 5"/>
 <path d="M213 23c0-16 24-16 24 0 0 7-12 19-12 19s-12-12-12-19" fill="#6053dd"/><circle cx="225" cy="23" r="4" fill="white"/>
 <path d="M83 96V48q0-6 6-6h78v54z" fill="#6356e5"/><path d="M167 55h23l19 23v18h-42" fill="#4136ba"/><path d="M173 60h15l12 16h-27" fill="#dcf8ff"/>
 <path d="M84 87h83v9H84" fill="#5044ca"/><path d="M96 60h31l-6-6m6 6-6 6m24 7h-30l6-6m-6 6 6 6" stroke="white" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
 <path d="M204 84h5v5h-5" fill="#ffdc89"/><path d="M63 69h12m-24 8h24m-13 8h13" stroke="#9a97ef" stroke-width="3" stroke-linecap="round"/>
 <path d="M0 104h288" stroke="#a7ade6" stroke-width="2"/><g fill="#252546"><circle cx="105" cy="95" r="10"/><circle cx="188" cy="95" r="10"/></g><g fill="#dce3ff"><circle cx="105" cy="95" r="4"/><circle cx="188" cy="95" r="4"/></g></svg></div>
 <div class="issuecard"><small>Failure reason</small><strong>${esc(labels[c.reason] || c.reason)}</strong></div>
 <dl>${rows.map(([key, t, v]) => `<div><dt>${icon(key)}${t}</dt><dd>${esc(v)}${key === "box" ? '<button class="copy" aria-label="Copy tracking ID">' + icon("copy") + "</button>" : ""}</dd></div>`).join("")}</dl>
 <div class="activity"><h3>Recent activity</h3>${events.map((e) => `<div><b>${esc(e.text.startsWith("NDR received") ? "NDR received" : e.text)}</b><small>${date(e.at)} · ${time(e.at)}</small></div>`).join("")}<button id="allEvents" class="link">View timeline ${icon("right")}</button></div>`;
}
function transcript(c) {
  let day = "";
  return c.events
    .filter((e) => timeline || e.role !== "system")
    .map((e) => {
      const dt = date(e.at);
      const sep =
        dt !== day
          ? `<div class="date">${dt === date(Date.now()) ? "Today" : dt}</div>`
          : "";
      day = dt;
      if (e.role === "system")
        return (
          sep +
          `<div class="system">${icon(e.text.startsWith("TMS accepted") ? "check" : "history")}<span>${esc(e.text)}</span><small>${time(e.at)}</small></div>`
        );
      const name = {
        agent: "Relay agent",
        ops: "Delivery desk",
        customer: chat ? "You" : "Customer",
      }[e.role];
      const iconName = e.role === "agent" ? "robot" : "person";
      return (
        sep +
        `<div class="bubble ${e.role}"><i>${icon(iconName)}</i><div><div class="byline">${name} <small>${time(e.at)}</small></div><div class="bodytext">${esc(e.text)}</div></div></div>`
      );
    })
    .join("");
}
function draw(c) {
  detail = c;
  set(
    "identity",
    `${mark(c.brand)}<div><div class="row"><h2>${esc(c.brand)}</h2>${badge(c.state)}</div><div class="sub">${esc(c.awb)} · ${esc(c.city)}${c.simulated?" · Simulation":""}</div></div>`,
  );
  $("preview").href = "/chat#" + c.chatToken;
  $("scan").hidden = chat || role!=="admin" || c.state!=="Rescued" || !!c.finalScan;
  if ($("scan").dataset.case !== c.id) {
    $("scan").dataset.case=c.id;
    $("scanValue").value="";
  }
  if (!chat) set("facts", facts(c));
  const thread = $("thread"),
    html = transcript(c);
  const nearEnd =
    !last ||
    thread.scrollHeight - thread.clientHeight - thread.scrollTop < 60 ||
    busy;
  if (last !== html) {
    const follow =
      !last ||
      thread.scrollHeight - thread.clientHeight - thread.scrollTop < 60 ||
      busy;
    last = html;
    thread.innerHTML = html;
    if (follow) thread.scrollTop = thread.scrollHeight;
  }
  const human = c.state === "Human",
    active = c.state === "Active";
  const canSwitch = (human || active) && !c.pendingWrite;
  $("controls").hidden = false;
  $("take").hidden = chat || !canSwitch;
  set(
    "take",
    icon(human ? "robot" : "person") + (human ? "Resume agent" : "Take over"),
  );
  const label = c.pendingWrite
    ? "Awaiting TMS confirmation"
    : human
      ? "You’re in control"
      : active
        ? "Relay is handling this"
        : outcomes[c.outcome] || "Conversation closed";
  set(
    "mode",
    chat
      ? human
        ? "Assigned to support. Automatic replies are paused."
        : !active
        ? esc(label)
        : ""
      : `${icon(human ? "person" : active ? "robot" : "check")}<span>${esc(label)}</span>`,
  );
  $("mode").hidden = chat && active;
  $("composer").hidden = chat
    ? c.state === "Opted out"
    : !human || c.pendingWrite === true;
  $("message").placeholder =
    chat && !active && !human ? "Send STOP to opt out" : "Write a message…";
  if (!chat && !$("work").hidden) $("work").classList.remove("noCase");
  if (nearEnd) thread.scrollTop = thread.scrollHeight;
}
function clear() {
  detail = null;
  last = "";
  for (const k of ["identity", "facts", "thread"]) {
    markup.delete(k);
    $(k).replaceChildren();
  }
  $("preview").removeAttribute("href");
  $("controls").hidden = true;
  $("message").value = "";
  $("work").classList.remove("showInfo");
}
function select(next, open = false) {
  if (busy) return;
  if (id !== next) {
    stamp++;
    clear();
    $("error").hidden = true;
    $("error").dataset.kind = "";
    id = next;
    history.replaceState(null, "", location.pathname + (id ? "#" + id : ""));
  }
  $("work").classList.toggle("expanded", open && !!id);
  $("work").classList.toggle("noCase", !id);
  if (!id) {
    $("thread").innerHTML =
      '<div class="empty">Select a shipment to view its conversation.</div>';
    return;
  }
  list();
  refresh(false);
}
function failure(e) {
  $("error").textContent = e.message;
  $("error").hidden = false;
}
async function refresh(full = true) {
  const ticket = ++stamp;
  try {
    if (!chat && full) {
      const r = await api(admin?"report":"list");
      if (ticket !== stamp) return;
      $("waiting").close();
      $("auth").close();
      const first=!role;
      role=r.role;
      if(!demo && !privateRoute && role==="admin"){location.replace("/admin");return;}
      $("dashboard").hidden=role==="operator";
      $("team").hidden=role!=="admin";
      $("export").hidden=role!=="admin";
      $("logout").hidden=Boolean(r.guestOnly);
      $("logout").textContent=role==="judge"?"Sign in / Sign up":(role==="admin"?"Admin":"Operator")+" · Sign out";
      items = r.items;
      cost = r.cost;
      simulated = r.sync === "Simulation";
      $("tour").querySelector("span").textContent = simulated ? "JUDGE DEMO · SIMULATION" : "JUDGE DEMO · LIVE SANDBOX";
      $("tour").querySelector("p").textContent = simulated
        ? "Sandbox unavailable. This session uses sample shipments and local actions only. Use PIN 560001 for address tests."
        : "A simulated customer picks a new slot. Follow the agent’s replies and the transport system’s response.";
      $("sync").textContent = simulated && role==="operator" ? "Practice · temporary" : "TMS · " + r.sync;
      $("proof").hidden=role!=="judge";
      if(role==="judge") {
        const rescued=items.filter(c=>c.state==="Rescued"),
          delivered=rescued.filter(c=>c.finalScan==="Delivered").length,
          returned=rescued.filter(c=>c.finalScan==="RTO").length;
        $("proofMode").textContent=simulated?"Simulation · no carrier writes":"Sandbox · external TMS";
        $("proofCounts").innerHTML=[
          ["Contacted",items.length],["TMS outcomes",simulated?0:rescued.length],
          ["Local outcomes",simulated?rescued.length:0],["Delivered scans",delivered],
          ["RTO scans",returned],["Awaiting scans",rescued.length-delivered-returned]
        ].map(([label,n])=>`<div><strong>${num(n)}</strong><span>${label}</span></div>`).join("");
        $("proofNote").textContent=simulated
          ? "Current session uses local examples. Open a new session after the provider recovers to verify external writes."
          : "TMS outcomes show accepted actions. Final delivery counts need a recorded carrier result.";
      }
      $("practiceNote").hidden=!(simulated && role==="operator");
      if (r.guestOnly) $("tour").querySelector("p").textContent+=" Guest-only access. Account storage is unavailable.";
      $("sync").classList.toggle(
        "warn",
        !["Connected", "Syncing","Sandbox"].includes(r.sync),
      );
      const brands = [...new Set(items.map((c) => c.brand))].sort();
      const menu = $("brandFilter");
      if (menu.dataset.loaded !== brands.join("|")) {
        const prev = menu.value;
        menu.length = 1;
        for (const b of brands) menu.add(new Option(b, b));
        menu.value = prev || "";
        menu.dataset.loaded = brands.join("|");
      }
      list();
      if (!id && matches.length) {
        id = matches[0].id;
        list();
      }
      if(first && demo && !location.hash)view(true);
      else metrics();
    }
    if (id && !admin) {
      const c = await api(id);
      if (ticket === stamp && c.id === id) draw(c);
    } else if (chat || !items.length)
      $("thread").textContent = chat
        ? "Open the chat link for your shipment."
        : "Waiting for the first incoming shipment…";
    if (!busy && $("error").dataset.kind !== "action") $("error").hidden = true;
  } catch (e) {
    if (ticket === stamp) {
      failure(e);
      if (!chat) {
        $("sync").textContent = "Reconnecting";
        $("sync").classList.add("warn");
      }
    }
  }
}
async function act(mode, text) {
  if (busy || detail?.id !== id || (chat && location.hash.slice(1) !== id))
    return;
  busy = true;
  stamp++;
  $("error").hidden = true;
  $("error").dataset.kind = "";
  $("message").disabled = true;
  $("take").disabled = true;
  try {
    await api(id, { mode, text });
    $("message").value = "";
    await refresh();
  } catch (e) {
    $("error").dataset.kind = "action";
    failure(e);
  } finally {
    busy = false;
    $("message").disabled = false;
    $("take").disabled = false;
    if (!$("composer").hidden) $("message").focus();
  }
}
if (chat) document.body.classList.add("chat");
for (const [v, l] of Object.entries(labels))
  $("demoReason").add(new Option(l, v));
for (const [v, l] of Object.entries(language))
  $("demoLanguage").add(new Option(l, v));
let token;
$("new").onclick = () => {
  if (busy) return;
  token = crypto.randomUUID();
  $("createError").textContent = "";
  $("create").showModal();
};
$("cancel").onclick = () => $("create").close();
$("create").oncancel = (e) => {
  if (busy) e.preventDefault();
};
$("demo").onchange = () => (token = crypto.randomUUID());
$("demo").onsubmit = async (e) => {
  e.preventDefault();
  if (busy) return;
  busy = true;
  stamp++;
  const btn = $("submitDemo");
  btn.textContent = "Creating shipment…";
  $("createError").textContent = "";
  for (const key of ["demoLanguage", "demoReason", "submitDemo", "cancel"])
    $(key).disabled = true;
  try {
    const r = await api("demo", {
      reason: $("demoReason").value,
      lang: $("demoLanguage").value,
      token,
    });
    $("create").close();
    reset();
    expandFilters(false);
    offset = 0;
    busy = false;
    clear();
    id = r.id;
    history.replaceState(null, "", "#" + id);
    tab(false);
    view(false);
    $("work").classList.add("expanded");
    await refresh();
    toast("Demo shipment created");
  } catch {
    $("createError").textContent =
      "Could not create a shipment. Check TMS status and retry.";
  } finally {
    busy = false;
    btn.textContent = "Create and open shipment";
    for (const key of ["demoLanguage", "demoReason", "submitDemo", "cancel"])
      $(key).disabled = false;
  }
};
for (const [v, l] of Object.entries(labels)) $("reason").add(new Option(l, v));
for (const [v, l] of Object.entries(language))
  $("langFilter").add(new Option(l, v));
const fields = [
  "status",
  "reason",
  "brandFilter",
  "langFilter",
  "sort",
  "query",
];
function reset() {
  for (const k of fields) $(k).value = k === "sort" ? "priority" : "";
}
function filter() {
  offset = 0;
  list();
  $("list").scrollTop = 0;
  if (!busy && !matches.slice(0, 25).some((c) => c.id === id))
    select(matches[0]?.id || "");
}
for (const k of fields) $(k).oninput = filter;
function expandFilters(open) {
  $("advanced").hidden = !open;
  $("filters").setAttribute("aria-expanded", String(open));
}
$("filters").onclick = () => expandFilters($("advanced").hidden);
$("reset").onclick = () => {
  reset();
  filter();
};
for (const k of ["prev", "next"])
  $(k).onclick = () => {
    if (busy) return;
    offset += k === "next" ? 25 : -25;
    list();
    select(matches[offset]?.id || "");
    $("list").scrollTop = 0;
  };
$("list").onclick = (e) => {
  const row = e.target.closest("button");
  if (!row || busy) return;
  if (row.id === "clearAll") return $("reset").click();
  select(row.dataset.id, true);
};
function tab(next) {
  timeline = next;
  last = "";
  $("timeline").classList.toggle("selected", timeline);
  $("conversation").classList.toggle("selected", !timeline);
  if (detail?.id === id) draw(detail);
}
$("conversation").onclick = () => tab(false);
$("timeline").onclick = () => tab(true);
$("take").onclick = () => {
  if (detail) act(detail.state === "Human" ? "release" : "take");
};
$("composer").onsubmit = (e) => {
  e.preventDefault();
  if ($("message").value.trim()) act("ops", $("message").value);
};
$("back").onclick = () => $("work").classList.remove("expanded", "showInfo");
$("info").onclick = () => $("work").classList.toggle("showInfo");
$("closeInfo").onclick = () => $("work").classList.remove("showInfo");
$("facts").onclick = async (e) => {
  if (e.target.closest("#allEvents")) {
    tab(true);
    $("closeInfo").click();
  }
  if (e.target.closest(".copy")) {
    try {
      await navigator.clipboard.writeText(detail.awb);
      toast("Tracking ID copied");
    } catch {
      toast("Select the tracking ID to copy it");
    }
  }
};
function view(show) {
  admin = show;
  $("tour").hidden=!show || role!=="judge";
  $("insights").hidden=!show;
  $("benchmarks").hidden=!show;
  $("proof").hidden=!show || role!=="judge";
  $("work").hidden = admin;
  $("admin").hidden = $("overview").hidden = !admin;
  $("dashboard").setAttribute("aria-current", admin ? "page" : "false");
  $("inbox").setAttribute("aria-current", admin ? "false" : "page");
  document.body.classList.toggle("report", admin);
  window.scrollTo(0, 0);
  metrics();
  if (!admin) refresh(false);
}
function openHistory(next){
  reset();
  view(false);
  select(next,true);
  tab(true);
}
$("insights").onclick=e=>{
  const row=e.target.closest("[data-history]");
  if(row)openHistory(row.dataset.history);
};
const checks = $("checks");
let evidence;
function showTrial(i) {
  const r = evidence.results[i];
  $("trialList").innerHTML = evidence.results.map((entry,n)=>
    `<button data-trial="${n}" aria-pressed="${i===n}">${entry.passed?"✓":"!"} ${esc(entry.title)}</button>`).join("");
  $("trialList").querySelectorAll("button").forEach(button=>button.onclick=()=>{
    showTrial(Number(button.dataset.trial));
    $("trialList").children[button.dataset.trial].focus();
  });
  const roles = {agent:"Relay",customer:"Customer",system:"System"};
  $("trialDetail").innerHTML = `
    <h3>${esc(r.description)}</h3>
    <p class="verdict" data-pass="${r.passed}">${r.passed?"Passed · ":"Failed · Expected "}${esc(r.rule)}</p>
    <div class="proof">
      <div><strong>${r.attempts.length}</strong>Write requests</div>
      <div><strong>${r.applied}</strong>Changes applied</div>
      <div><strong>${r.attempts.filter(a=>a.duplicate).length}</strong>Duplicates blocked</div>
    </div>
    ${r.attempts.map((a,n)=>`<div class="attempt"><span>Request ${n+1} · ${esc(a.action)}</span><code>${esc(a.key)}</code><b>${a.duplicate?"Reused key":"New key"}</b></div>`).join("")}
    <details><summary>Inspect conversation and system events</summary>
      ${r.events.map(e=>`<div class="trace"><b>${roles[e.role]}</b><span>${esc(e.text)}</span></div>`).join("")}
    </details>`;
}
async function runChecks() {
  $("trialDetail").replaceChildren();
  $("trialList").replaceChildren();
  $("checkStatus").textContent="Running four isolated checks…";
  $("saveChecks").disabled=$("rerun").disabled=$("testRelay").disabled=true;
  try {
    evidence=await api("safeguards",{});
    const count=evidence.results.filter(r=>r.passed).length;
    $("checkStatus").textContent=`${count} of ${evidence.results.length} passed · Build ${evidence.revision}`;
    showTrial(0);
    $("saveChecks").disabled=false;
  } catch {
    $("checkStatus").textContent="Could not run the checks. Retry or refresh your session.";
  } finally {
    $("rerun").disabled=$("testRelay").disabled=false;
  }
}
$("testRelay").onclick=()=>{ checks.showModal(); runChecks(); };
$("closeChecks").onclick=()=>checks.close();
$("rerun").onclick=runChecks;
$("saveChecks").onclick=()=>{
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify(evidence,null,2)],{type:"application/json"}));
  a.download="relay-safeguards-"+evidence.revision+".json";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
const scripts={
  en:["Tomorrow morning","Day after tomorrow morning","Yes"],
  hi:["कल सुबह","परसों सुबह","हाँ"],
  hinglish:["kal subah","parso subah","haan"],
  ta:["நாளை காலை","மறுநாள் காலை","ஆம்"],
  te:["రేపు ఉదయం","ఎల్లుండి ఉదయం","అవును"],
};
$("endTour").onclick=()=>$("playback").close();
$("scanSave").onclick=async()=>{
  const result=$("scanValue").value;
  if (!result || id!==detail?.id || !confirm("Record "+result+" for "+detail.awb+"? This is final.")) return;
  try { await api(id,{mode:"scan",result}); await refresh(); } catch(e) { failure(e); }
};
$("playback").onclose=()=>window.speechSynthesis?.cancel();
$("voiceDemo").onclick=async()=>{
  const lang=$("tourLang").value, status=$("tourStatus"), modal=$("playback");
  $("tourTitle").textContent="No reply · Voice preview";
  $("tourHistory").hidden=$("speak").hidden=true;
  $("tourFeed").textContent="";
  status.textContent="Simulating the reminder and wait…";
  modal.showModal();
  $("voiceDemo").disabled=$("runTour").disabled=true;
  try {
    const {id:shipment,voice:[locale,text]}=await api("demo",{reason:"CUSTOMER_NOT_REACHABLE",lang,token:crypto.randomUUID(),previewVoice:true});
    status.textContent="No reply after one reminder. Assigned to the desk. Preview only, no phone call.";
    $("tourFeed").textContent=text;
    $("speak").hidden=!window.speechSynthesis;
    $("speak").onclick=()=>{
      speechSynthesis.cancel();
      const message=new SpeechSynthesisUtterance(text);
      message.lang=locale;
      message.onerror=()=>{if(modal.open) status.textContent="Audio unavailable. Read the preview below. No call was made.";};
      speechSynthesis.speak(message);
    };
    $("tourHistory").hidden=false;
    $("tourHistory").onclick=()=>{modal.close();openHistory(shipment);};
  } catch {status.textContent="Preview unavailable. Please retry.";}
  finally { $("voiceDemo").disabled=$("runTour").disabled=false; await refresh(); }
};
$("runTour").onclick=async()=>{
  $("tourTitle").textContent="Live agent demo";
  $("speak").hidden=true;
  const modal=$("playback"), feed=$("tourFeed"), status=$("tourStatus");
  const lang=$("tourLang").value;
  const saturday=new Date(Date.now()+19800000).getUTCDay()===6;
  const lines=[scripts[lang][saturday?1:0],scripts[lang][2]];
  const pause=()=>new Promise(resolve=>setTimeout(resolve,1600));
  let shipment;
  $("runTour").disabled=true;
  $("tourHistory").hidden=true;
  feed.replaceChildren();
  status.textContent="1 / 4 · Creating a missed delivery in the sandbox…";
  modal.showModal();
  async function display(){
    const c=await api(shipment);
    feed.innerHTML=c.events.map(event=>`<div class="tour-${esc(event.role)}"><small>${esc(({customer:"Simulated customer",agent:"Relay agent",system:"System",ops:"Operator"})[event.role])} · ${time(event.at)} IST</small>${esc(event.text)}</div>`).join("");
    feed.scrollTop=feed.scrollHeight;
    return c;
  }
  try{
    shipment=(await api("demo",{reason:"CUSTOMER_NOT_REACHABLE",lang,token:crypto.randomUUID()})).id;
    const c=await display();
    status.textContent="2 / 4 · "+c.awb+" · Relay asks for a new delivery slot.";
    for(const [i,text] of lines.entries()){
      await pause();
      if(!modal.open)return;
      status.textContent=i?(simulated?"4 / 4 · Simulating confirmation…":"4 / 4 · Confirming the slot with the TMS…"):"3 / 4 · Checking the requested day and time…";
      const result=await fetch("/api/chat/"+c.chatToken,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text})});
      if(!result.ok)throw Error();
      const current=await display();
      if(!i){
        if(current.proposal!=="reattempt"){
          status.textContent="No re-attempt proposed. Review the timeline to continue.";
          return;
        }
        status.textContent="3 / 4 · Relay asks for confirmation.";
      }else status.textContent=current.state==="Rescued"?
        (simulated?"4 / 4 · Simulated retry. No TMS write.":"4 / 4 · TMS accepted the new slot. Delivery is still pending."):
        "4 / 4 · Booking unconfirmed. Check the timeline for the latest status.";
    }
  }catch{
    status.textContent="Demo interrupted. Check shipment history before retrying.";
  }finally{
    await refresh();
    $("runTour").disabled=false;
    $("tourHistory").hidden=!shipment;
    $("tourHistory").onclick=()=>{modal.close();openHistory(shipment);};
  }
};
$("dashboard").onclick = () => {if(["judge","admin"].includes(role))view(true)};
$("inbox").onclick = () => {
  view(false);
  $("back").click();
};
$("admin").onclick = (e) => {
  const b = e.target.closest("[data-filter]");
  if (!b || busy) return;
  reset();
  $(b.dataset.filter).value = b.dataset.value;
  expandFilters(b.dataset.filter === "brandFilter");
  view(false);
  filter();
  $("back").click();
};
$("export").onclick = async () => {
  if(role!=="admin")return;
  await api("report");
  const csv = [
    "Brand,Contacted,Replied,Human,Rescued,Returned,Rescue percentage,Median seconds",
    ...report.map((r) =>
      [
        '"' + r.brand.replace(/^[=+@-]/, "'$&").replaceAll('"', '""') + '"',
        r.total,
        r.replied,
        r.human,
        r.rescued,
        r.returned,
        pct(r.rescued, r.total),
        r.median === null ? "" : Math.round(r.median / 1000),
      ].join(","),
    ),
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "relay-brand-summary.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$("help").onclick = () => $("shortcuts").showModal();
$("dismiss").onclick = () => $("shortcuts").close();
$("error").onclick = () => ($("error").hidden = true);
document.addEventListener("keydown", (e) => {
  if (
    chat ||
    busy ||
    checks.open ||
    $("create").open ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    $("shortcuts").open ||
    ["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)
  )
    return;
  if (e.key === "?") $("help").click();
  if (admin) return;
  if (e.key === "Escape") $("work").classList.remove("expanded", "showInfo");
  if (e.key === "/") {
    e.preventDefault();
    $("back").click();
    $("query").focus();
  }
  if (e.key === "t") tab(!timeline);
  if (["j", "k"].includes(e.key)) {
    const i = matches.findIndex((c) => c.id === id) + (e.key === "j" ? 1 : -1);
    if (!matches[i]) return;
    offset = Math.floor(i / 25) * 25;
    select(matches[i].id, true);
    $("list").querySelector(".current")?.scrollIntoView({ block: "nearest" });
  }
});
window.addEventListener("hashchange", () => {
  if (location.hash.slice(1) !== id) {
    clear();
    location.reload();
  }
});
boot();
setInterval(() => {
  if (!busy && !document.hidden) refresh();
}, 4000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && !busy) refresh();
});

function estimateSavings() {
  const input = $("avoided");
  const n = input.valueAsNumber;
  $("savings").textContent = input.validity.valid && Number.isInteger(n)
    ? `₹${num(n * 150)} – ₹${num(n * 200)} gross monthly savings`
    : "Enter a whole number from 0 to 1 crore.";
}
$("avoided").addEventListener("input", estimateSavings);
estimateSavings();
}
