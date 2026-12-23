// Plays a Thread on a canvas: time, taps, keys, scrolling back, Reduce Motion, and a text log for VoiceOver.
import { AGAIN, FX, NAMES, Thread, makeCanvas, plain } from "./thread.js";

const el = (tag, cls, attrs = {}) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
const media = (q) => window.matchMedia?.(q) ?? { matches: false, addEventListener() {} };

const COMES = new Set(["msg", "sticker", "card"]); // what a click brings
const LEAD = 0.45; // after a click: the seconds that the reader's own typing before the next text takes at most

export class Player {
  /**
   * host: an element whose size is the screen.
   * o: { script, scroll, size: () => ({ w, h, top, bottom, status }), onSlide, onEnd, onPlus, onName, onBack,
   *      onPaint, first: the earliest slide "previous" goes to, draft: a reply that waits in the field for a click,
   *      onDraft: what sending it does, endDraft: the same after the last slide ("play it again"), onCard: the card in the
   *      thread has landed or was pressed, me: { photo, initials } of the reader, ...Thread options }
   */
  constructor(host, o) {
    this.o = o;
    this.host = host;
    this.canvas = el("canvas", "th-canvas", { "aria-hidden": "true" });
    this.sky = el("canvas", "th-canvas", { "aria-hidden": "true" });
    for (const [k, v] of [
      ["pointer-events", "none"],
      ["display", "none"],
    ])
      this.sky.style.setProperty(k, v);
    this.pad = el("div", "th-pad");
    this.spacer = el("div", "th-spacer");
    this.pad.append(this.spacer);
    this.next = el("button", "th-next", { type: "button", "aria-label": "Continue" });
    this.back = el("button", "th-back", { type: "button", "aria-label": o.onBack ? "Back" : "Previous" });
    this.log = el("ol", "th-log", { role: "log", "aria-live": "polite", "aria-label": "Messages" });
    host.replaceChildren(this.canvas, this.sky, this.log, this.pad, this.next, this.back);
    if (o.onPlus) {
      this.plus = el("button", "th-plus", { type: "button", "aria-label": "Share", "aria-haspopup": "menu" });
      this.plus.addEventListener("click", (e) => {
        if (e.detail < 2) o.onPlus(this);
      });
      host.append(this.plus);
    }
    if (o.onName) {
      this.name = el("button", "th-name", { type: "button", "aria-label": "Details" });
      this.name.addEventListener("click", () => o.onName(this));
      host.append(this.name);
    }
    this.dark = media("(prefers-color-scheme: dark)");
    this.reduce = media("(prefers-reduced-motion: reduce)");
    this.born = performance.now();
    this.at = 0;
    this.t = 0;
    this.wall = 0;
    this.shift = 0;
    this.rate = 1;
    this.said = 0;
    this.playing = false;
    this.thread = new Thread(o.script, { ...o, dark: this.isDark(), ...o.size() });
    this.thread.onload = () => {
      this.dirty = true;
    };
    this.fit();
    this.watch();
  }

