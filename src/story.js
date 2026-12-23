// Turns the numbers into the conversation. Blue is the reader, who asks, gray the friend who answers. Every figure comes
// from src/stats.js.
// {name} and {quote} spans are what sharing hides until you turn them on. A word on the harmless list is not hidden.
// alone: what a line says instead in a shared picture, where nothing comes before it.
const fmt = (n) => Number(n).toLocaleString("en-US");
const N = (x, bold) => ({ name: x.label ?? x.name, ...(bold ? { bold } : {}) });
const Q = (quote) => ({ quote });
const B = (b) => ({ b });
const W = (x) => (x.safe ? x.word : Q(x.word));
export const MONTH = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];
const day = (d) => {
  const x = new Date(d);
  return `${MONTH[x.getMonth()].slice(0, 3)} ${x.getDate()}`;
};
const pct = (x) => `${Math.max(1, Math.round(x * 100))}%`;
const plural = (n, one, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;
const after = (ms) => {
  const m = ms / 60000;
  return m < 90
    ? plural(Math.max(1, Math.round(m)), "minute")
    : m < 2880
      ? plural(Math.round(m / 60), "hour")
      : plural(Math.round(m / 1440), "day");
};

/** "48 seconds", "4 minutes": how long an answer took. */
export const soon = (ms) => (ms < 90000 ? plural(Math.max(1, Math.round(ms / 1000)), "second") : after(ms));
const times = (n) => (n === 0 ? "0 times" : n === 1 ? "once" : n === 2 ? "twice" : `${fmt(n)} times`);

/** The first question, which stands typed in the field when the chat opens. A finished year is asked about by its number. */
export const askYear = (year, current = true) => `ok be honest, how much did i text ${current ? "this year" : `in ${year}`}?`;

/** "Today 6:37 PM", or the date the way Messages writes older ones: "Tue, Mar 3 at 9:12 PM". */
export function stampFor(t, now = null) {
  const d = new Date(t);
  // the thin space Messages has there
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(/\s(?=[AP]M)/, "\u202f");
  if (now != null && new Date(now).toDateString() === d.toDateString()) return ["Today", ` ${time}`];
  return [d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }), ` at ${time}`];
}

// The reader asks (blue, sent from the field by a click), and a friend answers (gray, always; the only other blue texts
// are the reader's own spam in "do i double text?"): the number first, then a short reply, chosen by the reader's own
// number.
const ask = (...text) => ({ me: text.length > 1 ? text : text[0], ask: true });
const say = (...text) => ({ them: text.length > 1 ? text : text[0] });
const P = (p) => (p.me ? "you" : p.label ? { name: p.label } : p.number ? "a number you never saved" : "somebody");
const NOBODY = /^\+?[\d\s().\u00a0-]{7,}/; // a phone number: nobody asks about it by its digits, and nobody pities it
const inGroup = (q, g) =>
  g.unnamed && (g.label === "a group chat" || NOBODY.test(g.label)) ? [`${q} in the group chat?`] : [`${q} in `, N(g), "?"];
const DAY = 86400000;
const LAUGH =
  /^(lo+l|lm+f?a+o+|(ha)+h?|(he|hi|ja|je|ji|rs|ха|хе){2,}\p{L}?|rofl|x+d+|k{4,}|mdr+|ptdr+|[哈呵嘿嘻]{2,}|[ㅋㅎ]{2,}|ه{2,})$/iu;
/** What a friend says to the emoji somebody sends the most. */
const JAB = {
  "😭": "u ok?",
  "😂": "how old are you.",
  "🤣": "how old are you.",
  "💀": "so dramatic.",
  "❤️": "you love everybody huh.",
  "🥰": "ok lover.",
  "😍": "calm down.",
  "🙏": "what do you want.",
  "👍": "ok dad.",
  "🔥": "drink some water.",
  "🥺": "does that work?",
  "😅": "why so nervous.",
  "🙃": "just say you're mad.",
  "👀": "mind your business.",
  "✨": "it was a normal day.",
  "😊": "that one is scary.",
  "🎉": "every day is a party huh.",
  "😎": "sure you are.",
  "🤔": "stop thinking.",
  "🙄": "attitude.",
  "😘": "ok lover.",
  "💕": "you love everybody huh.",
  "🫠": "go lie down.",
  "🤷": "make a decision.",
};

