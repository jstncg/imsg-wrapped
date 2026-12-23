// What kind of texter somebody is: the title at the end of the story and on the card. Every type is a habit, and a habit
// is a number of the reader's own year. For each one: what is usual, and a bar that about one person in six gets over. The
// habit that is furthest over its bar wins, so somebody who texts little has the same chance as somebody who texts a lot.
// docs/how-it-counts.md has the table.
const ln = (x) => Math.log(Math.max(1e-3, x));
const odds = (p) => {
  const x = Math.min(0.99, Math.max(0.0005, p));
  return Math.log(x / (1 - x));
};
/** 0 is usual, 1 is the bar. */
const over = (x, usual, bar, f = odds) => Math.min(3, Math.max(-1, (f(x) - f(usual)) / (f(bar) - f(usual))));

const EVERYBODY =
  /^(\u{1F602}|\u{1F62D}|\u{2764}\u{FE0F}?|\u{1F923}|\u{1F60D}|\u{1F60A}|\u{1F64F}|\u{1F495}|\u{1F97A}|\u{1F480}|\u{1F525}|\u{1F44D})/u;
const COMMON = /^(lol|haha|lmao|omg|love|yes|yeah|ok|okay|good|nice)$/;

/** h: the habits, counted in src/stats.js. `n` is how many texts the reader wrote, `ms` how long an answer usually took. */
export function typeOf(h) {
  if (h.n < 200) return null;
  const share = (k) => k / h.n;
  const quick = h.answers >= 20;
  const long = over(h.words, 6, 11, ln);
  const slow = quick ? over(h.ms / 60000, 8, 60, ln) : -1;
  const late = h.late >= 5 ? over(share(h.late), 0.002, 0.01) : -1;
  const cold = [slow >= 0.5 && { ms: h.ms }, long <= -0.3 && { words: h.words }, late >= 0.3 && { late: h.late }].filter(Boolean);
  const list = [
    ["unavailable", "the ghost", cold.length >= 2 ? (slow - long + late) / Math.sqrt(3) : 0, Object.assign({}, ...cold)],
    [
      "annoyed",
      "the hater",
      h.cross.n >= 20 ? over(share(h.cross.n), 0.006, 0.025) : 0,
      { top: h.cross.top, day: h.cross.day, every: Math.round(h.n / Math.max(1, h.cross.n)) },
    ],
    ["sunshine", "the golden retriever", over(share(h.yay.n), 0.08, 0.25), { marks: h.yay.marks, top: h.yay.top }],
    [
      "calendar",
      "the project manager",
      h.plan.top.length >= 2 ? over(share(h.plan.n), 0.025, 0.075) : 0,
      { top: h.plan.top, n: h.plan.n },
    ],
    ["yapper", "the yapper", long, { words: h.words, total: h.total }],
    [
      "therapist",
      "the therapist",
      h.asked >= 50 ? Math.min(over(h.asked / Math.max(1, h.got), 1, 1.6, ln), over(share(h.asked), 0.15, 0.25)) : 0,
      { asked: h.asked, got: h.got },
    ],
    ["mayor", "the mayor", h.groups >= 2 ? over(share(h.inGroups), 0.2, 0.6) : 0, { share: share(h.inGroups), groups: h.groups }],
    ["online", "the ipad kid", quick ? over(h.ms / 60000, 8, 1.5, ln) : 0, { ms: h.ms, under: h.under }],
    ["chill", "the spammer", h.again >= 20 ? over(h.again / h.turns, 0.06, 0.15) : 0, { again: h.again, record: h.record }],
    ["awake", "the insomniac", h.elsewhere ? 0 : over(share(h.night), 0.02, 0.06), { night: h.night, share: share(h.night) }],
  ].sort((a, b) => b[2] - a[2]);
  const [id, name, score, facts] = list[0];
  if (score >= 0.8) return { id, name, ...facts };
  // Nothing stands out. That is a type too.
  return h.emoji && h.word && EVERYBODY.test(h.emoji) && COMMON.test(h.word)
    ? { id: "basic", name: "the npc", emoji: h.emoji, word: h.word }
    : { id: "normal", name: "the undercover cop", of: list.length };
}
