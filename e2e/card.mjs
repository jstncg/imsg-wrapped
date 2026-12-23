// Runs in the page: draws the card for people it could go wrong for and says what touches, falls out, is out of line or is
// too small to read.
// Returns [problems, pictures]. shots: also give the pictures, as data URLs, to look at.
export async function cardProblems({ shots = false } = {}) {
  const { cardImage } = await import("/src/card.js");
  const { rankOf } = await import("/src/rank.js");
  const out = [];
  const pictures = {};
  const seen = [];
  const photo = async (n) => {
    const i = new Image();
    i.src = `/src/faces/${n}.jpg`;
    await i.decode();
    return i;
  };
  const maya = await photo("maya");
  const who = (name, n, short = name.split(" ")[0]) => ({ id: name, name, label: short, short, n: 2 * n, mine: n });
  const most = (first, ...list) => ({ ...first, list });
  const said = (word, n, safe = true) => ({ word, n, safe, next: [] });
  const base = (o = {}) => {
    const w = {
      year: 2026,
      days: 355,
      sent: 23897,
      type: { name: "emotionally unavailable" },
      most: most(who("Maya Chen", 9346), who("Jordan", 3789), who("Theo", 1903)),
      word: said("lol", 2078),
      emoji: { emoji: "\u{1F62D}", n: 896 },
      streak: { name: "Maya Chen", label: "Maya", days: 354 },
      ...o,
    };
    w.rank = o.rank === null ? null : rankOf(w, "age" in o ? o.age : 22);
    return w;
  };
  const cases = {
    heavy: base(),
    million: base({
      sent: 1204993,
      most: most(who("Maximiliana Featherstonehaugh", 604821), who("Bartholomew", 12382), who("Christopher", 9120)),
      word: said("congratulations", 12078),
      emoji: { emoji: "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}\u200D\u{1F466}", n: 9 },
      streak: { name: "Maximiliana F", label: "Maximiliana", days: 366 },
      type: { name: "annoyed all the time" },
    }),
    quiet: base({
      sent: 700,
      age: 30,
      most: most(who("Mom \u2764\uFE0F", 320, "Mom \u2764\uFE0F")),
      streak: { days: 40 },
      type: { name: "basic" },
    }),
    "no age": base({ sent: 9000, age: null }),
    "no rank": base({ rank: null }),
    two: base({ most: most(who("Ana", 90), who("Ben", 12)) }),
    few: base({ sent: 60, emoji: null, streak: { days: 1 }, type: null }),
    none: base({ emoji: null, streak: null, word: null, most: null, type: null, rank: null }),
    alone: base({ most: null }),
    number: base({ most: most(who("+1 416-555-0199", 301, "+1 416-555-0199")) }),
    chinese: base({ most: most(who("\u9648\u5927\u6587", 9120)), word: said("\u54C8\u54C8", 912) }),
    private: base({ word: { ...said("landlord", 40, false), next: [said("door", 12)] } }),
    "long names": base({
      sent: 143720,
      most: most(
        who("Maximiliana Featherstonehaugh", 104821, "Maximiliana Featherstoneha\u2026"),
        who("grandma from the island", 12382, "grandma from the island"),
        who("\u0645\u062D\u0645\u062F \u0639\u0628\u062F \u0627\u0644\u0631\u062D\u0645\u0646", 912),
      ),
      streak: { name: "grandma from the island", label: "grandma from the island", days: 366 },
    }),
    "two Mayas": base({
      most: most(who("Maya Rodriguez", 9346, "Maya R."), who("Maya Chen", 3789, "Maya C.")),
      streak: { name: "Maya Rodriguez", label: "Maya Rodriguez", days: 354 },
    }),
    order: base({ most: { ...who("Maya", 2130), list: [who("Jordan", 3195), who("Theo", 2840)] } }),
  };
  for (const [name, w] of Object.entries(cases))
    for (const names of [true, false])
      for (const dark of name === "heavy" ? [true, false] : [true]) {
        const faces = ["heavy", "two", "million"].includes(name);
        const log = [];
        const blob = await cardImage(w, { dark, names, log, face: async () => (faces ? maya : null) });
        const say = (what) => out.push(`${name}${names ? "" : ", no names"}: ${what}`);
        if (shots)
          pictures[`${name}${names ? "" : " bare"}${dark ? "" : " light"}`] = await new Promise((r) => {
            const f = new FileReader();
            f.onload = () => r(f.result);
            f.readAsDataURL(blob);
          });
        for (const t of log) {
          if (/undefined|NaN|null|\[object/.test(t.text)) say(`says "${t.text}"`);
          if (t.x0 < 80 || t.x1 > 1000 || t.y0 < (t.text === "(photo)" ? 190 : 220) || t.y1 > 1856)
            say(`"${t.text}" is where Instagram covers it, or at the edge`); // words keep more room at the top than a round photo
          if (t.box && (t.x0 < t.box[0] + 24 || t.x1 > t.box[2] - 20 || t.y0 < t.box[1] + 14 || t.y1 > t.box[3] - 14))
            say(`"${t.text}" is too near the edge of its bubble`);
          if (t.size < 26) say(`"${t.text}" is too small`);
          for (const u of log)
            if (log.indexOf(u) > log.indexOf(t) && t.x0 < u.x1 + 12 && u.x0 < t.x1 + 12 && t.y0 < u.y1 + 6 && u.y0 < t.y1 + 6)
              say(`"${t.text}" touches "${u.text}"`);
        }
        // The names are smaller than a value that stands alone, with photos as high as their line. A long name is as easy
        // to read as the others and stands in the middle of its photo, and so does the small print.
        for (const t of log) {
          const face = t.x0 === 218 && log.find((u) => u.text === "(photo)" && u.x0 === 136 && u.y0 < t.y1 && u.y1 > t.y0);
          if (face && (t.size < 40 || t.size > 48 || face.size > 1.3 * 48 || Math.abs((t.y0 + t.y1 - face.y0 - face.y1) / 2) > 2))
            say(`the name "${t.text}" is out of line: ${t.size}, ${(t.y0 + t.y1 - face.y0 - face.y1) / 2}`);
          if (/^with /.test(t.text) && t.size < 30) say(`"${t.text}" is too small`);
        }
        if (name === "two Mayas" && names && !log.some((t) => t.text === "with Maya R."))
          say("the streak and the list call the same person by two names");
        // The top: "my 2026" at the left edge of all text, always at the same place, and the reader's photo beside it, in
        // the middle of the letters and in line with the right edge of the bubbles.
        const words = log.find((t) => t.text === "my 2026");
        const mine = log.find((t) => t.text === "(photo)" && t.y0 < words.y1);
        const low = Math.max(...log.map((t) => t.box?.[3] ?? 0));
        if (words.size !== 88 || words.x0 !== 131) say(`"my 2026" is not large at the left edge: ${words.size}, ${words.x0}`);
        if (!!mine !== (faces && names)) say(mine ? "the reader's photo is on it" : "the reader's photo is missing");
        if (mine && (mine.x1 !== 1000 || Math.abs((mine.y0 + mine.y1) / 2 - (words.y1 - 3.5 - 31)) > 3))
          say(`the reader's photo is out of line: ${mine.x1}, ${mine.y0}`);
        if (Math.abs(Math.min(...log.map((t) => t.y0)) - (1920 - low)) > (mine ? 8 : 36))
          say(`not the same room above and below: ${Math.min(...log.map((t) => t.y0))}, ${1920 - low}`);
        if (!names && log.some((t) => /Maya|Maxi|Mom|416|Jordan|Bart|landlord|grandma/.test(t.text)))
          say("somebody is still on it");
        const sizes = new Set(log.filter((t) => t.text !== "(photo)").map((t) => t.size));
        if (name === "heavy" && sizes.size > 5) say(`too many sizes of text: ${[...sizes]}`);
        if (log.some((t) => /416|@/.test(t.text))) say("a phone number is on it");
        const counts = log
          .filter((t) => /^[\d,]+$/.test(t.text) && t.size === 36 && t.x1 > 900 && t.y0 > 700)
          .map((t) => +t.text.replace(/,/g, ""));
        if (counts.some((n, i) => i && n > counts[i - 1])) say(`the people stand in the wrong order: ${counts}`);
        if (!names && !w.word?.safe && log.some((t) => t.text === "top word")) say("another word is called the top word");
        if (blob.size < 20000) say("the picture is empty");
        seen.push(name);
      }
  // Nobody has a photo of the reader: the initials stand there, and nothing when names are off or the name is not known.
  for (const [names, me, want] of [
    [true, "Alex Kim", true],
    [false, "Alex Kim", false],
    [true, "", false],
  ]) {
    const log = [];
    await cardImage(base(), { names, me, log });
    if (log.some((t) => t.id === "me" && t.x1 === 1000) !== want)
      out.push(`the initials of the reader, names ${names ? "on" : "off"}, "${me}": ${want ? "missing" : "there"}`);
  }
  return [out, pictures];
}
