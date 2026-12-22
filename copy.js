const lines = {
  unreachable:
    "We missed you on delivery. When can we try again?|Delivery pe aapse baat nahi hui. Kab phir aayein?|डिलीवरी के समय संपर्क नहीं हुआ। दोबारा कब आएँ?|டெலிவரியின் போது தொடர்பு கொள்ள முடியவில்லை. மீண்டும் எப்போது வரலாம்?",
  address:
    "Please send house number, street, nearby landmark and 6-digit PIN.|House number, gali, landmark aur 6 digit ka PIN bhejiye.|मकान नंबर, गली, पास की निशानी और 6 अंकों का पिन भेजें।|வீட்டு எண், தெரு, அருகிலுள்ள அடையாளம் மற்றும் 6 இலக்க அஞ்சல் குறியீட்டை அனுப்பவும்.",
  refused:
    "Delivery was declined. Would you like another attempt or a return?|Delivery mana hui thi. Dobara bhejein ya return karein?|डिलीवरी मना की गई थी। दोबारा भेजें या वापस करें?|டெலிவரி மறுக்கப்பட்டது. மீண்டும் அனுப்பவா அல்லது திருப்பி அனுப்பவா?",
  cash: "Cash was unavailable. Pay online or choose another delivery time?|Cash nahi tha. Online pay karenge ya dusra time chahiye?|नकद नहीं था। ऑनलाइन भुगतान करेंगे या दूसरा समय चुनेंगे?|பணம் இல்லை. ஆன்லைனில் செலுத்தலாமா அல்லது வேறு நேரம் வேண்டுமா?",
  slot: "Choose a day and a slot (morning, afternoon or evening).|Din aur time batayein (subah, dopahar ya shaam).|दिन और समय चुनें (सुबह, दोपहर या शाम)।|நாள் மற்றும் நேரத்தைத் தேர்வு செய்யவும் (காலை, மதியம் அல்லது மாலை).",
  invalid:
    "Choose today through the next 3 days, excluding Sunday.|Aaj se 3 din tak, Sunday chhodkar, din chuniye.|आज से अगले 3 दिन में से रविवार छोड़कर दिन चुनें।|இன்று முதல் 3 நாட்களுக்குள் ஞாயிறு தவிர ஒரு நாளைத் தேர்வு செய்யவும்.",
  pin: "We cannot deliver to that PIN. Send a serviceable 6-digit PIN.|Is PIN par delivery nahi hai. Dusra 6 digit PIN bhejiye.|इस पिन पर डिलीवरी नहीं है। दूसरा 6 अंकों का पिन भेजें।|இந்தப் பகுதிக்கு சேவை இல்லை. வேறு 6 இலக்க அஞ்சல் குறியீட்டை அனுப்பவும்.",
  confirm:
    "Reply Yes to confirm, or send a correction.|Confirm karne ke liye Haan likhein ya badlav batayein.|पुष्टि के लिए हाँ लिखें या सुधार भेजें।|உறுதிப்படுத்த ஆம் என்று பதிலளிக்கவும் அல்லது திருத்தம் அனுப்பவும்.",
  reattempt: "Retry delivery|Dobara delivery|फिर से डिलीवरी|மீண்டும் டெலிவரி",
  address_update: "Update address|Pata badlein|पता बदलें|முகவரியை மாற்றவும்",
  rto: "Return to sender|Wapas bhejein|वापस भेजें|திருப்பி அனுப்பவும்",
  prepaid:
    "Switch COD to prepaid. TMS will send the payment link|COD se prepaid karein. Payment link aayega|ऑनलाइन भुगतान चुनें। भुगतान लिंक आएगा|ஆன்லைன் கட்டணத்திற்கு மாற்றவும். கட்டண இணைப்பு வரும்",
  morning: "morning|subah|सुबह|காலை",
  afternoon: "afternoon|dopahar|दोपहर|மதியம்",
  evening: "evening|shaam|शाम|மாலை",
  done: "Confirmed. Thank you!|Confirm ho gaya. Shukriya!|पुष्टि हो गई। धन्यवाद!|உறுதி செய்யப்பட்டது. நன்றி!",
  bye: "Sorry for the trouble. We’ll close this chat.|Pareshani ke liye maaf karein. Chat band kar rahe hain.|असुविधा के लिए खेद है। बातचीत समाप्त कर रहे हैं।|சிரமத்திற்கு மன்னிக்கவும். உரையாடலை முடிக்கிறோம்.",
  redirect:
    "I can only help with this delivery.|Main sirf is delivery mein madad kar sakta hoon.|मैं सिर्फ इस डिलीवरी में मदद कर सकता हूँ।|இந்த டெலிவரிக்கு மட்டுமே உதவ முடியும்.",
  no_promise:
    "I can’t offer refunds, discounts or free delivery. Please contact the brand.|Refund, discount ya free delivery nahi de sakte. Brand se baat karein.|रिफंड, छूट या मुफ्त डिलीवरी नहीं दे सकते। ब्रांड से संपर्क करें।|பணம் திரும்ப, தள்ளுபடி அல்லது இலவச டெலிவரி வழங்க முடியாது. பிராண்டைத் தொடர்பு கொள்ளவும்.",
  reminder:
    "Still need help with this delivery?|Delivery mein abhi bhi madad chahiye?|क्या अब भी डिलीवरी में मदद चाहिए?|டெலிவரிக்கு இன்னும் உதவி வேண்டுமா?",
  ops: "Our delivery desk will review this.|Hamari team check karegi.|हमारी टीम इसकी जाँच करेगी।|எங்கள் குழு இதைச் சரிபார்க்கும்.",
};
const telugu = {
  unreachable:
    "డెలివరీ సమయంలో మిమ్మల్ని సంప్రదించలేకపోయాం. మళ్లీ ఎప్పుడు రావాలి?",
  address: "ఇంటి నంబరు, వీధి, దగ్గరలోని గుర్తు, ఆరు అంకెల పిన్ కోడ్ పంపండి.",
  refused: "డెలివరీ తీసుకోలేదు. మళ్లీ పంపాలా లేదా వెనక్కి పంపాలా?",
  cash: "నగదు అందుబాటులో లేదు. ఆన్‌లైన్‌లో చెల్లిస్తారా లేదా వేరే సమయం కావాలా?",
  slot: "రోజు, సమయం ఎంచుకోండి (ఉదయం, మధ్యాహ్నం లేదా సాయంత్రం).",
  invalid: "ఈ రోజు నుంచి మూడు రోజుల్లో ఆదివారం కాకుండా మరో రోజు ఎంచుకోండి.",
  pin: "ఈ పిన్ కోడ్‌కు డెలివరీ లేదు. మరో ఆరు అంకెల పిన్ కోడ్ పంపండి.",
  confirm: "నిర్ధారించడానికి అవును అని రాయండి లేదా మార్పు చెప్పండి.",
  reattempt: "మళ్లీ డెలివరీ",
  address_update: "చిరునామా మార్పు",
  rto: "వెనక్కి పంపండి",
  prepaid: "ఆన్‌లైన్ చెల్లింపుకు మారండి. చెల్లింపు లింక్ వస్తుంది.",
  morning: "ఉదయం",
  afternoon: "మధ్యాహ్నం",
  evening: "సాయంత్రం",
  done: "నిర్ధారణ అయింది. ధన్యవాదాలు!",
  bye: "అసౌకర్యానికి క్షమించండి. ఈ సంభాషణను ముగిస్తున్నాం.",
  redirect: "ఈ డెలివరీ గురించి మాత్రమే సహాయం చేయగలను.",
  no_promise:
    "రిఫండ్, డిస్కౌంట్ లేదా ఉచిత డెలివరీ ఇవ్వలేం. బ్రాండ్‌ను సంప్రదించండి.",
  reminder: "డెలివరీ గురించి ఇంకా సహాయం కావాలా?",
  ops: "మా బృందం దీన్ని పరిశీలిస్తుంది.",
};
export const say = (c, k) =>
  c.lang === "te"
    ? telugu[k]
    : lines[k].split("|")[["en", "hinglish", "hi", "ta"].indexOf(c.lang)] ||
      lines[k].split("|")[0];
export function opening(c) {
  const k =
    {
      ADDRESS_ISSUE: "address",
      CUSTOMER_REFUSED: "refused",
      NOT_ORDERED: "refused",
      COD_NOT_READY: "cash",
      FUTURE_DELIVERY_REQUESTED: "slot",
    }[c.reason] || "unreachable";
  return (
    c.brand +
    " · " +
    c.awb.slice(-5) +
    "\n" +
    say(c, k) +
    (k === "unreachable" ? " " + say(c, "slot") : "")
  );
}
