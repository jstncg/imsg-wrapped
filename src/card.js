// The card at the end: the year as one 1080 x 1920 picture made to be posted. It is a chat and nothing else: the ground,
// the bubbles and the type of Messages, flat, at most seven facts, each a small label and one value. Every text begins at
// one of the edges L. When it feels empty, that is right.
import { bubblePath } from "./thread.js";

/** Where people get it. One place, because the name can still change. */
export const DOMAIN = "imsgwrapped.com";

const W = 1080;
const H = 1920;
const SIDE = 80;
const P = 56;
const L = SIDE + P;
const E = W - L;
const WIDE = W - 2 * SIDE; // SIDE: the margin, P: the padding of a bubble
const SMALL = 36;
const NAME = 48;
const PERSON = 48;
const FACE = 30;
const ROW = 82;
const VALUE = 56;
const TITLE = 88;
const COUNT = 212;
const REG = 400;
const BOLD = 700;
const GAP = 20;
const TURN = 40;
const HEAD = 56;
const SENT = 312;
const TOP = 344;
// TURN: more room where the sender changes, like in Messages. PERSON, FACE, ROW: the name of a person, the radius of the
// photo and the height of the line. Three names of the size of VALUE beside large photos look bigger than one value alone.
// HEAD: the radius of the reader's photo, SENT: the height of the blue bubble. TOP and FOOT leave as much free above the
// photo as below the last line, with the words under what Instagram puts at the top
const FOOT = 1616;
// Read off the real Messages, docs/messages-spec.md: ground, received bubble, sent bubble at the bottom of the screen,
// text. sub: small text that stays readable on gray.
const COLOR = {
  light: { bg: "#ffffff", gray: "#e9e9eb", blue: "#0083ff", ink: "#000000", sub: "#636366" },
  dark: { bg: "#000000", gray: "#262629", blue: "#008fff", ink: "#ffffff", sub: "#98989f" },
};
const fmt = (n) => Number(n).toLocaleString("en-US");

/**
 * w: the numbers of src/stats.js. face: gives the photo of a person or null. me: the name of the reader, for the initials
 * when nobody has a photo of them. names: turned off, nobody is on it. log gets every text and photo with its box, for the
 * checks.
 */