const slides = {
  open: () => [], // an empty chat: the first question stands typed in the field
  sent(w) {
    const every = Math.round((w.days * 16 * 60) / Math.max(1, w.sent));
    const back = fmt(w.received);
    const top = w.rank && !w.rank.hard ? w.rank.n : 100;
    const rate = w.sent / w.days;
    const heavy = every <= 20; // top: the rank at the end, so that the first jab and the last one agree
    return [
      ask(askYear(w.year, w.current)),
      say(`${fmt(w.sent)}.`), // the exact number, alone
      ...(w.sent
        ? [
            say(
              every < 1
                ? `${fmt(w.perDay)} a day. put the phone down.`
                : every <= 5
                  ? `one every ${every === 1 ? "minute" : `${every} minutes`} you were awake. put the phone down.`
                  : heavy
                    ? `one every ${every} minutes you were awake. go outside.`
                    : every <= 90
                      ? `one every ${every} minutes you were awake. ${top <= 10 ? "and you say you're busy." : "ok almost normal."}`
                      : rate >= 2 / 3
                        ? `${rate < 1 ? "not even one" : Math.round(rate)} a day. ${top <= 10 ? "and you say you're busy." : top <= 40 ? "ok almost normal." : "so quiet."}`
                        : `one every ${Math.max(2, Math.round(w.days / w.sent))} days. hello??`,
            ),
          ]
        : []),
      ...(w.received
        ? [
            say(
              w.sent > w.received * 1.15
                ? `you got ${back} back. they owe you ${fmt(w.sent - w.received)}.`
                : w.received > w.sent * 1.15
                  ? `you got ${back} back. ${heavy ? "they're worse." : "they're trying."}`
                  : `you got ${back} back. ${heavy ? "you're all this bad." : "fair."}`,
            ),
          ]
        : []), // nobody wrote back: no joke about it
    ];
  },
  most(w, told, o) {
    const m = w.most;
    const beats =
      m.beats === "all"
        ? "more than everyone else combined."
        : m.beats >= 2
          ? `more than your next ${["two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][m.beats - 2]} combined.`
          : "";
    const jab = !m.near
      ? ""
      : m.family
        ? "cute."
        : beats || m.mine === w.sent
          ? m.n / w.days < 3
            ? "cute."
            : "just move in together."
          : "of course.";
    const count = [`${fmt(m.n)} texts with `, N(m), `, ${fmt(m.mine)} from you.`];
    return [
      ask("who do i text the most?"),
      o.face(m),
      ...(beats ? [say(...count), say(`${beats} ${jab}`.trim())] : [say(...count, jab && ` ${jab}`)]),
      ...(m.ahead ? [say(`somebody you never saved got ${fmt(m.ahead)}.${m.quiet ? "" : " who is that."}`)] : []),
      ...(m.rows.length
        ? [
            say(
              ...m.rows.flatMap((c, i) => [
                `${i ? "\n" : ""}${m.place + i + 1}. `,
                c.number ? "somebody you never saved" : N(c),
                `, ${fmt(c.mine)}`,
              ]),
            ),
          ]
        : []),
    ];
  },
  reacts(w) {
    const x = w.reacts;
    const top = x.top[0];
    const n = fmt(top.n);
    return [
      { ...ask("how do i usually react?"), tap: top.kind, tapAfter: true },
      say(
        {
          like: `${n} thumbs up. ok dad.`,
          heart: `${n} hearts. softie.`,
          haha: `${n} hahas. you're too nice.`,
          bang: `${n} texts got your !!. relax.`,
          what: `${n} question marks. read it again.`,
          dislike: `${n} thumbs down. be nice.`,
        }[top.kind],
      ),
      ...(x.top.length > 1 ? [{ taps: x.top }] : []),
      ...(x.who && w.most?.list.length ? [say(N(x.who), ` got ${fmt(x.who.n)} reactions. save some for the others.`)] : []),
    ];
  },
  quick(w, told, o) {
    const x = w.quick;
    const s = w.slow?.ms >= w.quick.rest * 2 ? w.slow : null;
    const poor = s && NOBODY.test(s.label) ? ["poor thing."] : ["poor ", s && N(s), "."];
    return [
      ask("who do i answer the fastest?"),
      o.face(x),
      say(
        `${soon(x.ms)}. ${x.family ? "as you should." : x.ms < 60000 ? "were you holding the phone?" : x.ms < 300000 ? "so obvious." : "and that's you being fast."}`,
      ),
      ...(soon(x.ms) !== soon(x.rest)
        ? [say(`the others usually wait ${soon(x.rest)}`, ...(s ? [", and ", N(s), ` ${soon(s.ms)}. `, ...poor] : ["."]))]
        : s
          ? [say(N(s), ` waits ${soon(s.ms)}. `, ...poor)]
          : []),
    ];
  },
  left(w) {
    const x = w.left;
    return [
      ask("who did i leave on delivered?"),
      say(N(x), ` waited ${after(x.ms)}.`),
      say(`from ${day(x.t)} to ${day(x.end)}.`),
    ];
  },
  leftMe(w, told) {
    const x = w.leftMe;
    return [
      { ...ask(told.includes("left") ? "and who left me?" : "who left me on delivered?"), alone: "who left me on delivered?" },
      say(N(x), `. ${x.open ? plural(x.days, "day") : after(x.ms)}.`),
      say(x.open ? `since ${day(x.t)}. still delivered.` : `from ${day(x.t)} to ${day(x.end)}.`),
    ];
  },
  first(w) {
    const { share, list } = w.first;
    const who = (x) =>
      Math.round(x.share * 100) === 50 ? "even" : x.share > 0.5 ? `you, ${pct(x.share)}` : `them, ${pct(1 - x.share)}`;
    return [
      ask("do i always text first?"),
      say(
        share >= 0.55
          ? `${pct(share)} of the time. let them miss you.`
          : share <= 0.45
            ? `no, ${pct(1 - share)} of the time it's them. ${w.rank && !w.rank.hard && w.rank.n <= 40 ? "must be nice." : "text people."}`
            : "half the time. boring.",
      ),
      say(...list.flatMap((x, i) => [i ? "\n" : "", N(x), `: ${who(x)}`])),
    ];
  },
  word(w) {
    const { n, who, over, gap } = w.word;
    const next = w.word.next.slice(0, 2);
    const is = (...list) => list.includes(w.word.word);
    return [
      ask("what word do i use the most?"),
      { them: [W(w.word), "."] },
      ...(over
        ? [
            say(
              w.loss || over === "private"
                ? "of the ones i can say."
                : over === "name"
                  ? "names don't count."
                  : "that i can say out loud.",
            ),
          ]
        : []),
      say(`${times(n)}`, ...(who ? [`, ${who.share > 0.995 ? "all" : pct(who.share)} of them to `, N(who)] : []), "."),
      say(
        `${w.loss ? "makes sense." : LAUGH.test(w.word.word) ? "you did not laugh once." : n / w.days >= 3 ? "give it a rest." : w.sent < 500 ? "you barely speak." : is("ok", "okay", "kk", "yes", "yeah", "yea", "yep", "yup", "no", "nah", "nope", "sure", "fine") ? "riveting." : is("sorry", "sry") ? "we forgive you." : "we noticed."}`,
      ),
      ...(next[0] ? [say(...next.flatMap((x, i) => [`${i ? "\n" : ""}${gap ? "" : `${i + 2}. `}`, W(x), `, ${fmt(x.n)}`]))] : []),
    ];
  },
  phrase(w) {
    const x = w.phrase;
    return [
      ask("what do i say all the time?"),
      say(`${times(x.n)}${x.chats > 2 ? `, in ${x.chats} chats` : ""}:`),
      { them: [W(x), "."] },
      say(
        x.them
          ? `everyone else combined: ${fmt(x.them)}. it's ${x.them > x.n / 10 ? "mostly" : "just"} you.`
          : "nobody else says that. nobody.",
      ),
      ...(x.record.n >= 6 ? [say(`${x.record.n} times on ${day(x.record.t)}. what happened.`)] : []),
    ];
  },
  emoji(w) {
    if (w.emoji.none)
      return [
        ask("what emoji do i use the most?"),
        say("none."),
        say(`0 in ${fmt(w.sent)} texts. ${w.loss ? "fair enough." : "so serious."}`),
      ];
    const { emoji, n, next, who } = w.emoji;
    const bare = emoji.replace(/[\u{1F3FB}-\u{1F3FF}]/gu, "");
    const sad = /^(💔|😢|😞|😔|☹️?|🙁|😿|😩|😫)/u.test(emoji);
    const love = /^(❤|🧡|💛|💚|💙|💜|🖤|🤍|🤎|💖|💗|💓|💞|💘|💝|💕|🩷|🩵|🩶|🫶)/u.test(emoji);
    const all = who?.n === n;
    const one = who ? (who.n >= n / 2 ? who : null) : w.most?.near && w.most.mine === w.sent ? w.most : null;
    const jab = w.loss
      ? ["fair enough."]
      : love && !one && w.emoji.one
        ? ["softie."]
        : bare === "👍" && w.reacts?.top[0].kind === "like"
          ? ["still dad."]
          : love && one
            ? ["lucky ", N(one), "."]
            : n < 50
              ? ["don't hold back."]
              : [JAB[bare] ?? JAB[`${bare}\uFE0F`] ?? (sad ? "u ok?" : love ? JAB["❤️"] : "enough.")];
    return [
      ask("what emoji do i use the most?"),
      { them: emoji },
      say(times(n), ...(who ? [`, ${all ? "all" : fmt(who.n)} of them to `, N(who)] : []), "."),
      say(...jab),
      ...(next.length
        ? [say([w.emoji, ...next].map((x, i) => `${i ? "\n" : ""}${i + 1}. ${x.emoji}  ${fmt(x.n)}`).join(""))]
        : []),
    ];
  },
  double(w) {
    // The reader's own texts, one after the other like spam: what the other one saw. All of them, or the last fourteen,
    // with the time between them as Messages shows it. own: it can be read here, and a picture or a video that leaves
    // covers it.
    const x = w.double;
    const shown = x.texts.slice(-14);
    const out = x.n - shown.length;
    const spared = out ? ` i spared you ${out === 1 ? "one" : out}.` : "";
    const list = [ask("do i double text?")];
    if (shown.length) list.push(say("you tell me."), { stamp: stampFor(shown[0].t) });
    shown.forEach((m, i) => {
      if (i && m.t - shown[i - 1].t > 3600000) list.push({ stamp: stampFor(m.t) });
      list.push({
        me: [m.cover ? { own: m.quote, cover: m.cover } : Q(m.quote)],
        spam: true,
        typed: false,
        receipt: i === shown.length - 1,
      });
    });
    const jab =
      shown.length < 4 || shown.some((m) => m.cover)
        ? ""
        : // no joke beside a text that is not plainly harmless
          `${spared}${x.n >= 5 ? " chill. one was enough." : " ok that's allowed."}`;
    return [
      ...list,
      say(`${x.n} in a row to `, N(x), `.${jab}`),
      ...(!x.reply
        ? []
        : [
            x.reply.quote
              ? say(`${after(x.reply.after)} later: `, Q(`"${x.reply.quote}"`))
              : say(`took them ${after(x.reply.after)}.`),
          ]),
    ];
  },
  reply(w, told) {
    const x = w.reply;
    const every = Math.round(1 / x.share);
    const again = (told.includes("word") && x.word === w.word.word) || (told.includes("emoji") && x.word === w.emoji.emoji);
    return [
      ask("what's my go-to reply?"),
      say(`${times(x.n)}:`),
      { them: x.emoji ? x.word : [W(x), "."] },
      say(`${again ? "again. " : ""}${every >= 2 && every <= 10 ? `one in every ${every} answers. ` : ""}say something new.`),
    ];
  }, // one in 40 is no habit, so it is not said
  reacted(w) {
    const { best } = w.reacted;
    return [
      ask("what was my best text?"),
      say("this one."),
      { stamp: stampFor(best.t) },
      { me: [Q(best.quote)], typed: false, tap: { heart: "heart", haha: "haha", what: "what" }[best.kind[0]] ?? "bang" },
      say(
        `${best.n} reactions in `,
        N(best.in),
        `. ${best.n >= 8 ? "frame it." : best.n >= 5 ? "you peaked." : "we take those."}`,
      ),
    ];
  },
  group(w) {
    const x = w.group;
    const t = x.top[0];
    return [
      ask(...inGroup("who talks the most", x)),
      say(P(t), `. ${plural(t.n, "text")}. ${t.me ? "mute yourself." : "mute them."}`),
      say(...x.top.flatMap((p, i) => [`${i ? "\n" : ""}${i + 1}. `, P(p), `, ${fmt(p.n)}`])),
    ];
  },
  groupLoved(w) {
    const x = w.group.loved;
    return [
      { ...ask("who gets the most reactions?"), alone: inGroup("who gets the most reactions", w.group) },
      say(P(x), `. ${plural(x.n, "reaction")}${x.every > 1 ? `, one every ${x.every} texts` : ""}.`),
      say(x.every > 15 ? (x.me ? "don't get used to it." : "low bar.") : x.me ? "ok, popular." : "jealous?"),
    ];
  },
  typo(w) {
    const x = w.typo;
    return [
      ask("what do i always misspell?"),
      { them: `${x.word}.` },
      say(`${times(x.n)}. it's "${x.meant}". slow down.`),
      ...(x.next.length ? [say([x, ...x.next].map((y, i) => `${i ? "\n" : ""}${i + 1}. ${y.word}, ${fmt(y.n)}`).join(""))] : []),
    ];
  },
  sticker(w) {
    const x = w.sticker;
    const q = ask("what's my favorite sticker?");
    const few = x.n < 5;
    if (x.none) return [q, say("none."), say(w.loss ? "all good." : "they're free, you know.")];
    const to =
      x.to && (x.n === 1 || x.to.n > 1)
        ? [
            `${few ? ", " : ". "}${x.n === 1 ? "" : x.n === 2 ? "both " : `${x.to.n === x.n ? "all" : fmt(x.to.n)} of them `}to `,
            N(x.to),
          ]
        : []; // "one of them to Ana" says nothing
    return [
      q,
      { sticker: x.png ? { png: x.png } : { emoji: x.emoji } },
      say(times(x.n), ...to, `. ${few ? "so shy." : to.length ? "they get it." : "we get it."}`),
    ];
  },
  ours(w) {
    const x = w.ours;
    return [
      ask("do i have a secret word with someone?"),
      { them: [W(x), "."] },
      say(
        `in ${fmt(x.n)} texts with `,
        N(x),
        `. ${x.rest ? `${fmt(x.rest)} with everybody else.` : "zero with everybody else."} weirdos.`,
      ),
    ];
  },
  talking(w) {
    const x = w.talking;
    const q = ask("longest talking stage?");
    const short = x.days < 10;
    const on = x.end === "on";
    if (x.none)
      return [q, say(w.current ? "none this year." : `none in ${w.year}.`), say(w.loss ? "that's okay." : "who has time.")];
    const jab =
      !w.current && (on || x.end === "still" || x.end === "lately" || x.since >= 20)
        ? w.loss
          ? "that was a good time."
          : "did it last?"
        : x.end === "still"
          ? x.since >= 20
            ? "you still talk. good."
            : w.loss
              ? "good."
              : "don't fumble."
          : on
            ? w.loss
              ? "good."
              : x.days > 100
                ? "that's not a stage anymore."
                : "don't fumble."
            : x.since >= 20
              ? "you still talk. good."
              : w.loss
                ? "that was a good time."
                : short
                  ? "that was quick."
                  : { over: "then what happened.", slower: "then somebody got busy.", lately: "your move." }[x.end];
    return [
      q,
      say(
        N(x),
        `. ${x.new && !short ? "out of nowhere, " : ""}${x.quiet ? `${x.days - x.quiet} of ${x.days} days` : `${x.days} days${on && w.current ? "" : " straight"}`}${on && w.current ? " and counting" : ""}.`,
      ),
      say(`${fmt(x.n)} texts${x.end === "lately" ? `, until ${day(x.last)}` : ""}. ${jab}`),
    ];
  },
  fell(w) {
    const x = w.fell;
    const left = x.recent === 0 ? "zero" : x.now >= 1 ? fmt(Math.round(x.now)) : "almost none";
    const now = w.current ? `now ${left}` : `by ${MONTH[x.until.getMonth()]} ${left}`;
    return [
      ask("who fell off?"),
      say(
        N(x),
        `. ${x.id === w.talking?.id ? "again. " : ""}${x.peak} texts a day in ${MONTH[x.peakMonth.getMonth()]}. ${now}.${x.recent && w.current ? " say hi." : ""}`,
      ),
    ];
  },
  arcs(w) {
    const daily = (n) => (n >= 1 ? `${fmt(n)} a day.` : "less than one a day.");
    const used = new Set();
    const once = (...names) => {
      const t = names.find((x) => !used.has(typeof x === "string" ? x : JSON.stringify(x))) ?? names[0];
      used.add(typeof t === "string" ? t : JSON.stringify(t));
      return t;
    };
    let words = 0;
    let eras = 0;
    const named = new Set(); // who a title has said by name: "back to" somebody takes having been there
    const bold = (a, x, z = "") => [a && B(a), N(x, true), z && B(z)].filter(Boolean);
    const list = w.arcs.map((a, i) => {
      // no name without somebody who stood out
      const byWord = a.word && (!a.strong || (a.word.only > 0.85 && a.word.n >= 25 && words < 1 && a.kind !== "talking"));
      let title;
      let num = daily(a.perDay);
      if (a.kind === "quiet") {
        title = [B(once("the quiet part", "quiet again"))];
      } else if (a.kind === "plain") {
        title = [B(once("nothing to report", "still nothing"))];
        num = daily(a.allPerDay);
      } else if (byWord) {
        words++;
        eras++;
        title = [B("the "), a.word.safe ? B(a.word.word) : { quote: a.word.word, bold: true }, B(" era")];
        num = ['"', W(a.word), `" x${fmt(a.word.n)}.`];
      } else {
        const before = named.has(a.id);
        const the = /^the /i.test(a.label ?? a.name ?? "") ? "" : "the ";
        if (a.kind === "group")
          title = a.unnamed ? [B(once("the group chat era", "group chat, again"))] : bold(the, a, " administration");
        else if (a.kind === "most" && (before || a.share > 0.5)) title = bold(before ? "back to " : "mostly ", a);
        else if (a.kind === "talking") title = bold("", a, " season");
        else
          title = before
            ? bold("", a, ", again")
            : a.days < 32
              ? bold(the, a, " weeks")
              : bold(the, a, eras++ ? " months" : " era");
        if (a.kind === "talking") num = `${fmt(a.n)} texts.`;
        else if (a.word) num = ['"', W(a.word), `" x${fmt(a.word.n)}.`];
        if (!a.unnamed) named.add(a.id);
      }
      return { them: [B(`${i + 1}. `), ...title, `\n${day(a.start)} to ${day(a.end)}. `, ...[num].flat()], quick: true };
    });
    return [
      ask("sum up my year."),
      say(`${list.length} arcs.`),
      ...list,
      say(list.length >= 5 ? "exhausting." : "that's the whole year."),
    ];
  },
  // For a year too short for the slides above.
  streak: (w) => [ask("longest streak?"), say(`${w.streak.days} days in a row with `, N(w.streak), ". take a day off.")],
  starts: (w) => [
    ask("who texts first?"),
    say(
      w.startShare > 50
        ? `you, ${w.startShare}% of the time. let them miss you.`
        : w.startShare < 50
          ? `them, ${100 - w.startShare}% of the time. text people.`
          : "half and half. boring.",
    ),
  ],
  rank(w) {
    const r = w.rank;
    const whole = r.hard ? Math.floor(r.middle) : Math.ceil(r.middle);
    // The half that makes the point: who is over the middle hears that others send less, who is under it that others send more.
    const half = r.hard
      ? `more than ${whole > 1 ? `${fmt(whole)} a day` : whole ? "one a day" : `one every ${Math.ceil(1 / r.middle)} days`}`
      : r.middle >= 1
        ? `fewer than ${fmt(whole)} a day`
        : "less than one a day";
    return [
      ask("how do i compare to everyone else?"),
      say(
        r.hard
          ? `about ${r.n}% of ${r.age ? `${r.age}-year-olds` : "people"} text more than you. say something.`
          : `about top ${r.n}%${r.age ? ` for age ${r.age}` : ""}. ${r.n <= 10 ? "log off." : r.n <= 40 ? "respectable." : "painfully normal."}`,
      ),
      say(`half ${r.age ? `of all ${r.age}-year-olds send` : "the planet sends"} ${half}.`),
    ];
  },
  type(w) {
    const x = w.type;
    const said = (list) => list.map((k) => `"${k.word}" ${times(k.n)}`).join(", ") + ".";
    const few = (n) => (n >= 9.95 ? Math.round(n) : n.toFixed(1).replace(".0", ""));
    const proof = {
      unavailable: () => [
        x.late && `you said sorry for answering late ${times(x.late)}. just answer.`,
        x.words && `your average text is ${few(x.words)} words. use more.`,
      ],
      annoyed: () => [x.top.length && `${said(x.top)} deep breaths.`, x.day && `worst on ${x.day.toLowerCase()}s.`],
      sunshine: () => [x.marks >= 100 ? `${fmt(x.marks)} exclamation marks. breathe.` : x.top.length && said(x.top)],
      calendar: () => [`${said(x.top)} ok boss.`],
      yapper: () => [
        `${few(x.words)} words a text. get to the point.`,
        `you typed ${fmt(x.total)} words ${w.current ? "this year" : `in ${w.year}`}.`,
      ],
      therapist: () => [`${fmt(x.asked)} questions asked, ${fmt(x.got)} back. how does that make you feel.`],
      mayor: () => [`${pct(x.share)} of your texts go to group chats. you talk in ${x.groups} of them. leave one.`],
      online: () => [`you answer in ${soon(x.ms)}. do you blink?`],
      chill: () => [`${times(x.again)} you texted again before they answered. let them type.`],
      awake: () => [`${fmt(x.night)} texts after midnight. take a nap.`],
      basic: () => [`${x.emoji} and "${x.word}". that's the whole personality.`],
      normal: () => ["what are you hiding."],
    }
      [x.id]()
      .filter(Boolean);
    return [ask("so what kind of texter am i?"), say(`${x.name}.`), ...proof.slice(0, 2).map((line) => say(line))];
  },
  // The card is the answer. It opens by itself, with the ways to send it.
  recap: (w, ids, o) => [
    { ...ask("can i post this?"), alone: "how was my year?" },
    w.most?.near && ids.includes("most")
      ? { ...say("yes. send it to ", N(w.most), " first."), alone: "like this." }
      : { ...say("yes. here."), alone: "like this." },
    ...(o.card ? [{ card: o.card, fx: "confetti" }, { again: "Replay" }] : []),
  ],
};

