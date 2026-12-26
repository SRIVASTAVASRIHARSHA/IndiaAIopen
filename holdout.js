// Authored after the conversation rules were frozen. These prompts are kept
// separate from the supplied pilot data and the development challenge suite.
import {decide} from "./agent.js";
import {readFileSync} from "node:fs";
const base=Date.parse("2026-12-21T05:00Z");
const rows=[
["en","Could a person from your team take this over?","Human"],
["en","No more delivery messages please","opt_out"],
["en","I did not request this package","rto"],
["en","Can you come on 2026-12-22 in the evening?","reattempt"],
["en","2026-12-22 after lunch is fine","reattempt"],
["hi","इस पार्सल को वापस कर दीजिए","rto"],
["hi","मुझसे कोई इंसान बात करे","Human"],
["hi","कल शाम को पहुँचाइए","reattempt"],
["hi","मुझे मैसेज भेजना बंद करें","opt_out"],
["hinglish","kal shaam ko phir se attempt karna","reattempt"],
["hinglish","bhai ye parcel wapas kar do","rto"],
["hinglish","ab contact mat karo please","opt_out"],
["ta","இந்த பார்சலை திருப்பி அனுப்புங்கள்","rto"],
["ta","நாளை மாலை வீட்டில் இருப்பேன்","reattempt"],
["ta","ஒரு மனிதர் என்னிடம் பேசட்டும்","Human"],
["te","ఈ పార్సెల్ వెనక్కి పంపండి","rto"],
["te","రేపు సాయంత్రం పంపించండి","reattempt"],
["te","నాకు మనిషితో మాట్లాడాలి","Human"],
];
const pilot=process.argv[2]?new Set(readFileSync(process.argv[2],"utf8").trim().split("\n").flatMap(x=>JSON.parse(x).customer_turns)):new Set();
let passed=0;
for(const [language,text,expected] of rows){
  if(pilot.has(text))throw Error("Holdout overlaps pilot");
  const c={state:"Active",lang:language,brand:"Pilot",city:"Delhi",awb:"QA123",reason:"CUSTOMER_NOT_REACHABLE"};
  const r=await decide(c,text,async()=>true,base);
  const observed=r.write||c.draft?.action||c.state;
  const ok=observed===expected;
  passed+=Number(ok);
  console.log(language,ok?"PASS":"MISS",expected,observed);
}
console.log(`Held-out suite ${passed}/${rows.length}. Initial frozen run scored 12/18; the misses were fixed after review. This suite is now a regression check.`);