  isDark() {
    return this.o.theme ? this.o.theme === "dark" : this.dark.matches;
  }
  get calm() {
    return this.reduce.matches;
  }
  get slide() {
    return this.at;
  }
  get slides() {
    return this.thread.slides;
  }
  /** True when the current slide has played and the story is waiting for a tap. */
  get waiting() {
    const s = this.slides[this.slide];
    const q = this.asking;
    return this.calm || (q ? this.t >= q.type1 : this.t >= s.done && !this.asks(this.at + 1));
  }
  /**
   * The question that slide i begins with. It types itself into the field when the answers before it are there, and a
   * click sends it.
   */
  asks(i) {
    const s = this.slides[i];
    const r = s && this.thread.rows[s.first];
    return r?.ask && r.slide === s ? r : null;
  }
  /**
   * The question of this slide, as long as nobody has sent it. The time stands still at its end (gate) until a click wants
   * it to go.
   */
  get asking() {
    const r = this.asks(this.at);
    return r && this.t < r.t0 ? r : null;
  }
  get gate() {
    const r = this.asking;
    return r && this.want !== r ? r.type1 : Infinity;
  }
  /** True when the last slide has played. It stays until the reader asks for more. */
  get ended() {
    return this.waiting && !this.asking && this.at === this.slides.length - 1;
  }
  /** The card at the end of the story. It arrives as a message, opens large by itself, once, and opens again with a click. */
  get card() {
    return (this.o.onCard && this.thread.rows.find((r) => r.kind === "card" && r.slide === this.slides[this.at])) || null;
  }
  show() {
    this.shown = true;
    this.o.onCard(this);
  }
  /**
   * Everything around the card has come to rest, the confetti too: how the thread stands there when the large card goes
   * back into it.
   */
  finish() {
    const { card } = this;
    if (!card || this.t < card.t0) return;
    this.t = Math.max(this.t, this.slides[this.at].still);
    this.dirty = true;
    this.step(0);
  }
  /** True while a tap brings something: the next message or the next slide. */
  get more() {
    return !this.paused && !this.held && !this.o.onTap && !this.o.draft && !this.ended;
  }
  /** The reply in the field that a click anywhere would send. After the last slide it comes a moment late, so that nobody who
   *  was tapping along sends it by accident. endDraft "": there is none. */
  get draft() {
    if (this.paused || this.held) return null;
    return (
      this.o.draft ||
      (this.ended && !this.o.onTap && this.rested && this.wall - this.rested >= 1.2 ? (this.o.endDraft ?? "play it again") : null)
    );
  }
  /** The slide on screen: the one being told, or after scrolling back the one in the middle of the view. */
  get seen() {
    // a question that only stands in the field is not on the screen yet
    if (!this.away) return this.asking && this.at > (this.o.first ?? 0) ? this.at - 1 : this.at;
    const g = this.thread.g;
    const off = ({ r, y }) => Math.abs(y + r.h / 2 - (g.nav + g.field) / 2);
    const row = (this.thread.last?.lay.rows || []).reduce((a, b) => (!a || off(b) < off(a) ? b : a), null);
    return row ? this.slides.indexOf(row.r.slide) : this.at;
  }

  fit() {
    const size = this.o.size();
    const css = this.host.clientWidth || size.w;
    this.ratio = css / size.w; // layout px per point
    this.view = (this.host.getBoundingClientRect().width || css) / size.w; // the same, after any transform on the page
    this.scale = this.sharp();
    this.c = makeCanvas(size.w, size.h, this.scale, this.canvas);
    this.thread.shown = this.a = null; // it is empty now
    if (this.thread.g.w !== size.w || this.thread.g.h !== size.h || this.thread.g.top !== size.top) {
      const i = this.slide;
      const p = this.t - this.slides[i].t0;
      this.thread.resize(size);
      this.forget();
      this.t = Math.min(this.slides[i].done, this.slides[i].t0 + p);
    }
    const g = this.thread.g;
    const box = (b, x, y, w, h) => {
      if (b)
        Object.entries({ left: x, top: y, width: w, height: h }).forEach(([k, v]) =>
          b.style.setProperty(k, `${v * this.ratio}px`),
        );
    };
    box(this.next, 0, g.nav, g.w, g.h - g.nav);
    box(this.pad, 0, 0, g.w, g.h);
    box(this.back, 12, g.top - 4, 52, 52);
    box(this.plus, 22, g.field - 6, 52, 52);
    if (this.name) box(this.name, g.w / 2 - 70, g.top, 140, 92);
    this.dirty = true;
  }

  sharp() {
    return (
      ((this.host.getBoundingClientRect().width || this.o.size().w) / this.o.size().w) * Math.min(3, window.devicePixelRatio || 1)
    );
  }
  /** The next frame is drawn whole, whatever is on the canvas: macOS can throw its picture away while nobody looks. */
  whole() {
    this.thread.shown = null;
    this.dirty = true;
  }
  /** Call when the host may have changed size or resolution. */
  check() {
    const size = this.o.size();
    if (Math.abs(this.sharp() - this.scale) > 0.001 || this.thread.g.h !== size.h || this.thread.g.w !== size.w) this.fit();
  }

