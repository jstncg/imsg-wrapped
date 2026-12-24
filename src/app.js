import { computeWrap, seasonYear } from "./stats.js";
import { askYear, buildStory, stampFor, CHOICES } from "./story.js";
import { Player } from "./player.js";
import { soften, statusBar } from "./thread.js";
import { slideImage, threadVideo, canMakeVideo, HIDDEN } from "./share.js";
import { answer } from "./worker.js";
import { cardImage } from "./card.js";
import { sampleFaces, sampleMessages, sampleStickers, sampleNow, sampleYear } from "./sample.js";

const $ = (s, r = document) => r.querySelector(s);
const store = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
};

/**
 * The Mac app around this page (mac/main.swift). It reads the texts and gives them out at wrapped://app/api/year. In a
 * browser there is none, and only the made-up year plays.
 */
const nativeMac = window.webkit?.messageHandlers?.wrapped;
window.__wrapped = { state: "list", slide: -1, slides: 0, wrap: null }; // what the checks read

/** Where the app is. The Mac menu bar offers the story and sharing commands only while a story plays. */
function setState(name) {
  window.__wrapped.state = name;
  nativeMac?.postMessage({ inStory: name === "story" && !!wrap });
}
function go(name) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("on", s.dataset.screen === name));
  setState(name);
  document.body.dataset.state = name;
}

function setup() {
  $("#openSample").addEventListener("click", openSample);
  setupThread();
  if (nativeMac) setupNativeMac();
  else go("list");
}

// ---------- the thread ----------
let player = null;
let wrap = null;
let opening = 0;
let mine = null; // mine: how to count the reader's own year again
const where = "Only on this Mac";
const prefs = { hide: new Set(), pick: {}, names: false };

/** Size of the screen in points. The Mac window is always a 402 x 874 screen, scaled as a whole. */
function screenSize() {
  if (nativeMac) return { w: 402, h: 874, top: 62, bottom: 28, status: true };
  const box = $("#stage");
  const css = box.clientWidth || 390;
  const k = css > 440 ? css / 402 : 1;
  return { w: Math.round(css / k), h: Math.round((box.clientHeight || 760) / k), top: 12, bottom: 16, status: false };
}

function openThread(script, o = {}) {
  player?.destroy();
  closeOverlays();
  go("story");
  player = new Player($("#stage"), {
    script,
    size: screenSize,
    scroll: true,
    pace: 0.85,
    time: clock(),
    me: isSample ? null : self,
    onPlus: () => wrap && toggleMenu(),
    onName: () => wrap && openDetails(),
    onBack: leave,
    onSlide: track,
    onPaint: () => {
      for (const id of ["#menu", "#compose"]) if (!$(id).hidden) frost($(id));
    },
    ...o,
  });
  window.__wrapped.player = player;
  player.play(0);
}
const clock = () => new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M/i, "");
const chapters = () => player.slides.filter((s) => !s.id.startsWith("-"));
const track = () => {
  const list = chapters();
  const at = list.indexOf(player.slides[player.slide]);
  Object.assign(window.__wrapped, { slides: list.length, slide: at });
  if (wrap && at >= list.length - 3) {
    const w = wrap;
    let looks = 0;
    const draw = () => {
      if (w !== wrap || !player) return;
      if (player.waiting || ++looks > 20) shotOf({ dark: player.isDark(), names: true });
      else setTimeout(draw, 150);
    };
    setTimeout(draw, 700);
    // the card is ready when the story ends. Drawing it holds a slow Mac for a moment, so it waits until nothing moves,
    // three seconds at most
  }
};
/** What is shared: its own stamps on top, whatever came before it on screen, and the card without names unless they are on. */
async function storyScript(dark = player.isDark()) {
  await shotOf({ dark, names: prefs.names }).ready;
  return makeStory(isSample, prefs.names);
}
function leave() {
  opening++;
  $("#way").hidden = true;
  closeOverlays();
  player?.destroy();
  player = null;
  wrap = null;
  forgetShots();
  go("list");
}

/**
 * Another script under the slide on the screen, which goes on where it is: a typed question stays typed, and running dots
 * become those of the first answer.
 */
function swapIn(p, script) {
  const id = p.slides[p.at].id;
  const asked = !!p.asking;
  const want = p.want;
  const step = p.thread.rows.indexOf(want) - p.slides[p.at].first;
  const dots = p.thread.rows.some((r) => r.kind === "ghost" && r.slide === p.slides[p.at]);
  p.thread.rewrite(script);
  p.dirty = true;
  const i = p.slides.findIndex((x) => x.id === id);
  if (i < 0) return p.go(Math.min(p.at, p.slides.length - 1));
  const x = p.slides[i];
  const rows = p.thread.rows.slice(x.first, x.last + 1);
  const a = rows.find((r) => r.from === "them" && r.kind !== "ghost");
  p.at = i;
  p.want = want === "slide" ? want : want ? (rows[step] ?? null) : null;
  if (!asked) p.t = Math.min(p.t, p.calm ? x.done : x.still);
  if (id === "sent" && !asked && dots && a && p.t > a.type0) p.t = Math.max(a.type0 + 0.01, Math.min(p.t, a.t0 - 0.4));
}
/**
 * The story behind the lines that stand there already: the first question stays as the reader sent it, and what they have
 * to know comes first, also when the story is built again.
 */
let known = { extra: [] };
function goesOn(story) {
  story.shift();
  const [first] = story;
  if (first.id === "sent" && known.question) first.items[0] = known.question;
  first.items.splice(1, 0, ...known.extra);
  return story;
}
/** Answer the first question as soon as that is counted. The rest of the story comes behind it, with playStory. */
function playFirst(w, { before, extra }) {
  known = { question: player.thread.script.find((x) => x.id === "sent")?.items[0], extra };
  swapIn(player, [
    ...before,
    goesOn(buildStory(w, { where, lock: true, pick: prefs.pick, skip: [], card: () => null, photo }))[0],
  ]);
}
/** Play a counted year. before: slides already on screen (the Mac app asks for access in the same thread). */
function playStory(w, { sample = false, before = null, extra = [] } = {}) {
  wrap = window.__wrapped.wrap = w;
  forgetShots();
  const story = makeStory(sample);
  const first = before ? before.length : 0;
  const end = {
    onEnd: (p) => openCard({}, p.cardRect),
    endDraft: null,
    onTap: null,
    draft: null,
    onDraft: null,
    first,
    onCard: (p) => openCard({}, p.cardRect),
    onAgain: () => command("again"),
  };
  if (before && player) {
    // the question stands there already, perhaps sent, and the story takes its place. extra: what the reader has to know first
    known = { question: player.thread.script.find((x) => x.id === "sent")?.items[0], extra };
    Object.assign(player.o, end);
    swapIn(player, [...before, ...goesOn(story)]);
  } else openThread(story, end);
  setState("story");
  track();
}
/** The whole script on screen: what came before the story, and the story as it is now. */
function fullScript() {
  const story = makeStory();
  const before = player.thread.script.filter((s) => s.id.startsWith("-"));
  if (before.length) goesOn(story);
  player.o.first = before.length;
  return [...before, ...story];
}
let isSample = false;
function makeStory(sample = isSample, names = true) {
  isSample = sample;
  const skip = Object.keys(prefs.pick).filter((id) => prefs.pick[id] === "skip");
  return buildStory(wrap, {
    ...(sample ? { where: "A sample with made-up chats", lock: false } : { where, lock: true }),
    pick: prefs.pick,
    skip,
    card: (dark) => shotOf({ dark, names }).img,
    photo,
  });
}

