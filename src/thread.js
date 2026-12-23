// The Messages thread, drawn on a canvas in points. One renderer makes the live view, the share images and the video,
// and every frame is a pure function of time, so all three always match.
// Sizes, colors and motion were measured on the real Messages app: docs/messages-spec.md has the source of each value.
const SANS = `-apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, system-ui, sans-serif`;
const ROUND = `ui-rounded, "SF Pro Rounded", ${SANS}`;
const F = (weight, size, family = SANS) => `${weight} ${size}px ${family}`;
const REG = 400;
const MED = 510;
const SEMI = 590;
const BOLD = 700; // Apple's own axis values for regular, medium, semibold, bold

const MARGIN = 16;
const PAD = 14;
const LINE = 20;
const ONE = 40.33;
const NARROW = 48;
const RADIUS = 20; // NARROW: no bubble is thinner than this
const BASE = 26.05; // first baseline below the top of a bubble
const GAP_SAME = 4;
const GAP_TURN = 10;
const SMALL = 13.33; // SMALL: height of a stamp or receipt line
const RIM = 14; // the free rim around the picture of a bubble
const TAP_LIFT = 27.7; // a reaction pushes its bubble down by this much
const STICKER = 132; // the side of a sticker sent on its own
const SHOT = [215, 382.33]; // the card of the year, sent like a picture
const TYPING_W = 57;
const TYPING_H = 35.33;

const BLUE_AT = [0, 0.53, 0.701, 0.87, 1]; // where down the screen the blues below were read
const THEMES = {
  light: {
    bg: "#ffffff",
    gray: "#e9e9eb",
    ink: "#000000",
    sub: "#8a8a8e",
    link: "#0088ff",
    hint: "#c0c0c2",
    chev: "#acacac",
    blue: [
      [90, 199, 250],
      [47, 164, 252],
      [30, 152, 254],
      [9, 140, 255],
      [0, 131, 255],
    ],
  },
  dark: {
    bg: "#000000",
    gray: "#262629",
    ink: "#ffffff",
    sub: "#8d8d93",
    link: "#0091ff",
    hint: "#666669",
    chev: "#535353",
    blue: [
      [67, 157, 255],
      [33, 149, 255],
      [21, 148, 255],
      [5, 145, 255],
      [0, 143, 255],
    ],
  },
};

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};
const rgb = ([r, g, b], a = 1) => `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`;

/** Step response of a spring, the way SwiftUI names it (response in seconds, damping fraction). */
export function spring(t, response = 0.5, damping = 0.8) {
  if (t <= 0) return 0;
  const w = (2 * Math.PI) / response;
  if (damping >= 1) return 1 - (1 + w * t) * Math.exp(-w * t);
  const d = w * Math.sqrt(1 - damping * damping);
  return 1 - Math.exp(-damping * w * t) * (Math.cos(d * t) + ((damping * w) / d) * Math.sin(d * t));
}
// it really ends, a frame before the row counts as still (LAND), or the row could tip to the next pixel later
const settle = (t) => (t >= 0.6 ? 1 : spring(t, 0.42, 1));
/** How the thread moves up for something that comes in: 0.3 seconds, slow at both ends. */
const roll = (t) => smooth(t / 0.3);
/** How it closes or opens a gap for a receipt: quick, then slowing down. */
const nudge = (t) => 1 - (1 - clamp(t / 0.22)) ** 2;
const FADE = 0.14; // seconds in which the typing bubble gives way to the message

/** Value of a keyframe list [[time, value], ...] at t, linear between keys. */
function keys(list, t) {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++)
    if (t < list[i][0]) return lerp(list[i - 1][1], list[i][1], (t - list[i - 1][0]) / (list[i][0] - list[i - 1][0]));
  return list.at(-1)[1];
}

const noise = (i) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ---------- text ---------- A message is a string or a list of spans: "text", {b: "bold"}, {name: "Theo"}, {quote:
// "message text"}, {own: "message text", cover: 1 to 3} or {cover: 1 to 3}.
// Names and quotes are what sharing hides. own: a text that only its writer may read. share.js puts {cover} in its place:
// ink, and no word of it, only if it was short, middle or long.
const COVER = "some of this stays between the two of you and that is fine by me";
const LONG = [0, 9, 24, 48];
const spansOf = (text) =>
  (Array.isArray(text) ? text : [text])
    .filter((s) => s !== "" && s != null)
    .map((s) => {
      if (typeof s === "string") return { s };
      if (s.b != null) return { s: String(s.b), b: true };
      if (s.name != null) return { s: String(s.name), hide: "name", b: !!s.bold };
      if (s.own != null) return { s: String(s.own), hide: "text", b: false };
      if (s.cover) return { s: COVER.slice(0, LONG[s.cover]).trim(), hide: "cover", b: false };
      return { s: String(s.quote ?? ""), hide: "text", b: !!s.bold };
    });
export const plain = (text) =>
  spansOf(text)
    .map((s) => (s.hide === "cover" ? "a text under invisible ink" : s.s))
    .join("");
/** Is this part of a text under ink that stays? */
const veiled = (x, hide) => x.hide === "cover" || (!!x.hide && !!hide?.[x.hide]);

let ruler = null;
function measure(text, font) {
  ruler ||= document.createElement("canvas").getContext("2d");
  ruler.font = font;
  return ruler.measureText(text).width;
}

/** One to three emoji and nothing else are shown large and without a bubble: [font size, row height, baseline]. */
const letters = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter("en", { granularity: "grapheme" }) : null;
function bareEmoji(text) {
  const all = letters && text.length < 48 ? [...letters.segment(text.replace(/\s+/g, ""))].map((x) => x.segment) : [];
  if (
    !all.length ||
    all.length > 3 ||
    !all.every((x) => /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(x) && !/^[\d#*©®™]/.test(x))
  )
    return null;
  return { text: all.join(""), ...(all.length === 1 ? { size: 72, h: 86, base: 70 } : { size: 48, h: 57.33, base: 46.7 }) };
}

function wrap(text, size, max) {
  const width = (s, b) => measure(s, F(b ? SEMI : REG, size));
  const space = width(" ");
  const lines = [];
  let line = [];
  let x = 0;
  const flush = (soft) => {
    while (line.length && !line.at(-1).s.trim()) line.pop();
    // Merge neighbours of one style so kerning and tracking come out like one string.
    const runs = [];
    for (const p of line) {
      const last = runs.at(-1);
      if (last && last.b === p.b && last.hide === p.hide) last.s += p.s;
      else runs.push({ ...p });
    }
    let at = 0;
    for (const r of runs) {
      r.x = at;
      r.w = width(r.s, r.b);
      at += r.w;
    }
    lines.push({ runs, w: at + (soft ? space : 0) }); // Messages counts the space it breaks at
    line = [];
    x = 0;
  };
  // Split into words; a word can hold several styles ("Theo" + ".").
  let word = [];
  let wordW = 0;
  const putWord = () => {
    if (!word.length) return;
    if (x && x + wordW > max) flush(true);
    for (const p of word) {
      let { s } = p;
      while (x === 0 && width(s, p.b) > max) {
        // one word longer than a line
        let n = s.length - 1;
        while (n > 1 && width(s.slice(0, n), p.b) > max) n--;
        line.push({ ...p, s: s.slice(0, n) });
        flush(false);
        s = s.slice(n);
      }
      line.push({ ...p, s });
      x += width(s, p.b);
    }
    word = [];
    wordW = 0;
  };
  for (const span of spansOf(text)) {
    for (const part of span.s.split(/(\n|[^\S\n\u00a0]+)/)) {
      if (!part) continue;
      if (part === "\n") {
        putWord();
        flush(false);
      } else if (!part.trim()) {
        putWord();
        if (x) {
          line.push({ ...span, s: " " });
          x += space;
        }
      } else {
        word.push({ ...span, s: part });
        wordW += width(part, span.b);
      }
    }
  }
  putWord();
  flush(false);
  return { lines, w: Math.max(...lines.map((l) => l.w)), h: lines.length * LINE };
}

/**
 * An answer as it should break: a short last sentence stays whole, because that is where the joke is, and a number stays
 * with the word it counts.
 */
function whole(text, max) {
  const list = Array.isArray(text) ? text : [text];
  const all = plain(text);
  if (all.includes("\n")) return text;
  const at = Math.max(0, ...[...all.matchAll(/[.?!:)] /g)].map((m) => m.index + 2));
  const from = all.length - at <= 28 && measure(all.slice(at), F(SEMI, 17)) <= max ? at : all.length;
  let n = 0;
  return list.map((x) => {
    const start = n;
    n += plain([x]).length;
    return typeof x === "string"
      ? x.replace(/ /g, (c, i) =>
          start + i > from || (/\d/.test(all[start + i - 1]) && /[a-z]/.test(all[start + i + 1])) ? "\u00a0" : c,
        )
      : x;
  });
}

// ---------- shapes ----------
// Apple's continuous corner for radius 1, from the top edge to the left edge of a top-left corner.
const CORNER = [
  [1.52866, 0],
  [1.08849, 0],
  [0.86841, 0],
  [0.63149, 0.07491],
  [0.37282, 0.16906],
  [0.16906, 0.37282],
  [0.07491, 0.63149],
  [0, 0.86841],
  [0, 1.08849],
  [0, 1.52866],
];
// Contour of the tail side, read off a 3x still row by row: x from the right edge, y from the bottom edge.
const TAIL = [
  [-0.13, -18.83],
  [-0.29, -17.5],
  [-0.52, -16.17],
  [-0.86, -14.83],
  [-1.29, -13.5],
  [-1.83, -12.17],
  [-2.32, -11.17],
  [-2.85, -10.17],
  [-3.71, -8.83],
  [-4.74, -7.5],
  [-5.32, -6.83],
  [-5.96, -6.17],
  [-6.67, -5.5],
  [-7.46, -4.83],
  [-8.25, -4.17],
  [-8.95, -3.5],
  [-9.5, -2.83],
  [-9.93, -2.17],
  [-10.23, -1.5],
  [-10.43, -0.83],
  [-10.54, -0.17],
  [-10.56, 0.5],
  [-10.5, 1.17],
  [-10.36, 1.83],
  [-10.11, 2.5],
  [-9.79, 3.17],
  [-9.39, 3.83],
  [-8.94, 4.5],
  [-8.49, 5.17],
  [-8.36, 5.5],
  [-8.34, 5.83],
  [-8.42, 6.17],
  [-8.77, 6.5],
  [-9.29, 6.83],
  [-9.65, 6.86],
  [-10.17, 6.6],
  [-10.94, 6.17],
  [-11.67, 5.83],
  [-12.98, 5.17],
  [-14.16, 4.5],
  [-15.26, 3.83],
  [-16.28, 3.17],
  [-17.25, 2.5],
  [-18.18, 1.83],
  [-19.12, 1.17],
  [-20.17, 0.5],
  [-21.1, 0.12],
  [-22.6, 0],
];

/** One corner as bezier segments from the horizontal edge to the vertical edge, in points from the corner. */
function corner(w, h, r) {
  if (w / 2 < 1.45 * r) {
    const q = Math.min(r, h / 2, w / 2);
    const k = 0.4477 * q;
    return [
      [q, 0],
      [k, 0],
      [0, k],
      [0, q],
    ];
  } // narrow bubble: a plain circle
  // the ends are straight, so they may stop in the middle of a side. Longer, two of them lie on each other, and an outline
  // shows a dark tick there
  const p = CORNER.map(([x, y]) => [Math.min(x * r, w / 2), Math.min(y * r, h / 2)]);
  // from here on both curves of a side have room: the field on its way from one line to two keeps round ends
  if (h / 2 >= 1.09 * r) return p;
  // One line of text: the curve ends at half the height, fitted to the real one-line bubble.
  return [...p.slice(0, 4), [p[3][0] - 0.19 * r, p[3][1] + 0.06 * r], [0, h / 2 - 0.5625 * r], [0, h / 2]];
}

/** Bubble outline from (0,0) to (w,h), with the tail under the left or right corner. */
function bubblePath(c, w, h, side, r = RADIUS) {
  const p = corner(w, h, r);
  const back = [...p].reverse();
  const run = (pts, fx, fy) => {
    const q = pts.map(([x, y]) => [fx(x), fy(y)]);
    c.lineTo(...q[0]);
    for (let i = 1; i < q.length; i += 3) c.bezierCurveTo(...q[i], ...q[i + 1], ...q[i + 2]);
  };
  const L = (x) => x;
  const R = (x) => w - x;
  const T = (y) => y;
  const B = (y) => h - y;
  const side0 = Math.min(26, h / 2);
  const tail = (pts, fx) => {
    const q = pts.map(([x, y]) => [fx(-x), h + y]);
    c.lineTo(...q[0]);
    for (let i = 1; i < q.length - 1; i++) c.quadraticCurveTo(...q[i], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2);
    c.lineTo(...q.at(-1));
  };
  c.beginPath();
  c.moveTo(p[0][0], 0);
  run(p, R, T);
  if (side === "right") {
    c.lineTo(w, h - side0);
    tail(TAIL, R);
  } else run(back, R, B);
  if (side === "left") {
    tail([...TAIL].reverse(), L);
    c.lineTo(0, h - side0);
  } else run(p, L, B);
  run(back, L, T);
  c.closePath();
}

const circle = (c, x, y, r) => {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
};

// ---------- reactions, drawn by hand, in points from the middle of their bubble ----------
function gloss(c, y0, y1, stops) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([p, v]) => g.addColorStop(p, v));
  return g;
}
/** Puffy strokes: the same lines a few times, thinner and lighter each time. lines: [width, path]. */
function puff(c, lines, coats) {
  c.lineCap = c.lineJoin = "round";
  for (const [thin, color] of coats) {
    c.strokeStyle = color;
    for (const [w, path] of lines) {
      c.lineWidth = Math.max(0.1, w - thin);
      c.beginPath();
      path(c);
      c.stroke();
    }
  }
}
const line = (x0, y0, x1, y1) => (c) => {
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
};
/** A drop that is r0 round at one end and r1 at the other. */
function drop(c, x0, y0, r0, x1, y1, r1) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const b = Math.acos((r0 - r1) / Math.hypot(x1 - x0, y1 - y0));
  c.beginPath();
  c.arc(x0, y0, r0, a + b, a - b);
  c.arc(x1, y1, r1, a - b, a + b);
  c.closePath();
}
/** A soft darker edge inside the current path. */
function edge(c, path, color, wide = 2.6) {
  c.save();
  c.clip();
  c.strokeStyle = color;
  c.globalAlpha *= 0.3;
  for (const k of [1, 0.7, 0.42, 0.2]) {
    path();
    c.lineWidth = wide * k;
    c.stroke();
  }
  c.restore();
}
function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.replace(/[\d.]+\)$/, "0)"));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function heartPath(c, s = 1) {
  const q = (...p) => c.bezierCurveTo(...p.map((v) => v * s));
  c.beginPath();
  c.moveTo(0, -5.55 * s);
  q(-1.25, -7.1, -2.9, -7.85, -4.55, -7.85);
  q(-7.2, -7.85, -9.1, -5.8, -9.1, -3);
  q(-9.1, 1, -5.1, 4.8, -0.95, 8);
  q(-0.35, 8.5, 0.35, 8.5, 0.95, 8);
  q(5.1, 4.8, 9.1, 1, 9.1, -3);
  q(9.1, -5.8, 7.2, -7.85, 4.55, -7.85);
  q(2.9, -7.85, 1.25, -7.1, 0, -5.55);
  c.closePath();
}
/** Draw something at a part of its size, growing out of the point x, y. */
function grown(c, k, x, y, draw) {
  if (k <= 0) return;
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.translate(-x, -y);
  draw();
  c.restore();
}
function thumbPath(c) {
  c.beginPath();
  c.moveTo(-4.3, 0.1);
  for (const p of [
    [-3.3, -2.5, -0.5, -4.6, 0.2, -8.2],
    [0.35, -9.4, 0.8, -9.75, 1.5, -9.6],
    [3.1, -9.2, 3.95, -7.6, 3.5, -5.9],
    [3.1, -4.5, 1.7, -3.8, 1.85, -2.6],
    [1.95, -1.9, 2.4, -1.85, 3, -1.87], // the thumb, down to where the hand begins
    [4.4, -1.9, 5.7, -2.15, 6.9, -2.15],
    [8.4, -2.1, 8.6, -0.2, 7.5, 0.45],
    [8.5, 1, 8.4, 2.65, 7.15, 3],
    [8, 3.55, 7.7, 5.05, 6.3, 5.45],
    [7, 6.2, 6.2, 7.4, 4.9, 7.8], // four fingers
    [2.5, 8.5, -0.6, 8, -3, 6.35],
    [-4, 6.45, -4.9, 7, -5.9, 6.95],
    [-7.6, 6.6, -8.3, 4.5, -8.2, 2.8],
    [-8.1, 0.9, -7.2, -0.4, -5.9, -0.3],
    [-5.3, -0.25, -4.7, 0.15, -4.3, 0.1],
  ])
    c.bezierCurveTo(...p);
  c.closePath();
}
/** A hand with its thumb up; turned by half a circle it points down. The light comes from above both times. */
function thumb(c, down, body, rim, crease, light) {
  const tone = (list) => gloss(c, down ? 8.2 : -9.7, down ? -9.7 : 8.2, list);
  c.save();
  if (down) c.rotate(Math.PI);
  thumbPath(c);
  c.fillStyle = tone(body);
  c.fill();
  edge(c, () => thumbPath(c), tone(rim), 3.4);
  thumbPath(c);
  c.clip();
  for (const [x, y, r] of [
    [1.9, -7.2, 2.6],
    [1.6, 0.6, 5.4],
    [-5.9, 2.2, 3],
  ])
    glow(c, x, y, r, light);
  c.strokeStyle = crease;
  c.lineWidth = 0.5;
  c.lineCap = "round";
  for (const [x, y, to, end] of [
    [5, 1.05, 8, 0.4],
    [4.6, 3.7, 7.8, 2.95],
    [4.2, 5.95, 6.8, 5.4],
  ]) {
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo((x + to) / 2, (y + end) / 2 - 0.12, to, end);
    c.stroke();
  }
  c.restore();
}
/** u: seconds since the reaction landed. Only "!!" was seen arriving: each dot first, then the stroke out of it. */
const GLYPH = {
  like(c) {
    thumb(
      c,
      false,
      [
        [0, "#ffdc3c"],
        [0.55, "#ffcb2f"],
        [1, "#ffa62b"],
      ],
      [
        [0, "#f5b414"],
        [0.6, "#ffa51e"],
        [1, "#f57f17"],
      ],
      "rgba(233,125,0,.7)",
      "rgba(255,232,96,.75)",
    );
  },
  dislike(c) {
    thumb(
      c,
      true,
      [
        [0, "#ffc062"],
        [0.55, "#ffab45"],
        [1, "#ff9222"],
      ],
      [
        [0, "#ff9f2e"],
        [0.6, "#ff8a12"],
        [1, "#f56a00"],
      ],
      "rgba(238,105,0,.7)",
      "rgba(255,208,128,.7)",
    );
  },
  heart(c) {
    heartPath(c);
    c.fillStyle = gloss(c, -7.9, 8.5, [
      [0, "#ff9fca"],
      [0.45, "#ff8dc4"],
      [0.8, "#ff6cae"],
      [1, "#ff4b98"],
    ]);
    c.fill();
    edge(
      c,
      () => heartPath(c),
      gloss(c, -7.9, 8.5, [
        [0, "rgba(255,120,175,.35)"],
        [0.45, "#ff62a6"],
        [1, "#ff3185"],
      ]),
      4.4,
    );
    c.save();
    heartPath(c);
    c.clip();
    for (const [x, y, r] of [
      [-3.7, -5, 4],
      [3.9, -5, 4],
      [0, -2.9, 4.4],
    ])
      glow(c, x, y, r, "rgba(255,205,226,.6)");
    c.restore();
  },
  bang(c, u) {
    const part = (a, b) => smooth((u - a) / (b - a));
    const shape = (path, y0, y1, x, w) => {
      path();
      c.fillStyle = gloss(c, y0, y1, [
        [0, "#ffb7a6"],
        [0.3, "#ffb39f"],
        [0.7, "#ff8a69"],
        [1, "#ff6a48"],
      ]);
      c.fill();
      edge(
        c,
        path,
        gloss(c, y0, y1, [
          [0, "#ff7a5c"],
          [0.35, "#ff4a30"],
          [1, "#ff1206"],
        ]),
        2.3,
      );
      c.save();
      path();
      c.clip();
      glow(c, x, y0 + w * 0.62, w * 0.62, "rgba(255,238,232,.95)");
      c.restore();
    };
    grown(c, part(0.165, 0.29), -3.4, 3.67, () =>
      shape(() => drop(c, -3.98, -4.13, 2.7, -3.42, 2.02, 1.65), -6.83, 3.67, -4, 4.6),
    );
    grown(c, part(0.45, 0.6), 2.78, 2.43, () => shape(() => drop(c, 3.45, -6.83, 2.9, 2.78, 0.63, 1.8), -9.73, 2.43, 3.5, 5));
    grown(c, part(0.05, 0.17), -2.87, 7.27, () => shape(() => circle(c, -2.87, 7.27, 2.15), 5.12, 9.42, -2.87, 2.6));
    grown(c, part(0.28, 0.46), 2.33, 5.87, () => shape(() => circle(c, 2.33, 5.87, 2.1), 3.77, 7.97, 2.33, 2.6));
  },
  haha(c) {
    for (const [y0, k, letters] of [
      [
        -9,
        1,
        [
          [-7, -6.6],
          [-1.95, 4.55],
        ],
      ],
      [
        1.6,
        0.745,
        [
          [-4.95, -4.62],
          [-1.2, 3.95],
        ],
      ],
    ]) {
      const top = y0 + 2.05 * k;
      const foot = y0 + 8.15 * k;
      const [[a], [b, m]] = letters;
      const h = [
        [4.1 * k, line(a, top + 0.2 * k, a + 0.42 * k, foot + 0.2 * k)],
        [4.1 * k, line(b, top, b + 0.2 * k, foot)],
        [2.5 * k, line(a, y0 + 5 * k, b, y0 + 5 * k)],
      ];
      const A = [
        [
          2.9 * k,
          (x) => {
            x.moveTo(m - 0.45 * k, y0 + 1.7 * k);
            x.lineTo(m - 2.15 * k, y0 + 5.6 * k);
          },
        ],
        [2.2 * k, line(m - 2.2 * k, y0 + 5.8 * k, m - 3 * k, y0 + 8.7 * k)],
        [
          3 * k,
          (x) => {
            x.moveTo(m + 0.45 * k, y0 + 1.7 * k);
            x.lineTo(m + 2.15 * k, y0 + 5.4 * k);
            x.lineTo(m + 2.95 * k, y0 + 8.2 * k);
          },
        ],
        [1.9 * k, line(m - 1.9 * k, y0 + 7 * k, m + 1.9 * k, y0 + 7 * k)],
      ];
      const tone = (t, u, v) =>
        gloss(c, y0, y0 + 10.2 * k, [
          [0, t],
          [0.55, u],
          [1, v],
        ]);
      for (const g of [h, A])
        puff(c, g, [
          [0, tone("#1ba9f4", "#0ba7fb", "#07a0ff")],
          [0.9 * k, tone("#62c9fc", "#22bdfd", "#00b8ff")],
          [1.7 * k, tone("#b9e3ff", "#58d0fe", "#00c5ff")],
          [2.6 * k, tone("#cbeaff", "#74d9fe", "#06caff")],
        ]);
    }
  },
  what(c) {
    const hook = [
      [
        3.75,
        (x) => {
          x.moveTo(-3, -4.35);
          x.bezierCurveTo(-2.95, -8.5, 3.65, -8.75, 3.35, -4.6);
          x.bezierCurveTo(3.15, -2.1, -0.25, -1.75, -0.2, 1.3);
        },
      ],
    ];
    const dot = [[4.1, line(-0.37, 6.6, -0.36, 6.6)]];
    const tone = (y0, y1, ...v) =>
      gloss(
        c,
        y0,
        y1,
        v.map((x, i) => [i / (v.length - 1), x]),
      );
    for (const [g, y0, y1] of [
      [hook, -9.1, 3.2],
      [dot, 4.5, 8.7],
    ])
      puff(c, g, [
        [0, tone(y0, y1, "#b07ce8", "#8a62ee", "#7452e8")],
        [0.8, tone(y0, y1, "#d3b0f4", "#a183f5", "#8d74f2")],
        [1.6, tone(y0, y1, "#e9d2fd", "#bb9efb", "#a48dfa")],
        [2.5, tone(y0, y1, "#f1dfff", "#c5abfc", "#ae99fb")],
      ]);
  },
};

