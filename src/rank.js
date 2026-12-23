// How much a year of texts is, next to other people. An estimate, and it says so: nobody publishes such numbers. The sources,
// the steps and how sure it is are in docs/how-it-counts.md and docs/rank.md; `node scripts/rank.mjs` prints the lines below.
// Compared are the texts sent a day, to one person and to groups, on a curve that is lopsided like income (log-normal).
/** For people in the US who text, by age: what the one in the middle sends a day, and how wide the curve is. */
const AGES = [
  [15, 10.92, 1.288],
  [21, 16.03, 1.127],
  [29.5, 9.14, 1.093],
  [39.5, 4.61, 1.242],
  [49.5, 3.01, 1.172],
  [59.5, 2.18, 1.207],
  [75, 1.59, 1.177],
];
/** For everybody in the world with a phone. Most of them write in other apps. */
const WORLD = [1.52, 1.408];

/** The share of a normal curve above z (Abramowitz and Stegun, 26.2.17). */
function above(z) {
  if (z < 0) return 1 - above(-z);
  const t = 1 / (1 + 0.2316419 * z);
  return (
    (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) *
    t *
    (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  );
}
/** The curve of one age: between the middles of two groups it moves evenly from one to the other. */
function curveAt(age) {
  const i = AGES.findIndex(([a]) => a >= age);
  if (i < 1) return AGES.at(i).slice(1); // younger than the first or older than the last
  const [a, m, s] = AGES[i - 1];
  const [b, n, u] = AGES[i];
  const k = (age - a) / (b - a);
  return [m * (n / m) ** k, s + (u - s) * k];
}

/** Whole years since a birthday. */
export function ageOf(born, now = Date.now()) {
  const a = new Date(born);
  const b = new Date(now);
  return b.getFullYear() - a.getFullYear() - (b.getMonth() * 100 + b.getDate() < a.getMonth() * 100 + a.getDate() ? 1 : 0);
}

/** Where a year stands: among people of the reader's age when their own card in Contacts knows it, else worldwide.
 *  text: the one line for the card. Never top 0% and never harder than 100%; the lower half is turned around, so that everybody
 *  has something to show. */
export function rankOf({ sent, days }, age = null) {
  const known = age >= 13 && age <= 110 ? age : null;
  const [middle, sigma] = known ? curveAt(known) : WORLD;
  const perDay = sent / Math.max(1, days);
  const share = perDay > 0 ? above(Math.log(perDay / middle) / sigma) : 1;
  const hard = share > 0.5;
  const n = hard ? Math.min(99, Math.round(share * 100)) : Math.max(1, Math.round(share * 100));
  return {
    age: known,
    perDay,
    middle,
    share,
    hard,
    n,
    text: hard
      ? `harder to reach than ${n}% of ${known ? `${known}-year-olds` : "the world"}`
      : `top ${n}% texter ${known ? `for age ${known}` : "worldwide"}`,
  };
}