function openSample() {
  mine = null;
  const now = sampleNow();
  const messages = sampleMessages();
  recount = async () => computeWrap(messages, { year: sampleYear(), now, stickers: sampleStickers, ...choices() });
  resetPrefs();
  playStory(computeWrap(messages, { year: sampleYear(), now, stickers: sampleStickers }), { sample: true });
}

let recount = null;
let counting = null; // counting: the recount in progress, which sharing waits for
const choices = () => ({ hide: [...prefs.hide], pick: prefs.pick });
/**
 * The people you turned off, by name or number. The app keeps them (Own in mac/main.swift), because every program on this
 * Mac can read what the page stores.
 */
function keepOff(ids) {
  window.__off = ids;
  nativeMac.postMessage({ off: ids });
}
/** A story opens with names hidden and nobody swapped. The people and slides you turned off in your own year stay off. */
function resetPrefs() {
  const off = mine === true ? (window.__off ?? []) : [];
  let left = [];
  try {
    left = mine === true ? JSON.parse(store.get("wrapped.skip") || "[]") : [];
  } catch {}
  prefs.hide = new Set(off);
  prefs.pick = Object.fromEntries(left.filter((id) => [...CHOICES, "streak", "starts"].includes(id)).map((id) => [id, "skip"]));
  setNames(false); // an older version may have left out a question that is no longer asked
}
/** Count again after somebody was turned off or swapped, and stay on the same slide. */
function applyChoices() {
  closeCompose(); // what was ready to send may name somebody who is off now
  if (mine === true) {
    keepOff([...prefs.hide]);
    store.set("wrapped.skip", JSON.stringify(Object.keys(prefs.pick).filter((id) => prefs.pick[id] === "skip")));
  }
  const run = opening;
  const job = (counting = (async () => {
    const w = await recount();
    if (run !== opening || job !== counting) return; // left the story, or changed something else since
    wrap = window.__wrapped.wrap = w;
    forgetShots();
    player.rewrite(fullScript());
    fillSwaps();
    track();
    counting = null;
  })());
  return job;
}

// ---------- the Mac app ----------
const worker = (() => {
  let w = null;
  let n = 0;
  const waits = new Map();
  try {
    w = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
    w.onmessage = (e) => {
      const { id, part } = e.data;
      const wait = waits.get(id);
      if (part) return wait?.part?.(e.data);
      waits.delete(id);
      wait?.done(e.data);
    };
    w.onerror = () => {
      w = null;
      for (const [id, { done }] of waits) done({ id, error: "worker" });
      waits.clear();
    };
  } catch {
    w = null;
  }
  return async (msg, part) => {
    // the bytes go over, not a copy of them. part: gets what is known before everything is counted
    if (w) {
      const id = ++n;
      const r = await new Promise((done) => {
        waits.set(id, { done, part });
        w.postMessage({ id, ...msg }, msg.raw ? [msg.raw] : []);
      });
      if (r.error !== "worker") return r;
      if (msg.raw) msg = { ...msg, raw: await yearBytes() };
    }
    try {
      return answer(msg, part);
    } catch (e) {
      return { error: String(e?.message || e) };
    }
  };
})();

function setupNativeMac() {
  document.body.dataset.native = "mac";
  const fit = () => {
    document.body.style.setProperty("--k", innerWidth / 402);
    bar();
    player?.check();
  };
  const bar = () => {
    for (const id of ["#listStatus", "#detailsStatus"])
      statusBar($(id), matchMedia("(prefers-color-scheme: dark)").matches, clock(), (devicePixelRatio || 1) * (innerWidth / 402));
  };
  $("#openMine").classList.toggle("unread", store.get("wrapped.read") !== String(seasonYear()));
  addEventListener("resize", fit);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", bar);
  fit();
  const tick = () => {
    clearTimeout(tick.next);
    tick.next = setTimeout(tick, 60050 - (Date.now() % 60000));
    if (tick.said === clock()) return;
    tick.said = clock();
    bar();
    if (player) {
      player.thread.o.time = clock();
      player.dirty = true;
    }
  }; // once a minute, and when the window comes back after the Mac has slept
  tick();
  for (const e of ["focus", "visibilitychange"]) addEventListener(e, tick, true);
  $("#listYear").textContent = seasonYear();
  $("#mineLine").textContent = askYear(seasonYear(), seasonYear() === new Date().getFullYear());
  $("#openMine").addEventListener("click", openMine);
  // shared: the reader chose where it goes
  Object.assign(window.__wrapped, { openMine, openSample, command, shared: closeCompose });
  loadSelf();
  addEventListener("focus", () => {
    if (!self?.photo) loadSelf();
  }); // System Settings may have loaded the photo of the Apple Account in the meantime
  go("list");
  // macOS may quit and reopen the app when the switch is turned on: carry on where the reader left off.
  mine = true;
  resetPrefs(); // who was turned off stays off, also in the reading that starts now
  const t0 = performance.now();
  early = readYear().then((r) => {
    window.__wrapped.readMs = performance.now() - t0;
    if (r.error) early = null;
    return r;
  });
  if (store.get("wrapped.asked")) openMine();
}

let early = null;
let readAt = 0; // the year, read since the app started: whoever clicks finds it ready. readAt: when that began
const yearBytes = async () => (await fetch("/api/year")).arrayBuffer();
/**
 * The year as soon as the first question can be answered: { wrap, …, rest: the whole of it, later }. Without `rest` it is
 * whole already, or an error.
 */
const readYear = () =>
  new Promise((done) => {
    readAt = Date.now();
    const opts = choices(); /* as they are now: whoever opens the sample meanwhile clears them */
    const rest = yearBytes().then((raw) => worker({ raw, opts }, (part) => done({ ...part, rest })));
    rest.then(done, (e) => done({ error: String(e?.message || e) }));
  });

/**
 * What the thread says while macOS keeps the texts shut. The app knows the way in (Access in mac/main.swift). draft: what
 * waits in the field and what a click there sends, post: what that makes the app do, then: the answer, again: what waits
 * in the field after it.
 */