/**
 * What plays by itself, only where it makes the joke stronger: an effect of Messages (fx) on one of the answers. 0 is the
 * first bubble with words. All other answers are calm, and the card with its confetti stays the largest. The friend never
 * reacts to its own text, only to a question (back), where that is funny.
 */
const SHOW = {
  sent: () => ({ 0: { fx: "loud" } }),
  word: () => ({ 0: { fx: "echo" } }),
  // the reaction that this friend gets the most, large, and then small on the question
  groupLoved: ({ group: { loved: x } }) => ({ 0: { fx: "love", sign: x.kind, back: x.kind } }),
  phrase: () => ({ 1: { fx: "loud" } }),
  ours: () => ({ 0: { fx: "ink" } }), // a secret word comes out from under the ink
  rank: ({ rank: r }) => !r.hard && r.n <= 10 && { 0: { fx: "loud" } },
};
/** The large ones: never two in a row, and none in a year in which somebody died. */
export const LARGE = ["loud", "echo", "love", "confetti"];
function show(w, { id, items }) {
  const said = items.filter((x) => x.them != null);
  if (!w.loss) for (const [i, how] of Object.entries(SHOW[id]?.(w) || {})) if (said[i]) Object.assign(said[i], how);
}

// The questions, in order. Each one is asked when the year has an answer to it, and there is no limit.
const ORDER = [
  "sent",
  "most",
  "reacts",
  "quick",
  "left",
  "leftMe",
  "double",
  "word",
  "group",
  "groupLoved",
  "emoji",
  "reacted",
  "phrase",
  "typo",
  "first",
  "reply",
  "sticker",
  "ours",
  "talking",
  "fell",
  "arcs",
];
/** The questions that this year has an answer to. */
const asked = (w) =>
  ORDER.filter(
    (id) => ({ sent: true, groupLoved: !!w.group?.loved, reacted: !!w.reacted?.best, arcs: w.arcs?.length >= 2 })[id] ?? !!w[id],
  );

