// Run with: node --test
const test = require("node:test");
const assert = require("node:assert");
require("./motions.js");
const { COINS, PAPERS, MOTIONS, MARGIN, sheet } = StopMotion;

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const gaps = (film) => film.slice(1).map((p, i) => gap(p, film[i]));
const build = (motion, extra = {}) =>
  sheet({ motion, coin: "penny", paper: "letter", detail: 1, blank: false, ...extra });
const one = (motion) => { const s = build(motion); return { ...s.coins[0], page: s.page }; };

for (const motion of Object.keys(MOTIONS))
  for (const coin of Object.keys(COINS))
    for (const paper of Object.keys(PAPERS))
      for (const detail of [0, 1, 2])
        test(`${motion}, ${coin}, ${paper}, detail ${detail}: circles are on the page and tell apart`, () => {
          const { coins, photos, radius, page } = build(motion, { coin, paper, detail });
          for (const { film } of coins) assert.strictEqual(film.length, photos);
          for (let k = 0; coins.length > 1 && k < photos; k++)
            assert.ok(gap(coins[0].film[k], coins[1].film[k]) >= COINS[coin].diameter, `coins collide in photo ${k + 1}`);
          for (const { spots } of coins) spots.forEach((s, i) => {
            assert.ok(s.x - radius >= MARGIN && s.x + radius <= page.width - MARGIN, `circle ${i + 1} x`);
            assert.ok(s.y - radius >= MARGIN && s.y + radius <= page.height - MARGIN, `circle ${i + 1} y`);
            // The coin tester is in the top right corner.
            const tester = { x: page.width - MARGIN - radius, y: MARGIN + radius };
            assert.ok(gap(s, tester) > 2 * radius, `circle ${i + 1} overlaps the coin tester`);
            for (let j = 0; j < i; j++) assert.ok(gap(s, spots[j]) >= 4, `circles ${j + 1} and ${i + 1}: ${gap(s, spots[j])}`);
          });
        });

test("racetrack: fastest at the crossing, slowest on the curves", () => {
  const { film, page } = one("racetrack");
  const g = gaps(film);
  const middle = (i) => Math.abs((film[i].x + film[i + 1].x) / 2 - page.width / 2);
  assert.ok(middle(g.indexOf(Math.max(...g))) < 5);
  assert.ok(middle(g.indexOf(Math.min(...g))) > 50);
  assert.ok(Math.max(...g) > 2 * Math.min(...g));
});

test("pendulum: slow at the ends, fast in the middle, and returns along the same circles", () => {
  const { film, spots } = one("pendulum");
  const g = gaps(spots);
  for (let i = 1; i < g.length / 2; i++) assert.ok(g[i] > g[i - 1]);
  assert.strictEqual(film.length, 2 * (spots.length - 1));
  assert.deepStrictEqual(film[film.length - 1], film[1]);
});

test("bounce: constant acceleration in the air, and each bounce is lower", () => {
  const { film } = one("bounce");
  const y = film.map((p) => p.y);
  const accel = (i) => y[i + 1] - 2 * y[i] + y[i - 1];
  for (const i of [2, 3, 4, 7, 9, 12, 15, 17, 21]) assert.ok(Math.abs(accel(i) - accel(1)) < 1e-6, `photo ${i + 1}`);
  assert.ok(y[0] < y[9] && y[9] < y[16] && y[16] < y[21]);
});

test("coaster: faster at the bottom than at the top of either hill", () => {
  const { film } = one("coaster");
  const g = gaps(film);
  const lowest = film.reduce((best, p, i) => (p.y > film[best].y + 0.01 ? i : best), 0);
  assert.ok(g[lowest - 1] > 2 * g[0]);
});

test("pendulum: a blank sheet shows only the first string", () => {
  const strings = (blank) => build("pendulum", { blank }).svg.match(/stroke-width="0.25"/g).length;
  assert.strictEqual(strings(false), 9);
  assert.strictEqual(strings(true), 1);
});

test("race: same start and finish photo, but the speedy coin is behind until the end", () => {
  const [steady, speedy] = build("race").coins.map((c) => c.film);
  const last = steady.length - 1;
  assert.ok(Math.abs(steady[0].x - speedy[0].x) < 1e-6 && Math.abs(steady[last].x - speedy[last].x) < 1e-6);
  for (let k = 1; k < last; k++) assert.ok(speedy[k].x < steady[k].x);
});

test("stop sign: slows, waits, then speeds up", () => {
  const g = gaps(one("stopSign").film);
  const still = g.flatMap((d, i) => (d === 0 ? [i] : []));
  assert.strictEqual(still.length, 7);
  assert.strictEqual(still[6] - still[0], 6);
  for (let i = 1; i < still[0]; i++) assert.ok(g[i] <= g[i - 1] + 1e-6);
  for (let i = still[6] + 2; i < g.length; i++) assert.ok(g[i] >= g[i - 1] - 1e-6);
});

test("billiards: one coin moves at a time, and the second leaves at the first's speed", () => {
  const [a, b] = build("billiards").coins.map((c) => gaps(c.film));
  a.forEach((d, i) => assert.ok((d === 0) !== (b[i] === 0), `photo ${i + 2}`));
  const crash = a.indexOf(0);
  assert.ok(Math.abs(b[crash] - a[crash - 1]) < 1e-6);
});

test("mouse: freezes twice and finishes with the biggest steps", () => {
  const g = gaps(one("mouse").film);
  assert.strictEqual(g.filter((d, i) => d === 0 && g[i - 1] !== 0).length, 2);
  assert.strictEqual(g.indexOf(Math.max(...g)), g.length - 1);
});

test("frog: backs up before it leaps forward", () => {
  const { film } = one("frog");
  assert.ok(Math.min(...film.map((p) => p.x)) < film[0].x - 10);
  assert.ok(film[film.length - 1].x > film[0].x + 100);
});

test("orbit: fastest near the sun, slowest far away", () => {
  const { film, page } = one("orbit");
  // The far end is photo 1 and the near end is halfway around.
  const far = film[0], near = film[film.length / 2];
  const a = (near.x - far.x) / 2, sun = { x: page.width / 2 + 0.62 * a, y: near.y };
  const g = gaps(film);
  assert.ok(Math.max(...g) > 3 * Math.min(...g));
  assert.ok(Math.abs(g.indexOf(Math.max(...g)) - film.length / 2) <= 1);
  assert.ok(gap(near, sun) < gap(far, sun) / 3);
});

test("loop: slowest at the top", () => {
  const { film } = one("loop");
  const g = gaps(film);
  const top = film.reduce((best, p, i) => (p.y < film[best].y ? i : best), 0);
  assert.ok(Math.abs(g.indexOf(Math.min(...g)) - top) <= 1);
});