const PRIVATE = "everything stays private on this Mac. nothing is uploaded, nothing is taken, and nobody sees it but you.";
// a message of its own, before the button
const READS = "i read your texts, your contacts, and your own name and photo, nothing else.";
const WAYS = {
  move: {
    // started from the download window or from Downloads: macOS would forget the access of an app that stands there
    ask: [
      "hi. i turn your texts into the story of your year. nothing leaves this Mac.",
      "first i need a home: the Applications folder.",
    ],
    draft: "Move me to Applications",
    post: { move: true },
    then: ["moving in. i open again by myself."],
    again: "Move me to Applications",
  },
  drag: {
    // the move did not work: a full disk, or an older copy that belongs to another account. Finder says which, or asks for
    // the password.
    ask: [
      "i can't move in by myself on this Mac. i opened a window for it.",
      "drag imsg wrapped into your Applications folder. then quit me and open it from there.",
    ],
    draft: "Open the window again",
    post: { move: true },
    then: ["there it is again."],
    again: "Open the window again",
  },
  switch: {
    // macOS 14 to 27.2
    ask: ["your Mac locks your texts. Full Disk Access lets me count them.", PRIVATE, `${READS} you can turn it off after.`],
    still: [
      "almost. i can't read your texts yet.",
      "turn on the switch next to imsg wrapped. if it is on already, turn it off and on again.",
    ], // on and still shut: macOS gave the access to a copy with another signature
    draft: "Turn on Full Disk Access",
    post: { openSettings: true },
    again: "Open the list again",
    then: [
      "turn on the switch next to imsg wrapped. your Mac asks for your password, i never see it.",
      "then click Quit & Reopen. i'm waiting right here.",
    ],
  },
  folder: {
    // from 27.3: an open panel that stands on the folder already
    ask: [
      "your Mac locks your texts. this lets me count them.",
      PRIVATE,
      READS,
      "a window opens on the right folder. click Allow This Folder, then Allow for your contacts.",
    ],
    still: ["almost. i can't see your texts yet."],
    draft: "Choose Folder, then Messages",
    post: { chooseFolder: true },
    again: "Choose it again",
    then: ["i'm waiting right here. the button there says Allow This Folder."],
  },
  settings: {
    // from 27.3, when the panel did not help. The clicks as they came on a real 27.3.1: the app is not in the list, and
    // after "Add" its sheet opens by itself.
    ask: ["your Mac still keeps your texts locked. there is a second way, and then i start by myself."],
    still: ["almost. i can't see your texts yet."],
    draft: "Open Settings",
    post: { openSettings: true },
    again: "Open it again",
    then: [
      "1. click +, choose imsg wrapped, click Add.",
      "2. a sheet opens. click + there, look inside Library, choose Messages, click Continue.",
      "3. your Mac warns you, because it guards that folder. i only read it. click Allow, then type your password, i never see it.",
    ],
  },
};

/**
 * For who had this app when it had another id (Moved in mac/main.swift): why their Mac asks again, and what became of the
 * old permission.
 */
const MOVED = {
  gone: "what you allowed the old one is gone already.",
  stays: "is imsg wrapped in the list twice? the one that is on is the old one: click it, then \u2212.",
};
const moved = (way) => {
  const old = store.get("wrapped.moved");
  return !old || !["switch", "folder"].includes(way)
    ? []
    : [
        "hi again. for your Mac i'm a new app now, so please allow the access once more.",
        ...(way === "folder" ? [] /* macOS keeps a folder that was picked for the old one (seen on 27.3.1) */ : [MOVED[old]]),
      ];
};
/** And right before their year, once: nobody comes back into it without a word. */
const again = () => {
  const had = store.get("wrapped.moved");
  store.set("wrapped.moved", "");
  return had
    ? ["did you turn somebody off before? i don't know who any more. click my name at the top and turn them off again."]
    : [];
};

/**
 * The reader's own year. With access the thread opens at once with its first line, which needs no number and waits for a
 * click, and the texts are read behind it (since the start of the app, if they could be). A click that comes sooner sees
 * the dots of somebody who types.
 * Without access the thread asks for it first, and goes on by itself when it is there. There is no loading screen.
 */
async function openMine(sent) {
  const run = ++opening;
  const gone = () => run !== opening;
  $("#way").hidden = true;
  store.set("wrapped.read", String(seasonYear()));
  $("#openMine").classList.remove("unread");
  mine = true;
  isSample = false;
  resetPrefs();
  wrap = window.__wrapped.wrap = null;
  const dots = { ghost: 1e5 };
  const now = Date.now();
  const top = [{ service: ["imsg wrapped", where], lock: true }, { stamp: stampFor(now, now) }];
  const say = (list) => list.map((them) => ({ them }));
  const question = { me: askYear(seasonYear(), seasonYear() === new Date().getFullYear()), ask: true };
  // it stands in the field at once. Sent before the texts are read, it gets the dots of somebody who types
  const unread = { id: "sent", items: [question, dots] };
  const asking = store.get("wrapped.asked");
  const access = () =>
    fetch("/api/access").then(
      (r) => r.json(),
      () => ({ way: "switch" }),
    );
  setState("reading");
  let state = await access();
  if (gone()) return;
  if (!state.open) state = await askAccess(state, { gone, access, say, dots, top, back: asking === "1" });
  else
    openThread([{ id: "-hello", items: [...top, ...say([...(asking ? ["i'm in."] : []), ...again()])] }, unread], {
      endDraft: "",
      me: self,
    });
  if (!state) return; // the reader left
  setState("reading");
  const p = player;
  Object.assign(p.o, { onTap: null });
  if (state.asked) {
    p.append([{ id: "-hello", items: say(["i'm in.", ...again()]) }, unread]);
    setState("reading");
  } else if (sent === true && p.asks(1)) {
    p.go(1);
    if (!p.calm) p.t = p.asks(1).t0;
  } // after "try again": the question was sent already, and the dots are the answer
  // macOS may still offer "Quit & Reopen" when the app has opened itself again already. Who clicks it now comes back to
  // this thread, not to the list.
  if (asking || state.asked) setTimeout(() => store.set("wrapped.asked", ""), 120000);
  $("#way").hidden = true;
  loadSelf();
  // the app has stood open since another day: there are newer texts
  if (new Date(readAt).toDateString() !== new Date().toDateString()) early = null;
  let r = await (early ?? readYear());
  early = null;
  if (gone()) return;
  /** What the reader has to know before the first answer. */
  const notes = () => {
    const day = (t, o) => new Date(t).toLocaleDateString("en-US", { month: "long", day: "numeric", ...o });
    // a Mac that was never synced has only a part of the year
    const late = r.wrap.year === seasonYear() && r.since > new Date(seasonYear(), 2, 1).getTime();
    const old = r.until < Math.min(Date.now(), new Date(Math.max(seasonYear(), r.wrap.year) + 1, 0, 1)) - 14 * 864e5;
    // and so has one that gets no texts any more: the newest is older than two weeks, or than the last two of a year that is over
    const end = old && day(r.until, new Date(r.until).getFullYear() !== new Date().getFullYear() && { year: "numeric" });
    const has = late ? (old ? `from ${day(r.since)} to ${end}` : `since ${day(r.since)}`) : old && `until ${end}`;
    return [
      ...(has
        ? say([
            `this Mac has your texts only ${has}.`,
            "more on your iPhone? in Messages, open Settings, then iMessage, and turn on Messages in iCloud. let it sync, then open me again.",
          ])
        : []),
      ...(r.contacts === false
        ? say([
            "without your contacts you get numbers, not names.",
            "to turn them on: System Settings, Privacy & Security, Contacts. then open me again.",
          ])
        : []),
      ...(r.wrap.year !== seasonYear() ? say([`${seasonYear()} has almost no texts. here is ${r.wrap.year}.`]) : []),
    ];
  };
  const before = () => p.thread.script.filter((x) => x.id.startsWith("-"));
  if (r.rest) {
    playFirst(r.wrap, { before: before(), extra: notes() });
    r = await r.rest;
    if (gone()) return;
  } // the first question is answered while the rest is counted
  if (r.error) {
    const empty = r.error === "empty";
    if (r.error === "no-access") return openMine(); // it was taken away again in the meantime
    swapIn(p, [
      ...p.thread.script.slice(0, -1),
      {
        id: "sent",
        items: [
          question,
          ...(empty
            ? say([
                "there are no messages on this Mac yet.",
                "in Messages, open Settings, then iMessage, and turn on Messages in iCloud. let it sync, then try again.",
              ])
            : say(["that didn't work.", r.error])),
        ],
      },
    ]);
    const again = async () => {
      // the answer comes right here: still nothing, or on with the year. One look at a time, however often somebody clicks
      Object.assign(p.o, { endDraft: "", onEnd: null });
      const before = p.thread.script.filter((x) => x.id !== "-still");
      p.append([{ id: "-reading", items: [dots] }]);
      const [next] = await Promise.all([readYear(), new Promise((done) => setTimeout(done, 1200))]);
      if (gone()) return;
      if (next.error !== r.error) {
        early = next.error ? null : Promise.resolve(next);
        return openMine(true);
      }
      p.thread.rewrite(before);
      p.append([{ id: "-still", items: say([empty ? "still no messages on this Mac." : "that didn't work either."]) }]);
      Object.assign(p.o, { endDraft: "try again", onEnd: again });
    };
    Object.assign(p.o, { endDraft: "try again", onEnd: again });
    setState(empty ? "empty" : "error");
    return; // after the last line, not before it can be read
  }
  recount = async () => (await worker({ opts: choices() })).wrap;
  $("#listYear").textContent = r.wrap.year;
  $("#mineLine").textContent = askYear(r.wrap.year, r.wrap.current);
  playStory(r.wrap, { before: before(), extra: notes() });
  if (r.contacts !== false) return;
  const named = async () => {
    if (!gone() && !(await access()).named) return;
    removeEventListener("focus", named);
    if (!gone()) openMine();
  }; // turned on in the meantime: once more, with names
  addEventListener("focus", named);
}

