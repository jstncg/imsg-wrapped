// A made-up year of chats for "See a sample". Invented people, invented texts. The story it plays is counted from
// these messages by the same code that counts a real chat.db, so nothing in the sample is typed in as a result.
import { seasonYear } from "./stats.js";

const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const ME = [
  "what time",
  "on my way",
  "be there in ten",
  "what are you doing",
  "did you see that",
  "i can't",
  "call me",
  "i'm outside",
  "send it to me",
  "that's what i said",
  "not again",
  "two minutes",
  "what was that",
  "tell me everything",
  "who said that",
  "which one",
  "i told you",
  "is it today",
  "i'm getting some now",
  "what did they say",
  "are you there",
  "i'll do it later",
  "where is it",
  "it was him",
  "we should go",
  "that was so long",
  "when",
  "why",
  "of course you did",
  "give me an hour",
  "that one",
  "i have to go",
  "i saw it",
  "what's the plan",
  "leaving now",
  "same time as always",
  "how is that possible",
  "you have to see this",
  "don't tell anyone",
  "i was asleep",
];
const THEM = [
  "what time",
  "where are you",
  "are you up",
  "call me",
  "did you eat",
  "i'm here",
  "one sec",
  "tell me",
  "no way",
  "what happened",
  "who",
  "which one",
  "i can't talk",
  "later",
  "that's insane",
  "come over",
  "ok but why",
  "you're late",
  "look at this",
  "i'm so tired",
  "what are we doing",
  "send pics",
  "it's happening again",
  "guess who i saw",
  "leaving now",
  "wait what",
];
const LOL = ["lol", "lol what", "lol ok", "lol same", "LOL", "lol no", "lolol", "lol stop", "ok lol", "lol which one"];
const SORRY = ["sorry just saw this", "sorry", "omg sorry", "sorry i fell asleep", "sorry i was driving"];

/** The year the sample covers: the one Wrapped would tell today. */
export const sampleYear = seasonYear;
/** The stickers of the sample, the way the Mac app counts them. */
export const sampleStickers = [
  {
    n: 64,
    emoji: "\u{1FAE0}",
    to: [
      { id: "Maya", n: 41 },
      { id: "Leo", n: 23 },
    ],
  },
];
/** Who has a photo in the sample: src/faces, free pictures (THIRD_PARTY.md). */
export const sampleFaces = ["me", "Maya", "Jordan", "Theo"];
export const sampleNow = (now = new Date()) => new Date(sampleYear(now), 11, 21, 9, 41);

/** Minutes you usually take to answer the first text of a conversation. */
const WAIT = { Maya: 4, Jordan: 7, Theo: 0.1, Priya: 9, Sam: 24, Mom: 14, Leo: 30 };

