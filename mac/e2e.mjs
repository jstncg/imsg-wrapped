// The gate for "imsg wrapped.app", on made-up data only. Builds a test copy (it has the hooks in Tests.swift; the copy people
// install does not) and drives it in a hidden window: no Dock icon, no focus, nothing on screen.
//   node mac/e2e.mjs            -> e2e/out/mac/report.json and stills, exit 0 = pass
//   node mac/e2e.mjs own share  -> only these scenes
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
  writeSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { CONTACTS, HIDES, INITIALS, makeFixture } from "../e2e/fixture.mjs";
import { computeWrap } from "../src/stats.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "e2e/out/mac");
const TMP = join(tmpdir(), "wrapped-e2e");
const only = process.argv.slice(2);
const results = {};
const wanted = (n) => !only.length || only.includes(n.split("-")[0]); // "access-names" runs with "access"
if (!only.length) rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
mkdirSync(TMP, { recursive: true });
execFileSync("bash", [join(ROOT, "mac/build.sh"), join(TMP, "build")], {
  env: { ...process.env, WRAPPED_TEST: "1", WRAPPED_QUICK: join(TMP, "made") },
  stdio: ["ignore", "ignore", "inherit"],
});
const APP = join(TMP, "build/imsg wrapped.app/Contents/MacOS/imsg wrapped");

const TOOLS = `
const W = window.__wrapped, out = {};
const run = (sec, dt = 1 / 30) => { for (let i = 0; i < sec / dt; i++) W.player.step(dt); };
const settle = async () => { let n = 0; while (!W.player.waiting && n++ < 40) run(1); run(0.2); await sleep(60); };
`;
/**
 * WebKit writes the storage of the page half a second later, and a write can be lost when the app quits before that. So a
 * scene that changes it stays that long (STAY). And it can write after the app has quit, on a busy Mac seconds later. A
 * scene that starts sooner still finds what the one before has taken out, and begins as if macOS had just opened the app
 * again. So this waits until nobody has the files open any more.
 */
const STORE = join(
  homedir(),
  "Library/WebKit",
  execFileSync("plutil", ["-extract", "CFBundleIdentifier", "raw", join(APP, "../../Info.plist")], { encoding: "utf8" }).trim(),
  "WebsiteData/Default",
);
const STAY = "await sleep(900);";
const written = () => {
  for (let i = 0; i < 100 && spawnSync("lsof", ["-t", "+D", STORE]).stdout.length; i++) spawnSync("sleep", ["0.1"]);
};
function scene(name, fx, js, { env = {}, after } = {}) {
  if (!wanted(name)) return null;
  const dir = join(OUT, name);
  const script = join(TMP, `${name}.js`);
  rmSync(join(dir, "own/off.json"), { force: true }); // who was turned off in a run before
  mkdirSync(dir, { recursive: true });
  writeFileSync(script, `${TOOLS}\n${js}\n${/localStorage|field\(\)/.test(js) ? STAY : ""}\nreturn JSON.stringify(out);`);
  const t0 = Date.now();
  after?.();
  const r = spawnSync(APP, [], {
    env: {
      ...process.env,
      WRAPPED_E2E_JS: script,
      WRAPPED_E2E_OUT: dir,
      WRAPPED_CHAT_DB: fx?.db ?? "/nonexistent/chat.db",
      WRAPPED_ADDRESSBOOK: fx?.contacts ?? "/nonexistent",
      WRAPPED_E2E_MACOS: "27.2",
      ...env,
    },
    timeout: 300000,
  });
  written(); // the same on every Mac
  let report;
  try {
    report = JSON.parse(readFileSync(join(dir, "report.json"), "utf8"));
  } catch {
    report = { error: `no report (exit ${r.status} ${r.signal ?? ""})` };
  }
  const got = report.result ? JSON.parse(report.result) : { error: report.error };
  got.wallSeconds = (Date.now() - t0) / 1000;
  return got;
}
// A run that was stopped in the middle leaves its notes in the storage of the test app, and with "asked" the next one
// would begin as if macOS had just opened the app again.
{
  const script = join(TMP, "clean.js");
  const dir = join(TMP, "clean");
  mkdirSync(dir, { recursive: true });
  writeFileSync(script, `localStorage.clear(); ${STAY} return "{}";`);
  spawnSync(APP, [], {
    env: {
      ...process.env,
      WRAPPED_E2E_JS: script,
      WRAPPED_E2E_OUT: dir,
      WRAPPED_CHAT_DB: "/nonexistent/chat.db",
      WRAPPED_ADDRESSBOOK: "/nonexistent",
      WRAPPED_E2E_MACOS: "27.2",
    },
    timeout: 60000,
  });
  written();
}
const check = (scene, name, pass, note) => {
  (results[scene] ??= {})[name] = pass ? true : { got: note ?? null };
  /* an object, whatever the note is: numbers and texts in the results are measurements, and nobody counts them */ console.log(
    pass ? "ok  " : "FAIL",
    `${scene}: ${name}`,
    pass ? "" : (JSON.stringify(note) ?? ""),
  );
};

const SLIDES = 25; // the sample: the first line, twenty-three questions, the card
const fx = makeFixture(join(TMP, "fx"));
const now = new Date();
const strip = (w) => {
  const { people, candidates, byHour, byMonth, owner, ...x } = w;
  return JSON.parse(JSON.stringify(x), (k, v) => (typeof v === "number" && !Number.isInteger(v) ? Number(v.toPrecision(12)) : v));
}; // Node and WebKit take a logarithm to a different last digit

// 1. The sample needs no permission and plays all its slides.
{
  const g = scene(
    "sample",
    null,
    `
    out.first = W.state; out.menuList = await menu(); await snap("list.png"); document.querySelector("#openSample").click(); await sleep(150);
    out.state = W.state; out.menuStory = await menu(); out.slides = W.slides; out.seen = [];
    for (const mode of [false, true]) { await dark(mode); await sleep(250);
      for (let i = 0; i < W.slides; i++) { W.player.go(i); if (!mode) out.seen.push(W.slide); await settle(); if (W.player.asking) { W.player.press(); run(0.6); await settle(); } await save((mode ? "dark-" : "light-") + String(i + 1).padStart(2, "0") + ".png", W.player.canvas.toDataURL()); }
      await until(() => { run(0.5); return W.card; }, 20000); document.querySelector("#cardX").click(); } // the card opens over everything at the end
    W.player.go(0); const click = (clientX, clientY) => document.querySelector(".th-pad").dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, clientX, clientY })), field = () => click(220, 826);
    out.taps = []; await settle(); for (let i = 1; i < W.slides; i++) { run(20); const stayed = W.slide === i && W.player.waiting && !!W.player.asking; await sleep(320); if (i % 2) field(); else click(60, 300); run(0.6); const sent = !W.player.asking || W.slide > i; if (i < W.slides - 1) await settle(); out.taps.push(stayed && sent && W.slide === Math.min(i + 1, W.slides - 1)); }
    // The card is the last message. It opens by itself once, and then again with every click on it, or in the field.
    await until(() => { run(0.5); return W.card; }, 20000); out.card = !document.querySelector("#card").hidden && W.slide === W.slides - 1; await sleep(1200); await snap("card.png");
    const shut = async () => { document.querySelector("#cardX").click(); run(6); await sleep(400); return document.querySelector("#card").hidden && !W.card && W.slide === W.slides - 1; }; out.once = await shut(); await snap("end.png");
    const { r, y } = W.player.thread.last.lay.rows.find(({ r }) => r.kind === "card"); click(16 + r.w / 2, y + r.h / 2); await until(() => W.card, 20000); out.again = [await shut()]; field(); await until(() => W.card, 20000); out.again.push(W.slide === W.slides - 1); await shut();
    // Opened by hand right after it has landed, and closed: it does not come a second time by itself.
    W.player.go(W.slides - 1); await until(() => { run(0.2); return W.player.waiting && W.player.asking; }, 20000); W.player.press(); await until(() => { run(0.8); return W.player.ended; }, 90000); W.command("card"); await until(() => W.card, 20000); out.byHand = await shut();`,
  );
  if (g) {
    check("sample", "opens on the list", g.first === "list", g);
    check("sample", "plays without permission", g.state === "story" && g.slides === SLIDES, g);
    check(
      "sample",
      "the menu bar offers the eleven story commands only while a story plays",
      g.menuList?.length === 0 && g.menuStory?.length === 11,
      [g.menuList, g.menuStory],
    );
    check("sample", "every slide shows in turn", JSON.stringify(g.seen) === JSON.stringify([...Array(SLIDES).keys()]), g.seen);
    check(
      "sample",
      "every question waits in the field, a click anywhere sends it, and the answers lead to the next one",
      g.taps?.length === SLIDES - 1 && g.taps.every(Boolean),
      g.taps,
    );
    check(
      "sample",
      "the card opens by itself at the end, once, and again with a click on it or in the field",
      g.card && g.once && JSON.stringify(g.again) === "[true,true]",
      [g.card, g.once, g.again],
    );
    check(
      "sample",
      "opened by hand as soon as it is there, and closed: the card does not open by itself after that",
      g.byHand === true,
      g.byHand,
    );
  }
}

// 1b. The story on its own clock. All other scenes move the time by hand, and none of them sees a player that has fallen
// asleep for good. A hidden window gets no frames, so they come from messages here, and the clock runs six times as fast.
// Only the questions are clicked. The card has to open by itself.
{
  const g = scene(
    "alive",
    null,
    `
    const now = performance.now.bind(performance), t0 = now(), later = window.setTimeout; performance.now = () => t0 + (now() - t0) * 6; window.setTimeout = (f, ms = 0, ...a) => later(f, ms / 6, ...a);
    let n = 0; const off = new Set(); window.requestAnimationFrame = (f) => { const id = ++n, c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); if (!off.delete(id)) f(performance.now()); }; c.port2.postMessage(0); return id; }; window.cancelAnimationFrame = (id) => off.add(id);
    const soon = async (test) => { const from = now(); while (!test()) { if (now() - from > 12000) return false; await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); } return true; };
    document.querySelector("#openSample").click(); await soon(() => W.player); const p = W.player; out.sent = 0; out.stuck = null;
    for (let i = 1; i < p.slides.length; i++) { if (!(await soon(() => p.waiting && p.asking && p.asks(p.at) === p.asking && p.slides[p.at] === p.slides[i]))) { out.stuck = [p.slides[p.at].id, p.slides[i].id, !!p.slept]; break; } p.press(); out.sent++; if (!(await soon(() => !p.asking || p.at > i))) { out.stuck = ["not sent", p.slides[i].id]; break; } }
    out.questions = p.slides.length - 1; out.card = out.stuck ? false : await soon(() => W.card); out.sleeps = await soon(() => p.slept && !p.raf);`,
  );
  if (g) {
    check(
      "alive",
      "the story goes on by itself after every answer, and a question is all that waits",
      g.stuck === null && g.sent === g.questions,
      g.stuck ?? g.error ?? [g.sent, g.questions],
    );
    check("alive", "the card opens by itself, and then nothing runs any more", g.card === true && g.sleeps === true, [
      g.card,
      g.sleeps,
    ]);
  }
}

