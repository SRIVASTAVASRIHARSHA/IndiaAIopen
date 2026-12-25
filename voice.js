// No shipment or customer identifiers in the voice payload.
export const prompts = {
  en: ["en-IN", "This is Relay. We missed you. Please open your delivery chat to choose another time. Reply STOP in chat to opt out."],
  hi: ["hi-IN", "आपकी डिलीवरी नहीं हो सकी। नया समय चुनने के लिए डिलीवरी चैट खोलें। संदेश बंद करने के लिए स्टॉप लिखें।"],
  hinglish: ["hi-IN", "डिलीवरी मिस हो गई है। नया टाइम चुनने के लिए चैट खोलें। मैसेज बंद करने के लिए स्टॉप लिखें।"],
  ta: ["ta-IN", "உங்கள் பார்சலை வழங்க முடியவில்லை. வேறு நேரத்தைத் தேர்வு செய்ய உரையாடலைத் திறக்கவும். செய்திகளை நிறுத்த STOP என அனுப்பவும்."],
  te: ["te-IN", "మీ పార్సిల్ అందించలేకపోయాము. మరో సమయం ఎంచుకోవడానికి చాట్ తెరవండి. సందేశాలు ఆపడానికి STOP అని పంపండి."],
};

export async function dispatch(c, env, save, request = fetch) {
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, VOICE_FROM: from, VOICE_TO: to } = env;
  const phone = /^\+[1-9]\d{7,14}$/;
  if (!c.reminded || c.responded || c.muted || c.voice || c.state !== "Human" ||
      env.VOICE_CONSENT !== "true" || !env.VOICE_AWB || env.VOICE_AWB !== c.awb ||
      !/^AC[a-f0-9]{32}$/i.test(sid) || !token || !phone.test(from) || !phone.test(to)) return;
  // Persist before sending. Never replay a call after a lost response.
  c.voice = "reserved";
  await save(c);
  try {
    const response = await request("https://api.twilio.com/2010-04-01/Accounts/"+sid+"/Calls.json", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
      headers: {Authorization: "Basic "+Buffer.from(sid+":"+token).toString("base64")},
      body: new URLSearchParams({From:from, To:to,
        Twiml:"<Response><Say>"+prompts.en[1]+"</Say></Response>"})
    });
    // A gateway failure can arrive after the provider created the call.
    if (response.ok) c.voice = "provider accepted";
    else if (response.status >= 400 && response.status < 500 && response.status !== 408)
      c.voice = "provider rejected";
    else c.voice = "unknown · check provider before retry";
  } catch { c.voice = "unknown · check provider before retry"; }
  return c.voice;
}