export function sampleMessages(year = sampleYear()) {
  const r = rng(2026);
  const w = rng(55);
  const out = [];
  const pick = (a) => a[Math.floor(r() * a.length)];
  const dayOf = (mo, d) => Math.round((Date.UTC(year, mo, d) - Date.UTC(year, 0, 1)) / 864e5);
  const at = (day, h, m = 0, s = 0) => new Date(year, 0, 1 + day, h, m, s).getTime();
  const add = (t, me, chat, text, o = {}) =>
    out.push({ t: Math.round(t), me, who: me ? "" : o.who || chat, chat, chatId: chat, group: !!o.group, text });
  const span = (list) => (d) => {
    for (const [a, b, v, w = v] of list) if (d >= a && d <= b) return v + ((w - v) * (d - a)) / Math.max(1, b - a);
    return 0;
  };
  const END = dayOf(11, 20);

  /** Fill a chat: rate(day) texts a day, spread over a few sessions at the hours that person keeps. */
  const fill = (chat, rate, hours, share, say, mine, o = {}) => {
    for (let d = 0; d <= END; d++) {
      let n = Math.round(rate(d) * (0.72 + r() * 0.56));
      if (o.skip?.(d)) continue;
      if (o.daily?.(d)) n = Math.max(6, n);
      while (n > 0) {
        const h = pick(hours);
        const size = Math.min(n, 3 + Math.floor(r() * 22));
        let t = at(d, h, Math.floor(r() * 50), Math.floor(r() * 60));
        const limit = at(d, 23, 59, 50);
        let run = 0;
        let side = null;
        let asked = 0;
        for (let i = 0; i < size; i++) {
          let me = r() < share;
          if (me === side && run > 3) me = !me;
          run = me === side ? run + 1 : 1;
          side = me;
          if (!i) asked = me ? 0 : 1;
          else if (me && asked) {
            t += (WAIT[chat] ?? 5) * 60000 * (0.4 + 1.2 * w());
            asked = 0;
          }
          add(Math.min(t, limit), me, chat, (me ? mine : say)(d), { ...o, who: o.members ? pick(o.members) : chat });
          t += 8000 + r() * 95000;
        }
        n -= size;
      }
    }
  };
  // My side: "lol" and "sorry" carry the year, "rent" owns January, "dishes" owns the summer.
  const me = (lol, extra) => (d) => {
    const x = r();
    const e = extra?.(d);
    if (e && r() < e[1]) return pick(e[0]);
    if (x < lol) return pick(LOL);
    if (x < lol + 0.034) return pick(SORRY);
    return pick(ME);
  };
  const RENT = ["did you pay rent", "rent is due", "who still owes rent", "how is rent that much", "rent again"];
  const DISHES = [
    "whose dishes are these",
    "i did the dishes last time",
    "dishes",
    "the dishes are looking at me",
    "not my dishes",
  ];
  const jan = dayOf(1, 10);
  const theo0 = dayOf(1, 11);
  const theo1 = dayOf(2, 29);
  const apr0 = dayOf(2, 30);
  const may = dayOf(4, 9);
  const sep = dayOf(8, 1);
  const DAYTIME = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];
  const EVENING = [17, 18, 19, 20, 21, 21, 22, 22, 23, 23];
  const LATE = [20, 21, 22, 22, 23, 23, 23, 23];

  fill(
    "Maya",
    span([
      [0, jan, 66],
      [theo0, theo1, 25],
      [apr0, may - 1, 32],
      [may, sep - 1, 40],
      [sep, END, 72],
    ]),
    DAYTIME,
    0.54,
    () => pick(THEM),
    me(0.125, (d) => (d <= jan ? [RENT, 0.043] : null)),
  );
  fill(
    "Jordan",
    span([
      [0, theo0 - 1, 21, 26],
      [theo0, theo1, 30, 44],
      [apr0, apr0 + 32, 97, 95],
      [apr0 + 33, dayOf(4, 31), 46, 30],
      [dayOf(5, 1), dayOf(6, 31), 17, 4],
      [dayOf(7, 1), dayOf(8, 24), 1.6, 0.7],
    ]),
    DAYTIME,
    0.51,
    () => pick(THEM),
    me(0.09),
    { skip: (d) => d % 13 === 5 },
  );
  fill(
    "Roomies",
    span([
      [0, may - 1, 9],
      [may, sep - 1, 57],
      [sep, END, 11],
    ]),
    DAYTIME,
    0.52,
    (d) => (d >= may && d < sep && r() < 0.05 ? pick(DISHES) : pick(THEM)),
    me(0.07, (d) => (d >= may && d < sep ? [DISHES, 0.075] : null)),
    { group: true, members: ["Dev", "Nina", "Cal"] },
  );
  const quietTheo = (d) => d < theo0 || d > theo1;
  fill("Theo", span([[theo0, theo1, 84, 90]]), LATE, 0.52, () => pick(THEM), me(0.08), {
    skip: (d) => quietTheo(d) || d === dayOf(2, 15),
    daily: (d) => !quietTheo(d),
  });
  const PRIYA = [2, 2, 3, 3, 14, 16, 18, 20, 21, 23];
  fill(
    "Priya",
    () => 10.5,
    PRIYA,
    0.5,
    () => pick(THEM),
    me(0.07),
  );
  const SAM = [
    ["k", 34],
    ["ok", 24],
    ["lol", 16],
    ["yeah", 7],
    ["sure", 4],
    ["idk", 3],
    ["fine", 2],
    ["i guess", 4],
    ["when", 3],
    ["that works", 2],
  ];
  const samAll = SAM.reduce((a, [, w]) => a + w, 0);
  fill(
    "Sam",
    () => 5.6,
    DAYTIME,
    0.45,
    () => {
      let x = r() * samAll;
      for (const [w, k] of SAM) if ((x -= k) < 0) return w;
      return "k";
    },
    me(0.05),
  );
  fill(
    "Mom",
    () => 3.9,
    [8, 9, 12, 17, 18, 19],
    0.42,
    () =>
      pick([
        "did you eat",
        "call me when you can",
        "love you",
        "are you warm enough",
        "your cousin is getting married",
        "who is this",
        "ok sweetie",
        "when are you coming home",
      ]),
    me(0.03),
  );
  fill(
    "Soccer (no drama)",
    () => 2.7,
    EVENING,
    0.25,
    () => pick(["who's in tonight", "i'm out", "we have nine", "bring a light shirt", "same place", "that was offside"]),
    me(0.05),
    { group: true, members: ["Omar", "Kit", "Ruth", "Ines", "Abe", "Noor", "Vik"] },
  );
  const gap0 = dayOf(2, 3);
  const gap1 = dayOf(3, 13);
  fill(
    "Leo",
    () => 1.7,
    EVENING,
    0.45,
    () => pick(["you around", "nice one", "see you there", "what a game", "tell me about it"]),
    me(0.05),
    { skip: (d) => d >= gap0 && d <= gap1 },
  );

  // Scenes with exact times.
  add(at(gap0, 21, 12), false, "Leo", "are you coming saturday??");
  add(at(gap1, 23, 48), true, "Leo", "haha which one");
  const night = dayOf(2, 14);
  add(at(night, 22, 9), false, "Theo", "my phone is at 2%");
  [
    [22, 14, "hey"],
    [22, 31, "you up"],
    [22, 58, "ok guess not"],
    [23, 40, "goodnight then"],
  ].forEach(([h, m, s]) => add(at(night, h, m, 20), true, "Theo", s));
  [
    [9, 2, "good morning"],
    [9, 40, "did you see the moon last night"],
    [10, 15, "it was huge"],
    [11, 1, "ok so you're at brunch"],
    [11, 36, "with no service"],
    [12, 20, "blink twice if you're alive"],
    [12, 31, "HELLO"],
  ].forEach(([h, m, s]) => add(at(night + 1, h, m, 20), true, "Theo", s));
  add(at(night + 1, 17, 34), false, "Theo", "haha sorry just saw these");
  for (let i = 0; i < 40; i++) {
    const mine = i % 2 === 0;
    add(at(night + 1, 18 + Math.floor(i / 10), (i % 10) * 6), mine, "Theo", mine ? pick(ME) : pick(THEM));
  }
  add(at(dayOf(3, 6), 20, 3), true, "Theo", "hey stranger");
  add(at(dayOf(6, 2), 14, 40), false, "Theo", "new phone who's this");
  add(at(dayOf(6, 2), 14, 41), true, "Theo", "nobody");
  add(at(dayOf(9, 2), 19, 22), false, "Jordan", "we should catch up soon!!");
  for (const [m, mine, x] of [
    [41, false, "are you still awake"],
    [42, true, "no"],
    [58, false, "same"],
    [77, true, "what time is it"],
    [78, false, "don't look"],
  ])
    add(at(dayOf(9, 13), 3, m), mine, "Priya", x);
  scenes(add, at, dayOf);
  proof(add, at, dayOf, out);
  react(out);
  opened(out);
  emoji(out);
  phrase(out);
  thumbs(out);
  typos(out);
  const all = out
    .filter((m) => !(m.chat === "Theo" && localBetween(m, at(night, 22, 9), at(night + 1, 17, 34)) && !SCENE.has(m.text)))
    .sort((a, b) => a.t - b.t);
  all.made = true;
  return all; // made: we wrote every text in it, so each may be quoted
}
/** What the slides about two people live on. Its own dice, so that it changes nothing above. */
function scenes(add, at, dayOf) {
  const r = rng(77);
  const pick = (a) => a[Math.floor(r() * a.length)];
  // One evening with Jordan that did not stop.
  let t = at(dayOf(3, 15), 22, 48);
  let me = true;
  while (t < at(dayOf(3, 16), 2, 34)) {
    add(t, me, "Jordan", pick(me ? ME : THEM));
    if (r() < 0.72) me = !me;
    t += 9000 + r() * 78000;
  }
  add(at(dayOf(3, 16), 2, 36), false, "Jordan", "ok my phone is on my face");
  // Leo's word.
  const G = [
    ["goodnight gremlin", "gremlin hours", "who let the gremlin out", "hello gremlin"],
    ["ok gremlin", "gremlin behaviour", "the gremlin is awake", "that's a gremlin answer"],
  ];
  add(at(dayOf(3, 17), 19, 5), false, "Leo", "you texted back like a gremlin");
  for (let d = dayOf(3, 19); d < dayOf(11, 18); d += 3 + Math.floor(r() * 6)) {
    const mine = r() < 0.5;
    const h = 18 + Math.floor(r() * 5);
    add(at(d, h, 12), mine, "Leo", pick(G[0]));
    if (r() < 0.6) add(at(d, h, 14), !mine, "Leo", pick(G[1]));
  }
  // Mom found the reels.
  for (let d = dayOf(5, 1); d < dayOf(11, 20); d++)
    for (let i = Math.floor(r() * 2.2); i > 0; i--)
      add(at(d, 7, 5 + i * 9), false, "Mom", `https://www.example.com/reel/${Math.floor(r() * 1e9).toString(36)}/`);
  add(at(dayOf(9, 24), 11, 40), true, "Soccer (no drama)", "i play goalkeeper because nobody trusts my feet", { group: true });
}
/** The long waits, the questions left open and the long text. Every text here is an iMessage that arrived. */
function proof(add, at, dayOf, out) {
  const r = rng(41);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const last = () => out.at(-1);
  const chat = (name, a, n) => {
    for (let i = 0; i < n; i++) add(at(a + Math.floor(i / 4), 18, (i % 4) * 7), i % 2 === 0, name, pick(i % 2 ? THEM : ME));
  };
  // Nina asked, and it stayed closed for sixteen days.
  chat("Nina", dayOf(4, 2), 40);
  add(at(dayOf(5, 9), 20, 14), false, "Nina", "do you want my old desk? it's free");
  last().read = at(dayOf(5, 25), 11, 2);
  add(at(dayOf(5, 25), 11, 9), true, "Nina", "is it still free");
  add(at(dayOf(5, 25), 11, 40), false, "Nina", "it is on the street now");
  // Dev was asked, and never opened it.
  chat("Dev", dayOf(8, 1), 40);
  add(at(dayOf(10, 10), 19, 31), true, "Dev", "are we still doing the poker thing?");
  // Omar has no iMessage: nothing says "Delivered" there, so this longer wait does not count.
  add(at(dayOf(1, 2), 12, 0), true, "Omar", "are you selling the bike?");
  last().dl = false;
  // Questions nobody answered.
  for (const [name, mo, d, text] of [
    ["Abe", 2, 8, "did you ever find my jacket?"],
    ["Ruth", 6, 19, "are you still in for thursday?"],
    ["Kit", 8, 2, "what was that ramen place called?"],
    ["Omar", 10, 11, "can you send me the photos?"],
    ["Ines", 11, 9, "do you want the extra ticket?"],
  ]) {
    chat(name, dayOf(mo, d) - 9, 12);
    add(at(dayOf(mo, d), 13, 5), false, name, text);
  }
  // Sam and the long text.
  const essay = at(dayOf(8, 24), 23, 58);
  add(
    essay,
    true,
    "Sam",
    "ok so i have been thinking about this the whole day and i need to explain what happened with the parking spot because i know how it looked. first of all i was there before the truck, i had my signal on, i waited for the lady with the stroller like a normal person, and then this man just drives in from the wrong side and waves at me. he waved. so yes i left him a note, and yes the note had bullet points, but i was very polite in it and i stand by every single one of them. also i think it was your landlord",
  );
  add(essay + 9 * 60000, false, "Sam", "k");
  for (let i = 0; i < 168; i++) add(at(dayOf(0, 9) + i * 2, 21, 40), true, "Mom", pick(["ok", "ok", "ok", "k", "k", "okay"]));
}
/** When each text was opened: the newest one before every answer has the time, the ones before it have not. */
function opened(out) {
  const r = rng(12);
  const last = new Map();
  for (const m of out.sort((a, b) => a.t - b.t)) {
    m.dl ??= true;
    const p = last.get(m.chat);
    last.set(m.chat, m);
    if (m.me && p && !p.me && !p.read && r() < 0.9) p.read = Math.round(p.t + Math.min(m.t - p.t, 6 * 36e5) * 0.8 * r());
  }
}
/** Some of your texts end in an emoji. */
function emoji(out) {
  const r = rng(64);
  const bag = [
    "\u{1F62D}",
    "\u{1F62D}",
    "\u{1F62D}",
    "\u{1F62D}",
    "\u{1F480}",
    "\u{1F480}",
    "\u{1F602}",
    "\u{1F64F}",
    "\u2764\uFE0F",
  ];
  for (const m of out)
    if (m.me && m.text.length > 3 && m.text.length < 40 && !SCENE.has(m.text) && r() < 0.05)
      m.text += ` ${bag[Math.floor(r() * bag.length)].repeat(1 + Math.floor(r() * 2.4))}`;
}
/**
 * What only you say, most of all on June 3. The everyday lines are everybody's: the others get some of them, in place of a
 * line of their own, so that no number but this one changes.
 */
