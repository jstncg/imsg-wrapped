// How the texting types of src/type.js spread over real writers, to see whether the bars are fair:
//   node scripts/type.mjs <smsCorpus_en_2015.03.09_all.xml>     the NUS SMS Corpus, https://github.com/kite1988/nus-sms-corpus
// Only what is in the words can be judged there: it has no answers and no usable clock.
import { readFileSync } from "node:fs";
import { computeWrap } from "../src/stats.js";

const xml = readFileSync(process.argv[2], "utf8");
const writers = new Map();
const plain = (s) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&amp;/g, "&");
for (const m of xml.matchAll(/<text>([^<]*)<\/text>.*?<userID>([^<]*)<\/userID>/gs)) {
  const list = writers.get(m[2]) || writers.set(m[2], []).get(m[2]);
  list.push(plain(m[1]));
}
const y0 = new Date(2026, 0, 1, 12).getTime();
const rows = [];
for (const [who, texts] of writers) {
  if (texts.length < 200) continue;
  let h;
  const at = (i) => y0 + Math.floor(i / 10) * 864e5 + (i % 10) * 36e5;
  const list = texts.flatMap((text, i) => [
    { t: at(i), me: true, chat: "Sam", chatId: "Sam", text },
    { t: at(i) + 36e5 / 2, me: false, chat: "Sam", chatId: "Sam", text: "lah" },
  ]); // ten a day, from noon
  const w = computeWrap(list, {
    year: 2026,
    now: new Date(2026, 11, 31),
    habits: (x) => {
      h = x;
    },
  });
  rows.push({
    who,
    n: h.n,
    words: h.words,
    asks: h.asked / h.n,
    yay: h.yay.n / h.n,
    plan: h.plan.n / h.n,
    cross: h.cross.n / h.n,
    late: h.late / h.n,
    type: w.type?.name,
    top: [h.cross.top, h.yay.top, h.plan.top].map((l) => l.map((x) => `${x.word} ${x.n}`).join(" ")).join(" | "),
  });
}
const at = (key, q) => rows.map((r) => r[key]).sort((a, b) => a - b)[Math.floor((rows.length - 1) * q)];
console.log(`${rows.length} writers with 200 texts or more`);
for (const k of ["words", "asks", "yay", "plan", "cross", "late"])
  console.log(
    k.padEnd(6),
    "usual",
    at(k, 0.5).toFixed(3),
    " one in six",
    at(k, 0.84).toFixed(3),
    " one in twenty",
    at(k, 0.95).toFixed(3),
  );
const kinds = new Map();
for (const r of rows) kinds.set(r.type, (kinds.get(r.type) || 0) + 1);
console.log(
  [...kinds]
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `${k}: ${n}`)
    .join("\n"),
);
for (const r of rows.sort((a, b) => b.n - a.n).slice(0, 20))
  console.log(
    String(r.n).padStart(5),
    (r.type ?? "none").padEnd(24),
    `words ${r.words.toFixed(1)} asks ${(100 * r.asks).toFixed(0)}% yay ${(100 * r.yay).toFixed(0)}% plan ${(100 * r.plan).toFixed(0)}% cross ${(100 * r.cross).toFixed(1)}%`,
    r.top.slice(0, 120),
  );