/**
 * Ask in the thread for the way to the texts until it is open. Gives the last answer of the app, or null when the reader
 * left.
 */
async function askAccess(state, { gone, access, say, dots, top, back }) {
  openThread([{ id: "-wait", items: top }], { endDraft: "", me: self });
  const p = player;
  const box = $("#way");
  const button = box.querySelector("button");
  let asked = null;
  let pressed = 0;
  const ways = (text, go, again, first) => {
    box.hidden = false;
    box.classList.toggle("again", !!again);
    box.classList.toggle("first", !!first);
    /* the button comes when the promise stands there */ button.textContent = text;
    button.onclick = go;
  };
  const press = (way, id) => () => {
    store.set("wrapped.asked", way.post.move ? "moved" : "1");
    pressed = Date.now();
    nativeMac.postMessage(way.post);
    ways(way.again, press(way, id), true);
    if (id && p.slides[p.slide].id === id) p.append([{ id: `-then${id}`, items: [...say(way.then), dots] }]);
  };
  // Back from System Settings, and it is still shut: closed too early, or "Later". Say so once, and show the button with
  // its arrow again.
  const home = () => {
    const way = asked;
    if (!pressed || !way?.still || gone() || Date.now() - pressed < 2500) return;
    pressed = 0;
    setTimeout(async () => {
      // open in the meantime, or the other way stands there by now: the loop below goes on
      if ((await access()).open || gone() || box.hidden || asked !== way) return;
      // it takes the place of what was said there, or the last line ends up under the button
      p.thread.rewrite(p.thread.script.filter((x) => !/^-(then|still)/.test(x.id)));
      p.append([{ id: `-still-${Date.now()}`, items: say(way.still) }]);
      ways(way.draft, press(way));
    }, 1500);
  };
  addEventListener("focus", home);
  while (!gone() && !state.open) {
    const way = WAYS[state.way];
    if (asked !== way) {
      asked = way;
      const id = `-ask-${state.way}`;
      const still = back && way.still;
      back = false;
      p.append([{ id, items: say(still || [...moved(state.way), ...way.ask]) }]);
      ways(way.draft, press(way, id), false, !still);
      setState("access");
    } // back: macOS has opened the app again and the way is still shut. That is said once: the second way has words of its own
    await new Promise((next) => setTimeout(next, 1500));
    if (!gone()) state = await access();
  }
  removeEventListener("focus", home);
  if (gone()) return null;
  box.hidden = true;
  return { ...state, asked: true };
}

/**
 * Before the year is read, or when there is none: the question stands in the field, or "try again", and a key sends it
 * like a click.
 */
const stands = () =>
  ["reading", "empty", "error"].includes(window.__wrapped.state) &&
  !!player &&
  // or it stands there although the slide before it is still the one on the screen (Reduce Motion, the arrow back)
  !!(player.asking || player.draft || player.coming || player.at < player.slides.length - 1);

/** Menu bar and keyboard. */
function command(name) {
  if ((window.__wrapped.state !== "story" && !(name === "next" && stands())) || !player) return;
  if (["next", "back", "pause"].includes(name)) closeOverlays();
  if (name === "next") player.press();
  if (name === "back") player.previous();
  if (name === "pause") player.pause();
  if (name === "again") {
    firstHit = null;
    closeOverlays();
    player.go(player.slides.length - chapters().length);
  }
  if (name === "list") leave();
  if (["slide", "video", "all"].includes(name)) {
    closeOverlays();
    compose(name);
  } // the card would lie over it, and names are hidden again for the next thing
  if (name === "skip") skipSlide();
  if (name === "hide") hidePerson();
  if (name === "card") openCard();
}

// ---------- skip a slide, hide a person ----------
/** The slide on screen, and the person or group it is about. */
function onScreen() {
  const id = player.slides[player.seen].id;
  const x = wrap[id];
  const who = id === "reacted" ? x?.best?.in : id === "sticker" ? x?.to : x;
  return { id, who: who?.id && who.label != null ? who : null };
}
/** The first question, what stands above it, and the card are in every story. */
const stays = (id) => ["recap", "open", "sent"].includes(id) || id.startsWith("-");
/** "Skip this slide": it leaves the story, and the next one plays. The details bring it back. */
function skipSlide() {
  const { id } = onScreen();
  closeOverlays();
  if (stays(id)) return;
  prefs.pick[id] = "skip";
  applyChoices();
}
/** "Hide Theo": no slide is about them or names them. */
function hidePerson() {
  const { who } = onScreen();
  closeOverlays();
  if (!who) return;
  prefs.hide.add(who.id);
  applyChoices();
}