export async function cardImage(w, { dark = false, names = true, face = async () => null, me = "", log = [] } = {}) {
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d");
  const K = COLOR[dark ? "dark" : "light"];
  // In the page while it draws, because only there Safari and the Mac app smooth the letters like Apple does.
  cv.setAttribute("aria-hidden", "true");
  for (const [k, v] of Object.entries({ position: "fixed", left: "-99999px", top: "0", "-webkit-font-smoothing": "antialiased" }))
    cv.style.setProperty(k, v);
  document.body.append(cv);
  const width = (s, size, weight) => {
    c.font = `${weight} ${size}px -apple-system, BlinkMacSystemFont, system-ui, sans-serif`;
    return c.measureText(s).width;
  };
  /**
   * Text by its left edge, or by its right one. Too long for max, it gets smaller, down to least, and then it loses its
   * end. middle: smaller, it stays in the middle of its row.
   */
  const say = (s, x, y, size, weight, color, { max = Infinity, least = 26, middle = false, right = false, box = null } = {}) => {
    let t = s;
    const full = size;
    while (size > least && width(t, size, weight) > max) size -= 1;
    if (middle) y -= (full - size) * 0.36;
    while (width(t, size, weight) > max && [...t].length > 2) t = `${[...t.replace(/…$/, "")].slice(0, -1).join("").trimEnd()}…`;
    const tw = width(t, size, weight);
    const x0 = right ? x - tw : x;
    c.fillStyle = color;
    c.fillText(t, x0, y);
    log.push({ text: t, size, box, x0, x1: x0 + tw, y0: y - size * 0.72, y1: y + size * 0.04 });
    return tw;
  };
  const bubble = (x, y, bw, bh, color, tail = null) => {
    c.save();
    c.translate(x, y);
    c.scale(3, 3);
    bubblePath(c, bw / 3, bh / 3, tail, Math.min(66, bh * (bh < 140 ? 0.496 : 0.325)) / 3);
    c.restore();
    c.fillStyle = color;
    c.fill();
    return [x, y, x + bw, y + bh];
  };
  const photo = (img, name, x, y, r, id = "") => {
    log.push({ text: "(photo)", id, size: 2 * r, box: null, x0: x - r, x1: x + r, y0: y - r, y1: y + r });
    c.save();
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.clip();
    if (img) {
      const k = (2 * r) / Math.min(img.naturalWidth, img.naturalHeight);
      const iw = img.naturalWidth * k;
      const ih = img.naturalHeight * k;
      c.imageSmoothingQuality = "high";
      c.drawImage(img, x - iw / 2, y - r - (ih - 2 * r) * 0.32, iw, ih);
    } else {
      // the initials Messages would show, or a head
      const t = String(name ?? "")
        .trim()
        .split(/\s+/)
        .filter((p) => /^\p{L}/u.test(p))
        .map((p) => [...p][0])
        .filter((x, i, all) => !i || i === all.length - 1)
        .join("")
        .toUpperCase();
      c.fillStyle = "#8e8e93";
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
      if (t) {
        const z = r * 0.86;
        const tw = width(t, z, BOLD);
        c.fillStyle = "#fff";
        c.fillText(t, x - tw / 2, y + z * 0.36);
      } else {
        c.fillStyle = "#fff";
        c.beginPath();
        c.arc(x, y - r * 0.2, r * 0.36, 0, 7);
        c.fill();
        c.beginPath();
        c.ellipse(x, y + r * 0.92, r * 0.68, r * 0.58, 0, 0, 7);
        c.fill();
      }
    }
    c.restore();
  };

  // The people by the texts sent to them, the number that is shown, also after the reader has put somebody else on the
  // slide. A phone number is nobody's name, and it is private.
  const people = w.most ? [w.most, ...w.most.list].sort((a, b) => (b.mine ?? b.n) - (a.mine ?? a.n)).slice(0, 3) : [];
  const named = (p) => names && !/^\+?[\d\s().-]{7,}$|@/.test(p.name);
  const photos = await Promise.all(people.map((p) => (named(p) ? face(p.id) : null)));
  const word = w.word && (names || w.word.safe) ? w.word : null;
  const tiles = [
    word && ["top word", word.word, fmt(word.n)],
    w.emoji?.n >= 10 && ["top emoji", w.emoji.emoji, fmt(w.emoji.n)],
    w.streak?.days >= 3 && [
      "day streak",
      fmt(w.streak.days),
      named(w.streak) && w.streak.name
        ? `with ${people.find((p) => p.name === w.streak.name)?.short ?? w.streak.label}`
        : "one person",
    ],
    // label, value, and small under it how often, or with whom, by the name that the list above has: the streak is with one person
  ].filter(Boolean);
  const rows = [people.length && "people", tiles.length && "tiles", w.type && "type"].filter(Boolean);
  const high = { people: 122 + ROW * people.length, tiles: 236, type: 186 };
  const end = TOP + SENT + (rows.length ? TURN - GAP : 0) + rows.reduce((a, r) => a + GAP + high[r], 0);
  const free = FOOT - GAP - end;
  const drop = Math.round(free * (free > 160 ? 0.3 : 0.5));
  const foot = FOOT - drop;
  // with less to say its two ends come closer, both as far. A little room goes to the edges alone, and the last line stays
  // right under the bubbles
  let y = TOP + drop;

  c.fillStyle = K.bg;
  c.fillRect(0, 0, W, H);
  const mine = names ? await face("me") : null;
  const rank = w.rank && !w.rank.hard ? `about top ${w.rank.n}%` : null;
  const line = y - 60;
  // One line on the two edges of the grid, like the last one: the words where every text begins, and the reader's photo
  // where the bubbles end. Without a photo the initials, and without a name the words alone.
  say(`my ${w.year}`, L - 5, line, TITLE, BOLD, K.ink);
  if (mine || (names && me)) photo(mine, me, W - SIDE - HEAD, line - 31, HEAD, "me");
  {
    const box = bubble(SIDE, y, WIDE, SENT, K.blue, "right");
    say("texts sent", L, y + 74, SMALL, REG, "#fff", { box });
    if (rank) say(rank, E, y + 74, SMALL, BOLD, "#fff", { right: true, box });
    say(fmt(w.sent), L - 8, y + 258, COUNT, BOLD, "#fff", { max: E - L + 8, box });
    y += SENT + TURN;
  }
  for (const row of rows) {
    const h = high[row];
    // right above the last line it is one group with the smiley, and only the last bubble of a group has the tail
    const tail = row === rows.at(-1) && y + h + GAP < foot ? "left" : null;
    if (row === "people") {
      const box = bubble(SIDE, y, WIDE, h, K.gray, tail);
      say("most texted", L, y + 74, SMALL, REG, K.sub, { box });
      // The texts sent to them, like the count above. All that went back and forth would add up to more than it.
      people.forEach((p, i) => {
        const cy = y + 128 + i * ROW;
        const x = L + 2 * FACE + 22;
        const n = say(fmt(p.mine ?? p.n), E, cy + 13, SMALL, REG, K.sub, { right: true, box });
        photo(photos[i], named(p) ? p.name : "", L + FACE, cy, FACE);
        say(named(p) ? (p.short ?? p.label) : `#${i + 1}`, x, cy + 17, PERSON, BOLD, K.ink, {
          max: E - n - 30 - x,
          least: 40,
          middle: true,
          box,
        });
      });
    } else if (row === "tiles") {
      const tw = (WIDE - (tiles.length - 1) * GAP) / tiles.length;
      const Q = P;
      tiles.forEach(([label, value, under], i) => {
        const x = SIDE + i * (tw + GAP);
        const box = bubble(x, y, tw, h, K.gray, i ? null : tail);
        say(label, x + Q, y + 74, SMALL, REG, K.sub, { box });
        if (label === "top emoji") {
          c.font = `62px "Apple Color Emoji"`;
          c.fillStyle = "#000";
          c.fillText(value, x + Q - 4, y + 146);
        } else say(value, x + Q, y + 142, VALUE, BOLD, K.ink, { max: tw - Q - 24, box });
        say(under, x + Q, y + 196, SMALL, REG, K.sub, { max: tw - Q - 22, least: 30, box });
      });
    } else {
      const box = bubble(SIDE, y, WIDE, h, K.gray, tail);
      say("texter type", L, y + 74, SMALL, REG, K.sub, { box });
      say(w.type.name, L, y + 142, VALUE, BOLD, K.ink, { max: E - L, box });
    }
    y += h + GAP;
  }
  // The last line is a small chat: a smiley from them, and the address, sent. Real bubbles of Messages with one line, k
  // times as large.
  const k = NAME / 17;
  const last = (text, me) => {
    const tw = width(text, NAME, REG);
    const bw = Math.max(48 * k, tw + 28 * k);
    const x = me ? W - SIDE - bw : SIDE;
    c.save();
    c.translate(x, foot);
    c.scale(k, k);
    bubblePath(c, bw / k, 40.33, me ? "right" : "left");
    c.restore();
    c.fillStyle = me ? K.blue : K.gray;
    c.fill();
    say(text, x + (bw - tw) / 2, foot + 26.05 * k, NAME, REG, me ? "#fff" : K.ink, { box: [x, foot, x + bw, foot + 40.33 * k] });
  };
  last(":)", false);
  last(DOMAIN, true);
  const blob = await new Promise((r) => cv.toBlob(r, "image/png"));
  cv.remove();
  return blob;
}
