// Runs in the page: plays the whole sample, and a small story with everything a slide can hold, with clicks at bad
// moments, and says where one cut something, got lost, or took more than one step. A question types itself into the field
// and stands there (the gate) until a click sends it.
// Its proof for "nothing is cut" is the picture: wherever the story leaves time out, the thread looks the same before and
// after.
export async function clickProblems() {
  const [{ Player }, { Thread, makeCanvas }, S, { computeWrap }, { buildStory }, { slideImage }] = await Promise.all(
    ["player", "thread", "sample", "stats", "story", "share"].map((n) => import(`/src/${n}.js`)),
  );
  const out = [];
  const dt = 1 / 60;
  const size = { w: 402, h: 874, top: 62, bottom: 28, status: true };
  const wrap = computeWrap(S.sampleMessages(), { year: S.sampleYear(), now: S.sampleNow(), stickers: S.sampleStickers });
  const host = document.createElement("div");
  host.className = "thread";
  Object.entries({ position: "fixed", left: "-9999px", top: "0", width: "402px", height: "874px" }).forEach(([k, v]) =>
    host.style.setProperty(k, v),
  );
  document.body.append(host);
  const face = new Image();
  face.src = "/src/faces/maya.jpg";
  await face.decode();
  // Made up: the reader asks, the app answers.
  const LONG = "Maximiliana Featherstonehaugh-Cholmondeley";
  const small = (photo = () => face) => [
    { id: "hello", items: [{ service: ["imsg wrapped", "Only on this Mac"], lock: true }, { stamp: ["Today", " 6:37 PM"] }] },
    {
      id: "who",
      items: [
        { me: "who do i text the most?", ask: true },
        { face: { id: "maya", name: "Maya Chen", label: "Maya" }, photo },
        { them: "4,120 texts from you, 3,980 back. more than the next two combined." },
        { them: ["2. ", { name: "Jordan" }, ", 2,204\n3. ", { name: "Sam" }, ", 1,870"], tap: "heart" },
      ],
    },
    {
      id: "react",
      items: [
        { me: "what do i react with the most?", ask: true, tap: "like", tapAfter: true },
        {
          taps: [
            { kind: "like", n: 1569 },
            { kind: "haha", n: 980 },
            { kind: "heart", n: 412 },
            { kind: "bang", n: 96 },
            { kind: "what", n: 7 },
          ],
        },
        { sticker: { emoji: "\u{1F60E}" } },
        { them: "great audience." },
      ],
    },
    {
      id: "lines",
      items: [
        { me: "and if you look at all of it, what kind of texter would you say that i really am?", ask: true },
        { them: "a yapper.", think: 1.8 },
        { them: "your average text is 31 words.", tap: "\u{1F602}" },
      ],
    },
    { id: "only", items: [{ me: "so am i any good at texting?", ask: true, tap: "dislike", tapAfter: true }] },
    {
      id: "gone",
      items: [
        { me: "who fell off?", ask: true },
        { face: { id: "x", name: LONG }, photo: () => null },
        { stamp: ["Tue, Mar 3", " at 9:12 PM"] },
        { them: [{ quote: "call me when you land" }] },
        { ghost: 1.2 },
        { them: "then nothing." },
      ],
    },
    {
      id: "loud",
      items: [
        { me: "what do i say all the time?", ask: true },
        { me: [{ quote: "HELLO" }], quick: true, fx: "loud" },
        { them: "we heard." },
      ],
    },
    {
      id: "spam",
      items: [
        { me: "do i double text?", ask: true },
        { them: "you tell me." },
        { stamp: ["Fri, May 8", " at 1:02 AM"] },
        ...[
          "hey",
          "you there",
          "hello",
          "ok so i was thinking about what you said",
          "and you are right",
          "call me",
          "or not",
          "ok bye",
          "HELLO",
        ].map((quote, i) => ({ me: [{ quote }], spam: true, typed: false, receipt: i === 8 })),
        { them: "9 in a row to nobody." },
      ],
    },
    {
      id: "end",
      items: [
        { me: "can i post this?", ask: true },
        { them: "yes. here." },
        { card: () => null, fx: "confetti" },
        { again: "Replay" },
      ],
    },
  ];
  const sample = () => buildStory(wrap, { card: () => null });
  const c = makeCanvas(size.w, size.h, 1);
  const make = (script = sample) => {
    const q = new Player(host, { script: script(), size: () => size, pace: 0.85 });
    q.paint = () => {};
    q.go(0);
    return q;
  };
  const look = (q, t) => {
    q.thread.draw(c, t, { scale: 1, wall: 1 });
    return c.getImageData(0, 0, size.w, Math.floor(q.thread.g.field) - 18).data;
  };
  const differ = (a, b) => {
    let n = 0;
    let top = 1e9;
    let foot = 0;
    let left = 1e9;
    let right = 0;
    for (let i = 0; i < a.length; i += 4)
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) {
        n++;
        const x = (i / 4) % size.w;
        const y = Math.floor(i / 4 / size.w);
        top = Math.min(top, y);
        foot = Math.max(foot, y);
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
    return { n, at: `x ${left} to ${right}, y ${top} to ${foot}` };
  };
  const text = (r) => ["msg", "photos", "sticker", "card"].includes(r.kind);
  const here = (q) => q.thread.rows.filter((r) => text(r) && r.t0 <= q.t + 1e-9).length;
  // the texts that are there, and how far the story is: a question that comes into the field counts too
  const far = (q) => here(q) + q.at;
  const run = (q, until, most = 60 * 60) => {
    let f = 0;
    for (; f < most && !until(); f++) q.step(dt);
    return f;
  };
  const stands = (q) => !!q.asking && q.t >= q.asking.type1 - 1e-9;
  const ask = (q, i) => {
    q.go(i);
    run(q, () => stands(q));
    q.press();
    run(q, () => !q.asking);
  }; // ask: slide i, and its question is sent
  let seed = 7;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // The photo stands in front of the name, dark and light, as in Messages: its lowest five points cover the edge of the glass.
  const red = makeCanvas(60, 60, 1);
  const mark = new Image();
  red.fillStyle = "#f00";
  red.fillRect(0, 0, 60, 60);
  mark.src = red.canvas.toDataURL();
  await mark.decode();
  for (const dark of [true, false]) {
    const x = makeCanvas(size.w, size.h, 1);
    const at = (y) => [...x.getImageData(201, y, 1, 1).data].slice(0, 3).join();
    new Thread(small(), { ...size, dark, me: { photo: mark } }).draw(x, 0, { scale: 1 });
    if (at(92) !== at(120) || !/^2[45]\d,\d{1,2},\d{1,2}$/.test(at(120)))
      out.push(
        `the name stands in front of the photo at the top, ${dark ? "dark" : "light"}: ${at(92)} in its middle, ${at(120)} at its lower edge`,
      );
  }

  let jumps = 0;
  for (const script of [sample, small]) {
    // Every slide can come to rest, or a click after its last text would wait forever.
    {
      const q = make(script);
      for (const s of q.slides)
        for (const r of q.thread.rows.slice(s.first, s.last + 1))
          if (r.ends > s.still + 1e-9) out.push(`${s.id}: a ${r.kind} still moves when the slide is over`);
    }

    // No holes: at the end of every slide each text stands right under the one before it.
    {
      const q = make(script);
      for (const s of q.slides) {
        const there = q.thread.layout(s.still).rows.filter(({ r }) => r.kind !== "ghost" && s.still < (r.t1 ?? Infinity));
        there.forEach((p, i) => {
          const above = there[i - 1];
          const gap = above && p.y - above.y - above.r.h;
          if (gap > 46) out.push(`${s.id}: a hole of ${Math.round(gap)} points above "${p.r.text ?? p.r.kind}"`);
          if (gap < -1) out.push(`${s.id}: "${p.r.text ?? p.r.kind}" lies on the text above it`);
        });
      }
      // While a question stands in the field, the last text is right above it, however high the field has grown.
      for (const r of q.thread.rows.filter((x) => x.ask)) {
        const { rows, over } = q.thread.layout(r.type1);
        const last = rows.filter((x) => x.r !== r && x.r.kind !== "ghost").at(-1);
        const room = q.thread.g.field - q.thread.lift(r.type1) - last.y - last.r.h - (last.r.tap ? 27.7 : 0);
        if (room < 16 || (over > 0 && room > 18))
          out.push(`${r.slide.id}: ${room.toFixed(1)} points between the last text and the field with the question`);
        if (Math.abs(q.thread.lift(r.type1) - 20 * (r.field.lines.length - 1)) > 0.1)
          out.push(
            `${r.slide.id}: the field is ${q.thread.lift(r.type1).toFixed(1)} points higher for ${r.field.lines.length} lines`,
          );
        if (r.field.lines.some((l) => l.w > q.thread.g.fieldW - 68 + 9))
          out.push(`${r.slide.id}: the question does not fit into the field`);
      }
    }

    // Clicks at random, seldom and like mad. The next text takes the time of its dots, and nothing else when the thread
    // stood still.
    for (const every of [70, 25, 5]) {
      const q = make(script);
      let t = q.t;
      let asked = null;
      let had = 0;
      const name = () => `${q.slides[q.at].id}, a click every ${every} frames`;
      Object.defineProperty(q, "t", {
        get: () => t,
        set: (v) => {
          if (v - t > 0.09) {
            jumps++;
            const { n, at } = differ(look(q, t), look(q, v - 0.0005));
            /* just before the next thing begins */ if (n > 40)
              out.push(
                `${name()}: a click cut something, ${n} points changed at once, ${at}; ${q.thread.rows
                  .filter((r) => r.t0 > t - 2 && r.begin < v + 1)
                  .map(
                    (r) =>
                      `${r.kind}${r.from ? ` ${r.from}` : ""} ${(r.begin - t).toFixed(2)} ${(r.t0 - t).toFixed(2)} ${(r.ends - t).toFixed(2)}`,
                  )
                  .join(" | ")} | to ${(v - t).toFixed(2)}`,
              );
          }
          t = v;
        },
      });
      for (let f = 0; f < 60 * 400 && !q.ended; f++) {
        if (!asked && chance() < 1 / every && !q.ended) {
          // due: how long the next step may take when nothing moves: the rest of the question, the dots of the next
          // answer, or nothing at all until the next question begins
          const s = q.slides[q.at];
          const still = !q.thread.rows.some((r) => r.slide === s && (!r.ask || q.t >= r.t0) && r.begin <= q.t && q.t < r.ends);
          const next = q.thread.rows.find((r) => text(r) && r.t0 > q.t + 1e-9);
          const stamps = q.thread.rows.filter((r) => r.kind === "stamp" && r.t0 > q.t && r.t0 < next?.t0).length;
          had = far(q);
          if (next)
            asked = { f, still, due: q.asking ? next.t0 - q.t : next.slide === s ? next.t0 - next.begin + stamps * 0.55 : 0.02 };
          q.press();
        } else if (chance() < 1 / every) q.press(); // the second one is one too many
        q.step(dt);
        if (asked && far(q) > had) {
          const s = (f - asked.f) * dt;
          if (asked.still && s > asked.due + 0.1)
            out.push(`${name()}: nothing moved, and the next step still took ${s.toFixed(2)} s, not ${asked.due.toFixed(2)}`);
          if (s > 6.2) out.push(`${name()}: the next step took ${s.toFixed(2)} s`);
          if (far(q) > had + 1) out.push(`${name()}: ${far(q) - had} steps at once`);
          asked = null;
        }
        if (asked && (f - asked.f) * dt > 7) {
          if (!q.ended && far(q) === had) out.push(`${name()}: a click got lost`);
          asked = null;
        }
      }
      if (!q.ended) out.push(`a click every ${every} frames: the end does not come`);
    }
  }
  if (jumps < 60) out.push(`only ${jumps} times a click left time out`);

  // Whatever lands, lands: a click early, in the middle and late in the motion of each thing takes nothing of it away.
  {
    const q = make(small);
    for (const r of q.thread.rows.filter((x) => x.slide.id !== "hello" && !x.ask && x.kind !== "again"))
      for (const part of [0.1, 0.5, 0.9]) {
        const s = q.slides.indexOf(r.slide);
        const at = r.begin + (r.ends - r.begin) * part;
        ask(q, s);
        if (q.t > at) continue;
        run(q, () => q.t >= at);
        q.press();
        for (let f = 0, t = q.t; f < 600 && t < r.ends - 0.002; f++, t = q.t) {
          q.step(dt);
          if (q.t - t > 0.09 || q.at !== s) {
            out.push(`${r.slide.id}: a click cut the ${r.kind} "${r.text}" ${(r.ends - t).toFixed(2)} s before it stood still`);
            break;
          }
        }
      }
  }
  // A click in the first moment, before the first question types itself, does not stop the story.
  for (const frame of [0, 5, 12, 20, 28]) {
    const q = make();
    run(q, () => 0, frame);
    q.press();
    run(q, () => 0, 240);
    if (q.at !== 1 || !stands(q) || here(q))
      out.push(`a click ${(frame * dt).toFixed(2)} s after the start: the first question does not stand in the field`);
  }

  // Ten clicks in half a second, from a slide that waits, and in the middle of a slide.
  for (const i of [1, 5, 9])
    for (const middle of [false, true]) {
      const q = make();
      const { id } = q.slides[i];
      q.go(i);
      q.t = middle ? q.thread.rows.find((r) => r.slide === q.slides[i] && r.from === "them").t0 : q.slides[i].still;
      const n = here(q);
      for (let k = 0; k < 30; k++) {
        if (k % 3 === 0) q.press();
        q.step(dt);
      }
      if (here(q) > n + 2) out.push(`${id}: ten fast clicks brought ${here(q) - n} texts`);
    }

  // A pointer that rests somewhere at the right, where "Replay" passes by, comes to the end all the same.
  for (let y = 190; y < 790; y += 40) {
    const q = make();
    let f = 0;
    for (; f < 60 * 400 && !q.ended; f++) {
      if (f % 60 === 0) {
        q.thread.last = { lay: q.thread.layout(q.t), t: q.t };
        if (!q.hit(342, y)) q.press();
      }
      q.step(dt);
    }
    if (!q.ended) out.push(`a click every second at 342, ${y}: the story hangs at ${q.slides[q.at].id}`);
  }

  // Paused, held by a menu, scrolled back: the question that waits stays in the field.
  {
    const q = make();
    const n = (q.go(5), run(q, () => stands(q)), here(q));
    const kept = (why) => {
      q.step(dt);
      q.step(dt);
      if (!stands(q) || here(q) !== n) out.push(`${why}: a click sent the question`);
    };
    q.pause(true);
    q.press();
    if (q.paused) out.push("paused: a click does not play on");
    kept("paused");
    q.hold(true);
    q.press();
    kept("a menu is open");
    q.hold(false);
    q.shift = 200;
    q.press();
    if (q.shift) out.push("scrolled back: a click does not return to the newest text");
    kept("scrolled back");
    q.shift = 8;
    q.wheeled = performance.now();
    q.press();
    run(q, () => here(q) > n, 20);
    if (here(q) !== n + 1)
      out.push("a question stands there: a click does not send it at once, or a touch of the trackpad stops it");
  }
  {
    let sent = 0;
    const q = make();
    q.o.onEnd = () => sent++;
    q.o.endDraft = "my card";
    q.go(q.slides.length - 1);
    for (let k = 0; k < 30; k++) q.press();
    for (let f = 0; f < 60 * 20 && !q.ended; f++) q.step(dt);
    for (let f = 0; f < 60; f++) {
      q.press();
      q.step(dt);
    }
    if (sent) out.push("the end: clicking along sent the reply");
    for (let f = 0; f < 300; f++) q.step(dt);
    q.press();
    if (sent !== 1) out.push("the end: a click anywhere does not send the reply");
  }
  // An answer breaks where it should: no line is too wide (the space at its end counts, as in Messages), a short last
  // sentence is not torn, and a number stands beside the word it counts.
  {
    const wide = 0.6982 * size.w - 28;
    const short = [
      ["a yapper. you typed 1,204,310 words and you never once stopped to breathe", "you never once stopped"],
      ["it was 11 times on one day, in june. what happened there, tell me now.", "what happened there"],
      ["W".repeat(14) + " " + "W".repeat(13), null],
      [[{ name: "Maximiliana Feather" }, " got 996 of them. save some for others."], "save some for others."],
    ];
    const q = make(() => [
      small()[0],
      { id: "breaks", items: [{ me: "break?", ask: true }, ...short.map(([them]) => ({ them }))] },
    ]);
    const said = (r) =>
      r.body.lines.map((l) =>
        l.runs
          .map((x) => x.s)
          .join("")
          .replaceAll("\u00a0", " "),
      );
    for (const r of [...q.thread.rows, ...make().thread.rows].filter(
      (x) => x.kind === "msg" && x.from === "them" && !x.face && !x.taps && !x.bare,
    )) {
      const lines = said(r);
      const last = r.text.split(/(?<=[.?!:)]) /).at(-1);
      const quoted = r.body.lines.some((l) => l.runs.some((x) => x.hide));
      if (r.body.lines.some((l) => l.w > wide + 9)) out.push(`a line is too wide: ${lines.join(" / ")}`);
      if (!r.text.includes("\n") && !quoted && last.length <= 28 && !/W{9}/.test(last) && !lines.some((l) => l.includes(last)))
        out.push(`the last sentence is torn: ${lines.join(" / ")}`);
      if (
        !r.text.includes("\n") &&
        lines.some((l) => /\d$/.test(l)) &&
        !quoted &&
        /\d [a-z]/.test(r.text) &&
        lines.some((l, i) => /\d$/.test(l) && /^[a-z]/.test(lines[i + 1] ?? ""))
      )
        out.push(`a number is torn from its word: ${lines.join(" / ")}`);
      if (lines.join(" ").replace(/\s+/g, "") !== r.text.replace(/\s+/g, ""))
        out.push(`a break lost a letter: ${lines.join(" / ")}`);
    }
  }
  // The friend types: 1 to 2.4 seconds after a question, 0.8 to 1.6 between two answers, half of it for the quick ones,
  // and the very first text comes at once.
  for (const script of [sample, small]) {
    const { rows } = make(script).thread;
    let before = null;
    for (const r of rows.filter((x) => x.from && x.kind !== "ghost")) {
      const s = r.t0 - r.type0;
      const half = script === sample ? 0.5 : 1;
      const [least, most] = !before ? [0, 0.3] : before === "me" ? [half, 2.4] : [0.8 * half, 1.6];
      before = r.from;
      if (r.from === "them" && (s < least - 1e-9 || s > most + 1e-9))
        out.push(`${r.slide.id}: the dots before "${r.text}" stay ${s.toFixed(2)} s`);
    }
  }
  {
    const q = make(small);
    const row = (said) => q.thread.rows.find((r) => r.text?.startsWith?.(said));
    if (Math.abs(row("a yapper").t0 - row("a yapper").type0 - 1.8) > 1e-9)
      out.push("think: the dots do not stay as long as the script says");
    run(q, () => stands(q));
    if (here(q) || !stands(q) || q.at !== 1) out.push("the chat is not empty while the first question stands in the field");
    for (const s of q.slides.slice(1)) {
      const r = q.thread.rows.find((x) => x.slide === s);
      const typed = r.type1 - r.type0;
      if (r !== q.asks(q.slides.indexOf(s)) || typed < 0.45 - 1e-9 || typed > 1.1 + 1e-9 || r.t0 - r.type1 > 0.13)
        out.push(
          `${s.id}: the question is typed in ${typed.toFixed(2)} s and sent ${(r.t0 - r.type1).toFixed(2)} s after the click`,
        );
    }
    const liked = q.thread.rows.find((r) => r.slide.id === "react");
    if (Math.abs(liked.tapT - liked.t0 - 1.4) > 0.01)
      out.push(`the reaction that answers comes after ${(liked.tapT - liked.t0).toFixed(2)} s`);
  }

  // A click during the dots does not make them faster. It is for the pause after that answer. A question takes a click of
  // its own, and nothing is sent without one.
  {
    const time = (press) => {
      const q = make(small);
      ask(q, 1);
      const [, a, b] = q.thread.rows.filter((r) => r.slide.id === "who" && text(r));
      const at = [];
      for (let f = 0; f < 1200 && !at[1]; f++) {
        if (press && q.t >= a.begin + 0.3) {
          q.press();
          press = false;
        }
        q.step(dt);
        if (q.t >= a.t0 - 1e-9) at[0] ??= f;
        if (q.t >= b.begin - 1e-9) at[1] = f;
      }
      return at;
    };
    const slow = time(false);
    const fast = time(true);
    if (Math.abs(slow[0] - fast[0]) > 1) out.push(`a click made the dots ${((slow[0] - fast[0]) * dt).toFixed(2)} s shorter`);
    if (fast[1] > slow[1] || (fast[1] - fast[0]) * dt > 0.36)
      out.push("a click during the dots does not leave out the pause after the answer");
  }
  for (const script of [sample, small]) {
    const q = make(script);
    for (let i = 1; i < q.slides.length; i++) {
      q.go(i);
      run(q, () => 0, 60 * 5);
      if (q.at !== i || !stands(q)) out.push(`${q.slides[i].id}: the question went off without a click`);
      q.press();
      run(q, () => 0, 60 * 40);
      if (i < q.slides.length - 1 ? q.at !== i + 1 || !stands(q) : !q.ended)
        out.push(`${q.slides[i].id}: one click later the next question does not stand in the field`);
    }
  }
  for (const when of ["during the last dots", "in the pause after the last answer"]) {
    const q = make(small);
    ask(q, 1);
    const end = q.thread.rows.filter((r) => r.slide.id === "who" && text(r)).at(-1);
    run(q, () => q.t >= (when[0] === "d" ? end.begin + 0.2 : end.t0 + 0.05));
    const left = end.ends - q.t;
    q.press();
    const f = run(q, () => q.at === 2);
    run(q, () => 0, 600);
    if (q.at !== 2 || !stands(q) || here(q) !== 4) out.push(`a click ${when} sent the next question, or did not bring it`);
    if (f * dt > left + 0.1) out.push(`a click ${when} did not leave out the pause`);
  }
  // From the first frame on, one click or two quick ones: a click before the question begins only brings it, one while it
  // types itself lets it finish within 0.45 seconds and sends it, one at a question that stands there sends it at once,
  // and two clicks never send two questions.
  for (const [i, first] of [
    [1, 0],
    [2, 1],
  ])
    for (let frame = 0; frame < 130; frame += 3)
      for (const gap of [0, 4, 12, 24]) {
        const q = make(small);
        if (first) {
          ask(q, first);
          run(q, () => q.t >= q.slides[first].done - 0.35);
        }
        run(q, () => 0, frame);
        const when = `${first ? "after an answer" : "from the start"}, a click at frame ${frame}${gap ? ` and one ${gap} frames later` : ""}`;
        const before = q.at < i;
        const stood = stands(q);
        const sent = () => q.thread.rows.filter((r) => r.ask && r.t0 <= q.t + 1e-9).length - first;
        if (sent()) break;
        q.press();
        if (gap) {
          run(q, () => 0, gap);
          q.press();
          const n = (run(q, () => 0, 60 * 30), sent());
          if (n > 1 || (!before && n !== 1)) out.push(`${when}: ${n} questions were sent`);
          continue;
        }
        const f = run(q, () => sent() || (before && stands(q)), 120);
        if (before ? sent() || !stands(q) : !sent())
          out.push(`${when}: ${before ? "the question does not wait in the field" : "the question was not sent"}`);
        if (!before && f * dt > (stood ? 0.16 : 0.48))
          out.push(`${when}: the question was sent only ${(f * dt).toFixed(2)} s later`);
        if (before) {
          run(q, () => 0, 300);
          if (sent()) out.push(`${when}: a question went off that nobody has clicked on`);
        }
      }
  // The same with real clicks, that the browser counts: a double click on a question sends it, and only it.
  {
    const q = make(small);
    const click = (detail) => q.pad.dispatchEvent(new MouseEvent("click", { detail, clientX: 0, clientY: 0 }));
    q.born = -1e4;
    q.go(1);
    run(q, () => stands(q));
    click(1);
    run(q, () => 0, 6);
    click(2);
    run(q, () => 0, 1200);
    if (q.at !== 2 || !stands(q) || here(q) !== 4) out.push("a double click on a question is not one question");
  }

  // With names hidden nothing of a contact leaves: not the name, not the initials, not the photo. With names on, a name
  // that is too long loses its end.
  // Counted is everything that is drawn while the shared picture is drawn, on whatever canvas, and nothing of the live
  // chat, which redraws at the same time and shows names.
  {
    const P = CanvasRenderingContext2D.prototype;
    const { fillText, drawImage } = P;
    const { draw } = Thread.prototype;
    const told = async (i, hide) => {
      const said = new Set();
      let shared = false;
      Thread.prototype.draw = function (c, ...a) {
        shared = c.canvas.parentNode === document.body;
        try {
          return draw.call(this, c, ...a);
        } finally {
          shared = false;
        }
      };
      P.fillText = function (t, ...a) {
        if (shared) said.add(String(t));
        return fillText.call(this, t, ...a);
      };
      P.drawImage = function (im, ...a) {
        if (shared && im === face) said.add("the photo");
        return drawImage.call(this, im, ...a);
      };
      try {
        await slideImage(small(), i, { hide });
      } finally {
        Object.assign(P, { fillText, drawImage });
        Thread.prototype.draw = draw;
      }
      if (said.size < 5) out.push(`the check of the hidden names sees only ${said.size} texts in a picture`);
      return said;
    };
    const off = { name: true, text: true };
    const on = await told(1, null);
    const cut = await told(5, null);
    for (const x of ["Maya Chen", "the photo"]) if (!on.has(x)) out.push(`a shared contact without ${x}`);
    if (![...cut].some((x) => /^Maximiliana.*…$/.test(x)) || !cut.has("MF"))
      out.push("a very long name does not lose its end, or has no initials");
    for (const i of [1, 5])
      for (const x of await told(i, off))
        if (/Maya|Maxi|Jordan|Sam|MC|MF|photo/.test(x)) out.push(`names are hidden, and a picture still shows ${x}`);
  }
  // The photo of a contact may come late: then the thread is drawn again. A question that waits is drawn only while the
  // arrow moves.
  {
    let im = null;
    let drawn = 0;
    const q = make(() => small(() => im));
    q.paint = () => {
      drawn++;
      Player.prototype.paint.call(q);
    };
    ask(q, 1);
    run(q, () => q.at === 2 && stands(q));
    run(q, () => (q.wall - q.since) % 2.4 > 1.2);
    const had = drawn;
    run(q, () => 0, 10);
    if (drawn !== had) out.push("a question that waits is drawn again and again");
    for (const [why, on, off] of [
      ["a menu is open", () => q.hold(true), () => q.hold(false)],
      ["paused", () => q.pause(true), () => q.pause(false)],
    ]) {
      on();
      q.step(dt);
      const n = drawn;
      run(q, () => 0, 300);
      if (drawn !== n) out.push(`${why}: ${drawn - n} of 300 frames are drawn`);
      off();
      run(q, () => (q.wall - q.since) % 2.4 > 1.2 && (q.wall - q.since) % 2.4 < 1.5);
    }
    const last = drawn;
    im = face;
    q.step(dt);
    if (drawn !== last + 1) out.push("the photo has come, and nobody draws it");
  }

  // What the field says: every line of the question, also when nothing moves (Reduce Motion), and at the end only the hint
  // about the card. No text leaves the field at its right.
  const field = (q) => {
    const P = CanvasRenderingContext2D.prototype;
    const { fillText } = P;
    const said = [];
    P.fillText = function (t, x, y) {
      if (this.canvas === q.canvas) said.push([String(t), x, y, this.measureText(t).width, this.globalAlpha ?? 1]);
      return fillText.call(this, t, x, y);
    };
    try {
      q.thread.shown = null;
      /* the whole picture, not only what has changed */ Player.prototype.paint.call(q);
    } finally {
      P.fillText = fillText;
    }
    const { g } = q.thread;
    return said.filter(([, x, y]) => x > g.fieldX && y > g.field - 45);
  };
  for (const calm of [false, true]) {
    const q = make(small);
    if (calm) Object.defineProperty(q, "calm", { value: true });
    q.go(calm ? 2 : 3);
    if (!calm) run(q, () => stands(q));
    const r = q.asks(3);
    const said = field(q);
    const lines = r.field.lines.map((l) => l.runs.map((x) => x.s).join(""));
    if (lines.length < 2 || lines.some((l) => !said.some(([t]) => t === l)))
      out.push(
        `${calm ? "Reduce Motion: " : ""}the field does not hold every line of a long question: ${said.map(([t]) => t).join(" / ")}`,
      );
    if (said.some(([, x, , w]) => x + w > q.thread.g.fieldX + q.thread.g.fieldW - 46))
      out.push(`${calm ? "Reduce Motion: " : ""}a line of the question runs under the arrow`);
  }
  for (const sent of [false, true]) {
    const q = make(small);
    q.go(3);
    run(q, () => stands(q));
    if (sent) {
      q.press();
      run(q, () => !q.asking);
    }
    q.pause(true);
    const said = field(q);
    if (said.map(([t]) => t).join() !== "Paused" || said[0][4] < 1)
      out.push(
        `paused while a question ${sent ? "flies off" : "waits"}: the field says ${said.map(([t, , , , a]) => `${t} at ${a}`).join(" / ")}`,
      );
  }

  // Reduce Motion: fast clicks are steps, also when the browser counts them as one long row; a double click is one step. A
  // double click on "Replay" is no step at all.
  {
    const q = make(small);
    const click = (detail) => q.pad.dispatchEvent(new MouseEvent("click", { detail, clientX: 0, clientY: 0 }));
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    q.born = -1e4;
    Object.defineProperty(q, "calm", { value: true });
    q.go(0);
    for (const n of [1, 2, 3]) {
      click(n);
      await wait(320);
    }
    if (q.at !== 3) out.push(`Reduce Motion: three quick clicks are ${q.at} steps`);
    click(4);
    click(5);
    if (q.at !== 4) out.push(`Reduce Motion: a double click is ${q.at - 3} steps`);
    click(0);
    click(0);
    if (q.at !== 6) out.push("Reduce Motion: a fast key gets lost");
  }
  {
    const q = make(small);
    const s = q.slides[6];
    q.go(6);
    q.t = s.still;
    q.thread.last = { lay: q.thread.layout(q.t), t: q.t };
    const { y } = q.thread.last.lay.rows.find(({ r }) => r.kind === "replay" && r.slide === s);
    const twice = [q.hit(342, y + 6), q.hit(342, y + 6)];
    q.wall += 0.6;
    if (!twice.every(Boolean) || q.hit(342, y + 6)) out.push("a double click on Replay moves the story on, or Replay holds it");
  }

  // The card arrives as a message. 1.6 seconds after it has landed it opens large by itself, once: not over a menu, not
  // when the reader has scrolled back, not again after it was closed. Closed, it moves once, the field says what to do, it
  // grows under the pointer, and a click on it or anywhere opens it again.
  const last = (o = {}) => {
    const q = make(small);
    const n = { on: 0, any: 0, push: 0 };
    const draw = q.thread.draw;
    q.paint = () => Player.prototype.paint.call(q);
    q.thread.draw = function (c, t, v) {
      n.push = Math.max(n.push, v.push);
      return draw.call(this, c, t, v);
    };
    Object.assign(q.o, {
      onCard: () => {
        n.on++;
        q.hold(true);
      },
      onEnd: () => {
        n.any++;
        q.hold(true);
      },
      endDraft: "my card",
      onAgain: () => {},
      ...o,
    });
    q.go(q.slides.length - 1);
    run(q, () => stands(q));
    q.press();
    const card = q.thread.rows.find((r) => r.kind === "card");
    return { q, n, card, lands: () => run(q, () => q.t >= card.t0 + 0.75) };
  };
  {
    const { q, n, card, lands } = last();
    lands();
    if (n.on) out.push("the card opens before it has landed");
    const f = run(q, () => n.on, 600);
    if (n.on !== 1 || Math.abs(f * dt - 1.6) > 0.05)
      out.push(`the card opens by itself ${n.on} times, ${(f * dt).toFixed(2)} s after it has landed`);
    run(q, () => 0, 300);
    if (n.push) out.push("the card moves before it was closed");
    q.hold(false);
    q.dirty = true;
    q.step(dt);
    if (!field(q).some(([t]) => /^(click|tap) the card to open it$/.test(t)) || field(q).some(([t]) => t === "my card"))
      out.push(
        `the card was closed, and the field says ${field(q)
          .map(([t]) => t)
          .join(" / ")}`,
      );
    run(q, () => 0, 1200);
    if (n.on !== 1 || n.any) out.push("the card was closed and opened again by itself");
    if (n.push < 0.9) out.push("the closed card does not move");
    const { y } = q.thread.last.lay.rows.find((p) => p.r === card);
    q.pointer = [16 + card.w / 2, y + card.h / 2];
    run(q, () => 0, 45);
    if (!q.hand || q.big !== 1 || q.pad.style.cursor !== "pointer")
      out.push("the pointer on the card: no hand, or the card does not grow");
    q.pointer = [390, y + 10];
    run(q, () => 0, 45);
    if (q.hand || q.big !== 0 || q.pad.style.cursor) out.push("the pointer has left the card, and it stays large");
    for (const k of [2, 3]) {
      if (!q.hit(60, y + 40) || n.on !== k) out.push("a click on the closed card does not open it");
      q.hold(false);
      run(q, () => 0, 100);
    }
    q.press();
    if (n.any !== 1) out.push("a click anywhere at the end does not open the card");
  }
  // The end comes in one move: the line before the card is read first, then the card and the room for "Replay" come
  // together, and nothing moves up again.
  for (const script of [sample, small]) {
    const q = make(script);
    const rows = q.thread.rows.filter((r) => r.slide === q.slides.at(-1));
    const card = rows.find((r) => r.kind === "card");
    const line = rows.findLast((r) => r.kind === "msg");
    const again = rows.find((r) => r.kind === "again");
    const places = (t) =>
      q.thread
        .layout(t)
        .rows.map((p) => p.y.toFixed(2))
        .join();
    if (card.t0 - line.t0 < 0.85 || card.t0 - line.t0 > 1.1)
      out.push(`the last line stands ${(card.t0 - line.t0).toFixed(2)} s before the card`);
    if (places(card.t0 + 0.65) !== places(q.slides.at(-1).still)) out.push("the thread moves again after the card has landed");
    q.o.onCard = q.o.onAgain = () => {};
    q.go(q.slides.length - 1);
    const at = (t) => {
      q.t = t;
      q.thread.last = { lay: q.thread.layout(t), t };
      const { y } = q.thread.last.lay.rows.find((p) => p.r === again);
      return q.thing(size.w / 2, y + 12)?.kind;
    };
    if (at(card.t0 + 0.5) === "again" || at(card.t0 + 1.2) !== "again")
      out.push("Replay can be clicked before anybody sees it, or not at all");
  }
  // When it is closed, the thread stands still at once: no confetti falls beside it, or after it.
  {
    const { q, card, lands } = last();
    lands();
    run(q, () => q.held, 200);
    const { at } = q;
    q.finish();
    const t = q.t;
    const s = q.slides[at];
    if (t < s.still || q.thread.rows.some((r) => r.slide === s && t < r.ends))
      out.push("the card was closed, and something of the slide still moves");
    q.hold(false);
    run(q, () => 0, 120);
    if (q.t !== t || q.at !== at) out.push("the card was closed, and the story ran on");
    if (!q.cardRect || q.cardRect.width !== card.w) out.push("the large card does not know the way back");
  }
  {
    const { q, n, lands } = last();
    lands();
    q.hold(true);
    run(q, () => 0, 600);
    if (n.on) out.push("the card opened over a menu");
    q.hold(false);
    run(q, () => 0, 80);
    if (n.on) out.push("the menu was closed, and the card opened at once");
    run(q, () => 0, 40);
    if (n.on !== 1) out.push("the menu was closed, and the card does not open");
  }
  {
    const { q, n, lands } = last();
    lands();
    q.shift = 200;
    run(q, () => 0, 600);
    if (n.on) out.push("the card opened while the thread was scrolled back");
  }
  {
    const { q, n, card, lands } = last();
    lands();
    run(q, () => 0, 20);
    q.hit(60, q.thread.last.lay.rows.find((p) => p.r === card).y + 40);
    q.hold(false);
    run(q, () => 0, 900);
    if (n.on !== 1) out.push(`a click opened the card, and it opened ${n.on - 1} times more by itself`);
  }
  {
    const { q, n } = last();
    const end = q.slides.length - 1;
    Object.defineProperty(q, "calm", { value: true });
    for (const k of [1, 2]) {
      q.go(1);
      run(q, () => 0, 200);
      q.go(end);
      run(q, () => 0, 85);
      if (n.on !== k - 1) out.push("Reduce Motion: the card opens before anybody has seen the message");
      run(q, () => 0, 30);
      if (n.on !== k) out.push("Reduce Motion: the card does not open by itself");
      q.hold(false);
    }
  }
  host.remove();
  return out;
}