// ---------- sharing ----------
let staged = null;
// firstHit: what the first half of a double click hit. null: the second half is for nothing, also in the thread, where
// "Replay" has begun the story again
let firstHit = null;
function setupThread() {
  document.addEventListener("keydown", (e) => {
    if ((window.__wrapped.state !== "story" && !stands()) || !player || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "Escape") {
      if (overlayOpen()) {
        e.preventDefault();
        if ($("#card").hidden) closeOverlays();
        else closeCard(true);
      }
      return;
    }
    if (e.key === "Tab" && overlayOpen()) {
      // WebKit stops at buttons only when macOS is told so, and behind the panel on top there is nothing to do
      const box = ["#card", "#details", "#compose", "#menu"].map((id) => $(id)).find((x) => !x.hidden);
      const list = [...box.querySelectorAll("button, select, input")].filter((x) => !x.disabled && x.offsetParent);
      const at = list.indexOf(document.activeElement);
      e.preventDefault();
      list.at(e.shiftKey ? Math.max(at, 0) - 1 : (at + 1) % list.length)?.focus();
      return;
    }
    if (!$("#menu").hidden && ["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
      e.preventDefault();
      const rows = [...$("#menu").querySelectorAll("button:not([hidden])")];
      const at = rows.indexOf(document.activeElement);
      const n = rows.length;
      rows[e.key === "Home" ? 0 : e.key === "End" ? n - 1 : (at + (e.key === "ArrowDown" ? 1 : at < 0 ? 0 : -1) + n) % n].focus({
        preventScroll: true,
      });
    }
    if (overlayOpen()) return;
    if (e.key === "ArrowRight" || ([" ", "Enter"].includes(e.key) && !e.target.closest("button"))) {
      e.preventDefault();
      if (!e.repeat) player.press();
    } // a key that is held down counts once
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      player.previous();
    }
  });
  // The second half of a double click is for what the first half hit. The x of the card lies on the arrow back, "Turn off"
  // on "Turn on". And nobody means "Save photo" on a card that is still opening under the pointer.
  let when = 0;
  document.addEventListener(
    "click",
    (e) => {
      const hit = e.target.closest("button") ?? e.target;
      const again = e.detail > 1 && e.timeStamp - when < 700;
      when = e.timeStamp;
      if (!again) firstHit = hit;
      if (
        (again && (hit !== firstHit || hit.closest("#card, #compose"))) ||
        (e.detail && hit.closest(".cto, .cme") && performance.now() - (card?.since ?? -1e9) < 500)
      ) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    },
    true,
  );
  // A click beside the menu closes it and does nothing else. The card with the picture stays until its x, like in Messages.
  document.addEventListener(
    "click",
    (e) => {
      if ($("#menu").hidden || e.target.closest("#menu, .th-plus")) return;
      e.stopPropagation();
      e.preventDefault();
      toggleMenu(false);
    },
    true,
  );
  $("#menu").addEventListener("click", (e) => {
    const b = e.target.closest("[data-share]");
    if (b && e.detail < 2) compose(b.dataset.share);
  });
  $("#skipSlide").addEventListener("click", (e) => {
    if (e.detail < 2) skipSlide();
  });
  $("#hidePerson").addEventListener("click", (e) => {
    if (e.detail < 2) hidePerson();
  }); // detail 2: the second half of a double click on +
  $("#openCard").addEventListener("click", (e) => {
    if (e.detail < 2) openCard();
  });
  $("#cardX").addEventListener("click", () => closeCard(true));
  $("#cardMode").addEventListener("click", () => openCard({ dark: !card?.dark }));
  for (const b of $("#card").querySelectorAll("[data-to]")) b.addEventListener("click", () => sendCard(b.dataset.to));
  if (nativeMac) {
    $("#photosIcon").replaceChildren();
    $("#photosIcon").style.setProperty("background-image", "url(/icon/photos.png)");
  } // Apple's own icon, as this Mac draws it. In a browser it is a download
  $("#composeX").addEventListener("click", closeCompose);
  $("#composeSend").addEventListener("click", send);
  $("#detailsX").addEventListener("click", closeDetails);
}
/** What Messages puts behind a panel: a soft, bright copy of the thread under it. Drawn here because WebKit leaves
 *  backdrop-filter out when the window is not in front. */
function frost(panel) {
  const from = player.canvas;
  const k = from.width / $("#stage").clientWidth;
  const w = Math.ceil(panel.offsetWidth / 4);
  const h = Math.ceil(panel.offsetHeight / 4);
  const make = () => Object.assign(document.createElement("canvas"), { width: w, height: h });
  const a = make();
  const b = make();
  const out = panel.querySelector(".frost") || panel.insertBefore(document.createElement("canvas"), panel.firstChild);
  out.className = "frost";
  out.width = w;
  out.height = h;
  out.setAttribute("aria-hidden", "true");
  a.getContext("2d").drawImage(
    from,
    panel.offsetLeft * k,
    panel.offsetTop * k,
    panel.offsetWidth * k,
    panel.offsetHeight * k,
    0,
    0,
    w,
    h,
  );
  soften(a, b, out, 1.9);
  const c = out.getContext("2d");
  c.fillStyle = player.isDark() ? "rgba(40,40,42,.72)" : "rgba(255,255,255,.55)";
  c.fillRect(0, 0, w, h);
}
const overlayOpen = () => !$("#card").hidden || !$("#menu").hidden || !$("#compose").hidden || !$("#details").hidden;
/** The story waits while a panel is open and goes on when the last one closes. */
const settle = () => player?.hold(overlayOpen());
function closeOverlays() {
  $("#menu").hidden = true;
  closeCard();
  closeCompose();
  if (!$("#details").hidden) closeDetails();
}
function toggleMenu(on = $("#menu").hidden) {
  if (!$("#compose").hidden) closeCompose();
  $("[data-share=video]").hidden = !canMakeVideo();
  if (on) {
    const { id, who } = onScreen();
    $("#skipSlide").hidden = stays(id);
    $("[data-share=slide]").hidden = id === "recap";
    $("#hidePerson").hidden = !who;
    $("#hideName").textContent = `Hide ${who?.label ?? ""}`;
  }
  $("#menu").hidden = !on;
  settle();
  if (on) $("#menu button").focus({ preventScroll: true });
}
function setNames(on) {
  prefs.names = on;
  if (staged) compose(staged.kind);
}