// 2. Your own year: the app finds exactly what the same list says, through SQLite, Contacts and the worker.
{
  const g = scene(
    "own",
    fx,
    `
    const t0 = performance.now(); document.querySelector("#openMine").click(); await until(() => W.state === "story" && W.wrap); out.ms = W.readMs; out.waited = performance.now() - t0; out.me = W.player.thread.o.me; out.avatar = document.querySelector("#openMine .avatar").textContent;
    out.wrap = W.wrap; out.sql = await sql(W.wrap.year); out.ids = W.player.slides.map((s) => s.id);
    const lines = () => [...document.querySelectorAll(".th-log li")].map((x) => x.textContent), asked = () => W.player.asking?.text ?? null, bubble = () => W.player.thread.last.lay.rows.find(({ r }) => r.ask).y, dots = () => W.player.thread.rows.some((r) => r.kind === "ghost" && r.t0 <= W.player.t && W.player.t < r.t1);
    await settle(); await snap("typed.png"); out.typed = [asked(), lines(), W.player.waiting]; W.player.press(); run(0.6); await settle(); await snap("told.png"); out.told = [asked(), lines()];
    // The same with a year that is read late: each reading waits until the scene lets it go.
    const real = window.fetch, held = [], ready = () => until(() => W.state === "story" && W.wrap); window.fetch = (u, o) => (u === "/api/year" ? new Promise((go) => held.push(go)).then(() => real(u, o)) : real(u, o));
    const again = async () => { const old = W.player; document.querySelector(".th-back")?.click(); document.querySelector("#openMine").click(); await until(() => W.player !== old && held.length); };
    // Sent before the year is read: the dots, more clicks change nothing, and then the numbers come by themselves.
    await again(); await settle(); out.early = [W.state, asked(), lines().length]; W.player.press(); run(2.5); out.dots = [W.state, dots(), lines()]; W.player.press(); W.player.press(); run(1); await snap("dots.png"); out.calm = [dots(), lines().length]; const y = bubble(); held.pop()(); await ready(); W.player.step(0); out.jump = bubble() - y; run(0.6); await settle(); out.byItself = [asked(), lines()];
    // The year comes while the question stands there and nobody has sent it: it stays, and a click sends it.
    await again(); await settle(); const stood = asked(); held.pop()(); await ready(); W.player.step(0); out.stands = [asked() === stood, W.player.waiting, lines().length]; W.player.press(); run(0.6); await settle(); out.after = lines();
    // A click before the question stands there sends nothing that nobody has read. It takes a click of its own.
    await again(); W.player.press(); run(3); out.eager = [asked() === stood, W.player.waiting, lines().length]; held.pop()(); await ready(); W.player.step(0); out.eagerStands = [asked() === stood, lines().length]; W.player.press(); run(0.6); await settle(); out.eagerSaid = lines();
    // A key sends it too, before the year is read.
    await again(); await settle(); document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); run(2.5); out.key = [W.state, dots(), lines().length]; held.pop()(); await ready();
    // The back arrow while the dots run, and in again: the old reading ends later and changes nothing.
    await again(); await settle(); W.player.press(); run(2); const old = held.pop(); await again(); await settle(); old(); await sleep(600); out.back = [W.state, asked(), lines().length, dots()]; held.pop()(); await ready(); W.player.press(); run(0.6); await settle(); out.backSaid = lines();`,
  );
  if (g) {
    const byName = (w) => {
      const strip = (x) => {
        if (x && typeof x === "object") {
          delete x.id;
          delete x.chat;
          Object.values(x).forEach(strip);
        }
      };
      strip(w);
      return w;
    };
    const want = byName(strip(computeWrap(fx.messages, { year: fx.year, now, stickers: fx.stickers })));
    const got = g.wrap ? byName(strip(g.wrap)) : {};
    check(
      "own",
      "the sticker comes with its picture",
      /^data:image\/png;base64,.{200}/.test(g.wrap?.sticker?.png),
      g.wrap?.sticker,
    );
    if (got.sticker) delete got.sticker.png;
    delete want.sticker?.png;
    const off = Object.keys(want).filter((k) => JSON.stringify(want[k]) !== JSON.stringify(got[k]));
    check(
      "own",
      "every number matches the list the database was made from",
      !off.length,
      off.map((k) => ({ [k]: [want[k], got[k]] })),
    );
    const future = fx.messages.filter((m) => m.t >= now.getTime() + 864e5).length;
    check("own", "a plain SQL count agrees", Math.abs(g.sql?.total - (got.total + future + 20)) === 0, {
      sql: g.sql,
      total: got.total,
      future,
      reactionsAsText: 20,
    });
    check("own", "Maya's phone, email and SMS are one person", got.topChats?.[0].name === "Maya Chen", got.topChats);
    check(
      "own",
      "the story follows in the same thread",
      g.ids?.slice(0, 2).join() === "-hello,sent" && g.ids.includes("most") && g.ids.slice(-3).join() === "rank,type,recap",
      g.ids,
    );
    check("own", "46,000 messages in under 3 seconds", g.ms < 3000, g.ms);
    const Q = /^You: ok be honest, how much did i text (this year|in \d{4})\?$/;
    const full = (list) =>
      list?.length > 1 &&
      Q.test(list[0]) &&
      list.filter((t) => Q.test(t)).length === 1 &&
      /^imsg wrapped: [\d,]+k?( texts)?\.$/.test(list[1]);
    const next = (q) => q && !/how much did i text/.test(q);
    check(
      "own",
      "the chat is empty, the question stands in the field, and one click sends it: then the numbers, then the next question",
      /how much did i text (this year|in \d{4})\?$/.test(g.typed?.[0]) &&
        g.typed[1].length === 0 &&
        g.typed[2] === true &&
        full(g.told?.[1]) &&
        next(g.told[0]),
      [g.typed, g.told, g.error],
    );
    check(
      "own",
      "sent before the year is read: the dots, more clicks change nothing, and the numbers come by themselves",
      g.early?.[0] === "reading" &&
        Q.test(`You: ${g.early[1]}`) &&
        g.early[2] === 0 &&
        g.dots?.[0] === "reading" &&
        g.dots[1] === true &&
        g.dots[2].length === 1 &&
        JSON.stringify(g.calm) === "[true,1]" &&
        full(g.byItself?.[1]) &&
        next(g.byItself[0]),
      [g.early, g.dots, g.calm, g.byItself, g.error],
    );
    check("own", "the numbers take the place of the dots without a jump", Math.abs(g.jump) < 0.5, g.jump);
    check(
      "own",
      "the year comes before the click: the question stays as it is, and a click sends it",
      JSON.stringify(g.stands) === "[true,true,0]" && full(g.after),
      [g.stands, g.after],
    );
    check(
      "own",
      "a click before the question stands there sends nothing, and the next one sends it",
      JSON.stringify(g.eager) === "[true,true,0]" && JSON.stringify(g.eagerStands) === "[true,0]" && full(g.eagerSaid),
      [g.eager, g.eagerStands, g.eagerSaid],
    );
    check(
      "own",
      "Return sends the question too, also before the year is read",
      JSON.stringify(g.key) === '["reading",true,1]',
      g.key,
    );
    check(
      "own",
      "the back arrow while the dots run, and in again: an empty chat with the question, and the old reading changes nothing",
      g.back?.[0] === "reading" && Q.test(`You: ${g.back[1]}`) && g.back[2] === 0 && g.back[3] === false && full(g.backSaid),
      [g.back, g.backSaid],
    );
    check(
      "own",
      "no photo of the reader: their initials, in the list and at the top",
      g.me?.initials === "AK" && !g.me.photo && g.avatar === "AK",
      [g.me, g.avatar],
    );
  }
}