function phrase(out) {
  const r = rng(143);
  const all = [...ME, ...SORRY];
  const rough = (t) => {
    const d = new Date(t);
    return d.getMonth() === 5 && d.getDate() === 3;
  };
  for (const m of out) {
    const x = r();
    if (
      m.me
        ? /^(i|it|that) /.test(m.text) && x < (rough(m.t) ? 0.8 : 0.036) && ME.includes(m.text)
        : x < 0.0002 && THEM.includes(m.text)
    )
      m.text = `in my defense ${m.me ? m.text : "i was asleep"}`;
    else if (!m.me && x < 0.22 && THEM.includes(m.text)) m.text = all[Math.floor(r() * all.length)];
  }
}
/** Your go-to reply is a thumb. */
function thumbs(out) {
  const r = rng(31);
  const rate = { Maya: 0.1, Jordan: 0.06, Priya: 0.08, Mom: 0.12, Theo: 0.03 };
  for (const m of out)
    if (!m.me && !m.group && !m.re && m.text && !SCENE.has(m.text) && r() < (rate[m.chat] ?? 0.05))
      m.re = [{ k: "like", me: true, who: "" }];
}
/** And your fingers are quick. */
function typos(out) {
  const r = rng(19);
  const slips = [
    [/\bthe\b/, "teh", 0.075],
    [/\bwhat\b/, "waht", 0.012],
    [/\byou\b/, "yuo", 0.011],
    [/\bjust\b/, "jsut", 0.07],
    [/\bthat\b/, "taht", 0.006],
  ];
  for (const m of out)
    if (m.me && !SCENE.has(m.text) && m.text.length < 60)
      for (const [re, slip, p] of slips)
        if (re.test(m.text) && r() < p) {
          m.text = m.text.replace(re, slip);
          break;
        }
}
/** Reactions, the way people hand them out: Nina is funny, you are not. */
function react(out) {
  const r = rng(98);
  const groups = { Roomies: ["Dev", "Nina", "Cal"], "Soccer (no drama)": ["Omar", "Kit", "Ruth", "Ines", "Abe", "Noor", "Vik"] };
  const haha = { Nina: 0.15, Cal: 0.08, Dev: 0.05, "": 0.012 };
  for (const m of out) {
    if (!m.text || m.text.startsWith("http")) continue;
    if (/^i play goalkeeper/.test(m.text)) {
      m.re = groups[m.chat].slice(0, 6).map((who, i) => ({ k: i < 5 ? "haha" : "heart", me: false, who }));
      continue;
    }
    if (m.chat === "Roomies") {
      if (r() < haha[m.who]) {
        const others = ["", ...groups.Roomies].filter((x) => x !== m.who);
        const who = others[Math.floor(r() * others.length)];
        m.re = [{ k: "haha", me: !who, who }];
      } else if (r() < 0.02) m.re = [{ k: "like", me: m.who !== "", who: m.who === "" ? "Cal" : "" }];
      continue;
    }
    if (m.group || r() > (m.me ? 0.03 : 0.02)) continue;
    m.re = [{ k: ["heart", "haha", "like", "bang"][Math.floor(r() * 4)], me: !m.me, who: m.me ? m.chat : "" }];
  }
}
// Nothing else may land inside the unanswered run.
const SCENE = new Set([
  "hey",
  "you up",
  "ok guess not",
  "goodnight then",
  "good morning",
  "did you see the moon last night",
  "it was huge",
  "ok so you're at brunch",
  "with no service",
  "blink twice if you're alive",
  "HELLO",
  "haha sorry just saw these",
  "my phone is at 2%",
]);
const localBetween = (m, a, b) => m.t >= a && m.t <= b;