const look = () => ({
  dark: player.isDark(),
  time: clock(),
  hide: prefs.names ? null : HIDDEN,
  me: prefs.names && !isSample ? self : null,
}); // with names hidden the logo stands at the top, not the reader
/** The share images of the story on screen. Slide i, or every slide. */
async function pictures(which, onProgress = () => {}) {
  const script = await storyScript();
  const on = player.slides[player.seen].id;
  const talk = script
    .map((_, i) => i)
    .filter((i) => script[i].items.some((x) => !x.service && !x.stamp)); /* not the empty chat */
  const list =
    which === "all"
      ? talk
      : [
          Math.max(
            talk[0],
            script.findIndex((s) => s.id === on),
          ),
        ];
  const files = [];
  for (const i of list) {
    files.push(
      new File(
        [await slideImage(script, i, look())],
        `wrapped-${String(talk.indexOf(i) + 1).padStart(2, "0")}-${script[i].id}.png`,
        { type: "image/png" },
      ),
    );
    onProgress(files.length / list.length);
  }
  return files;
}
Object.assign(window.__wrapped, {
  openCard,
  cardSaid,
  newPhoto: loadSelf, // newPhoto: the reader has chosen one
  shareImage: async (i = window.__wrapped.slide, o = look()) => slideImage(await storyScript(o.dark), i, o),
  shareVideo: async (o = {}) => threadVideo(await storyScript(o.dark), { ...look(), pace: 0.55, ...o }),
});

/** Put what will be shared in the input field first, so the reader sees exactly what leaves the app. */
async function compose(kind) {
  $("#menu").hidden = true;
  if (!$("#details").hidden) closeDetails();
  staged?.stop?.abort();
  const mineNow = (staged = { kind, files: null, stop: new AbortController() });
  const shot = $("#shot");
  const note = $("#composeNote");
  $("#compose").hidden = false;
  $("#composeSend").disabled = true;
  settle();
  const pie = document.createElement("div");
  pie.className = "pie";
  shot.replaceChildren(pie);
  const tell = (text) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = prefs.names ? "Hide" : "Show";
    b.setAttribute("aria-label", `${b.textContent} names and texts`);
    b.addEventListener("click", () => setNames(!prefs.names));
    note.replaceChildren(text, " ", b);
  };
  const about = prefs.names ? "Names and texts are visible." : "Names and texts are hidden.";
  tell(kind === "video" ? `Making the video. That can take a minute. ${about}` : about);
  try {
    await counting;
    if (staged !== mineNow) return;
    const cover = await pictures("slide");
    if (staged !== mineNow) return;
    const img = new Image();
    img.alt = "Preview";
    img.src = URL.createObjectURL(cover[0]);
    shot.prepend(img);
    if (kind === "slide") mineNow.files = cover;
    if (kind === "all") {
      const files = await pictures("all", (p) => pie.style.setProperty("--p", p));
      if (staged !== mineNow) return;
      mineNow.files = files;
      tell(`${files.length} pictures. ${about}`);
    }
    if (kind === "video") {
      const blob = await threadVideo(await storyScript(), {
        ...look(),
        pace: 0.55,
        signal: mineNow.stop.signal,
        onProgress: (p) => pie.style.setProperty("--p", p),
      });
      if (staged !== mineNow) return;
      mineNow.files = [new File([blob], `my-${wrap.year}.mp4`, { type: "video/mp4" })];
      const v = document.createElement("video");
      Object.assign(v, {
        muted: true,
        loop: true,
        playsInline: true,
        autoplay: !player.calm,
        controls: player.calm,
        src: URL.createObjectURL(blob),
      });
      shot.append(v);
      tell(about); // over the picture, which stays: the box is never empty, also when the video does not play
    }
  } catch (e) {
    if (e.name === "AbortError" || staged !== mineNow) return;
    note.textContent = "That didn't work. Try again.";
    pie.remove();
    window.__wrapped.shareError = String(e.message || e);
    return;
  }
  if (staged !== mineNow) return;
  pie.remove();
  $("#composeSend").disabled = false;
  $("#composeSend").focus({ preventScroll: true });
  window.__wrapped.staged = mineNow.files.map((f) => [f.name, f.size]);
}
function closeCompose() {
  staged?.stop?.abort();
  staged = null;
  window.__wrapped.staged = null;
  $("#compose").hidden = true;
  for (const m of $("#shot").querySelectorAll("img,video")) URL.revokeObjectURL(m.src);
  $("#shot").replaceChildren();
  prefs.names = false;
  settle();
} // the next thing shared starts with names hidden again

/**
 * Give files to the Mac app, in pieces, and then say what to do with them. Each time they get a folder of their own (box):
 * the names are the same, and AirDrop may still have to read the last ones.
 */
let boxes = 0;
async function handOver(files, button, todo) {
  const box = ++boxes;
  const size = 3 * 1024 * 1024; // a multiple of 3, so the pieces join as one base64 text
  for (const f of files) {
    const bytes = new Uint8Array(await f.arrayBuffer());
    for (let at = 0; at < bytes.length; at += size) {
      let bin = "";
      const part = bytes.subarray(at, at + size);
      for (let i = 0; i < part.length; i += 0x8000) bin += String.fromCharCode(...part.subarray(i, i + 0x8000));
      nativeMac.postMessage({ file: f.name, data: btoa(bin), first: at === 0, box });
    }
  }
  const r = button.getBoundingClientRect();
  nativeMac.postMessage({ ...todo, box, x: r.left, y: r.top, w: r.width, h: r.height });
}
async function send() {
  const now = staged;
  const files = now?.files;
  if (!files) return;
  if (nativeMac) {
    // a long video is on its way for a moment: the button is gray until the share menu opens
    const b = $("#composeSend");
    if (b.disabled) return;
    b.disabled = true;
    try {
      await handOver(files, b, { share: files.map((f) => f.name) });
    } catch {
      $("#composeNote").textContent = SAID.failed;
    }
    if (staged === now) b.disabled = false;
    return;
  }
  try {
    if (navigator.canShare?.({ files })) {
      await navigator.share({ files });
      closeCompose();
      return;
    }
  } catch (e) {
    if (e.name === "AbortError") return;
  }
  for (const f of files) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    a.click();
  }
}

// ---------- the card of the year ----------
let card = null;
let shots = new Map();
// card: what is open: { dark, names, since, blob }. shots: the pictures drawn so far. bare: the reader took the names off,
// which holds until they leave the story
let bare = false;
/** What the reader left out of the story is not on the card either. */
const onCard = () => ({
  ...wrap,
  ...Object.fromEntries(
    ["most", "word", "emoji", "streak", "type", "rank"].filter((id) => prefs.pick[id] === "skip").map((id) => [id, null]),
  ),
});
/** The card as a picture, drawn once for each look: { img, blob }, and `ready` when both are there. */
function shotOf({ dark, names }) {
  const key = `${dark} ${names}`;
  if (shots.has(key)) return shots.get(key);
  const s = { img: null, blob: null, me: null };
  const img = new Image();
  const log = [];
  img.alt = "Your year as a card";
  shots.set(key, s); // me: where the reader's photo stands on it, or their initials
  s.ready = (async () => {
    s.blob = await cardImage(onCard(), { dark, names, face, me: isSample ? "" : selfName, log });
    s.me = log.find((x) => x.id === "me") ?? null;
    img.src = s.url = URL.createObjectURL(s.blob);
    await img.decode().catch(() => {});
    s.img = img;
    if (player) player.dirty = true;
    return s;
  })();
  s.ready.catch(() => shots.delete(key)); // the next time it is drawn again
  return s;
}
function forgetShots() {
  if (!wrap) bare = false;
  for (const s of shots.values()) if (s.url) URL.revokeObjectURL(s.url);
  shots = new Map();
}
/** Open it, or change its look. It follows the Mac's light or dark until the reader switches it here. from: where the card
 *  stands in the thread, to grow out of it. */