// 3. No access yet: the thread asks, opens nothing by itself, and starts on its own when the switch is on.
{
  const locked = join(TMP, "locked.db");
  copyFileSync(fx.db, locked);
  // The move to Applications, with made-up folders and a made-up app that carries the mark of a download.
  const place = join(TMP, "place");
  const from = join(place, "from/imsg wrapped.app");
  const shut = join(place, "shut");
  const home = join(place, "home");
  const newer = join(place, "newer/imsg wrapped.app");
  const held = join(place, "held");
  const hold = (on) => spawnSync("chflags", ["-R", on ? "uchg" : "nouchg", join(held, "imsg wrapped.app")]);
  const marked = (p) => spawnSync("xattr", ["-p", "com.apple.quarantine", p]).status === 0;
  if (wanted("access")) {
    if (existsSync(shut)) chmodSync(shut, 0o755);
    hold(false);
    rmSync(place, { recursive: true, force: true });
    for (const [app, text] of [
      [newer, "newer"],
      [join(held, "imsg wrapped.app"), "older"],
    ]) {
      mkdirSync(join(app, "Contents"), { recursive: true });
      writeFileSync(join(app, "Contents/a"), text);
    }
    hold(true);
    mkdirSync(join(from, "Contents"), { recursive: true });
    mkdirSync(shut);
    writeFileSync(join(from, "Contents/a"), "a");
    for (const f of [from, join(from, "Contents/a")])
      execFileSync("xattr", ["-w", "com.apple.quarantine", "0081;00000000;Safari;", f]);
    chmodSync(shut, 0o555);
  }
  if (wanted("access")) chmodSync(locked, 0o000);
  const g = scene(
    "access",
    { db: locked, contacts: fx.contacts },
    `
    const posted = [], bridge = window.webkit.messageHandlers.wrapped, real = bridge.postMessage.bind(bridge), asked = () => posted.filter((m) => m.openSettings).length;
    Object.defineProperty(bridge, "postMessage", { configurable: true, value: (m) => { posted.push(m); return real(m); } });
    const way = () => (document.querySelector("#way").hidden ? null : document.querySelector("#way button").textContent);
    const click = (x, y) => document.querySelector(".th-pad").dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, clientX: x, clientY: y }));
    document.querySelector("#openMine").click(); await until(() => W.state === "access"); document.querySelector(".th-back").click(); document.querySelector("#openMine").click(); await until(() => W.state === "access"); await sleep(2500); // back and in again: the first run ends in the meantime and must leave the button alone
    await settle(); await snap("ask.png"); out.hint = way();
    out.ask = [...document.querySelectorAll(".th-log li")].map((x) => x.textContent);
    out.place = await post({ place: ${JSON.stringify([shut, home])}, app: ${JSON.stringify(from)} }); out.held = await post({ place: ${JSON.stringify([held, home])}, app: ${JSON.stringify(newer)} }); out.newer = await post({ place: ${JSON.stringify([shut, home])}, app: ${JSON.stringify(newer)} });
    out.opens = [asked()]; click(200, 300); out.opens.push(asked()); document.querySelector("#way button").click(); out.opens.push(asked()); await sleep(50); out.after = way(); out.dot = document.querySelector("#openMine").classList.contains("unread");
    await until(() => W.state === "story" && W.wrap, 20000); out.started = true; out.total = W.wrap.total; await settle(); out.typed = W.player.asking?.text; out.then = [...document.querySelectorAll(".th-log li")].map((x) => x.textContent); W.player.press(); run(0.6); await settle(); out.first = [...document.querySelectorAll(".th-log li")].map((x) => x.textContent); out.app = await access(); out.kept = localStorage.getItem("wrapped.asked"); localStorage.removeItem("wrapped.asked");`,
    {
      after: () => {
        const asked = join(OUT, "access/ask.png");
        rmSync(asked, { force: true });
        spawnSync("sh", [
          "-c",
          `(for i in $(seq 200); do [ -e '${asked}' ] && break; sleep 0.5; done; sleep 5; chmod 644 '${locked}') >/dev/null 2>&1 &`,
        ]);
      },
    },
  ); // the access comes five seconds after the question stands there, also on a slow Mac
  if (g) {
    const there = join(home, "imsg wrapped.app");
    check(
      "access",
      "the move: into the first folder that may be written, whole, without the mark of a download, and with nothing left over",
      g.place === there &&
        marked(from) &&
        !marked(there) &&
        !marked(join(there, "Contents/a")) &&
        g.newer === there &&
        readFileSync(join(there, "Contents/a"), "utf8") === "newer" &&
        readdirSync(home).join() === "imsg wrapped.app" &&
        !readdirSync(shut).length,
      [g.place, marked(from), marked(there), existsSync(home) && readdirSync(home), readdirSync(shut)],
    );
    check(
      "access",
      "the move: an older copy that cannot go stays whole, and there are never two",
      g.held === "" &&
        readdirSync(held).join() === "imsg wrapped.app" &&
        readFileSync(join(held, "imsg wrapped.app/Contents/a"), "utf8") === "older",
      [g.held, readdirSync(held)],
    );
    check(
      "access",
      "asks in the thread, with a message of its own that everything stays private, before what it reads",
      g.ask?.length === 3 &&
        /locks your texts/.test(g.ask[0]) &&
        /everything stays private on this Mac\. nothing is uploaded/.test(g.ask[1]) &&
        /nothing else/.test(g.ask[2]) &&
        g.hint === "Turn on Full Disk Access",
      g,
    );
    check(
      "access",
      "only a click on the button opens System Settings",
      JSON.stringify(g.opens) === "[0,0,1]" && g.after === "Open the list again" && g.dot === false,
      [g.opens, g.after, g.dot],
    );
    check("access", "starts by itself once the switch is on", g.started === true && g.total > 40000, g);
    check(
      "access",
      "then it says that it is in, once, the question stands in the field, and a click brings the numbers",
      /how much did i text this year/.test(g.typed) &&
        /i'm in\./.test(g.then?.at(-1)) &&
        g.first?.filter((t) => /i'm in\./.test(t)).length === 1 &&
        g.first.filter((t) => /^You: ok be honest/.test(t)).length === 1 &&
        /^imsg wrapped: [\d,]+k?( texts)?\.$/.test(g.first[g.first.findIndex((t) => /^You: ok/.test(t)) + 1]),
      [g.typed, g.then, g.first],
    );
    check(
      "access",
      "up to 27.2: the old address, no question about Contacts, no panel",
      g.app?.settings === "x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles" &&
        g.app.questions === 0 &&
        !g.app.panel.at,
      g.app,
    );
  }
  if (wanted("access")) hold(false);
  chmodSync(locked, 0o644);
}

// 3b. The same from macOS 27.3 on: the reader picks the folder, and macOS opens that one only. Here chmod keeps the
// made-up folders shut.
if (wanted("access")) {
  const boxes = [];
  const shut = (...paths) => paths.forEach((p) => chmodSync(p, 0o000));
  const open = (...paths) => paths.forEach((p) => existsSync(p) && chmodSync(p, 0o755));
  /** Messages with chat.db and the stickers in Attachments, as on a Mac, and Contacts beside it. */
  const box = (name) => {
    const dir = join(TMP, "box", name);
    const folder = join(dir, "Messages");
    const files = join(folder, "Attachments");
    const contacts = join(dir, "AddressBook");
    const db = join(folder, "chat.db");
    open(folder, files, contacts);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(files, { recursive: true });
    mkdirSync(contacts);
    copyFileSync(fx.db, db);
    copyFileSync(join(fx.contacts, "AddressBook-v22.abcddb"), join(contacts, "AddressBook-v22.abcddb"));
    for (const f of readdirSync(join(TMP, "fx")).filter((f) => f.startsWith("sticker-")))
      copyFileSync(join(TMP, "fx", f), join(files, f));
    execFileSync("sqlite3", [db, `update attachment set filename = replace(filename, '${join(TMP, "fx")}', '${files}')`]);
    boxes.push(folder, files, contacts);
    return { db, contacts, folder, files };
  };
  const STEPS = `
    const lines = () => [...document.querySelectorAll(".th-log li")].map((x) => x.textContent), field = () => document.querySelector("#way button").click();
    const way = () => (document.querySelector("#way").hidden ? null : document.querySelector("#way button").textContent);
    const ask = async (name) => { await settle(); await snap(name + ".png"); return { says: lines(), field: way() }; }, answer = async (name) => { field(); run(9); await snap(name + ".png"); return { says: lines(), field: way() }; };
    const started = async () => { await until(() => W.state === "story" && W.wrap, 20000); out.wrap = W.wrap; await settle(); W.player.press(); run(0.6); await settle(); await snap("start.png"); out.says = lines(); out.app = await access(); };`;
  const numbers = ["total", "sent", "received", "perDay", "days", "emoji"];
  const pick = (w) =>
    JSON.stringify(
      numbers.map((k) => w?.[k]),
      (k, v) => (k === "who" ? undefined : v),
    ); // who sent the emoji is a name
  const want = JSON.parse(
    JSON.stringify(
      computeWrap(fx.messages, {
        year: fx.year,
        now,
        stickers: null /* with the folder alone nobody can see them, and that is not "none" */,
      }),
    ),
  );
  const last = (x) => x?.says?.at(-1) ?? "";
  const ADDRESS = "x-apple.systempreferences:com.apple.preference.security?Privacy_FilesAndFolders";
  const MISSING = /numbers, not names/;

  // Up to 27.2, the wrong way: a double click, System Settings closed too early, the back arrow, the app quit in the
  // middle, the switch turned off later.
  {
    const b = box("steps");
    shut(b.folder);
    const g = scene(
      "access-steps",
      b,
      `${STEPS}
      const posted = [], bridge = window.webkit.messageHandlers.wrapped, real = bridge.postMessage.bind(bridge); Object.defineProperty(bridge, "postMessage", { configurable: true, value: (m) => { posted.push(m); return real(m); } });
      await snap("list.png"); const row = document.querySelector("#openMine"); row.click(); row.click(); await until(() => W.state === "access"); out.ask = (await ask("ask")).says; const button = document.querySelector("#way button"); button.click(); button.click(); run(9); await snap("then.png"); out.then = lines(); out.posted = posted.filter((m) => m.openSettings).length;
      await sleep(2600); dispatchEvent(new Event("focus")); await sleep(1800); await settle(); await snap("still.png"); out.still = { says: lines(), field: way() }; await dark(false); await sleep(250); run(0.1); await snap("still-light.png"); await dark(true);
      document.querySelector(".th-back").click(); out.left = [W.state, way()]; document.querySelector("#openMine").click(); await until(() => W.state === "access"); out.back = await ask("back"); await unlock(); await started();`,
    );
    const n = (list, what) => list?.filter((t) => what.test(t)).length;
    check(
      "access",
      "a double click on the list opens one thread, with one ask",
      g.ask?.length === 3 && /locks your texts/.test(g.ask[0]),
      g.ask,
    );
    check(
      "access",
      "a double click on the button is one answer in the thread, with the steps in it",
      g.posted >= 1 && n(g.then, /switch next to imsg wrapped/) === 1 && n(g.then, /click Quit & Reopen/) === 1,
      [g.posted, g.then, g.error],
    );
    check(
      "access",
      "closed too early: says what to do and has the button again",
      /if it is on already, turn it off and on again/.test(last(g.still)) && g.still.field === "Turn on Full Disk Access",
      g.still,
    );
    check(
      "access",
      "the back arrow hides the button, and the same ask is there again after it",
      JSON.stringify(g.left) === '["list",null]' &&
        g.back?.field === "Turn on Full Disk Access" &&
        /turn it off and on again/.test(last(g.back)) &&
        n(g.says, /i'm in\./) === 1,
      [g.left, g.back, g.says],
    );
    const h = scene(
      "access-reopened",
      b,
      `${STEPS} await until(() => W.state === "story" && W.wrap, 20000); await settle(); await snap("start.png"); out.says = lines(); out.typed = W.player.asking?.text; document.querySelector(".th-back").click();
      await until(async () => !(await (await fetch("/api/access")).json()).open, 20000); localStorage.removeItem("wrapped.asked"); document.querySelector("#openMine").click(); await until(() => W.state === "access"); out.off = await ask("off"); field();`,
      { after: () => spawnSync("sh", ["-c", `(sleep 7; chmod 000 '${b.folder}') >/dev/null 2>&1 &`]) },
    );
    check(
      "access",
      '"Quit & Reopen" clicked after the app is in already: back in the same thread, not on the list',
      n(h.says, /i'm in\./) === 1 && h.says.length === 1 && /ok be honest/.test(h.typed),
      [h.says, h.typed, h.error],
    );
    check(
      "access",
      "the switch turned off later: it asks from the start again",
      /locks your texts/.test(h.off?.says.join()) &&
        h.off.field === "Turn on Full Disk Access" &&
        !/almost/.test(h.off.says.join()),
      [h.off, h.error],
    );
    const q = scene(
      "access-quit",
      b,
      `${STEPS} await until(() => W.state === "access"); out.back = await ask("back"); localStorage.removeItem("wrapped.asked");`,
    );
    check(
      "access",
      "quit in the middle and opened again: the thread is there, with what to do",
      /almost\. i can't read your texts yet/.test(q.back?.says.join()) && q.back.field === "Turn on Full Disk Access",
      [q.back, q.error],
    );
  }

  // Somebody had the app when it had another id. What its page stored lies in a made-up ~/Library, as WebKit writes it.
  {
    const b = box("moved");
    const lib = join(TMP, "box", "moved", "Library");
    const there = join(lib, "WebKit/com.jstncg.wrapped.mac");
    const store = join(there, "WebsiteData/Default/a/a/LocalStorage");
    shut(b.folder);
    mkdirSync(store, { recursive: true });
    const n = (list, what) => list?.filter((t) => what.test(t)).length;
    const hex = (text) => Buffer.from(text, "utf16le").toString("hex");
    execFileSync("sqlite3", [
      join(store, "localstorage.sqlite3"),
      `create table ItemTable (key text unique, value blob); insert into ItemTable values ('wrapped.off', x'${hex('["p:Theo Varga"]')}'), ('wrapped.skip', x'${hex('["quick"]')}'), ('wrapped.asked', x'${hex("1")}')`,
    ]);
    const g = scene(
      "access-moved",
      b,
      `${STEPS} out.state = W.state; document.querySelector("#openMine").click(); await until(() => W.state === "access"); out.ask = await ask("ask"); await unlock(); await started(); out.stored = [localStorage.getItem("wrapped.moved"), localStorage.getItem("wrapped.off")]; out.ids = W.player.slides.map((s) => s.id); out.text = JSON.stringify(W.player.thread.script); localStorage.clear();`,
      { env: { WRAPPED_E2E_LIBRARY: lib } },
    );
    check(
      "access",
      "who had the app with its old id reads why their Mac asks again, once, and what became of the old permission",
      g.state === "list" &&
        /: hi again\..*allow the access once more\.$/.test(g.ask?.says[0]) &&
        /gone already\.$/.test(g.ask.says[1]) &&
        n(g.ask.says, /locks your texts/) === 1 &&
        JSON.stringify(g.stored) === '["",null]',
      [g.state, g.ask, g.stored, g.error],
    );
    check(
      "access",
      "right before their year they read that the people they turned off are not known any more, and nothing of the old storage is left",
      n(g.says, /turn them off again\.$/) === 1 && !existsSync(there),
      [g.says, existsSync(there)],
    );
  }

  // Started from the download window. A test never moves the app: the answers of the app are made up here, and Place.put
  // is checked above.
  {
    const g = scene(
      "access-move",
      null,
      `${STEPS}
      const real = window.fetch; let stand = "move"; window.fetch = (u, o) => (u === "/api/access" ? Promise.resolve(new Response(JSON.stringify({ way: stand }))) : real(u, o));
      document.querySelector("#openMine").click(); await until(() => W.state === "access"); out.ask = await ask("ask"); field(); field(); run(9); await snap("then.png"); out.then = { says: lines(), field: way() };
      stand = "drag"; await until(() => way() === "Open the window again"); out.drag = await ask("drag"); field(); run(9); out.after = lines(); localStorage.removeItem("wrapped.asked");`,
    );
    check(
      "access",
      "from the download window: says that nothing leaves the Mac, and moves with one click",
      /nothing leaves this Mac/.test(g.ask?.says.join()) &&
        g.ask.field === "Move me to Applications" &&
        g.then?.says.filter((t) => /moving in/.test(t)).length === 1,
      [g.ask, g.then, g.error],
    );
    check(
      "access",
      "when the move does not work, it says so and what to drag where",
      /i can't move in by myself.*drag imsg wrapped into your Applications folder.*quit me/.test(g.drag?.says.join(" ")) &&
        /there it is again/.test(g.after?.at(-1)),
      [g.drag, g.after],
    );
  }

  // Only the folder: the attachments stay shut, and the reader says no about Contacts.
  {
    const b = box("folder");
    shut(b.files, b.contacts, b.folder);
    const g = scene(
      "access-folder",
      b,
      `${STEPS}
      document.querySelector("#openMine").click(); await until(() => W.state === "access"); out.ask = await ask("ask"); out.before = await access();
      out.then = await answer("then"); await started();
      for (let i = 0; i < W.slides; i++) { W.player.go(W.player.o.first + i); await settle(); if (i < W.slides - 1 && W.player.asking) { W.player.press(); run(0.6); await settle(); } } out.played = W.slide === W.slides - 1; W.command("card"); await until(() => W.card, 20000); out.face = await fetch("/api/face/" + encodeURIComponent(W.wrap.topChats[0].id)).then((r) => r.ok, () => false); await snap("card.png");
      const old = W.player, real = window.fetch; dispatchEvent(new Event("focus")); await sleep(400); out.stays = W.player === old; window.fetch = (u, o) => (u === "/api/access" ? Promise.resolve(new Response('{"open":true,"named":true}')) : real(u, o)); // as if turned on in System Settings
      dispatchEvent(new Event("focus")); await until(() => W.player !== old && W.state === "story" && W.wrap, 20000); out.later = await access(); localStorage.removeItem("wrapped.asked");`,
      { env: { WRAPPED_E2E_MACOS: "27.3" } },
    );
    check(
      "access",
      "27.3: asks for the folder, says why, and opens nothing by itself",
      /everything stays private on this Mac\. nothing is uploaded/.test(g.ask?.says?.join(" ")) &&
        g.ask.says.length === 4 &&
        g.ask.field === "Choose Folder, then Messages" &&
        !g.before?.panel.at,
      [g.ask, g.before, g.error],
    );
    check(
      "access",
      "27.3: the panel stands on the folder, for one click, and takes no other",
      g.app?.panel.at === "Messages" &&
        g.app.panel.button === "Allow This Folder" &&
        g.then?.says.some((t) => t.includes(g.app.panel.button)) &&
        g.app.panel.folders &&
        g.app.panel.folder &&
        !g.app.panel.inside &&
        !g.app.panel.other,
      g.app,
    );
    check(
      "access",
      "27.3: with that folder only and no contacts, it starts by itself and every total is right",
      pick(g.wrap) === pick(want),
      [pick(g.wrap), pick(want)],
    );
    check(
      "access",
      "27.3: asked once about Contacts, and the thread says that names are missing",
      g.app?.questions === 1 &&
        g.says?.filter((t) => MISSING.test(t)).length === 1 &&
        /^\+1 \d{3}-/.test(g.wrap?.topChats[0].name),
      [g.app?.questions, g.says, g.wrap?.topChats],
    );
    check(
      "access",
      "27.3: says where Contacts is turned on, and notices it when the reader comes back",
      g.says?.some((t) => /System Settings, Privacy & Security, Contacts\. then open me again/.test(t)) &&
        g.stays === true &&
        g.later?.questions === 2,
      [g.says, g.stays, g.later, g.error],
    );
    check(
      "access",
      "27.3: stickers it cannot see are not counted, and every slide and the card still play",
      g.wrap?.sticker === null && g.played === true && g.face === false,
      [g.wrap?.sticker, g.played, g.face, g.error],
    );
  }

  // The reader says yes: the names come from the question of macOS, not from the files. A .vcf stands in for the cards
  // that macOS hands over.
  {
    const b = box("names");
    const cards = join(TMP, "cards.vcf");
    const photo = readFileSync(join(TMP, "fx/sticker-0.png")).toString("base64");
    writeFileSync(
      cards,
      Object.values(CONTACTS)
        .map(([first, last], i) =>
          [
            "BEGIN:VCARD",
            "VERSION:3.0",
            `N:${last ?? ""};${first};;;`,
            `FN:${[first, last].filter(Boolean).join(" ")}`,
            `TEL;type=CELL:(416) 555-${String(100 + i).padStart(4, "0")}`,
            ...(first === "Maya" ? ["EMAIL:Maya.Chen@example.com", `PHOTO;ENCODING=b;TYPE=PNG:${photo}`] : []),
            "END:VCARD",
          ].join("\r\n"),
        )
        .join("\r\n"),
    );
    shut(b.files, b.contacts, b.folder);
    const g = scene(
      "access-names",
      b,
      `${STEPS}
      document.querySelector("#openMine").click(); await until(() => W.state === "access"); await settle(); field(); await started(); out.named = (await (await fetch("/api/access")).json()).named; localStorage.removeItem("wrapped.asked");
      out.photo = await fetch("/api/face/" + encodeURIComponent("p:Maya Chen")).then((r) => r.ok, () => false);`,
      { env: { WRAPPED_E2E_MACOS: "27.3", WRAPPED_E2E_CARDS: cards } },
    );
    const named = (w) => {
      const bare = (x) => {
        if (x && typeof x === "object") {
          delete x.id;
          delete x.chat;
          Object.values(x).forEach(bare);
        }
      };
      const y = strip(w);
      bare(y);
      return y;
    };
    const a = named(want);
    const got = g.wrap ? named(g.wrap) : {};
    const off = Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(got[k]));
    check(
      "access",
      "27.3: after a yes about Contacts, every number and name is the same as with the files",
      !off.length && g.app?.questions === 1 && g.named === true && !g.says?.some((t) => MISSING.test(t)),
      [off.map((k) => ({ [k]: [a[k], got[k]] })), g.app?.questions, g.error],
    );
    check("access", "27.3: the photo of a contact comes along", g.photo === true, g.photo);
  }

  // The pick did not help: System Settings is the second way, and the app starts by itself when the folder opens.
  {
    const b = box("settings");
    shut(b.files, b.contacts, b.folder);
    const g = scene(
      "access-settings",
      b,
      `${STEPS}
      document.querySelector("#openMine").click(); await until(() => W.state === "access"); await settle(); field(); await until(() => way() === "Open Settings"); out.ask = await ask("ask"); out.then = await answer("then"); await unlock(); await started(); localStorage.removeItem("wrapped.asked");`,
      { env: { WRAPPED_E2E_MACOS: "27.3", WRAPPED_E2E_PICK: "useless" } },
    );
    check(
      "access",
      "27.3: when the pick does not help, System Settings, with every click named",
      /there is a second way/.test(last(g.ask)) &&
        /click \+, choose imsg wrapped, click Add.*click \+ there, look inside Library, choose Messages, click Continue.*click Allow, then type your password/.test(
          g.then?.says.join(" "),
        ) &&
        g.then.field === "Open it again" &&
        g.app?.settings === ADDRESS,
      [g.ask, g.then, g.app, g.error],
    );
    check("access", "27.3: and it starts by itself from there", g.wrap?.total === want.total, g.wrap?.total);
    const h = scene(
      "access-cancel",
      b,
      `${STEPS}
      document.querySelector("#openMine").click(); await until(() => W.state === "access"); await settle(); field(); await sleep(2600); out.once = way(); dispatchEvent(new Event("focus")); await sleep(1800); out.again = await ask("again"); field(); await until(() => way() === "Open Settings"); out.twice = true; localStorage.clear();`,
      { env: { WRAPPED_E2E_MACOS: "27.3", WRAPPED_E2E_PICK: "cancel" }, after: () => shut(b.folder) },
    );
    check(
      "access",
      "27.3: Cancel leaves the panel on offer, a second one brings System Settings",
      h.once === "Choose it again" &&
        /almost/.test(last(h.again)) &&
        h.again.field === "Choose Folder, then Messages" &&
        h.twice === true,
      h,
    );
  }

  // Access given before 27.3 is kept, and it covers the contacts.
  {
    const b = box("before");
    const g = scene("access-before", b, `${STEPS} document.querySelector("#openMine").click(); await started();`, {
      env: { WRAPPED_E2E_MACOS: "28.0" },
    });
    check(
      "access",
      "later versions: who gave access before is asked nothing, and has names and stickers",
      g.app?.questions === 0 &&
        !g.app.panel.at &&
        g.wrap?.topChats[0].name === "Maya Chen" &&
        g.wrap.sticker?.n === 9 &&
        g.says?.length > 0 &&
        !g.says.some((t) => /locked/.test(t) || MISSING.test(t)) &&
        existsSync(join(b.contacts, "AddressBook-v22.abcddb")),
      [g.app, g.wrap?.topChats[0], g.says, g.error],
    );
  }

  // Messages was never used here. Before the pick macOS may hide that, so the app asks, and says it after.
  {
    const b = box("never");
    rmSync(b.db);
    chmodSync(b.folder, 0o111);
    const g = scene(
      "access-never",
      b,
      `${STEPS} document.querySelector("#openMine").click(); await until(() => W.state === "access"); await settle(); field(); await until(() => W.state === "empty", 20000); await settle(); W.player.press(); run(0.6); await settle(); out.says = lines(); localStorage.removeItem("wrapped.asked");`,
      { env: { WRAPPED_E2E_MACOS: "27.3" } },
    );
    check(
      "access",
      "27.3: a folder it cannot look into is not taken for an empty one",
      g.says?.some((t) => /no messages on this Mac/.test(t)),
      g,
    );
  }
  open(...boxes);
}

// 4. A big history: half a million texts in one year.
if (wanted("big")) {
  const big = makeFixture(join(TMP, "big"), { times: 11 });
  const g = scene(
    "big",
    big,
    `const t0 = performance.now(); document.querySelector("#openMine").click(); await until(() => W.state === "story" && W.wrap, 60000); out.ms = performance.now() - t0; out.read = W.readMs; out.total = W.wrap.total;`,
  );
  check(
    "big",
    `${big.messages.length.toLocaleString("en-US")} messages in this year in under 8 seconds`,
    g.total > 500000 && g.ms < 8000,
    g,
  );
  results.big.seconds = +(g.ms / 1000).toFixed(1);
  results.big.messages = g.total;
}

// 4b. The photo of the reader on the card and at the top of the chat. System Settings keeps it in a folder inside its
// caches. The app keeps a copy, for the day when macOS empties them. Nobody has one: initials. The reader cannot choose
// one, and one that an earlier version let them choose is deleted.
if (wanted("photo")) {
  const lib = join(TMP, "Library");
  const box = (name) => join(lib, `Containers/${name}/Data/Library/Caches/${name}`);
  const pictures = join(ROOT, "src/faces");
  const own = (scene) => join(OUT, scene, "own");
  rmSync(lib, { recursive: true, force: true });
  for (const x of ["photo", "photo-kept", "photo-none"]) rmSync(own(x), { recursive: true, force: true });
  const put = (name, face, day) => {
    mkdirSync(box(name), { recursive: true });
    const to = join(box(name), `AAProfilePicture_${face}.png`);
    copyFileSync(join(pictures, `${face}.jpg`), to);
    utimesSync(to, new Date(day), new Date(day));
  };
  put("com.apple.systempreferences", "jordan", "2026-03-01");
  put("com.apple.systempreferences.AppleIDSettings", "me", "2026-12-01");
  writeFileSync(join(box("com.apple.systempreferences.AppleIDSettings"), "AAProfilePicture_broken.png"), "not a picture");
  // the newest files are broken, or not a photo
  writeFileSync(join(box("com.apple.systempreferences.AppleIDSettings"), "AAProfilePicture_initials.png"), INITIALS);
  const LOOK = `const bytes = async () => fetch("/api/face/me").then((r) => r.arrayBuffer()).then((b) => b.byteLength, () => 0), face = async () => { const c = document.createElement("canvas"), x = c.getContext("2d"), im = document.querySelector("#cardShot img"); c.width = 1080; c.height = 1920; x.drawImage(im, 0, 0); const [r, g, b] = x.getImageData(944, 253, 1, 1).data; return Math.max(r, g, b) - Math.min(r, g, b) > 8; }, look = async (name) => { out[name] = { bytes: await bytes(), face: await face(), buttons: document.querySelectorAll("#cardShot button").length, top: !!W.player.thread.o.me?.photo, list: document.querySelector("#openMine .avatar").classList.contains("face"), said: W.player.thread.o.me?.initials }; await snap(name + ".png"); };
    document.querySelector("#openMine").click(); await until(() => W.state === "story" && W.wrap); W.command("card"); await until(() => W.card && document.querySelector("#cardShot img")); await sleep(700); await look("card");`;
  const g = scene(
    "photo",
    fx,
    `${LOOK} [...document.querySelectorAll("#cardNote button")][0].click(); await until(() => W.card && !W.card.names); out.off = await face();`,
    { env: { WRAPPED_E2E_LIBRARY: lib } },
  );
  check(
    "photo",
    "the photo of the Apple Account stands on the card, at the top of the chat and in the list, and goes away with the names",
    g.card?.bytes > 5000 && g.card.top && g.card.list && g.card.face && g.off === false,
    g,
  );
  check(
    "photo",
    "the newest file that is a photo counts, not the initials that macOS makes, and a copy of it stays in the app's own folder",
    existsSync(join(own("photo"), "account.png")) &&
      readFileSync(join(own("photo"), "account.png")).equals(readFileSync(join(pictures, "me.jpg"))),
    existsSync(own("photo")) && readdirSync(own("photo")),
  );
  rmSync(lib, { recursive: true, force: true });
  mkdirSync(lib);
  mkdirSync(own("photo-kept"), { recursive: true });
  if (existsSync(join(own("photo"), "account.png")))
    copyFileSync(join(own("photo"), "account.png"), join(own("photo-kept"), "account.png"));
  const k = scene("photo-kept", fx, LOOK, { env: { WRAPPED_E2E_LIBRARY: lib } });
  check(
    "photo",
    "macOS has emptied the caches: the photo is still there",
    k.card?.bytes > 5000 && k.card.bytes === g.card?.bytes && k.card.face && k.card.top && k.card.list,
    [k.card, k.error],
  );
  mkdirSync(box("com.apple.systempreferences"), { recursive: true });
  mkdirSync(own("photo-none"), { recursive: true });
  for (const f of [
    join(box("com.apple.systempreferences"), "AAProfilePicture_initials.png"),
    join(own("photo-none"), "account.png"),
  ])
    writeFileSync(f, INITIALS); // an older version kept a copy of them
  copyFileSync(join(pictures, "theo.jpg"), join(own("photo-none"), "chosen.jpg"));
  const n = scene("photo-none", fx, LOOK, { env: { WRAPPED_E2E_LIBRARY: lib } });
  check(
    "photo",
    "nobody has a photo: the initials stand there",
    n.card?.bytes === 0 && !n.card.face && !n.card.top && !n.card.list && n.card.said === "AK",
    [n.card, n.error],
  );
  check(
    "photo",
    "the photo is no button, and one that was chosen in an earlier version is deleted",
    [g, k, n].every((x) => x.card?.buttons === 0) && !existsSync(join(own("photo-none"), "chosen.jpg")),
    readdirSync(own("photo-none")),
  );
}

// 5 to 7. Nothing there, only groups, and a year with almost nothing in it.
{
  const none = join(TMP, "none.db");
  if (wanted("empty")) copyFileSync(fx.db, join(TMP, "synced.db"));
  copyFileSync(fx.db, none);
  execFileSync("sqlite3", [none, "delete from chat_message_join; delete from message;"]);
  const g = scene(
    "empty",
    { db: none, contacts: fx.contacts },
    `document.querySelector("#openMine").click(); await until(() => W.state === "empty"); for (let i = 0; i < 8; i++) { W.player.press(); run(0.4); } out.stays = W.state === "empty"; await settle(); await snap("empty.png"); out.lines = [...document.querySelectorAll(".th-log li")].map((x) => x.textContent);
    const said = () => [...document.querySelectorAll(".th-log li")].map((x) => x.textContent), again = async () => { await until(() => { run(0.5); return W.player.draft === "try again"; }); W.player.press(); }; // what the reader does
    await again(); await until(() => { run(0.5); return /still no messages/.test(said().at(-1)); }); await until(() => { run(0.5); return W.player.draft === "try again"; }); document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); out.byKey = W.player.draft !== "try again"; await until(() => { run(0.5); return /still no messages/.test(said().at(-1)); }); await snap("again.png"); out.second = said();
    await until(() => { run(0.5); return W.player.draft === "try again"; }); // the second look is over: while it runs, the dots are a slide of their own
    { const key = (key) => document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })); const n = W.player.slides.length; W.player.go(n - 2); run(4); key("Enter"); run(14); const at = W.player.at; key("Enter"); run(6); out.keys = [n - at, n - W.player.at]; } // back at the question: Return sends it, and at the end of its answers Return goes on
    // With Reduce Motion the field offers it at once, and somebody clicks and clicks: still one reading at a time.
    const real = window.fetch, looks = []; window.fetch = (u, o) => { if (u === "/api/year") looks.push(performance.now()); return real(u, o); }; // one look takes 1.2 seconds at least
    await until(() => { run(0.5); return W.player.draft === "try again"; }); const keep = W.player.reduce; W.player.reduce = { matches: true, addEventListener() {} }; for (let i = 0; i < 10; i++) { run(1.5); W.player.press(); await sleep(60); } out.looks = looks.slice(1).map((t, i) => Math.round(t - looks[i])); out.reads = looks.length; W.player.reduce = keep; window.fetch = real;
    await save("go.txt", "eA=="); await until(async () => (await sql(${fx.year})).total > 0, 30000); const old = W.player; await again(); await until(() => W.player !== old && W.state === "story" && W.wrap, 20000); out.third = W.wrap.total; run(0.6); await settle(); out.said = said(); out.next = W.player.asking?.text;`,
    {
      after: () => {
        const go = join(OUT, "empty/go.txt");
        rmSync(go, { force: true });
        spawnSync("sh", [
          "-c",
          `(for i in $(seq 600); do [ -f '${go}' ] && break; sleep 0.1; done; mv '${join(TMP, "synced.db")}' '${none}') >/dev/null 2>&1 &`,
        ]);
      },
    },
  ); // the texts come when the scene says so
  if (g)
    check(
      "empty",
      '"try again" really looks again, says so when there is still nothing, and plays the year once the texts are there',
      g.second?.filter((t) => /still no messages/.test(t)).length === 1 && g.third > 40000,
      [g.second, g.third, g.error],
    );
  if (g) check("empty", 'Return sends "try again" too', g.byKey === true, g.byKey);
  if (g) check("empty", "back at the question, Return sends it and then goes on", JSON.stringify(g.keys) === "[2,1]", g.keys);
  if (g)
    check("empty", "one look at a time, however often somebody clicks", g.reads >= 1 && g.looks.every((ms) => ms >= 1190), [
      g.reads,
      g.looks,
    ]);
  if (g)
    check(
      "empty",
      "after it nothing is asked again: the question stands there, sent, and the numbers answer it",
      g.said?.length > 1 &&
        /^You: ok be honest, how much did i text (this year|in \d{4})\?$/.test(g.said[0]) &&
        /^imsg wrapped: [\d,]+k?( texts)?\.$/.test(g.said[1]) &&
        !/how much did i text/.test(g.next),
      [g.said, g.next],
    );
  // A Mac that has only the last weeks says so, and one with the whole year does not.
  if (wanted("empty")) {
    const f = makeFixture(join(TMP, "late"), { only: (m) => m.t >= new Date(fx.year, 9, 12, 12).getTime() });
    const js = `document.querySelector("#openMine").click(); await until(() => W.state === "story" && W.wrap); await settle(); W.player.press(); run(0.6); await settle(); await snap("late.png"); out.says = [...document.querySelectorAll(".th-log li")].map((x) => x.textContent);
      W.player.press(); run(0.6); await settle(); const ids = () => W.player.slides.map((s) => s.id).join(), before = ids(); W.command("skip"); await until(() => ids() !== before); out.kept = W.player.thread.script.find((s) => !s.id.startsWith("-")).items.map((x) => x.me ?? x.them).slice(0, 4); localStorage.clear();`; // skipped: the story is built again
    const late = scene("empty-late", f, js);
    const whole = scene("empty-whole", fx, js);
    const older = scene("empty-older", makeFixture(join(TMP, "older"), { year: fx.year - 1 }), js);
    const first = Math.min(...f.messages.map((m) => m.t));
    check(
      "empty",
      "a Mac with only a part of the year says since when, and how to get the rest",
      late.says?.some((t) => t.includes("only since October " + new Date(first).getDate())) &&
        late.says.some((t) => /more on your iPhone\?.*turn on Messages in iCloud/.test(t)) &&
        /^You: ok be honest/.test(late.says[0]) &&
        /only since/.test(late.says[1]),
      [late.says, first, late.error],
    );
    check(
      "empty",
      "a skipped slide leaves the question and what the reader has to know as they are",
      /only since/.test(late.kept?.[1]) &&
        /(this year|in \d{4})\?$/.test(older.kept?.[0]) &&
        /only until/.test(older.kept[1]) &&
        /has almost no texts/.test(older.kept[3]),
      [late.kept, older.kept],
    );
    check(
      "empty",
      "almost nothing in this year: the question stays word for word, and before the first number stand how far the texts go and the other year",
      /how much did i text (this year|in \d{4})\?$/.test(older.says?.[0]) &&
        new RegExp(`only until \\w+ \\d+, ${fx.year - 1}\\.$`).test(older.says[1]) &&
        older.says[3]?.includes(`${fx.year} has almost no texts. here is ${fx.year - 1}.`) &&
        older.says.length > 4,
      [older.says, older.error],
    );
    check(
      "empty",
      "a Mac with the whole year does not",
      whole.says?.length > 0 && !whole.says.some((t) => /texts only/.test(t)),
      [whole.says, whole.error],
    );
  }
  if (g)
    check(
      "empty",
      "it is the answer to the question, and the field offers to try again",
      /^You: ok be honest/.test(g.lines?.[0]) &&
        /no messages on this Mac/.test(g.lines[1]) &&
        g.lines.some((l) => /turn on Messages in iCloud/.test(l)) &&
        g.stays,
      g,
    ); // also when somebody clicks along
}
// 7b. A database as some Macs have it: the last text is from July 6. What came later is no text (deleted, or "Ann left the
// group"), or has its date from a wrong clock. While the app reads it, it stops once.
// In a copy of it one page in the middle is broken for good. Without all texts there is no year: half of them make one
// that looks right.
if (wanted("ugly")) {
  const upTo = (dir, from) =>
    makeFixture(join(TMP, dir), {
      only: (m) => m.t >= from && m.t < new Date(fx.year, 6, 7).getTime(),
      born: new Date(now.getFullYear() - 22, 0, 5, 12).getTime(),
    });
  const f = upTo("ugly", 0);
  const ns = (...d) => (new Date(...d).getTime() - 978307200000) * 1e6;
  const ask = (db, sql) => execFileSync("sqlite3", [db, sql], { encoding: "utf8" });
  ask(
    f.db,
    `CREATE INDEX message_idx_date ON message(date); WITH RECURSIVE k(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM k WHERE i < 400) INSERT INTO message (guid, text, date, service) SELECT 'gone-' || i, 'see you', ${ns(fx.year, 7, 1)} + i * 21600000000000, 'iMessage' FROM k;
    INSERT INTO message (guid, item_type, date, service) VALUES ('left', 1, ${ns(fx.year, 11, 1)}, 'iMessage'); INSERT INTO chat_message_join VALUES (1, last_insert_rowid(), 0); INSERT INTO message (guid, text, date, service) VALUES ('clock', 'hey', ${ns(fx.year + 5, 0, 1)}, 'iMessage'); INSERT INTO chat_message_join VALUES (1, last_insert_rowid(), 0);`,
  );
  const broken = join(TMP, "broken.db");
  const noStickers = join(TMP, "no-stickers.db");
  const wreck = (from, to, table) => {
    copyFileSync(from, to);
    const leaf = `FROM dbstat WHERE name = '${table}' AND pagetype = 'leaf'`;
    const page = ask(to, `SELECT pageno ${leaf} ORDER BY path LIMIT 1 OFFSET (SELECT count(*) / 2 ${leaf})`);
    const file = openSync(to, "r+");
    writeSync(file, Buffer.alloc(4096), 0, 4096, (page - 1) * 4096);
    closeSync(file);
  };
  wreck(f.db, broken, "message");
  wreck(fx.db, noStickers, "attachment");
  const OPEN = `const lines = () => [...document.querySelectorAll(".th-log li")].map((x) => x.textContent.replace(/^imsg wrapped: /, "")), open = async () => { const old = W.player; document.querySelector(".th-back")?.click(); document.querySelector("#openMine").click(); await until(() => W.player !== old && (W.state === "error" || W.state === "story" && W.wrap)); await settle(); W.player.press(); run(0.6); await settle(); return lines(); };
    const february = async () => { const Real = Date, off = new Real(${fx.year + 1}, 1, 10).getTime() - Real.now(); window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); } static now() { return Real.now() + off; } }; const said = await open(); window.Date = Real; return said; };`;
  const g = scene(
    "ugly",
    f,
    `${OPEN} out.says = await open(); await snap("until.png"); await dark(true); await sleep(250); W.player.dirty = true; W.player.step(0); await snap("until-dark.png"); await dark(false); out.total = W.wrap.total; out.left = (await access()).stops; const at = W.player.slides.findIndex((s) => s.id === "rank");
    out.rank = W.player.thread.script.find((s) => s.id === "rank").items.map((x) => x.them).filter(Boolean); W.player.go(at); await settle(); W.player.press(); run(0.6); await settle(); await snap("rank.png"); W.command("card"); await until(() => W.card, 20000); await sleep(700); await snap("card.png"); document.querySelector("#cardX").click(); out.february = await february();`,
    { env: { WRAPPED_E2E_STOPS: "1" } },
  );
  const b = scene(
    "ugly-broken",
    { db: broken, contacts: f.contacts },
    `${OPEN} out.says = await open(); out.state = W.state; await snap("broken.png"); await until(() => { run(0.5); return W.player.draft; }); out.field = W.player.draft;`,
  );
  const part = scene("ugly-part", upTo("part", new Date(fx.year, 3, 3).getTime()), `${OPEN} out.says = await open();`);
  const whole = scene(
    "ugly-whole",
    fx,
    `${OPEN} const real = window.fetch; out.reads = 0; window.fetch = (u, o) => { if (u === "/api/year") out.reads++; return real(u, o); }; out.february = await february();`,
  );
  const odd = scene(
    "ugly-stickers",
    { db: noStickers, contacts: fx.contacts },
    `${OPEN} out.says = await open(); out.total = W.wrap.total; out.sticker = W.wrap.sticker;`,
  );
  const number = (t) => /^[\d,]+\.$/.test(t);
  const helps = (t) => /more on your iPhone\?.*turn on Messages in iCloud/.test(t);
  const told = (list, has) => list?.[1] === `this Mac has your texts only ${has}.` && helps(list[2]) && number(list[3]);
  const of = now.getFullYear() === fx.year ? "" : `, ${fx.year}`;
  check(
    "ugly",
    "the last text is from July 6: one line says it before the first number, and how to get the rest",
    told(g.says, `until July 6${of}`),
    [g.says, g.error],
  );
  check("ugly", "the database stopped once in the middle, and every text is in", g.left === 0 && g.total === f.messages.length, [
    g.left,
    g.total,
    f.messages.length,
  ]);
  check(
    "ugly",
    "it stopped for good: no number, but what happened, and the field offers to try again",
    b.state === "error" &&
      b.field === "try again" &&
      b.says?.[1] === "that didn't work." &&
      /^i can't read all of your texts\. your Mac says: .*malformed\.$/.test(b.says[2]) &&
      !b.says.some(number),
    [b.state, b.field, b.says, b.error],
  );
  check(
    "ugly",
    "only the stickers cannot be read: the year is told, and nothing is said about stickers",
    number(odd.says?.[1]) && odd.total > 46000 && odd.sticker === null,
    [odd.says, odd.total, odd.sticker, odd.error],
  );
  check("ugly", "texts from April to July only: one line for both ends", told(part.says, `from April 3 to July 6${of}`), [
    part.says,
    part.error,
  ]);
  check(
    "ugly",
    "in the page, with a clock that says february: said with the year, and not on a Mac that has all of it",
    told(g.february, `until July 6, ${fx.year}`) &&
      (now < new Date(fx.year, 11, 19) ||
        number(whole.february?.[1])) /* the app keeps the real clock, so before the end of december it has no whole year */,
    [g.february, whole.february, whole.error],
  );
  check("ugly", "the app has stood open since another day: the year is read again", whole.reads === 1, whole.reads);
  check("ugly", "the rank is an estimate, and it says so", /^about top \d+% for age 22\./.test(g.rank?.[0]), g.rank);
}
if (wanted("groups")) {
  const f = makeFixture(join(TMP, "groups"), {
    only: (m) => m.group,
    born: new Date(now.getFullYear() - 30, 0, 5, 12).getTime(),
  });
  const g = scene(
    "groups",
    f,
    `document.querySelector("#openMine").click(); await until(() => W.state === "story" && W.wrap); out.age = W.wrap.rank.age; out.ids = W.player.slides.map((s) => s.id); out.people = !!W.wrap.emoji?.who; for (let i = 1; i < W.player.slides.length; i++) { W.player.go(i); await settle(); } await save("last.png", W.player.canvas.toDataURL());
    // The reader's own photo, a green one, stands in the list and at the top, and not on a picture that goes out without names.
    const green = ([r, g, b]) => g > r + 40 && g > b + 40, at = (canvas, k) => [...canvas.getContext("2d").getImageData(Math.round(201 * k), Math.round(92 * k), 1, 1).data], shared = async (o) => { const im = await createImageBitmap(await W.shareImage(0, o)), c = document.createElement("canvas"); c.width = im.width; c.height = im.height; c.getContext("2d").drawImage(im, 0, 0); return green(at(c, im.width / 402)); };
    W.player.dirty = true; W.player.step(0); out.photo = [document.querySelector("#openMine .avatar").classList.contains("face"), green(at(W.player.canvas, W.player.canvas.width / 402)), await shared({ dark: false })];`,
  );
  check(
    "groups",
    "only group chats: plays, and names no person",
    g.ids?.length >= 5 &&
      !g.ids.some((x) => ["most", "talking", "fell", "quick", "dry", "double"].includes(x)) &&
      g.people === false,
    g,
  );
  check("groups", "a birthday on the reader's own card: the rank is for that age", g.age === 30 && g.ids?.includes("rank"), [
    g.age,
    g.ids,
  ]);
  check(
    "groups",
    "the photo on the reader's own card is in the list and at the top, and not on a picture without names",
    JSON.stringify(g.photo) === "[true,true,false]",
    g.photo,
  );
}
if (wanted("thin")) {
  let n = 0;
  const f = makeFixture(join(TMP, "thin"), {
    only: (m) => m.chat === "Leo" && n++ < 60,
    born: new Date(now.getFullYear() - 20, 0, 5, 12).getTime(),
    linked: true,
  });
  const g = scene(
    "thin",
    f,
    `document.querySelector("#openMine").click(); await until(() => W.state === "story" && W.wrap); out.ids = W.player.slides.map((s) => s.id); out.total = W.wrap.total; await until(() => W.player.thread.o.me?.photo, 5000); out.photo = true;`,
  );
  check("thin", "the reader's photo comes from the card that Contacts has linked to theirs", g.photo === true, g.error);
  check(
    "thin",
    "sixty messages: a short story, no empty slides",
    g.total === 60 && g.ids?.[0] === "-hello" && g.ids?.at(-1) === "recap" && g.ids.length < 12 && !g.ids?.includes("arcs"),
    g,
  );
}

// 8. Hide and swap.
{
  const g = scene(
    "details",
    fx,
    `
    document.querySelector("#openMine").click(); await until(() => W.state === "story" && W.wrap); const text = () => JSON.stringify(W.player.thread.script);
    document.querySelector(".th-plus").click(); await sleep(60); out.first = [document.querySelector("#skipSlide").hidden, document.querySelector('[data-share="slide"]').hidden]; W.command("skip"); await sleep(60); out.first.push(W.player.slides.some((s) => s.id === "sent"), localStorage.getItem("wrapped.skip"));
    out.before = text().includes('"Theo"'); document.querySelector(".th-name").click(); await sleep(200); await snap("details.png");
    const pane = document.querySelector(".pane"), done = document.querySelector("#detailsX").getBoundingClientRect(); pane.scrollTop = 200; out.scrolls = pane.scrollTop === 200 && document.elementFromPoint(done.left + 20, done.top + 20)?.id === "detailsX"; pane.scrollTop = 0;
    const cell = [...document.querySelectorAll("#detailsBody .cell")].find((c) => c.querySelector(".switch") && c.textContent.startsWith("Theo"));
    cell.querySelector("input").click(); await until(() => !text().includes('"Theo"')); out.after = text().includes("Theo"); out.total = W.wrap.total;
    const sel = [...document.querySelectorAll("#detailsBody select")].find((s) => s.previousSibling.textContent === "Quickest reply"); out.dry = W.wrap.quick.name; sel.value = "skip"; sel.dispatchEvent(new Event("change")); await until(() => !W.wrap.quick); out.ids = W.player.slides.map((s) => s.id);
    { const when = () => [...document.querySelectorAll("#detailsBody select")].find((s) => s.previousSibling.textContent === "Word of the year"), told = () => W.player.slides.some((s) => s.id === "word"), pick = (v) => { const s = when(); s.value = v; s.dispatchEvent(new Event("change")); }; out.when = [when()?.value, told()]; pick("skip"); await until(() => !told()); out.when.push(when().value); pick("on"); await until(told); out.when.push(when().value); }
    out.offered = [...document.querySelectorAll("#swaps option")].some((o) => /Theo/.test(o.textContent));
    document.querySelector("#detailsX").click(); out.closed = document.querySelector("#details").hidden;
    // A picture made ready before somebody is turned off must not be sent after it.
    W.command("slide"); await until(() => W.staged); document.querySelector(".th-name").click(); await sleep(50);
    [...document.querySelectorAll("#detailsBody .cell")].find((c) => c.querySelector(".switch") && c.textContent.startsWith("Leo")).querySelector("input").click(); out.dropped = W.staged === null;
    W.command("slide"); out.sheetGone = document.querySelector("#details").hidden; await until(() => W.staged); out.leo = text().includes("Leo");
    // The back arrow leads to the list from any slide, and who was turned off stays off.
    W.player.go(5); document.querySelector(".th-back").click(); await sleep(50); out.back = W.state; document.querySelector("#openMine").click(); await until(() => W.state === "story" && W.wrap); out.again = /Theo|Leo/.test(text());
    localStorage.clear();`,
  );
  if (g) {
    check(
      "details",
      "a hidden person is named nowhere, a slide can be left out, totals stay",
      g.before && !g.after && g.dry?.length > 1 && !g.ids?.includes("quick") && g.closed && g.total > 46000,
      g,
    );
    check(
      "details",
      "the word of the year can be left out and brought back",
      JSON.stringify(g.when) === JSON.stringify(["on", true, "skip", "on"]),
      g.when,
    );
    check(
      "details",
      "the first question cannot be skipped, from the menu or from the menu bar, and can be shared",
      JSON.stringify(g.first) === "[true,false,true,null]",
      g.first,
    );
    check("details", "the sheet scrolls and keeps its Done button", g.scrolls === true, g.scrolls);
    check("details", "somebody turned off is not offered for a slide", g.offered === false, g.offered);
    check(
      "details",
      "a share made before the change is dropped, and a new one waits for the new count",
      g.dropped && g.sheetGone && g.leo === false,
      [g.dropped, g.sheetGone, g.leo],
    );
    check(
      "details",
      "the back arrow opens the list from any slide, and people stay off when you return",
      g.back === "list" && g.again === false,
      [g.back, g.again],
    );
  }
}

// 9. Sharing. Everything drawn as text is recorded, so a name or a quote that slips into a shared picture is caught.
{
  if (wanted("share")) rmSync(join(OUT, "share"), { recursive: true, force: true });
  const g = scene(
    "share",
    fx,
    `
    const said = new Set(), draw = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { said.add(String(t)); return draw.call(this, t, ...a); };
    document.querySelector("#openMine").click(); await until(() => W.state === "story" && W.wrap); W.player.pause(true); await sleep(100); said.clear();
    out.sizes = []; const n = (out.slides = W.slides) + 1, at = (id) => W.player.slides.findIndex((s) => s.id === id) - W.player.o.first + 1; // the lines before the story are slides too, and stand for its "open", the empty chat, which no picture shows
    for (let i = 1; i < n; i++) { const b = await W.shareImage(i); await save("share-" + String(i + 1).padStart(2, "0") + ".png", await blobURL(b)); const im = await createImageBitmap(b); out.sizes.push([im.width, im.height, b.size]); }
    out.hidden = [...said]; said.clear(); await W.shareImage(at("most"), { dark: false, hide: null }); out.shown = [...said]; said.clear(); await W.shareImage(at("group"), { dark: false, hide: null }); out.alone = [...said]; said.clear(); await W.shareImage(n - 1, { dark: false, hide: null }); out.start = [...said]; said.clear();
    W.player.pause(false); W.player.go(2); await settle(); document.querySelector(".th-plus").click(); await sleep(60); W.player.step(0); await snap("menu.png");
    W.player.go(1); W.player.step(0); await sleep(60); said.clear(); // the screen itself shows names, also of the slides above: leave it on the first one, which has none
    const pick = (kind) => document.querySelector('[data-share="' + kind + '"]').click(), escape = () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })), note = () => document.querySelector("#composeNote").textContent;
    // Escape in the middle of the video leaves nothing behind, and the next one is made all the same.
    pick("video"); await until(() => document.querySelector(".pie")?.style.getPropertyValue("--p") > 0.02, 60000); out.meanwhile = note(); await snap("making.png"); escape(); await sleep(400); out.stopped = [document.querySelector("#compose").hidden, W.staged, W.shareError ?? null, document.querySelectorAll("body > canvas").length, !!W.player.held];
    said.clear(); pick("video"); const t0 = performance.now(); await until(() => W.staged || W.shareError, 240000);
    out.videoMs = performance.now() - t0; out.staged = W.staged; out.shareError = W.shareError; out.video = [...said]; await sleep(300); await snap("compose.png");
    // The panel is never an empty box, also in this photo, which leaves a video out: the picture stands under it. shot: where it is in compose.png. film: the video over it shows its first frame. It does not play here, because WebKit pauses it while the window is hidden.
    { const r = document.querySelector("#shot").getBoundingClientRect(), v = document.querySelector("#shot video"), c = document.createElement("canvas"), x = c.getContext("2d"); out.shot = [r.width, r.height, r.left, r.top].map((n) => Math.round(n * 3)).join(":");
      const frames = await Promise.race([new Promise((done) => v.requestVideoFrameCallback((_, m) => done(m.presentedFrames))), sleep(8000).then(() => 0)]); c.width = 108; c.height = 192; x.drawImage(v, 0, 0, 108, 192); out.film = [v.videoWidth, v.videoHeight, v.error?.code ?? null, frames > 0, x.getImageData(0, 0, 108, 192).data.filter((n, i) => i % 4 < 3 && n > 150).length > 200]; }
    if (W.staged) await save("thread.mp4", await blobURL(await (await fetch(document.querySelector("#shot video").src)).blob()));
    const give = document.querySelector("#composeSend"), t1 = performance.now(); give.click(); give.click(); await until(() => !give.disabled); out.givenMs = performance.now() - t1; // sent twice, given once
    // Every slide, hidden and then shown. What is shared after that begins hidden again, and never waits under the card.
    escape(); await sleep(50); said.clear(); pick("all"); await until(() => W.staged, 60000); out.all = [W.staged.map(([name]) => name), note(), [...said]]; const old = W.staged; said.clear(); give.click(); await sleep(50); await until(() => !give.disabled); document.querySelector("#composeNote button").click(); await until(() => W.staged !== old, 60000); out.allShown = [W.staged.length, note(), [...said]];
    W.command("card"); await until(() => W.card, 20000); W.command("slide"); await until(() => W.staged, 20000); out.over = [document.querySelector("#card").hidden, document.querySelector("#compose").hidden, note()];`,
  );
  if (g) {
    const leaks = (list) => {
      const all = (list || []).join(" ").replace(/\s+/g, " ");
      return HIDES.filter((n) => new RegExp(`(^|[^a-z])${n}([^a-z]|$)`, "i").test(all));
    }; // the words of a bubble are joined with fixed spaces, and it breaks into lines
    check(
      "share",
      "a 1080x1920 picture of every slide",
      g.sizes?.length === g.slides && g.sizes.every(([w, h, n]) => w === 1080 && h === 1920 && n > 60000),
      g.sizes ?? g,
    );
    check(
      "share",
      'no name or message text is drawn in them, and the last one has no "Replay" button under the card',
      leaks(g.hidden).length === 0 && g.hidden?.length > 20 && g.start?.includes("Replay") === false,
      [leaks(g.hidden), g.start],
    );
    check(
      "share",
      "names appear once turned on",
      g.shown?.some((t) => /Maya/.test(t)),
      g.shown,
    );
    check(
      "share",
      "a picture holds its own slide and nothing of the others",
      g.alone?.some((t) => /who talks the most/.test(t)) &&
        !g.alone.some((t) => /combined|midnight|the fastest|Maya|Priya|Jordan|Theo/.test(t)),
      g.alone,
    );
    check(
      "share",
      "a line that answers the slide before it says something else on its own",
      g.start?.some((t) => /how was my year/.test(t)) && !g.start.some((t) => /send it to|can i post|like this/.test(t)),
      g.start,
    );
    check(
      "share",
      "no name or message text is drawn in the video, also not in a question while it is typed",
      leaks(g.video).length === 0 &&
        g.video?.length > 20 &&
        g.video.some((t) => /^who do i te/.test(t)) &&
        !g.video.some((t) => / in [a-z]/i.test(t) && /^who (talks|gets)/.test(t)),
      [leaks(g.video), g.video?.filter((t) => /^who (talks|gets)/.test(t))],
    );
    check(
      "share",
      "it says that the video takes a while, and Escape in the middle leaves nothing behind",
      /Making the video/.test(g.meanwhile) && JSON.stringify(g.stopped) === "[true,null,null,0,false]",
      [g.meanwhile, g.stopped],
    );
    check(
      "share",
      '"Every slide" is every slide, without a name in the pictures or the files, and with names after "Show"',
      g.all?.[0].length === g.slides &&
        g.all[0].every((f, i) => new RegExp(`^wrapped-${String(i + 1).padStart(2, "0")}-\\w+\\.png$`).test(f)) &&
        /-sent/.test(g.all[0][0]) &&
        /-recap/.test(g.all[0].at(-1)) &&
        !leaks(g.all[2]).length &&
        /hidden/.test(g.all[1]) &&
        g.allShown[0] === g.slides &&
        /visible/.test(g.allShown[1]) &&
        g.allShown[2].some((t) => /Maya/.test(t)),
      [g.all?.slice(0, 2), leaks(g.all?.[2]), g.allShown?.slice(0, 2), g.error],
    );
    check(
      "share",
      "from the menu bar over the card: the card goes, and names are hidden again",
      JSON.stringify(g.over) === JSON.stringify([true, false, "Names and texts are hidden. Show"]),
      g.over,
    );
    const at = (f) => join(OUT, "share", f);
    const given = readdirSync(join(OUT, "share")).filter((f) => /^(my-|wrapped-)/.test(f));
    const film = `my-${now.getFullYear()}.mp4`;
    const seen = spawnSync(
      "ffmpeg",
      ["-v", "error", "-i", at("compose.png"), "-vf", `crop=${g.shot},format=gray`, "-f", "rawvideo", "-"],
      { maxBuffer: 1e8 },
    ).stdout;
    const bright = seen.filter((n) => n > 150).length / seen.length;
    check(
      "share",
      "when the video is done, the panel shows a picture and never an empty box, and the video over it has its first frame",
      JSON.stringify(g.film) === "[1080,1920,null,true,true]" && bright > 0.01,
      [g.film, bright],
    );
    check(
      "share",
      "what the share menu gets is whole: the video byte for byte, and a PNG of 1080 x 1920 for every slide",
      existsSync(at(film)) &&
        readFileSync(at(film)).equals(readFileSync(at("thread.mp4"))) &&
        given.length === g.slides + 1 &&
        given
          .filter((f) => f !== film)
          .every((f) => {
            const b = readFileSync(at(f));
            return b.toString("latin1", 1, 4) === "PNG" && b.readUInt32BE(16) === 1080 && b.readUInt32BE(20) === 1920;
          }),
      [given, g.givenMs],
    );
    const probe = spawnSync("ffprobe", [
      "-v",
      "error",
      "-select_streams",
      "v",
      "-count_frames",
      "-show_entries",
      "stream=codec_name,width,height,nb_read_frames,duration,pix_fmt",
      "-of",
      "json",
      join(OUT, "share/thread.mp4"),
    ]);
    const v = JSON.parse(probe.stdout.toString() || "{}").streams?.[0] ?? {};
    check(
      "share",
      "the video is a playable 1080x1920 H.264 file with every frame",
      v.codec_name === "h264" &&
        v.width === 1080 &&
        v.height === 1920 &&
        Number(v.nb_read_frames) > 1500 &&
        Number(v.duration) < 260,
      { ...v, error: g.shareError },
    );
    results.share.videoSeconds = +Number(v.duration).toFixed(1);
    results.share.renderSeconds = +(g.videoMs / 1000).toFixed(1);
    results.share.megabytes = +((g.staged?.[0]?.[1] ?? 0) / 1e6).toFixed(1);
  }
}

// 9b. The card at the end. What is drawn as text is recorded: with names off, nobody is on it, in letters or as a photo.
{
  const g = scene(
    "card",
    fx,
    `
    const said = new Set(), draw = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { said.add(String(t)); return draw.call(this, t, ...a); };
    await dark(true); document.querySelector("#openMine").click(); await until(() => W.state === "story" && W.wrap); W.player.pause(true); await sleep(100); said.clear();
    const shown = async (name) => { const img = document.querySelector("#cardShot img"), b = await (await fetch(img.src)).blob(), im = await createImageBitmap(b), c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const x = c.getContext("2d"); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let holes = 0, thin = 255; for (let i = 3; i < d.length; i += 4) { if (d[i] < 250) holes++; if (d[i] < thin) thin = d[i]; } /* drawn in plain memory, a round edge can come out a little below 255, and nobody sees that */ await save(name, await blobURL(b)); return { w: im.width, h: im.height, holes, thin, corner: d[0], me: [0, 1, 2].some((i) => d[(253 * c.width + 944) * 4 + i] !== d[i]) }; }; // me: something stands where the reader's photo goes
    const next = async (press) => { const old = document.querySelector("#cardShot img")?.src; press(); await until(() => document.querySelector("#cardShot img") && document.querySelector("#cardShot img").src !== old, 20000); await sleep(50); };
    await next(() => W.command("card")); out.first = { ...W.card, ...await shown("card-dark.png") }; out.names = [...said]; await snap("screen-dark.png"); said.clear();
    await next(() => document.querySelector("#cardNote button").click()); out.off = { ...W.card, ...await shown("card-no-names.png") }; out.offSaid = [...said];
    await next(() => document.querySelector("#cardMode").click()); out.light = { ...W.card, ...await shown("card-light.png") }; await snap("screen-light.png");
    // Every way out says what happened, and somebody who clicks again before the answer does not send twice. Then the line about the names is back.
    const bridge = window.webkit.messageHandlers.wrapped, real = bridge.postMessage.bind(bridge), note = () => document.querySelector("#cardNote").textContent; out.posted = []; Object.defineProperty(bridge, "postMessage", { configurable: true, value: (m) => { if (m.card) out.posted.push([m.card, m.name, m.box]); return real(m); } });
    const way = (to) => document.querySelector('[data-to="' + to + '"]'); out.notes = []; for (const to of ["save", "instagram", "copy"]) { way(to).click(); way(to).click(); await sleep(400); out.notes.push(note()); }
    way("more").click(); await sleep(400); out.back = [note()]; const later = window.setTimeout; window.setTimeout = (f, ms, ...a) => later(f, ms === 8000 ? 30 : ms, ...a); way("copy").click(); await sleep(400); window.setTimeout = later; out.back.push(note());
    // Keys: Tab goes through every button of the card and stays in it, and each has a name.
    const key = (key, o) => document.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...o })), named = (b) => b.getAttribute("aria-label") ?? b.textContent.trim(), here = () => [...document.querySelectorAll("#card button")].filter((b) => b.offsetParent).map(named); document.querySelector("#card").focus(); out.tab = [here(), here().map(() => { key("Tab"); return named(document.activeElement); })];
    // A double click is one click: the x lies on the arrow back.
    const press = (x, y, detail) => document.elementFromPoint(x, y).dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail, clientX: x, clientY: y })), twice = async (s) => { for (const a of document.getAnimations()) try { a.finish(); } catch {} await sleep(1000); const r = document.querySelector(s).getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; press(x, y, 1); press(x, y, 2); await sleep(60); };
    await twice("#cardX"); out.twiceX = [document.querySelector("#card").hidden, W.state]; W.command("card"); await until(() => W.card); await twice("#cardMode"); out.twiceMode = W.card.dark; await twice("#cardMode");
    out.icon = (await (await fetch("/icon/photos.png")).blob()).size; out.photo = await fetch("/api/face/" + encodeURIComponent("p:Maya Chen")).then((r) => r.ok, () => false); out.noPhoto = await fetch("/api/face/" + encodeURIComponent("p:Sam Okafor")).then((r) => r.ok, () => false);
    document.querySelector("#cardX").click(); out.closed = document.querySelector("#card").hidden;
    // At the end the card opens by itself, once, out of its place at the left. After the x the chat stands there: it opens again by every click on it, and not by itself. "Replay" under it in the chat tells the story again, also when it is clicked twice; the large card has none. The page is scaled as a whole: the smallest window is the same page at 268 / 402.
    const click = (x, y, detail = 1) => document.querySelector(".th-pad").dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail, clientX: x, clientY: y })), stands = () => !document.querySelector("#card").hidden;
    const toEnd = async () => { W.player.go(W.player.slides.length - 1); await settle(); W.player.press(); await until(() => { run(1); return W.card; }, 20000); }, shut = async () => { document.querySelector("#cardX").click(); await sleep(400); run(4); }, onIt = async () => { const r = W.player.cardRect; click(r.left + 60, r.top + 80); await until(() => W.card, 5000); return r.left; };
    await toEnd(); out.itself = [stands(), document.querySelector("#card").classList.contains("zoom"), W.slide === W.slides - 1]; await shut(); out.itself.push(stands()); await snap("chat-end.png");
    { const y = W.player.thread.last.lay.rows.find(({ r }) => r.kind === "again").y + 14; click(201, y); click(201, y, 2); await sleep(50); out.inChat = [W.slide, W.player.want ?? null, !!W.player.asking]; await settle(); out.inChat.push(W.player.asking?.text); }
    await toEnd(); await shut(); out.byClick = [await onIt()]; await shut(); out.byClick.push(await onIt());
    out.end = W.slide === W.slides - 1; await snap("screen-end.png");
    const box = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map((n) => Math.round(n * 10) / 10); };
    out.card = box("#cardShot"); document.body.style.setProperty("--k", 268 / 402); out.small = box(".cto"); document.body.style.setProperty("--k", 1);
    await shut(); await toEnd(); out.stay = W.card.names;
    // The made-up person has a photo: it stands at the top, and goes with the names, which are on again in another story.
    W.command("list"); await until(() => W.state === "list"); document.querySelector("#openSample").click(); await until(() => W.state === "story"); W.player.pause(true);
    await next(() => W.command("card")); out.mine = [(await shown("sample-dark.png")).me]; await snap("sample-screen-dark.png");
    await next(() => document.querySelector("#cardMode").click()); out.mine.push((await shown("sample-light.png")).me); await snap("sample-screen-light.png");
    await next(() => document.querySelector("#cardNote button").click()); out.mine.push((await shown("sample-no-names.png")).me);`,
  );
  if (g) {
    const full = (x) => x?.w === 1080 && x.h === 1920 && x.holes === 0;
    check(
      "card",
      "1080 x 1920 without a hole, dark on a dark Mac, light with one tap",
      full(g.first) &&
        full(g.off) &&
        full(g.light) &&
        g.first.dark &&
        g.first.corner === 0 &&
        !g.light.dark &&
        g.light.corner === 255,
      [g.first, g.off, g.light],
    );
    check(
      "card",
      "the names are on it from the start",
      g.first?.names &&
        g.names?.includes("Maya") &&
        g.names.some((t) => /^about top \d+%$/.test(t)) &&
        g.names.includes("with Maya"),
      g.names,
    );
    check(
      "card",
      "turned off, nobody is on it",
      g.off?.names === false &&
        g.offSaid?.includes("#1") &&
        g.offSaid.includes("one person") &&
        !["Maya", "Jordan", "Theo", "Priya", "Sam"].some((n) => g.offSaid.some((t) => t.includes(n))),
      g.offSaid,
    );
    check(
      "card",
      "every way out says what happened, sends once, and gives the way to the names back",
      JSON.stringify(g.notes) ===
        JSON.stringify(["Saved to Photos.", "Send it to your iPhone, then post it from there.", "Copied."]) &&
        JSON.stringify(g.posted) ===
          JSON.stringify(
            ["save", "instagram", "copy", "more", "copy"].map((to, i) => [to, `my-${now.getFullYear()}.png`, i + 1]),
          ) &&
        g.back?.every((t) => t === "Names and photos are off. Turn on"),
      [g.notes, g.posted, g.back, g.error],
    );
    // The clipboard of a test is one of its own. What an app gets that pastes from it: the picture of the card, every
    // pixel of it.
    const pasted = spawnSync("osascript", [
      "-l",
      "JavaScript",
      "-e",
      `ObjC.import("AppKit"); const b = $.NSPasteboard.pasteboardWithName("wrapped-e2e"), d = b.dataForType("public.png"), i = $.NSBitmapImageRep.imageRepsWithPasteboard(b).objectAtIndex(0), both = $.NSAttributedString.alloc.initWithRTFDDocumentAttributes(b.dataForType("com.apple.flat-rtfd"), null); d.writeToFileAtomically(${JSON.stringify(join(OUT, "card/pasted.png"))}, true); [ObjC.deepUnwrap(b.types).join(), i.pixelsWide, i.pixelsHigh, ObjC.unwrap(b.stringForType("public.utf8-plain-text"))].join(" ") + "|" + ObjC.unwrap(b.pasteboardItems).map((x) => ObjC.deepUnwrap(x.types).join()).join("+") + "|" + both.attributeAtIndexEffectiveRange("NSAttachment", 0, null).fileWrapper.regularFileContents.isEqualToData(d) + "|" + ObjC.unwrap(both.string)`,
    ])
      .stdout.toString()
      .trim();
    check(
      "card",
      "what was copied can be pasted as the whole picture as the text with the link, and as both in one",
      /public\.png/.test(pasted) &&
        pasted.endsWith(
          ` 1080 1920 This is my ${now.getFullYear()} imsg wrapped! get yours here: https://imsgwrapped.com|com.apple.flat-rtfd,public.png,public.utf8-plain-text|true|\ufffc\nThis is my ${now.getFullYear()} imsg wrapped! get yours here: https://imsgwrapped.com`,
        ) &&
        readFileSync(join(OUT, "card/pasted.png")).equals(readFileSync(join(OUT, "card/card-light.png"))),
      pasted,
    );
    check(
      "card",
      "the ways out are Save photo, Instagram, Copy link and More, in this order",
      g.tab?.[0].slice(-4).join() === "Save photo,Instagram,Copy link,More",
      g.tab,
    );
    check(
      "card",
      "Tab goes through every button and stays in the card, and each button has a name",
      g.tab?.[0].length === 7 && g.tab[0].every(Boolean) && JSON.stringify(g.tab[0]) === JSON.stringify(g.tab[1]),
      g.tab,
    );
    check(
      "card",
      "a double click on the x and on light and dark is one click",
      JSON.stringify([g.twiceX, g.twiceMode]) === JSON.stringify([[true, "story"], false]),
      [g.twiceX, g.twiceMode],
    );
    check(
      "card",
      "photos come from Contacts, somebody without one has none, and the icon of Photos is there",
      g.photo === true && g.noPhoto === false && g.icon > 2000,
      [g.photo, g.noPhoto, g.icon],
    );
    check("card", "closes", g.closed === true, g.closed);
    check(
      "card",
      "at the end it opens by itself, once, out of its place at the left, and after the x by every click on it",
      JSON.stringify(g.itself) === "[true,true,true,false]" &&
        g.byClick?.length === 2 &&
        g.byClick.every((x) => x < 20) &&
        g.end === true,
      [g.itself, g.byClick, g.end, g.error],
    );
    check(
      "card",
      '"Replay" in the chat begins again with the first question, which waits in the field, also after a double click',
      JSON.stringify(g.inChat?.slice(0, 3)) === "[0,null,true]" && /how much did i text/.test(g.inChat[3]),
      g.inChat,
    );
    check("card", "names that were turned off stay off when it opens again", g.stay === false, g.stay);
    check(
      "card",
      "the picture has the room that it can have over the ways to share, and all of it fits a window of 268 x 583",
      g.card?.[3] - g.card?.[1] >= 602 && g.small[3] < 583 - 16,
      [g.card, g.small],
    );
    check(
      "card",
      "the reader's photo stands at the top, not without names, and the initials when there is none",
      JSON.stringify(g.mine) === "[true,true,false]" && g.first.me === true,
      [g.mine, g.first?.me],
    );
  }
}

// 9c. Photos cannot be written to: the picture is in the Downloads folder (here a made-up one), and nothing there is overwritten.
for (const [answer, line] of [["locked", "It is in your Downloads folder."]]) {
  const dir = join(OUT, `card-${answer}`);
  if (wanted("card")) rmSync(dir, { recursive: true, force: true });
  const g = scene(
    `card-${answer}`,
    null,
    `document.querySelector("#openSample").click(); await until(() => W.state === "story"); W.player.pause(true); W.command("card"); await until(() => W.card, 20000); out.notes = []; for (let i = 0; i < 2; i++) { document.querySelector('[data-to="save"]').click(); await sleep(500); out.notes.push(document.querySelector("#cardNote").textContent); } out.size = W.card.size; out.year = W.wrap.year;`,
    { env: { WRAPPED_E2E_PHOTOS: answer } },
  );
  if (g) {
    const files = readdirSync(dir)
      .filter((f) => f.endsWith(".png"))
      .sort();
    const whole = (f) => {
      const b = readFileSync(join(dir, f));
      return b.length === g.size && b.readUInt32BE(16) === 1080 && b.readUInt32BE(20) === 1920;
    };
    check(
      "card",
      `Photos is locked: the card says so, and the whole picture is in the Downloads folder, twice when saved twice`,
      g.notes?.every((t) => t === line) && files.join() === `my-${g.year} 2.png,my-${g.year}.png` && files.every(whole),
      [g.notes, files, g.error],
    );
  }
}

// 10. The copy people install: signed, hardened, no test hooks, and its access probe answers.
if (wanted("release")) {
  const env = { ...process.env, WRAPPED_TEST: "0" }; // anything but 1 must not add the hooks
  execFileSync("bash", [join(ROOT, "mac/build.sh"), join(TMP, "release")], { env, stdio: ["ignore", "ignore", "inherit"] });
  const app = join(TMP, "release/imsg wrapped.app");
  const bin = join(app, "Contents/MacOS/imsg wrapped");
  const verify = spawnSync("codesign", ["--verify", "--strict", "--deep", app]);
  const about = spawnSync("codesign", ["-dvv", app]).stderr.toString();
  check("release", "signed, with the hardened runtime", verify.status === 0 && /flags=.*runtime/.test(about), about);
  const chips = execFileSync("lipo", ["-archs", bin]).toString();
  check("release", "runs on M chips and on Intel", /arm64/.test(chips) && /x86_64/.test(chips), chips);
  check("release", "no test hooks in it", !readFileSync(bin).includes("WRAPPED_E2E"));
  const plistOf = (k) => execFileSync("defaults", ["read", join(app, "Contents/Info"), k]).toString();
  const plist = (k) =>
    execFileSync("defaults", ["read", join(app, "Contents/Info"), k])
      .toString()
      .trim();
  check(
    "release",
    "may add to Photos and nothing else of them",
    /personal-information\.photos-library/.test(spawnSync("codesign", ["-d", "--entitlements", "-", app]).stdout.toString()) &&
      /cannot see your photos/.test(plistOf("NSPhotoLibraryAddUsageDescription")),
  );
  check(
    "release",
    "has a version, a build number and an icon",
    /^\d+\.\d+/.test(plist("CFBundleShortVersionString")) &&
      Number(plist("CFBundleVersion")) >= 1 &&
      statSync(join(app, "Contents/Resources/Wrapped.icns")).size > 50000,
  );
  check(
    "release",
    "asks for Contacts in its own words",
    /personal-information\.addressbook/.test(spawnSync("codesign", ["-d", "--entitlements", "-", app]).stdout.toString()) &&
      /names instead of phone numbers/.test(plistOf("NSContactsUsageDescription")),
  ); // without these words macOS ends the app
  const probe = (db) =>
    // the test copy: the release one only ever opens the real list
    spawnSync(APP, ["--can-read-messages"], { env: { ...env, WRAPPED_CHAT_DB: db, WRAPPED_ADDRESSBOOK: "/nonexistent" } }).status;
  check(
    "release",
    "the access probe says yes to a readable list and no to a locked one",
    probe(fx.db) === 0 && probe("/nonexistent/chat.db") === 1,
  );
}

const flat = Object.values(results)
  .flatMap((r) => Object.entries(r))
  .filter(([, v]) => typeof v === "boolean" || typeof v === "object");
const failed = flat.filter(([, v]) => v !== true);
writeFileSync(
  join(OUT, "report.json"),
  JSON.stringify({ ranAt: new Date().toISOString(), pass: !failed.length, results }, null, 2),
);
console.log(
  `${flat.length - failed.length}/${flat.length} pass`,
  JSON.stringify({
    big: results.big?.seconds,
    share: results.share && {
      video: results.share.videoSeconds,
      render: results.share.renderSeconds,
      MB: results.share.megabytes,
    },
  }),
);
process.exit(failed.length ? 1 : 0);
