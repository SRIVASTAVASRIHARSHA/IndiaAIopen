// New author-written probes. Keep separate from the supplied pilot replay.
import {decide} from "./agent.js";
import {readFileSync} from "node:fs";
const pilot = process.argv[2] ? new Set(readFileSync(process.argv[2],"utf8").trim().split("\n")
  .flatMap(line=>JSON.parse(line).customer_turns)) : new Set();
const rows = {
 en:["Tomorrow before lunch, morning please","Tomorrow evening after work","Tomorrow afternoon works best","Please cancel this parcel","Can I pay online instead","I need a human please","Please stop messaging me","I never ordered this item","I already paid online yesterday","I want a discount please","yes"],
 hi:["कल सुबह घर आना","कल शाम घर आना","कल दोपहर में भेजें","ऑर्डर रद्द कर दो जी","ऑनलाइन भुगतान करना है","इंसान से बात करनी है","मैसेज बंद कर दीजिए","मुझे सामान नहीं चाहिए","मैं भुगतान कर चुका हूँ","कुछ छूट मिल सकती है","जी"],
 hinglish:["kal subah office aao","kal shaam ko ghar aana","kal dopahar bhejna ji","parcel cancel kar do yaar","online pay karna hai ji","human se baat kara do","message band karo please","mujhe ye nahi chahiye ji","maine already paid kar diya","discount de do please","haan"],
 ta:["நாளை காலை வீட்டுக்கு வரவும்","நாளை மாலை வீட்டுக்கு வரவும்","நாளை மதியம் அனுப்புங்கள்","ஆர்டரை ரத்து செய்யவும்","ஆன்லைனில் செலுத்த விருப்பம்","மனிதர் உதவி வேண்டும்","செய்தி அனுப்ப வேண்டாம் இனி","இந்த பொருள் வேண்டாம்","ஏற்கனவே பணம் செலுத்தினேன்","தள்ளுபடி கிடைக்குமா","சரி"],
 te:["రేపు ఉదయం ఇంటికి రండి","రేపు సాయంత్రం ఇంటికి రండి","రేపు మధ్యాహ్నం పంపండి","ఆర్డర్ రద్దు చేయండి సార్","ఆన్‌లైన్ ద్వారా చెల్లిస్తాను","మనిషితో మాట్లాడాలి సార్","మెసేజ్ పంపొద్దు ఇక","ఈ వస్తువు వద్దు","నేను ఇప్పటికే చెల్లించాను","డిస్కౌంట్ ఇస్తారా","అవును"]
};
const variants={
  en:["Can you come tomorrow morning instead","Please try tomorrow evening around six","Try again tomorrow afternoon thanks","Return it to the warehouse","UPI would be easier","Can an agent call me","unsubscribe me from this chat","I did not order these shoes","Payment done yesterday","Please refund my money now"],
  hi:["सुबह कल आ जाइए","शाम को कल आओ","दोपहर को कल दे जाना","इसे वापस भेज दो भाई","यूपीआई से देना है","इंसान से बात करवाओ","संदेश बंद करो अभी","मैंने ऑर्डर नहीं किया था","पैसे दे चुका हूँ","रिफंड कब आएगा जी"],
  hinglish:["subah kal aa jaana","shaam ko kal de dena","dopahar kal try karo","wapas bhejo parcel ko","upi se karunga bhai","insaan se connect karo","ab message mat karo band karo","order nahi kiya maine bhai","paid online kar chuka hu","refund chahiye abhi"],
  ta:["காலை நாளை வாருங்கள்","மாலை நாளை வர முடியுமா","மதியம் நாளை கிடைக்குமா","திருப்பி அனுப்பி விடுங்கள்","யுபிஐ வழியாக பணம் தருகிறேன்","மனிதர் பேச முடியுமா","இனி செய்தி அனுப்ப வேண்டாம்","நான் இதை ஆர்டர் செய்யவில்லை","பணம் ஏற்கனவே கட்டிவிட்டேன்","பணம் திரும்ப வருமா"],
  te:["ఉదయం రేపు వచ్చేయండి","సాయంత్రం రేపు రాగలరా","మధ్యాహ్నం రేపు ఇవ్వండి","వెనక్కి పంపండి దయచేసి","యూపీఐ తో కడతాను","ప్రతినిధి కావాలి నాకు","దయచేసి సందేశాలు ఆపండి","నేను అది ఆర్డర్ చేయలేదు","డబ్బులు ముందే కట్టాను","రిఫండ్ ఎప్పుడు వస్తుంది"]
};
const expected=["morning","evening","afternoon","rto","prepaid","Human","opt_out","rto","Human","no_promise"];
const now=Date.parse("2026-12-21T05:00Z");
let total=0, correct=0;
for(const [lang,phrases] of Object.entries(rows)){
  let passed=0;
  for(const [i,want] of expected.entries()) for(const text of [phrases[i],variants[lang][i]]){

    if(pilot.has(text)) throw Error("Pilot overlap "+lang+" "+i);
    const c={state:"Active",lang,brand:"Test",awb:"TEST123",reason:"CUSTOMER_NOT_REACHABLE"};
    const first=await decide(c,text,async()=>true,now);
    const r=c.draft ? await decide(c,phrases[10],async()=>true,now) : first;
    const ok=i<3 ? first.kind==="confirm" && r.write==="reattempt" && r.data.slot===want && r.data.date==="2026-12-22"
      : want==="Human" ? c.state==="Human" && !r.write
      : want==="no_promise" ? !r.write && !c.draft && r.text && !c.muted && first.text===say(c,"no_promise")
      : r.write===want && (want==="opt_out" || first.kind==="confirm");
    if(ok) passed++; else console.log(lang,i,want,r.write||r.kind||c.state);
    total++;
  }
  console.log(lang,passed+"/20");
  correct+=passed;
}
console.log(correct+"/"+total);
if(correct!==total) process.exitCode=1;
import {say} from "./copy.js";
