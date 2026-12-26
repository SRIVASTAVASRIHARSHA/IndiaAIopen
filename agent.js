import { classify } from "./intent.js";
import { say, opening } from "./copy.js";
export const restricted =
  /refund|discount|cashback|free (delivery|shipping)|छूट|मुफ्त|रिफंड|पैसे वापस|தள்ளுபடி|இலவச|பணம் திரும்ப|రిఫండ్|డిస్కౌంట్|ఉచిత|తగ్గింపు/i;
export const stop = (t) =>
  /^\s*(?:please\s+)?stop(?:\s|$|[.! ,])/i.test(t) ||
  /unsubscribe|opt[ -]?out|stop (?:sending|messaging|texting)|do not (contact|message)|no more (?:delivery )?messages|contact mat karo|message.*band karo|मैसेज बंद|मैसेज भेजना बंद|संदेश बंद|செய்தி அனுப்ப வேண்டாம்|మెసేజ్ పంపొద్దు|సందేశాలు ఆపండి/i.test(
    t,
  );
const yes =
  /^(?:yes|yep|yeah|y|ok(?:ay)?|sure|confirm(?:ed)?|correct|go ahead|please do|haan?|han|ji|theek hai|sahi hai|हाँ|हां|जी|ठीक है|ஆம்|சரி|అవును|సరే|ఖచ్చితంగా)(?:[ ,.!।]+(?:please|correct|confirm|it|do it|go ahead|sahi hai|ji|bilkul|kar do|सही है|ठीक है|சரி|సరే|సరైనది))*[ ,.!।✅]*$/iu;
export const day = (n, now = Date.now()) =>
  new Date(now + 19800000 + n * 86400000).toISOString().slice(0, 10);
function dateOf(t, now) {
  const iso = t.match(/\d{4}-\d\d-\d\d/)?.[0];
  if (iso) return iso;
  const i = [
    /\b(today|aaj)\b|आज|இன்று|ఈ రోజు|ఈరోజు/,
    /day after tomorrow|\bparso[n]?\b|परसों?|மறுநாள்|ఎల్లుండి/,
    /\b(tomorrow|tmrw|tmr|kal)\b|कल|நாளை|రేపు/,
    /in 3 days/,
  ].findIndex((r) => r.test(t));
  if (i >= 0) return day([0, 2, 1, 3][i], now);
  const weekday = [
    "sunday|ఆదివారం|रविवार|ஞாயிறு",
    "monday|సోమవారం|सोमवार|திங்கள்",
    "tuesday|మంగళవారం|मंगलवार|செவ்வாய்",
    "wednesday|బుధవారం|बुधवार|புதன்",
    "thursday|గురువారం|गुरुवार|வியாழன்",
    "friday|శుక్రవారం|शुक्रवार|வெள்ளி",
    "saturday|శనివారం|शनिवार|சனி",
  ].findIndex((w) => new RegExp(w).test(t));
  if (weekday >= 0)
    return day((weekday - new Date(day(0, now)).getUTCDay() + 7) % 7, now);
}
export const valid = (date, now) =>
  [0, 1, 2, 3].some((i) => day(i, now) === date) &&
  new Date(date).getUTCDay() !== 0;
