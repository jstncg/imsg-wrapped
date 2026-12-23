// Rough US curve of texts SENT per person per day in 2026, by age.
// Run `node scripts/rank.mjs`: it prints every check used in docs/rank.md, and last the line that belongs in src/rank.js.

// FACTORS as [low, best, high]. Change one and run again. The low and high results use ownShare, panel and change.
const F = {
  ownShare: [0.45, 0.5, 0.53], // own texts in a 2011 count of sent + received (Experian 2012: 0.52, 0.50, 0.50)
  panel: [0.65, 0.8, 1], //      smartphone owners of 2012 -> everybody who texts (Pew 2011: 41.5 / 52.0)
  change: [0.7, 1, 1.5], //      change since 2011-12, same for every age: a judgement, the weakest step
  newer: [0, 0.5, 1], //         how far to follow the newer sources for teens and 65+ (0 = not, 1 = all the way)
  spread: [0.8, 0.9, 1], //      sigma against Pew's self-reports: logs show less spread
};
const SELF_REPORT = 0.7; // logs / self-reports, for the checks only: the level comes from bills and logs

// SOURCES. pop = Census millions (2011, 2025). cell11, text11 = Pew 2011: has a cell phone; texts on it.
// phone26 = has a smartphone (Pew 2026; teens Pew 2024). pew = [mean, median] sent + received a day, 2011.
// log = texts a month: teens Nielsen bills 2011 (sent + received), adults Experian panel 2012 (sent).
const EXP = { "18-24": 2022, "25-34": 1110, "55+": 247, drop: 0.6 }; // 35-54: Experian's "drops by roughly 40%" a bracket
// 55+ split by Pew's ages
const k55 = (EXP["55+"] * (0.22 * 38.069 + 0.11 * 41.351)) / (0.22 * 38.069 * 9.8 + 0.11 * 41.351 * 4.7);
const G = [
  { id: "13-17", from: 13, to: 17, pop25: 21.413, phone26: 0.95, pew: [167, 60], log: 3417, bills: true },
  {
    id: "18-24",
    from: 18,
    to: 24,
    pop11: 31.087,
    cell11: 0.95,
    text11: 0.97,
    pop25: 31.937,
    phone26: 0.97,
    pew: [109.5, 50],
    log: EXP["18-24"],
  },
  {
    id: "25-34",
    from: 25,
    to: 34,
    pop11: 41.801,
    cell11: 0.93,
    text11: 0.9,
    pop25: 46.564,
    phone26: 0.97,
    pew: [41.8, 20],
    log: EXP["25-34"],
  },
  {
    id: "35-44",
    from: 35,
    to: 44,
    pop11: 40.634,
    cell11: 0.89,
    text11: 0.85,
    pop25: 45.321,
    phone26: 0.97,
    pew: [25.9, 10],
    log: EXP["25-34"] * EXP.drop,
  },
  {
    id: "45-54",
    from: 45,
    to: 54,
    pop11: 44.726,
    cell11: 0.86,
    text11: 0.715,
    pop25: 40.135,
    phone26: 0.94,
    pew: [14, 6],
    log: EXP["25-34"] * EXP.drop ** 2,
  },
  {
    id: "55-64",
    from: 55,
    to: 64,
    pop11: 38.069,
    cell11: 0.81,
    text11: 0.58,
    pop25: 41.19,
    phone26: 0.91,
    pew: [9.8, 2],
    log: k55 * 9.8,
  },
  {
    id: "65+",
    from: 65,
    to: 120,
    pop11: 41.351,
    cell11: 0.56,
    text11: 0.24,
    pop25: 64.617,
    phone26: 0.79,
    pew: [4.7, 2],
    log: k55 * 4.7,
  },
];
const MESSAGES = 0.98; // YouGov 2026: messaging does not apply to 2% of adults
const TEENS_NEWER = 30 / 60; // Pew teens, median a day: 60 in 2011, 30 in 2014-15
const OLDEST_NEWER = 8.13; // sent a day, iPhone logs 2023-24, 21 people of about 76 (UT Austin)

