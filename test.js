// Run with: node --test
const test = require("node:test");
const assert = require("node:assert");
require("./motions.js");
const { COINS, PAPERS, MOTIONS, MARGIN, sheet } = StopMotion;

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const gaps = (film) => film.slice(1).map((p, i) => gap(p, film[i]));
const build = (motion, extra = {}) =>
  sheet({ motion, coin: "penny", paper: "letter", detail: 1, blank: false, ...extra });

for (const motion of Object.keys(MOTIONS))
  for (const coin of Object.keys(COINS))
    for (const paper of Object.keys(PAPERS))
      for (const detail of [0, 1, 2])
        test(`${motion}, ${coin}, ${paper}, detail ${detail}: circles are on the page and tell apart`, () => {
          const { spots, radius, page } = build(motion, { coin, paper, detail });
          spots.forEach((s, i) => {
            assert.ok(s.x - radius >= MARGIN && s.x + radius <= page.width - MARGIN, `circle ${i + 1} x`);
            assert.ok(s.y - radius >= MARGIN && s.y + radius <= page.height - MARGIN, `circle ${i + 1} y`);
            // The coin tester is in the top right corner.
            const tester = { x: page.width - MARGIN - radius, y: MARGIN + radius };
            assert.ok(gap(s, tester) > 2 * radius, `circle ${i + 1} overlaps the coin tester`);
            for (let j = 0; j < i; j++) assert.ok(gap(s, spots[j]) >= 4, `circles ${j + 1} and ${i + 1}: ${gap(s, spots[j])}`);
          });
        });

test("racetrack: fastest at the crossing, slowest on the curves", () => {
  const { film, page } = build("racetrack");
  const g = gaps(film);
  const middle = (i) => Math.abs((film[i].x + film[i + 1].x) / 2 - page.width / 2);
  assert.ok(middle(g.indexOf(Math.max(...g))) < 5);
  assert.ok(middle(g.indexOf(Math.min(...g))) > 50);
  assert.ok(Math.max(...g) > 2 * Math.min(...g));
});

test("pendulum: slow at the ends, fast in the middle, and returns along the same circles", () => {
  const { film, spots } = build("pendulum");
  const g = gaps(spots);
  for (let i = 1; i < g.length / 2; i++) assert.ok(g[i] > g[i - 1]);
  assert.strictEqual(film.length, 2 * (spots.length - 1));
  assert.deepStrictEqual(film[film.length - 1], film[1]);
});

test("bounce: constant acceleration in the air, and each bounce is lower", () => {
  const { film } = build("bounce");
  const y = film.map((p) => p.y);
  const accel = (i) => y[i + 1] - 2 * y[i] + y[i - 1];
  for (const i of [2, 3, 4, 7, 9, 12, 15, 17, 21]) assert.ok(Math.abs(accel(i) - accel(1)) < 1e-6, `photo ${i + 1}`);
  assert.ok(y[0] < y[9] && y[9] < y[16] && y[16] < y[21]);
});

test("coaster: faster at the bottom than at the top of either hill", () => {
  const { film } = build("coaster");
  const g = gaps(film);
  const lowest = film.reduce((best, p, i) => (p.y > film[best].y + 0.01 ? i : best), 0);
  assert.ok(g[lowest - 1] > 2 * g[0]);
});

test("pendulum: a blank sheet shows only the first string", () => {
  const strings = (blank) => build("pendulum", { blank }).svg.match(/stroke-width="0.25"/g).length;
  assert.strictEqual(strings(false), 9);
  assert.strictEqual(strings(true), 1);
});
