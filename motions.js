// Each motion turns a page and a coin into a drawing plus a list of coin
// positions, one per photo, evenly spaced in time. All lengths are millimeters.
(function (root) {
  "use strict";

  const COINS = {
    penny: { name: "Penny", diameter: 19.05 },
    dime: { name: "Dime", diameter: 17.91 },
    nickel: { name: "Nickel", diameter: 21.21 },
    quarter: { name: "Quarter", diameter: 24.26 },
  };
  const PAPERS = {
    letter: { name: "US Letter", width: 279.4, height: 215.9, css: "11in 8.5in" },
    a4: { name: "A4", width: 297, height: 210, css: "297mm 210mm" },
  };
  const MARGIN = 12;
  // Gap between the coin's edge and the printed circle, so the line stays visible.
  const CLEARANCE = 0.5;

  const f = (n) => n.toFixed(2);
  const line = (x1, y1, x2, y2, w = 0.4) =>
    `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke-width="${w}"/>`;
  const path = (d, attrs = "") => `<path d="${d}" ${attrs}/>`;
  const polyline = (points, attrs = "") =>
    path("M" + points.map((p) => `${f(p.x)} ${f(p.y)}`).join("L"), attrs);

  /**
   * Splits a path into photos. `points` is a dense polyline and `speed(i)` is
   * the relative speed at point i. Returns a function from a fraction of the
   * total travel time (0 to 1) to a position.
   */
  function travel(points, speed) {
    const time = [0];
    for (let i = 1; i < points.length; i++) {
      const d = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
      time.push(time[i - 1] + (2 * d) / (speed(i) + speed(i - 1)));
    }
    const total = time[time.length - 1];
    return (fraction) => {
      const t = fraction * total;
      let i = 1;
      while (i < time.length - 1 && time[i] < t) i++;
      const u = (t - time[i - 1]) / (time[i] - time[i - 1]);
      const a = points[i - 1], b = points[i];
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
    };
  }

  const inOrder = (spots) => spots.map((_, i) => i);

  const cloud = (x, y, s) =>
    path(
      `M${f(x)} ${f(y)}h${f(20 * s)}a${f(4 * s)} ${f(4 * s)} 0 0 0 ${f(-1 * s)} ${f(-8 * s)}` +
        `a${f(6 * s)} ${f(6 * s)} 0 0 0 ${f(-11 * s)} ${f(-3 * s)}` +
        `a${f(5 * s)} ${f(5 * s)} 0 0 0 ${f(-8 * s)} ${f(3 * s)}a${f(4 * s)} ${f(4 * s)} 0 0 0 0 ${f(8 * s)}z`,
    );
  const pine = (x, y, s) =>
    path(
      `M${f(x)} ${f(y - 18 * s)}l${f(4 * s)} ${f(6 * s)}h${f(-2 * s)}l${f(4 * s)} ${f(6 * s)}h${f(-5 * s)}v${f(6 * s)}` +
        `h${f(-2 * s)}v${f(-6 * s)}h${f(-5 * s)}l${f(4 * s)} ${f(-6 * s)}h${f(-2 * s)}z`,
    );
  const grass = (x, y) => path(`M${f(x - 2)} ${f(y - 3)}L${f(x)} ${f(y)}V${f(y - 4)}M${f(x)} ${f(y)}L${f(x + 2)} ${f(y - 3)}`);

  function racetrack(page, coin, detail) {
    const photos = [24, 36, 48][detail];
    const trackWidth = coin.diameter + 8;
    const cx = page.width / 2, cy = page.height / 2 + 12;
    const reach = page.width / 2 - MARGIN - trackWidth / 2 - 4;
    const R = reach * 0.37, c = reach - R;
    const tangent = Math.acos(R / c);
    const half = Math.sqrt(c * c - R * R);
    const sweep = 2 * Math.PI - 2 * tangent;

    // One lobe, from the crossing, around the end, and back to the crossing.
    const STEPS = 600;
    const lobe = (side) => {
      const points = [], along = [];
      const start = Math.PI - tangent; // angle from lobe center to first tangent point
      const at = (angle) => ({ x: side * (c + R * Math.cos(angle)), y: R * Math.sin(angle) });
      const enter = at(start), leave = at(start - sweep);
      const push = (p, straightness) => {
        points.push({ x: cx + p.x, y: cy + p.y });
        along.push(straightness);
      };
      for (let i = 0; i < STEPS; i++) push({ x: (enter.x * i) / STEPS, y: (enter.y * i) / STEPS }, 1 - i / STEPS);
      for (let i = 0; i < STEPS; i++) push(at(start - (sweep * i) / STEPS), 0);
      for (let i = 0; i < STEPS; i++) push({ x: leave.x * (1 - i / STEPS), y: leave.y * (1 - i / STEPS) }, i / STEPS);
      return { points, along };
    };
    const right = lobe(1), left = lobe(-1);
    // Begin the lap halfway around the left curve, where the finish line is.
    const mid = STEPS + STEPS / 2;
    const roll = (key) => [...left[key].slice(mid), ...right[key], ...left[key].slice(0, mid + 1)];
    const points = roll("points"), straightness = roll("along");
    const speed = (i) => 1 + 2 * (0.5 - 0.5 * Math.cos(Math.PI * straightness[i]));

    const at = travel(points, speed);
    const spots = [];
    // The half-step offset keeps the two passes from landing on the same spot at the crossing.
    for (let k = 0; k < photos; k++) spots.push(at((k + 0.5) / photos));

    const curbs = [left, right].map((l) =>
      polyline(l.points.slice(STEPS, 2 * STEPS), `stroke-width="${f(trackWidth + 5)}" stroke-dasharray="4 4" stroke="#999"`));
    const whole = polyline(points).replace("/>", "");
    let finish = "";
    const fx = cx - c - R - trackWidth / 2, cell = trackWidth / 8;
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 2; j++)
        if ((i + j) % 2) finish += `<rect x="${f(fx + i * cell)}" y="${f(cy + (j - 1) * cell)}" width="${f(cell)}" height="${f(cell)}" fill="#bbb" stroke="none"/>`;
    const scene =
      curbs.join("") +
      `${whole} stroke-width="${f(trackWidth)}"/>` +
      `${whole} stroke-width="${f(trackWidth - 1)}" stroke="#fff"/>` +
      finish +
      pine(cx - 9, cy - R - 2, 1.1) + pine(cx + 5, cy - R + 1, 0.8) +
      pine(cx + 10, cy + R + 16, 1.1) + pine(cx - 6, cy + R + 18, 0.8);
    return { spots, order: inOrder(spots), loops: true, scene };
  }

  function pendulum(page, coin, detail, blank) {
    const steps = [6, 8, 12][detail]; // photos for one swing across
    const px = page.width / 2, py = 32;
    const length = page.height - py - MARGIN - coin.diameter / 2 - 18;
    const swing = (50 * Math.PI) / 180;
    const spots = [];
    for (let k = 0; k <= steps; k++) {
      const angle = -swing * Math.cos((Math.PI * k) / steps);
      spots.push({ x: px + length * Math.sin(angle), y: py + length * Math.cos(angle) });
    }
    const order = inOrder(spots);
    for (let k = steps - 1; k > 0; k--) order.push(k);

    const r = coin.diameter / 2 + CLEARANCE;
    // The strings would give the spacing away on a blank sheet.
    const strings = (blank ? spots.slice(0, 1) : spots).map((s) => {
      const u = 1 - r / length;
      return line(px, py, px + (s.x - px) * u, py + (s.y - py) * u, 0.25);
    });
    const arc = [];
    for (let i = -50; i <= 50; i++) {
      const a = (i * Math.PI) / 180, l = length + r + 5;
      arc.push({ x: px + l * Math.sin(a), y: py + l * Math.cos(a) });
    }
    let hatch = "";
    for (let x = px - 26; x < px + 28; x += 4) hatch += line(x, py - 6, x + 4, py - 11, 0.3);
    const scene =
      strings.join("") + polyline(arc, 'stroke-width="0.3" stroke-dasharray="1.5 2"') +
      line(px - 28, py - 6, px + 32, py - 6, 0.7) + hatch +
      `<circle cx="${f(px)}" cy="${f(py)}" r="2.2" fill="#fff" stroke-width="0.6"/>` +
      line(px, py - 6, px, py - 2.2, 0.8);
    return { spots, order, loops: true, scene };
  }

  function bounce(page, coin, detail) {
    // Photos from the drop to the floor, then photos in each bounce. A bounce
    // that lasts n photos rises in proportion to n squared, as under gravity.
    const [drop, ...bounces] = [[4, 6, 4, 2], [5, 8, 6, 4], [7, 12, 8, 6]][detail];
    const r = coin.diameter / 2 + CLEARANCE;
    const floor = page.height - MARGIN - 12;
    const height = floor - r - 48 - r;
    const total = drop + bounces.reduce((a, b) => a + b, 0);
    const x0 = MARGIN + r + 4, dx = (page.width - 2 * x0) / total;
    const position = (t) => {
      let start = -drop, n = 2 * drop;
      for (const b of bounces) {
        if (t <= start + n) break;
        start += n;
        n = b;
      }
      const u = (t - start) / n;
      const top = height * (n / (2 * drop)) ** 2;
      return { x: x0 + dx * t, y: floor - r - top * 4 * u * (1 - u) };
    };
    const spots = [], curve = [];
    for (let t = 0; t <= total; t++) spots.push(position(t));
    for (let i = 0; i <= total * 20; i++) curve.push(position(i / 20));
    let ground = line(MARGIN, floor, page.width - MARGIN, floor, 0.7);
    for (let x = MARGIN + 5; x < page.width - MARGIN - 6; x += 9) ground += line(x, floor + 5, x + 4, floor + 1, 0.3);
    const scene = ground + polyline(curve, 'stroke-width="0.3" stroke-dasharray="1.5 2"') +
      cloud(page.width * 0.5, 66, 1.3) + cloud(page.width * 0.76, 88, 0.9);
    return { spots, order: inOrder(spots), loops: false, scene };
  }

  function coaster(page, coin, detail) {
    const photos = [16, 22, 30][detail];
    const r = coin.diameter / 2 + CLEARANCE;
    const ground = page.height - MARGIN - 6;
    const x0 = MARGIN + r + 2;
    const scale = (page.width - 2 * x0) / 238;
    const low = ground - r - 14;
    // Track shape: [width, height at the end], joined by smooth cosine curves.
    const pieces = [[8, 78], [78, 0], [66, 46], [66, 0], [20, 0]];
    const points = [];
    let x = x0, h = 78;
    for (const [w, end] of pieces) {
      for (let i = 0; i < 300; i++) {
        const u = i / 300;
        points.push({ x: x + w * scale * u, y: low - (h + (end - h) * (0.5 - 0.5 * Math.cos(Math.PI * u))) });
      }
      x += w * scale;
      h = end;
    }
    points.push({ x, y: low });
    // Energy is conserved: speed squared grows with the distance fallen.
    const speed = (i) => Math.sqrt(0.09 + (0.91 * (points[i].y - points[0].y)) / 78);
    const at = travel(points, speed);
    const spots = [];
    for (let k = 0; k < photos; k++) spots.push(at(k / (photos - 1)));

    const offset = (d) => points.map((p, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      return { x: p.x - ((b.y - a.y) / l) * d, y: p.y + ((b.x - a.x) / l) * d };
    });
    const rail = offset(r + 0.6), under = offset(r + 3.6);
    let frame = "";
    for (let i = 0; i < rail.length; i += 25) frame += line(rail[i].x, rail[i].y, under[i].x, under[i].y, 0.3);
    let last = null;
    for (const p of under) {
      if (last && p.x - last.x < 12) continue;
      frame += line(p.x, p.y, p.x, ground, 0.35);
      if (last) frame += line(last.x, last.y, p.x, ground, 0.2);
      last = p;
    }
    const scene = frame + polyline(rail, 'stroke-width="0.7"') + polyline(under, 'stroke-width="0.5"') +
      line(MARGIN, ground, page.width - MARGIN, ground, 0.6) +
      cloud(page.width * 0.42, 72, 1.3) + cloud(page.width * 0.72, 88, 1) +
      grass(page.width - MARGIN - 3, ground) + grass(MARGIN + 3, ground);
    return { spots, order: inOrder(spots), loops: false, scene };
  }

  const MOTIONS = {
    racetrack: { title: "Figure-eight racetrack", question: "Where does the coin speed up? Look at the gaps between the circles.", build: racetrack },
    pendulum: { title: "Pendulum", question: "Where is the coin slowest? Go across, then use the same circles to come back.", build: pendulum },
    bounce: { title: "Bouncing ball", question: "Which way is the coin moving in each photo? Where does it almost stop?", build: bounce },
    coaster: { title: "Roller coaster", question: "What happens to the gaps when the coin goes downhill? And uphill?", build: coaster },
  };

  /**
   * Builds one sheet. `detail` is 0, 1, or 2 (fewer to more photos). When
   * `blank` is true the circles are left out, except the first.
   * Returns the SVG markup, plus `film`: the coin's position in each photo.
   */
  function sheet({ motion, coin, paper, detail, blank }) {
    const page = PAPERS[paper], c = COINS[coin], m = MOTIONS[motion];
    const { spots, order, loops, scene } = m.build(page, c, detail, blank);
    const r = c.diameter / 2 + CLEARANCE;
    const numbers = spots.map(() => []);
    order.forEach((spot, photo) => numbers[spot].push(photo + 1));
    const circles = spots.map((s, i) => {
      if (blank && i > 0) return "";
      return `<circle cx="${f(s.x)}" cy="${f(s.y)}" r="${f(r)}" stroke-width="${i === 0 ? 0.9 : 0.4}"/>`;
    });
    const labels = spots.map((s, i) => {
      if (blank && i > 0) return "";
      const text = numbers[i].join(" · ");
      const size = numbers[i].length > 1 ? 3 : 3.8;
      return `<text x="${f(s.x)}" y="${f(s.y + size * 0.36)}" font-size="${size}" text-anchor="middle" class="number">${text}</text>`;
    });
    const tx = page.width - MARGIN - r, ty = MARGIN + r;
    const rx = tx - r - 56;
    const question = blank ? "Draw your own circles! Trace the coin where it should be in each photo." : m.question;
    const tester =
      `<circle cx="${f(tx)}" cy="${f(ty)}" r="${f(r)}" stroke-width="0.4" stroke-dasharray="1.2 1"/>` +
      `<text x="${f(tx)}" y="${f(ty - 0.3)}" font-size="2.6" text-anchor="middle">${c.name}</text>` +
      `<text x="${f(tx)}" y="${f(ty + 3)}" font-size="2.6" text-anchor="middle">fits here?</text>` +
      line(rx, MARGIN + 3, rx + 50, MARGIN + 3) + line(rx, MARGIN + 1, rx, MARGIN + 5) + line(rx + 50, MARGIN + 1, rx + 50, MARGIN + 5) +
      `<text x="${f(rx + 25)}" y="${f(MARGIN + 8)}" font-size="2.6" text-anchor="middle">5 cm when printed at 100%</text>`;
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${page.width} ${page.height}" width="${page.width}mm" height="${page.height}mm" ` +
      `fill="none" stroke="#111" stroke-width="0.4" stroke-linecap="butt" stroke-linejoin="round" font-family="system-ui, sans-serif">` +
      `<style>text{fill:#111;stroke:none}.number{font-weight:600;paint-order:stroke;stroke:#fff;stroke-width:1px}</style>` +
      `<g id="scene">${scene}</g>${circles.join("")}${labels.join("")}` +
      `<text x="${MARGIN}" y="${MARGIN + 6}" font-size="7" font-weight="700">${m.title}</text>` +
      `<text x="${MARGIN}" y="${MARGIN + 12}" font-size="3.4">${question.replace(/([.?!]) /, `$1</text><text x="${MARGIN}" y="${MARGIN + 17}" font-size="3.4">`)}</text>` +
      tester +
      `<circle id="coin" r="${f(c.diameter / 2)}" fill="#c77b3b" stroke="#7a431a" stroke-width="0.6" visibility="hidden"/></svg>`;
    return { svg, film: order.map((i) => spots[i]), spots, loops, radius: r, page };
  }

  root.StopMotion = { COINS, PAPERS, MOTIONS, MARGIN, sheet };
})(globalThis);
