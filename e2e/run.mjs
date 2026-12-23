// The page in Chromium and in WebKit, with the made-up year: tap, keys, going back, Reduce Motion on every slide, sharing
// and the card.
// Output: e2e/out/report.json and pictures. Both run side by side; `node e2e/run.mjs webkit` runs one of them.
import { chromium, webkit } from "playwright";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "./serve.mjs";
import { cardProblems } from "./card.mjs";
import { clickProblems } from "./click.mjs";

const only = process.argv.slice(2);
const wanted = (engine) => !only.length || only.includes(engine);
const OUT = fileURLToPath(new URL("./out/", import.meta.url));
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const SLIDES = 25; // the made-up year: the first line, twenty-three questions, the card
const server = await serve(0);
const BASE = `http://127.0.0.1:${server.address().port}/`;
const report = { ranAt: new Date().toISOString(), engines: {} };
const errors = [];

/**
 * From the end of the story up to the first text with the mouse wheel: every text must pass by, and no part of the screen
 * may stay empty.
 */
async function wheelBack(p) {
  await p.evaluate(() => {
    const q = window.__wrapped.player;
    const draw = CanvasRenderingContext2D.prototype.fillText;
    q.go(q.slides.length - 1);
    q.shown = true;
    q.t = q.slides.at(-1).still;
    q.dirty = true;
    window.__drawn = new Set();
    window.__undo = () => {
      CanvasRenderingContext2D.prototype.fillText = draw;
    };
    CanvasRenderingContext2D.prototype.fillText = function (t, ...a) {
      window.__drawn.add(String(t));
      return draw.call(this, t, ...a);
    };
  });
  await p.mouse.move(195, 420);
  await p.waitForTimeout(100);
  const empty = [];
  for (let i = 0; i < 400; i++) {
    const at = await p.evaluate(() => {
      const q = window.__wrapped.player;
      const { g } = q.thread;
      const rows = q.thread.last.lay.rows.filter(({ r }) => r.kind !== "ghost" && q.t < (r.t1 ?? Infinity));
      let y = g.nav;
      let hole = 0;
      for (const { r, y: top } of rows) {
        if (top + r.h < g.nav || top > g.field) continue;
        hole = Math.max(hole, top - y);
        y = top + r.h;
      }
      return { shift: Math.round(q.shift), over: q.thread.last.lay.over, hole: Math.round(Math.max(hole, g.field - y)) };
    });
    if (at.hole > 75) empty.push(`${at.hole} empty points, scrolled back by ${at.shift}`);
    if (at.shift >= at.over - 1) break;
    await p.mouse.wheel(0, -260);
    await p.waitForTimeout(25);
  }
  return [
    ...empty,
    ...(await p.evaluate(() => {
      window.__undo();
      const q = window.__wrapped.player;
      const said = q.thread.rows
        .filter((r) => r.kind === "msg" && !r.bare)
        .flatMap((r) => r.body.lines.flatMap((l) => l.runs.map((x) => x.s)))
        .filter((s) => s.trim() && !window.__drawn.has(s));
      q.shift = 0;
      q.dirty = true;
      return said.map((s) => `never seen: ${s}`);
    })),
  ];
}

