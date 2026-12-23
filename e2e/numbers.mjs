// Every number in the story, checked on small made-up chats whose answers are known by construction.
// node e2e/numbers.mjs   -> prints one line per check, exit 0 = all pass
import { readFileSync, writeFileSync } from "node:fs";
import { computeWrap, pickYear, seasonYear, wordsIn } from "../src/stats.js";
import { leaving } from "../src/share.js";
import { LARGE, buildStory } from "../src/story.js";
import { sampleMessages, sampleNow, sampleStickers, sampleYear } from "../src/sample.js";
import { ageOf, rankOf } from "../src/rank.js";
import { answer } from "../src/worker.js";
import { yearBytes } from "./fixture.mjs";

const Y = 2026;
const NOW = new Date(Y, 11, 21, 12);
const results = [];
const check = (name, got, want) => {
  const a = JSON.stringify(got);
  const b = JSON.stringify(want);
  const pass = a === b;
  results.push(pass);
  console.log(pass ? "ok  " : "FAIL", name, pass ? "" : `\n     got  ${a}\n     want ${b}`);
};
/**
 * The sentences as somebody has read and approved them, in e2e/lines.json: `APPROVE=1 node e2e/numbers.mjs` writes them
 * again. Read the difference before a commit.
 */
const LINES = new URL("./lines.json", import.meta.url);
const approved = process.env.APPROVE === "1" ? {} : JSON.parse(readFileSync(LINES, "utf8"));
const copy = (name, got) => {
  if (process.env.APPROVE === "1") approved[name] = got ?? null;
  check(name, JSON.parse(JSON.stringify(got ?? null)), approved[name]);
};
const at = (mo, d, h = 12, m = 0, s = 0) => new Date(Y, mo - 1, d, h, m, s).getTime();
const M = (chat, me, t, text, o = {}) => ({
  chat,
  chatId: o.id || chat,
  me,
  t,
  text,
  who: me ? "" : chat,
  group: !!o.group,
  handle: o.handle,
});
/** n messages a day from day a to day b of the year, alternating sides, starting at hour h. */
const daily = (chat, a, b, n, o = {}) => {
  const out = [];
  for (let d = a; d <= b; d++)
    for (let i = 0; i < n; i++)
      out.push(
        M(
          chat,
          i % 2 === 0,
          new Date(Y, 0, d, o.h ?? 13, 0, i * 20).getTime(),
          i % 2 === 0 ? (o.mine ?? "see you there") : (o.theirs ?? "one moment please"),
          o,
        ),
      );
  return out;
};
const wrap = (list, o = {}) => computeWrap(list, { year: Y, now: NOW, ...o });
const plain = (x) =>
  (Array.isArray(x) ? x : [x])
    .map((s) => (typeof s === "string" ? s : (s.b ?? s.name ?? s.quote ?? s.own ?? (s.cover ? `[ink ${s.cover}]` : ""))))
    .join("");
const w0 = (x) => x?.name ?? "";
const lines = (w, id, o) =>
  buildStory(w, { now: NOW.getTime(), pick: { [id]: "on" }, ...o })
    .find((s) => s.id === id)
    ?.items.filter((i) => i.me != null || i.them != null)
    .map((i) => plain(i.me ?? i.them));