async function openCard(change = {}, from = null) {
  if (!wrap) return;
  going?.();
  if (player.ended) player.shown = true; // opened by hand before it could open by itself: once is enough
  $("#menu").hidden = true;
  closeCompose();
  if (!$("#details").hidden) closeDetails();
  const now = (card = { dark: player.isDark(), names: !bare, since: performance.now(), ...card, ...change, blob: null });
  const box = $("#card");
  const shot = $("#cardShot");
  const grow = box.hidden && from && !player.calm;
  const buttons = [...box.querySelectorAll("[data-to]")];
  bare = !now.names;
  box.classList.toggle("zoom", !!grow);
  box.hidden = false;
  settle();
  for (const b of buttons) {
    b.disabled = true;
    b.hidden = !nativeMac && (b.dataset.to === "instagram" || (b.dataset.to === "more" && !navigator.share));
  }
  $("#cardMode").setAttribute("aria-label", now.dark ? "Make it light" : "Make it dark");
  // the card itself and no button, so that the space bar of somebody who reads along saves nothing
  if (!box.contains(document.activeElement)) box.focus({ preventScroll: true });
  const show = (s) => {
    now.blob = s.blob;
    shot.replaceChildren(s.img, ...(nativeMac && !isSample && s.me ? [photoButton(s.me)] : []));
    for (const b of buttons) b.disabled = false;
    cardNames();
    window.__wrapped.card = { dark: now.dark, names: now.names, size: s.blob.size };
  };
  if (grow && !counting && shotOf(now).img) {
    show(shotOf(now));
    const to = shot.getBoundingClientRect();
    const k = player.view;
    const at = `translate(${(from.left - to.left) / k}px, ${(from.top - to.top) / k}px) scale(${from.width / to.width})`;
    shot.animate(
      [
        { transform: at, transformOrigin: "0 0" },
        { transform: "none", transformOrigin: "0 0" },
      ],
      { duration: 560, easing: "cubic-bezier(.22,.9,.24,1)" },
    );
    return;
  }
  await counting;
  const s = await shotOf(now).ready.catch(() => null);
  if (card !== now) return;
  if (s) show(s);
  else $("#cardNote").textContent = SAID.failed;
}
/**
 * The reader's photo on the large card is a button: a click chooses another one. Without a photo it has a small plus,
 * which is not in the picture.
 */
function photoButton(at) {
  const b = make("button", self?.photo ? "cme" : "cme none");
  b.type = "button";
  b.setAttribute("aria-label", self?.photo ? "Change your photo" : "Add your photo");
  for (const [k, v] of Object.entries({
    left: at.x0 / 1080,
    top: at.y0 / 1920,
    width: (at.x1 - at.x0) / 1080,
    height: (at.y1 - at.y0) / 1920,
  }))
    b.style.setProperty(k, `${v * 100}%`);
  b.addEventListener("click", () => nativeMac.postMessage({ choosePhoto: true }));
  return b;
}
/** What the line under the card says when nothing just happened: whether names are on it, and the way to change that. */
function cardNames() {
  if (!card?.blob) return;
  const { names } = card;
  const note = $("#cardNote");
  const b = document.createElement("button");
  const here = note.contains(document.activeElement);
  b.type = "button";
  b.textContent = names ? "Turn off" : "Turn on";
  b.setAttribute("aria-label", `${b.textContent} names and photos`);
  b.addEventListener("click", () => openCard({ names: !names }));
  clearTimeout(saidFor);
  note.replaceChildren(names ? "Names and photos are on it." : "Names and photos are off.", " ", b);
  if (here) b.focus({ preventScroll: true });
}
/** The photo of somebody, or of the reader ("me"): from Contacts and Messages in the Mac app, made-up ones in the sample. */
async function face(id) {
  if (id === "me" && nativeMac && !isSample) return self?.photo ?? null; // the one at the top of the chat
  const src = isSample
    ? sampleFaces.includes(id)
      ? `src/faces/${id.toLowerCase()}.jpg`
      : null
    : nativeMac
      ? `/api/face/${encodeURIComponent(id)}`
      : null;
  if (!src) return null;
  return picture(src);
}
/** The same for an answer in the thread, which draws it when it is there. */
const photos = new Map();
function photo(id) {
  const key = `${isSample} ${id}`;
  if (!photos.has(key)) {
    photos.set(key, null);
    face(id).then((img) => {
      if (img) {
        photos.set(key, img);
        if (player) player.dirty = true;
      }
    });
  }
  return photos.get(key);
}
async function picture(src) {
  const img = new Image();
  img.src = src;
  return img.decode().then(
    () => img,
    () => null,
  );
}

/**
 * The reader in the list, at the top of the thread and in the details, because it is a chat with yourself: the photo of
 * their own card in Contacts or of their Mac account, else their initials, as Messages does it. Asked again once the way
 * to the texts is open: Contacts opens with it.
 */