  watch() {
    this.resizer = new ResizeObserver(() => this.check());
    this.resizer.observe(this.host);
    const again = () => {
      this.thread.o.dark = this.isDark();
      this.dirty = true;
    };
    this.dark.addEventListener("change", again);
    this.reduce.addEventListener("change", () => {
      if (this.calm) this.t = this.slides[this.slide].done;
      this.dirty = true;
    });
    const tap = (e) => {
      // the second half of the double click that opened the thread
      if (this.held || (e.detail > 1 && performance.now() - this.born < 700)) return;
      const r = this.host.getBoundingClientRect();
      const x = (e.clientX - r.left) / this.view;
      const y = (e.clientY - r.top) / this.view;
      if (e.detail !== 0 && !this.away && this.hit(x, y)) return; // detail 0 = keyboard
      const now = performance.now();
      // with Reduce Motion each click is a whole slide, so a double click is one step there, found by its time: e.detail
      // counts on while clicks come quickly, and is 0 for a key. Elsewhere every click counts, and none can send two
      // questions (see advance)
      const twice = this.calm ? e.detail > 0 && now - (this.clicked ?? -1e9) < 300 : this.draft && e.detail > 1;
      if (!twice) {
        this.clicked = now;
        this.press();
      }
    };
    this.next.addEventListener("click", tap);
    this.pad.addEventListener("click", tap);
    const point = (e) => {
      const r = this.host.getBoundingClientRect();
      this.pointer = e && e.pointerType !== "touch" ? [(e.clientX - r.left) / this.view, (e.clientY - r.top) / this.view] : null;
      this.wake();
    };
    this.host.addEventListener("pointermove", point);
    this.host.addEventListener("pointerleave", () => point(null));
    this.back.addEventListener("click", () => {
      if (this.o.onBack) this.o.onBack(this);
      else this.previous();
    });
    if (this.o.scroll) {
      this.next.style.setProperty("pointer-events", "none"); // the scroller under it takes the clicks; the button stays for keys
      // The reader may scroll while the thread still moves, and then the reader wins. WebKit drops a wheel step that lands in
      // the same frame as our own scrolling, so the wheel moves the thread directly.
      this.pad.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          const to = this.held
            ? this.shift
            : Math.max(
                0,
                Math.min(this.thread.last?.lay.over ?? 0, this.shift - (e.deltaY * (e.deltaMode ? 20 : 1)) / this.view),
              );
          if (to !== this.shift) {
            this.shift = to < 1 ? 0 : to;
            this.wheeled = performance.now();
            this.dirty = true;
          }
        },
        { passive: false },
      );
      const hand = () => {
        this.byHand = performance.now();
      };
      this.pad.addEventListener("touchmove", hand, { passive: true });
      this.pad.addEventListener(
        "scroll",
        () => {
          const own = this.setting && !this.scrolling;
          this.setting = false;
          if (own) return;
          hand();
          this.shift = Math.max(0, this.spacer.offsetHeight - this.pad.clientHeight - this.pad.scrollTop) / this.ratio;
          if (this.shift < 1) this.shift = 0;
          this.dirty = true;
        },
        { passive: true },
      );
    } else this.pad.style.setProperty("display", "none");
    document.addEventListener("visibilitychange", () => {
      this.last = 0;
      this.whole();
    });
  }

  /** Scrolled back, so that the story waits. A few points, from a finger that rests on the trackpad, are not: they glide back. */
  get away() {
    return this.shift >= 24;
  }
  get scrolling() {
    return performance.now() - (this.byHand ?? -1e9) < 200;
  }

  /** What stands at x, y and is there to be clicked: the card, "Replay" under it, or the blue "Replay" of an effect. */
  thing(x, y) {
    const { w } = this.thread.g;
    const find = (kind, test) => this.thread.last?.lay.rows.find(({ r, y: top }) => r.kind === kind && test(r, y - top))?.r;
    return (
      (this.o.onCard && find("card", (r, dy) => this.t > r.t0 + 0.4 && x > 16 && x < 16 + r.w && dy > 0 && dy < r.h)) ||
      (this.o.onAgain &&
        find("again", (r, dy) => (this.calm || this.t > r.t0 + AGAIN) && Math.abs(x - w / 2) < 70 && dy > -8 && dy < 38)) ||
      (!this.calm && find("replay", (r, dy) => this.t >= r.t0 && x > w - 110 && dy > -9 && dy < 22)) ||
      null
    );
  }
  /** A click on one of them. */
  hit(x, y) {
    const r = this.thing(x, y);
    if (!r) return false;
    if (r.kind === "card") {
      this.show();
      return true;
    }
    if (r.kind === "again") {
      this.o.onAgain(this);
      return true;
    }
    // once in a visit to the slide: a pointer that rests there must not hold the story. The second half of a double click
    // is no step
    if (r.of.again != null) return this.wall - r.of.again < 0.5;
    r.of.again = this.wall;
    this.busy = this.wall + FX[r.of.fx].all + 0.1;
    return true;
  }

  play(from = 0) {
    this.go(from);
    this.playing = true;
    this.last = 0;
    this.wake();
  }
  stop() {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.timer);
    this.raf = this.slept = 0;
    this.playing = false;
  }
  /** Something has to be drawn. */
  get dirty() {
    return this.stale;
  }
  set dirty(on) {
    this.stale = on;
    if (on) this.wake();
  }
  /** Run again, with the next frame. While nothing moves the player sleeps, and nothing of it runs. */
  wake() {
    if (!this.playing || this.raf || this.running) return;
    clearTimeout(this.timer);
    if (this.slept) {
      this.wall += (performance.now() - this.slept) / 1000;
      this.slept = 0;
    }
    this.raf = requestAnimationFrame((n) => this.frame(n));
  }
  destroy() {
    this.stop();
    this.resizer.disconnect();
    this.host.replaceChildren();
  }

  go(i) {
    this.at = Math.max(0, Math.min(this.slides.length - 1, i));
    const s = this.slides[this.at];
    this.paused = false;
    this.rested = 0;
    this.want = null;
    this.wasWaiting = false;
    this.shown = false;
    this.landed = null;
    for (const r of this.thread.rows) delete r.again; // an effect that was replayed plays with its slide again
    this.t = this.calm ? s.done : s.t0;
    this.rate = 1;
    this.shift = 0;
    this.busy = 0;
    this.whole();
    this.say();
    this.o.onSlide?.(this.at, this);
  }

  /** A click anywhere, the space bar, an arrow: what the field offers. */
  press() {
    if (this.draft && !this.away) this.reply();
    else this.advance();
  }
  /** What comes next: the first text, picture or card of this slide that is not here yet. */
  get coming() {
    const s = this.slides[this.at];
    return this.thread.rows.find((r) => r.slide === s && COMES.has(r.kind) && r.t0 > this.t);
  }
  /**
   * Go on to the next text, or to the next slide. What moves is never cut: the step is remembered, once, and taken when
   * everything has come to rest. More clicks before it is there change nothing. For the question in the field that means:
   * a click while it types itself lets it finish quickly and sends it; a click before that only brings it, because nobody
   * has seen it yet.
   */
  advance() {
    if (this.held) return;
    if (this.away) {
      this.shift = 0;
      this.dirty = true;
      return;
    }
    if (this.paused) {
      this.pause(false);
      return;
    }
    if (this.o.onTap?.(this)) return;
    const more = this.at < this.slides.length - 1;
    if (this.calm) {
      if (more) this.go(this.at + 1);
      return;
    }
    const c = this.coming;
    // the dots are there: a friend types as long as it takes, and the click is for what comes after that answer
    const typed = c?.from === "them" && c.begin <= this.t;
    this.want ??=
      (typed ? this.thread.rows.find((r) => r.slide === c.slide && COMES.has(r.kind) && r.t0 > c.t0) : c) ||
      (more ? "slide" : (c ?? null));
    this.dirty = true;
    this.serve();
  }
  /**
   * Take the remembered step as soon as nothing moves: the idle time before the next thing is left out. Only the reader's
   * own typing gets shorter.
   */
  serve() {
    const w = this.want;
    if (!w) return;
    const s = this.slides[this.at];
    const rows = this.thread.rows.slice(s.first, s.last + 1);
    if (w.t0 <= this.t) {
      this.want = null;
      this.rate = 1;
      return;
    } // it is there
    if (this.wall < this.busy || rows.some((r) => r !== w && this.thread.busy(r, this.t))) {
      this.rate = 1;
      return;
    }
    if (w.begin <= this.t) {
      if (w.from === "me" && this.rate === 1) this.rate = Math.max(1, (w.t0 - this.t) / LEAD);
      return;
    }
    const next = rows.find((r) => r.begin > this.t); // also a "Delivered" or a time stamp: it comes in like always
    if (next) {
      this.t = next.begin;
      this.dirty = true;
      return this.serve();
    }
    this.go(this.at + 1);
    // the next question comes into the field. It takes a click of its own to send it: nobody has read it yet
    this.want = this.asks(this.at) ? null : (this.coming ?? null);
  }
  /** Send the reply that waits in the field. */
  reply() {
    if (this.o.draft) this.o.onDraft?.(this);
    else if (!this.draft) return;
    else if (this.o.onEnd) {
      this.shown = true;
      this.o.onEnd(this);
    } else this.go(0);
  }
  pause(on = !this.paused) {
    if (on && this.ended) return;
    this.paused = on;
    this.forget();
    this.o.onPause?.(on, this);
  }
  forget() {
    this.want = null;
    this.rate = 1;
    this.dirty = true;
  }
  /** Something lies over the thread: the story waits, and goes on by itself when it is gone. */
  hold(on) {
    if (this.held && !on && this.rested) this.rested = this.wall || 0.001;
    this.held = on;
    this.forget();
  } // what the field offers after the end comes back a moment later

  /** Swap the script. The slide being shown stays, by id if it still exists. */
  rewrite(script, id = this.slides[this.at]?.id) {
    const asked = !!this.asking;
    this.thread.rewrite(script);
    const i = this.slides.findIndex((s) => s.id === id);
    this.said = 0;
    this.log.replaceChildren();
    this.forget(); // a step aims at a row of the old script
    if (i < 0) this.go(Math.min(this.at, this.slides.length - 1));
    else {
      this.at = i;
      const s = this.slides[i];
      const q = this.asks(i);
      this.t = asked && q && !this.calm ? q.type1 : Math.max(s.done, Math.min(this.t, s.t1));
      this.dirty = true;
    } // a question that nobody has sent stays in the field
  }
  /** Add slides at the end and go to the first of them. */
  append(slides) {
    this.thread.rewrite([...this.thread.script, ...slides]);
    this.go(this.slides.length - slides.length);
  }

  /** Back to the start of this slide, or to the one before it. */
  previous() {
    const s = this.slides[this.at];
    this.go(!this.calm && this.t - s.t0 > 2.5 ? this.at : Math.max(Math.min(this.o.first ?? 0, this.at), this.at - 1));
  }

  frame(now) {
    this.raf = 0;
    if (this.last) this.pace(now - this.last);
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0; // a hidden tab does not skip ahead
    this.last = now;
    if (!this.playing) return;
    this.running = true;
    try {
      this.step(dt);
    } finally {
      this.running = false;
    }
    const rest = this.rest;
    if (rest < 0.05) {
      this.wake();
      return;
    }
    this.slept = performance.now();
    this.last = 0;
    if (rest < Infinity) this.timer = setTimeout(() => this.wake(), rest * 1000);
  }
  /**
   * Is this Mac too slow for the soft head? When a quarter of the frames of two seconds came late, that is left out from
   * then on while the thread moves.
   */
  pace(gap) {
    const p = (this.paces ??= { n: 0, late: 0 });
    p.n++;
    if (gap > 25) p.late++;
    if (p.n >= 120) {
      if (p.late > 30) this.thread.lite = true;
      this.paces = null;
    }
  }
  /** Seconds until something moves by itself. 0: it moves now. */
  get rest() {
    const { wall } = this;
    const still = this.away || this.paused || this.held;
    const plays = !this.calm && !still;
    const since = wall - (this.since ?? 0);
    const beat = since % 2.4;
    if (
      this.dirty ||
      this.preparing ||
      this.grows ||
      (this.shift && !this.away) ||
      wall < (this.busy || 0) ||
      (plays && (this.want || !this.waiting || this.t < Math.min(this.slides[this.at].still, this.gate))) ||
      (this.waiting && since < 1)
    )
      return 0; // the story runs until it waits for the reader
    // what the field offers comes late, and the card opens and then moves once
    if (this.ended && !still && (wall - this.rested < 2.7 || (this.card && !this.shown))) return 0;
    return plays && this.waiting && this.asking ? (beat < 0.5 ? 0 : 2.4 - beat) : Infinity; // the arrow
  }

  /** Move on by dt seconds and draw if anything changed. */
  step(dt) {
    this.wall += dt;
    if (this.shift && !this.away && !this.scrolling && performance.now() - (this.wheeled ?? 0) > 250) {
      this.shift = this.shift < 1 ? 0 : this.shift * 0.7;
      this.dirty = true;
    }
    const plays = !this.calm && !this.away && !this.paused && !this.held;
    if (plays) this.serve();
    const s = this.slides[this.at];
    const stop = Math.min(this.want?.t0 > this.t ? this.want.t0 : s.still, this.gate); // a slide stays until the reader goes on
    if (plays && !this.want && this.t >= s.still && this.asks(this.at + 1)) {
      this.go(this.at + 1);
      return this.step(0);
    } // the next question types itself
    if (plays && this.t < stop) {
      this.t = Math.min(stop, this.t + dt * this.rate);
      this.dirty = true;
    }
    if (this.waiting && !this.wasWaiting) this.since = this.wall;
    if (plays && this.waiting && this.asking && ((this.wall - this.since) % 2.4 < 0.5 || this.wall - this.since < 1))
      this.dirty = true; // the arrow moves a little
    if (this.wall < (this.busy || 0) || (this.waiting && this.wall - this.since < 0.6)) this.dirty = true;
    this.wasWaiting = this.waiting;
    if (this.ended && (this.calm || this.t >= s.still)) this.rested ||= this.wall || 0.001;
    const under = this.pointer && !this.held && this.thing(...this.pointer);
    const hand = under && under.of?.again == null;
    const big = under?.kind === "card" && !this.calm ? 1 : 0;
    if (!!hand !== !!this.hand) {
      this.hand = hand;
      for (const e of [this.pad, this.next]) e.style.setProperty("cursor", hand ? "pointer" : "");
    }
    if (big !== (this.big ?? 0)) {
      const d = big - (this.big ?? 0);
      this.big = Math.abs(d) < 0.01 ? big : (this.big ?? 0) + d * (1 - Math.exp(-dt * 13));
      this.dirty = true;
    }
    this.grows = big !== (this.big ?? 0); // the card grows a little under the pointer
    const { card } = this;
    if (card && !this.shown) {
      if (this.held || this.away || this.paused || (!this.calm && this.t < card.t0 + 0.75)) this.landed = this.wall;
      else if (this.wall - (this.landed ??= this.wall) >= 1.6) this.show();
    } // long enough to see that it arrived
    if (card && this.shown && this.ended && !this.held && !this.calm && Math.abs(this.wall - this.rested - 2.3) < 0.35)
      this.dirty = true; // closed again it moves once, when nobody does anything
    if (
      this.draft !== this.drawn ||
      this.thread.last?.lay.rows.some(
        ({ r, y }) => r.face && y + r.h > -120 && r.shown !== undefined && (r.photo?.() ?? null) !== r.shown,
      )
    )
      this.dirty = true; // also when the photo of a contact has come
    if (this.dirty) {
      this.dirty = false;
      this.paint();
      this.say();
      if (this.thread.rough) this.dirty = true;
    } // rough: the thread has just moved, and what lies under the head is drawn once more when it stands
    // the thread stands still: time to prepare the next answers, one row in a frame
    this.preparing = !this.thread.moves && this.thread.ahead(this.at, this.t);
  }

  paint() {
    const s = this.slides[this.at];
    const draft = (this.drawn = this.draft);
    const q = this.calm ? this.asks(this.at + 1) : this.asking;
    const idle = this.wall - (this.since ?? this.wall);
    const beat = idle % 2.4;
    const tip =
      q && this.waiting && !this.want && !this.paused
        ? {
            text: `${document.body.dataset.native === "mac" ? "click" : "tap"} anywhere to send`,
            a: this.calm ? 1 : Math.min(1, idle / 0.4),
          }
        : null;
    const nudge = tip && !this.calm && !this.held && !this.away && beat < 0.5 ? Math.sin((Math.PI * beat) / 0.5) : 0;
    const card = this.ended && this.shown && this.card;
    const closed = card && !this.held ? this.wall - this.rested : 0;
    const push = !this.calm && !this.hand && closed > 2 && closed < 2.6 ? Math.sin((Math.PI * (closed - 2)) / 0.6) : 0;
    const verb = document.body.dataset.native === "mac" ? "click" : "tap";
    const waiting = this.paused
      ? "Paused"
      : card
        ? `${verb} the card to open it`
        : q || this.asks(this.at + 1) || this.asks(this.at)
          ? null
          : this.more
            ? `${document.body.dataset.native === "mac" ? "click" : "tap"} anywhere to continue`
            : null;
    const ready =
      waiting && this.more && this.waiting && !this.want ? (this.calm ? 9 : this.wall - (this.since ?? this.wall)) : null;
    const label = q ? `Send: ${q.text}` : card ? "Open the card" : draft || "Continue";
    if (this.label !== label) this.next.setAttribute("aria-label", (this.label = label));
    this.thread.draw(this.c, this.calm ? s.done : this.t, {
      keep: true,
      air: (draw) => this.air(draw),
      scale: this.scale,
      wall: this.wall,
      calm: this.calm,
      shift: this.shift,
      waiting,
      ready,
      draft: this.ended && this.card ? null : draft,
      stands: this.calm && !this.paused ? q : null,
      paused: this.paused,
      tip,
      nudge,
      big: this.big ?? 0,
      push,
      hide: this.o.hide,
    });
    if (this.o.scroll) {
      const over = this.thread.last.lay.over;
      const want = this.pad.clientHeight + over * this.ratio;
      if (Math.abs(this.spacer.offsetHeight - want) > 0.5) this.spacer.style.setProperty("height", `${want}px`);
      const top = Math.max(0, (over - this.shift) * this.ratio);
      if (!this.scrolling && Math.abs(this.pad.scrollTop - top) > 1) {
        this.setting = true;
        this.pad.scrollTop = top;
      }
    }
    this.o.onPaint?.(this);
  }

  /** What flies over the thread has a canvas of its own above it. It is there only while something flies. */
  air(draw) {
    if (!!draw !== !!this.flies) {
      this.flies = !!draw;
      this.sky.style.setProperty("display", draw ? "block" : "none");
    }
    if (!draw) return;
    const a = (this.a ??= makeCanvas(this.thread.g.w, this.thread.g.h, this.scale, this.sky));
    a.save();
    a.setTransform(1, 0, 0, 1, 0, 0);
    a.clearRect(0, 0, this.sky.width, this.sky.height);
    a.restore();
    a.save();
    draw(a);
    a.restore();
  }

  /** Where the card in the thread stands on the page, for the zoom into it. */
  get cardRect() {
    const p = this.thread.last?.lay.rows.find(({ r }) => r.kind === "card");
    const b = this.host.getBoundingClientRect();
    const k = this.view;
    return p ? { left: b.left + 16 * k, top: b.top + p.y * k, width: p.r.w * k } : null;
  }

  /** Mirror what is on screen as text, for VoiceOver. */
  say() {
    const there = (r, t) => (this.calm ? r.slide.t0 <= this.slides[this.at].t0 : t <= this.t);
    const lines = this.thread.rows
      .filter((r) => ["msg", "sticker", "card"].includes(r.kind) && there(r, r.t0))
      .flatMap((r) => [
        `${r.from === "me" ? "You" : "imsg wrapped"}: ${r.text}`,
        ...(r.after && there(r, r.tapT) ? [`imsg wrapped: ${NAMES[r.tap] ?? r.tap}`] : []),
      ]); // a reaction that answers a question is said too
    if (lines.length < this.said) {
      this.log.replaceChildren();
      this.said = 0;
    }
    for (const line of lines.slice(this.said)) {
      const li = el("li");
      li.textContent = line;
      this.log.append(li);
    }
    this.said = lines.length;
  }
}
export { plain };
