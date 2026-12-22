// Local nearest-neighbour classifier for paraphrases. Only proposes actions.
// Training phrases are authored examples, independent of the evaluation file.
const examples = {
  prepaid: [
    "pay digitally",
    "pay by card",
    "send a payment url",
    "can i pay by qr code",
    "switch to digital payment",
    "cashless payment please",
    "gpay se payment karna hai",
    "फोनपे से भुगतान",
    "कार्ड से भुगतान करना है",
    "கார்டில் பணம் கட்டலாமா",
  ],
  rto: [
    "send it back",
    "i no longer need this",
    "i did not place this order",
    "take the parcel back",
    "please send this back",
    "parcel lautado",
    "mujhe ye nai chaiye",
    "mera order nahi hai",
    "मेरा सामान नहीं है",
    "इसे लौटा दें",
    "இதை நான் வாங்கவில்லை",
  ],
  slot: [
    "give me another time",
    "can you come again",
    "please attempt delivery again",
    "i was away",
    "ghar par koi nahi tha",
    "दोबारा आएं",
    "மீண்டும் வாருங்கள்",
  ],
  address: [
    "change my location",
    "the house number is incorrect",
    "my street is missing",
    "pata badalna hai",
    "घर का नंबर गलत है",
    "வீட்டு எண் தவறு",
  ],
  ops: [
    "speak with a person",
    "call me back",
    "call me please",
    "kisi se baat karni hai",
    "मुझे कॉल करें",
    "அழைக்கவும்",
  ],
};
function grams(t) {
  const s =
    " " +
    t
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\d]+/gu, " ")
      .trim() +
    " ";
  const out = new Set();
  for (let i = 0; i < s.length - 2; i++) out.add(s.slice(i, i + 3));
  return out;
}
const training = Object.entries(examples).flatMap(([label, phrases]) =>
  phrases.map((p) => [label, grams(p)]),
);
export function classify(text) {
  const query = grams(text);
  const scores = {};
  for (const [label, features] of training) {
    let overlap = 0;
    for (const f of features) if (query.has(f)) overlap++;
    scores[label] = Math.max(
      scores[label] || 0,
      overlap / Math.sqrt(query.size * features.size || 1),
    );
  }
  const [first, second] = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  if (first[1] >= 0.65 && first[1] - second[1] >= 0.12) return first[0];
}