/** The slides a reader can turn on or off, in order. */
export const CHOICES = [...ORDER.slice(1), "rank", "type"]; // "sent" is the first question, and always there

/**
 * The slides this year has data for, in order. The first one is only the first line, and waits for the first click. skip:
 * ids the reader turned off. pick: slides the reader asked for. card: gives the picture of the card. photo: gives the
 * photo of a person, or null.
 */
export function buildStory(
  w,
  { now = Date.now(), where = "Only on this Mac", lock = true, skip = [], pick = {}, card = null, photo = () => null } = {},
) {
  const order = asked(w);
  const o = {
    card,
    face: (p) => (
      photo(p.id),
      {
        /* asked for now, so that it is there when the bubble lands */ face: { id: p.id, name: p.name, label: p.label ?? p.name },
        photo: () => photo(p.id),
      }
    ),
  };
  // Fill up to seven slides from the plain counts when the data is thin.
  const spare = [
    ["streak", w.streak.days >= 3],
    ["starts", w.sent >= 50 && !w.first && pick.first !== "skip"],
  ]
    .filter(([, ok]) => ok)
    .map(([id]) => id);
  while (order.length < 6 && spare.length) order.push(spare.shift());
  const ids = [
    "open",
    ...order.filter((id) => id === "sent" || !skip.includes(id)),
    ...(w.rank ? ["rank"] : []),
    ...(w.type ? ["type"] : []),
    "recap",
  ];
  const story = ids.map((id) => ({ id, items: slides[id](w, ids, o) }));
  for (const s of story) show(w, s);
  // a number that was never saved has more
  for (const s of story)
    if (w[s.id]?.saved) s.items.splice(s.items.findIndex((x) => x.face) + 1, 0, say("of the people you saved."));
  story[0].items.unshift({ service: ["imsg wrapped", where], lock }, { stamp: stampFor(now, now) });
  return story;
}