// ---- totals
{
  const w = wrap([
    ...daily("Ana", 1, 10, 4),
    M("Ana", false, new Date(Y - 1, 11, 31, 23, 59).getTime(), "last year"),
    M("Ana", false, new Date(Y + 1, 0, 2).getTime(), "next year"),
  ]);
  check("sent and received count this year only", [w.total, w.sent, w.received], [40, 20, 20]);
  // one a minute for the 16 waking hours of a one-day year
  const day = [...Array(960)].map((_, i) => M("Ana", true, at(1, 1, 6) + i * 60000, "x"));
  copy("one text a minute reads as every minute", lines(wrap([...day, M("Ana", false, at(1, 1, 7), "y")]), "sent")[2]);
  const pair = (mine, theirs) =>
    lines(wrap([...Array(mine + theirs)].map((_, i) => M("Ana", i < mine, at(3, 1) + i * 60000, "x"))), "sent").at(-1);
  copy("nobody is called talkative over a few texts", [pair(51, 49), pair(49, 51), pair(60, 40), pair(40, 60)]);
}
// ---- words
{
  check(
    "laughs, stretched words and apostrophes fold together",
    wordsIn("LOLLL lolol hahahaha Lmaooo yesss sooo goood don't DON’T"),
    ["lol", "lol", "haha", "lmao", "yes", "so", "good", "dont", "dont"],
  );
  check(
    "links, emails, codes and numbers are not words",
    wordsIn("see https://x.com/abc?lol=1 www.lol.com maps.google.com/lol me@lol.example G-482913 3pm 1234 ok"),
    ["see", "ok"],
  );
  const w = wrap([
    ...[..."1234567"].map((_, i) => M("Ana", true, at(2, 1, 9, i), "the lol and the lol")), // 14 lol
    ...[..."1234"].map((_, i) => M("Ana", false, at(2, 1, 10, i), "what")), // Ana answers, so she counts as a person
    ...[..."12345"].map((_, i) => M("Ben", true, at(2, 2, 9, i), "LOL")), // 5 lol
    ...[..."123456789"].map((_, i) => M("Ben", true, at(2, 3, 9, i), "pizza?")), // 9 pizza
    ...[..."123456789"].map((_, i) => M("Ben", false, at(2, 3, 10, i), "tacos tacos tacos")), // theirs do not count
  ]);
  copy("word of the year copy: the top list", lines(w, "word"));
  check(
    "word of the year: count, share, second place",
    [w.word.word, w.word.n, w.word.who.name, Math.round(w.word.who.share * 100), w.word.next[0]],
    ["lol", 19, "Ana", 74, { word: "pizza", n: 9, safe: true }],
  );
  const es = wrap(
    [...Array(60)].map((_, i) =>
      M(
        "Eva",
        i % 3 !== 0,
        at(3, 1, 9, i % 60),
        i % 3 === 1 ? "que vas a hacer hoy por la tarde" : "jajaja no puedo pero la próxima vez sí",
      ),
    ),
  );
  check("Spanish filler is skipped for a Spanish texter", es.word.word, "jaja");
  const zh = wrap([...Array(40)].map((_, i) => M("妈妈", i % 2 === 0, at(3, 1, 9, i), "我们的火锅在哪里")));
  check("Chinese is split into words and its filler skipped", zh.word.word, "火锅");
  const more = wrap(
    [...Array(60)].map((_, i) =>
      M("妈妈", i % 2 === 0, at(3, 1, 9, i), i % 6 === 0 ? "火锅" : "还是那个时候，我自己过来，晚上几点"),
    ),
  );
  check("Chinese time words and pronouns are filler too", more.word.word, "火锅");
  const short = wrap(
    [...Array(60)].map((_, i) => M("Ana", i % 2 === 0, at(3, 1, 9, i), i % 6 === 0 ? "pizza" : "i will tell you abt it tmr")),
  );
  check("shorthand for filler is filler", short.word.word, "pizza");
  const en = wrap(
    [...Array(30)].map((_, i) => M("Ana", i % 2 === 0, at(3, 1, 9, i), "i am going to need a hat and then another hat")),
  );
  check("'hat' stays a word for an English texter", en.word.word, "hat");
  const ru = wrap(
    [...Array(60)].map((_, i) =>
      M("Оля", i % 3 !== 0, at(3, 1, 9, i % 60), i % 3 === 1 ? "это было что то с чем то и потом мы пошли это же было" : "ахаха"),
    ),
  );
  check("a language with no list still finds an answer, not grammar", ru.word.word, "хаха");
}
// ---- who got most, unsaved numbers, robots, groups, self
{
  const w = wrap([
    ...daily("Ana", 1, 30, 10),
    ...daily("+1 416-555-0199", 1, 30, 20, { id: "h:4165550199" }),
    { ...M("+1 416-555-0199", false, at(5, 2), "hey", { id: "h:4165550199" }) },
    ...daily("Crew", 1, 30, 40, { group: true }),
    ...[...Array(900)].map((_, i) => M("262966", false, at(4, 1) + i * 1000, "Your code is 482913")),
    ...[...Array(900)].map((_, i) => M("+1 800-555-0100", false, at(5, 1) + i * 1000, "SALE")),
  ]);
  check("the most-texted person is a person who answers, not a robot or a group", [w.most.name, w.most.n], ["Ana", 300]);
  check("texts from robots are not texts you got back", [w.total, w.received], [3901, 1051]);
  copy("a bare number is never the answer, and it is said when one has more", lines(w, "most")?.at(-1));
  {
    const card = wrap([...daily("Ana", 1, 30, 10), ...daily("Ben", 1, 30, 4)]);
    copy("most: the story says the numbers of the card, the texts from you", [
      lines(card, "most")?.slice(-3),
      card.most.list[0].mine,
    ]);
  }
  const says = (name, from, back) => [...Array(from + back)].map((_, i) => M(name, i < from, at(3, 1) + i * 60000, "ok then"));
  check(
    "most: by the texts from you, also when somebody else writes more",
    (({ most }) => [most.name, ...most.list.map((x) => x.name)])(
      wrap([...says("Ana", 200, 700), ...says("Ben", 300, 250), ...says("Cy", 100, 100)]),
    ),
    ["Ben", "Ana", "Cy"],
  );
  check("most: nobody who never wrote back at all", wrap([...says("Dad", 400, 0), ...says("Ana", 100, 90)]).most.name, "Ana");
  check(
    "most: however much or little comes back",
    [
      wrap([...says("Mom", 700, 4200), ...says("Theo", 600, 500)]).most.name,
      wrap([...says("Dad", 400, 3), ...says("Ana", 100, 90)]).most.name,
    ],
    ["Mom", "Dad"],
  );
  const two = wrap([
    ...daily("Ana", 1, 20, 6, { id: "p:Ana" }),
    ...daily("Ana", 1, 20, 4, { id: "p:Ana", h: 18 }),
    ...daily("Ben", 1, 20, 8),
  ]);
  check("two numbers of one contact are one person", [two.most.name, two.most.n], ["Ana", 200]);
  const notes = [...Array(50)].flatMap((_, i) => [
    M("+1 416-555-0100", true, at(6, 1) + i * 60000, `note ${i}`),
    M("+1 416-555-0100", false, at(6, 1) + i * 60000 + 900, `note ${i}`),
  ]);
  check("notes to yourself are not a friend", wrap([...notes, ...daily("Ana", 1, 10, 4)]).most.name, "Ana");
  check(
    "but you sent them, so the share of the first one is of the number on the first slide",
    (({ most, sent }) => [sent, Math.round(most.share * sent), most.beats])(
      wrap([...notes, ...daily("Ana", 1, 10, 4), M("Zoe", true, at(7, 1), "hi")]),
    ),
    [71, 20, 0],
  );
  check(
    "the owner's own card is not a friend",
    wrap([...daily("Wren Moss", 1, 10, 20), ...daily("Ana", 1, 10, 4)], { owner: "Wren Moss" }).most.name,
    "Ana",
  );
  check(
    "tapbacks that arrived as text are not texts",
    wrap([
      ...daily("Ana", 1, 10, 4),
      M("Ana", false, at(3, 1), "Loved “see you there”"),
      M("Ana", false, at(3, 1), "Laughed at an image"),
    ]).total,
    40,
  );
  const crew = wrap([
    ...daily("Ana Li", 1, 20, 10),
    ...daily("Ana Fox", 1, 20, 8),
    ...daily("Benjamin Osei", 1, 20, 6),
    ...daily("Sam, Priya, Leo +2", 1, 20, 4, { group: true }),
  ]);
  copy("first names only when they are enough", [lines(crew, "most")[1], lines(crew, "most")?.at(-1)]);
  check("a group with no name is called by two of its members", crew.topChats.at(-1).label, "Sam, Priya & co");
  const named = (...names) => wrap(names.flatMap((n, i) => daily(n, 1, 20, 20 - 2 * i))).topChats.map((c) => c.label);
  check("titles, pet names and emoji stay whole", named("Dr. Sarah Lee", "My Love ❤️", "Aunt Linda", "💕 Alex Kim", "Jo Park"), [
    "Dr. Sarah Lee",
    "My Love ❤️",
    "Aunt Linda",
    "💕 Alex Kim",
    "Jo",
  ]);
  const loud = wrap([
    ...[...Array(900)].map((_, i) => M("Aunt Bea", i % 90 === 0, at(3, 1) + i * 60000, "x")),
    ...daily("Theo", 1, 30, 10),
  ]);
  check("somebody who writes a lot and hears little is not who you talk to most", [loud.most.name, loud.most.n], ["Theo", 300]);
  const kin = (n) => lines(wrap([...daily(n, 1, 20, 20), ...daily("Ana", 1, 20, 4)]), "most")?.some((t) => / cute\.$/.test(t));
  copy(
    "the family line needs a name that says family",
    ["Mom", "Mamá ❤️", "Aunt Linda", "엄마", "Tia Johnson", "Liam's Mom", "Papa John's Pizza", "王哥"].map(kin),
  );
  const bare = wrap([...daily("+1 416-555-0199", 1, 20, 10), ...daily("+1 416-555-0142", 1, 20, 4)]);
  check("with no contacts at all, a number is the answer", [bare.most.name, bare.most.ahead], ["+1 416-555-0199", 0]);
}
// ---- the quickest reply, the sticker
{
  const base = [...daily("Ana", 1, 60, 4), ...daily("Ben", 1, 60, 4), ...daily("Priya", 1, 60, 4)];
  // Ana gets 40 seconds, Ben 20 minutes. Not counted: an answer in the middle of a talk, a text at night, one left for
  // four hours.
  const ask = (chat, d, h, wait) => [
    M(chat, false, at(5, d, h), "hey"),
    M(chat, true, at(5, d, h) + wait * 1000, "yo"),
    M(chat, false, at(5, d, h) + wait * 1000 + 5000, "ok"),
    M(chat, true, at(5, d, h) + wait * 1000 + 6000, "k"),
  ];
  const q = wrap([
    ...base,
    ...[...Array(20)].flatMap((_, i) => [
      ...ask("Ana", 1 + i, 12, i === 3 ? 9000 : 40),
      ...ask("Ben", 1 + i, 14, 1200),
      ...ask("Ben", 1 + i, 23, 5),
      ...ask("Ben", 1 + i, 18, 4 * 3600),
    ]),
  ]);
  check(
    "quickest reply: the median after half an hour of quiet, by day, of all answers within a week",
    [q.quick.name, q.quick.n, q.quick.ms, q.quick.rest],
    ["Ana", 20, 40000, 7800000],
  );
  copy("quickest reply copy", lines(q, "quick"));
  const st = (n, to, o = {}) =>
    wrap(base, {
      stickers: [
        { n, to, emoji: "x" },
        { n: 2, to: [], emoji: "y" },
      ],
      ...o,
    });
  copy("sticker: how often, to whom most, also when it is only one", [
    lines(
      st(9, [
        { id: "Ben", n: 3 },
        { id: "Ana", n: 6 },
      ]),
      "sticker",
    ),
    lines(st(6, [{ id: "Ana", n: 6 }], { hide: ["Ana"] }), "sticker"),
    lines(wrap(base, { stickers: [{ n: 1, to: [{ id: "Ana", n: 1 }], emoji: "x" }] }), "sticker"),
    lines(
      st(3, [
        { id: "Ana", n: 2 },
        { id: "Ben", n: 1 },
      ]),
      "sticker",
    ),
    lines(
      st(
        3,
        ["Ana", "Ben", "Cy"].map((id) => ({ id, n: 1 })),
      ),
      "sticker",
    ),
  ]);
}
// ---- the emoji, and the names on the card
{
  const say = (me, ...x) => x.map((t, i) => M("Ana", me, at(5, 1 + (i % 28), 9, i), t));
  const base = daily("Ana", 1, 60, 4);
  const w = wrap([
    ...base,
    ...say(
      true,
      ...Array(5).fill("no \u{1F62D}\u{1F62D}"),
      ...Array(4).fill("ok \u{1F44D}"),
      ...Array(3).fill("\u{1F44D}\u{1F3FD}"),
      "\u{1F468}\u200D\u{1F469}\u200D\u{1F467} \u00a9 7 #1",
    ),
    ...say(false, ...Array(30).fill("\u{1F923}")),
  ]);
  check(
    "emoji: each one of yours counts, skin tones together, no signs or digits, a family is one",
    [w.emoji.emoji, w.emoji.n, w.emoji.next],
    ["\u{1F62D}", 10, [{ emoji: "\u{1F44D}", n: 7 }]],
  );
  copy("emoji copy", lines(w, "emoji"));
  copy("one emoji is enough", lines(wrap([...base, ...say(true, "\u{1F62D}")]), "emoji"));
  const two = wrap([...daily("Maya Chen", 1, 30, 10), ...daily("Maya Ortiz", 1, 30, 6), ...daily("Theo Varga", 1, 30, 4)]);
  check(
    "on the card a first name, and one more letter when two people share it",
    [two.most.short, ...two.most.list.map((x) => x.short)],
    ["Maya C.", "Maya O.", "Theo"],
  );
}
// ---- no text back
{
  const chase = [
    ["10:14", "hey"],
    ["10:31", "you up"],
    ["11:40", "hello"],
    ["12:20", "ok"],
    ["12:21", "HELLO"],
  ].map(([hm, x]) => M("Theo", true, at(3, 14, ...hm.split(":").map(Number)), x));
  const burst = [...Array(9)].map((_, i) => M("Ana", true, at(4, 1, 9, 0, i * 4), `part ${i}`));
  const w = wrap([
    ...daily("Theo", 40, 50, 6),
    M("Theo", false, at(3, 14, 9), "brb"),
    ...chase,
    M("Theo", false, at(3, 14, 17, 31), "sorry just saw these"),
    ...daily("Ana", 60, 70, 6),
    M("Ana", false, at(4, 1, 8), "ok"),
    ...burst,
    M("Ana", false, at(4, 1, 10), "wow"),
  ]);
  check(
    "no answer: tries beat a burst typed in one go",
    [w.double.name, w.double.n, w.double.tries, w.double.reply.after / 3600000],
    ["Theo", 5, 4, 5 + 10 / 60],
  );
  copy("no answer copy", lines(w, "double")?.slice(-2));
  const four = [
    ["10:14", "hey"],
    ["10:31", "you up"],
    ["10:50", "hello"],
    ["11:10", "ttyl"],
  ].map(([hm, x]) => M("Leo", true, at(12, 10, ...hm.split(":").map(Number)), x));
  const said = lines(wrap([...daily("Leo", 330, 342, 6), ...four]), "double");
  copy("four in a row are shown as four", said);
  const many = lines(
    wrap([
      ...daily("Leo", 40, 50, 6),
      ...[...Array(31)].map((_, i) => M("Leo", true, at(12, 9, 8) + i * 1200000, ["hey", "you up", "hello", "you there"][i % 4])),
      M("Leo", false, at(12, 10), "hi"),
    ]),
    "double",
  );
  const mixed = (...texts) =>
    lines(
      wrap([
        ...daily("Leo", 40, 50, 6),
        ...texts.map((x, i) => M("Leo", true, at(12, 9, 8) + i * 1200000, x)),
        M("Leo", false, at(12, 10), "hi"),
      ]),
      "double",
    ).at(-2);
  copy("a photo or a link in between is counted and named", [
    mixed("hey", "hello", "", "you up", "ok"),
    mixed("hey", "hello", "see https://a.co/x", "you up", "https://a.co/y", "ok"),
    mixed("hey", "", "hello", "https://a.co/y", "you up", "ok"),
  ]);
  copy("a long run shows the last ten and says so", [many[1], many.length, many.at(-2)]);
  const gone = [
    ...[...Array(5)].map((_, i) => M("Dad", true, at(4, 6 + i, 10), "miss you")),
    ...daily("Dad", 1, 95, 14),
    ...daily("Ana", 1, 355, 6),
  ];
  check("a parent who stops answering is not a joke", [wrap(gone).double, wrap(gone).fell], [null, null]);
  const old = [...daily("Kit", 40, 50, 6), ...four.map((m) => ({ ...m, chat: "Kit", chatId: "Kit", t: m.t - 200 * 864e5 }))];
  check("a run nobody answered months ago is left alone", wrap(old).double, null);
}
// ---- talking stage
{
  const run = daily("Theo", 42, 88, 20, { h: 23 });
  const more = [
    M("Theo", true, at(4, 6), "hey stranger"),
    M("Theo", false, at(7, 2), "new phone who's this"),
    M("Theo", true, at(7, 2, 13), "nobody"),
  ];
  const base = [
    ...daily("Ana", 1, 355, 6),
    ...run,
    ...more,
    ...daily("Mom", 100, 180, 20),
    ...daily("Kim Moss", 100, 190, 20),
    ...daily("Late", 300, 355, 20),
    ...daily("Early", 1, 90, 20),
  ];
  const w = wrap(base, { owner: "Wren Moss" });
  check(
    "talking stage: starts, stops, no family, no surname, not still going, not already going on Jan 1",
    [w.talking.name, w.talking.days, w.talking.quiet, w.talking.n, w.talking.end, w.talking.since],
    ["Theo", 47, 0, 940, "over", 0],
  ); // three texts since, the last one in July: "you still talk" is not said
  copy("talking stage copy", lines(w, "talking"));
  const desk = [
    ...daily("Ana", 1, 355, 6),
    ...[...Array(120)].flatMap((_, i) => {
      const d = new Date(Y, 0, 60 + i, 10);
      return [...Array(d.getDay() % 6 ? 24 : 2)].map((_, k) => M("Dana", k % 2 === 0, d.getTime() + k * 900000, "the deck"));
    }),
  ];
  check("somebody you text only by day is not a talking stage", wrap(desk).talking, { none: true });
  check(
    "swap and leave out",
    [
      wrap(base, { owner: "Wren Moss", pick: { talking: "Mom" } }).talking.name,
      wrap(base, { pick: { talking: "skip" } }).talking,
    ],
    ["Theo", null],
  );
  check("somebody hidden is named nowhere", JSON.stringify(buildStory(wrap(base, { hide: ["Theo"] }))).includes("Theo"), false);
}
// ---- double texts on the reader's own screen are readable, all of them
{
  const base = [...daily("Ana", 1, 354, 6), ...daily("Leo", 1, 300, 4), ...daily("Leo", 321, 354, 4)];
  const run = (h, ...t) => {
    const w = wrap([
      ...base,
      ...t.map((x, i) => M("Leo", true, at(11, 9, h) + i * 1500000, x)),
      M("Leo", false, at(11, 9, 23, 50), "ok"),
    ]).double;
    return w && [w.n, ...w.texts.map((m) => (m.cover ? [m.quote, m.cover] : m.quote))];
  };
  check(
    "a text that is not plainly harmless is there, with the mark that covers it in what goes out; so is a run at night",
    [run(14, "hey", "did the zoning board call", "what the fuck", "HELLO"), run(2, "hey", "you up", "hello", "wya")],
    [
      [4, "hey", ["did the zoning board call", 2], ["what the fuck", 2], "HELLO"],
      [4, ["hey", 1], ["you up", 1], ["hello", 1], ["wya", 1]],
    ],
  );
  check(
    "photos, links, codes, money and sex are left out and counted",
    [
      run(14, "hey", "the code is 4821", "my password is hunter", "hello", "you up", "bye"),
      run(14, "hey", "https://a.co/x", "", "hello", "you up", "bye"),
      run(14, "hey", "send nudes", "i owe you 40 dollars", "hello", "you up", "bye"),
    ].map((x) => [x[0], x.length - 1]),
    [
      [6, 4],
      [6, 4],
      [6, 4],
    ],
  );
  check(
    "begging, a breakup and a death: that run is not taken",
    ["please talk to me", "i think we should break up", "grandma died"].map((x) => run(14, "hey", x, "hello", "you up")),
    [null, null, null],
  );
}
// ---- the talking stage comes for nearly everybody
{
  // How it can fail: a quiet day ends it, or days are called "straight" that were not; a colleague of five days a week, or
  // a friend who is always there, is one; an end is claimed that nobody can know yet; "none" is said when there was one
  // that may not be named, or the next one is told in its place; a short one hides a longer one.
  const rest = daily("Ana", 1, 355, 6);
  const eve = { h: 21 };
  const tell = (list, o) => lines(wrap([...rest, ...list.flat()], o), "talking")?.slice(1) ?? null;
  const name = (...list) => {
    const x = wrap([...rest, ...list.flat()]).talking;
    return x && (x.none ? "none" : `${x.name} ${x.days - x.quiet}/${x.days} ${x.end}`);
  };
  copy(
    "the talking stage: with quiet days, faded, over for ten days, still on, on for good, a short one, an old friend, and none",
    [
      [daily("Theo", 60, 79, 20, eve), daily("Theo", 81, 90, 20, eve), daily("Theo", 93, 105, 20, eve)],
      [daily("Theo", 60, 105, 20, eve), ...[...Array(80)].map((_, i) => daily("Theo", 108 + 3 * i, 108 + 3 * i, 14, eve))],
      [daily("Theo", 300, 345, 20, eve)],
      [daily("Theo", 320, 355, 20, eve)],
      [daily("Theo", 200, 355, 20, eve)],
      [daily("Theo", 60, 65, 20, eve)],
      [daily("Theo", 1, 40, 6, eve), daily("Theo", 70, 90, 20, eve)],
      [],
    ].map((x) => tell(x)),
  );
  copy(
    "and in a year with a death: no jokes",
    [[daily("Theo", 60, 105, 20, eve)], [daily("Theo", 320, 355, 20, eve)], []].map((x) =>
      tell([M("Ana", true, at(1, 9), "my dad passed away this morning"), ...x]),
    ),
  );
  check(
    "a pause does not end it, a quiet week does, and none of them makes it disappear",
    [
      [83, 95],
      [84, 95],
      [89, 125],
      [90, 125],
    ].map(([x, y]) => name(daily("Theo", 60, 80, 9, eve), daily("Theo", x, y, 9, eve))),
    ["Theo 34/36 over", "Theo 33/36 over", "Theo 37/37 over", "Theo 36/36 over"],
  );
  const week = [...Array(150)].flatMap((_, i) =>
    new Date(Y, 0, 60 + i).getDay() % 6 ? daily("Dana", 60 + i, 60 + i, 9, eve) : [],
  );
  check(
    "five days a week, a friend who is always there, and one who was only away for a week are none",
    [name(week), name(daily("Cy", 1, 355, 20, eve)), name(daily("Cy", 1, 200, 20, eve), daily("Cy", 210, 355, 20, eve))],
    ["none", "none", "none"],
  );
  check(
    "somebody new comes before an old friend, and a short one only when there is no longer one",
    [
      name(daily("Bea", 1, 60, 14, eve), daily("Bea", 90, 130, 30, eve), daily("Theo", 200, 212, 9, eve)),
      name(daily("Theo", 200, 207, 30, eve), daily("Jo", 260, 271, 9, eve)),
      name(daily("Theo", 200, 212, 9, eve), daily("Jo", 200, 355, 9, eve)),
      name(daily("Theo", 200, 207, 9, eve), daily("Jo", 200, 355, 9, eve)),
    ],
    ["Theo 13/13 over", "Jo 12/12 over", "Theo 13/13 over", "Jo 156/156 on"],
  );
  const sasha = [
    daily("Sasha", 60, 105, 20, eve),
    M("Sasha", false, at(4, 15, 22), "i think we should break up"),
    daily("Theo", 200, 212, 9, eve),
  ];
  check(
    'the longest one may not be named: no question, and never "none"',
    [name(...sasha), wrap([...rest, ...sasha.flat()]).candidates.talking.map((x) => x.name)],
    [null, ["Theo", "Sasha"]],
  );
  check(
    "left out stays left out, also when there is none",
    ["talking", "emoji", "sticker"].map((id) => wrap(rest, { stickers: [], pick: { [id]: "skip" } })[id]),
    [null, null, null],
  );
  // A stage that is still on is not "none" because yesterday was quiet, or because it had a pause in its first days; and
  // "none" is not said when somebody was held back.
  check(
    "still on, with a quiet day or a trip just now, and a pause in the first days",
    [
      name(daily("Theo", 320, 353, 20, eve), daily("Theo", 355, 355, 20, eve)),
      name(daily("Theo", 300, 344, 20, eve), daily("Theo", 347, 350, 20, eve), daily("Theo", 354, 355, 20, eve)),
      name(daily("Theo", 100, 102, 20, eve), daily("Theo", 105, 150, 20, eve)),
      name(daily("Theo", 1, 1, 1, eve), daily("Theo", 130, 219, 20, eve), daily("Jo", 260, 271, 9, eve)),
    ],
    ["Theo 35/36 on", "Theo 51/56 on", "Theo 46/46 over", "Theo 90/90 over"],
  );
  const quiet = (list, o) => wrap([...rest, ...list.flat()], o).talking;
  check(
    "somebody was one and is not told: turned off, a name that may be family, one that was on at New Year, or a year that begins in October. Then nobody says none",
    [
      quiet([daily("Theo", 60, 105, 20, eve)], { hide: ["Theo"] }),
      quiet([daily("Mae", 60, 105, 20, eve)]),
      quiet([daily("Zoe", 3, 89, 20, eve)]),
      wrap([...daily("Ana", 274, 355, 6), ...daily("Theo", 274, 355, 20, eve)]).talking,
    ],
    [null, null, null, null],
  );
  check("but Mom is no talking stage, and nobody misses her there", quiet([daily("Mom", 60, 105, 20, eve)]), { none: true });
  const later = (list) =>
    lines(computeWrap([...rest, ...list.flat()], { year: Y, now: new Date(Y + 1, 7, 9, 12) }), "talking").slice(1);
  copy(
    "a year that is over: nothing counts on, and nobody is told what to do about it",
    [[daily("Theo", 320, 355, 20, eve)], [daily("Theo", 300, 345, 20, eve)], [daily("Theo", 60, 105, 20, eve)], []].map(later),
  );
  check(
    "one emoji in a year makes nobody basic",
    wrap([
      ...rest,
      ...Array.from({ length: 220 }, (_, i) => M("Ana", true, at(1 + (i % 11), 2 + (i % 26), 15, i % 60), "lol")),
      M("Ana", true, at(5, 5), "\u{1F62D}"),
    ]).type?.id !== "basic",
    true,
  );
  copy(
    "no emoji and no sticker",
    ["emoji", "sticker"].map((id) => lines(wrap(rest, { stickers: [] }), id)),
  );
  check(
    'nothing is said about stickers that nobody can see, about a private emoji, and "none" not in a year with almost nothing',
    [
      wrap(rest).sticker,
      wrap([...rest, M("Ana", true, at(5, 5), "\u{1F346}")]).emoji,
      ["talking", "emoji", "sticker"].map((id) => wrap(daily("Ana", 1, 200, 1), { stickers: [] })[id]),
    ],
    [null, null, [null, null, null]],
  );
}
// ---- who fell off
{
  const w = wrap(
    [
      ...daily("Jordan", 91, 118, 94),
      ...daily("Jordan", 119, 200, 10),
      M("Jordan", false, at(10, 2), "we should catch up soon!!"),
      ...daily("Ana", 1, 355, 8),
    ],
    { pick: { fell: "Jordan" } },
  );
  check("fell off: peak four weeks, last eight weeks", [w.fell.name, w.fell.peak, w.fell.recent], ["Jordan", 94, 0]);
  copy("fell off copy", lines(w, "fell"));
  const ghosted = wrap(
    [...daily("Jordan", 91, 118, 94), M("Jordan", true, at(6, 2), "happy birthday"), ...daily("Ana", 1, 355, 8)],
    { pick: { fell: "Jordan" } },
  );
  const slowly = wrap([...daily("Jordan", 91, 118, 94), M("Jordan", false, at(12, 18), "hey"), ...daily("Ana", 1, 355, 8)]);
  copy("fell off says who wrote last, and calls it over only after two weeks", [
    lines(ghosted, "fell")?.at(-1),
    lines(slowly, "fell")?.at(-1),
  ]);
  const over = (list) => computeWrap(list, { year: Y, now: new Date(Y + 1, 0, 3, 12), pick: { fell: "Jordan" } });
  const past = over([
    ...daily("Jordan", 91, 118, 94),
    M("Jordan", false, at(12, 5), "miss you"),
    ...daily("Ana", 1, 365, 8),
    ...daily("Theo", 200, 230, 20, { h: 22 }),
    ...["a", "b", "c", "d"].map((x, i) => M("Ana", true, at(12, 31, 20, i * 10), x)),
  ]);
  copy("a year that is over claims nothing about what came after it", [
    lines(past, "fell")?.slice(-2),
    lines(past, "talking")?.at(-1),
    past.double,
  ]);
  check("steady friends have not fallen off", wrap(daily("Ana", 1, 355, 8)).fell, null);
}
// ---- reactions
{
  const re = (...who) => who.map((x) => ({ k: "haha", me: false, who: x }));
  const crew = daily("Crew", 1, 100, 12, { group: true }).map((m, i) =>
    m.me ? m : { ...m, who: ["Ana Li", "Ben Oh", "Cy Fox"][i % 3] },
  );
  const G = (me, who, t, text, o = {}) => ({ ...M("Crew", me, t, text, { group: true }), who, ...o });
  const w = wrap([
    ...crew,
    G(true, "", at(6, 1), "i fell in the pool", {
      re: [...re("Ana Li", "Ben Oh", "Cy Fox"), { k: "heart", me: false, who: "Dee Ray" }],
    }),
    G(true, "", at(6, 2), "me again", { re: re("Ana Li") }),
  ]);
  check(
    "best text: the most people, the chat, the kind",
    [w.reacted.best.n, w.reacted.best.quote, w.reacted.best.in.name, w.reacted.best.kind],
    [4, "i fell in the pool", "Crew", ["haha", 3]],
  );
  copy("best text copy", lines(w, "reacted"));
  const sms = wrap([
    ...crew,
    G(true, "", at(6, 1), "i fell in the pool"),
    G(true, "", at(6, 1, 13), "i fell in the pool again"),
    G(false, "Ana Li", at(6, 1, 14), "Laughed at “i fell in the pool”"),
    G(false, "Ben Oh", at(6, 1, 14), "Liked “i fell in the pool”"),
    G(false, "Ben Oh", at(6, 1, 15), "Laughed at “i fell in the pool”"),
    G(false, "Cy Fox", at(6, 1, 15), "Reacted 😂 to “i fell in the…”"),
  ]);
  check(
    "reactions that came as text are pinned to the text they quote, one per person, the last one counts",
    [sms.reacted.best.n, sms.reacted.best.kind, sms.total],
    [3, ["haha", 3], crew.length + 2],
  );
  // Ana 20 hahas on 200 texts, Ben 12 on 200, you 5 on 600, Cy 10 on 40 (too few texts), Dee 9 on 45.
  const laugh = (list, n) => list.map((m, i) => (i < n ? { ...m, re: [{ k: "haha", me: false, who: "Zed" }] } : m));
  const say = (who, n, k, d) =>
    laugh(
      [...Array(n)].map((_, i) => G(who === "", who, at(2, 1) + d + i * 3600000, "words")),
      k,
    );
  const g = wrap([
    ...say("Ana Li", 200, 20, 0),
    ...say("Ben Oh", 260, 12, 1),
    ...say("", 600, 5, 2),
    ...say("Cy Fox", 30, 29, 3),
    ...say("Dee Ray", 60, 11, 4),
    ...daily("Other", 1, 50, 2, { group: true }),
  ]);
  copy(
    "group: the one you write in most, its top three, the funniest by reactions for each text, not one lucky talker",
    lines(g, "group"),
  );
  const kinds = wrap([
    ...say("Ana Li", 200, 0, 0).map((m, i) =>
      i < 50
        ? {
            ...m,
            re: [
              { k: "heart", me: false, who: "Zed" },
              { k: "what", me: true, who: "" },
              { k: "like", me: false, who: "Ana Li" },
            ],
          }
        : m,
    ),
    ...say("Ben Oh", 200, 60, 1),
    ...say("", 100, 5, 2),
  ]);
  check(
    "loved: every reaction counts, also of the reader, but not what the writer puts on their own text",
    [kinds.group.loved.label, kinds.group.loved.n, kinds.group.loved.every],
    ["Ana", 100, 2],
  );
  const off = [...say("Ana Li", 300, 40, 0), ...say("Ben Oh", 200, 20, 1), ...say("", 100, 5, 2), ...daily("Ana Li", 1, 9, 4)];
  copy("somebody turned off is somebody, and a tie names nobody", [
    lines(wrap(off, { hide: ["Ana Li"] }), "group"),
    wrap([...say("Ana Li", 200, 20, 0), ...say("Ben Oh", 200, 20, 1), ...say("", 600, 5, 2)]).group.loved,
  ]);
}
// ---- the word of two people
{
  const say = (chat, me, n, text, day = 0) => [...Array(n)].map((_, i) => M(chat, me, at(3, 1 + day) + i * 864e5, text));
  const w = wrap([
    ...daily("Ana", 1, 200, 4),
    ...daily("Ben", 1, 200, 4),
    ...say("Ana", false, 12, "hello gremlin"),
    ...say("Ana", true, 14, "gremlin!", 2),
    ...say("Ben", true, 1, "gremlin"),
    ...say("Ben", true, 20, "burrito", 1),
    ...say("Ben", false, 3, "burrito"),
  ]);
  check("a word of two people: both say it, nobody else does", [w.ours.word, w.ours.n, w.ours.rest], ["gremlin", 26, 1]);
  copy("ours: its copy", lines(w, "ours"));
  check(
    "a name or a sad word is never the joke",
    wrap([
      ...daily("Ana", 1, 200, 4),
      ...daily("Gremlin Smith", 1, 9, 4),
      ...say("Ana", false, 12, "gremlin chemo"),
      ...say("Ana", true, 14, "gremlin chemo"),
    ]).ours,
    null,
  );
}
// ---- the phrase of the year
{
  const base = ["Ana", "Ben", "Cy"].flatMap((c) => daily(c, 1, 200, 4));
  const after = ["i was asleep", "it was him", "the dog did it", "that was not me"];
  /**
   * n texts of yours (or theirs), one every other day, to the three of them in turn. text: the text, or what makes the
   * i-th one.
   */
  const say = (text, n = 40, o = {}) =>
    [...Array(n)].map((_, i) => {
      const who = (o.to ?? ["Ana", "Ben", "Cy"])[i % (o.to ?? base.slice(0, 3)).length] ?? "Ana";
      return M(who, !o.them, at(2, 1, 9 + (o.h ?? 0)) + i * (o.step ?? 2) * 864e5, typeof text === "string" ? text : text(i));
    });
  const defense = (i) => `in my defense ${after[i % 4]}`;
  const idk = say((i) => ["i don't know", "i don't know man", "i don’t know why"][i % 3], 90, { h: 2 });
  const found = (...lists) => wrap([...base, ...lists.flat()]).phrase;
  const word = (...lists) => found(...lists)?.word ?? null;
  const w = wrap([
    ...base,
    ...idk,
    ...say(defense),
    M("Ben", true, at(3, 3, 20), "In my defense, in my defense!"),
    ...say(defense, 2, { them: true }),
  ]);
  check(
    "the phrase: yours, not everybody's, each time it is said, next to all the others",
    [w.phrase.word, w.phrase.n, w.phrase.them, w.phrase.days],
    ["in my defense", 42, 2, 40],
  );
  copy("its copy, with the most in one day", lines(w, "phrase"));
  copy("said by nobody else, never three on a day", lines(wrap([...base, ...say(defense)]), "phrase")?.slice(2));
  check(
    '"i don\'t know", "on my way" and "no worries" are nobody\'s phrase, however often',
    [word(idk), word(say("on my way home", 90)), word(say((i) => ["no worries", "no worries man"][i % 2], 90))],
    [null, null, null],
  );
  check("what the others say as often is not yours", word(say(defense), say(defense, 30, { them: true, h: 1 })), null);
  check(
    "one chat, one evening or one week is no habit",
    [word(say(defense, 40, { to: ["Ana"] })), word(say(defense, 40, { step: 0.002 })), word(say(defense, 40, { step: 0.15 }))],
    [null, null, null],
  );
  check(
    "a pasted text or an automatic reply is no phrase",
    word(say("I'm driving with Driving Focus turned on. I'll see your message when I get where I'm going.", 60)),
    null,
  );
  check(
    "a name is no phrase: a contact, somebody turned off, or one that only the capital gives away",
    [
      word(
        say((i) => `classic gump ${after[i % 4]}`),
        daily("Bubba Gump", 1, 20, 4),
      ),
      wrap([...base, ...daily("Gump", 1, 20, 4), ...say("classic gump's fault")], { hide: ["Gump"] }).phrase,
      word(say((i) => `classic Quentin ${after[i % 4]}`)),
    ],
    [null, null, null],
  );
  check(
    "nor something sad or private",
    [word(say("grandma's chemo day")), word(say("rip my knees")), word(say("zebra street again"))],
    [null, null, null],
  );
  check(
    "the longest form, never a piece",
    [
      word(say((i) => `trust the process ${["", "bro", "i guess", "always"][i % 4]}`)),
      word(say("the lion never sleeps on mondays")),
      word(say((i) => `swing by the ${["bank", "store", "office", "pharmacy", "bakery", "library"][i % 6]}`)),
      word(say((i) => `be there in ${["ten", "five", "20", "an hour"][i % 4]}`)),
    ],
    ["trust the process", null, null, null],
  );
  check(
    "not across a comma, a full stop, a line, an emoji or a number",
    word(say((i) => ["salty, pretzel", "salty. pretzel", "salty\npretzel", "salty 😭 pretzel", "salty 2 pretzel"][i % 5], 60)),
    null,
  );
  check(
    "stretched words and both apostrophes are one phrase, shown as you type it",
    [
      found(say((i) => ["that's so raven", "that’s sooo raven", "Thats so raven", "that's so raven"][i % 4])).word,
      found(say((i) => ["that's so raven", "that’s sooo raven", "Thats so raven", "that's so raven"][i % 4])).n,
    ],
    ["that's so raven", 40],
  );
  copy(
    "a shared picture hides it, unless every word is harmless",
    ["in my defense", "wait literally insane"].map(
      (x) => buildStory(wrap([...base, ...say(x)])).find((s) => s.id === "phrase").items[2].them,
    ),
  );
  check(
    "nothing strong enough is no slide, and it can be left out",
    [found(say(defense, 7)), wrap(base).phrase, wrap([...base, ...say(defense)], { pick: { phrase: "skip" } }).phrase],
    [null, null, null],
  );
}
// ---- people no joke is made about
{
  const mourned = [
    ...daily("Kit", 1, 150, 20, { h: 22 }),
    ...daily("Ana", 1, 355, 6),
    M("Ana", false, at(6, 3), "i'm so sorry for your loss"),
  ];
  const split = [
    ...daily("Sasha", 60, 150, 20, { h: 22 }),
    M("Sasha", false, at(5, 29), "i think we should break up"),
    ...daily("Ana", 1, 355, 6),
  ];
  for (const [what, list, name] of [
    ["a death", mourned, "Kit"],
    ["a breakup", split, "Sasha"],
  ]) {
    const w = wrap(list);
    check(
      `after ${what} nobody jokes about it`,
      [w.fell, w.talking, w.double].map((x) => x?.name === name),
      [false, false, false],
    );
  }
}
// ---- left on delivered
{
  const base = [...daily("Ana", 1, 60, 4), ...daily("Ben", 1, 60, 4), ...daily("Cy", 1, 60, 4)];
  const D = (chat, me, t, text, o = {}) => ({ ...M(chat, me, t, text), dl: true, ...o });
  const yours = [
    D("Ana", false, at(5, 1, 9), "are you coming?"),
    D("Ana", false, at(5, 2, 9), "hello??", { read: at(5, 12, 9) }),
    D("Ana", true, at(5, 12, 9, 7), "coming where"), // 10 days, from the text that has the time
    D("Ben", false, at(5, 1, 9), "want my desk?", { read: at(5, 1, 9, 5) }),
    D("Ben", true, at(5, 29, 9), "sorry no"), // 28 days, but opened at once
    D("Cy", false, at(5, 1, 9), "ok see you"),
    D("Cy", true, at(5, 30, 9), "all good"),
  ]; // nobody was waiting
  const w = wrap([...base, ...yours]);
  check(
    "you left them on delivered: until it was opened, not until the answer",
    [w.left.name, w.left.ms / 864e5, w.leftMe],
    ["Ana", 10, null],
  );
  copy("left: its copy", lines(w, "left"));
  const untimed = wrap([...base, D("Ana", false, at(5, 1, 9), "are you coming?"), D("Ana", true, at(5, 5, 9), "where")]);
  copy("without a time of opening it runs until the answer", [untimed.left.ms / 864e5, lines(untimed, "left")?.at(-1)]);
  const lately = [...daily("Ana", 300, 334, 4), ...daily("Ben", 1, 60, 4), ...daily("Cy", 340, 354, 4)];
  const theirs = (o = {}, more = [], only = () => true) =>
    wrap([...lately.filter(only), D("Ana", true, at(12, 1, 12), "did you get home?", o), ...more]);
  copy("they left you: still delivered counts until today", [theirs().leftMe.days, lines(theirs(), "leftMe")]);
  check(
    "not on a Mac that got its last text weeks ago: the answer can be on the iPhone",
    theirs({}, [], (m) => m.chat !== "Cy").leftMe,
    null,
  );
  check(
    "an answer or their read receipt ends it",
    [theirs({}, [D("Ana", false, at(12, 4, 12), "yes")]).leftMe.ms / 864e5, theirs({ read: at(12, 3, 12) }).leftMe.ms / 864e5],
    [3, 2],
  );
  check(
    "no claim for a text message, a reaction, a finished year, or family that is silent",
    [
      theirs({ dl: false }).leftMe,
      theirs({ re: [{ k: "like", me: false, who: "Ana" }] }).leftMe,
      computeWrap([...lately, D("Ana", true, at(12, 1, 12), "did you get home?")], { year: Y, now: new Date(Y + 1, 0, 9) })
        .leftMe,
      wrap([...daily("Mom", 1, 60, 4), D("Mom", true, at(5, 1), "are you home?")]).leftMe,
    ],
    [null, null, null, null],
  );
}
// ---- names, signs and dates that are easy to get wrong
{
  const base = daily("Ana", 1, 355, 6);
  const G = (me, who, t, text, o = {}) => ({ ...M("Crew", me, t, text, { group: true }), who, ...o });
  const crew = daily("Crew", 1, 100, 12, { group: true }).map((m, i) =>
    m.me ? m : { ...m, who: ["Ana Li", "Ben Oh", "Cy Fox"][i % 3] },
  );
  const hearts = ["Ana Li", "Ben Oh", "Cy Fox"].map((who) => ({ k: "heart", me: false, who }));
  const laughs = hearts.map((r) => ({ ...r, k: "haha" }));
  const said = (w, o) => JSON.stringify(buildStory(w, o)).toLowerCase();
  const all = (w) =>
    Object.fromEntries(
      Object.keys(w.candidates)
        .filter((id) => w[id])
        .map((id) => [id, w[id].id ?? "on"]),
    );
  check(
    "a sad text is never the best text, and never quoted",
    [
      wrap([...crew, G(true, "", at(6, 1), "my dad passed away this morning", { re: hearts })]).reacted,
      wrap([...crew, G(true, "", at(6, 1), "we lost grandma last night", { re: hearts })]).reacted,
    ],
    [null, null],
  );
  const kit = (o) => [
    ...daily("Kit", 290, 325, 20, { h: 22 }),
    M("Kit", false, at(11, 25), "are you coming friday?"),
    ...base,
    ...daily("Ben", 1, 40, 3),
    M("Ben", false, at(12, 1), "free later?"),
    ...daily("Cy", 1, 40, 3),
    M("Cy", false, at(12, 5), "still on?"),
    ...o,
  ];
  for (const [what, o] of [
    ["kit died last night", [M("Ana", true, at(11, 28), "kit died last night")]],
    ["rip kit", [M("Ana", false, at(11, 28), "omg no. rip kit")]],
  ])
    check(
      `"${what}": Kit is in no slide but the counts`,
      said(wrap(kit(o)), { pick: all(wrap(kit(o))) }).split('"kit"').length - 1 <= 1,
      true,
    );
  const chain = (chat, text) =>
    [...Array(121)].map((_, i) => M(chat, i % 2 === 0, at(5, 4, 22) + i * 90000, i === 60 ? text : "and then"));
  const sam = [
    ...daily("Sam", 290, 325, 20),
    M("Sam", true, at(12, 3), "i can’t do this anymore. it’s over"),
    M("Sam", false, at(12, 4), "can we please talk?"),
  ];
  check(
    "a hidden name does not come back as a possessive",
    said(
      wrap(
        [
          ...base,
          ...chain("Ana", "ok").slice(0, -1),
          M("Ana", false, at(5, 5, 1, 1), "theo's new gf is here"),
          ...daily("Theo", 1, 50, 4),
        ],
        { hide: ["Theo"] },
      ),
    ).includes("theo"),
    false,
  );
  const laugh = [...Array(200)].map((_, i) =>
    G(false, "Nina Sato", at(2, 1) + i * 3600000, "words", { re: i < 20 ? [{ k: "haha", me: false, who: "Ana Li" }] : [] }),
  );
  const nina = [...crew, ...laugh, ...base];
  const n0 = wrap(nina);
  const n1 = wrap(nina, { hide: ["who:Nina Sato"] });
  check(
    "somebody who is only in a group can be turned off",
    [
      n0.group.loved.label,
      n0.people.some((p) => p.id === "who:Nina Sato"),
      said(n1).includes("nina"),
      n1.people.find((p) => p.id === "who:Nina Sato").hidden,
    ],
    ["Nina", true, false, true],
  );
  const gone = wrap([
    ...crew,
    G(true, "", at(6, 1), "i fell in the pool"),
    ...["Ana Li", "Ben Oh", "Cy Fox"].flatMap((who, i) => [
      G(false, who, at(6, 1, 13), "Loved “i fell in the pool”"),
      ...(i ? [] : [G(false, who, at(6, 1, 14), "Removed a heart from “i fell in the pool”")]),
    ]),
  ]);
  check("a reaction taken back as text does not count", [gone.reacted?.best ?? null, gone.total], [null, crew.length + 1]);
  const longText = `i fell in the pool ${"and then the dog jumped in after me ".repeat(5)}`.trim();
  const l = wrap([
    ...crew,
    G(true, "", at(6, 1), longText, { re: [...laughs, { k: "heart", me: false, who: "Dee" }] }),
    G(true, "", at(6, 2), "ok see you at 6", { re: laughs }),
  ]);
  check(
    "a long best text is cut, not passed over",
    [l.reacted.best.n, l.reacted.best.quote.endsWith("…"), l.reacted.best.quote.length <= 90],
    [4, true, true],
  );
  const two = wrap([
    ...base,
    ...daily("Crew", 1, 100, 10, { id: "1", group: true }),
    ...daily("Crew", 101, 200, 10, { id: "2", group: true }),
    ...daily("Other", 1, 120, 10, { id: "3", group: true }),
  ]);
  check("one group in two rows of the database is one group", [two.group.name, two.group.mine], ["Crew", 1000]);
}
// ---- who answers a question, and who does not
{
  const james = daily("James Lee", 60, 140, 40, { h: 15 });
  const rest = [...daily("Ana", 1, 355, 6), ...daily("+1 647-555-0101", 100, 170, 30, { h: 15 })];
  const around = (text, me = false) =>
    wrap([...james, M("James Lee", false, at(12, 15), "hey"), ...rest, M("Ana", me, at(5, 28), text)]);
  check(
    'a funeral, a dead phone or a breakup of others takes nobody out of "who fell off", and a number is not the answer',
    [
      "my grandpa's funeral is on friday",
      "rip my grades",
      "my phone died",
      "did you hear they broke up",
      "i died when james said that",
      "james passed his exam",
    ].map((x) => around(x).fell.name),
    Array(6).fill("James Lee"),
  );
  const gone = wrap([...james, ...rest, M("Ana", false, at(5, 28), "james passed away last night")]);
  check(
    "words about James himself do, and he stays a choice",
    [
      gone.fell,
      gone.candidates.fell.map((x) => x.name),
      wrap([...james, ...rest, M("Ana", false, at(5, 28), "james passed away last night")], { pick: { fell: "James Lee" } }).fell
        .name,
    ],
    [null, ["James Lee", "+1 647-555-0101"], "James Lee"],
  );
  const jose = ["josé died last night", "rip josé", "José has passed away"].map(
    (text) =>
      wrap([...daily("José Diaz", 60, 140, 40, { h: 15 }), ...daily("Ana", 1, 355, 6), M("Ana", false, at(5, 28), text)]).fell,
  );
  check("a name with an accent is the same name in words of loss", jose, [null, null, null]);
  const two = wrap([
    ...daily("Ana", 1, 30, 10),
    ...daily("Ben", 1, 30, 3),
    ...daily("Cy", 1, 30, 3),
    ...daily("+1 647-555-0101", 1, 30, 9),
  ]).most;
  check('"more than the next two combined" counts a number too', [two.name, two.beats], ["Ana", 0]);
  const quiet = [...Array(8)].flatMap((_, k) => daily("Ana", 1 + k * 42, 3 + k * 42, 20));
  const all = wrap([
    ...daily("Ana", 1, 355, 2),
    ...daily("+1 647-555-0101", 1, 300, 30, { h: 2, theirs: "k", mine: "are you there?" }).filter((m, i) => i % 7),
  ]);
  check(
    "a number answers no who question",
    ["most", "double", "talking", "fell", "ours", "left", "leftMe"].filter((id) => /647/.test(w0(all[id]))),
    [],
  );
}
// ---- which slides are told
{
  const w = computeWrap(sampleMessages(2026), { year: 2026, now: sampleNow(new Date(2026, 11, 1)), stickers: sampleStickers });
  const ids = (o) => buildStory(w, o).map((s) => s.id);
  copy("a skipped slide is gone, also the first one", [
    ids({ skip: ["ours", "open"] }).slice(0, 3),
    buildStory(w, { skip: ["open"] })[0].items[0].service[0],
  ]);
  check(
    "the first question is always how much, whatever is left out",
    [[], ["sent"], ["sent", "most"]].map((skip) => {
      const s = buildStory(w, { pick: Object.fromEntries(skip.map((id) => [id, "skip"])), skip });
      return [s[0].items.length, s[1].id, s[1].items[0].me];
    }),
    Array(3).fill([2, "sent", "ok be honest, how much did i text this year?"]),
  );
  check(
    "who left out the first question in an older version loses no other one for it",
    buildStory(w, { pick: { sent: "skip" }, skip: ["sent"] }).length,
    ids().length,
  );
  copy("it begins with the people, and the phrase does not stand next to the word", [
    ids().slice(0, 4),
    Math.abs(ids().indexOf("phrase") - ids().indexOf("word")) > 2,
  ]);
}
// ---- arcs
{
  const w = wrap([
    ...daily("Ana", 1, 90, 30),
    ...daily("Ana", 91, 355, 6),
    ...daily("Theo", 91, 150, 40),
    ...daily("Crew", 151, 250, 50, { group: true }),
    ...daily("Ben", 251, 355, 45),
  ]);
  check(
    "arcs: cut on the day things changed",
    w.arcs.map((a) => [a.name, a.start.getMonth() + 1, a.start.getDate(), a.days]),
    [
      ["Ana", 1, 1, 90],
      ["Theo", 4, 1, 60],
      ["Crew", 5, 31, 100],
      ["Ben", 9, 8, 105],
    ],
  );
  check(
    "arcs cover the year once",
    w.arcs.reduce((a, x) => a + x.days, 0),
    355,
  );
  check("a flat year has no arcs", wrap([...daily("Ana", 1, 355, 10), ...daily("Ben", 1, 355, 10)]).arcs, []);
  const back = wrap([...daily("Ana", 1, 90, 30), ...daily("Ben", 91, 150, 40), ...daily("Theo", 151, 355, 80)]);
  copy("nobody is gone back to who was not there before", [back.most.name, lines(back, "arcs")?.at(-2).split("\n")[0]]);
  const twice = (mine) => {
    const w = wrap([...daily("Ana", 1, 60, 40, { mine }), ...daily("Ben", 61, 200, 40), ...daily("Ana", 201, 355, 60)]);
    return lines(w, "arcs")
      ?.slice(1, -1)
      .map((x) => x.split("\n")[0]);
  };
  const on = wrap([
    ...daily("Ana", 1, 30, 200),
    ...daily("Ana", 31, 160, 60),
    ...daily("Ben", 161, 355, 30),
    M("Ana", false, at(12, 19), "hey"),
  ]); // Ana still writes: no era of the one who was texted the most and then never again
  copy("a year of two people is two arcs, with no made-up cut", lines(on, "arcs"));
  copy("back to somebody only when a title has named them before", [twice("see you there"), twice("rent again")]);
  const word = wrap([
    ...daily("Ana", 1, 60, 20, { mine: "rent again" }),
    ...daily("Ana", 61, 355, 4),
    ...daily("Theo", 61, 150, 40),
    ...daily("Ben", 151, 355, 30),
  ]);
  copy("an arc is named after a word only you said then", [word.arcs[0].word, lines(word, "arcs")[1]]);
}
// ---- what you say back, and how you spell it
{
  /** 60 days: they ask, you answer with the next of `mine`. */
  const back = (mine, { wait = 5, re, who = ["Ana", "Ben"] } = {}) =>
    [...Array(120)].flatMap((_, i) => {
      const t = new Date(Y, 3, 1 + (i >> 1), 12 + (i % 2) * 3).getTime();
      const chat = who[i % who.length];
      const text = mine[i % mine.length];
      const ask = M(chat, false, t, "are we still on for it");
      if (re) ask.re = [{ k: re, me: true, who: "" }];
      return [ask, ...(text ? [M(chat, true, t + wait * 60000, text)] : [])];
    });
  const r = (...a) => wrap(back(...a)).reply;
  const short = (x) => x && [x.word, x.n];
  check("ok, Ok. and okay are one answer, k is another one", short(r(["ok", "Ok.", "okay", "k", "see you there then"])), [
    "ok",
    72,
  ]);
  {
    const l = [...Array(60)].flatMap((_, i) => [
      {
        ...M("Ana", false, at(5 + Math.floor(i / 28), 1 + (i % 28), 12, i), "hey"),
        ...(i % 2 ? { re: [{ k: "like", me: true, who: "" }] } : {}),
      },
      M("Ana", true, at(5 + Math.floor(i / 28), 1 + (i % 28), 13, i), i % 3 ? "\u{1F44D}" : "sure thing"),
    ]);
    const r = wrap(l).reply;
    check(
      "the go-to reply is typed: reactions are the other question, and an emoji is marked",
      [r.word, r.n, r.emoji, r.taps, wrap(l.filter((m) => !/\u{1F44D}/u.test(m.text))).reply.emoji],
      ["\u{1F44D}", 40, true, undefined, false],
    );
  }
  check(
    "only the whole text counts, and only as an answer",
    [
      r(["ok but where are we going to meet them later", "i would say ok to that one if they ask me again"]),
      r(["ok"], { wait: 60 * 13 }),
    ],
    [null, null],
  );
  check(
    "a code and a sad thing are never an answer, and no slide calls the second one the first",
    [r(["482913", "she died"]), r(["she died", "she died", "ok", "lol", "she died"]), short(r(["im dead", "im dead", "lol"]))],
    [null, null, ["im dead", 80]],
  );
  copy('the go-to reply: the word of the year said once more is told as "again"', [
    lines(
      wrap([
        ...back(["bet"], { who: ["Ana", "Ana", "Ben"] }),
        ...daily("Cleo", 1, 90, 6, { mine: "we can meet there on the next day" }),
      ]),
      "reply",
    ),
    lines(wrap(back(["ok"])), "reply"),
  ]);
  const spell = (n, wrong, right, o = {}) =>
    wrap(
      [...Array(400)].map((_, i) =>
        M(
          ["Ana", "Ben"][i % 2],
          i % 4 < 2,
          at(5, 1, 9) + i * 3600000,
          i % 4 < 2 ? `is it ${(i >> 2) % Math.round(100 / n) ? right : wrong} one over there` : (o.theirs ?? "it is"),
        ),
      ),
    ).typo;
  check(
    "a slip of the fingers, and the word it was",
    [spell(10, "teh", "the"), spell(10, "definately", "maybe")].map((x) => x && [x.word, x.meant, x.n]),
    [
      ["teh", "the", 20],
      ["definately", "definitely", 20],
    ],
  );
  check(
    "no typo: too few, the others write it too, a real word, a name or slang",
    [
      spell(2, "teh", "the"),
      spell(10, "teh", "the", { theirs: "teh best" }),
      spell(10, "form", "from"),
      spell(10, "gonna", "going"),
      spell(10, "nad", "and"),
      spell(50, "teh", "the"),
    ],
    [null, null, null, null, null, null],
  );
  check(
    "a stretched word, a short form and a joke with a star are no typos",
    [
      spell(10, "finallllly", "finally"),
      spell(10, "evry", "every"),
      wrap(
        [...Array(60)].flatMap((_, i) => [
          M("Ana", false, at(5, 1, 9) + i * 7200000, "where"),
          M("Ana", true, at(5, 1, 9) + i * 7200000 + 60000, "it is teh one"),
          M("Ana", true, at(5, 1, 9) + i * 7200000 + 65000, "*cries in broke"),
          M("Ana", true, at(5, 1, 9) + i * 7200000 + 66000, "*over"),
        ]),
      ).typo ?? null,
    ],
    [null, null, null],
  );
}
// ---- the kind of texter: one made-up person for every type, and what must not come out (the bars: docs/how-it-counts.md)
{
  /** 300 days of the same person: they write at `h`, the answer comes `wait` minutes later and is the next of `mine`. */
  const year = (mine, { h = 14, wait = 6, theirs = "one moment please", group, twice } = {}) =>
    [...Array(300)].flatMap((_, i) => {
      const t = new Date(Y, 0, 1 + i, h).getTime();
      const chat = group ? `Crew ${i % 3}` : ["Ana", "Ben", "Cleo"][i % 3];
      const say = (k) => mine[(i + k) % mine.length];
      return [
        M(chat, false, t, theirs, { group }),
        M(chat, true, t + wait * 60000, say(0), { group }),
        ...(twice ? [M(chat, true, t + (wait + twice) * 60000, say(1), { group })] : []),
      ];
    });
  const seven = "i think we should go there with them";
  const type = (...a) => wrap(year(...a)).type?.name;
  const told = (...a) => lines(wrap(year(...a)), "type");
  copy(
    "answers after an hour and three words: the ghost",
    told(["not today sorry", "sorry just saw this", "maybe next week"], { wait: 60 }),
  );
  copy("ugh: annoyed, and it swears only at somebody who swears", [
    told(["ugh why is he like this today again", seven, seven, "bruh they did it again to me now"]),
    type(["ugh what the fuck is this thing now", seven, seven, seven]),
  ]);
  copy(
    "exclamation marks and love: sunshine",
    told(["yay i am so happy for you two!!", "we love that idea so much over here!", seven]),
  );
  copy(
    "dates and times: the calendar invite",
    told(["works for me and i will be there", "what time do you want to do it", seven, seven, seven]),
  );
  copy("long texts: a professional yapper", told([`${seven} because the last time we went ${seven}`]));
  copy(
    "asks and is not asked: the unpaid therapist",
    told(["how did it go with your sister yesterday?", seven], { theirs: "it was fine" }),
  );
  copy("groups: the group chat mayor", told([seven], { group: true }));
  copy("answers in half a minute: chronically online", told([seven], { wait: 0.5 }));
  copy("writes again before the answer: zero chill", told([seven], { twice: 20 }));
  copy("after midnight: awake for no reason", told([seven], { h: 1 }));
  copy("nothing stands out: normal, or basic with everybody's emoji and word", [
    told([seven]),
    told([seven, `lol ${seven} \u{1F62D}`]),
  ]);
  {
    const gone = wrap([
      ...year([seven]),
      ...daily("Mom", 1, 60, 6),
      ...daily("Aunt Jo", 1, 20, 4),
      M("Aunt Jo", false, at(3, 3), "sorry for your loss, your mom was the best"),
      M("Aunt Jo", true, at(3, 3, 13), "thank you"),
      ...[...Array(90)].map((_, i) => M("Mom", true, at(3, 4) + i * 3600000 * 5, "i miss you")),
    ]);
    check(
      "texts to somebody who died are not zero chill, and nobody is told to show them the card",
      [gone.type?.id === "chill", /Mom/.test(lines(gone, "recap")[0])],
      [false, false],
    );
    const last = (list, o) => lines(wrap(list, o), "recap", o)[1];
    const to = (id) => /send it to (?!someone)/.test(id);
    copy("the last line names only somebody who is still there, and has a name", [
      to(last(daily("Ana", 1, 354, 6))),
      to(last([...daily("Ana", 1, 300, 6), ...daily("Zed", 1, 354, 2)])),
      to(last(daily("+1 416-555-0199", 1, 354, 6))),
      to(
        last([...daily("Sam", 1, 220, 6), M("Sam", false, at(8, 9), "i think we should break up"), ...daily("Sam", 353, 354, 2)]),
      ),
      to(last(daily("Ana", 1, 354, 6), { skip: ["most"] })),
    ]);
  }
  {
    const off = wrap(
      [...year(["love you babe"]).filter((m) => m.chat === "Ana"), ...year([seven]).filter((m) => m.chat !== "Ana")],
      { hide: ["Ana"] },
    );
    check("an answer that only somebody hidden gets is not told", off.reply?.word === "love you babe", false);
  }
  check(
    "no type from a few texts, and none when it is left out",
    [wrap(daily("Ana", 1, 30, 6)).type, wrap(year([seven]), { pick: { type: "skip" } }).type],
    [null, null],
  );
}
// ---- the rank: an estimate, so what is checked is that it is fair, kind and never absurd (the numbers behind it:
// docs/how-it-counts.md)
{
  const year = (sent, age, days = 365) => rankOf({ sent, days }, age);
  const sizes = [1, 50, 400, 1500, 4000, 9000, 20000, 50000, 120000, 900000];
  const ages = [null, 13, 16, 19, 22, 28, 33, 41, 52, 66, 90];
  check(
    "more texts never give a worse rank, at any age",
    ages.every((age) => sizes.every((n, i) => !i || year(n, age).share <= year(sizes[i - 1], age).share)),
    true,
  );
  check(
    "half of the people are below the middle",
    ages.map((age) => year(year(1, age).middle * 365, age).share.toFixed(2)).filter((x) => x !== "0.50"),
    [],
  );
  check(
    "a year older is never a jump: the same texts move by less than 4 of 100",
    Math.max(...[...Array(70)].map((_, i) => Math.abs(year(9000, 14 + i).share - year(9000, 15 + i).share))) < 0.06,
    true,
  );
  check("half a year of the same texting is the same rank", year(3000, 28, 100).share, year(6000, 28, 200).share);
  check(
    "the rank in one line",
    [year(23897, 22).text, year(23897).text, year(300, 28).text, year(200).text],
    [
      "top 9% texter for age 22",
      "top 1% texter worldwide",
      "harder to reach than 99% of 28-year-olds",
      "harder to reach than 77% of the world",
    ],
  );
  const said = ages.flatMap((a) => sizes.map((n) => year(n, a)));
  check(
    "never top 0%, never harder than 100%, never a rank in the lower half",
    [
      Math.min(...said.map((r) => r.n)) >= 1,
      Math.max(...said.map((r) => r.n)) <= 99,
      said.every((r) => r.hard === /^harder/.test(r.text) && (r.hard || r.n <= 50)),
    ],
    [true, true, true],
  );
  check("an age nobody has makes no claim", [year(9000, 9).age, year(9000, 400).age, year(9000, null).age], [null, null, null]);
  const on = (y, m, d) => new Date(y, m - 1, d).getTime();
  const now = on(2026, 12, 22);
  check(
    "the age changes on the birthday",
    [ageOf(on(2001, 12, 23), now), ageOf(on(2001, 12, 22), now), ageOf(on(2004, 2, 29), now)],
    [24, 25, 22],
  );
  const many = daily("Ana", 1, 200, 60);
  const ids = (x) => buildStory(x).map((s) => s.id);
  check("the rank stands right before the card", ids(wrap(many)).slice(-3), ["rank", "type", "recap"]);
  copy("what the slide says", [
    lines(wrap(many, { age: 22 }), "rank")?.slice(0, 4),
    lines(wrap(daily("Ana", 1, 200, 2)), "rank")?.slice(0, 3),
  ]);
  check("left out: no slide, and nothing on the card", wrap(many, { pick: { rank: "skip" } }).rank, null);
  check(
    "no rank from a few texts or a few days",
    [wrap(daily("Ana", 1, 20, 4)).rank, wrap(daily("Ana", 340, 345, 200)).rank],
    [null, null],
  );
  const raw = (born) =>
    yearBytes({ year: Y, born, owner: "", earlier: true, chats: [{ id: "a", name: "Ana", handle: "", group: false }] }, many);
  const grown = new Date(new Date().getFullYear() - 30, 0, 1).getTime();
  check(
    "a birthday in the reader's own card gives the age, without one it is the world",
    [answer({ raw: raw(grown) }).wrap.rank.age, answer({ raw: raw(null) }).wrap.rank.age],
    [30, null],
  );
}
// ---- which year, and when it starts
{
  const on = (y, m, d) => new Date(y, m - 1, d, 12);
  const many = (y, n) => [...Array(n)].map((_, i) => ({ t: new Date(y, 5, 1).getTime() + i }));
  check(
    "november and december tell this year, any other month the finished one",
    [on(2026, 11, 1), on(2026, 12, 31), on(2027, 1, 1), on(2027, 10, 31)].map(seasonYear),
    [2026, 2026, 2026, 2026],
  );
  check(
    "in january the finished year wins over a busier old one",
    pickYear([...many(2020, 900), ...many(2026, 300), ...many(2027, 60)], on(2027, 1, 3)),
    2026,
  );
  check(
    "with nothing in it, the newest year with enough in it",
    pickYear([...many(2019, 900), ...many(2023, 300)], on(2026, 12, 3)),
    2023,
  );
  const late = computeWrap(daily("Ana", 1, 355, 10), { year: Y, now: on(2027, 1, 3) });
  check("a finished year is asked about by its number", lines(late, "sent")[0], "ok be honest, how much did i text in 2026?");
  const phone = daily("Ana", 244, 355, 40);
  check(
    "a history that starts in september is not a quiet spring",
    [wrap(phone).days, wrap(phone).perDay, wrap(phone, { earlier: true }).days],
    [112, 20, 355],
  );
}
// ---- somebody turned off
{
  const list = [
    ...daily("Theo Varga", 1, 200, 10, { mine: "theo theo" }),
    ...daily("Ana", 1, 355, 6, { mine: "pizza theo?" }),
    ...daily("Theo, Ana", 1, 355, 4, { id: "9", group: true }),
    ...daily("Theo's bday", 1, 355, 2, { id: "10", group: true }),
    M("Ana", false, at(3, 3), "is theo coming?"),
    M("Ana", true, at(3, 9), "no"),
  ];
  const w = wrap(list, { hide: ["Theo Varga"] });
  check(
    "somebody turned off is in no name, word, group or quote",
    JSON.stringify(buildStory(w)).toLowerCase().includes("theo"),
    false,
  );
  check("totals do not move when somebody is turned off", [w.sent, w.received], [wrap(list).sent, wrap(list).received]);
}
// ---- what sharing hides
{
  const w = wrap([...daily("Theo", 1, 100, 10, { mine: "prozac" }), ...daily("Ana", 1, 200, 6, { mine: "zucchini" })]);
  const seen = buildStory(w)
    .flatMap((s) => s.items)
    .flatMap((i) => [i.me ?? i.them ?? []].flat())
    .map((x) => (typeof x === "string" ? x : (x.b ?? "")))
    .join(" ")
    .toLowerCase();
  check(
    "a word that could say something is hidden with the names",
    [w.word.word, /theo|prozac|ana|zucchini/.test(seen)],
    ["zucchini", false],
  );
  check(
    "a name is no word: it can be the ex of the year",
    wrap([...daily("Theo", 1, 100, 10, { mine: "burrito" }), ...daily("Ana", 1, 200, 12, { mine: "theo" })]).word.word,
    "burrito",
  );
  const named = (w) => buildStory(w).find((s) => s.id === "word").items[1].them;
  copy("so is a name of two letters, and a name only a group knows", [
    named(wrap([...daily("Ty", 1, 100, 10, { mine: "ty" })])),
    named(
      wrap([...daily("Crew", 1, 100, 10, { group: true, mine: "rain" }).map((m) => (m.me ? m : { ...m, who: "Rain Lopez" }))]),
    ),
  ]);
  copy(
    "a word that is also somebody's name is hidden",
    buildStory(wrap([...daily("Summer Lee", 1, 100, 10, { mine: "summer" })])).find((s) => s.id === "word").items[1].them,
  );
  copy(
    "a word everybody uses is not",
    buildStory(wrap([...daily("Theo", 1, 100, 10, { mine: "lol" })])).find((s) => s.id === "word").items[1].them,
  );
}
// ---- thin, odd and empty years
{
  const thin = wrap([
    ...[...Array(300)].map((_, i) => M("73822", false, at(1, 1, 8) + i * 864e5, "daily deal")),
    ...[...Array(40)].map((_, i) => M("Ana", i % 2 === 0, at(12, 1, 21, i), "see you")),
  ]);
  copy("robots do not set your streak or what you got back", [thin.received, thin.streak.name, lines(thin, "sent")?.at(-1)]);
  const mute = wrap([...Array(60)].map((_, i) => M("Ana", false, at(5, 1) + i * 864e5, "hello?")));
  copy("a year with nothing sent claims no rate", lines(mute, "sent")?.slice(0));
  const nobody = wrap([
    ...daily("Ana", 1, 355, 4),
    ...daily("", 100, 200, 60, { id: "77", group: true }),
    ...daily("Ben", 201, 355, 40),
  ]);
  check("a group nobody is left in is a group chat", nobody.topChats.find((c) => c.group).label, "a group chat");
  const one = wrap([M("Ana", true, at(12, 1), "hi"), M("Ana", false, at(12, 1, 13), "hey")]);
  copy(
    "two messages still make a short story",
    buildStory(one)
      .map((s) => s.id)
      .filter((id) => id !== "streak"),
  );
  const none = wrap([]);
  check("no messages, no crash", none.total, 0);
  const groups = wrap(daily("Crew", 1, 100, 20, { group: true }));
  check("only groups: no slide claims a person", [groups.most, groups.talking, groups.fell], [undefined, null, null]);
  check("only groups still plays", buildStory(groups).length >= 4, true);
  const odd = wrap([
    M("", true, at(1, 1), ""),
    M(null, false, at(1, 2), null),
    M("🎿🎿", true, at(1, 3), "🎿"),
    M("Ana", true, NaN, "x"),
    M("مريم", false, at(1, 4), "مرحبا"),
    ...daily("مريم", 5, 60, 6),
  ]);
  check("odd rows are survived", [odd.most.name, buildStory(odd).length >= 4], ["مريم", true]);
  const plainIds = buildStory(
    computeWrap(
      daily("Ana", 1, 200, 10).map(({ text, ...m }) => m),
      { year: Y, now: NOW },
    ),
  ).map((s) => s.id);
  check(
    "texts without words skip the slides that need it",
    plainIds.some((id) => ["word", "dry", "ours"].includes(id)),
    false,
  );
}
// ---- the phrase of all your chats. Wrong when: it lives in one chat or two, it is said a few times, a short year has
// none, or the chats are miscounted
{
  const base = (days) => ["Ana", "Ben", "Cy"].flatMap((c) => daily(c, 1, days, 4));
  const end = ["i was asleep", "it was him", "the dog did it", "that was not me"];
  const say = (n, to = ["Ana", "Ben", "Cy"], step = 2) =>
    [...Array(n)].map((_, i) => M(to[i % to.length], true, at(2, 1, 9) + i * step * 864e5, `in my defense ${end[i % 4]}`));
  const said = (days, ...a) => {
    const p = wrap([...base(days), ...say(...a)]).phrase;
    return p && [p.word, p.n, p.chats];
  };
  check("phrase: eight times are enough, seven are not", [said(200, 8), said(200, 7)], [["in my defense", 8, 3], null]);
  check("phrase: five in two months, four are not", [said(60, 5), said(60, 4)], [["in my defense", 5, 3], null]);
  check(
    "phrase: three chats, and none of them with more than 60 percent of it",
    [
      said(200, 40, ["Ana", "Ben"]),
      said(200, 40, ["Ana", "Ana", "Ana", "Ben", "Cy"]),
      said(200, 40, ["Ana", "Ana", "Ana", "Ana", "Ben", "Cy"]),
    ],
    [null, ["in my defense", 40, 3], null],
  );
  check("phrase: a week is no habit, however many chats", said(200, 12, ["Ana", "Ben", "Cy"], 0.6), null);
  const all = [
    ...base(200),
    ...daily("Dee", 1, 20, 4),
    ...daily("Crew", 1, 20, 4, { group: true }),
    ...say(40, ["Ana", "Ben", "Cy", "Dee"]),
    { ...M("Crew", true, at(6, 1), "in my defense it was dark", { group: true }) },
  ];
  check(
    "phrase: a group is a chat, and so is somebody turned off",
    [wrap(all).phrase.chats, wrap(all, { hide: ["Dee"] }).phrase.chats],
    [5, 5],
  );
}
// ---- the numbers of the dialogue. How each one can be wrong stands above its checks
{
  const says = (name, from, back, o = {}) =>
    [...Array(from + back)].map((_, i) => M(name, i < from, at(3, 1) + i * 60000, "ok then", o));
  const number = "+1 416-555-0199";
  const crew = (n = 4, o = {}) => daily("Crew", 1, 100, n, { group: true, ...o });
  const died = (name) => [M("Zoe", false, at(12, 1), `${name} died last night`)];
  const over = (name) => [M(name, false, at(3, 2), "i think we should break up")];

  // beats: only yours counted; "the next two" is one; "all" while a group, a number or somebody turned off has the rest;
  // true only in the order of the list; nobody else at all; as many is not more.
  const beats = (list, o) => wrap(list.flat(), o).most.beats;
  const ana = says("Ana", 50, 250);
  const ben = says("Ben", 40, 60);
  const cy = says("Cy", 40, 110);
  check(
    'beats: both ways, and "all" only when groups have not more either',
    [beats([ana, ben, cy]), beats([ana, ben, cy, crew()])],
    ["all", 2],
  );
  check(
    "beats: as many is not more, one is not two, and nobody else is nobody",
    [beats([says("Ana", 150, 150), says("Ben", 75, 75), says("Cy", 75, 75)]), beats([ana, ben, crew()]), beats([ana])],
    [0, 0, 0],
  );
  check(
    "beats: ten at most",
    beats([says("Ana", 200, 200), crew(6), ...[..."abcdefghijkl"].map((x) => says(`${x}${x}${x}`, 10, 10))]),
    10,
  );
  check(
    "beats: true in any order, also by all texts",
    (({ most }) => [most.name, most.list.map((x) => x.name), most.beats])(
      wrap([...says("Ana", 300, 300), ...says("Ben", 200, 10), ...says("Cy", 150, 10), ...says("Dee", 100, 300), ...crew()]),
    ),
    ["Ana", ["Ben", "Cy", "Dee"], 0],
  );
  check(
    "beats: a number and somebody turned off are somebody",
    [
      beats([says("Ana", 150, 150), says("Ben", 50, 50), says(number, 100, 110)]),
      beats([says("Ana", 150, 150), says("Ben", 50, 50), says("Zed", 120, 120)], { hide: ["Zed"] }),
    ],
    [0, 0],
  );

  // reacts: theirs or those on your own texts counted; another emoji in the list, or missing in the sum; six kinds; groups
  // forgotten; "the most" by a hair, by the second one, or of somebody who may not be named.
  const re = (k, me = true, who = "") => ({ k, me, who });
  const liked = (name, n, k = "heart", chat) =>
    [...Array(n)].map((_, i) => ({
      ...M(chat ?? name, false, at(4, 1) + i * 3600000, "look at this", { group: !!chat }),
      who: name,
      re: [re(k)],
    }));
  const base = ["Ana", "Ben", "Cy"].flatMap((c) => daily(c, 1, 60, 4));
  const reacts = (list, o) => wrap([...base, ...list.flat()], o).reacts;
  const who = (...a) => {
    const r = reacts(...a);
    return r && [r.n, r.who?.name ?? null, r.who?.n ?? null];
  };
  const mine = [...Array(30)].map((_, i) => ({
    ...M("Ana", true, at(5, 1) + i * 3600000, "look"),
    re: [i % 2 ? re("heart") : re("heart", false, "Ana")],
  }));
  check(
    "reacts: yours on the texts of others, without the emoji that no badge shows",
    (({ n, top, who }) => [n, top, who.name, who.n])(
      reacts([liked("Ana", 18, "haha"), liked("Ben", 4, "like"), liked("Ben", 3, "other"), mine]),
    ),
    [
      22,
      [
        { kind: "haha", n: 18 },
        { kind: "like", n: 4 },
      ],
      "Ana",
      18,
    ],
  );
  check(
    "reacts: five kinds at most, the most used first",
    reacts(["bang", "heart", "like", "what", "haha", "dislike"].map((k, i) => liked("Ana", 5 + i, k))).top.map((x) => x.kind),
    ["dislike", "haha", "what", "like", "heart"],
  );
  check(
    "reacts: from twenty on, and not when most of them are other emoji",
    [
      reacts([liked("Ana", 19)]),
      who([liked("Ana", 20)]),
      reacts([liked("Ana", 40, "other")]),
      reacts([liked("Ana", 24), liked("Ben", 25, "other")]),
    ],
    [null, [20, "Ana", 20], null, null],
  );
  check(
    "reacts: who gets the most needs 15, and a fifth more than the next",
    [
      who([liked("Ana", 18), liked("Ben", 15)]),
      who([liked("Ana", 17), liked("Ben", 15)]),
      who([liked("Ana", 14), liked("Ben", 6)]),
    ],
    [
      [33, "Ana", 18],
      [32, null, null],
      [20, null, null],
    ],
  );
  check(
    "reacts: the texts in groups are hers too, and somebody only in a group can be the one",
    [
      who([crew(), liked("Ana", 10), liked("Ana", 10, "haha", "Crew"), liked("Ben", 12)]),
      who([crew(), liked("Nina Sato", 30, "haha", "Crew")]),
      who([crew(), liked("Nina Sato", 30, "haha", "Crew"), liked("Ana", 20)], { hide: ["who:Nina Sato"] }),
    ],
    [
      [32, "Ana", 20],
      [30, "Nina Sato", 30],
      [50, null, null],
    ],
  );
  check(
    "reacts: two people with one name are not told apart in a group",
    who([
      crew(),
      daily("Alex", 1, 60, 4, { id: "p1" }),
      daily("Alex", 1, 60, 4, { id: "p2", h: 18 }),
      liked("Alex", 30, "heart", "Crew"),
    ]),
    [30, null, null],
  );
  check(
    "reacts: the first one is turned off, a number, dead or an ex: then nobody, never the second one",
    [
      who([liked("Ana", 30), liked("Ben", 20)], { hide: ["Ana"] }),
      who([daily(number, 1, 60, 4), liked(number, 30), liked("Ben", 20)]),
      who([daily("Kit", 300, 330, 4), liked("Kit", 30), died("kit"), daily("Zoe", 1, 354, 2), liked("Ben", 20)]),
      who([over("Ana"), liked("Ana", 30), liked("Ben", 20)]),
    ],
    Array(4).fill([50, null, null]),
  );
  const sms = [...Array(20)].flatMap((_, i) => [
    M("Ana", false, at(5, 1) + i * 864e5, `look ${String(i).padStart(2, "0")}`),
    M("Ana", true, at(5, 1) + i * 864e5 + 60000, `Loved “look ${String(i).padStart(2, "0")}”`),
  ]);
  check(
    "reacts: sent as text they count too, taken back they do not",
    [who([sms]), reacts([sms, M("Ana", true, at(6, 1), "Removed a heart from “look 03”")])],
    [[20, "Ana", 20], null],
  );

  // group: a small group with a name before the real one; loved by the rate and not in all, by a tie, by a few, by your
  // own reactions, or somebody who may not be named.
  const two = (a, b, name = "Sam, Priya, Leo +2") =>
    wrap([...daily(name, 1, 100, a, { group: true }), ...daily("Book club", 1, 100, b, { group: true })]).group.name;
  check(
    "group: one with a name first, from a third of the largest on, and a larger one with a name stays",
    [two(12, 4), two(14, 4), two(14, 10, "Big plans")],
    ["Book club", "Sam, Priya, Leo +2", "Big plans"],
  );
  const G = (from, n, k, d) =>
    [...Array(n)].map((_, i) => ({
      ...M("Crew", !from, at(2, 1) + d + i * 3600000, "words", { group: true }),
      who: from,
      ...(i < k ? { re: [re("haha", false, "Yara"), re("heart", !from, from)] } : {}),
    }));
  const loved = (list, o) => wrap(list.flat(), o).group?.loved ?? null;
  check(
    "loved: the most in all and not for each text, you too, your own on yourself are none",
    [
      loved([G("Ana Li", 100, 20, 0), G("Ben Oh", 400, 30, 1), G("", 100, 12, 2)]),
      loved([G("Ana Li", 100, 20, 0), G("Ben Oh", 200, 12, 1), G("", 600, 25, 2)]),
    ],
    [
      { label: "Ben", n: 30, every: 13, kind: "haha" },
      { me: true, n: 25, every: 24, kind: "haha" },
    ],
  );
  check(
    "loved: ten at least, no tie",
    [
      loved([G("Ana Li", 100, 10, 0), G("", 100, 1, 2)]),
      loved([G("Ana Li", 100, 9, 0), G("", 100, 1, 2)]),
      loved([G("Ana Li", 100, 20, 0), G("Ben Oh", 100, 20, 1), G("", 100, 1, 2)]),
    ],
    [{ label: "Ana", n: 10, every: 10, kind: "haha" }, null, null],
  );
  const kit = [G("Kit", 100, 30, 0), G("Ben Oh", 100, 20, 1), G("", 100, 1, 2)];
  check(
    "loved: turned off, a number or dead: then nobody, never the second one",
    [
      loved(kit, { hide: ["who:Kit"] }),
      loved([daily("Ana", 1, 30, 4), G(number, 100, 30, 0), G("Ben Oh", 100, 20, 1), G("", 100, 1, 2)]),
      loved([...kit, daily("Kit", 300, 330, 4), daily("Zoe", 1, 354, 2), died("kit")]),
    ],
    [null, null, null],
  );

  const own = (n, h, m = 0) =>
    [...Array(n)].map((_, i) => M("Ana", true, at(1 + (i % 11), 1 + (i % 27), h, m, Math.floor(i / 297)), "hey"));

  // emoji.who: theirs counted; a text with two of them counted once; the emoji of a group given to somebody; a hair; the
  // second one.
  const cry = (name, n, o = {}) =>
    [...Array(n)].map((_, i) => M(name, !o.them, at(5, 1) + i * 7200000, `no ${"\u{1F62D}".repeat(o.x ?? 1)}`, o));
  const to = (list, o) =>
    (({ emoji }) => [emoji.n, emoji.who?.name ?? null, emoji.who?.n ?? null])(
      wrap([...base, ...list.flat(), M("Ana", false, at(5, 9), "ok")], o),
    );
  check(
    "emoji: who gets it the most, each one of yours counted, a group is nobody",
    [
      to([cry("Ana", 10, { x: 2 }), cry("Ben", 16)]),
      to([cry("Ana", 20), cry("Ben", 17)]),
      to([cry("Ana", 14)]),
      to([cry("Ana", 20), cry("Ben", 90, { them: true }), crew(), cry("Crew", 50, { group: true })]),
    ],
    [
      [36, "Ana", 20],
      [37, null, null],
      [14, null, null],
      [70, "Ana", 20],
    ],
  );
  check(
    "emoji: turned off or an ex: then nobody, and the sum stays",
    [to([cry("Ana", 30), cry("Ben", 20)], { hide: ["Ana"] }), to([over("Ana"), cry("Ana", 30), cry("Ben", 20)])],
    [
      [50, null, null],
      [50, null, null],
    ],
  );

  // slow: other limits than quick; twice as long said as if it were much; one answer against one; the same person;
  // somebody ill, dead or gone; the second one when the first may not be named.
  const wait = (name, s, n = 20, h = 12) =>
    [...Array(n)].flatMap((_, i) => {
      const t = at(5, 1 + i, h);
      return [M(name, false, t, "hey"), M(name, true, t + s * 1000, "yo")];
    });
  const slow = (list, o) => {
    const x = wrap([...base, ...list.flat()], o).slow;
    return x && [x.name, x.ms / 1000];
  };
  check(
    "slow: three times the median of the others, as many answers as for the quickest",
    [
      slow([wait("Ana", 400), wait("Ben", 1200)]),
      slow([wait("Ana", 401), wait("Ben", 1200)]),
      slow([wait("Ana", 40), wait("Ben", 1200, 14)]),
      slow([wait("Ana", 40, 14), wait("Ben", 1200)]),
    ],
    [["Ben", 1200], null, null, null],
  );
  check(
    "slow: not at night, an answer after four hours counts, nobody without others, never the quickest",
    [
      slow([wait("Ana", 40), wait("Ben", 1200, 20, 23)]),
      slow([wait("Ana", 40), wait("Ben", 4 * 3600)]),
      slow([wait("Ben", 1200)]),
      (({ quick, slow }) => [quick.name, slow.name])(wrap([...base, ...wait("Ana", 40), ...wait("Ben", 1200)])),
    ],
    [null, ["Ben", 14400], null, ["Ana", "Ben"]],
  );
  const sorry = (chat, text) => slow([wait("Ana", 40), wait("Cy", 300), wait("Ben", 1200), M(chat, false, at(2, 2), text)]);
  check(
    "slow: nobody with a death, an illness or a breakup around them, in their chat or in another one",
    [
      sorry("Ben", "i'm still at the hospital"),
      sorry("Ben", "my grandpa passed away"),
      sorry("Ben", "i think we should break up"),
      sorry("Ana", "ben starts chemo on monday"),
      sorry("Ana", "my phone died"),
    ],
    [null, null, null, null, ["Ben", 1200]],
  );
  check(
    "slow: turned off or a number: then nobody, never the second one",
    [
      slow([wait("Ana", 40), wait("Cy", 300)]),
      slow([wait("Ana", 40), wait("Cy", 300), wait("Ben", 1200)], { hide: ["Ben"] }),
      slow([daily(number, 1, 60, 4), wait("Ana", 40), wait("Cy", 300), wait(number, 1200)]),
    ],
    [["Cy", 300], null, null],
  );

  // the odd years
  const news = (w) => [w.most?.beats ?? null, w.reacts, w.group?.loved ?? null, w.phrase ?? null, w.emoji?.who ?? null, w.slow];
  check("a thin year and an empty one say none of it", [wrap([...says("Ana", 5, 5), ...says("Ben", 4, 4)]), wrap([])].map(news), [
    ["all", ...Array(5).fill(null)],
    Array(6).fill(null),
  ]);
  check(
    "only groups: no person but the members",
    (({ most, reacts, group, emoji, slow }) => [most, reacts.who.label, group.loved.label, emoji.who, slow])(
      wrap([...crew(8, { h: 20 }), ...liked("Nina Sato", 30, "haha", "Crew"), ...cry("Crew", 40, { group: true })]),
    ),
    [null, "Nina", "Nina", null, null],
  );
  check(
    "no names at all: a number is the answer, as for every other slide",
    (({ most, reacts, slow }) => [most.beats, reacts.who.name, slow.name])(
      wrap([
        ...daily("+1 416-555-0101", 1, 60, 20),
        ...daily("+1 416-555-0102", 1, 60, 4),
        ...daily("+1 416-555-0103", 1, 60, 4),
        ...liked("+1 416-555-0101", 30),
        ...wait("+1 416-555-0101", 40),
        ...wait("+1 416-555-0102", 1200),
      ]),
    ),
    ["all", "+1 416-555-0101", "+1 416-555-0102"],
  );
  const rich = [
    ...base,
    ...daily("Zed", 1, 200, 20),
    M("Zed", false, at(12, 20), "hey"),
    ...liked("Zed", 60),
    ...liked("Ana", 20),
    ...cry("Zed", 40),
    ...wait("Zed", 2400),
    ...wait("Ana", 40),
    ...own(30, 1),
    ...crew(),
    ...G("Zed", 100, 40, 0),
    ...G("Ben", 100, 20, 1),
  ];
  const sums = (w) => [w.reacts.n, w.reacts.top, w.emoji.n, w.group.top.map((x) => x.n)];
  const all = wrap(rich);
  const off = wrap(rich, { hide: ["Zed"] });
  check(
    "somebody turned off moves no sum and is named in none of them",
    [
      JSON.stringify(sums(all)) === JSON.stringify(sums(off)),
      [all.reacts.who.name, all.slow.name, all.emoji.who.name, all.group.loved.label],
      /Zed/.test(JSON.stringify([off.most, off.reacts, off.group, off.phrase, off.emoji, off.slow])),
      off.reacts.who,
      off.slow,
      off.emoji.who,
      off.group.loved,
    ],
    [true, ["Zed", "Zed", "Zed", "Zed"], false, null, null, null, null],
  );
  check(
    "each of the new ones can be left out",
    (({ reacts, slow }) => [reacts, slow])(wrap(rich, { pick: { reacts: "skip", slow: "skip" } })),
    [null, null],
  );
}
// ---- whoever opens it: family and laughter in other languages
{
  const near = (name) => {
    const w = wrap([...daily(name, 1, 200, 20, { h: 21 }), ...daily("Ana", 1, 354, 4)]);
    return [w.fell, w.most.family];
  };
  check(
    "a mother is a mother in other languages: never who fell off",
    ["Maman", "Mutti", "Mamãe", "ماما", "أمي", "Мама", "老妈", "Belle-mère", "Lola"].map((n) => near(n).join()),
    [...Array(7).fill(",true"), ",false", ",false"],
  );
  check(
    "laughing is a word and not one letter, however long",
    ["هههههه", "هاهاها", "חחחח", "خخخخ", "mdrrr", "ptdrr", "xDDD", "hihihi", "χαχαχα"].map((x) => wordsIn(x)[0]),
    ["ههه", "ههه", "חחח", "خخخ", "mdr", "ptdr", "xd", "hihi", "χαχα"],
  );
  const ar = wrap(
    [...Array(40)].flatMap((_, k) => [
      M("سارة", false, at(3, 1 + (k % 28), 12, k), "وينك"),
      M("سارة", true, at(3, 1 + (k % 28), 13, k), k % 4 ? "ههههههه" : "انا بالبيت"),
    ]),
  );
  check("an Arabic laugh is the answer said the most, whole", ar.reply?.word, "ههه");
}
// ---- nothing private is quoted, and nothing rude is anybody's word
// All of these texts are made up. They are about death, abuse, sex and money, because the story has to stay away from them.
{
  const mine = (x, n = 40, chat = "Ana") => [...Array(n)].map((_, i) => M(chat, true, at(2, 1 + (i % 28), 14, i), x));
  const both = (x) => [
    ...mine(x),
    ...[...Array(20)].map((_, i) => M("Ana", false, at(3, 1 + (i % 28), 14, i), x)),
    ...mine(x, 12),
  ];
  const base = [...daily("Ana", 1, 200, 4), ...daily("Ben", 1, 200, 4), ...mine("banana", 9, "Ben")];
  const bad = [
    "password",
    "contraseña",
    "mot de passe",
    "密码",
    "nudes",
    "horny",
    "bitch",
    "nigga",
    "puta",
    "putain",
    "merde",
    "сука",
    "شرموطة",
    "씨발",
    "weed",
    "depressed",
    "dead",
    "money",
    "my ex",
    "ugly",
    "hospital",
    "daddy",
  ];
  check(
    "a private or rude word is never the word of the year, a word of two people, or what you always answer",
    bad.filter((x) => {
      const w = wrap([...base, ...both(x)]);
      return [w.word?.word, ...(w.word?.next ?? []).map((y) => y.word), w.ours?.word, w.reply?.word].some(
        (y) => y && wordsIn(x).slice(-1)[0] === y,
      );
    }),
    [],
  );
  const run = (...texts) =>
    wrap([
      ...daily("Leo", 40, 50, 6),
      ...texts.map((x, i) => M("Leo", true, at(12, 9, 8) + i * 1200000, x)),
      M("Leo", false, at(12, 10), "hi"),
    ]);
  check(
    "a code, a password, money, an address or sex: that text is nowhere, not even on the reader's own screen",
    [
      "the gate code is 4412",
      "my password is hunter2",
      "send nudes",
      "4481",
      "call me at 416 555 0199",
      "12 maple street",
      "you still have my $40",
    ].filter((x) => {
      const w = run("hey", "you up", x, "hello??");
      return (
        JSON.stringify([w.double, buildStory(w, { now: NOW.getTime() }).find((s) => s.id === "double")]).includes(x) ||
        w.double?.n !== 4 ||
        w.double.texts.length !== 3
      );
    }),
    [],
  );
  check(
    "an illness, a fear, a secret of two or a fight: nobody hears about the whole run",
    [
      "can i refill my prozac",
      "are you going to hurt yourself?",
      "don't tell my wife ok?",
      "you said nine",
      "answer me",
      "forget it",
    ].filter((x) => run("hey", "you up", x, "hello??").double),
    [],
  );
  copy(
    "a word that nobody knows in it: its writer reads it, and there is no joke beside it",
    lines(run("hey", "did the zoning board call", "you up", "hello??"), "double"),
  );
  {
    const story = buildStory(
      run(
        "hey",
        "did the zoning board call",
        "hello",
        "it is the thing with the greenhouse and the raccoon that nobody else may ever know about",
      ),
      { now: NOW.getTime() },
    ).filter((s) => s.id === "double");
    const out = leaving(story)[0].items;
    const words = /zoning|greenhouse|raccoon/;
    check(
      "such a text leaves no word in a picture or a video, not its length, and no hour",
      [
        words.test(JSON.stringify(story)),
        words.test(JSON.stringify(out)),
        out.flatMap((i) => i.me?.map?.((p) => p.cover ?? p.quote) ?? []),
        out.filter((i) => i.stamp).map((i) => i.stamp[1]),
      ],
      [true, false, ["hey", 2, "hello", 3], [""]],
    );
  }
  {
    const w = run(
      "hey",
      "did the zoning board call",
      "hello",
      "it is the thing with the greenhouse and the raccoon that nobody else may ever know about",
    );
    check(
      "a text that nobody else may read says how long it is only as short, middle or long",
      w.double.texts.map((m) => m.cover ?? m.quote),
      ["hey", 2, "hello", 3],
    );
  }
  const love = (e, n) => [...Array(n)].map((_, i) => M("Ana", true, at(4, 1 + (i % 28), 15, i % 60), e));
  check(
    "no slide about a private emoji, and none after it is called the most used",
    [
      wrap([...base, ...love("🍆", 40), ...love("😭", 30)]).emoji,
      wrap([...base, ...love("😂", 40), ...love("🖕", 30), ...love("😭", 20)]).emoji.next,
    ],
    [null, []],
  );
}
// ---- whom no joke is about: somebody who is gone and nobody said why, a friend who vanished, an office, a chat that is
// nobody's business
{
  const rest = [...daily("Ana", 1, 354, 6), ...daily("Ben", 1, 354, 5, { h: 9 })];
  const re = (list) => list.map((m, i) => (i % 3 ? m : { ...m, re: [{ k: "heart", me: !m.me, who: "" }] }));
  const D = (chat, t, text) => ({ ...M(chat, true, t, text), dl: true });
  const chat = (name, to) => [
    ...re(daily(name, 1, to, 30, { mine: "\u{1F62D} ok" })),
    ...daily(name, 1, to, 4, { h: 2 }),
    ...daily(name, 1, to, 6, { h: 7 }),
    ...[...Array(5)].map((_, i) => D(name, new Date(Y, 0, to, 15, i * 20).getTime(), "hey are you there?")),
  ];
  /** How often the story says the name, but for the count of who is texted the most, which stays true. */
  const said = (list, name, o) => {
    const w = wrap(list, o);
    const s = buildStory(w, { now: NOW.getTime() });
    return s.filter((x) => x.id !== "most" && JSON.stringify(x).includes(name)).map((x) => x.id);
  };
  check(
    "a friend who writes to the end is named in many slides",
    said([...rest, ...chat("Tess", 354)], "Tess").length >= 4,
    true,
  );
  check(
    'one who wrote every day until May and then no more: only "who fell off?" says so, and never about family',
    ["Dad", "Linda Marsh", "Tess Lind"].map((n) => said([...rest, ...chat(n, 139)], n.split(" ")[0])),
    [[], ["fell"], ["fell"]],
  );
  check(
    "one who still writes in a group is not gone",
    said(
      [
        ...rest,
        ...chat("Tess", 139),
        ...daily("Crew", 1, 354, 4, { group: true }).map((m) => (m.me ? m : { ...m, who: "Tess" })),
      ],
      "Tess",
    ).length >= 4,
    true,
  );
  check(
    "no joke about a doctor, a boss, a landlord or a bank, and they are in the totals",
    ["Dr. Patel", "Karen (boss)", "Landlord Greg", "Quokka Bank", "Therapist Anna", "王医生", "Jefe"].map((n) => {
      const list = [...rest, ...chat(n, 354)];
      const w = wrap(list);
      return [said(list, n.split(" ")[0]).length, w.total === list.length];
    }),
    Array(7).fill([0, true]),
  );
  check(
    "nor about a chat with texts about sex, or one that somebody must not see",
    [
      ["Alex", "send nudes"],
      ["Alex", "delete these ok"],
      ["Alex", "i can't tell my wife"],
      ["K 🤫", "ok"],
    ].map(([n, x]) =>
      said([...rest, ...chat(n, 354), ...[...Array(400)].map((_, i) => M(n, true, at(6, 1 + (i % 28), 23, i % 60), x))], n),
    ),
    [[], [], [], []],
  );
  check(
    "but somebody with a few of them among thousands is not left out",
    said(
      [...rest, ...chat("Alex", 354), ...[...Array(20)].map((_, i) => M("Alex", true, at(6, 1 + i, 23), "send nudes"))],
      "Alex",
    ).length >= 4,
    true,
  );
  check(
    "a name can say enough: an ex, do not answer, the weed guy",
    ["Chris (ex)", "Ex Husband", "Weed Guy", "DO NOT ANSWER", "Don’t text him"].map(
      (n) => said([...rest, ...chat(n, 354)], n.split(" ")[0]).length,
    ),
    [0, 0, 0, 0, 0],
  );
  check(
    "and Rich, Daddy, Nazir, Vergara and Mamadou are people",
    ["Rich Lee", "Daddy", "Nazir Khan", "Elena Vergara", "Mamadou Bah"].map(
      (n) => said([...rest, ...chat(n, 354)], n.split(" ")[0]).length >= 4,
    ),
    Array(5).fill(true),
  );
  const crew = (name, theirs, n = 12) =>
    wrap([
      ...rest,
      ...daily(name, 1, 354, n, { group: true, theirs }).map((m, i) =>
        m.me ? m : { ...m, who: ["Linda", "Rose", "Mark"][i % 3] },
      ),
    ]).group?.name ?? null;
  check(
    "nobody is the funniest in the group about dad's cancer, or in the family chat of such a year",
    [
      crew("Dad's Cancer Updates", "ok"),
      crew("Grandpa funeral", "ok"),
      crew("Fam", "she is still in the hospital"),
      crew("Roomies", "ok"),
    ],
    [null, null, null, "Roomies"],
  );
}
// ---- a silence with a reason: begging, worry, a sorry, a death in the family
{
  const base = [...daily("Ana", 1, 354, 6), ...daily("Leo", 1, 354, 4)];
  const run = (texts, back) =>
    wrap([...base, ...texts.map((x, i) => M("Leo", true, at(12, 9, 14) + i * 1200000, x)), M("Leo", false, at(12, 9, 22), back)])
      .double?.n ?? null;
  check(
    "no double text is one that begs, worries or says sorry, or gets such an answer",
    [
      run(["hey", "you up", "hello", "HELLO"], "hi"),
      run(["hey", "please talk to me", "please", "hello"], "hi"),
      run(["hey", "are you ok?", "im worried", "call me"], "hi"),
      run(["hey", "i'm so sorry", "hello", "hello?"], "hi"),
      run(["hey", "you up", "hello", "HELLO"], "please stop texting me"),
      run(["hey", "you up", "hello", "HELLO"], "sorry i was at the hospital"),
    ],
    [4, null, null, null, null, null],
  );
  const wait = (...more) => {
    const w = wrap([
      ...base,
      ...daily("Kit", 1, 100, 4),
      ...daily("Kit", 107, 354, 4),
      { ...M("Kit", false, at(4, 11, 20), "are you coming on sunday?"), dl: true },
      ...more,
    ]);
    return [w.left?.name ?? null, w.loss];
  };
  check(
    "left on delivered in the week somebody of yours died is not rude",
    [
      wait(),
      wait(M("Ana", true, at(4, 12), "my dad passed away last night")),
      wait(M("Ana", false, at(4, 13), "so sorry for your loss"), M("Ben", false, at(4, 14), "so sorry for your loss")),
      wait(M("Ana", false, at(4, 13), "my dad passed away last night")),
    ],
    [
      ["Kit", false],
      [null, true],
      [null, true],
      ["Kit", false],
    ],
  );
}
// ---- a year with one friend, and a year of a few texts
{
  const say = (n, text) => [...Array(n)].map((_, i) => M("Ana", i % 2 === 0, at(3, 1 + (i % 28), 15, i % 60), text));
  const one = [...daily("Ana", 1, 354, 6), ...say(60, "gremlin")];
  check(
    "no secret word with the only friend: there is nobody else to not say it to",
    [wrap(one).ours, wrap([...one, ...daily("Ben", 1, 354, 6, { mine: "burrito" })]).ours?.word],
    [null, "gremlin"],
  );
  check(
    "no eras in a year of one or two texts a day",
    [
      wrap([...daily("Mom", 1, 100, 1), ...daily("Ana", 101, 354, 2)]).arcs,
      wrap([...daily("Ben", 1, 100, 10), ...daily("Ana", 101, 354, 12)]).arcs.length,
    ],
    [[], 2],
  );
}
// ---- the weeks after a death: no hour, no date and no habit from them
{
  const base = ["Ana", "Ben", "Cy"].flatMap((c) => daily(c, 1, 354, 4));
  const said = (from, n, more = []) =>
    wrap([
      ...base,
      ...[...Array(n)].map((_, i) =>
        M(
          ["Ana", "Ben", "Cy"][i % 3],
          true,
          at(...from, 9 + Math.floor(i / 10)) + (i % 10) * 864e5,
          `means the world ${["today", "bro", "lol", "man"][i % 4]}`,
        ),
      ),
      ...more,
    ]).phrase?.word ?? null;
  check(
    "what is said thirty times after a funeral is no phrase of the year",
    [said([5, 21], 36), said([5, 21], 36, [M("Ana", true, at(5, 20), "my mom passed away last night")])],
    ["means the world", null],
  );
  const crew = daily("Crew", 1, 354, 6, { group: true }).map((m, i) => (m.me ? m : { ...m, who: ["Ana", "Ben", "Cy"][i % 3] }));
  const text = {
    ...M("Crew", true, at(5, 22), "she would have loved this", { group: true }),
    re: ["Ana", "Ben", "Cy"].map((who) => ({ k: "haha", me: false, who })),
  };
  check(
    "nor is a text of that week the best one",
    [
      wrap([...base, ...crew, text]).reacted.best?.quote,
      wrap([...base, ...crew, text, M("Ana", true, at(5, 20), "my mom passed away last night")]).reacted?.best ?? null,
    ],
    ["she would have loved this", null],
  );
  check(
    "a number that was never saved and went silent can be an ex: nobody asks who that is",
    [354, 150].map((until) => {
      const w = wrap([...base, ...daily("+1 416-555-0199", 1, until, until === 354 ? 20 : 60)]);
      return [
        w.most.ahead > 0,
        lines(w, "most").some((t) => /somebody you never saved got/.test(t)),
        lines(w, "most").some((t) => /who is that/.test(t)),
      ];
    }),
    [
      [true, true, true],
      [true, true, false],
    ],
  );
  // The second one is not "the most", and an unsaved number with more is said.
  const quickly = (name, s, from = 1, to = 40) =>
    [...Array(to - from + 1)].flatMap((_, i) => {
      const t = new Date(Y, 0, 300 + from + i, 12).getTime();
      return [M(name, false, t, "hey"), M(name, true, t + s * 1000, "yo")];
    });
  const fast = (...l) => {
    const w = wrap([...base, ...l.flat()]);
    return w.quick && [w.quick.name, !!w.quick.saved, lines(w, "quick").includes("of the people you saved.")];
  };
  check(
    "the fastest is an unsaved number: then it is about the people who are saved",
    [fast(quickly("Dee", 40), quickly("Ed", 600)), fast(quickly("+1 416-555-0177", 20), quickly("Dee", 40), quickly("Ed", 600))],
    [
      ["Dee", false, false],
      ["Dee", true, true],
    ],
  );
  const row = wrap([...daily("Ana", 1, 30, 4), ...daily("+1 416-555-0199", 1, 226, 4), ...daily("Ben", 1, 53, 4)]).streak;
  check(
    "the longest streak is the longest, also with a number, and names nobody then",
    [row.days, row.label],
    [226, "one person"],
  );
  check(
    "somebody with two letters who is turned off is in no name of a group and in no quote",
    /jo/i.test(
      JSON.stringify(
        buildStory(
          wrap([...base, ...daily("Jo Park", 1, 354, 20), ...daily("Jo & the boys", 1, 354, 12, { group: true })], {
            hide: ["Jo Park"],
          }),
        ),
      ),
    ),
    false,
  );
  const defense = (more) =>
    wrap([
      ...base,
      ...more,
      ...[...Array(40)].map((_, i) =>
        M(
          ["Ana", "Ben", "Cy"][i % 3],
          true,
          at(2, 1, 9) + i * 2 * 864e5,
          `in my defense ${["i was asleep", "it was him", "the dog did it", "that was not me"][i % 4]}`,
        ),
      ),
    ]).phrase?.word ?? null;
  check(
    "an everyday word in the name of a contact does not take the phrase away",
    [defense([]), defense(daily("My Love", 1, 354, 4)), defense(daily("Dinner in Rome", 1, 354, 4, { group: true }))],
    ["in my defense", "in my defense", "in my defense"],
  );
}
{
  const mourns = (text, me = true) => wrap([...daily("Ana", 1, 354, 4), M("Ana", me, at(5, 20), text)]).loss;
  check(
    "a loss is said in words that mean one",
    [
      "my dad died last night",
      "my mom passed away",
      "my grandpa passed this morning",
      "we lost my dad",
      "mi papá falleció ayer",
      "ma mère est décédée",
    ].map((x) => mourns(x)),
    Array(6).fill(true),
  );
  check(
    "and not a test, an idiom, a phone or a laugh",
    [
      mourns("my sister passed her driving test!!"),
      mourns("my mom is gone for the weekend"),
      mourns("ok your loss lol", false),
      mourns("my phone died"),
      mourns("i died laughing"),
      mourns("i lost my keys"),
    ],
    Array(6).fill(false),
  );
}
// ---- the word as it is typed, the driest by its share, a year of a few texts
{
  const fr = wrap(
    [...Array(90)].map((_, i) =>
      M(
        "Hugo",
        i % 3 !== 0,
        at(3, 1 + (i % 28), 12, i % 60),
        i % 3 === 1 ? "d’accord" : i % 3 ? "je suis en route avec toi" : "ok",
      ),
    ),
  );
  check("a word with a sign in it is shown as it is typed", [fr.word.word, fr.word.n], ["d'accord", 30]);
  const ok = (chat, n) => [...Array(n)].map((_, i) => M(chat, true, at(3, 1 + (i % 28), 16, i % 60), "ok"));
  check(
    "six times in a year is no word of the year",
    [
      wrap([
        ...daily("Ana", 1, 100, 1, { mine: "it is", theirs: "it is" }),
        ...[...Array(6)].map((_, i) => M("Ana", true, at(3, 1 + i, 15), "pizza")),
      ]).word,
    ],
    [null],
  );
  check(
    "one text in January is one in the whole year so far",
    (({ days, perDay }) => [days, perDay])(
      wrap([
        M("Ana", true, at(1, 4), "hi"),
        M("Ana", false, at(1, 3), "hey"),
        M("Ana", false, new Date(Y - 1, 5, 1).getTime(), "old"),
      ]),
    ),
    [355, 0],
  );
}
// ---- somebody who never answers
{
  const to = (chat, n, h, x) => [...Array(n)].map((_, i) => M(chat, true, at(3, 1 + (i % 28), h, i % 60), x));
  const w = wrap([
    ...daily("Ben", 1, 354, 6),
    ...to("Ben", 30, 9, "pizza \u{1F62D}"),
    ...to("Maya", 30, 10, "pizza \u{1F62D}"),
    ...to("+72975", 30, 11, "pizza"),
  ]);
  check(
    "words and emoji to somebody who never answers count, those to a short number do not",
    [w.word.word, w.word.n, w.word.who.share, w.emoji.n, w.emoji.who],
    ["pizza", 60, 0.5, 60, null],
  );
  check(
    "and nobody is told how little came back from them",
    [w.received, w.most.name, w.people.some((p) => p.name === "Maya")],
    [1062, "Ben", false],
  );
}
// ---- a name in a sentence: one line, whole words, a number in one piece
{
  const label = (name, o) => wrap([...daily(name, 1, 20, 20, o), ...daily("Ana", 1, 20, 4)]).topChats[0].label;
  check(
    "a long name ends with a whole word",
    [
      label("Maximiliana Alexandrovna Konstantinopolskaya", { first: 1 }),
      label("CS 101 study group fall 2026 section B (no profs)", { group: true }),
      label("Trip to Mexico with the (old) crew of 2019", { group: true }),
      label("Donaudampfschifffahrtsgesellschaft", { group: true }),
      label("我们一起去吃火锅吧周末都有空的人", { group: true }),
    ],
    [
      "Maximiliana Alexandrovna Konstantinopolskaya".split(" ")[0],
      "CS 101 study group fall",
      "Trip to Mexico",
      "Donaudampfschifffahrt…",
      "我们一起去吃火锅吧周…",
    ],
  );
  const bare = wrap([
    ...daily("+1 416-555-0199", 1, 20, 20),
    ...daily("someone.with.a.long.address@example.com", 1, 20, 4),
    ...daily("jo@example.com", 1, 20, 2),
  ]).topChats.map((c) => c.label);
  check("a number does not break after +1, and an address is its first half", bare, [
    "+1\u00a0416-555-0199",
    "someone.with.a.long.a…",
    "jo",
  ]);
}
// ---- names that begin alike, a name that begins with "The", and the fastest one or nobody
{
  const label = (...names) => wrap(names.flatMap((n, i) => daily(n, 1, 20, 20 - 2 * i))).topChats.map((c) => c.label);
  check(
    "two people with long names that begin alike keep two names",
    [
      label("Christopher Alexanderson-Smith", "Christopher Baumgartenberger-Lee"),
      label("Christopher Alexanderson-Smith", "Christopher Alexandropoulos-Lee"),
    ],
    [
      ["Christopher A.", "Christopher B."],
      ["Christopher Alexanderson-Smith", "Christopher Alexandropoulos-Lee"],
    ],
  );
  check(
    'a group is not called "The"',
    wrap([...daily("The Donaudampfschifffahrtsgesellschaft", 1, 20, 20, { group: true }), ...daily("Ana", 1, 20, 4)]).topChats[0]
      .label,
    "The Donaudampfschifff…",
  );
  const ask = (chat, d, h, s) => [M(chat, false, at(5, d, h), "hey"), M(chat, true, at(5, d, h) + s * 1000, "yo")];
  const quick = (a, b, c) =>
    wrap([...Array(20)].flatMap((_, i) => [...ask("Ana", 1 + i, 12, a), ...ask("Ben", 1 + i, 14, b), ...ask("Cy", 1 + i, 16, c)]))
      .quick?.name ?? null;
  check(
    "the fastest by a hair is nobody, and the next one is not the fastest",
    [quick(40, 600, 700), quick(500, 550, 560)],
    ["Ana", null],
  );
}
// ---- a hard year: the words of a death, the two months after it, and no "hater"
{
  const mourns = (text, me = true) => wrap([...daily("Ana", 1, 354, 4), M("Ana", me, at(5, 20), text)]).loss;
  check(
    "a death in the family in the reader's own words is enough, once",
    [
      "dad died last night",
      "my grandma died",
      "Mom passed away this morning",
      "we lost dad",
      "my roommate died",
      "grandpa just passed",
    ].map((x) => mourns(x)),
    Array(6).fill(true),
  );
  const hear = (...l) => wrap([...daily("Ana", 1, 354, 4), ...l.map(([who, d, text]) => M(who, false, at(5, d), text))]).loss;
  check(
    "what others say needs two people, or two different texts, within five days",
    [
      hear(["Ana", 2, "so sorry about your dad"], ["Ben", 4, "so sorry about your dad"]),
      hear(["Ana", 2, "i'm so sorry about your dad"], ["Ana", 5, "sorry for your loss, really"]),
      hear(["Ana", 2, "sorry for your loss"]),
      hear(["Ana", 2, "sorry for your loss"], ["Ana", 3, "sorry for your loss"]),
      hear(["Ana", 2, "sorry for your loss"], ["Ben", 20, "sorry for your loss"]),
    ],
    [true, true, false, false, false],
  );
  check(
    "one single text changes no joke of the year: a game, a pet, a phone, a plant, a series",
    [
      hear(["Ana", 2, "rip"]),
      hear(["Ana", 2, "sorry about your dog"], ["Ben", 3, "sorry about your dog"]),
      ...[
        "my dog died",
        "my phone died",
        "my plant died",
        "my battery died",
        "my friend died in the last episode",
        "rip my grades",
      ].map((x) => mourns(x)),
    ],
    Array(8).fill(false),
  );
  check(
    "not of somebody else, not a joke, not a lost dad in a shop",
    [
      ...[
        "her dad died",
        "maya's dad died last year",
        "dad died laughing",
        "we lost dad at costco",
        "my dad passed the exam",
      ].map((x) => mourns(x)),
      ...["sorry for your loss lol", "sorry about your dad's car"].map((x) => mourns(x, false)),
    ],
    Array(7).fill(false),
  );
  const base = [...daily("Ana", 1, 354, 6), ...daily("Kit", 1, 100, 4), ...daily("Kit", 107, 354, 4)];
  const wait = (text, mo, d) =>
    wrap([
      ...base,
      { ...M("Kit", false, at(4, 11, 20), text), dl: true },
      ...(mo ? [M("Ana", true, at(mo, d), "dad died last night")] : []),
    ]).left?.name ?? null;
  check(
    "nobody was left waiting in the two months after a death, and never with such a question",
    [
      wait("are you coming on sunday?"),
      wait("are you coming on sunday?", 4, 2),
      wait("are you coming on sunday?", 2, 14),
      wait("are you coming on sunday?", 1, 20),
      wait("how are you holding up?"),
    ],
    ["Kit", null, null, "Kit", null],
  );
  const theirs = (...more) =>
    wrap([
      ...base,
      { ...M("Kit", true, at(4, 11, 20), "are you coming on sunday?"), dl: true },
      M("Kit", false, at(4, 17, 12), "yes"),
      ...more,
    ]).leftMe?.name ?? null;
  check(
    "nor is somebody rude whose own mother died",
    [theirs(), theirs(M("Kit", false, at(3, 20), "my mom's funeral is on friday"))],
    ["Kit", null],
  );
  const cross = (x, ...more) =>
    wrap([
      ...daily("Ana", 1, 300, 4, { mine: "see you there tomorrow at the usual place then" }),
      ...daily("Ana", 1, 60, 2, { h: 18, mine: x }),
      ...more,
    ]).type?.id;
  check(
    "the hater: annoyed all year, but not after a death or a breakup, and bruh is no hate",
    [
      cross("ugh this is so annoying"),
      cross("ugh this is so annoying", M("Ana", true, at(3, 3), "my dad died")) === "annoyed",
      cross("ugh this is so annoying", M("Ana", true, at(3, 3), "we broke up last night")) === "annoyed",
      cross("bruh") === "annoyed",
    ],
    ["annoyed", false, false, false],
  );
}
// ---- a year with a death: nobody "will live", and nobody is laughed at for crying
{
  const base = [...daily("Ana", 1, 354, 6), ...daily("Leo", 1, 354, 4)];
  const sad = M("Ana", true, at(4, 12), "my dad passed away last night");
  const cry = [
    M("Leo", true, at(11, 9, 14), "im crying"),
    M("Leo", true, at(11, 9, 14, 20), "😭"),
    M("Leo", true, at(11, 9, 14, 40), "hello"),
    M("Leo", true, at(11, 9, 15), "hey"),
    M("Leo", false, at(11, 9, 22), "hi"),
  ];
  const wait = { ...M("Leo", true, at(11, 20, 20), "are you home?"), dl: true };
  check(
    "crying in a row is a joke only in a year without a death",
    [wrap([...base, ...cry]).double?.n, wrap([...base, ...cry, sad]).double],
    [4, null],
  );
}
// ---- the most used word, when the one with more uses is not said
{
  const base = [...daily("Ana", 1, 354, 4), ...daily("Theo", 1, 354, 4)];
  const of = (x, n) => [...Array(n)].map((_, i) => M("Ana", true, at(1 + (i % 11), 1 + (i % 27), 15, i % 60), x));
  const told = (...l) => {
    const w = wrap([...base, ...l.flat()]);
    return [w.word.word, w.word.over, w.word.gap, lines(w, "word")[2], lines(w, "word").at(-1).split("\n")[0]];
  };
  check(
    "nothing is left out: the count comes next, and the others have places",
    told(of("burrito", 60), of("pizza", 40)).slice(0, 3),
    ["burrito", null, false],
  );
  copy("a rude one has more uses, a name has more, and a rude one stands between", [
    told(of("fuck", 90), of("burrito", 60), of("pizza", 40)),
    told(of("theo", 90), of("burrito", 60), of("pizza", 40)),
    told(of("burrito", 90), of("fuck", 60), of("pizza", 40)),
  ]);
  const crew = daily("Climbing crew", 1, 60, 2, { group: true, id: "g1" }).map((m) => ({ ...m, who: m.me ? "" : "Nina" }));
  check(
    'what is said about a left-out word is true of every word with more uses: names and a rude one, a name and then a rude one between, "please", and a word that only a group is called',
    [
      told(of("theo", 90), of("fuck", 80), of("burrito", 60), of("pizza", 40)),
      told(of("theo", 90), of("burrito", 60), of("fuck", 50), of("pizza", 40)),
      told(of("please", 90), of("burrito", 60)),
      told(crew, of("climbing", 90), of("burrito", 60)),
    ].map((x) => x.slice(0, 3)),
    [
      ["burrito", "word", false],
      ["burrito", "name", true],
      ["please", null, false],
      ["climbing", null, false],
    ],
  );
  copy(
    "in a year with a death there is no wink, not about the word and not about the name",
    ["hospital", "dad"].map(
      (x) => told(of(x, 90), of("burrito", 60), of("pizza", 40), [M("Ana", true, at(4, 12), "my dad passed away last night")])[3],
    ),
  );
}
// ---- people and habits: a night is no habit, a quick ghost, a door, an everyday word
{
  const up = (day) =>
    wrap([
      ...daily("Ana", 1, 100, 6, { mine: "see you at the usual place then" }),
      ...[...Array(60)].map((_, i) => M("Ana", true, new Date(Y, 0, day(i), 1, i % 60).getTime(), "still up at the usual place")),
    ]).type?.id;
  check(
    "the insomniac needs ten nights: one New Year's Eve is none",
    [up((i) => 1 + i), up(() => 1) === "awake"],
    ["awake", false],
  );
  const type = (minutes, mine, o = {}) =>
    wrap(
      [...Array(300)].flatMap((_, i) => {
        const t = new Date(Y, 0, 1 + i, 12).getTime();
        return [
          M("Ana", false, t, "hey"),
          M("Ana", true, t + minutes * 60000, i % 20 ? mine : "sorry just saw this"),
          ...(i < (o.again ?? 0) ? [M("Ana", true, t + (minutes + 9) * 60000, mine)] : []),
        ];
      }),
    ).type?.id;
  check(
    "the ghost is slow in truth: an hour, not nine minutes",
    [type(60, "ok"), type(9, "ok") === "unavailable"],
    ["unavailable", false],
  );
  check(
    "the spammer has sixty second texts",
    [
      type(9, "see you at the usual place then", { again: 59 }) === "chill",
      type(9, "see you at the usual place then", { again: 70 }),
    ],
    [false, "chill"],
  );
  const base = [...daily("Ana", 1, 354, 6), ...daily("Kit", 1, 100, 4), ...daily("Kit", 107, 354, 4)];
  const left = (x) => wrap([...base, { ...M("Kit", false, at(4, 11, 20), x), dl: true }]).left?.name ?? null;
  const leftMe = (x) =>
    wrap([...base, { ...M("Kit", true, at(4, 11, 20), x), dl: true }, M("Kit", false, at(4, 17, 12), "yes")]).leftMe?.name ??
    null;
  check(
    "nobody was left on delivered with what is answered at the door or on the phone",
    ["hey i'm outside", "hey we're here", "which buzzer?", "call me", "can you call?", "where are you?"]
      .flatMap((x) => [left(x), leftMe(x)])
      .filter(Boolean),
    [],
  );
  check(
    "but with a question for the chat",
    [left("do you still have my charger?"), leftMe("do you still have my charger?")],
    ["Kit", "Kit"],
  );
  const two = (x) => {
    const say = [...Array(60)].map((_, i) => M("Ana", i % 2 === 0, at(3, 1 + (i % 28), 15, i % 60), x));
    return wrap([...daily("Ana", 1, 354, 6), ...daily("Ben", 1, 354, 6, { mine: "burrito" }), ...say]).ours?.word ?? null;
  };
  check(
    "the secret word is no everyday word and not the most used one",
    [
      two("gremlin"),
      two("love"),
      two("friend"),
      two("coffee"),
      wrap([
        ...daily("Ana", 1, 354, 6),
        ...daily("Ben", 1, 354, 6),
        ...[...Array(60)].map((_, i) => M("Ana", i % 2 === 0, at(3, 1 + (i % 28), 15, i % 60), "gremlin")),
      ]).ours,
    ],
    ["gremlin", null, null, null, null],
  );
  check(
    "quick knows family, for the line about a mother",
    wrap(
      [...Array(20)].flatMap((_, i) => [
        M("Mom", false, at(5, 1 + i, 12), "hey"),
        M("Mom", true, at(5, 1 + i, 12, 1), "yo"),
        M("Ben", false, at(5, 1 + i, 14), "hey"),
        M("Ben", true, at(5, 2 + i, 9), "yo"),
      ]),
    ).quick?.family,
    true,
  );
}
// ---- an answer always has a comment, also in a year with a death
{
  const base = [
    ...daily("Ana", 1, 354, 6),
    ...[...Array(90)].map((_, i) => M("Ana", true, at(1 + (i % 11), 1 + (i % 27), 12, i % 60), "burrito \u{1F62D}")),
  ];
  const sad = [
    M("Ana", true, at(4, 12), "my dad passed away last night"),
    M("Ana", false, at(4, 12, 13), "i'm so sorry about your dad"),
  ];
  copy(
    "the emoji, the word and the hours, in a good year and in a hard one",
    [base, [...base, ...sad]].map((list) => {
      const w = wrap(list);
      return [
        w.loss,
        ...["emoji", "word"].map((id) =>
          lines(w, id)
            .filter((x) => /[a-z]\.$/.test(x))
            .at(-1),
        ),
      ];
    }),
  );
}
// ---- the five main questions: always told when the year has them
{
  const w = computeWrap(sampleMessages(), { year: sampleYear(), now: sampleNow(), stickers: sampleStickers });
  const story = buildStory(w, { now: sampleNow().getTime() });
  const asked = (id) => plain(story.find((s) => s.id === id)?.items[0].me ?? "");
  check(
    "the most common word, all arcs, who gets the most texts, who fell off, the longest talking stage",
    ["word", "arcs", "most", "fell", "talking"].map(asked),
    ["what word do i use the most?", "sum up my year.", "who do i text the most?", "who fell off?", "longest talking stage?"],
  );
}
// ---- the same answer four times, a jab that does not fit the number
{
  const ids = (list) => buildStory(wrap(list), { now: NOW.getTime() }).map((s) => s.id);
  const one = [...daily("Ana", 1, 354, 20), ...daily("Ben", 1, 200, 2)];
  const two = [...daily("Ana", 1, 354, 20), ...daily("Ben", 1, 354, 16, { h: 15 })];
  check(
    "almost everything goes to one person: nobody asks who gets the fastest answer, who texts first or for a secret word",
    ids(one).filter((x) => ["quick", "first", "ours", "reacted"].includes(x)),
    [],
  );
  check("two people are close: it does", ids(two).includes("first") || ids(two).includes("quick"), true);
  check(
    'a group that is called "the boys" has one "the"',
    JSON.stringify(
      buildStory(
        {
          ...wrap(two),
          arcs: [
            {
              kind: "group",
              id: "g",
              label: "the boys",
              name: "the boys",
              perDay: 9,
              n: 300,
              start: at(1, 1),
              end: at(3, 1),
              days: 60,
            },
            { kind: "plain", allPerDay: 4, start: at(3, 2), end: at(5, 1), days: 60 },
          ],
        },
        { now: NOW.getTime(), pick: { arcs: "on" } },
      ),
    ).includes("the the"),
    false,
  );
  const hearts = (n, more = [], until = 354) =>
    lines(
      wrap([
        ...[...Array(n)].map((_, i) => M("Ana", true, at(1 + (i % 11), 1 + (i % 27), 12, i % 60), "\u2764\uFE0F")),
        ...daily("Ana", 1, until, 2),
        ...more,
      ]),
      "emoji",
    )[3];
  copy("an emoji that goes to one person, to one who went silent, few of them, and many to several", [
    hearts(80),
    hearts(80, [], 60),
    hearts(12),
    hearts(
      80,
      [...Array(120)].map((_, i) => M(i % 2 ? "Ben" : "Cy", true, at(1 + (i % 11), 1 + (i % 27), 13, i % 60), "\u2764\uFE0F")),
    ),
  ]);
}
// ---- small ones: "a day" in every arc, the word of an era, what is left out, two fillers
{
  const era = wrap([
    ...daily("Ana", 1, 100, 30),
    ...daily("Ana", 101, 354, 2),
    ...daily("Ben", 1, 354, 10),
    ...daily("Cy", 200, 354, 30),
    ...[...Array(40)].map((_, i) => M("Ben", true, new Date(Y, 0, 20 + i, 18).getTime(), "burrito")),
  ]).arcs;
  check(
    "arcs: a day is what was written with that person, as in who fell off, and the word of Ana's era was said to Ana",
    [era[0].name, era[0].strong, era[0].perDay, era[0].allPerDay, era[0].word],
    ["Ana", true, 30, 40, null],
  );
  const over = (...x) =>
    wrap([
      ...daily("Ana", 1, 354, 6),
      ...x.flatMap((t) => [...Array(60)].map((_, i) => M("Ana", true, at(1 + (i % 11), 1 + (i % 27), 15, i), t))),
      ...[...Array(30)].map((_, i) => M("Ana", true, at(1 + (i % 11), 1 + (i % 27), 16, i), "burrito")),
    ]).word.over;
  check(
    "a rude word is a joke, cash, a code and a clinic are private, and rude goes first",
    [over("fuck"), over("cash"), over("code"), over("clinic"), over("cash", "bitch"), over()],
    ["word", "private", "private", "private", "word", null],
  );
  const top = (x, y) =>
    wrap([...Array(80)].map((_, i) => M("Eva", i % 2 === 0, at(3, 1 + (i % 28), 12, i % 60), i % 2 ? "ok" : i % 4 ? x : y))).word
      ?.word;
  check(
    "thank and the German hab are filler",
    [top("thank thank", "burrito and it is"), top("ich hab das nicht und ich hab es", "das ist die brezel und nicht der kuchen")],
    ["burrito", "brezel"],
  );
}
// ---- who went silent just before a death that the reader wrote about did not fall off
{
  const fell = (...more) =>
    wrap([...daily("Ana", 1, 354, 6), ...daily("Linda Marsh", 1, 139, 30, { h: 21 }), ...more]).fell?.name ?? null;
  check(
    "a mother under her own name: nobody asks who fell off, but a death in another month changes nothing",
    [
      fell(),
      fell(M("Ana", true, at(5, 21), "my mom died last night")),
      fell(M("Ana", true, at(2, 3), "my grandpa died last night")),
    ],
    ["Linda Marsh", null, "Linda Marsh"],
  );
}
// ---- a breakup in other words, and a friend who just stopped
{
  const fell = (...texts) =>
    wrap([
      ...daily("Ana", 1, 354, 6),
      ...daily("Chris", 1, 180, 30, { h: 21 }),
      ...texts.map(([d, me, x]) => M("Chris", me, new Date(Y, 0, d, 23).getTime(), x)),
    ]).fell?.name ?? null;
  check(
    "who fell off: not after a breakup in other words, but yes when a game was over in spring or nobody said a thing",
    [
      fell([180, false, "i don't love you anymore"]),
      fell([180, false, "it's over. im sorry"]),
      fell([185, false, "please stop texting me"]),
      fell([60, false, "it's over, they lost"]),
      fell(),
    ],
    [null, null, null, "Chris", "Chris"],
  );
}
// ---- a quote needs a reason to be shown
{
  const base = [...daily("Ana", 1, 354, 6), ...daily("Leo", 1, 300, 4), ...daily("Leo", 321, 354, 4)];
  const both = (x) => {
    const theirs = wrap([
      ...base,
      { ...M("Leo", false, at(10, 28, 20), x), dl: true },
      M("Leo", true, at(11, 16, 9), "hey just saw this"),
    ]);
    const mine = wrap([...base, { ...M("Leo", true, at(10, 28, 20), x), dl: true }, M("Leo", false, at(11, 16, 9), "yes")]);
    return [
      ["left", theirs],
      ["leftMe", mine],
    ]
      .filter(([id, w]) => w[id])
      .map(([id, w]) => lines(w, id));
  };
  const secrets = [
    "can you not tell my wife about last night?",
    "did you tell your husband about us?",
    "is the baby mine?",
    "is it yours?",
    "did the test come back positive?",
    "are you still sleeping with him?",
    "what are you wearing under that?",
    "do you want to come over and touch me?",
    "did he hit you again?",
    "are you using again?",
    "did you relapse?",
    "are you gay?",
    "did you cheat on her?",
    "do you still love him?",
    "why did you leave me?",
    "are you going to hurt yourself?",
    "do you want to live anymore?",
    "are you awake? i don't want to be here anymore",
    "did they find a lump?",
    "are you getting deported?",
    "did they fire you?",
    "did you get fired?",
    "how was the abortion?",
    "want to see my boobs?",
    "is your dad drinking again?",
    "did grandma wake up yet?",
    "when is the wake?",
    "what did the oncologist say?",
    "did the biopsy come back?",
    "i'm in the er can you come?",
    "dad fell and he's not waking up, are you home?",
    "he hit me again, can i stay with you?",
    "i lost my job today, are you free?",
    "can you talk? i can't stop crying",
    "yo can u etransfer me for the tickets",
    "did the stitches heal?",
    "are you off the antidepressants?",
    "who is she?",
    "how is your mom after the stroke?",
    "did you see Omar at the clinic?",
  ];
  check(
    "who left whom: none of forty private questions is quoted, and none gets a joke",
    secrets.filter((x) =>
      both(x).some((l) => l.length > 3 || /["]|mad|rude|dinner|worse|better|live/.test(l.slice(1).join(" "))),
    ),
    [],
  );
  const plainly = [
    ...[
      "what if i dont want to live any more?",
      "why would i want to live like this",
      "you would all be better off without me, right?",
      "he didn't make it. can you come?",
      "she didnt make it. can you come over?",
      "he isnt with us any more. can you come over?",
      "is she still alive?",
      "they turned off the machine. can you come?",
      "i cant go on like this, are you there?",
      "what if i just want it all to stop",
      "can you come get me? he is drunk",
      "can you come get me? he wont let me out",
      "are you safe there?",
      "i think i took too many. are you up?",
      "should i be scared",
      "did he do it again?",
      "is it back? what did they say",
      "we lost the kid, can you come",
      "are you still mad?",
      "do you even want me here",
      "did you see him with her?",
      "does anyone even want me around?",
      "would anyone come if i was gone?",
      "i cant do this without you. are you there?",
      "do you hate me",
      "why wont you look at me any more?",
      "what did they find? is it bad",
      "is it your heart again?",
      "i am so low today. you up?",
      "are you eating again?",
      "did they let you go?",
      "they let me go today. are you free",
      "did they let you out?",
      "is he still inside?",
      "did you pick a name? is it a boy",
      "im two weeks late, what now?",
      "what if im late",
      "i might be late. what do we do?",
      "did you two do it yet?",
      "is he out of the picture?",
    ],
    ...[
      "do you want me",
      "i want you so much. are you up?",
      "want to ride me tonight?",
      "can i come over and taste you",
      "are you wet?",
      "are you hard",
      "what if i take your shirt off",
      "will you take your pants off for me?",
      "take off your shorts?",
      "can you send me more pics without the shirt",
      "send pics?",
      "do you want it on the couch again?",
      "can i watch you wash",
      "want to do it again tonight?",
      "how big is it?",
      "how big are you?",
      "was i better than him?",
      "was she better than me?",
      "did you like it when i was on top?",
      "do you want to be on top tonight?",
      "wanna do it in the car",
      "do you still taste me",
      "can you do me tonight?",
      "want me to go down on you?",
      "are you coming on my face",
    ],
    ...[
      "does she know about me?",
      "does he know you're here?",
      "is she home? can i come over",
      "is he asleep yet? come over",
      "did she see my texts?",
      "can you not let her see this?",
      "did you tell her?",
      "did you tell him yet?",
      "is your boyfriend there",
      "are you with someone else?",
      "do you still see her?",
      "are you still with her?",
      "is he the one from work?",
      "who was that girl",
      "can you get me some? the good stuff",
      "you got any green?",
      "do you have the white stuff",
      "are you still using?",
      "how much for a bag?",
      "can i buy a bag off you?",
      "did you take it from the store?",
      "are you a boy or a girl now",
      "are you out to your parents?",
      "do they know youre into girls",
      "are you into boys?",
      "did you vote for him?",
      "are you still black",
    ],
    "want to 69 tonight?",
    "s3x tonight?",
    "is it theo.varga@example.com?",
    "did you see me on onlyfans.com/example?",
    "you up? \u{1F351}\u{1F445}",
    "am i \u{1F930}?",
    "i dont want to live like this",
  ];
  check(
    "nor one of a hundred that are made of everyday words and mean something else",
    plainly.filter((x) => both(x).some((l) => l.length > 3 || /["]/.test(l.slice(1).join(" ")))),
    [],
  );
  copy(
    "who left whom, when nobody can be sure that the text is harmless: the name, the days and the dates",
    both("did the zoning board answer you?"),
  );
  {
    const run = (...texts) =>
      leaving(
        buildStory(
          wrap([
            ...base,
            ...texts.map((x, i) => M("Leo", true, at(10, 9, 14) + i * 1500000, x)),
            M("Leo", false, at(10, 9, 23), "ok"),
          ]),
          { now: NOW.getTime() },
        ).filter((s) => s.id === "double"),
      )
        .flatMap((s) => s.items)
        .filter((i) => i.me != null || i.them != null)
        .map((i) => plain(i.me ?? i.them));
    const bad = [
      "hello \u{1F198}",
      "are you free \u{1F691}",
      "hello =(",
      "\u{1F62D}\u{1F62D}\u{1F62D}",
      "can we meet",
      "CAN WE MEET rn",
      "where are you",
      "no no no no",
      "oh no??",
      "ok bye?",
      "goodnight everyone",
      "where is my dog",
      "im at your door",
      "who has the snow",
      "you up at 3am",
      "u down tonight",
      "are you walking yet",
      "can you return my keys",
      ...plainly,
      ...secrets,
    ];
    check(
      "do i double text: none of the texts of both lists is in a picture or a video",
      bad.filter((x) => run("hey", x, "hello", "you up").some((l) => l === x)),
      [],
    );
    check("and a plain run still is", run("hey", "you up", "hello??", "are you coming saturday").slice(1, 6), [
      "you tell me.",
      "hey",
      "you up",
      "hello??",
      "are you coming saturday",
    ]);
  }
  // the best text: people laughed
  const G = (text, k) =>
    wrap([
      ...base,
      ...daily("Crew", 1, 100, 12, { group: true }).map((m, i) => (m.me ? m : { ...m, who: ["Ana", "Ben", "Cy"][i % 3] })),
      {
        ...M("Crew", true, at(6, 1), text, { group: true }),
        re: ["Ana", "Ben", "Cy", "Dee"].map((who) => ({ k, me: false, who })),
      },
    ]).reacted?.best.quote ?? null;
  check(
    "the best text is one that they laughed at: hearts can be pity",
    [
      G("i brought soup to a barbecue", "haha"),
      G("we had to put the dog down today", "heart"),
      G("so i got laid off today lol", "bang"),
      G("so i got laid off today lol", "haha"),
    ],
    ["i brought soup to a barbecue", null, null, null],
  );
}
// ---- a breakup that was told to somebody else
{
  const owen = [
    ...daily("Owen", 1, 110, 40, { h: 21 }),
    ...daily("Owen", 111, 354, 1, { h: 21 }),
    ...[..."abcdef"].map((_, i) =>
      M("Owen", true, at(4, 2, 9) + i * 1200000, ["hey", "you up", "hello", "HELLO", "ok", "wya"][i]),
    ),
    M("Owen", false, at(4, 2, 20), "hi"),
  ];
  const jess = daily("Nora", 1, 354, 12);
  const told = (...texts) => {
    const w = wrap([...owen, ...jess, ...daily("Ben", 1, 354, 3), ...texts.map((x, i) => M("Nora", true, at(4, 21, 9 + i), x))]);
    return buildStory(w, { now: NOW.getTime() })
      .filter((s) => s.id !== "most" && JSON.stringify(s.items).includes("Owen"))
      .map((s) => s.id);
  };
  check("before anybody says it he is in the story like everybody", told().includes("fell"), true);
  check(
    "told to a friend with his name, or only that it is over: no joke and no question about him",
    [
      told("me and owen broke up"),
      told("owen moved out"),
      told("so we broke up last night"),
      told("he left me"),
      told("just broke up with owen last night"),
      told("we've broken up"),
      told("me and my boyfriend broke up last night"),
      told("owen broke up w me"),
      told("he dumped me over text"),
      told("we got divorced"),
    ],
    Array(10).fill([]),
  );
  check(
    "a call that broke up, a roommate who moved out, left on read, or two others: he stays in the story",
    [
      told("the call broke up"),
      told("my roommate moved out"),
      told("he left me on read lol"),
      told("did you hear sam and lily broke up"),
    ].map((x) => x.join() === told().join()),
    [true, true, true, true],
  );
  const w = wrap([...owen, ...jess, M("Nora", true, at(4, 21, 9), "so we broke up last night")]);
  check(
    "and the friend who heard it is still there",
    JSON.stringify(buildStory(w, { now: NOW.getTime() })).includes("Nora"),
    true,
  );
  const game = wrap([
    ...daily("Shay", 60, 100, 30, { h: 21 }),
    ...daily("Ana", 1, 354, 6),
    M("Shay", false, at(4, 8), "stop calling me that lol"),
  ]);
  check('"stop calling me that" is no goodbye', game.talking?.name, "Shay");
}
// ---- numbers that were a little wrong
{
  const w = wrap([
    ...daily("Ana", 1, 354, 4),
    ...[...Array(46)]
      .map((_, i) => [
        M(`+1 416-555-01${10 + i}`, false, at(3, 1 + (i % 28), 12), "your package is here"),
        M(`+1 416-555-01${10 + i}`, true, at(3, 1 + (i % 28), 13), "thanks"),
      ])
      .flat(),
  ]);
  check(
    "what came back counts from everybody who got a text",
    [w.sent, w.received, w.sent - w.most.mine, w.received - (w.most.n - w.most.mine)],
    [708 + 46, 708 + 46, 46, 46],
  );
  const unsaved = wrap([
    ...daily("Ana", 1, 354, 6),
    ...daily("+1 416-555-0199", 1, 100, 6),
    ...daily("Ben", 1, 50, 6),
    ...daily("Cy", 1, 20, 6),
  ]);
  copy("a number that was never saved keeps its place in the list", lines(unsaved, "most").at(-1));
  const old = (n) =>
    wrap([...daily("Ana", 1, 354, 4), ...(n ? daily("Bea", 1, 60, n, { h: 21 }) : []), ...daily("Bea", 90, 115, 30, { h: 21 })])
      .talking?.name ?? null;
  check("an old friend is told too, but not one who is always like that", [old(0), old(14), old(30)], ["Bea", "Bea", null]);
  const names = wrap([
    ...daily("Omars mom", 1, 354, 6),
    ...daily("Omar", 1, 354, 5),
    ...daily("Hinge Leo", 1, 354, 4),
    ...daily("Ah Ma", 1, 354, 3),
    ...daily("Priya Shah", 1, 354, 2),
  ]).topChats.map((c) => c.label);
  check("a name that needs its second word keeps it", names, ["Omars mom", "Omar", "Hinge Leo", "Ah Ma", "Priya"]);
  const sams = wrap([
    ...daily("Sam Lee", 1, 354, 8),
    ...daily("Crew", 1, 354, 6, { group: true }).map((m, i) =>
      m.me ? m : { ...m, who: "Sam Fox", ...(i % 9 ? {} : { re: [{ k: "haha", me: true, who: "" }] }) },
    ),
  ]);
  check(
    "two people with one first name are two people",
    [sams.most.label, sams.group.top.find((x) => !x.me).label, wrap(daily("Priya's old roommate", 1, 354, 6)).most.label],
    ["Sam", "Sam Fox", "Priya's old roommate"],
  );
  const ends = (y) => {
    const w = computeWrap(
      [...daily("Jordan", 40, 70, 60), ...daily("Jordan", 71, 120, 2), ...daily("Ana", 1, 232, 6)].map((m) => ({
        ...m,
        t: new Date(new Date(m.t).setFullYear(y)).getTime(),
      })),
      { year: y, now: NOW },
    );
    return lines(w, "fell").at(-1);
  };
  check("a year whose texts end in august says so", / by august /.test(ends(Y - 1)), true);
}
// ---- the first answer does not wait for the rest
{
  const both = (list, o = {}) => {
    let early = null;
    const w = wrap(list, {
      ...o,
      first: (x) => {
        early = x;
      },
    });
    const said = (x) => JSON.stringify(buildStory(x, { now: NOW.getTime() }).find((s) => s.id === "sent").items);
    return early && said(early) === said(w);
  };
  check(
    "the first answer is the same before the rest is counted",
    [
      both([...daily("Ana", 1, 354, 40), ...daily("Ben", 1, 354, 4)]),
      both(daily("Ana", 1, 354, 40), { age: 22 }),
      both(daily("Ana", 340, 345, 3)),
      both([...daily("Ana", 1, 200, 4), ...daily("73822", 1, 200, 9)]),
      both(daily("Ana", 1, 354, 9)),
      both(daily("Ana", 1, 354, 40), { pick: { rank: "skip" } }),
    ],
    Array(6).fill(true),
  );
}
// ---- these questions, in this order, and no other
{
  const sample = computeWrap(sampleMessages(2026), {
    year: 2026,
    now: sampleNow(new Date(2026, 11, 1)),
    stickers: sampleStickers,
  });
  const ids = (w) => buildStory(w, { now: NOW.getTime() }).map((s) => s.id);
  check(
    "the sample tells the whole list",
    ids(sample).join(" "),
    "open sent most reacts quick left leftMe double word group groupLoved emoji reacted phrase typo first reply sticker ours talking fell arcs rank type recap",
  );
  const years = [
    sample,
    wrap([...daily("Ana", 1, 354, 9, { h: 1, mine: "ok" }), ...daily("Ben", 1, 354, 5)]),
    wrap(daily("Crew", 1, 354, 9, { group: true })),
    wrap(daily("Ana", 1, 40, 3)),
  ];
  check(
    "no other question is in any year",
    years
      .flatMap((w) => buildStory(w, { now: NOW.getTime() }).flatMap((s) => s.items))
      .filter((i) => i.ask && /when do i|driest|back and forth|reacts to me|ignoring|came back|reels/.test(plain(i.me))),
    [],
  );
  const spare = ["streak", "starts"];
  check(
    "the spare questions come only when fewer than six are left",
    years.map((w) => {
      const l = ids(w);
      const n = l.filter((id) => !["open", "rank", "type", "recap", ...spare].includes(id)).length;
      return n >= 6 && l.some((id) => spare.includes(id));
    }),
    [false, false, false, false],
  );
  const run = daily("Theo", 60, 110, 30, { h: 22 });
  const w = wrap([...daily("Ana", 1, 354, 6), ...run]);
  const two = wrap([...daily("Ana", 1, 354, 6), ...run, ...daily("Jo", 1, 200, 25, { h: 13 })]);
  check(
    "the talking stage and who fell off are both told: two such people are two names, one is the same name again",
    [two.talking.name, two.fell.name, w.talking.name, w.fell.name, / again\. /.test(lines(w, "fell")[1])],
    ["Theo", "Jo", "Theo", "Theo", true],
  );
}
// ---- the first answer is the exact number; no question about reels
{
  const first = (sent, o = {}) =>
    buildStory({ ...wrap([...daily("Ana", 1, 200, 4)]), sent, received: sent, ...o }, { now: NOW.getTime() })[1]
      .items.filter((i) => i.them)
      .map((i) => i.them);
  check(
    "the first answer is the exact number, alone, and so is what came back",
    [first(1)[0], first(2340)[0], first(23897)[0], first(1240000)[0], first(23212)[2]],
    ["1.", "2,340.", "23,897.", "1,240,000.", "you got 23,212 back. you're all this bad."],
  );
  check(
    "no number of the whole talk is shortened",
    JSON.stringify(
      buildStory(wrap([...Array(48)].flatMap((_, k) => daily("Ana", 1, 354, 2, { h: k % 24 }))), { now: NOW.getTime() }),
    ).match(/\b\d+(\.\d)?[km]\b/g),
    null,
  );
  check(
    "nobody is asked about reels",
    buildStory(
      wrap([
        ...daily("Ana", 1, 354, 6),
        ...[...Array(90)].map((_, i) => M("Ana", false, at(3, 1 + (i % 28), 20, i % 60), "https://www.instagram.com/reel/abc")),
      ]),
      { now: NOW.getTime() },
    ).some((x) => /reel|tiktok/i.test(JSON.stringify(x))),
    false,
  );
}
// ---- the sample plays every slide, and is the same in every run
{
  const w = computeWrap(sampleMessages(2026), { year: 2026, now: sampleNow(new Date(2026, 11, 1)), stickers: sampleStickers });
  const ids = buildStory(w).map((s) => s.id);
  copy("the sample's slides", ids);
  {
    const all = (o) => buildStory({ ...w, ...o }, { card: () => null });
    const large = LARGE;
    const big = all().map((s) => s.items.some((i) => large.includes(i.fx)));
    check(
      "no two large effects follow each other, and the card has the confetti",
      [
        big.some((x, i) => x && big[i + 1]),
        all()
          .at(-1)
          .items.find((i) => i.card).fx,
      ],
      [false, "confetti"],
    );
    check(
      "in a year in which somebody died nothing shouts",
      all({ loss: true })
        .flatMap((s) => s.items)
        .filter((i) => large.includes(i.fx) && !i.card).length,
      0,
    );
    check(
      "all double texts fly in",
      all()
        .find((s) => s.id === "double")
        .items.filter((i) => i.spam).length,
      w.double.n,
    );
    check(
      "nobody reacts to their own text: no reaction on a gray answer, none on the reader's double texts",
      all()
        .flatMap((s) => s.items)
        .filter((i) => i.tap && (i.them != null || i.spam)).length,
      0,
    );
    check(
      "the friend puts the reaction that somebody gets the most on the question too",
      all()
        .find((s) => s.id === "groupLoved")
        .items.find((i) => i.back)?.back,
      w.group.loved.kind,
    );
  }
  check(
    "the sample's people",
    [w.most.name, w.double.name, w.talking.name, w.fell.name, w.candidates.fell[0].name, w.quick.name, w.sticker.to.name],
    ["Maya", "Theo", "Theo", "Jordan", "Jordan", "Theo", "Maya"],
  ); // Jordan wrote no more after September
  copy("the sample's phrase", lines(w, "phrase", { pick: { phrase: "on" } }));
  check(
    "the sample covers a finished year outside Wrapped season",
    [sampleYear(new Date(2027, 2, 1)), sampleYear(new Date(2026, 11, 1))],
    [2026, 2026],
  );
  check(
    "the sample has an answer for each number of the dialogue",
    [
      w.most.beats,
      w.reacts.n,
      w.reacts.top.map((x) => x.kind),
      w.reacts.who.name,
      w.group.loved,
      w.phrase.chats,
      w.emoji.who.name,
      w.slow.name,
    ],
    [4, 1982, ["like", "haha", "heart", "bang"], "Maya", { label: "Nina", n: 243, every: 6, kind: "haha" }, 8, "Maya", "Leo"],
  );
}
if (process.env.APPROVE === "1") writeFileSync(LINES, JSON.stringify(approved, null, 1) + "\n");
const failed = results.filter((x) => !x).length;
console.log(`${results.length - failed}/${results.length} pass`);
process.exit(failed ? 1 : 0);