/** The reaction bubble at the top corner of a message that ends at x (left edge for blue, right edge for gray). */
function drawTap(c, kind, x, y, dir, th, k, u) {
  if (k <= 0) return;
  c.save();
  c.translate(x + 3 * dir, y - 10.25);
  c.scale(k, k);
  c.fillStyle = th.bg;
  circle(c, 0, 0, 17.95);
  c.fill();
  c.fillStyle = th.gray;
  circle(c, 0, 0, 17.03);
  c.fill();
  circle(c, -11.1 * dir, 15.2, 5);
  c.fill();
  circle(c, -17.5 * dir, 23.4, 2.55);
  c.fill();
  c.translate(0, 0.3);
  c.scale(clamp(0.4 + 0.6 * k), clamp(0.4 + 0.6 * k));
  drawSign(c, kind, u);
  c.restore();
}
/**
 * What stands in the bubble of a reaction: one of the six, or any emoji. Each is made of many soft strokes, so at rest it
 * is drawn once for its size and its place between two pixels, and that small picture is used from then on.
 */
function drawSign(c, kind, u = 9) {
  const m = c.getTransform();
  const k = Math.round(m.a * 1000) / 1000; /* a spring never quite ends */
  const part = (v) => Math.round((v - Math.floor(v)) * 8) / 8;
  if (u < 0.62 || m.b || m.c || m.a !== m.d || k > 9) return paintSign(c, kind, u);
  const dx = part(m.e);
  const dy = part(m.f);
  const key = [kind, k, dx, dy].join(" ");
  const half = Math.ceil(14 * k) + 1;
  const n = 2 * half;
  let at = kept.get(key);
  if (!at) {
    // all on one sheet: WebKit draws a canvas smaller than 256 x 257 in another way, and that shows as a small jump
    if (!page) {
      page = document.createElement("canvas").getContext("2d");
      page.canvas.width = page.canvas.height = SHEET;
    }
    if (free[0] + n > SHEET) free = [0, free[1] + free[2], 0];
    if (free[1] + n > SHEET) {
      kept.clear();
      page.clearRect(0, 0, SHEET, SHEET);
      free = [0, 0, 0];
    }
    kept.set(key, (at = [free[0], free[1]]));
    free = [free[0] + n, free[1], Math.max(free[2], n)];
    page.save();
    page.beginPath();
    page.rect(...at, n, n);
    page.clip();
    page.translate(at[0] + half + dx, at[1] + half + dy);
    page.scale(k, k);
    paintSign(page, kind, u);
    page.restore();
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(page.canvas, ...at, n, n, Math.floor(m.e) - half, Math.floor(m.f) - half, n, n);
  c.setTransform(m);
}
const kept = new Map();
const SHEET = 1024;
let page = null;
let free = [0, 0, 0]; // free: where the next one goes, and the height of its line
function paintSign(c, kind, u) {
  if (GLYPH[kind]) {
    GLYPH[kind](c, u);
    return;
  }
  if (!signs.has(kind)) signs.set(kind, emojiArt(kind));
  const {
    raw,
    box: [x0, y0, x1, y1],
  } = signs.get(kind);
  const k = 21 / Math.max(x1 - x0, y1 - y0);
  if (x1 <= x0) return;
  c.imageSmoothingQuality = "high";
  c.drawImage(raw, x0, y0, x1 - x0, y1 - y0, ((x0 - x1) / 2) * k, ((y0 - y1) / 2) * k, (x1 - x0) * k, (y1 - y0) * k);
}
const signs = new Map();

/**
 * An emoji in Apple's own drawing, cut out of a picture 960 pixels wide, and the box that it fills there. The width a
 * browser gives for an emoji made of several signs is often wrong, so the box is found in the picture: roughly in a small
 * one first, because reading all of the large one takes a slow Mac longer than a frame. px: the same without the faint
 * edge.
 */
function emojiArt(emoji) {
  const n = 960;
  const draw = (k) => {
    const cv = document.createElement("canvas");
    const c = cv.getContext("2d", { willReadFrequently: k < 1 });
    cv.width = cv.height = n * k;
    c.font = `${340 * k}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
    c.textBaseline = "middle";
    c.fillText(emoji, 100 * k, (n * k) / 2);
    return c;
  };
  const find = (c, x, y, w, h, least) => {
    const px = c.getImageData(x, y, w, h);
    const at = [w, h, 0, 0];
    for (let j = 0, i = 3; j < h; j++)
      for (let k = 0; k < w; k++, i += 4)
        if (px.data[i] < least) px.data[i] = 0;
        else {
          if (k < at[0]) at[0] = k;
          if (j < at[1]) at[1] = j;
          if (k > at[2]) at[2] = k;
          if (j > at[3]) at[3] = j;
        }
    return { px, at };
  }; // a trace of color would get an edge of its own
  const [a, b, d, e] = find(draw(0.1), 0, 0, 96, 96, 20).at;
  const x = Math.max(0, a * 10 - 20);
  const y = Math.max(0, b * 10 - 20);
  const w = Math.min(n, d * 10 + 30) - x;
  const h = Math.min(n, e * 10 + 30) - y;
  if (d < a) return { raw: null, box: [0, 0, 0, 0] };
  const all = draw(1);
  const { px, at } = find(all, x, y, w, h, 128);
  const raw = document.createElement("canvas");
  raw.width = w;
  raw.height = h;
  raw.getContext("2d").drawImage(all.canvas, -x, -y);
  return { raw, px, box: at };
}
/**
 * An emoji as the sticker Messages makes of it: Apple's own drawing with a white edge. For the sample, which has no
 * pictures, and the card.
 */
function cutOut(emoji) {
  const n = 480;
  const make = (k = n) => {
    const m = document.createElement("canvas");
    m.width = m.height = k;
    return m;
  };
  const { raw, px, box } = emojiArt(emoji);
  if (!raw) return make(1); // this Mac has no picture of it
  const solid = Object.assign(document.createElement("canvas"), { width: px.width, height: px.height });
  solid.getContext("2d").putImageData(px, 0, 0);
  const dx = n / 2 - (box[0] + box[2]) / 2;
  const dy = n / 2 - (box[1] + box[3]) / 2;
  const out = make();
  const x = out.getContext("2d");
  for (let i = 0; i < 48; i++) x.drawImage(solid, dx + Math.cos((i * Math.PI) / 24) * 15, dy + Math.sin((i * Math.PI) / 24) * 15);
  x.globalCompositeOperation = "source-in";
  x.fillStyle = "#fff";
  x.fillRect(0, 0, n, n);
  const done = make();
  const d = done.getContext("2d");
  d.shadowColor = "rgba(0,0,0,.3)";
  d.shadowBlur = 16;
  d.shadowOffsetY = 5;
  d.drawImage(out, 0, 0);
  d.shadowColor = "transparent";
  d.drawImage(raw, dx, dy);
  return done;
}

// ---------- invisible ink ----------
/** Shimmering dots over w points of text. letters: where the ink may land, when the text is going to be revealed anyway.
 *  Without it the dots fill the space evenly: what sharing hides must not show through in the shape of the ink. */
function drawInk(c, x, y, w, color, t, alpha, seed, letters = null) {
  const n = Math.round(w * 2.1);
  const [r, g, b] = color;
  for (let i = 0; i < n; i++) {
    const k = seed * 991 + i;
    const life = 0.7 + noise(k) * 0.9;
    const at = t / life + noise(k + 0.31) * 7;
    const turn = Math.floor(at);
    const f = at - turn;
    const a = Math.min(1, 2 * Math.sin(Math.PI * f)) * Math.min(1, 0.25 + 0.95 * noise(k + 0.77)) * alpha;
    if (a < 0.04) continue;
    const spot = letters?.[Math.floor(noise(k + turn * 3.7) * letters.length)] ?? [
      noise(k + turn * 3.7) * w,
      2.5 + noise(k + turn * 5.1) * 13,
    ];
    const drift = (z) => (noise(k + turn * z) - 0.5) * (1.4 + 2.4 * f);
    c.fillStyle = `rgba(${r},${g},${b},${a})`;
    circle(c, x + spot[0] + drift(1.3), y + spot[1] + drift(2.9), 0.46 + noise(k + 0.5) * 0.16);
    c.fill();
  }
}
/** Points on the letters of one line, for the ink that is wiped off again. */
function letterSpots(line) {
  const k = 2;
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(line.w * k) + 2;
  cv.height = 24 * k;
  const x = cv.getContext("2d", { willReadFrequently: true });
  const out = [];
  x.scale(k, k);
  x.textBaseline = "alphabetic";
  drawLines(x, [line], 0, 0, "#000", {}, 0);
  const d = x.getImageData(0, 0, cv.width, cv.height).data;
  for (let i = 3; i < d.length; i += 4)
    if (d[i] > 140) out.push([((i >> 2) % cv.width) / k, Math.floor((i >> 2) / cv.width) / k]);
  return out.length ? out : null;
}

function drawLines(c, lines, x, y, color, o, seed) {
  for (let i = 0; i < lines.length; i++) {
    for (const r of lines[i].runs) {
      if (veiled(r, o.hide)) {
        drawInk(
          c,
          x + r.x,
          y + i * LINE,
          r.w,
          color === "#ffffff" ? [255, 255, 255] : [0, 0, 0],
          o.wall,
          0.95,
          seed + i * 7 + r.x,
        );
        continue;
      }
      c.font = F(r.b ? SEMI : REG, 17);
      c.fillStyle = color;
      c.fillText(r.s, x + r.x, y + BASE - 10 + i * LINE);
    }
  }
}

// ---------- chrome ----------
/** Placement of the fixed parts for a frame of this size. */
export function geometry({ w = 402, h = 874, top = 62, bottom = 28, status = true } = {}) {
  const field = h - bottom - 40.33;
  return {
    w,
    h,
    top,
    bottom,
    status,
    nav: top + 95.3,
    start: top + 108.67,
    field,
    end: field - 16.67,
    plus: 48,
    fieldX: 80,
    fieldW: w - 108,
  };
}

function glassShape(c, x, y, w, h, d = 0) {
  if (w === h) {
    circle(c, x + w / 2, y + h / 2, w / 2 - d);
    return;
  }
  c.save();
  c.translate(x + d, y + d);
  bubblePath(c, w - 2 * d, h - 2 * d, null, Math.min(h, 40.33) / 2 - d);
  c.restore();
}
/** What shows through a glass control: a soft copy of the messages under it, their haze, and the glass's own tone. */
function glassBody(c, [x, y, w, h], dark, soft) {
  c.save();
  glassShape(c, x, y, w, h);
  if (!soft) {
    c.fillStyle = dark ? "rgba(33,33,33,.96)" : "rgba(253,253,253,.92)";
    c.fill();
    c.restore();
    return;
  }
  const [near, haze, tone] = dark
    ? w === h
      ? [0.26, 0.47, 31]
      : [0.4, 0.5, 31]
    : w === h
      ? [0.08, 0.2, 179]
      : [0.31, 0.13, 139];
  c.clip();
  c.fillStyle = "#000";
  c.fillRect(x, y, w, h);
  c.globalCompositeOperation = "lighter";
  c.globalAlpha = near;
  c.drawImage(soft.mid, 0, soft.top, soft.w, soft.h);
  c.globalAlpha = haze;
  c.drawImage(soft.haze, 0, -LEAD, soft.w, DEEP);
  c.globalAlpha = 1;
  c.fillStyle = `rgb(${tone},${tone},${tone})`;
  c.fillRect(x, y, w, h);
  c.restore();
}
/** Shadow, shading and rim of a glass control, drawn on the cached layer over glassBody. */
function glass(c, x, y, w, h, dark) {
  c.save();
  if (!dark)
    for (let i = 10; i > 0; i--) {
      c.save();
      c.translate(0, 2 + i * 0.55);
      c.fillStyle = "rgba(0,0,0,.0016)";
      glassShape(c, x, y, w, h, -i * 0.55);
      c.fill();
      c.restore();
    }
  c.globalCompositeOperation = "destination-out";
  glassShape(c, x, y, w, h);
  c.fill();
  c.globalCompositeOperation = "source-over"; // the shadow falls outside only
  glassShape(c, x, y, w, h);
  c.save();
  c.clip();
  if (dark) {
    c.fillStyle = gloss(c, y, y + h, [
      [0, "rgba(255,255,255,.27)"],
      [0.45 / h, "rgba(255,255,255,.16)"],
      [1.3 / h, "rgba(255,255,255,.045)"],
      [6 / h, "rgba(255,255,255,0)"],
      [1 - 6 / h, "rgba(255,255,255,0)"],
      [1 - 1.4 / h, "rgba(255,255,255,.035)"],
      [1 - 0.45 / h, "rgba(255,255,255,.14)"],
      [1, "rgba(255,255,255,.2)"],
    ]);
    c.fillRect(x, y, w, h);
    glassShape(c, x, y, w, h, 0.25);
    c.strokeStyle = "rgba(255,255,255,.1)";
    c.lineWidth = 0.5;
    c.stroke();
  } else {
    if (w !== h)
      c.fillStyle = gloss(c, y, y + h, [
        [0, "rgba(0,0,0,0)"],
        [0.2, "rgba(0,0,0,.016)"],
        [0.32, "rgba(0,0,0,.016)"],
        [0.5, "rgba(0,0,0,0)"],
        [1, "rgba(0,0,0,0)"],
      ]);
    if (w !== h) c.fillRect(x, y, w, h);
    if (w === h) {
      const g = c.createRadialGradient(x + w / 2, y + h * 0.66, w * 0.16, x + w / 2, y + h * 0.66, w * 0.62);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,.02)");
      c.fillStyle = g;
    } else {
      const e = Math.min(16, w / 2);
      const g = c.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, "rgba(0,0,0,.016)");
      g.addColorStop(e / w, "rgba(0,0,0,0)");
      g.addColorStop(1 - e / w, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,.016)");
      c.fillStyle = g;
    }
    c.fillRect(x, y, w, h);
    // Light catches the inside of the rim at the top right and the bottom left.
    const r = h / 2;
    const shine = c.createLinearGradient(x + w - r * 0.3, y + r * 0.3, x + r * 0.3, y + h - r * 0.3);
    shine.addColorStop(0, "rgba(255,255,255,.95)");
    shine.addColorStop(0.16, "rgba(255,255,255,.35)");
    shine.addColorStop(0.32, "rgba(255,255,255,0)");
    shine.addColorStop(0.68, "rgba(255,255,255,0)");
    shine.addColorStop(0.84, "rgba(255,255,255,.35)");
    shine.addColorStop(1, "rgba(255,255,255,.95)");
    glassShape(c, x, y, w, h, 0.45);
    c.strokeStyle = shine;
    c.lineWidth = 0.9;
    c.stroke();
  }
  c.restore();
  if (!dark) {
    const e = Math.min(20, w / 2);
    const g = c.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, "rgba(0,0,0,.34)");
    g.addColorStop(e / w, "rgba(0,0,0,.13)");
    g.addColorStop(1 - e / w, "rgba(0,0,0,.13)");
    g.addColorStop(1, "rgba(0,0,0,.36)");
    glassShape(c, x, y, w, h, -0.33);
    c.strokeStyle = g;
    c.lineWidth = 0.42;
    c.stroke();
  }
  c.restore();
}

/** Just the status bar, for screens that are not a thread. */
export function statusBar(canvas, dark, time, scale) {
  const c = makeCanvas(402, 62, scale, canvas);
  drawStatus(c, { w: 402, top: 62 }, THEMES[dark ? "dark" : "light"], time);
}

function drawStatus(c, g, th, time) {
  const y = g.top - 62;
  c.fillStyle = c.strokeStyle = th.ink;
  c.font = F(SEMI, 17);
  c.textAlign = "center";
  c.fillText(time, 73.1, y + 38.63);
  c.textAlign = "left";
  const r = g.w - 402;
  [
    [288, 6.33],
    [293.33, 8.38],
    [298.67, 10.67],
    [304, 13],
  ].forEach(([x, h]) => {
    c.beginPath();
    c.roundRect(r + x, y + 38.67 - h, 3.33, h, 1.3);
    c.fill();
  });
  const m = r + 322.88;
  const half = 0.705;
  c.lineCap = "round";
  c.lineWidth = 2.6;
  for (const [cy, rad] of [
    [39.2, 12.2],
    [38.8, 7.1],
  ]) {
    c.beginPath();
    c.arc(m, y + cy, rad, -Math.PI / 2 - half, -Math.PI / 2 + half);
    c.stroke();
  }
  c.lineJoin = "round";
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(m - 2.2, y + 36.45);
  c.quadraticCurveTo(m, y + 34.5, m + 2.2, y + 36.45);
  c.lineTo(m + 0.15, y + 38.55);
  c.lineTo(m - 0.15, y + 38.55);
  c.closePath();
  c.fill();
  c.stroke();
  c.beginPath();
  c.roundRect(r + 339, y + 26.33, 25, 13, 4.3);
  c.fill();
  c.beginPath();
  c.moveTo(r + 364.67, y + 30.3);
  c.bezierCurveTo(r + 367.33, y + 31.3, r + 367.33, y + 34.3, r + 364.67, y + 35.33);
  c.closePath();
  c.fill();
}

/** The bar at the bottom of the phone. The light on it falls off at its right end. */
function drawHome(c, g, dark) {
  const x = g.w / 2 - 72;
  const y = g.h - 13;
  c.beginPath();
  c.roundRect(x, y, 144, 5, 2.5);
  c.fillStyle = gloss(
    c,
    y,
    y + 5,
    dark
      ? [
          [0, "#343434"],
          [1, "#272727"],
        ]
      : [
          [0, "#525252"],
          [1, "#7b7b7b"],
        ],
  );
  c.fill();
  const f = c.createLinearGradient(x + 118, 0, x + 144, 0);
  const tone = dark ? "0,0,0" : "255,255,255";
  f.addColorStop(0, `rgba(${tone},0)`);
  f.addColorStop(1, `rgba(${tone},.5)`);
  c.fillStyle = f;
  c.fill();
}

const chevron = (c, pts, lw, color) => {
  c.strokeStyle = color;
  c.lineWidth = lw;
  c.lineCap = c.lineJoin = "round";
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
};

const pillWidth = (name) => measure(name, F(BOLD, 17)) + 34.5;
/** The glass controls: [x, y, width, height] of the back button, the name, the plus and the field. */
const controls = (g, o) => {
  const w = pillWidth(o.name);
  const top =
    o.header === false ? [] : [...(o.back === false ? [] : [[16, g.top, 44, 44]]), [g.w / 2 - w / 2, g.top + 55, w, 32.3]];
  return {
    top,
    bottom: [
      [28, g.field + 0.33, 40, 40],
      [g.fieldX, g.field - (o.lift ?? 0), g.fieldW, 40.33 + (o.lift ?? 0)],
    ],
  };
};

function drawHeader(c, g, th, dark, o) {
  const cx = g.w / 2;
  const y = g.top;
  if (o.status !== false && g.status) drawStatus(c, g, th, o.time);
  if (o.back !== false) {
    glass(c, 16, y, 44, 44, dark);
    chevron(
      c,
      [
        [40.6, y + 14],
        [32.3, y + 22.2],
        [40.6, y + 30.4],
      ],
      2.5,
      dark ? "#fff" : "#0c0c0c",
    );
  }
  const pw = pillWidth(o.name);
  const px = cx - pw / 2;
  glass(c, px, y + 55, pw, 32.3, dark);
  if (!dark)
    for (let i = 7; i > 0; i--) {
      circle(c, cx, y + 31.4, 30 + i * 0.5);
      c.fillStyle = "rgba(0,0,0,.008)";
      c.fill();
    }
  circle(c, cx, y + 30, 30);
  const im = o.me?.photo;
  const said = o.me?.initials || ":)";
  if (im) {
    const k = 60 / Math.min(im.naturalWidth, im.naturalHeight);
    const w = im.naturalWidth * k;
    const h = im.naturalHeight * k;
    c.save();
    c.clip();
    c.imageSmoothingQuality = "high";
    c.drawImage(im, cx - w / 2, y - (h - 60) * 0.32, w, h);
    c.restore();
  } else {
    // Without a photo the initials, as Messages has them. Without a name the logo: the blue of a sent text with a typed
    // smiley. src/avatar.png is the same.
    c.fillStyle = gloss(
      c,
      y,
      y + 60,
      o.me?.initials
        ? dark
          ? [
              [0, "#565268"],
              [1, "#312749"],
            ]
          : [
              [0, "#a7c1e1"],
              [1, "#7580b9"],
            ]
        : [
            [0, rgb(THEMES.dark.blue[0])],
            [1, rgb(THEMES.dark.blue[4])],
          ],
    );
    c.fill();
    c.fillStyle = "#fff";
    c.font = o.me?.initials ? F(SEMI, 25, ROUND) : F(SEMI, 27.5);
    const m = c.measureText(said);
    c.fillText(
      said,
      cx - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2,
      y + 30 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
    );
  }
  c.fillStyle = th.ink;
  c.font = F(BOLD, 17);
  c.fillText(o.name, px + 13.1, y + 77.05);
  const x = px + pw - 15.6;
  chevron(
    c,
    [
      [x + 1.3, y + 66.7],
      [x + 3.3, y + 71.35],
      [x + 1.3, y + 76],
    ],
    2.6,
    th.chev,
  );
}

function drawInput(c, g, dark, lift = 0) {
  glass(c, 28, g.field + 0.33, 40, 40, dark);
  chevron(
    c,
    [
      [41.3, g.field + 20],
      [54.7, g.field + 20],
    ],
    1.9,
    dark ? "#fff" : "#000",
  );
  chevron(
    c,
    [
      [48, g.field + 13.3],
      [48, g.field + 26.7],
    ],
    1.9,
    dark ? "#fff" : "#000",
  );
  glass(c, g.fieldX, g.field - lift, g.fieldW, 40.33 + lift, dark);
}

// ---------- bubbles under the header ----------
// Fitted to 3x stills of the same messages in the real app, every 12 pt down from the top of the screen: how much of the
// message is left, how much of a 28 pt wide blur of it lies over that, and how soft the message is (blur in pt).
const LEAD = 80;
const ZONE = 144;
const DEEP = LEAD + 160;
const STEP = 12;
// points above the screen that still color the haze; height of the effect; height of the copies; distance of the samples;
// a quarter of how far the thread may move until the copies are made again (a multiple of 8, the size of the coarsest
// pixel)
const ROOM = 32;
const EDGE = {
  light: {
    near: [0.165, 0.204, 0.218, 0.24, 0.285, 0.316, 0.442, 0.566, 0.685, 0.74, 0.862, 0.95, 1],
    haze: [0.28, 0.262, 0.288, 0.308, 0.314, 0.324, 0.281, 0.205, 0.144, 0.15, 0.064, 0.03, 0],
  },
  dark: {
    near: [0.175, 0.212, 0.236, 0.265, 0.323, 0.356, 0.454, 0.593, 0.706, 0.77, 0.84, 0.94, 1],
    haze: [0.2, 0.172, 0.182, 0.2, 0.198, 0.214, 0.195, 0.123, 0.087, 0.09, 0.06, 0.02, 0],
  },
  blur: [3.5, 3.7, 3.3, 2.9, 2.6, 2.2, 1.9, 1.8, 1.6, 1, 0.8, 0.4, 0],
};
const LEVELS = [0, 0.42, 2.7, 13.8]; // variance of the four copies the blur is mixed from: sharp, 1 px per pt, and two soft ones
/** For each sample: the alpha to draw every layer with, so that together they give the weights above. */
const LAYERS = Object.fromEntries(
  ["light", "dark"].map((mode) => [
    mode,
    EDGE.blur.map((sd, i) => {
      const near = EDGE[mode].near[i];
      const haze = EDGE[mode].haze[i];
      const v = clamp(sd * sd, 0, LEVELS[3]);
      const k = v > LEVELS[2] ? 2 : v > LEVELS[1] ? 1 : 0;
      const up = (v - LEVELS[k]) / (LEVELS[k + 1] - LEVELS[k]);
      const w = [0, 0, 0, 0];
      w[k] = near * (1 - up);
      w[k + 1] = near * up;
      const under = (n) => w.slice(0, n + 1).reduce((a, b) => a + b, 0);
      return {
        near: w[1] / (under(1) || 1),
        mid: w[2] / (under(2) || 1),
        far: w[3] / (under(3) || 1),
        haze: haze / (haze + near),
        veil: 1 - near - haze,
      };
    }),
  ]),
);

/**
 * Blur a canvas into another of the same size by weighted averages: Safari's canvas has no blur filter. quick: half the
 * passes, for what moves. A pass between two pixels takes both of them at once.
 */
export function soften(from, via, to, sd, quick = false) {
  const g = (i) => Math.exp((-i * i) / (2 * sd * sd));
  const end = Math.ceil(sd * 2.6);
  const taps = [[0, 1]];
  for (let i = 1; i <= end; i += quick ? 2 : 1) {
    const w = g(i) + (quick && i < end ? g(i + 1) : 0);
    taps.push([i + (quick && i < end ? g(i + 1) / w : 0), w]);
  }
  for (const [a, b, dx, dy] of [
    [from, via, 1, 0],
    [via, to, 0, 1],
  ]) {
    const c = b.getContext("2d");
    let sum = 0;
    if (quick) c.imageSmoothingQuality = "low";
    for (const [i, k] of taps)
      for (const d of i ? [i, -i] : [0]) {
        sum += k;
        c.globalAlpha = k / sum;
        c.drawImage(a, d * dx, d * dy);
      }
    c.globalAlpha = 1;
  }
}

// ---------- answers that are not a text ----------
const CONTACT = { w: 230, h: 58.67, photo: 38, at: 163.33, room: 139.33 }; // read from Messages itself, see the spec
// for VoiceOver
const NAMES = { heart: "a heart", like: "a thumbs up", dislike: "a thumbs down", haha: "haha", bang: "!!", what: "?" };
const SIGN = 30;
const SIGNS = 37; // a reaction in a list: its size, and from one to the next
/** One line of text as wrap() gives it. */
const oneLine = (s, font, more = {}) => {
  const w = measure(s, font);
  return { runs: [{ s, x: 0, w, ...more }], w };
};
/** A shared contact: { face: { id, name, label }, photo }. A name that is too long loses its end. */
function contactRow({ face, photo }) {
  const text = String(face.name || face.label || "").trim();
  const font = F(SEMI, 14);
  let s = text;
  while (measure(s, font) > CONTACT.room && [...s].length > 1) s = `${[...s.replace(/…$/, "")].slice(0, -1).join("").trimEnd()}…`;
  const line = oneLine(s, font, { b: true, hide: "name" });
  return { face, photo, text, body: { lines: [line], w: line.w, h: LINE }, w: CONTACT.w, h: CONTACT.h };
}
/** Up to five reactions, each with its number: { taps: [{ kind, n }] }. */
function tapsRow({ taps }) {
  const list = taps.slice(0, 5);
  const lines = list.map(({ n }) => oneLine(Number(n).toLocaleString("en-US"), F(REG, 17)));
  const w = Math.max(...lines.map((l) => l.w));
  const all = SIGN + (list.length - 1) * SIGNS;
  return {
    taps: list,
    text: list.map(({ kind }, i) => `${lines[i].runs[0].s} ${NAMES[kind] ?? kind}`).join(", "),
    body: { lines, w, h: LINE },
    w: Math.ceil(11 + SIGN + 10 + w + 18),
    h: Math.max(CONTACT.h, all + 22),
  };
}
const initials = (name) => {
  const w = name.split(/\s+/).filter((x) => /^\p{L}/u.test(x));
  return [w[0], w.length > 1 ? w.at(-1) : ""]
    .map((x) => [...(x ?? "")][0] ?? "")
    .join("")
    .toUpperCase();
};
/**
 * The round photo of a contact; without one the initials, as Messages has them; without a name, or when names are hidden,
 * a head.
 */
function portrait(c, im, said, cx, cy, r, dark) {
  const iw = im?.naturalWidth || im?.width;
  const ih = im?.naturalHeight || im?.height;
  const y = cy - r;
  c.save();
  circle(c, cx, cy, r);
  c.clip();
  if (iw) {
    const k = (2 * r) / Math.min(iw, ih);
    c.imageSmoothingQuality = "high";
    c.drawImage(im, cx - (iw * k) / 2, y - (ih * k - 2 * r) * 0.32, iw * k, ih * k);
  } else {
    c.fillStyle = gloss(
      c,
      y,
      y + 2 * r,
      said
        ? dark
          ? [
              [0, "#565268"],
              [1, "#312749"],
            ]
          : [
              [0, "#a7c1e1"],
              [1, "#7580b9"],
            ]
        : dark
          ? [
              [0, "#6f727b"],
              [1, "#4b4d55"],
            ]
          : [
              [0, "#a8adb9"],
              [1, "#878b96"],
            ],
    );
    c.fillRect(cx - r, y, 2 * r, 2 * r);
    c.fillStyle = "#fff";
    if (said) {
      c.font = F(SEMI, r * 0.83, ROUND);
      const m = c.measureText(said);
      c.fillText(
        said,
        cx - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2,
        cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
      );
    } else {
      circle(c, cx, cy - r * 0.2, r * 0.37);
      c.fill();
      c.beginPath();
      c.ellipse(cx, cy + r * 0.93, r * 0.68, r * 0.6, 0, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();
}
function drawContact(c, r, th, o) {
  const hidden = o.hide?.name;
  const [{ s, w }] = r.body.lines[0].runs;
  const dark = th.ink === "#ffffff";
  const mid = r.h / 2;
  r.shown = r.photo?.() ?? null; // shown: the player draws again when the photo has come
  if (hidden) drawInk(c, PAD, mid - 10, w, dark ? [255, 255, 255] : [0, 0, 0], o.wall, 0.95, r.t0 * 13);
  else {
    c.font = F(SEMI, 14);
    c.fillStyle = th.ink;
    c.fillText(s, PAD, mid + 5);
  }
  portrait(
    c,
    hidden ? null : r.shown,
    hidden ? "" : initials(r.text),
    CONTACT.at + CONTACT.photo / 2,
    mid,
    CONTACT.photo / 2,
    dark,
  );
  chevron(
    c,
    [
      [209.6, mid - 4.75],
      [214.35, mid],
      [209.6, mid + 4.75],
    ],
    1.5,
    "#8e8e93",
  );
}
function drawTaps(c, r, th) {
  r.taps.forEach(({ kind }, i) => {
    const y = r.h / 2 + (i - (r.taps.length - 1) / 2) * SIGNS;
    const x = 11 + SIGN / 2;
    c.fillStyle = th.ink === "#ffffff" ? "#3f3f44" : th.bg;
    circle(c, x, y, SIGN / 2);
    c.fill();
    c.save();
    c.translate(x, y + 0.3);
    c.scale(SIGN / 34, SIGN / 34);
    drawSign(c, kind);
    c.restore();
    c.font = F(REG, 17);
    c.fillStyle = th.ink;
    c.fillText(r.body.lines[i].runs[0].s, x + SIGN / 2 + 10, y + 6.1);
  });
}

// ---------- the thread ----------
const READ = 0.003; // the pause after an answer, per character. It is short: people read while the next one is typed
const EYE = 1 / 21; // seconds to read one character
// How long somebody types, in seconds as the app shows them: [least, most, per character]. An answer to a question takes
// longer than the next one.
const DOTS = { asked: [1, 2.4, 0.01], more: [0.8, 1.6, 0.005] };
const APP = 0.85; // APP: the pace of the app. A video with a faster one has shorter dots.
const AGAIN = 0.85; // "Replay" under the card fades in when the card has landed
// seconds until each has come to rest
const LAND = { msg: 0.62, sticker: 0.85, card: 0.75, receipt: 0.36, replay: 0.36, stamp: 0.5, service: 0.5, again: AGAIN + 0.3 };

/**
 * script: [{ id, items: [...] }]. Items:
 * { service: ["imsg wrapped", "Only on this Mac"] }, { stamp: ["Today", " 6:37 PM"] }
 * { them: text, fx, back, think }, { me: text, fx, tap, typed }, { ghost: seconds }
 * { me: text, ask: true }: the question that a click sends, the first item of its slide
 * { face: { id, name, label }, photo: () => image or null }: an answer that is a shared contact
 * { taps: [{ kind, n }] }: an answer that is up to five reactions with their numbers
 * { card: (dark) => image or null, fx }
 * tap: a kind of GLYPH or any emoji. tapAfter: the reaction is the answer. back: after this answer the friend puts that
 * reaction on the question. think: the seconds of the dots, set by hand.
 */
export class Thread {
  constructor(script, opts = {}) {
    this.o = { name: "imsg wrapped", me: null, time: "9:41", hint: "iMessage", pace: 1, dark: false, ...opts };
    this.g = geometry(this.o);
    this.script = script;
    this.compile();
  }

  resize(size) {
    Object.assign(this.o, size);
    this.g = geometry(this.o);
    this.compile();
    this.cache = null;
  }

  /** Change what is said. Slides that stay the same keep their times, so a running story can grow at the end. */
  rewrite(script) {
    this.script = script;
    this.compile();
  }

  compile() {
    const rows = (this.rows = []);
    const pace = this.o.pace;
    // the widest line Messages keeps is 252.5 pt on a 402 pt screen; it breaks one of 252.75
    const max = 0.6982 * this.g.w - 2 * PAD;
    let t = 0;
    let prev = null;
    let receipt = null;
    this.slides = [];
    for (const slide of this.script) {
      const s = { id: slide.id, t0: t, first: rows.length };
      let read = t;
      const opens = () => !rows.some((r) => r.kind === "msg"); // the very first text of the thread: nobody waits for it
      for (const it of slide.items) {
        if (it.service || it.stamp) {
          const kind = it.service ? "service" : "stamp";
          const gap = !prev ? 0 : prev === "service" ? 14.67 : 13.67;
          rows.push({ kind, text: it.service || it.stamp, lock: it.lock, gap, h: it.service ? 26.33 : SMALL, t0: t, slide: s });
          t += (opens() ? 0.06 : 0.45) * pace;
          prev = kind;
          continue;
        }
        if (it.sticker) {
          // a sticker sent on its own: the picture, without a bubble
          rows.push({
            kind: "sticker",
            gap: prev === "receipt" ? 6 : GAP_TURN,
            h: STICKER,
            w: STICKER,
            text: "a sticker",
            image: it.sticker.png ? this.picture(it.sticker.png) : null,
            emoji: it.sticker.emoji,
            from: "them",
            t0: t,
            slide: s,
          });
          if (receipt) receipt.t1 = t;
          receipt = null;
          t += 1 * pace;
          prev = "sticker";
          continue;
        }
        if (it.card) {
          // card(dark): the picture, or null while it is being drawn
          t += 0.62 * pace; // the line before it is read first: it stands alone for 0.9 seconds
          rows.push({
            kind: "card",
            from: "them",
            gap: GAP_TURN,
            w: SHOT[0],
            h: SHOT[1],
            card: it.card,
            fx: it.fx,
            text: "my year as a card",
            t0: t,
            slide: s,
          });
          t += slide.items.some((x) => x.again) ? 0 : 1 * pace;
          prev = "sticker"; // "Replay" takes its room together with the card, so the thread moves up once
          continue;
        }
        if (it.again) {
          rows.push({ kind: "again", gap: 14, h: 30, text: it.again, t0: t, slide: s });
          t += 0.4 * pace;
          prev = "sticker";
          continue;
        } // tells the story again
        const from = it.me != null ? "me" : "them";
        const soon = Math.min(1, pace / APP);
        // a new slide is a minute later, and Messages starts a new group then
        const group = prev === from && rows.at(-1).slide === s;
        const gap = prev === "stamp" || prev === "service" || !prev ? 7 : prev === "receipt" ? 6 : group ? GAP_SAME : GAP_TURN;
        if (it.ghost) {
          if (group && rows.at(-1).kind === "msg") rows.at(-1).tailEnd = t;
          rows.push({ kind: "ghost", from, gap, h: TYPING_H, t0: t, t1: t + it.ghost, slide: s });
          t += it.ghost + 0.6 * pace;
          continue;
        }
        if (rows.at(-1)?.kind === "receipt")
          // once "Delivered" moves on, the ordinary gap is left
          rows.at(-1).rest = (from === "me" && rows.at(-1).slide === s ? GAP_SAME : GAP_TURN) - 6;
        const said = it.me ?? it.them ?? "";
        // own: an answer that is not a text brings its own size
        const own = it.face ? contactRow(it) : it.taps ? tapsRow(it) : null;
        const body = own?.body ?? wrap(from === "them" ? whole(said, max) : said, 17, max);
        const text = own?.text ?? plain(said);
        const secret = spansOf(said).some((x) => veiled(x, this.o.hide));
        const bare = secret || own ? null : bareEmoji(text);
        const row = {
          kind: "msg",
          from,
          gap,
          body,
          text,
          w: Math.max(NARROW, Math.ceil((body.w + 2 * PAD) * 3 - 0.01) / 3),
          tx: Math.max(PAD, Math.ceil(((NARROW - body.w) / 2) * 3) / 3),
          h: body.h + 20.33,
          slide: s,
          fx: it.fx,
          sign: it.sign,
          tap: it.tap,
        };
        if (bare) Object.assign(row, { bare, h: bare.h, w: measure(bare.text, F(REG, bare.size)) + 2 * PAD });
        if (own) Object.assign(row, own);
        const above = group && rows.at(-1).kind === "msg" ? rows.at(-1) : null;
        if (from === "them") {
          row.type0 = t;
          const [least, most, each] = DOTS[rows.findLast((r) => r.from)?.from === "me" ? "asked" : "more"];
          t += opens() ? 0.22 * pace : (it.think ?? clamp(least + text.length * each, least, most) * (it.quick ? 0.5 : 1)) * soon;
          row.t0 = t;
          // the next dots wait until the effect is seen
          t += Math.max((it.quick ? 0.2 + text.length * 0.019 : 0.38 + text.length * READ) * pace, it.fx ? FX[it.fx].dur : 0);
        } else {
          if (it.typed !== false && (body.lines.length === 1 || it.ask)) {
            row.type0 = t;
            if (it.ask) {
              row.ask = true;
              row.field = wrap(it.me, 17, this.g.fieldW - 68);
            }
            t += it.ask
              ? clamp(0.25 + text.length * 0.02, 0.45, 1.1) * soon
              : (it.quick ? clamp(0.08 + text.length * 0.016, 0.12, 0.5) : clamp(0.12 + text.length * 0.05, 0.25, 0.95)) * pace;
            row.type1 = t;
            // a question stands in the field at type1, and a click sends it
            t += it.ask ? 0.12 * soon : (it.quick ? 0.1 : 0.22) * pace;
            // what is not typed begins to move this much before t0, and a click must not cut that when it opens a slide
          } else t += it.spam ? 0 : 0.05;
          row.t0 = t;
          t += (it.fx ? FX[it.fx].dur : it.spam ? 0.2 : it.quick ? 0.34 : 0.7) * (it.fx ? 1 : pace);
        }
        read = Math.max(read, row.t0) + text.length * EYE;
        // only the last bubble of a group keeps its tail, and typing counts
        if (above) above.tailEnd = from === "them" ? row.type0 : row.t0;
        rows.push(row);
        prev = from;
        if (from === "me" && it.receipt !== false) {
          // one "Delivered" at a time: the old one stays until the new text has arrived
          const t0 = Math.min(t, row.t0 + 0.75);
          if (receipt) receipt.t1 = t0;
          receipt = { kind: "receipt", text: "Delivered", gap: 6, h: SMALL, t0, t1: Infinity, slide: s };
          rows.push(receipt);
          if (it.fx && it.fx !== "ink") rows.push((row.replay = { kind: "replay", gap: 6, h: SMALL, t0: t, of: row, slide: s }));
          prev = "receipt";
        }
        const q = it.back && rows.find((r) => r.ask && r.slide === s);
        if (q) {
          q.tap = it.back;
          q.after = q.late = true;
          q.tapT = row.t0 + (it.fx ? FX[it.fx].dur : 0.6);
          t = Math.max(t, q.tapT + 0.8 * pace);
        }
        if (it.tap) {
          row.after = it.tapAfter;
          row.tapT = it.tapAfter ? Math.max(t, row.t0 + 1.4 * soon) : t + 0.25 * pace;
          t = row.tapT + (it.tapAfter ? 0.8 : 0.45) * pace;
        }
      }
      s.done = t; // everything has landed
      s.still = Math.max(
        t + (rows.slice(s.first).some((r) => r.kind === "msg") ? 0.25 : 0.5),
        ...rows
          .slice(s.first)
          .map((r) =>
            Math.max(
              r.fx ? r.t0 + FX[r.fx].all : 0,
              (r.tapT ?? -1) + 0.62,
              r.kind === "card" || r.kind === "again" ? r.t0 + LAND[r.kind] : 0,
            ),
          ),
      ); // and everything has come to rest
      // only the video goes on by itself. It rests shortly: people read on while the next one is typed
      t = Math.max(s.still, t + clamp(read - t + 0.4, 0.9, 1.8));
      s.t1 = t;
      s.last = rows.length - 1;
      this.slides.push(s);
    }
    this.end = t;
    // For a click, which never cuts anything: when a row begins to move, and when nothing of it moves any more.
    for (const r of rows) {
      r.begin = r.type0 ?? (r.kind in LAND && r.kind !== "receipt" && r.kind !== "replay" ? r.t0 - 0.05 : r.t0);
      r.ends = Math.max(
        r.kind === "ghost"
          ? r.t1 + 0.36
          : r.t0 + (r.fx ? FX[r.fx].all : r.from === "them" && r.type0 != null ? 0.32 : LAND[r.kind]),
        (r.tapT ?? -1) + 0.62,
      );
    }
  }

  /**
   * Does something of this row move at t? late: a reaction on the question that comes after the answer, and in between the
   * question stands still.
   */
  busy(r, t) {
    return r.begin <= t && t < r.ends && !(r.late && t >= r.t0 + LAND.msg && t < r.tapT);
  }

  picture(src) {
    const seen = (this.pictures ||= new Map());
    if (!seen.has(src)) {
      const img = new Image();
      img.src = src;
      img.done = img.decode().then(
        () => this.onload?.(),
        () => {},
      );
      seen.set(src, img);
    }
    return seen.get(src);
  }
  /** Resolves when every picture in the thread can be drawn. The photo of a contact gets half a second: many people have none. */
  get ready() {
    return Promise.all([...[...(this.pictures?.values() || [])].map((p) => p.done), this.faces()]);
  }
  async faces() {
    const there = () => this.o.hide?.name || this.rows.every((r) => !r.face || r.photo?.());
    for (const until = performance.now() + 500; performance.now() < until && !there(); )
      await new Promise((r) => setTimeout(r, 50));
  }

  /** Index of the slide playing at t. */
  slideAt(t) {
    let i = 0;
    while (i < this.slides.length - 1 && t >= this.slides[i + 1].t0) i++;
    return i;
  }

  /** Height a row takes at time t (rows grow in and out with a spring, which is what scrolls the thread). */
  extent(r, t, calm) {
    if (calm)
      return r.kind === "ghost" || t < r.t0
        ? 0
        : t >= (r.t1 ?? Infinity)
          ? (r.rest ?? 0)
          : r.gap + r.h + (t >= (r.tapT ?? Infinity) ? TAP_LIFT : 0);
    const full = r.gap + r.h + (r.tapT != null ? TAP_LIFT * settle(t - r.tapT) : 0);
    if (r.kind === "ghost") return (r.gap + r.h) * (roll(t - r.t0) - roll(t - r.t1));
    if (r.kind === "receipt" || r.kind === "replay")
      return full * nudge(t - r.t0) + (r.t1 < Infinity ? ((r.rest ?? 0) - full) * nudge(t - r.t1) : 0);
    if (r.from === "them" && r.type0 != null) {
      const a = r.gap + TYPING_H;
      return a * roll(t - r.type0) + (full + this.swell(r, t) - a) * roll(t - r.t0);
    }
    return (full + this.swell(r, t)) * settle(t - r.t0 + 0.05);
  }

  /**
   * How much higher the field is while a long question stands in it, in points. stands: the question in the field when
   * nothing moves.
   */
  lift(t, { calm = false, stands = null } = {}) {
    if (calm) return stands ? LINE * (stands.field.lines.length - 1) : 0;
    let up = 0;
    for (const r of this.rows) {
      if (!r.field || t < r.type0 || t > r.t0 + 0.4) continue;
      const size = (l) => l.runs.reduce((n, x) => n + x.s.length, 0);
      const all = r.field.lines.reduce((n, l) => n + size(l), 0);
      let read = 0;
      for (const l of r.field.lines.slice(0, -1)) {
        // where a line is full the next one begins, and the field makes room just before it. The field has grown when the
        // time stands still at type1
        read += size(l);
        const at = Math.min(r.type1 - 0.16, r.type0 + (read / all) * (r.type1 - r.type0) - 0.12);
        up += LINE * (smooth((t - at) / 0.16) - smooth((t - r.t0) / 0.24));
      }
    }
    return Math.max(0, up);
  }

  /** Room a bubble needs above it while an effect holds it larger than it is. */
  swell(r, t) {
    const u = r.fx === "loud" || r.fx === "gentle" ? this.fxTime(r, t) : -1;
    if (u <= 0) return 0;
    return r.h * Math.max(0, this.grown(r, u) - 1) * clamp(u * 8);
  }
  /** How large loud and gentle make a bubble, u seconds after the start: never wider than the screen. */
  grown(r, u) {
    const k = r.fx === "loud" ? loudScale(u) : gentleScale(u);
    const most = Math.max(1, (this.g.w - 2 * MARGIN) / r.w);
    return k > most ? most : k;
  }

  /** Positions of every visible row at t, in screen points. */
  layout(t, { shift = 0, calm = false, stands = null } = {}) {
    const g = this.g;
    const out = [];
    let y = 0;
    for (const r of this.rows) {
      if (t < (r.type0 ?? r.t0) - 0.1) break;
      const e = this.extent(r, t, calm);
      if (calm && !e) continue;
      const typing = r.kind === "ghost" || (r.from === "them" && t < r.t0);
      const at = typing
        ? 0
        : calm
          ? r.gap
          : (r.type0 != null && r.from === "them" ? r.gap : r.gap * clamp(e / (r.gap + r.h || 1))) + this.swell(r, t);
      if (e > 0.01 || r.kind === "msg") out.push({ r, y: y + at, e, typing });
      y += e;
    }
    const over = Math.max(0, g.start + y + this.lift(t, { calm, stands }) - g.end);
    const off = over - clamp(shift, 0, over);
    for (const p of out) {
      if (p.typing) p.y += off > 0.5 ? p.e - TYPING_H : p.r.gap;
      p.y += g.start - off;
    }
    return { rows: out, over, off };
  }
}

// ---------- effects ----------
const LOUD = [
  [0, 0],
  [0.06, 0.3],
  [0.13, 0.76],
  [0.18, 1.05],
  [0.25, 1.35],
  [0.3, 1.63],
  [0.37, 1.9],
  [0.41, 2],
  [0.47, 2.07],
  [0.54, 2.12],
  [0.6, 2.17],
  [0.78, 2.17],
  [0.83, 2.1],
  [0.9, 1.93],
  [0.94, 1.75],
  [1, 1.55],
  [1.07, 1.28],
  [1.13, 1.13],
  [1.18, 1.05],
  [1.25, 1],
];
const loudScale = (u) => (u <= 0 ? 1 : keys(LOUD, u));
// Gentle grows out of the field in 0.38 s, stays large for 0.7 s with small text, then sinks back over two seconds.
const GENTLE_S = [
  [0, 0.3],
  [0.035, 0.47],
  [0.068, 0.585],
  [0.1, 0.7],
  [0.137, 0.81],
  [0.17, 0.92],
  [0.2, 1.015],
  [0.232, 1.09],
  [0.267, 1.15],
  [0.3, 1.205],
  [0.333, 1.24],
  [0.383, 1.265],
  [1.08, 1.265],
  [1.24, 1.24],
  [1.44, 1.205],
  [1.62, 1.165],
  [1.82, 1.13],
  [1.98, 1.105],
  [2.15, 1.08],
  [2.33, 1.06],
  [2.6, 1.045],
  [2.88, 1.03],
  [3.2, 1.014],
  [3.4, 1],
];
const GENTLE_T = [
  [1.08, 0.64],
  [1.24, 0.685],
  [1.44, 0.74],
  [1.62, 0.8],
  [1.82, 0.87],
  [1.98, 0.915],
  [2.15, 0.95],
  [2.33, 0.97],
  [2.6, 0.99],
  [2.9, 1],
]; // size of the text
const gentleScale = (u) => (u <= 0 ? 1 : keys(GENTLE_S, u));
// How long each effect holds the thread before the next message, and until nothing of it moves any more, in seconds.
const AIR = new Set(["echo", "love", "confetti"]); // these fly over the thread, and the row that they come from stands still
export const FX = {
  loud: { dur: 1.4, all: 1.4 },
  gentle: { dur: 2.2, all: 3.4 },
  ink: { dur: 2.3, all: 2.3 },
  echo: { dur: 1.8, all: 2.7 },
  love: { dur: 1.9, all: 3 },
  confetti: { dur: 1.6, all: 3.4 },
};

// ---------- drawing ----------
Object.assign(Thread.prototype, {
  /**
   * Draw the frame at time t. c is scaled so 1 unit is 1 point. scale is device pixels per point. keep: c still shows the
   * last frame that was drawn on it here, so only the part that has changed is drawn again. The pixels are the same as
   * those of a whole frame.
   * air: takes what flies over the thread, to draw it on a canvas of its own, or null when nothing does. Then the thread
   * under it is not drawn again.
   */
  draw(c, t, o = {}) {
    const { g, o: opt } = this;
    const dark = opt.dark;
    const th = THEMES[dark ? "dark" : "light"];
    const view = { ...o, wall: o.wall ?? t };
    this.wall = o.wall ?? t; // runs on while the story waits, for replays and anything that shimmers
    const lay = this.layout(t, o);
    const lift = this.lift(t, o);
    this.onGrid(lay, t, o);
    const flying =
      o.calm || o.shift >= 24
        ? []
        : lay.rows.filter(({ r }) => AIR.has(r.fx) && this.fxTime(r, t) >= 0 && this.fxTime(r, t) < FX[r.fx].all);
    const part = this.changed(c, lay, t, view, lift, th, !o.air && flying.length > 0);
    this.last = { lay, t };
    o.air?.(flying.length ? (a) => this.drawScreenFx(a, flying, t, th, view) : null);
    if (!part) return;
    const [left, top, right, foot] = part;
    const shows = (y0, y1) => y0 < foot && y1 > top;
    c.save();
    const s = c.getTransform();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.beginPath();
    c.rect(left * s.a, top * s.d, (right - left) * s.a, (foot - top) * s.d);
    c.clip();
    c.setTransform(s);
    c.fillStyle = th.bg;
    c.fillRect(0, 0, g.w, g.h);
    c.textBaseline = "alphabetic";
    c.textAlign = "left";

    const late = [];
    for (const p of lay.rows) {
      if (!p.box || !shows(p.box[1], p.box[3])) continue; // a row far outside has none
      if (p.r.kind === "msg" && p.r.from === "me" && t - p.r.t0 < 0.6 && !o.calm) {
        late.push(p);
        continue;
      } // flying bubbles go on top
      this.drawRow(c, p.r, p.y, t, th, view);
    }
    this.chromeUnder(c, lay, t, th, view, lift, shows);
    for (const p of late) this.drawRow(c, p.r, p.y, t, th, view);
    this.chromeOver(c, t, th, view, lift, shows);
    const tip = g.field - lift - 15; // one small line that says what to do, where there is room for it
    if (o.tip && this.low(lay) < tip - 18) {
      c.globalAlpha = o.tip.a;
      c.textAlign = "center";
      c.font = F(REG, 13);
      c.fillStyle = th.sub;
      c.fillText(o.tip.text, g.fieldX + g.fieldW / 2, tip);
    }
    if (!o.air && flying.length) {
      c.globalAlpha = 1;
      c.textAlign = "left";
      this.drawScreenFx(c, flying, t, th, view);
    }
    c.restore();
  },
  zone() {
    return Math.max(DEEP - LEAD, ZONE + this.g.top - 62) + 1;
  }, // how far down the effect under the head reaches
  /**
   * Draws one row that has not come yet, out of sight. What a row needs for the first time, a font, an emoji, a photo,
   * would hold up the frame in which it comes. The rows are those of slide i and the next one. False: there is none left.
   */
  ahead(i, t) {
    const r = this.rows.find(
      (r) => !r.known && r.t0 > t && r.kind !== "ghost" && (r.slide === this.slides[i] || r.slide === this.slides[i + 1]),
    );
    if (!r) return false;
    const s = this.shown?.c.getTransform().a || 2;
    const c = this.side?.canvas.width === Math.round(this.g.w * s) ? this.side : (this.side = makeCanvas(this.g.w, 420, s));
    r.known = true;
    c.clearRect(0, 0, this.g.w, 420);
    c.textBaseline = "alphabetic";
    c.textAlign = "left";
    this.drawRow(c, r, 30, Math.max(r.ends, r.t0) + 9, THEMES[this.o.dark ? "dark" : "light"], { wall: this.wall });
    return true;
  },
  low(lay) {
    const end = lay.rows.at(-1);
    return end ? end.y + end.r.h : 0;
  },
  /**
   * The part of the screen that is not as it was in the last frame on c: [left, top, right, bottom] in points, on whole
   * pixels. null: nothing has changed.
   */
  changed(c, lay, t, o, lift, th, fx) {
    const { g } = this;
    const s = o.scale || 2;
    const was = this.shown;
    const all = [0, 0, g.w, g.h];
    const rows = lay.rows.filter((p) => p.y < g.h + 40 && p.y + p.r.h > -120);
    const marks = this.marks(rows, t);
    marks.forEach((m, i) => {
      m.still = this.rests(m.r, t, o);
      m.box = rows[i].box = this.box(m, t, o, lift, m.still);
    });
    const head = marks.filter((m) => m.y < DEEP - LEAD && m.y + m.r.h + TAP_LIFT + 10 > -LEAD);
    const under = this.o.header !== false && lay.off > 0.5;
    if (!under) this.rough = false; // nothing lies there that has to be drawn once more
    const field = this.fieldMark(t, o);
    const tip = o.tip && this.low(lay) < g.field - lift - 33 ? `${o.tip.text} ${o.tip.a}` : "";
    const look = [
      g.w,
      g.h,
      g.top,
      th.bg,
      s,
      o.hide?.name,
      o.hide?.text,
      under,
      !!o.calm,
      this.o.time,
      this.o.name,
      this.o.back,
      this.o.me?.photo?.src,
      this.o.me?.initials,
    ].join();
    const big = `${o.big} ${o.push}`;
    this.shown = { c, s, look, marks, fx, field, tip, lift, big };
    this.moves = true;
    if (!o.keep || !was || was.c !== c || was.look !== look || fx || was.fx) return all;
    let box = null;
    this.moves = false;
    const add = (x0, y0, x1, y1) => {
      box = box ? [Math.min(box[0], x0), Math.min(box[1], y0), Math.max(box[2], x1), Math.max(box[3], y1)] : [x0, y0, x1, y1];
    };
    const old = new Map(was.marks.map((m) => [m.r, m]));
    for (const m of marks) {
      const b = old.get(m.r);
      old.delete(m.r);
      if (b?.y !== m.y) this.moves = true;
      if (
        b &&
        b.still &&
        m.still &&
        b.y === m.y &&
        b.state === m.state &&
        b.art === m.art &&
        (m.r.kind !== "card" || big === was.big)
      )
        continue;
      m.new = true;
      add(...m.box);
      if (b) add(...b.box);
    }
    for (const b of old.values()) add(...b.box);
    if (lift !== was.lift) add(0, g.field - Math.max(lift, was.lift) - 16, g.w, g.h);
    if (field !== was.field) add(g.fieldX - 4, g.field - Math.max(lift, was.lift) - 4, g.fieldX + g.fieldW + 4, g.field + 46);
    if (tip !== was.tip)
      add(g.fieldX, g.field - Math.max(lift, was.lift) - 32, g.fieldX + g.fieldW, g.field - Math.min(lift, was.lift) - 8);
    const zone = this.zone();
    if (
      under &&
      (this.rough ||
        (box && box[1] < zone) ||
        head.some((m) => m.new) ||
        was.marks.some((m) => old.has(m.r) && m.y < DEEP - LEAD))
    )
      add(0, 0, g.w, zone); // what lies under the head is one picture
    if (!box) return null;
    return [
      Math.max(0, Math.floor(box[0] * s) / s),
      Math.max(0, Math.floor(box[1] * s) / s),
      Math.min(g.w, Math.ceil(box[2] * s) / s),
      Math.min(g.h, Math.ceil(box[3] * s) / s),
    ];
  },
  /** Where a row can have drawn something at t. */
  box({ r, y }, t, o, lift, still) {
    const { g } = this;
    const dots = !o.calm && (r.kind === "ghost" || (r.from === "them" && r.type0 != null && t < r.t0 + FADE));
    if (r.kind === "ghost" || (dots && t < r.t0)) return [4, y - 10, 88, y + TYPING_H + 10];
    if (!still && (r.fx === "loud" || r.fx === "gentle") && this.fxTime(r, t) < FX[r.fx].all + 0.1)
      // larger than it is, and turned
      return [0, Math.min(y, r.from === "me" ? g.field - lift : y) - 1.2 * r.h - 34, g.w, r.from === "me" ? g.h : y + r.h + 34];
    // on its way from the field
    if (!still && r.from === "me" && t - r.t0 < 0.7) return [0, Math.min(y, g.field - lift - r.h) - 60, g.w, g.h];
    return [0, y - (r.tapT != null || r.kind === "card" ? 32 : 8), g.w, y + r.h + (r.tapT != null ? TAP_LIFT : 0) + 12];
  },

  /** Rows at rest sit on whole pixels, the way UIKit places them, so text stays sharp. Moving rows do not. */
  onGrid(lay, t, o) {
    const s = o.scale || 2;
    const was = o.calm ? null : new Map(this.layout(t - 1 / 60, o).rows.map((p) => [p.r, p.y]));
    for (const p of lay.rows) {
      const at = Math.round(p.y * s) / s;
      const moving = was ? clamp(Math.abs(p.y - (was.get(p.r) ?? p.y + 1)) / 0.25) : 0;
      p.y = at + (p.y - at) * moving;
    }
  },

  /** Seconds since a row's effect started, counting a replay. */
  fxTime(r, t) {
    return r.again != null ? this.wall - r.again : t - r.t0;
  },

  drawRow(c, r, y, t, th, o) {
    const g = this.g;
    const mid = g.w / 2;
    if (r.kind === "service" || r.kind === "stamp") {
      c.save();
      c.globalAlpha = o.calm ? 1 : smooth((t - r.t0) / 0.25);
      c.fillStyle = th.sub;
      if (r.kind === "stamp") {
        const [a, b] = r.text;
        const wa = measure(a, F(SEMI, 11));
        const wb = measure(b, F(REG, 11));
        const x = mid - (wa + wb) / 2;
        c.font = F(SEMI, 11);
        c.fillText(a, x, y + 10.27);
        c.font = F(REG, 11);
        c.fillText(b, x + wa - 0.33, y + 10.27);
      } else {
        c.textAlign = "center";
        c.font = F(SEMI, 11);
        c.fillText(r.text[0], mid + 0.1, y + 10.6);
        c.font = F(REG, 11);
        c.fillText(r.text[1], mid + (r.lock ? 5.84 : 0), y + 23.47);
        c.textAlign = "left";
        if (r.lock) {
          const x = mid + 5.84 - measure(r.text[1], F(REG, 11)) / 2 - 10.45;
          c.beginPath();
          c.roundRect(x, y + 18.6, 6, 5.1, 1.1);
          c.fill();
          c.strokeStyle = th.sub;
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(x + 1.3, y + 18.9);
          c.lineTo(x + 1.3, y + 17.6);
          c.arc(x + 3, y + 17.6, 1.7, Math.PI, 0);
          c.lineTo(x + 4.7, y + 18.9);
          c.stroke();
        }
      }
      c.restore();
      return;
    }
    if (r.kind === "receipt" || r.kind === "replay") {
      const grow = o.calm ? 1 : 1 - (1 - clamp((t - r.t0 - 0.04) / 0.32)) ** 1.6;
      const a = o.calm
        ? t < r.t1 || r.t1 == null
          ? 1
          : 0
        : Math.min(clamp(grow * 5), r.t1 < Infinity ? 1 - clamp((t - r.t1) / 0.08) : 1);
      if (a <= 0) return;
      c.save();
      c.globalAlpha = a;
      c.textAlign = "right";
      c.font = F(SEMI, 11);
      const x = g.w - 36;
      if (grow < 1) {
        c.translate(x - 25, y + 6);
        c.scale(grow, grow);
        c.translate(25 - x, -6 - y);
      } // it grows out of its middle
      if (r.kind === "receipt") {
        c.fillStyle = th.sub;
        c.fillText(r.text, x, y + 9.83);
      } else {
        c.fillStyle = c.strokeStyle = th.link;
        c.font = F(MED, 11);
        c.fillText("Replay", x - 0.33, y + 9.83);
        const ix = x - 43.9;
        const iy = y + 6.7;
        c.lineWidth = 0.95;
        c.lineCap = "round";
        c.beginPath();
        c.arc(ix, iy, 3.45, -Math.PI * 0.62, Math.PI * 1.02);
        c.stroke();
        c.beginPath();
        c.moveTo(ix + 0.2, iy - 5.2);
        c.lineTo(ix - 1.5, iy - 3.5);
        c.lineTo(ix + 0.2, iy - 1.9);
        c.lineJoin = "round";
        c.stroke();
      }
      c.restore();
      return;
    }
    if (r.kind === "sticker") {
      const p = o.calm ? 1 : spring(t - r.t0, 0.42, 0.62);
      // it can be cut out of a photo of somebody
      const art = o.hide?.name && r.image ? (r.cover ??= cutOut("🤫")) : (r.image ?? (r.art ??= cutOut(r.emoji)));
      if (p <= 0) return;
      const iw = art.naturalWidth || art.width;
      const ih = art.naturalHeight || art.height;
      if (!iw) return;
      const k = Math.min(r.w / iw, r.h / ih);
      const w = iw * k;
      const h = ih * k;
      c.save();
      c.globalAlpha = clamp(p * 3);
      c.translate(MARGIN + w / 2, y + r.h / 2);
      c.scale(p, p);
      c.imageSmoothingQuality = "high";
      c.drawImage(art, -w / 2, -h / 2, w, h);
      c.restore();
      return;
    }
    if (r.kind === "again") {
      const a = o.calm ? 1 : smooth((t - r.t0 - AGAIN) / 0.3);
      if (a <= 0) return;
      c.save();
      c.globalAlpha = a;
      c.font = F(SEMI, 17);
      const w = measure(r.text, F(SEMI, 17));
      const x = mid - w / 2 + 12;
      const my = y + 15;
      c.fillStyle = c.strokeStyle = th.link;
      c.fillText(r.text, x, my + 6);
      c.translate(x - 15, my);
      c.scale(1.7, 1.7);
      c.lineWidth = 1.05;
      c.lineCap = c.lineJoin = "round";
      c.beginPath();
      c.arc(0, 0, 3.45, -Math.PI * 0.62, Math.PI * 1.02);
      c.stroke();
      c.beginPath();
      c.moveTo(0.2, -5.2);
      c.lineTo(-1.5, -3.5);
      c.lineTo(0.2, -1.9);
      c.stroke();
      c.restore();
      return;
    }
    if (r.kind === "card") {
      const p = o.calm ? 1 : spring(t - r.t0, 0.5, 0.76);
      const dark = th.ink === "#ffffff";
      const im = p > 0 && r.card(dark);
      if (p <= 0) return;
      c.save();
      c.globalAlpha = clamp(p * 2.5);
      c.translate(MARGIN, y + r.h);
      c.scale(lerp(0.5, 1, p), lerp(0.5, 1, p));
      c.translate(0, -r.h);
      const k = 1 + 0.025 * (o.big ?? 0) + 0.03 * (o.push ?? 0);
      if (k !== 1) {
        c.translate(r.w / 2, r.h / 2);
        c.scale(k, k);
        c.translate(-r.w / 2, -r.h / 2);
      } // big: the pointer is over it. push: it moves once when nobody does anything
      bubblePath(c, r.w, r.h, null, 18);
      c.fillStyle = th.bg;
      c.fill();
      c.save();
      c.clip();
      if (im) this.shot(c, im, r.w, r.h);
      c.restore();
      c.strokeStyle = dark ? "rgba(255,255,255,.24)" : "rgba(0,0,0,.16)";
      c.lineWidth = 0.67;
      c.stroke();
      c.restore();
      return;
    }
    if (r.kind === "ghost" || (r.from === "them" && r.type0 != null && t < r.t0 + FADE)) this.drawTyping(c, r, y, t, th, o);
    if (r.kind === "ghost" || t < r.t0) return;
    this.drawBubble(c, r, y, t, th, o);
  },

  /**
   * The card is a picture five times as large as it stands in the thread, and making it small takes a slow Mac longer than
   * a frame. So it is made small once.
   */
  shot(c, im, w, h) {
    const m = c.getTransform();
    const s = this.shown?.s ?? 2;
    const wide = Math.round(w * s);
    const high = Math.round(h * s);
    let small = this.shots?.get(im);
    if (small?.width !== wide) {
      small = document.createElement("canvas");
      small.width = wide;
      small.height = high;
      const x = small.getContext("2d");
      x.imageSmoothingQuality = "high";
      x.drawImage(im, 0, 0, wide, high);
      (this.shots ??= new WeakMap()).set(im, small);
    }
    c.imageSmoothingQuality = "high";
    c.drawImage(m.a > s * 1.01 ? im : small, 0, 0, w, h);
  },

  /** The typing bubble: two small circles come first, then the bubble pops up a little high and sinks into place. It
   *  breathes while the dots darken one after the other, once a second. All three are dark when the message takes over. */
  drawTyping(c, r, y, t, th, o) {
    const t0 = r.type0 ?? r.t0;
    const t1 = r.kind === "ghost" ? r.t1 : r.t0;
    const u = t - t0;
    const out = clamp((t - t1) / FADE);
    if (o.calm || u <= 0 || out >= 1) return;
    const pop = (at) => clamp(spring(u - at, 0.24, 0.8), 0, 1.1);
    const k = u < 0.21 ? 0 : lerp(0.8, 1, pop(0.2));
    const high = 5 * (1 - smooth((u - 0.26) / 0.2));
    const big = k * (1 + 0.02 * (1 - Math.cos((2 * Math.PI * (u - 0.35)) / 1.85)) * smooth((u - 0.35) / 0.2));
    const x = MARGIN;
    const base = y + TYPING_H;
    const disc = (cx, cy, rad) => {
      if (rad > 0.05) {
        c.moveTo(cx + rad, cy);
        c.arc(cx, cy, rad, 0, Math.PI * 2);
      }
    };
    c.save();
    c.globalAlpha = 1 - out;
    c.save();
    c.translate(x + 28 * (1 - k), y + 13 - high * (k ? 1 : 0));
    c.scale(big || 0.001, big || 0.001);
    c.translate(0, -13);
    bubblePath(c, TYPING_W, TYPING_H, null, 17.6);
    c.restore(); // one path, so nothing shows double while it fades
    disc(x + 5.4, base - 3.7, 5.5 * pop(0.16));
    disc(x - 2.4, base + 3.6, (2.4 + 0.2 * Math.cos((2 * Math.PI * (u - 0.55)) / 0.71)) * pop(0.1));
    c.fillStyle = th.gray;
    c.fill();
    if (k) {
      c.translate(x + 28 * (1 - k), y + 13 - high);
      c.scale(big, big);
      c.translate(0, -13);
      for (let i = 0; i < 3; i++) {
        const d = ((((u - 0.48 - i * 0.26 + 0.5) % 1) + 1) % 1) - 0.5;
        const dark = t >= t1 ? 0.47 : Math.exp(-((d / 0.19) ** 2));
        c.fillStyle = `rgba(${th.ink === "#ffffff" ? "255,255,255" : "0,0,0"},${0.195 + 0.265 * dark})`;
        circle(c, 15.5 + i * 12.45, 17.3, 4.2);
        c.fill();
      }
    }
    c.restore();
  },

  blue(c, y, th) {
    // the gradient belongs to the screen, not to the bubble
    const g = c.createLinearGradient(0, -y, 0, this.g.h - y);
    BLUE_AT.forEach((at, i) => g.addColorStop(at, rgb(th.blue[i])));
    return g;
  },

  drawBubble(c, r, top, t, th, o) {
    const g = this.g;
    const me = r.from === "me";
    const u = this.fxTime(r, t);
    const lift = r.tapT != null ? TAP_LIFT * (o.calm ? 1 : settle(t - r.tapT)) : 0;
    const x = me ? g.w - MARGIN - r.w : MARGIN;
    let y = top + lift;
    let w = r.w;
    let s = 1;
    let rot = 0;
    let sx = x;
    let ts = 1;
    let ink = 0;
    let tail = t < (r.tailEnd ?? Infinity);
    const color = me ? "#ffffff" : th.ink;
    if (!o.calm) {
      const first = t - r.t0; // since it was sent (replays do not fly)
      if (!me) c.globalAlpha = clamp(first / FADE);
      if (r.fx === "loud" && u < 1.3) {
        s *= Math.max(0.02, this.grown(r, u));
        rot = u > 0.16 && u < 0.7 ? 0.052 * Math.sin((u - 0.16) * 2 * Math.PI * 8.6) * (1 - smooth((u - 0.45) / 0.25)) : 0;
      } else if (!me) {
        // it stands where the dots were
      } else if (r.fx === "gentle") {
        y = lerp(g.field, y, 1 - (1 - clamp(first / 0.17)) ** 2);
        tail = tail && first > 0.1;
      } else if (first < 0.62) {
        // Send: the text leaves the input field, shrinks a little on the way, and settles with a 3% overshoot.
        const p = spring(first - 0.055, 0.52, 0.74);
        const dip = smooth(first / 0.17) * (first < 0.2 ? 1 : Math.exp(-(((first - 0.2) / 0.15) ** 1.3)));
        y = lerp(g.field - (r.h - ONE), y, p);
        s *= 1 - 0.22 * dip;
        const open = 1 - smooth((first - 0.02) / 0.165);
        if (r.type0 != null) w = lerp(r.w, Math.max(r.w, g.fieldW / s), open);
        sx = lerp(g.w - MARGIN, g.fieldX + g.fieldW, open) - w;
        tail = tail && first > 0.17;
        c.globalAlpha = lerp(0.62, 1, smooth((first - 0.05) / 0.14)); // pale while it is still over the field
      }
      if (r.fx === "gentle") {
        // arrives large with small text, then the text grows into place
        const big = this.grown(r, u);
        s *= big;
        ts = u >= 2.9 ? 1 : keys(GENTLE_T, u) / big;
      }
      if (r.fx === "ink") ink = 1 - smooth((u - 1.55) / 0.6);
    }
    const ax = me ? g.w - MARGIN : MARGIN;
    const ay = y + r.h; // grow from the tail's corner
    c.save();
    if (s !== 1 || rot) {
      c.translate(ax, ay);
      c.rotate(rot);
      c.scale(s, s);
      c.translate(-ax, -ay);
    }
    c.translate(sx, y);
    if (r.bare) {
      c.font = F(REG, r.bare.size);
      c.fillStyle = "#000";
      c.fillText(r.bare.text, w - r.w + PAD, r.bare.base);
      c.restore();
      c.globalAlpha = 1;
      this.drawReaction(c, r, x, y, t, th, o);
      return;
    }
    bubblePath(c, w, r.h, tail ? (me ? "right" : "left") : null);
    c.fillStyle = me ? this.blue(c, y, th) : th.gray;
    c.fill();
    const { body, tx } = r;
    if (r.face || r.taps) {
      if (r.face) drawContact(c, r, th, o);
      else drawTaps(c, r, th);
      c.restore();
      c.globalAlpha = 1;
      this.drawReaction(c, r, x, y, t, th, o);
      return;
    }
    if (ts !== 1) {
      c.translate(w / 2, r.h / 2);
      c.scale(ts, ts);
      c.translate(-w / 2, -r.h / 2);
    }
    if (ink > 0)
      for (let i = 0; i < body.lines.length; i++) {
        const line = body.lines[i];
        const secret = line.runs.some((x) => veiled(x, o.hide));
        drawInk(
          c,
          tx,
          10 + i * LINE,
          line.w,
          me || th.ink === "#ffffff" ? [255, 255, 255] : [0, 0, 0],
          this.wall,
          ink,
          r.t0 * 7 + i,
          secret ? null : (line.spots ??= letterSpots(line)),
        );
      }
    if (ink < 1) {
      const a = c.globalAlpha;
      c.globalAlpha = a * (1 - ink);
      drawLines(c, body.lines, tx, 10, color, o, r.t0 * 13);
      c.globalAlpha = a;
    }
    c.restore();
    c.globalAlpha = 1;
    this.drawReaction(c, r, x, y, t, th, o);
  },

  drawReaction(c, r, x, y, t, th, o) {
    if (r.tap && r.tapT != null)
      drawTap(
        c,
        r.tap,
        r.from === "me" ? x : x + r.w,
        y,
        r.from === "me" ? 1 : -1,
        th,
        o.calm ? (t >= r.tapT ? 1 : 0) : spring(t - r.tapT, 0.4, 0.58),
        o.calm ? 9 : t - r.tapT,
      );
  },

  /** What flies over the thread, the head and the field, as in Messages. */
  drawScreenFx(c, flying, t, th, o) {
    for (const { r, y } of flying) {
      const u = this.fxTime(r, t);
      if (u < 0.35) continue;
      if (r.fx === "echo") this.drawEcho(c, r, y, u - 0.35, th, o);
      if (r.fx === "love") this.drawLove(c, r, y, u - 0.4);
      if (r.fx === "confetti") this.drawConfetti(c, u - 0.35);
    }
  },

  /**
   * A bubble with its text as a picture, 3.2 pixels a point, with a free rim around it and a thin edge that sets it apart
   * from the thread.
   */
  portrait(r, y, th, o) {
    const old = this.kept?.r === r && this.kept.th === th && this.kept.hide === o.hide ? this.kept.cv : null;
    if (old) return old;
    const cv = document.createElement("canvas");
    const x = cv.getContext("2d");
    const k = 3.2;
    const me = r.from === "me";
    this.kept = { r, th, hide: o.hide, cv };
    cv.width = (r.w + 2 * RIM) * k;
    cv.height = (r.h + 2 * RIM) * k;
    x.scale(k, k);
    x.translate(RIM, RIM);
    x.textBaseline = "alphabetic";
    if (r.bare) {
      x.font = F(REG, r.bare.size);
      x.fillText(r.bare.text, PAD, r.bare.base);
      return cv;
    }
    bubblePath(x, r.w, r.h, me ? "right" : "left");
    x.strokeStyle = th.bg;
    x.lineWidth = 2;
    x.stroke();
    x.fillStyle = me ? this.blue(x, y, th) : th.gray;
    x.fill();
    drawLines(x, r.body.lines, r.tx, 10, me ? "#ffffff" : th.ink, { ...o, wall: 0 }, 1);
    return cv;
  },
  /** The bubble again and again, up and to the side where the room is. */
  drawEcho(c, r, y, u, th, o) {
    const g = this.g;
    const n = 64;
    const me = r.from === "me";
    const from = me ? g.w - MARGIN - r.w / 2 : MARGIN + r.w / 2;
    const side = me ? -1 : 1;
    const rim = RIM;
    const cv = this.portrait(r, y, th, o);
    for (let i = 0; i < n; i++) {
      const v = u - (i / n) * 1.05;
      if (v <= 0 || v > 1.3) continue;
      const a = Math.min(clamp(v / 0.1), 1 - smooth((v - 0.85) / 0.45));
      const p = 1 - Math.pow(1 - clamp(v / 1.15), 3);
      const ang = Math.PI * (0.01 + 0.52 * noise(i + 0.4));
      const far = 110 + 700 * noise(i + 7.7);
      const s = lerp(0.5, 0.5 + 1.3 * noise(i + 2.2) ** 1.5, p);
      const px = from + side * Math.cos(ang) * far * p;
      const py = y + r.h / 2 - Math.sin(ang) * far * p + 26 * p * p;
      const w = (r.w + 2 * rim) * s;
      const h = (r.h + 2 * rim) * s;
      if (px - w / 2 > g.w || px + w / 2 < 0 || py + h / 2 < 0) continue;
      c.globalAlpha = a;
      c.drawImage(cv, px - w / 2, py - h / 2, w, h);
    }
    c.globalAlpha = 1;
  },

  drawLove(c, r, y, u) {
    if (u > 2.6) return;
    const g = this.g;
    const k = spring(u, 0.75, 0.5) * (1 - smooth((u - 2.05) / 0.3));
    const up = smooth((u - 1.4) / 1.2) * 220;
    if (k <= 0) return;
    const x = r.from === "me" ? g.w - MARGIN - r.w / 2 - 58 : MARGIN + r.w / 2 + 58;
    c.save();
    c.translate(x + Math.sin(u * 3.1) * 5, y - 70 - up);
    c.rotate(Math.sin(u * 2.6) * 0.06);
    c.scale(k * 7.6, k * 7.6);
    if (r.sign && r.sign !== "heart") {
      c.scale(1.05, 1.05);
      drawSign(c, r.sign);
      c.restore();
      return;
    }
    heartPath(c);
    const f = c.createRadialGradient(-3.5, -5, 0.5, 0, 0, 13);
    f.addColorStop(0, "#ff9db8");
    f.addColorStop(0.35, "#ff4d78");
    f.addColorStop(1, "#e8103f");
    c.fillStyle = f;
    c.globalAlpha = 0.97;
    c.fill();
    c.restore();
  },

  drawConfetti(c, u) {
    const g = this.g;
    const hues = ["#ff453a", "#ff9f0a", "#ffd60a", "#32d74b", "#64d2ff", "#0a84ff", "#bf5af2", "#ff375f"];
    for (let i = 0; i < 130; i++) {
      const v = u - noise(i + 0.2) * 0.9;
      if (v <= 0) continue;
      const y = -20 + v * (210 + 150 * noise(i + 1.1)) + 60 * v * v;
      const x = noise(i + 5.5) * g.w + Math.sin(v * (2 + 2 * noise(i + 8)) + i) * 16;
      if (y > g.h + 20) continue;
      c.save();
      c.globalAlpha = 1 - smooth((u - 2.5) / 0.5);
      c.translate(x, y);
      c.rotate(i + v * (2 + 4 * noise(i + 3.3)));
      c.scale(1, Math.cos(v * (5 + 5 * noise(i + 4.4)) + i));
      c.fillStyle = hues[i % hues.length];
      c.fillRect(-3.4, -5, 6.8, 10);
      c.restore();
    }
  },

  /** Nothing of this row moves by itself at t, so a picture of it stays true wherever the thread carries it. */
  rests(r, t, o) {
    if (
      (o.hide && r.body?.lines.some((l) => l.runs.some((x) => o.hide[x.hide]))) ||
      (r.again != null && this.wall - r.again < FX[r.fx].all)
    )
      return false; // ink shimmers
    return (
      !!o.calm ||
      (r.late && t >= r.t0 + LAND.msg && t < r.tapT) ||
      (t >= (AIR.has(r.fx) ? Math.max(r.t0 + LAND[r.kind], (r.tapT ?? -1) + 0.62) : r.ends) && !(t >= r.t1 && t < r.t1 + 0.3))
    );
  },
  /**
   * How the rows of a list stand there: place, state, and the picture that some of them wait for. Two lists that are alike
   * look alike.
   */
  marks(list, t) {
    return list.map(({ r, y }) => ({
      r,
      y,
      state: (t < (r.tailEnd ?? Infinity) ? 1 : 0) + (t < (r.t1 ?? Infinity) ? 2 : 0) + (t < (r.tapT ?? Infinity) ? 4 : 0),
      art:
        r.kind === "card"
          ? r.card(this.o.dark)
          : r.face
            ? (r.photo?.() ?? null)
            : r.images
              ? r.images.filter((im) => im.naturalWidth).length
              : r.image?.naturalWidth,
    }));
  },

  /**
   * Small copies of the messages near the top of the screen: one per level of softness. They cost more than all the rest
   * of a frame, so they are
   * kept: as they are while the rows stand still, and while the thread moves a set with some room around it moves along.
   */
  softCopies(lay, t, th, o) {
    const look = [th.bg, Math.round(this.g.w), o.hide?.name, o.hide?.text].join();
    const sets = this.soft?.look === look ? this.soft : (this.soft = { look });
    const at = (up, down) => lay.rows.filter((p) => p.y < DEEP - LEAD + down && p.y + p.r.h + TAP_LIFT + 10 > -LEAD - up);
    const rows = at(0, 0);
    const now = this.marks(rows, t);
    const calm = rows.every((p) => this.rests(p.r, t, o));
    const same = (a, b, off) =>
      a.r === b.r && a.state === b.state && a.art === b.art && Math.abs(a.y - b.y - off) < (off ? 1 : 0.001);
    const by = calm && sets.was ? now.reduce((d, m) => d || m.y - (sets.was.find((x) => x.r === m.r)?.y ?? m.y), 0) : 0;
    const moves = Math.abs(by) > 0.001;
    const keep = (set) => {
      sets.was = now;
      this.rough = set.top !== -LEAD;
      return this.hazed(set);
    };
    if (calm && sets.still && sets.still.marks.length === now.length && now.every((m, i) => same(m, sets.still.marks[i], 0)))
      return keep(sets.still);
    if (moves && this.lite) {
      sets.was = now;
      this.rough = true;
      return null;
    } // too much for this Mac: only a fade while it moves
    if (moves) {
      const kept = sets.wide;
      const first = kept?.marks.findIndex((m) => m.r === now[0].r) ?? -1;
      const off = first < 0 ? 0 : now[0].y - kept.marks[first].y;
      if (
        first >= 0 &&
        off <= kept.up &&
        -off <= kept.down &&
        now.every((m, i) => kept.marks[first + i] && same(m, kept.marks[first + i], off || 1e-9))
      )
        return keep(Object.assign(kept, { top: off - LEAD - kept.up }));
      const up = by < 0 ? ROOM : 3 * ROOM;
      const down = 4 * ROOM - up;
      const more = at(up, down);
      if (more.every((p) => this.rests(p.r, t, o)))
        return keep(
          (sets.wide = Object.assign(this.soften(more, t, th, o, sets.wide, up, down), { marks: this.marks(more, t) })),
        ); // most of the room is where the rows come from
    }
    return keep((sets.still = Object.assign(this.soften(rows, t, th, o, sets.still), { marks: now })));
  },
  soften(rows, t, th, o, set, up = 0, down = 0) {
    const quick = up + down > 0;
    const W = Math.round(this.g.w);
    const H = DEEP + up + down;
    const m = set?.m ?? {};
    const cv = (name, k) => {
      const w = Math.ceil(W * k);
      const h = Math.ceil(H * k);
      if (m[name]?.width !== w || m[name].height !== h) {
        m[name] = document.createElement("canvas");
        m[name].width = w;
        m[name].height = h;
        m[name].getContext("2d").imageSmoothingQuality = "high";
      }
      return m[name];
    };
    const full = cv("full", 2);
    const c = full.getContext("2d"); // text drawn at half this size comes out too heavy
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.fillStyle = th.bg;
    c.fillRect(0, 0, W, H);
    c.translate(0, LEAD + up);
    c.textBaseline = "alphabetic";
    c.textAlign = "left";
    for (const p of rows) this.drawRow(c, p.r, p.y, t, th, o);
    const small = (from, name, k) => {
      const to = cv(name, k);
      to.getContext("2d").drawImage(from, 0, 0, to.width, to.height);
      return to;
    };
    const near = small(full, "near", 1);
    const mid = cv("mid", 1);
    soften(near, cv("via1", 1), mid, 1.5, quick);
    const half = small(near, "half", 0.5);
    const far = cv("far", 0.5);
    soften(half, cv("via2", 0.5), far, 1.75, quick);
    small(small(half, "quarter", 0.25), "eighth", 0.125);
    return { m, w: W, h: H, top: -LEAD - up, up, down, quick, near, mid, far, n: (this.made = (this.made ?? 0) + 1) };
  },
  /**
   * The haze reaches so far that it has to see the same rows whether the thread moves or stands, or it would jump when the
   * thread stops. So it is always made of the same window.
   */
  hazed(set) {
    if (set.hazed === set.top) return set;
    const { eighth } = set.m;
    const [seen, via, haze] = ["seen", "via3", "haze"].map((name) => {
      const h = DEEP / 8;
      return set.m[name]?.height === h && set.m[name].width === eighth.width
        ? set.m[name]
        : (set.m[name] = Object.assign(document.createElement("canvas"), { width: eighth.width, height: h }));
    });
    const c = seen.getContext("2d");
    c.globalCompositeOperation = "copy";
    c.drawImage(eighth, 0, (set.top + LEAD) / 8);
    soften(seen, via, haze, 3.5, set.quick);
    return Object.assign(set, { haze, hazed: set.top });
  },

  /** What Messages does to bubbles under the header: they go soft and pale toward the top and leave a haze of their color.
   *  Under the input bar they only fade. */
  chromeUnder(c, lay, t, th, o, lift, shows) {
    const g = this.g;
    const dark = this.o.dark;
    const tone = dark ? "0,0,0" : "255,255,255";
    const glasses = controls(g, { ...this.o, lift });
    const head = shows(0, this.zone());
    const under = head && this.o.header !== false && lay.off > 0.5;
    const soft = under ? this.softCopies(lay, t, th, o) : null;
    const shift = g.top - 62; // the effect hangs from the header, not from the glass edge of the phone
    if (soft) {
      for (const [key, res] of [
        ["near", 1],
        ["mid", 1],
        ["far", 0.5],
        ["haze", 0.125],
      ]) {
        // res: pixels per point
        const mask = ((this.masks ||= {})[key] ||= document.createElement("canvas"));
        const high = Math.ceil(DEEP * res);
        const of = [soft.n, soft.top, dark, shift].join();
        if (mask.width !== soft[key].width || mask.height !== high) {
          mask.width = soft[key].width;
          mask.height = high;
          mask.of = null;
        }
        if (mask.of !== of) {
          const m = mask.getContext("2d");
          const k = m.createLinearGradient(0, 0, 0, high);
          mask.of = of;
          LAYERS[dark ? "dark" : "light"].forEach((l, i) =>
            k.addColorStop(clamp((LEAD + shift + i * STEP) / DEEP), `rgba(0,0,0,${l[key]})`),
          );
          m.globalCompositeOperation = "copy";
          m.drawImage(soft[key], 0, key === "haze" ? 0 : (soft.top + LEAD) * res);
          m.globalCompositeOperation = "destination-in";
          m.fillStyle = k;
          m.fillRect(0, 0, mask.width, high);
        }
        c.imageSmoothingQuality = "high";
        c.drawImage(mask, 0, -LEAD, soft.w, DEEP);
      }
      const f = c.createLinearGradient(0, shift, 0, shift + ZONE);
      LAYERS[dark ? "dark" : "light"].forEach((l, i) => f.addColorStop(i / (EDGE.blur.length - 1), `rgba(${tone},${l.veil})`));
      c.fillStyle = f;
      c.fillRect(0, Math.min(0, shift), g.w, ZONE + Math.max(0, shift));
    }
    if (under && !soft) {
      const f = c.createLinearGradient(0, shift, 0, shift + ZONE);
      const { near } = EDGE[dark ? "dark" : "light"];
      near.forEach((n, i) => f.addColorStop(i / (near.length - 1), `rgba(${tone},${1 - n})`));
      c.fillStyle = f;
      c.fillRect(0, Math.min(0, shift), g.w, ZONE + Math.max(0, shift));
    }
    const from = g.field - lift - 14;
    if (shows(from, g.h)) {
      const f = c.createLinearGradient(0, from, 0, g.h);
      f.addColorStop(0, `rgba(${tone},0)`);
      f.addColorStop(0.35, `rgba(${tone},.72)`);
      f.addColorStop(1, `rgba(${tone},.96)`);
      c.fillStyle = f;
      c.fillRect(0, from, g.w, g.h - from);
      for (const box of glasses.bottom) glassBody(c, box, dark, null);
    }
    if (head) for (const box of glasses.top) glassBody(c, box, dark, soft);
  },

  /**
   * Status bar, header and input bar. They only change with the size, the mode, the clock and the height of the field, so
   * they are cached: the head and the foot of the screen, each with nothing but its own pixels.
   */
  chromeOver(c, t, th, o, lift, shows) {
    const g = this.g;
    const dark = this.o.dark;
    const s = o.scale || 2;
    const up = Math.round(lift * 3) / 3;
    const wide = Math.round(g.w * s);
    const kept = (this.cache ||= {});
    const layer = (name, y0, y1, of, draw) => {
      if (!shows(y0, y1)) return;
      const top = Math.max(0, Math.floor(y0 * s));
      const high = Math.min(Math.round(g.h * s), Math.ceil(y1 * s)) - top;
      const key = [top, high, wide, dark, s, ...of].join();
      const l = (kept[name] ||= { cv: document.createElement("canvas") });
      const x = l.cv.getContext("2d");
      if (l.key !== key) {
        l.key = key;
        if (l.cv.width !== wide || l.cv.height !== high) {
          l.cv.width = wide;
          l.cv.height = high;
        }
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.clearRect(0, 0, wide, high);
        x.setTransform(s, 0, 0, s, 0, -top);
        draw(x);
      }
      const m = c.getTransform();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(l.cv, 0, top);
      c.setTransform(m);
    };
    if (this.o.header !== false)
      layer(
        "head",
        0,
        g.top + 108,
        [g.top, this.o.time, this.o.name, this.o.back, this.o.me?.photo?.src, this.o.me?.initials],
        (x) => drawHeader(x, g, th, dark, this.o),
      );
    layer("foot", g.field - Math.max(44, up) - 8, g.h, [up, g.w, g.h], (x) => {
      drawInput(x, g, dark, up);
      if (g.status) drawHome(x, g, dark);
    });
    if (shows(g.field - lift - 4, g.field + 46)) this.drawField(c, t, th, o);
  },

  /** All that the look of the field depends on. After a second the arrow in it has come to rest. */
  fieldMark(t, o) {
    const row = o.calm ? o.stands : o.paused ? null : this.typed(t);
    const at = (x) => Math.min(x, 1);
    if (row)
      return [
        row.t0,
        row.text,
        o.calm ? 1 : clamp((t - row.type0) / (row.type1 - row.type0)),
        at(t - row.type0),
        o.nudge,
        o.hide && t,
      ].join();
    const sent = o.calm || o.draft || o.waiting ? null : this.rows.findLast((r) => r.from === "me" && r.t0 <= t);
    return [o.draft, o.waiting, o.ready == null ? "" : at(o.ready), sent ? clamp((t - sent.t0 - 0.12) / 0.2) : 1].join();
  },
  /** The message that types itself into the field at t. */
  typed(t) {
    return this.rows.find((r) => r.from === "me" && r.type0 != null && t >= r.type0 && t < r.t0);
  },

  drawField(c, t, th, o) {
    const g = this.g;
    const x = g.fieldX + 16;
    const base = g.field + BASE + 0.1;
    const send = (k) => {
      if (k <= 0.02) return;
      c.save();
      c.translate(g.fieldX + g.fieldW - 26.2, g.field + 20.17);
      c.scale(k, k);
      c.fillStyle = th.link;
      c.beginPath();
      c.roundRect(-19, -14, 38, 28, 14);
      c.fill();
      chevron(
        c,
        [
          [0, 7],
          [0, -6.6],
        ],
        2.2,
        "#fff",
      );
      chevron(
        c,
        [
          [-5.6, -1.3],
          [0, -7],
          [5.6, -1.3],
        ],
        2.2,
        "#fff",
      );
      c.restore();
    };
    const row = o.calm ? o.stands : o.paused ? null : this.typed(t);
    if (!row) {
      // a draft is what a click will send for the reader; else the hint. ready: seconds since a slide has played, when the
      // arrow comes in
      // the hint comes back when the bubble has left the field
      const sent = o.calm || o.draft || o.waiting ? null : this.rows.findLast((r) => r.from === "me" && r.t0 <= t);
      c.save();
      c.globalAlpha = sent ? smooth((t - sent.t0 - 0.12) / 0.2) : 1;
      c.font = F(REG, 17);
      c.fillStyle = o.draft ? th.ink : o.ready != null ? th.sub : th.hint;
      c.fillText(o.draft || o.waiting || this.o.hint, x, base - this.lift(t, o) / 2);
      c.restore(); // in the middle of a field that is still high
      if (o.draft) send(1);
      else if (o.ready != null) send(spring(o.ready, 0.3, 0.75));
      return;
    }
    if (row.field) {
      // a question: every line of it, and the arrow that moves a little while it waits for the click. nudge: 0 to 1
      const all = row.field.lines.map((l) => l.runs.map((r) => r.s).join(""));
      const n = Math.ceil((o.calm ? 1 : clamp((t - row.type0) / (row.type1 - row.type0))) * all.join("").length);
      const up = this.lift(t, o);
      let left = n;
      let cx = x;
      let cy = base - up;
      c.save();
      c.beginPath();
      c.rect(g.fieldX, g.field - up, g.fieldW, 40.33 + up);
      c.clip();
      c.font = F(REG, 17);
      c.fillStyle = th.ink;
      all.forEach((text, i) => {
        const part = text.slice(0, Math.max(0, left));
        left -= text.length;
        if (!part) return;
        cx = x + measure(part, c.font);
        cy = base - up + i * LINE;
        const secret = row.field.lines[i].runs.some((r) => r.hide && o.hide?.[r.hide]);
        if (secret) drawInk(c, x, cy - 16, cx - x, th.ink === "#ffffff" ? [255, 255, 255] : [0, 0, 0], t, 0.95, row.t0 + i);
        else c.fillText(part, x, cy);
      });
      c.fillStyle = th.link;
      c.beginPath();
      c.roundRect(cx + 0.4, cy - 16.4, 2, 22, 1);
      c.fill();
      c.restore();
      send(o.calm ? 1 : spring(t - row.type0, 0.3, 0.75) * (1 + 0.1 * (o.nudge ?? 0)));
      return;
    }
    // On send the field is empty again at once: what flies up is the bubble.
    const said = [...row.text]
      .slice(0, Math.ceil(clamp((t - row.type0) / (row.type1 - row.type0)) * [...row.text].length))
      .join("");
    const w = measure(said, F(REG, 17));
    const at = x + Math.min(0, g.fieldW - 76 - w);
    c.save();
    c.beginPath();
    c.rect(x - 4, g.field, g.fieldW - 64, 40);
    c.clip();
    if (row.body.lines[0].runs.some((r) => r.hide && o.hide?.[r.hide]))
      drawInk(c, x, g.field + 10, w, th.ink === "#ffffff" ? [255, 255, 255] : [0, 0, 0], t, 0.95, row.t0);
    else {
      c.font = F(REG, 17);
      c.fillStyle = th.ink;
      c.fillText(said, at, base);
    }
    c.fillStyle = th.link;
    c.beginPath();
    c.roundRect(at + w + 0.4, g.field + 9, 2, 22, 1);
    c.fill(); // the caret
    c.restore();
    send(spring(t - row.type0, 0.3, 0.75));
  },
});

/** A canvas set up for w x h points at the given pixel scale. Text is smoothed the way iOS does it. */
export function makeCanvas(w, h, scale, canvas = document.createElement("canvas")) {
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.style.setProperty("-webkit-font-smoothing", "antialiased");
  const c = canvas.getContext("2d");
  c.setTransform(scale, 0, 0, scale, 0, 0);
  return c;
}

export { AGAIN, NAMES, bubblePath };