let self = null;
let selfName = "";
async function loadSelf() {
  const [name, photo] = await Promise.all([
    fetch("/api/me")
      .then((r) => r.json())
      .then(
        (x) => x.name,
        () => "",
      ),
    picture(`/api/face/me?${Date.now()}`),
  ]);
  const words = name
    .trim()
    .split(/\s+/)
    .filter((w) => /^\p{L}/u.test(w));
  const initials = [words[0], words.length > 1 ? words.at(-1) : ""]
    .map((w) => [...(w ?? "")][0] ?? "")
    .join("")
    .toUpperCase();
  if (self && !photo && !self.photo && self.initials === initials) return; // nothing new
  self = photo || initials ? { photo, initials } : null;
  selfName = initials ? words.join(" ") : "";
  for (const a of document.querySelectorAll("#openMine .avatar, #details .avatar")) {
    a.classList.toggle("logo", !self);
    a.classList.toggle("face", !!photo);
    a.textContent = photo ? "" : initials;
    a.style.setProperty("background-image", photo ? `url(${photo.src})` : "");
  }
  if (player && !isSample) {
    player.thread.o.me = self;
    player.dirty = true;
  }
  if (wrap && !isSample) {
    forgetShots();
    if (card) await openCard();
  } // the photo is on the card too
}
let going = null; // ends the way back of the large card at once
/** Put the large card away. back: the reader has closed it, and it shrinks into its place in the thread, the way it came. */
function closeCard(back = false) {
  const box = $("#card");
  const shot = $("#cardShot");
  if (box.hidden) return;
  if (going) {
    if (!back) going();
    return;
  }
  card = null;
  window.__wrapped.card = null;
  player?.finish(); // the thread stands still before anybody sees it again
  const gone = () => {
    going = null;
    for (const a of [box, ...box.children].flatMap((e) => e.getAnimations())) a.cancel();
    shot.style.removeProperty("box-shadow");
    box.inert = false;
    box.hidden = true;
    settle();
  };
  const to = back && player && !player.calm && !document.hidden && player.cardRect;
  if (!to) {
    gone();
    return;
  }
  const from = shot.getBoundingClientRect();
  const k = player.view;
  const move = (e, a, b, duration, easing = "ease-out") => e.animate([a, b], { duration, easing, fill: "forwards" });
  going = gone;
  box.inert = true;
  shot.style.setProperty("box-shadow", "0 0 0 .5px var(--line)"); // the card in the thread has no shadow
  for (const e of box.children) if (e !== shot) move(e, { opacity: 1 }, { opacity: 0 }, 120);
  move(box, { backgroundColor: getComputedStyle(box).backgroundColor }, { backgroundColor: "transparent" }, 260);
  move(
    shot,
    { transform: "none", transformOrigin: "0 0" },
    {
      transform: `translate(${(to.left - from.left) / k}px, ${(to.top - from.top) / k}px) scale(${to.width / from.width})`,
      transformOrigin: "0 0",
    },
    340,
    "cubic-bezier(.32,.72,0,1)",
  ).finished.then(
    () => {
      if (going === gone) gone();
    },
    () => {},
  );
}
const SAID = {
  saved: "Saved to Photos.",
  copied: "Copied.",
  downloads: "It is in your Downloads folder.",
  airdrop: "Send it to your iPhone, then post it from there.",
  "no-airdrop": "AirDrop is off. Click More and text it to yourself.",
  failed: "That didn't work. Try again.",
};
const sending = new Set();
// sending: the ways out that have not answered yet, for example while macOS asks about Photos. A second click there does
// not send twice
let saidFor = 0;
async function sendCard(to) {
  const blob = card?.blob;
  if (!blob || sending.has(to)) return;
  const file = new File([blob], `my-${wrap.year}.png`, { type: "image/png" });
  sending.add(to);
  if (nativeMac) return handOver([file], $(`[data-to=${to}]`), { card: to, name: file.name }).catch(() => cardSaid("failed", to));
  try {
    if (to === "copy") {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      return cardSaid("copied", to);
    }
    if (to === "more") {
      await navigator.share({ files: [file] });
      return cardSaid("", to);
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    cardSaid("downloads", to);
  } catch (e) {
    cardSaid(e.name === "AbortError" ? "" : "failed", to);
  }
}
/**
 * The answer of the app stands there for a while, then the line about the names is back: "Turn off" must not be gone after
 * the first photo.
 */
function cardSaid(what, to) {
  sending.delete(to);
  if (!card) return;
  if (!SAID[what]) return cardNames();
  $("#cardNote").textContent = SAID[what];
  clearTimeout(saidFor);
  saidFor = setTimeout(cardNames, 8000);
}

// ---------- details: hide people, swap who a slide is about ----------
const SLIDE = {
  rank: "Your rank",
  sent: "How much you texted",
  reacts: "How you react",
  groupLoved: "Most reactions",
  word: "Word of the year",
  phrase: "Phrase of the year",
  reply: "Go-to reply",
  typo: "Top typo",
  type: "Your texting type",
  most: "Most texts",
  ours: "Private word",
  reacted: "Best text",
  quick: "Quickest reply",
  sticker: "Most used sticker",
  emoji: "Most used emoji",
  group: "Group chat",
  first: "Who texts first",
  double: "Double texts",
  left: "You left on delivered",
  leftMe: "Left you on delivered",
  talking: "Talking stage",
  fell: "Fell off",
  arcs: "Your arcs",
};
const SPARE = { streak: "Longest streak", starts: "Who starts" }; // SPARE: told in a thin year
const make = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const group = (title, cells, note) => {
  if (!cells.length) return [];
  const g = make("div", "group");
  g.append(...cells);
  return [make("h3", null, title), g, ...(note ? [make("p", "note", note)] : [])];
};
/** Every slide this year has something for: who it is about, or whether it is told. Slides that did not make the cut stand
 *  on "Leave out" and can be turned on. Filled again after a recount: somebody who was turned off is no longer on offer. */
function fillSwaps() {
  const box = $("#swaps");
  const at = document.activeElement?.dataset?.slide;
  if (!box) return;
  const told = new Set(player.slides.map((s) => s.id));
  box.replaceChildren(
    ...group(
      "Slides",
      [...CHOICES, ...Object.keys(SPARE)]
        .filter((id) =>
          SPARE[id]
            ? told.has(id) || prefs.pick[id] === "skip"
            : SLIDE[id] &&
              (id === "groupLoved"
                ? wrap.group?.loved
                : wrap.candidates?.[id]?.length || (id === "arcs" ? wrap.arcs?.length > 1 : wrap[id])),
        )
        .map((id) => {
          const cell = make("label", "cell");
          const sel = make("select");
          const list = wrap.candidates?.[id]?.length ? wrap.candidates[id] : [{ id: "on" }];
          sel.dataset.slide = id;
          for (const c of list) sel.append(new Option(c.id === "on" ? "On" : c.name, c.id));
          sel.append(new Option("Leave out", "skip"));
          sel.value = !told.has(id) ? "skip" : list[0].id === "on" ? "on" : wrap[id].id;
          sel.addEventListener("change", () => {
            prefs.pick[id] = sel.value;
            applyChoices();
          });
          cell.append(make("span", "nm", SLIDE[id] ?? SPARE[id]), sel);
          return cell;
        }),
    ),
  );
  if (at) box.querySelector(`[data-slide="${at}"]`)?.focus({ preventScroll: true });
}
function openDetails() {
  $("#menu").hidden = true;
  closeCompose();
  const cells = (list) =>
    list.slice(0, 25).map((c) => {
      const cell = make("label", "cell");
      const sw = make("input", "switch");
      sw.type = "checkbox";
      sw.setAttribute("role", "switch");
      sw.checked = !c.hidden && !prefs.hide.has(c.id);
      sw.addEventListener("change", () => {
        if (sw.checked) prefs.hide.delete(c.id);
        else prefs.hide.add(c.id);
        applyChoices();
      });
      cell.append(make("span", "nm", c.name), make("span", "ct", c.n.toLocaleString("en-US")), sw);
      return cell;
    });
  const swaps = make("div");
  const all = wrap.people || [];
  swaps.id = "swaps";
  $("#detailsBody").replaceChildren(
    swaps,
    ...group("People, by texts between you", cells(all.filter((c) => !c.group))),
    ...group("Groups", cells(all.filter((c) => c.group))),
    make("p", "note", "Turn somebody off and no slide names them. Totals stay the same."),
  );
  fillSwaps();
  $("#details").hidden = false;
  settle();
  $("#detailsX").focus({ preventScroll: true });
}
function closeDetails() {
  $("#details").hidden = true;
  $("#detailsBody").replaceChildren();
  settle();
  player?.name?.focus({ preventScroll: true });
}

setup();