// The thread, in both engines.
async function threadIn(engine, type) {
  const b = await type.launch();
  const got = {};
  let shooting = false; // Playwright's own screenshot adds a style in WebKit, which our CSP refuses
  const open = async (opts, url = BASE) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, ...opts });
    const p = await c.newPage();
    p.on("pageerror", (e) => errors.push(`${engine}: ${e.message}`));
    p.on("console", (m) => {
      if (m.type() === "error" && !shooting) errors.push(`${engine}: ${m.text()}`);
    });
    await p.goto(url);
    return p;
  };
  const state = (p) =>
    p.evaluate(() => {
      const { player: q, slide } = window.__wrapped;
      return { slide, waiting: q.waiting, paused: !!q.paused, t: q.t };
    });
  {
    const p = await open({ colorScheme: "light" });
    await p.click("#openSample");
    await p.waitForFunction(() => window.__wrapped.state === "story");
    await p.waitForTimeout(500);
    // The chat starts empty: the first question types itself into the field and waits there. One press sends it, the
    // answers come by themselves, and the next question waits in the field. e2e/click.mjs looks at the clicks themselves.
    const played = async () => {
      await p.waitForFunction(() => window.__wrapped.player.waiting, null, { timeout: 20000 });
      await p.waitForTimeout(150);
    };
    const asks = () => p.evaluate(() => window.__wrapped.player.asking?.text ?? null);
    const messages = () =>
      p.evaluate(() => {
        const q = window.__wrapped.player;
        return q.thread.rows.filter((r) => r.kind === "msg" && r.t0 <= q.t).length;
      });
    await played();
    await p.waitForTimeout(1500);
    got.waits = (await messages()) === 0 && /how much did i text/.test(await asks()) && (await state(p)).slide === 1;
    // The first question cannot be skipped, and "This slide" there is a picture of it with its answers, never of the empty chat.
    await p.click(".th-plus");
    await p.waitForTimeout(150);
    got.first = !(await p.isVisible("#skipSlide")) && (await p.isVisible('[data-share="slide"]'));
    await p.click('[data-share="slide"]');
    await p.waitForFunction(() => window.__wrapped.staged, null, { timeout: 20000 });
    got.first &&= await p.evaluate(
      () => window.__wrapped.staged[0][0] === "wrapped-01-sent.png" && window.__wrapped.staged[0][1] > 60000,
    );
    await p.keyboard.press("Escape");
    await played();
    await p.keyboard.press("Enter");
    await p.waitForTimeout(1000);
    got.nextMessage = (await messages()) >= 1 && (await asks()) === null && (await state(p)).slide === 1;
    await played();
    got.nextMessage &&= (await state(p)).slide === 2 && (await asks()) !== null;
    // The field says so, only while there is something to send, and its whole area sends it.
    const drawn = () =>
      p.evaluate(async () => {
        const q = window.__wrapped.player;
        const said = [];
        const f = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function (t, ...a) {
          said.push(t);
          return f.call(this, t, ...a);
        };
        q.dirty = true;
        q.step(0);
        CanvasRenderingContext2D.prototype.fillText = f;
        return said;
      });
    const field = async () => (await drawn()).includes("tap anywhere to send");
    const { fy, fx } = await p.evaluate(() => {
      const { g } = window.__wrapped.player.thread;
      return { fy: g.field + 20, fx: g.fieldX };
    });
    const sent = async () => (await asks()) === null && (await state(p)).slide === 2;
    const again = async () => {
      await p.evaluate(() => window.__wrapped.player.go(2));
      await played();
    };
    got.says = await field();
    await p.mouse.click(fx + 100, fy);
    await p.waitForTimeout(1000);
    got.fieldGoesOn = await sent();
    got.next = true;
    for (const go of [() => p.keyboard.press("ArrowRight"), () => p.keyboard.press("Space"), () => p.mouse.click(60, 200)]) {
      await again();
      await go();
      await p.waitForTimeout(1000);
      got.next &&= await sent();
      if (!got.next) break;
    }
    await again();
    await p.evaluate(() => window.__wrapped.player.go(2));
    await p.keyboard.press("ArrowLeft");
    await p.waitForTimeout(100);
    got.back = (await state(p)).slide === 1;
    await p.evaluate(() => window.__wrapped.player.pause(true));
    const a = (await state(p)).t;
    await p.waitForTimeout(400);
    got.pause = (await state(p)).paused && (await state(p)).t === a;
    await p.keyboard.press("Space");
    got.pause &&= !(await state(p)).paused;
    // Paused: a click only plays on, at the normal speed.
    await p.evaluate(() => {
      const q = window.__wrapped.player;
      q.go(3);
      q.pause(true);
    });
    await p.waitForTimeout(200);
    await p.mouse.click(195, 420);
    await p.waitForTimeout(150);
    got.resume = await p.evaluate(() => {
      const q = window.__wrapped.player;
      return q.at === 3 && !q.paused && q.rate === 1 && q.t > q.slides[3].t0;
    });
    // A menu holds the story. Arrow keys walk through it, a click beside it closes it and does nothing else, and the story
    // goes on.
    await p.click(".th-plus");
    const inMenu = (await state(p)).t;
    const focused = () => p.evaluate(() => document.activeElement.dataset.share ?? document.activeElement.id);
    await p.waitForTimeout(300);
    const walk = [await focused()];
    for (const k of ["ArrowDown", "ArrowDown", "ArrowDown", "End", "ArrowUp"]) {
      await p.keyboard.press(k);
      walk.push(await focused());
    }
    const waited = (await state(p)).t === inMenu;
    await p.mouse.click(330, 300);
    await p.waitForTimeout(250);
    got.menu =
      waited &&
      walk.join() === "openCard,slide,video,all,hidePerson,skipSlide" &&
      (await p.evaluate((t) => {
        const q = window.__wrapped.player;
        return document.querySelector("#menu").hidden && !q.paused && !q.held && q.rate === 1 && q.at === 3 && q.t > t;
      }, inMenu));
    // Scrolling back holds the story still; a click returns to the newest message.
    await p.evaluate(() => window.__wrapped.player.go(5));
    await p.waitForTimeout(700);
    await p.mouse.move(195, 420);
    await p.mouse.wheel(0, -600);
    await p.waitForTimeout(300);
    const held = (await state(p)).t;
    await p.waitForTimeout(500);
    got.scrollBack = (await p.evaluate(() => window.__wrapped.player.shift)) > 200 && (await state(p)).t === held;
    await p.mouse.click(195, 420);
    await p.waitForTimeout(150);
    got.scrollHome = (await p.evaluate(() => window.__wrapped.player.shift)) === 0;
    got.log = await p.evaluate(
      () =>
        document.querySelectorAll(".th-log li").length > 8 &&
        /^(You|imsg wrapped): /.test(document.querySelector(".th-log li").textContent),
    );
    await p.click(".th-plus");
    await p.click('[data-share="slide"]');
    await p.waitForFunction(() => window.__wrapped.staged, null, { timeout: 20000 });
    await p.waitForTimeout(400);
    shooting = true;
    await p.screenshot({ path: join(OUT, `${engine}-compose.png`) });
    shooting = false;
    got.covers = await p.evaluate(() => {
      const { g } = window.__wrapped.player.thread;
      const r = document.querySelector("#compose").getBoundingClientRect();
      return Math.abs(r.bottom - (g.field + 40.33)) < 1.5;
    }); // the panel stands on the field, which does not look out under it
    // The real share sheet belongs to the system; stand in for it and look at what it would be handed.
    await p.evaluate(() => {
      navigator.canShare = () => true;
      navigator.share = async ({ files }) => {
        window.__shared = files.map((f) => [f.name, f.type, f.size]);
      };
    });
    await p.click("#composeSend");
    await p.waitForFunction(() => window.__shared, null, { timeout: 5000 });
    got.share = await p.evaluate(
      () =>
        window.__shared.length === 1 && /^wrapped-\d\d-\w+\.png$/.test(window.__shared[0][0]) && window.__shared[0][2] > 50000,
    );
    await p.keyboard.press("Escape");
    got.closes = await p.evaluate(() => document.querySelector("#compose").hidden && !window.__wrapped.player.held);
    // Scrolled back, "this slide" is the one on the screen. Escape puts the card away.
    await p.evaluate(() => {
      const q = window.__wrapped.player;
      q.go(11);
      q.pause(true);
    });
    await p.waitForTimeout(80);
    await p.evaluate(() => {
      const q = window.__wrapped.player;
      while (q.seen !== 3 && q.shift < q.thread.last.lay.over) {
        q.shift += 40;
        q.dirty = true;
        q.step(0);
      }
    });
    await p.click(".th-plus");
    await p.click('[data-share="slide"]');
    await p.waitForFunction(() => window.__wrapped.staged, null, { timeout: 20000 });
    got.seen = await p.evaluate(() => window.__wrapped.staged[0][0] === `wrapped-03-${window.__wrapped.player.slides[3].id}.png`);
    await p.keyboard.press("Escape");
    got.escape = await p.evaluate(() => document.querySelector("#compose").hidden && !window.__wrapped.player.held);
    // A double click on + opens the menu and picks nothing in it.
    await p.dblclick(".th-plus");
    await p.waitForTimeout(150);
    got.plusTwice = await p.evaluate(() => !document.querySelector("#menu").hidden && document.querySelector("#compose").hidden);
    await p.keyboard.press("Escape");
    const at = () => p.evaluate(() => window.__wrapped.player.slides[window.__wrapped.player.at].id);
    const last = await p.evaluate(() => window.__wrapped.slides - 1);
    const tap = async (n, until) => {
      for (let i = 0; i < n && !(await until()); i++) {
        await p.mouse.click(195, 300);
        await p.waitForTimeout(110);
      }
    };
    await p.evaluate(() => {
      const q = window.__wrapped.player;
      q.go(q.slides.findIndex((s) => s.id === "rank"));
    });
    // The last answer is the card. It opens by itself, once, and grows out of its place at the left. After the x the chat
    // stands there with the card and "Replay" under it: it does not open again by itself, but by every click on it.
    const up = () =>
      p
        .waitForFunction(() => window.__wrapped.card, null, { timeout: 6000 })
        .then(
          () => true,
          () => false,
        );
    const isUp = () => p.isVisible("#card");
    const close = async () => {
      await p.click("#cardX");
      await p.waitForTimeout(500);
    };
    const ends = () => tap(250, () => p.evaluate(() => window.__wrapped.player.ended));
    await ends();
    const itself =
      (await up()) &&
      (await p.evaluate(
        () =>
          document.querySelector("#card").classList.contains("zoom") &&
          /^translate\(-?\d/.test(
            document.querySelector("#cardShot").getAnimations()[0]?.effect.getKeyframes()[0].transform ?? "",
          ),
      ));
    await p.waitForTimeout(700);
    shooting = true;
    await p.screenshot({ path: join(OUT, `${engine}-card.png`) });
    shooting = false;
    await close();
    await p.waitForTimeout(4000);
    const once = !(await isUp()) && (await at()) === "recap" && (await state(p)).slide === last;
    const pic = await p.evaluate(() => window.__wrapped.player.cardRect);
    const onCard = () => p.mouse.click(pic.left + 100, pic.top + 120);
    shooting = true;
    await p.screenshot({ path: join(OUT, `${engine}-end.png`) });
    shooting = false;
    let clicks = 0;
    for (let i = 0; i < 3; i++) {
      await onCard();
      if (await up()) clicks++;
      await close();
      await p.waitForTimeout(300);
    }
    got.lastSlide = itself && once && pic.left < 30 && clicks === 3 && (await state(p)).slide === last;
    if (!got.lastSlide) console.log("last slide:", JSON.stringify({ itself, once, pic, clicks, at: await state(p) }));
    // "Replay" under it in the chat begins again with the first question, which waits in the field. A double click on it
    // does not send that question. The large card has none.
    const begins = async () => {
      await p.waitForTimeout(300);
      const now = await p.evaluate(() => [window.__wrapped.slide, window.__wrapped.player.want ?? null]);
      await played();
      return (
        !(await isUp()) &&
        now[0] <= 1 &&
        now[1] === null &&
        (await messages()) === 0 &&
        /how much did i text/.test((await asks()) ?? "")
      );
    };
    const button = await p.evaluate(() => {
      const q = window.__wrapped.player;
      const x = q.thread.last.lay.rows.find(({ r }) => r.kind === "again");
      return x && { x: q.thread.g.w / 2, y: x.y + 14 };
    });
    const end = async () => {
      await p.evaluate(() => {
        const q = window.__wrapped.player;
        q.go(q.slides.length - 1);
      });
      await ends();
      await up();
    };
    await p.mouse.dblclick(button.x, button.y);
    got.replay = await begins();
    if (!got.replay) console.log("replay:", JSON.stringify({ button, at: await state(p), asks: await asks() }));
    await end();
    got.replay &&= (await p.locator("#card button").allTextContents()).every((t) => !/Replay/.test(t));
    {
      const bad = await p.evaluate(clickProblems);
      got.clicks = !bad.length;
      if (bad.length) console.log("clicks:", bad.join("\n      "));
    }
    {
      const [bad] = await p.evaluate(cardProblems);
      got.cardFits = !bad.length;
      if (bad.length) console.log("card:", bad.join("\n      "));
    }
    {
      const first = await p.evaluate(() => window.__wrapped.card);
      await p.click("#cardMode");
      await p.waitForFunction((d) => window.__wrapped.card?.dark === !d, first.dark);
      await p.click("#cardNote button");
      await p.waitForFunction(() => window.__wrapped.card?.names === false);
      got.card = first.names === true && first.size > 60000;
      await p.click("#cardX");
    }
    {
      const lost = await wheelBack(p);
      got.wheelBack = !lost.length;
      if (lost.length) console.log("wheel back:", JSON.stringify(lost.slice(0, 8)));
    }
    // "Skip this slide" takes it out and goes on with the next; "Hide" takes the person out of every slide. The details
    // bring a slide back.
    const list = () => p.evaluate(() => window.__wrapped.player.slides.map((s) => s.id));
    const show = async (id) => {
      await p.evaluate((id) => {
        const q = window.__wrapped.player;
        q.go(q.slides.findIndex((s) => s.id === id));
        q.pause(true);
        q.t = q.slides[q.at].done;
        q.dirty = true;
        q.step(0);
      }, id);
      await p.waitForTimeout(100);
    }; // with its answers, and the next question not yet in the field
    const before = await list();
    await show("emoji");
    await p.click(".th-plus");
    await p.click("#skipSlide");
    await p.waitForFunction(() => !window.__wrapped.player.slides.some((s) => s.id === "emoji"));
    const skipped = (await at()) === before[before.indexOf("emoji") + 1] && (await list()).length === last;
    await p.click(".th-name");
    await p.selectOption('[data-slide="emoji"]', { index: 0 });
    await p.waitForFunction(() => window.__wrapped.player.slides.some((s) => s.id === "emoji"));
    await p.click("#detailsX");
    got.skip = skipped;
    await show("quick");
    await p.click(".th-plus");
    const label = await p.textContent("#hideName");
    await p.click("#hidePerson");
    await p.waitForFunction(() => !JSON.stringify(window.__wrapped.player.thread.script).includes("Theo"), null, {
      timeout: 5000,
    });
    got.hide = label === "Hide Theo" && (await list()).at(-1) === "recap";
    // "Word of the year" can be left out in the details and brought back there, and it names nobody.
    await show("word");
    await p.click(".th-plus");
    const nobody = !(await p.isVisible("#hidePerson"));
    await p.keyboard.press("Escape");
    await p.click(".th-name");
    const row = p.locator("#swaps .cell", { hasText: "Word of the year" }).locator("select");
    const on = await row.inputValue();
    await row.selectOption("skip");
    await p.waitForFunction(() => !window.__wrapped.player.slides.some((s) => s.id === "word"));
    const off = await row.inputValue();
    await row.selectOption({ index: 0 });
    await p.waitForFunction(() => window.__wrapped.player.slides.some((s) => s.id === "word"));
    await p.click("#detailsX");
    got.when = nobody && on === "on" && off === "skip";
    if (!got.when) console.log("when:", JSON.stringify([nobody, on, off]));
    // The arrow leaves the thread from any slide.
    await p.evaluate(() => window.__wrapped.player.go(6));
    await p.waitForTimeout(100);
    await p.click(".th-back");
    got.leaves = await p.evaluate(() => window.__wrapped.state === "list");
    // A double click on the way in is one click.
    await p.dblclick("#openSample");
    await p.waitForTimeout(200);
    got.twice = await p.evaluate(() => {
      const q = window.__wrapped.player;
      return (
        q.rate === 1 &&
        q.want == null &&
        window.__wrapped.slide <= 1 &&
        !q.thread.rows.some((r) => r.kind === "msg" && r.t0 <= q.t)
      );
    });
    await p.context().close();
  }
  {
    // Reduce Motion: every slide is all there at once, holds still, and waits for a tap.
    const p = await open({ reducedMotion: "reduce", colorScheme: "dark" });
    await p.click("#openSample");
    await p.waitForFunction(() => window.__wrapped.state === "story");
    await p.waitForTimeout(300);
    const n = await p.evaluate(() => window.__wrapped.slides);
    const bad = [];
    for (let i = 0; i < n; i++) {
      const still = await p.evaluate(async () => {
        const { player: q } = window.__wrapped;
        const a = q.canvas.toDataURL();
        await new Promise((r) => setTimeout(r, 300));
        return q.canvas.toDataURL() === a && document.getAnimations().filter((x) => x.playState === "running").length === 0;
      });
      const s = await state(p);
      if ((!still && i < n - 1) || !s.waiting || s.slide !== i) bad.push([i, still, s]); // on the last one the card opens
      if (i === 3) {
        await p.waitForTimeout(500);
        await p.mouse.dblclick(120, 300);
        await p.waitForTimeout(80);
        if ((await state(p)).slide !== i + 1) bad.push("a double click is not one step");
        await p.keyboard.press("ArrowLeft");
        await p.waitForTimeout(80);
      }
      await p.keyboard.press("ArrowRight");
      await p.waitForTimeout(i === n - 2 ? 1200 : 80); // the card is drawn while the slides before it play
    }
    await p
      .waitForFunction(() => window.__wrapped.card, null, { timeout: 6000 })
      .then(
        async () => {
          await p.click("#cardX");
          await p.waitForTimeout(2500);
          if (await p.isVisible("#card")) bad.push("the card opened by itself again");
        },
        () => bad.push("the card did not open"),
      );
    {
      const r = await p.evaluate(() => window.__wrapped.player.cardRect);
      await p.mouse.click(r.left + 100, r.top + 120);
      await p
        .waitForFunction(() => window.__wrapped.card, null, { timeout: 5000 })
        .catch(() => bad.push("a click on the card did not open it"));
    }
    got.reduceMotion = n === SLIDES && !bad.length;
    if (bad.length) console.log("reduce motion:", JSON.stringify(bad));
    await p.context().close();
  }
  report.engines[engine] = { pass: Object.values(got).every(Boolean), ...got };
  await b.close();
}

await Promise.all(
  Object.entries({ chromium, webkit })
    .filter(([engine]) => wanted(engine))
    .map(([engine, type]) =>
      threadIn(engine, type).catch((e) => errors.push(`${engine}: ${e.message.split("\n").slice(0, 3).join(" ")}`)),
    ),
);
server.close();
report.pageErrors = errors;
report.pass = Object.values(report.engines).every((r) => r.pass) && !errors.length;
writeFileSync(join(OUT, "report.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(report.pass ? 0 : 1);