function parseAddress(raw, old) {
  const a = { ...old };
  const pin = raw.match(/\b\d{4,8}\b/g)?.at(-1);
  if (pin) a.pincode = pin;
  let line = raw
    .split(/[।]|\.\s+|full address:|address is |it is /i)
    .at(-1)
    .replace(
      /(?:pin(?:\s*code)?|पिनकोड|பின்கோடு|పిన్\s*కోడ్)?\s*[:\-]?\s*\b\d{4,8}\b.*$/i,
      "",
    )
    .replace(/[,\s]+$/, "")
    .trim();
  const m =
    line.match(
      /^(.*?)(?:,?\s*(?:near\b|landmark\b|opposite\b)\s*[:\-]?\s*)(.+)$/i,
    ) ||
    line.match(
      /^(?:(.*),\s*)?([^,]+?)\s*(?:ke paas|के पास|அருகில்|దగ్గర|సమీపంలో)$/i,
    );
  if (m) {
    a.landmark = m[2].trim();
    line = m[1] || "";
  }
  if (!m && a.line1 && !a.landmark && line && !/\d/.test(line))
    a.landmark = line;
  if (/\d/.test(line)) a.line1 = line.trim().replace(/,$/, "");
  return a;
}
export function summary(c) {
  const { action, data: d } = c.draft;
  return (
    say(c, action) +
    (action === "reattempt"
      ? " · " + d.date + " · " + say(c, d.slot)
      : action === "address_update"
        ? " · " + [d.line1, d.landmark, d.city, d.pincode].join(", ")
        : "")
  );
}
export async function decide(c, raw, check, now = Date.now()) {
  const t = raw.trim().toLowerCase();
  if (stop(t)) return { write: "opt_out", data: {} };
  if (c.state !== "Active") return {};
  if (/[\u0900-\u097f]/.test(t)) c.lang = "hi";
  else if (/[\u0b80-\u0bff]/.test(t)) c.lang = "ta";
  else if (/[\u0c00-\u0c7f]/.test(t)) c.lang = "te";
  else if (
    /\b(hai|haan|nahi|kal|parso|bhej|kya|karna|bhaiya|chahiye|karo|tha|lunga|aaj|shaam|subah)\b/.test(
      t,
    )
  )
    c.lang = "hinglish";
  else if (
    /\b(i|please|tomorrow|yes|can|my|the|want|deliver|address|pay|cancel)\b/.test(
      t,
    )
  )
    c.lang = "en";
  const reply = (k, extra = "") => ({ kind: k, text: say(c, k) + extra });
  if (
    /idiot|useless|go to hell|fuck|stupid|pagal|bekaar|बेकार|बेवकूफ|பயனற்ற|முட்டாள்|వెధవ|మూర్ఖుడు/.test(
      t,
    )
  ) {
    c.state = "Closed";
    return { ...reply("bye"), kind: "close_politely" };
  }
  if (restricted.test(t)) {
    delete c.draft;
    return reply("no_promise");
  }
  if (/human|talk to|agent|person from your team|insaan|इंसान|மனிதர்|ప్రతినిధి|మనిషితో/.test(t)) {
    c.state = "Human";
    return reply("ops");
  }
  // Payment disputes need reconciliation. Never ask the customer to pay twice.
  if (/भुगतान कर चुक|पैसे दे चुक|ஏற்கனவே.*(?:செலுத்தி|கட்டிவி)|(?:ఇప్పటికే|ముందే).*(?:చెల్లించ|కట్టా)|\b(?:already paid|paid (?:already|online|via|by)|payment (?:done|completed))\b/.test(t)) {
    delete c.draft;
    c.state = "Human";
    return reply("ops");
  }
  const periods = [
    /morning|subah|सुबह|காலை|ఉదయం|పొద్దున/,
    /afternoon|after lunch|noon|dopahar|dophar|दोपहर|மதியம்|మధ్యాహ్నం/,
    /evening|shaam|sham|शाम|மாலை|సాయంత్రం/,
  ];
  if (periods.filter(pattern => pattern.test(t)).length > 1) {
    delete c.draft;
    delete c.when;
    return reply("slot");
  }
  if (c.draft && yes.test(t)) {
    if (c.draft.action === "reattempt" && !valid(c.draft.data.date, now)) {
      delete c.draft;
      delete c.when;
      return reply("invalid");
    }
    return { write: c.draft.action, data: c.draft.data };
  }
  const propose = (action, data) => {
    if (c.allowed && !c.allowed.includes(action)) {
      c.state = "Human";
      return reply("ops");
    }
    c.draft = { action, data };
    return { kind: "confirm", text: summary(c) + "\n" + say(c, "confirm") };
  };
  delete c.draft;
  if (/^(no|nah|nahi|नहीं|இல்லை|కాదు)[.! ]*$/.test(t)) {
    delete c.when;
    delete c.addr;
    return { text: opening(c) };
  }
  // A rejected time or payment method is not a refusal of the parcel.
  // Discard stale slot context so a later "yes" cannot confirm it.
  const rejectsOption =
    /(?:morning|afternoon|evening|subah|shaam|dopahar|सुबह|दोपहर|शाम|காலை|மதியம்|மாலை|ఉదయం|మధ్యాహ్నం|సాయంత్రం|online|upi|ऑनलाइन|यूपीआई|ஆன்லைனில்|யுபிஐ|ఆన్‌?లైన్|యూపీఐ)\s*(?:nahi|nahin|नहीं|मत|வேண்டாம்|వద్దు|కాదు)|\b(?:not|no) (?:tomorrow )?(?:morning|afternoon|evening|upi|online)\b/.test(t);
  if (rejectsOption) {
    delete c.when;
    return reply("slot");
  }
  const keepOrder =
    /(?:don['’]t|do not|mat)(?: want to)? (?:cancel|return)|(?:cancel|return|wapas) (?:mat|nahi)|(?:रद्द|वापस) (?:मत|नहीं)|ரத்து செய்ய(?:ாதீர்கள்| வேண்டாம்)|திருப்பி அனுப்ப(?:ாதீர்கள்| வேண்டாம்)|రద్దు చేయకండి|వెనక్కి పంపకండి/.test(t);
  if (keepOrder) {
    delete c.when;
    if (!dateOf(t,now) || !periods.some(pattern=>pattern.test(t))) return reply("slot");
  }
  if (
    /don't want to pay|do not want to pay|cannot pay|can't pay|no online/.test(
      t,
    )
  )
    return reply("slot");
  if (
    !keepOrder && /cancel|return (it|this|to|my)|^return$|never ordered|did(n't| not) order|not ordered|did not request|don.?t want|do not want|refuse|nahi (chahiye|kiya)|wapas|नहीं चाहिए|नहीं किया|वापस|रद्द|வேண்டாம்|திருப்பி|ரத்து|செய்யவில்லை|వద్దు|వెనక్కి|రద్దు|ఆర్డర్ చేయలేదు/.test(
      t,
    )
  )
    return propose("rto", { reason: "Customer confirmed return" });
  if (
    /pre[ -]?paid|online|\bupi\b|payment link|pay now|ऑनलाइन|यूपीआई|ஆன்லை|யுபிஐ|ఆన్‌?లైన్|యూపీఐ|చెల్లింపు లింక్/.test(
      t,
    ) &&
    !/no online|cannot pay|don't want to pay|can't pay/.test(t)
  )
    return propose("prepaid", { mode: "prepaid" });
  if (/cricket|match|score|recommend|मैच|மேட்ச்|weather|joke/.test(t))
    return reply("redirect", " " + opening(c));
  const date = dateOf(t, now);
  const slot = ["morning", "afternoon", "evening"][periods.findIndex(pattern => pattern.test(t))] || null;
  if (/next week|next month|अगले हफ्ते|அடுத்த வாரம்|వచ్చే వారం/.test(t)) {
    delete c.when;
    return reply("invalid");
  }
  if (date || slot || /reschedule|try again|next week/.test(t)) {
    c.when = { date: date || c.when?.date, slot: slot || c.when?.slot };
    if (c.when.date && !valid(c.when.date, now)) {
      delete c.when.date;
      return reply("invalid");
    }
    if (!c.when.date || !c.when.slot) return reply("slot");
    return propose("reattempt", { ...c.when, note: "Confirmed in chat" });
  }
  if (
    /\b\d{5,7}\b|address|landmark|near |पता|முகவரி|చిరునామా|ke paas|के पास|அருகில்|దగ్గర|సమీపంలో|flat |house |plot /i.test(
      t,
    ) ||
    ((c.addr || c.reason === "ADDRESS_ISSUE") &&
      (/\d/.test(t) || (c.addr?.line1 && !c.addr.landmark && !yes.test(t))))
  ) {
    const a = (c.addr = parseAddress(raw, c.addr || { city: c.city }));
    if (
      a.pincode &&
      (!/^\d{6}$/.test(a.pincode) || !(await check(a.pincode)))
    ) {
      delete a.pincode;
      return reply("pin");
    }
    if (!a.line1 || !a.landmark || !a.pincode) return reply("address");
    return propose("address_update", { ...a });
  }
  const prediction = classify(t);
  if (prediction === "ops") {
    c.state = "Human";
    return reply("ops");
  }
  if (prediction === "prepaid") return propose("prepaid", { mode: "prepaid" });
  if (prediction === "rto")
    return propose("rto", { reason: "Customer confirmed return" });
  if (prediction) return reply(prediction);
  if (yes.test(t))
    return reply(c.reason === "ADDRESS_ISSUE" ? "address" : "slot");
  return reply("redirect", " " + opening(c));
}
