// Each motion turns a page and a coin into a drawing plus a list of coin
// positions, one per photo, evenly spaced in time. All lengths are millimeters.
(function (root) {
  "use strict";

  const COINS = {
    penny: { name: "Penny", diameter: 19.05 },
    dime: { name: "Dime", diameter: 17.91 },
    nickel: { name: "Nickel", diameter: 21.21 },
    quarter: { name: "Quarter", diameter: 24.26 },
    dollar: { name: "Small dollar", diameter: 26.49 },
    half: { name: "Half dollar", diameter: 30.61 },
    bigDollar: { name: "Large dollar", diameter: 38.1 },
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
    const TOP_SPEED = 7; // at the crossing, compared with the curves
    const speed = (i) => 1 + (TOP_SPEED - 1) * (0.5 - 0.5 * Math.cos(Math.PI * straightness[i]));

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
      pine(cx + 8, cy + R + 3 + trackWidth / 2, 1.1) + pine(cx - 7, cy + R + 5 + trackWidth / 2, 0.8);
    return { coins: [{ spots, order: inOrder(spots) }], loops: true, scene };
  }

  function pendulum(page, coin, detail, blank) {
    const steps = [6, 8, 10][detail]; // photos for one swing across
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
    return { coins: [{ spots, order }], loops: true, scene };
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
    return { coins: [{ spots, order: inOrder(spots) }], loops: false, scene };
  }

  function coaster(page, coin, detail) {
    const photos = [14, 18, 20][detail];
    const r = coin.diameter / 2 + CLEARANCE;
    const ground = page.height - MARGIN - 6;
    const x0 = MARGIN + r + 2;
    const scale = (page.width - 2 * x0) / 238;
    const low = ground - r - 14;
    // Bigger coins get lower hills, because the rail under a coin on a sharp
    // hilltop would have to bend tighter than the coin is wide.
    const tall = 78 * Math.min(1, 14 / (r + 3.6));
    // Track shape: [width, height at the end], joined by smooth cosine curves.
    const pieces = [[4, tall], [82, 0], [66, tall * 0.59], [66, 0], [20, 0]];
    const points = [];
    let x = x0, h = tall;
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
    const speed = (i) => Math.sqrt(0.05 + (0.95 * (points[i].y - points[0].y)) / tall);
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
    return { coins: [{ spots, order: inOrder(spots) }], loops: false, scene };
  }

  const steps = (start, sizes) => sizes.reduce((xs, d) => [...xs, xs[xs.length - 1] + d], [start]);
  const repeat = (value, n) => Array(n).fill(value);
  const checkers = (x, y, columns, rows, cell) => {
    let out = "";
    for (let i = 0; i < columns; i++)
      for (let j = 0; j < rows; j++)
        if ((i + j) % 2) out += `<rect x="${f(x + i * cell)}" y="${f(y + j * cell)}" width="${f(cell)}" height="${f(cell)}" fill="#ccc" stroke="none"/>`;
    return out + `<rect x="${f(x)}" y="${f(y)}" width="${f(columns * cell)}" height="${f(rows * cell)}"/>`;
  };
  const caption = (x, y, text, size = 3.6, anchor = "start") =>
    `<text x="${f(x)}" y="${f(y)}" font-size="${size}" text-anchor="${anchor}">${text}</text>`;
  const star = (x, y, s) =>
    path(`M${f(x)} ${f(y - s)}Q${f(x)} ${f(y)} ${f(x + s)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y + s)}Q${f(x)} ${f(y)} ${f(x - s)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y - s)}z`);

  function race(page, coin, detail) {
    const n = [8, 12, 14][detail];
    const r = coin.diameter / 2 + CLEARANCE;
    const lane = 2 * r + 10;
    const top = 80;
    const x0 = MARGIN + r + 2, D = page.width - 2 * x0;
    const run = (y, ease) => {
      const spots = [];
      for (let k = 0; k <= n; k++) spots.push({ x: x0 + D * ease(k / n), y });
      return { spots, order: inOrder(spots) };
    };
    const coins = [
      run(top + lane / 2, (u) => u),
      // Speeds up from a slow start, not from a standstill, so the first circles stay far enough apart to read.
      run(top + 1.5 * lane, (u) => 0.25 * u + 0.75 * u ** 2.5),
    ];
    const left = MARGIN, right = page.width - MARGIN;
    const cell = lane / 6;
    const finish = page.width - x0 - cell; // centered on the last circle: a tie
    let crowd = "";
    for (let x = left + 6, i = 0; x < right - 4; x += 8, i++) {
      const y = top - 13 - (i % 3) * 1.6;
      crowd += `<circle cx="${f(x)}" cy="${f(y)}" r="2.2"/>` + path(`M${f(x - 3.4)} ${f(top - 4)}v-3a3.4 3.4 0 0 1 6.8 0v3`);
      if (i % 4 === 1) crowd += line(x - 3.4, top - 7, x - 5, y - 3) + line(x + 3.4, top - 7, x + 5, y - 3);
    }
    const scene = crowd + line(left, top - 4, right, top - 4, 0.6) +
      checkers(finish, top, 2, 12, cell) +
      line(left, top, right, top, 0.8) + line(left, top + 2 * lane, right, top + 2 * lane, 0.8) +
      path(`M${left} ${f(top + lane)}H${f(right)}`, 'stroke-width="0.5" stroke-dasharray="6 4"') +
      caption(left, top + 2 * lane + 7, "Top lane: steady coin") +
      caption(left, top + 2 * lane + 13, "Bottom lane: speedy coin") +
      pine(right - 30, top + 2 * lane + 28, 1.1) + pine(right - 14, top + 2 * lane + 26, 0.8) + grass(right - 45, top + 2 * lane + 27);
    return { coins, loops: false, scene };
  }

  function stopSign(page, coin, detail) {
    const [slowing, wait] = [
      [[5, 5, 3, 1.5], 5],
      [[5, 5, 4, 3, 2, 1.4], 8],
      [[5, 5, 5, 4, 3, 2.2, 1.6, 1.2], 12],
    ][detail];
    const r = coin.diameter / 2 + CLEARANCE;
    const x0 = MARGIN + r + 2, D = page.width - 2 * x0;
    const sizes = [...slowing, ...[...slowing].reverse()];
    const unit = D / sizes.reduce((a, b) => a + b, 0);
    const y = page.height - 62;
    const spots = steps(x0, sizes.map((s) => s * unit)).map((x) => ({ x, y }));
    const stop = slowing.length;
    const order = [...inOrder(spots).slice(0, stop), ...repeat(stop, wait), ...inOrder(spots).slice(stop + 1)];

    const left = MARGIN, right = page.width - MARGIN;
    const top = y - r - 7, bottom = y + r + 7;
    const sx = spots[stop].x + r + 3; // stop line, just ahead of the waiting coin
    let town = "";
    [[0, 34, 40], [36, 26, 58], [64, 34, 34], [156, 28, 50], [186, 38, 36], [226, 27, 56]].forEach(([dx, w, h]) => {
      const x = left + (dx * (right - left)) / 256;
      town += `<rect x="${f(x)}" y="${f(top - 5 - h)}" width="${w}" height="${h}"/>`;
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < Math.floor(h / 12); j++)
          town += `<rect x="${f(x + (w * (i + 0.5)) / 3 - 2)}" y="${f(top - h + j * 11)}" width="4" height="5" stroke-width="0.25"/>`;
    });
    const signX = sx + 6, signY = top - 38, s = 11;
    const corners = Array.from({ length: 8 }, (_, i) => {
      const a = Math.PI / 8 + (i * Math.PI) / 4;
      return `${f(signX + s * Math.cos(a))} ${f(signY + s * Math.sin(a))}`;
    });
    const scene = town +
      line(left, top - 5, right, top - 5, 0.4) + line(left, top, right, top, 0.8) + line(left, bottom, right, bottom, 0.8) +
      `<rect x="${f(sx)}" y="${f(top + 1)}" width="2.5" height="${f(bottom - top - 2)}" fill="#999" stroke="none"/>` +
      `<rect x="${f(signX - 0.8)}" y="${f(signY + s - 1)}" width="1.6" height="${f(top - signY - s - 1)}" fill="#fff"/>` +
      path(`M${corners.join("L")}z`, 'stroke-width="0.8" fill="#fff"') +
      `<text x="${f(signX)}" y="${f(signY + 2.3)}" font-size="6.4" font-weight="700" text-anchor="middle">STOP</text>` +
      grass(left + 20, bottom + 10) + grass(left + 90, bottom + 14) + grass(right - 60, bottom + 11) + grass(right - 15, bottom + 14);
    return { coins: [{ spots, order }], loops: false, scene };
  }

  function billiards(page, coin, detail) {
    const [before, after] = [[4, 6], [6, 9], [8, 10]][detail];
    const r = coin.diameter / 2 + CLEARANCE;
    const top = Math.max(46, MARGIN + 2 * r + 3); // below the coin tester
    const table = { x: MARGIN, y: top, w: page.width - 2 * MARGIN, h: page.height - top - MARGIN };
    const rail = 6;
    const start = { x: table.x + rail + r + 16, y: table.y + table.h - rail - r - 12 };
    const pocket = { x: table.x + table.w - r - 5, y: table.y + r + 5 };
    const total = Math.hypot(pocket.x - start.x, pocket.y - start.y);
    const ux = (pocket.x - start.x) / total, uy = (pocket.y - start.y) / total;
    const on = (d) => ({ x: start.x + ux * d, y: start.y + uy * d });
    // The first coin gives all its speed to the second, which then slows down evenly.
    const LOSS = 0.65;
    const speed = (total - 2 * r) / (before + after * (1 - LOSS / 2));
    const hit = speed * before;
    const first = steps(0, repeat(speed, before)).map(on);
    const rolling = Array.from({ length: after }, (_, j) => speed * (1 - (LOSS * j) / (after - 1)));
    const second = steps(hit + 2 * r, rolling).map(on);
    const coins = [
      { spots: first, order: [...inOrder(first), ...repeat(before, after)] },
      { spots: second, order: [...repeat(0, before), ...inOrder(second)] },
    ];

    const rect = (inset, w) =>
      `<rect x="${f(table.x + inset)}" y="${f(table.y + inset)}" width="${f(table.w - 2 * inset)}" height="${f(table.h - 2 * inset)}" rx="${f(6 - inset / 2)}" stroke-width="${w}"/>`;
    const hole = (x, y, size) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(size)}" fill="#fff" stroke-width="0.7"/>`;
    const near = table.x + 6, far = table.x + table.w - 6, high = table.y + 6, low = table.y + table.h - 6;
    const tip = on(-r - 3), butt = on(-r - 18);
    const scene = rect(0, 0.8) + rect(rail, 0.5) +
      hole(near, high, 5) + hole(near, low, 5) + hole(far, low, 5) + hole(page.width / 2, high - 2, 4.5) + hole(page.width / 2, low + 2, 4.5) +
      hole(pocket.x, pocket.y, r + 3.5) +
      line(tip.x, tip.y, butt.x, butt.y, 1.6) +
      caption(first[0].x + r + 3, first[0].y + r + 4, "First coin starts here") +
      caption(second[0].x + r + 3, second[0].y + r + 4, "Second coin waits here");
    return { coins, loops: false, scene };
  }

  function mouse(page, coin, detail) {
    // Creep, freeze, creep, freeze, dash. Numbers are relative step sizes and photos held.
    const [creep1, freeze1, creep2, freeze2, dash] = [
      [3, 3, 2, 4, [4, 8]],
      [4, 4, 3, 6, [3, 6, 8]],
      [6, 5, 5, 8, [2, 4, 6, 7, 7]],
    ][detail];
    const r = coin.diameter / 2 + CLEARANCE;
    const floor = page.height - 34;
    const x0 = MARGIN + r + 2, D = page.width - 2 * x0 - 4;
    const sizes = [...repeat(1, creep1 + creep2), ...dash];
    const unit = D / sizes.reduce((a, b) => a + b, 0);
    const spots = steps(x0, sizes.map((s) => s * unit)).map((x) => ({ x, y: floor - r }));
    const holds = { [creep1]: freeze1, [creep1 + creep2]: freeze2 };
    const order = spots.flatMap((_, i) => repeat(i, holds[i] || 1));

    const left = MARGIN, right = page.width - MARGIN;
    const hx = spots[spots.length - 1].x, hr = r + 3;
    const shelf = 112, cx = page.width * 0.46;
    const at = (dx, dy) => `${f(cx + dx)} ${f(shelf + dy)}`;
    const cat =
      path(`M${at(-30, 0)}C${at(-36, -26)} ${at(-4, -32)} ${at(10, -14)}`) +
      path(`M${at(-22, 0)}C${at(-24, -10)} ${at(-12, -14)} ${at(-8, -6)}`) +
      path(`M${at(-30, -2)}C${at(-42, 2)} ${at(-36, 14)} ${at(-40, 22)}C${at(-42, 27)} ${at(-36, 28)} ${at(-36, 23)}C${at(-32, 12)} ${at(-36, 6)} ${at(-26, 0)}`, 'fill="#fff"') +
      path(`M${at(8, 0)}C${at(2, -6)} ${at(4, -13)} ${at(8, -16)}L${at(8, -24)}L${at(14, -19)}Q${at(18, -20)} ${at(22, -19)}L${at(28, -24)}L${at(28, -16)}C${at(32, -13)} ${at(34, -6)} ${at(28, 0)}z`, 'fill="#fff"') +
      path(`M${at(10, -10)}q2.5 2.5 5 0M${at(21, -10)}q2.5 2.5 5 0M${at(17, -7)}h2l-1 1.2zM${at(18, -5.8)}q-1.5 2 -3 0.6M${at(18, -5.8)}q1.5 2 3 0.6`) +
      path(`M${at(10, -6)}l-8 -1M${at(10, -4.5)}l-8 1M${at(26, -6)}l8 -1M${at(26, -4.5)}l8 1`, 'stroke-width="0.25"') +
      caption(cx + 36, shelf - 22, "z", 5) + caption(cx + 41, shelf - 28, "z", 7) + caption(cx + 48, shelf - 36, "Z", 9);
    let boards = "";
    for (let x = left, i = 0; x < right - 20; x += 32, i++) boards += line(x + 14, floor, x + 4, floor + 18, 0.25);
    const scene =
      line(left, floor, right, floor, 0.8) + boards +
      `<rect x="${f(cx - 48)}" y="${f(shelf)}" width="96" height="3"/>` +
      path(`M${at(-26, 3)}v8l8 -8M${at(30, 3)}v8l-8 -8`) + cat +
      path(`M${f(hx - hr)} ${f(floor)}V${f(floor - r)}A${f(hr)} ${f(hr)} 0 0 1 ${f(hx + hr)} ${f(floor - r)}V${f(floor)}`, 'stroke-width="0.9"') +
      `<rect x="${f(right - 52)}" y="62" width="34" height="42"/><rect x="${f(right - 49)}" y="65" width="28" height="36" stroke-width="0.25"/>` +
      path(`M${f(right - 45)} 92l16 -10v10zM${f(right - 45)} 92v5h16v-5`) +
      `<circle cx="${f(right - 34)}" cy="89.5" r="1.3"/><circle cx="${f(right - 40)}" cy="94.5" r="1"/>`;
    return { coins: [{ spots, order }], loops: false, scene };
  }

  function frog(page, coin, detail) {
    const [back, leap, rest] = [[[9, 7], 6, 2], [[8, 7, 6.5], 8, 3], [[7, 6, 5, 4.5], 11, 4]][detail];
    const r = coin.diameter / 2 + CLEARANCE;
    const pad = page.height - 46;
    const y = pad - r;
    const crouch = MARGIN + r + 5;
    const sit = crouch + back.reduce((a, b) => a + b, 0);
    const land = page.width - MARGIN - r - 14;
    const height = y - r - 46;
    const spots = steps(sit, back.map((d) => -d)).map((x) => ({ x, y }));
    const crouched = spots.length - 1;
    for (let k = 1; k <= leap; k++) {
      const u = k / leap;
      spots.push({ x: crouch + (land - crouch) * u, y: y - 4 * height * u * (1 - u) });
    }
    const landed = spots.length - 1;
    spots.push({ x: land + 12, y }); // slides a little too far, then settles back
    const order = [
      ...repeat(0, rest), ...inOrder(spots).slice(1, crouched), ...repeat(crouched, rest),
      ...inOrder(spots).slice(crouched + 1), ...repeat(landed, rest),
    ];

    const lily = (a, b) => {
      const c = (a + b) / 2, w = (b - a) / 2;
      return `<ellipse cx="${f(c)}" cy="${f(pad + 4)}" rx="${f(w)}" ry="4" fill="#fff" stroke-width="0.7"/>` +
        path(`M${f(c)} ${f(pad + 4)}L${f(c - w * 0.3)} ${f(pad + 7.6)}M${f(c)} ${f(pad + 4)}L${f(c + w * 0.2)} ${f(pad + 7.8)}M${f(c)} ${f(pad + 4)}L${f(c + w * 0.7)} ${f(pad + 6)}`, 'stroke-width="0.25"');
    };
    const wave = (x, wy, n) => path(`M${f(x)} ${f(wy)}` + "q3 -2.4 6 0t6 0".repeat(n), 'stroke-width="0.3"');
    const reed = (x, h) =>
      path(`M${f(x)} ${f(pad + 12)}V${f(pad - h)}`) + `<rect x="${f(x - 1.6)}" y="${f(pad - h - 1)}" width="3.2" height="11" rx="1.6" fill="#fff"/>` +
      path(`M${f(x)} ${f(pad + 12)}q-6 -10 -9 -${f(h * 0.6)}q7 8 9 ${f(h * 0.4)}`);
    const mid = page.width / 2;
    const scene = reed(mid - 14, 34) + reed(mid, 48) + reed(mid + 13, 28) +
      lily(MARGIN, sit + r + 4) + lily(land - r - 6, page.width - MARGIN) +
      wave(MARGIN + 8, pad + 18, 3) + wave(MARGIN + 70, pad + 14, 2) + wave(mid - 30, pad + 20, 4) + wave(mid + 40, pad + 13, 2) +
      wave(page.width - MARGIN - 50, pad + 20, 3) + wave(mid - 5, pad + 28, 3) + wave(MARGIN + 30, pad + 28, 2);
    return { coins: [{ spots, order }], loops: false, scene };
  }

  function orbit(page, coin, detail) {
    const photos = [16, 24, 36][detail];
    const r = coin.diameter / 2 + CLEARANCE;
    const top = 32 + r, bottom = page.height - MARGIN - 2 - r;
    const b = (bottom - top) / 2;
    // The more stretched the orbit, the bigger the change in speed. Big coins
    // need a rounder one, to leave room for the sun.
    let e = 0.72;
    while (e > 0.62 && (b / Math.sqrt(1 - e * e)) * (1 - e) - r < 12) e -= 0.01;
    const a = b / Math.sqrt(1 - e * e);
    const cx = page.width / 2, cy = (top + bottom) / 2;
    const spots = [];
    for (let k = 0; k < photos; k++) {
      // Kepler's equation, M = E - e sin E, solved for E. M = pi is the far end.
      const M = Math.PI + (2 * Math.PI * k) / photos;
      let E = M;
      for (let i = 0; i < 30; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      spots.push({ x: cx + a * Math.cos(E), y: cy + b * Math.sin(E) });
    }
    const sun = { x: cx + a * e, y: cy }, room = a * (1 - e) - r;
    let rays = "";
    for (let i = 0; i < 16; i++) {
      const t = (i * Math.PI) / 8, far = room * (i % 2 ? 0.72 : 0.84);
      rays += line(sun.x + room * 0.58 * Math.cos(t), sun.y + room * 0.58 * Math.sin(t), sun.x + far * Math.cos(t), sun.y + far * Math.sin(t), 0.5);
    }
    const right = page.width - MARGIN;
    const scene =
      `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(a)}" ry="${f(b)}" stroke-width="0.3" stroke-dasharray="1.5 2"/>` +
      `<circle cx="${f(sun.x)}" cy="${f(sun.y)}" r="${f(room * 0.48)}" stroke-width="0.7"/>` + rays +
      `<circle cx="${MARGIN + 14}" cy="${f(page.height - 34)}" r="7"/>` +
      path(`M${f(MARGIN + 7.3)} ${f(page.height - 32)}C${f(MARGIN - 4)} ${f(page.height - 24)} ${f(MARGIN + 34)} ${f(page.height - 42)} ${f(MARGIN + 20.6)} ${f(page.height - 36.5)}`, 'stroke-width="0.6"') +
      `<circle cx="${f(right - 12)}" cy="${f(page.height - 30)}" r="6"/><circle cx="${f(right - 14)}" cy="${f(page.height - 32)}" r="1.4"/><circle cx="${f(right - 9.5)}" cy="${f(page.height - 28)}" r="1"/>` +
      star(MARGIN + 10, 62, 4) + star(MARGIN + 30, 48, 2.5) + star(right - 8, 78, 4) + star(right - 24, 60, 2) +
      star(cx - 30, cy - 18, 3) + star(cx - 8, cy + 24, 2.2) + star(cx - 48, cy + 12, 2);
    return { coins: [{ spots, order: inOrder(spots) }], loops: true, scene };
  }

  function loop(page, coin, detail) {
    const r = coin.diameter / 2 + CLEARANCE;
    const ground = page.height - 24;
    const low = ground - r;
    const R = (low - 42 - r) / 2;
    const shift = 2 * r + 4; // the loop leans sideways so that the way in and the way out are separate
    const x0 = MARGIN + r + 2, x1 = page.width - x0;
    const enter = page.width / 2 - shift / 2;
    const points = [];
    const STEPS = 600;
    for (let i = 0; i < STEPS; i++) points.push({ x: x0 + ((enter - x0) * i) / STEPS, y: low });
    for (let i = 0; i < STEPS; i++) {
      const u = i / STEPS, t = 2 * Math.PI * u;
      // Smooth in u at both ends, so the track has no kink where it leaves the flat.
      const lean = shift * (u - Math.sin(t) / (2 * Math.PI));
      points.push({ x: enter + R * Math.sin(t) + lean, y: low - R * (1 - Math.cos(t)) });
    }
    for (let i = 0; i <= STEPS; i++) points.push({ x: enter + shift + ((x1 - enter - shift) * i) / STEPS, y: low });
    // Speed squared falls with height.
    const at = travel(points, (i) => Math.sqrt(1 - (0.92 * (low - points[i].y)) / (2 * R)));
    const sample = (n) => Array.from({ length: n }, (_, k) => at(k / (n - 1)));
    const closest = (spots) =>
      Math.min(...spots.flatMap((p, i) => spots.slice(0, i).map((q) => Math.hypot(p.x - q.x, p.y - q.y))));
    // The way in crosses the way out. Of a few similar photo counts, use the
    // one that best keeps circles from landing on each other there.
    const target = [22, 32, 44][detail];
    const spots = [0, 1, 2, 3, 4, 5].map((extra) => sample(target + extra))
      .reduce((best, next) => (closest(next) > closest(best) ? next : best));

    const offset = (d) => points.map((p, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      return { x: p.x - ((b.y - a.y) / l) * d, y: p.y + ((b.x - a.x) / l) * d };
    });
    const rail = offset(r + 0.6), outer = offset(r + 3.6);
    let ties = "";
    for (let i = 0; i < rail.length; i += 20) ties += line(rail[i].x, rail[i].y, outer[i].x, outer[i].y, 0.3);
    const scene = ties + polyline(rail, 'stroke-width="0.7"') + polyline(outer, 'stroke-width="0.5"') +
      line(MARGIN, ground + 8, page.width - MARGIN, ground + 8, 0.6) +
      cloud(MARGIN + 14, 78, 1.1) + cloud(page.width - MARGIN - 38, 92, 1.2) +
      star(page.width / 2, (low + low - 2 * R) / 2, 8);
    return { coins: [{ spots, order: inOrder(spots) }], loops: false, scene };
  }

  const MOTIONS = {
    racetrack: { title: "Figure-eight racetrack", question: "Where does the coin speed up? Look at the gaps between the circles.", build: racetrack },
    pendulum: { title: "Pendulum", question: "Where is the coin slowest? Go across, then use the same circles to come back.", build: pendulum },
    bounce: { title: "Bouncing ball", question: "Which way is the coin moving in each photo? Where does it almost stop?", build: bounce },
    coaster: { title: "Roller coaster", question: "What happens to the gaps when the coin goes downhill? And uphill?", build: coaster },
    race: { title: "Coin race", question: "Move both coins before each photo. Who is ahead halfway? Who wins?", build: race },
    stopSign: { title: "Stop sign", question: "A range like 7–14 means: leave the coin still for all those photos. How does it slow down?", build: stopSign },
    billiards: { title: "Billiards crash", question: "Both coins are in every photo. What happens to each one at the crash?", build: billiards },
    mouse: { title: "Sneaky mouse", question: "Tape paper ears on your coin! A range like 5–8 means: freeze for all those photos.", build: mouse },
    frog: { title: "Frog jump", question: "Why does the frog back up first? A range like 1–3 means: stay still for all those photos.", build: frog },
    orbit: { title: "Comet orbit", question: "Where is the comet fastest? Look at the gaps near the sun and far away.", build: orbit },
    loop: { title: "Loop-the-loop", question: "Where is the coin slowest? What happens on the way down?", build: loop },
  };

  // [1, 2, 3, 7] becomes "1–3 · 7".
  function ranges(numbers) {
    const runs = [];
    for (const n of numbers) {
      const last = runs[runs.length - 1];
      if (last && last[1] === n - 1) last[1] = n;
      else runs.push([n, n]);
    }
    return runs.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(" · ");
  }

  /**
   * Builds one sheet. `detail` is 0, 1, or 2 (fewer to more photos). When
   * `blank` is true the circles are left out, except each coin's first.
   * Returns the SVG markup, plus `coins`: for each coin, its circles (`spots`)
   * and its position in each photo (`film`).
   */
  function sheet({ motion, coin, paper, detail, blank }) {
    const page = PAPERS[paper], c = COINS[coin], m = MOTIONS[motion];
    const { coins, loops, scene } = m.build(page, c, detail, blank);
    const r = c.diameter / 2 + CLEARANCE;
    let circles = "", labels = "";
    for (const { spots, order } of coins) {
      const numbers = spots.map(() => []);
      order.forEach((spot, photo) => numbers[spot].push(photo + 1));
      spots.forEach((s, i) => {
        if (blank && i > 0) return;
        const text = blank ? "1" : ranges(numbers[i]);
        const size = text.length > 2 ? 3 : 3.8;
        circles += `<circle cx="${f(s.x)}" cy="${f(s.y)}" r="${f(r)}" stroke-width="${i === 0 ? 0.9 : 0.4}"/>`;
        labels += `<text x="${f(s.x)}" y="${f(s.y + size * 0.36)}" font-size="${size}" text-anchor="middle" class="number">${text}</text>`;
      });
    }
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
      `<g id="scene">${scene}</g>${circles}${labels}` +
      `<text x="${MARGIN}" y="${MARGIN + 6}" font-size="7" font-weight="700">${m.title}</text>` +
      `<text x="${MARGIN}" y="${MARGIN + 12}" font-size="3.4">${question.replace(/([.?!]) /, `$1</text><text x="${MARGIN}" y="${MARGIN + 17}" font-size="3.4">`)}</text>` +
      tester +
      coins.map((_, i) =>
        `<circle class="coin" r="${f(c.diameter / 2)}" fill="${["#c77b3b", "#9aa3ab"][i]}" stroke="#4a3520" stroke-width="0.6" visibility="hidden"/>`).join("") + "</svg>";
    const films = coins.map(({ spots, order }) => ({ spots, film: order.map((i) => spots[i]) }));
    return { svg, coins: films, photos: films[0].film.length, loops, radius: r, page };
  }

  root.StopMotion = { COINS, PAPERS, MOTIONS, MARGIN, sheet };
})(globalThis);