// MATHS
const cdf = (z) => {
  // normal distribution, Zelen & Severo, error < 1e-7
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const p =
    (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) *
    t *
    (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - p : p;
};
const sigmaOf = ([mean, median]) => Math.sqrt(2 * Math.log(mean / median));
const curve = (mean, sigma, people = 1) => ({
  people,
  mean,
  sigma,
  mu: Math.log(mean) - sigma ** 2 / 2,
  median: mean / Math.exp(sigma ** 2 / 2),
});
const above = (x, c) => 1 - cdf((Math.log(x) - c.mu) / c.sigma); // share that sends more than x a day
const total = (cs) => cs.reduce((s, c) => s + c.people, 0);
const aboveAll = (x, cs) => cs.reduce((s, c) => s + c.people * above(x, c), 0) / total(cs);
const meanAll = (cs) => cs.reduce((s, c) => s + c.people * c.mean, 0) / total(cs);
const at = (share, cs) => {
  // texts a day at the top `share`
  let lo = 1e-4;
  let hi = 1e5;
  for (let i = 0; i < 80; i++) {
    const m = Math.sqrt(lo * hi);
    aboveAll(m, cs) > share ? (lo = m) : (hi = m);
  }
  return lo;
};

// MODEL 2026
const bestOf = Object.fromEntries(Object.entries(F).map(([k, v]) => [k, v[1]]));
const corner = (i) => ({ ...bestOf, ownShare: F.ownShare[i], panel: F.panel[i], change: F.change[i] });
const sigmas = G.map((g) => sigmaOf(g.pew));
sigmas[5] = (sigmas[3] + sigmas[4]) / 2; // 55-64 now were 40-49 in 2011; Pew's own 55-64 (median 2) is too rounded to use
const level = (g, f) => (g.log / (365 / 12)) * (g.bills ? f.ownShare : f.panel); // sent a day, 2011-12
const newer = (i, f) => (i === 0 ? TEENS_NEWER : i === 6 ? OLDEST_NEWER / level(G[6], bestOf) : 1) ** f.newer;
const model = (f) =>
  G.map((g, i) => ({
    id: g.id,
    from: g.from,
    to: g.to,
    ...curve(level(g, f) * newer(i, f) * f.change, sigmas[i] * f.spread, g.pop25 * g.phone26 * MESSAGES),
  }));

// OUTPUT
const r = (x, d = 1) => +x.toFixed(d);
const pct = (x) => r(100 * x, x < 0.001 ? 3 : x < 0.01 ? 2 : 1);
const tops = (cs) => Object.fromEntries([1, 5, 10, 25, 50, 75].map((t) => [`top${t}%`, +(at(t / 100, cs) * 365).toPrecision(3)]));
const ranks = (n, cs) => ({
  sentInYear: n,
  everybody: pct(aboveAll(n / 365, cs)),
  ...Object.fromEntries(cs.map((c) => [c.id, pct(above(n / 365, c))])),
});
const best = model(bestOf);
const low = model(corner(0));
const high = model(corner(2));
const out = {
  unit: "texts sent per person per day (iMessage, SMS, MMS, RCS; one-to-one and group; no reactions), averaged over a year; US people aged 13 and up who text; 2026 estimate; people in millions",
  groups: best.map((c) => ({
    id: c.id,
    from: c.from,
    to: c.to,
    people: r(c.people),
    median: r(c.median),
    mean: r(c.mean),
    mu: r(c.mu, 4),
    sigma: r(c.sigma, 4),
    sentInYear: tops([c]),
  })),
  everybody: { people: r(total(best)), median: r(at(0.5, best)), mean: r(meanAll(best)), sentInYear: tops(best) },
  examples: [1000, 3000, 6000, 12000, 23897, 50000, 100000].map((n) => ranks(n, best)),
  range: [3000, 12000, 23897].map((n) => ({ sentInYear: n, low: ranks(n, low), best: ranks(n, best), high: ranks(n, high) })),
};

// CHECKS
const say = (...a) => console.log(...a);
console.table(out.groups.map(({ sentInYear, from, to, ...g }) => ({ ...g, ...sentInYear })));
say("everybody", JSON.stringify(out.everybody));
console.table(out.examples);
for (const x of out.range)
  say(
    x.sentInYear,
    "low / best / high: everybody",
    x.low.everybody,
    x.best.everybody,
    x.high.everybody,
    "| 18-24",
    x.low["18-24"],
    x.best["18-24"],
    x.high["18-24"],
  );

const adults11 = G.slice(1).map((g) => curve(g.pew[0], sigmaOf(g.pew), g.pop11 * g.cell11 * g.text11));
say(
  `\n1. Pew 2011 adults rebuilt from the ages: mean ${r(meanAll(adults11))} (Pew 41.5), median ${r(at(0.5, adults11))} (Pew 10), texters ${r(total(adults11))} M (Pew 83% x 73% x 237.667 M = ${r(0.83 * 0.73 * 237.667)} M)`,
);

const quant = (tab, share) => {
  // measured count at the top `share`, read on a log scale inside its bin; tab = [[count, share above], ...]
  const i = tab.findIndex(([, s]) => s <= share);
  if (i < 1) return null;
  const [[a, sa], [b, sb]] = [tab[i - 1], tab[i]];
  return a * (b / a) ** ((sa - share) / (sa - sb));
};
const narrow = (c) => {
  const s = c.sigma * bestOf.spread;
  return curve(c.median * Math.exp(s ** 2 / 2), s, c.people);
}; // same median
const teens11 = curve(167, sigmas[0]);
const bill = [73, 61, 40, 13, 4].map((n, i) => [[10, 20, 50, 100, 200][i] + 0.5, n / 87]);
const tables = [
  // name, measured, curve with Pew's spread, curve with the narrower spread
  [
    "Pew 2011, all adults who text",
    [
      [10.5, 0.5],
      [20.5, 0.35],
      [50.5, 0.16],
      [100.5, 0.07],
      [200.5, 0.04],
    ],
    adults11,
    adults11.map(narrow),
  ],
  [
    "Pew 2011, ages 18-24",
    [
      [100.5, 0.23],
      [200.5, 0.12],
    ],
    [adults11[0]],
    [narrow(adults11[0])],
  ],
  [
    "Pew 2011, teens 12-17",
    [
      [10.5, 0.8],
      [20.5, 0.68],
      [50.5, 0.48],
      [100.5, 0.3],
      [200.5, 0.18],
    ],
    [teens11],
    [narrow(teens11)],
  ],
  ["Phone bills 2012, 87 students 18-24, sent only", bill, [curve(57.7, sigmas[1])], [curve(57.7, sigmas[1] * bestOf.spread)]],
];
say(`2. Log-normal against the published tables: measured | Pew's spread | spread x ${bestOf.spread}`);
for (const [name, tab, a, b] of tables) {
  say("  ", name);
  say(
    "     share above",
    tab.map(([x, s]) => `${x - 0.5} a day: ${pct(s)} | ${pct(aboveAll(x, a))} | ${pct(aboveAll(x, b))}`).join("; "),
  );
  const q = [0.25, 0.1, 0.05].map((s) => [s, quant(tab, s)]).filter(([, m]) => m);
  if (q.length)
    say(
      "     texts a day at",
      q.map(([s, m]) => `top ${s * 100}%: ${r(m, 0)} | ${r(at(s, a), 0)} | ${r(at(s, b), 0)}`).join("; "),
    );
}

const carriers11 = 2.3e12 + 74.5e9 / 1.41; // CTIA 2011: SMS + MMS, sent and received
const people11 = total(adults11) + 25.122 * 0.75;
const pew11 = total(adults11) * meanAll(adults11) + 25.122 * 0.75 * 167;
say(
  `3. Self-reports against carrier totals, 2011: people report ${r(pew11 / 1000, 2)} B a day, carriers counted ${r(carriers11 / 365e9, 2)} B: factor ${r(carriers11 / 365e6 / pew11, 2)}`,
);
say(
  `   Self-reports against logs: Norway ${r(3.95 / 6.2, 2)}; US teens ${r(3417 / (365 / 12) / 167, 2)}; US students, medians ${r(
    quant(bill, 0.5) /
      quant(
        [
          [50.5, 54 / 87],
          [100.5, 37 / 87],
        ],
        0.5,
      ),
    2,
  )}`,
);
say(
  `4. Level 2011-12, ages 18-24, sent a day: panel x ${bestOf.panel} = ${r(level(G[1], bestOf))}; student phone bills 57.7; Pew x 0.5 = ${r(109.5 / 2)}; Pew x 0.5 x ${SELF_REPORT} = ${r((109.5 / 2) * SELF_REPORT)}`,
);
say(
  `5. Newer logs, sent a day: ages 18-34 model ${r(meanAll(best.slice(1, 3)))}, WhatsApp 38.47; 65+ model ${r(best[6].mean)}, iPhone ${OLDEST_NEWER}; all ages model ${r(meanAll(best))}, US Android panel 2015 ${32 / 2} (half of 32)`,
);
say(
  `   Far below the model: US students on Android 13.51, model 18-24 ${r(best[1].mean)}. At 13.51, 23,897 a year would be the top ${pct(above(23897 / 365, curve(13.51, best[1].sigma)))}% of 18-24`,
);
say(
  `   Own share in newer logs: WhatsApp ${r(38.47 / 145.22, 2)}; US students, Android ${r(13.51 / (13.51 + 18.45), 2)}; age 76, iPhone ${r(8.13 / (8.13 + 14.4), 2)}`,
);
say(
  `6. Spread in logs (sigma from SD / mean): student bills ${r(Math.sqrt(Math.log(1 + (59.2 / 57.7) ** 2)), 2)}; US students, Android ${r(Math.sqrt(Math.log(1 + (18.35 / 13.51) ** 2)), 2)}; Pew 18-24 ${r(sigmas[1], 2)}, used ${r(best[1].sigma, 2)}`,
);
const T = (cs) => r((total(cs) * meanAll(cs)) / 1000);
say(
  `7. All US texts sent a day: 2011 carriers ${r(carriers11 / 2 / 365e9)} B = ${r(carriers11 / 2 / 365e6 / people11)} a person; model 2026 low ${T(low)}, best ${T(best)}, high ${T(high)} B = ${r(meanAll(best))} a person`,
);
say(
  `   Known parts: SMS + MMS 2024, sent side at most ${r(2.2e12 / 2 / 365e9)} B; RCS 2025 more than 1 B; iMessage not published`,
);
say("8. One choice at a time, 23,897 a year (everybody, 18-24):");
for (const [f, v] of Object.entries(F))
  for (const i of [0, 2]) {
    const m = model({ ...bestOf, [f]: v[i] });
    say("  ", f, v[i], pct(aboveAll(23897 / 365, m)), pct(above(23897 / 365, m[1])));
  }

// THE APP takes the friendly end of the range. By age: [age in the middle of the group, texts sent a day by the person in
// the middle, sigma] of the low result.
const MID = { "13-17": 15, "18-24": 21, "25-34": 29.5, "35-44": 39.5, "45-54": 49.5, "55-64": 59.5, "65+": 75 };
say("\nsrc/rank.js, AGES: " + JSON.stringify(low.map((c) => [MID[c.id], +c.median.toFixed(2), +c.sigma.toFixed(3)])));

// WORLDWIDE, from large totals: texts sent a day by everybody / people with a phone.
const SMS = 16e6 * 60 * 24; // all SMS: 16 million a minute (Domo, Data Never Sleeps 10, 2022)
const COMPANIES = 1.26e12 / 365; // of these from companies (Mobilesquared, 2024)
// iMessage: 12 million a minute (Domo, Data Never Sleeps 9, 2021); Apple's own number, 200,000 a second, is a peak
const IMESSAGE = 12e6 * 60 * 24;
const PHONES = 5.8e9; // people with a phone (GSMA, The Mobile Economy 2026)
const world = {
  low: (6.8e12 / 365 - COMPANIES + IMESSAGE / 2) / PHONES,
  best: (SMS - COMPANIES + IMESSAGE) / PHONES,
  high: (SMS + IMESSAGE) / PHONES,
}; // low: an older SMS total, and half of the iMessage peak
const usSigma = Math.sqrt(2 * Math.log(meanAll(best) / at(0.5, best))); // the spread of the whole US, all ages together
say(
  `Worldwide, texts sent a day per person with a phone: low ${r(world.low, 2)}, best ${r(world.best, 2)}, high ${r(world.high, 2)}; sigma ${r(usSigma, 3)}`,
);
for (const [k, mean] of Object.entries(world))
  say(
    `   ${k}: the person in the middle sends ${r(curve(mean, usSigma).median, 2)}; top % at 700, 6000, 24000 a year: ${[700, 6000, 24000].map((n) => pct(above(n / 355, curve(mean, usSigma)))).join(", ")}`,
  );
say("src/rank.js, WORLD: " + JSON.stringify([r(curve(world.low, usSigma).median, 2), r(usSigma, 3)]));
