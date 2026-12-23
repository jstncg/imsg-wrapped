// Counts a year off the main thread, so the thread on screen keeps moving. Keeps the messages for a recount when
// somebody is hidden or swapped.
import { computeWrap } from "./stats.js";
import { ageOf } from "./rank.js";

const KIND = ["heart", "like", "dislike", "haha", "bang", "what", "other"]; // Messages numbers them 2000 to 2005
/**
 * The bytes of a year, as readYear in mac/Year.swift writes them, as a list of texts. Each is a small object that looks
 * its fields up in the columns, because half a million whole ones, and the JSON they came in, took more than a gigabyte.
 */
export function unpack(raw) {
  const size = new DataView(raw).getUint32(4, true);
  const d = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 8, size)));
  const { n, chats, names, ri, rk, rm, rw } = d;
  const begin = (8 + size + 7) & ~7;
  let at = 0;
  const columns = raw.slice(begin, begin + 16 * n + 3 * ((4 * n + 7) & ~7) + ((n + 7) & ~7));
  const column = (Kind) => {
    const a = new Kind(columns, at, n);
    at = (at + a.byteLength + 7) & ~7;
    return a;
  }; // a copy without the words, which can then go
  const t = column(Float64Array);
  const read = column(Float64Array);
  const c = column(Uint32Array);
  const w = column(Int32Array);
  const long = column(Uint32Array);
  const f = column(Uint8Array);
  const words = (from, to) => new TextDecoder("utf-8", { ignoreBOM: true }).decode(new Uint8Array(raw, from, to - from));
  const x = words(begin + at, begin + at + d.plain);
  const y = words(begin + at + d.plain, raw.byteLength);
  class Text {
    constructor(i, text) {
      this.i = i;
      this.chatId = chats[c[i]].id;
      this.text = text;
      this.h = this.day = 0;
    } // h, day: stats.js puts them there
    get t() {
      return t[this.i];
    }
    get me() {
      return (f[this.i] & 1) === 1;
    }
    get dl() {
      return (f[this.i] & 2) === 2;
    }
    get who() {
      const k = w[this.i];
      return k < 0 ? "" : names[k];
    }
    get read() {
      const ms = read[this.i];
      return ms < 0 ? undefined : t[this.i] + ms;
    }
    get chat() {
      return chats[c[this.i]].name;
    }
    get group() {
      return chats[c[this.i]].group;
    }
    get handle() {
      return chats[c[this.i]].handle;
    }
    get first() {
      return chats[c[this.i]].first;
    }
    get saved() {
      return chats[c[this.i]].saved;
    }
    get unnamed() {
      return chats[c[this.i]].unnamed;
    }
  }
  const out = new Array(n);
  let p = 0;
  let q = 0;
  for (let i = 0; i < n; i++) {
    const l = long[i];
    if (f[i] & 4) {
      out[i] = new Text(i, y.slice(q, q + l));
      q += l;
    } else {
      out[i] = new Text(i, x.slice(p, p + l));
      p += l;
    }
  }
  for (let i = 0; i < ri.length; i++) (out[ri[i]].re ||= []).push({ k: KIND[rk[i]], me: rm[i] === "1", who: names[rw[i]] ?? "" });
  return { ...d, all: out };
}

let all = [];
let base = {};
let contacts;
let seen;
let since;
let until;
/** Counts the year. early: gets the part that answers the first question, long before the rest is counted. */
export function answer(m, early) {
  if (m.raw) {
    // no year but an error, with the way in when there is no access
    if (new Uint8Array(m.raw, 0, 1)[0]) return JSON.parse(new TextDecoder().decode(m.raw));
    const d = unpack(m.raw);
    contacts = d.contacts;
    seen = d.seen;
    since = d.since;
    until = d.until;
    all = d.all;
    base = {
      year: d.year,
      owner: d.owner,
      age: d.born != null ? ageOf(d.born) : null,
      earlier: d.earlier,
      stickers: d.stickers?.map((x) => ({
        n: x.n,
        png: `data:image/png;base64,${x.png}`,
        to: x.to.map(([c, n]) => ({ id: d.chats[c].id, n })),
      })),
    };
  }
  const wrap = computeWrap(all, {
    ...base,
    ...m.opts,
    first: early && m.raw ? (part) => part.total && early({ wrap: part, contacts, seen, since, until }) : undefined,
  });
  // the counting leaves the words of every text there, 100 MB of them with half a million texts
  for (const m of all) if (m.words) m.words = undefined;
  return wrap.total ? { wrap, contacts, seen, since, until } : { error: "empty" };
}
/**
 * The first use of a font reads it from the disk, and the one with the emoji has 190 MB: up to half a second on a slow
 * Mac. Here, on the side, that holds up nobody.
 */
function warm() {
  try {
    const c = new OffscreenCanvas(480, 480).getContext("2d");
    for (const font of [`72px -apple-system`, `340px "Apple Color Emoji"`]) {
      c.font = font;
      for (const x of ["😂", "❤️", "👍", "😭", "💀", "🙏🏽", "👨‍👩‍👧"]) c.fillText(x, 20, 380);
    }
    c.getImageData(0, 0, 1, 1);
  } catch {
    /* the page does it when it comes to that */
  }
}
if (typeof WorkerGlobalScope !== "undefined") {
  setTimeout(warm);
  self.onmessage = (e) => {
    let r;
    try {
      r = answer(e.data, (part) => self.postMessage({ id: e.data.id, part: true, ...part }));
    } catch (err) {
      r = { error: String(err?.message || err) };
    }
    self.postMessage({ id: e.data.id, ...r });
  };
}
