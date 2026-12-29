const LOAF = 'M7 40C2.8 35 2.6 27 8.2 21.6L8.4 11.4C8.4 9.8 10 9.3 11.1 10.4L16.4 15.6C18.6 15.1 21 15.1 23.2 15.6L28.4 10.6C29.5 9.6 31 10 31.1 11.6L31.3 16.4C37.6 9.6 46.4 5.4 56 6.6C71 8.4 82.4 20 82.8 32C82.9 36 81.8 38.6 80 40Z';
const FINE = 2;

const nap = {
  box: document.querySelector('.nap'),
  shading: document.createElement('canvas'),
  open: 0,
  openTo: 0,
  look: 0,
  lookTo: 0,
  time: 0,
  until: 0,
  seen: false,
  sky: null,

  tick(dt, now) {
    const breathing = now < this.until;
    const settled = this.open === this.openTo && this.look === this.lookTo;
    if (this.sky === lands.end.night && (!this.seen || (!breathing && settled))) return false;
    this.open = approach(this.open, this.openTo, 0.0008, dt);
    this.look = approach(this.look, this.lookTo, 0.02, dt);
    if (breathing) this.time += dt;
    this.draw();
    return true;
  },

  stir(ms = 2600) {
    if (calm.matches) {
      this.open = this.openTo;
      this.draw();
      return;
    }
    if (!paused) this.until = Math.max(this.until, performance.now() + ms);
    run();
  },

  draw() {
    const canvas = this.box.firstElementChild;
    const { clientWidth: W, clientHeight: H } = this.box;
    const small = W < 700;
    const gap = small ? 4.6 : 6.4;
    const size = Math.min(W * (small ? 0.9 : 0.5), 760) / 88;
    const left = W / 2 - 44 * size;
    const breath = 1 + 0.014 * Math.sin(this.time * 1.7);
    const top = H * 0.84 - 40 * size * breath;
    const darkness = this.shade(W, H, size, breath, left, top);

    const arch = (x, y) => {
      const u = 1 - (y - top) / size / 40;
      if (u <= 0) return 0;
      const across = (x - left) / size;
      const back = Math.exp(-Math.pow((across - 59) / 19, 2));
      const head = 0.5 * Math.exp(-Math.pow((across - 20) / 10, 2));
      return -size * 5 * (back + head) * u * Math.exp(1 - u) * Math.min(1, y / H * 4);
    };

    const ratio = Math.min(devicePixelRatio || 1, 2);
    const pen = canvas.getContext('2d');
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    pen.scale(ratio, ratio);
    this.sky = lands.end.night;
    pen.fillStyle = `rgb(${between(INK, 1 - this.sky)})`;

    const step = small ? 2 : 3;
    for (let i = 0; i <= Math.ceil(H / gap); i++) {
      const y0 = i * gap;
      const p = y0 / H;
      const wave = Math.sin(Math.PI * Math.min(1, p));
      const thin = 0.5 * Math.min(1, Math.min(p, 1 - p) * 5);
      const underside = [];
      let dark = 0;
      pen.beginPath();
      for (let x = -step; x <= W + step; x += step) {
        const y = y0 + arch(x, y0) + wave * (6 * Math.sin(x / 190 + i * 0.11 + this.time * 0.22) + 3.5 * Math.sin(x / 83 - i * 0.07 - this.time * 0.15));
        dark += (darkness(x, y) - dark) * 0.62;
        const half = Math.max(0, thin * 0.8 + dark * gap * 0.47);
        pen.lineTo(x, y - half);
        underside.push([x, y + half]);
      }
      for (const [x, y] of underside.reverse()) pen.lineTo(x, y);
      pen.fill();
    }
  },

  shade(W, H, size, breath, left, top) {
    const width = this.shading.width = Math.ceil(W / FINE);
    const height = this.shading.height = Math.ceil(H / FINE);
    const pen = this.shading.getContext('2d', { willReadFrequently: true });
    const body = new Path2D(LOAF);
    const light = (x, y, radius, strength) => {
      const glow = pen.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, `rgba(0,0,0,${strength})`);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = glow;
      pen.fill(body);
    };
    const cut = (path, thickness) => {
      pen.lineWidth = thickness;
      pen.stroke(new Path2D(path));
    };
    const oval = (x, rx, ry) => {
      pen.beginPath();
      pen.ellipse(x, 25.4, rx, ry, 0, 0, 7);
      pen.fill();
    };

    pen.setTransform(size / FINE, 0, 0, size * breath / FINE, left / FINE, top / FINE);
    pen.fillStyle = 'rgba(0,0,0,.86)';
    pen.fill(body);

    pen.globalCompositeOperation = 'destination-out';
    pen.lineCap = 'round';
    light(62, 17, 21, 0.72);
    light(20, 17, 9, 0.5);
    light(21, 25, 12, 0.3);
    cut('M77.4 33.2C66 38.2 51 37.8 40 32.8', 1.5);
    cut('M31.6 17.6C35.4 21.4 36.2 28.6 32.4 34', 1.1);
    for (const x of [14.6, 25.2]) {
      if (this.open > 0.12) {
        pen.fillStyle = '#000';
        oval(x, 3.1, 3.2 * this.open);
        pen.globalCompositeOperation = 'source-over';
        oval(x + this.look, 1.05, 2.5 * this.open);
        pen.globalCompositeOperation = 'destination-out';
      } else {
        cut(`M${x - 3.3} 25C${x - 1.6} 27.8 ${x + 1.6} 27.8 ${x + 3.3} 25`, 1.7);
      }
    }

    const { data } = pen.getImageData(0, 0, width, height);
    return (x, y) => {
      const i = Math.round(x / FINE);
      const j = Math.round(y / FINE);
      return i < 0 || j < 0 || i >= width || j >= height ? 0 : data[(j * width + i) * 4 + 3] / 255;
    };
  },
};

moving.push(nap);
new ResizeObserver(() => nap.draw()).observe(nap.box);
new IntersectionObserver(([{ isIntersecting }]) => {
  nap.seen = isIntersecting;
  if (nap.seen) nap.stir(6000);
}, { threshold: 0.25 }).observe(nap.box);

nap.box.addEventListener('pointerenter', (e) => {
  if (e.pointerType !== 'mouse') return;
  nap.openTo = 1;
  nap.stir();
});
nap.box.addEventListener('pointermove', (e) => {
  const { left, width } = nap.box.getBoundingClientRect();
  nap.lookTo = 1.5 * clamp((e.clientX - left - width * 0.36) / (width * 0.3), -1, 1);
  nap.stir();
});
nap.box.addEventListener('pointerleave', () => {
  nap.openTo = nap.lookTo = 0;
  nap.stir();
});
nap.box.addEventListener('click', () => {
  nap.openTo = 1 - nap.openTo;
  nap.stir();
});

const RIDGE = 0.04;

function growPrint() {
  const random = (from, to) => mix(from, to, Math.random());
  const a = random(0, 6);
  const b = random(0, 6);
  const cores = [[random(-0.14, 0.14), random(-0.36, -0.2)], [random(-0.14, 0.14), random(0, 0.16)]];
  const deltas = [[random(-0.88, -0.7), random(0.6, 0.86)], [random(0.7, 0.88), random(0.6, 0.86)]];

  const follow = (x, y, dx, dy) => {
    let angle = 0.18 * Math.sin(2.1 * x + 1.7 * y + a) + 0.14 * Math.sin(3.3 * y - 1.4 * x + b);
    for (const [cx, cy] of cores) angle += Math.atan2(y - cy, x - cx);
    for (const [cx, cy] of deltas) angle -= Math.atan2(y - cy, x - cx);
    const across = Math.cos(angle / 2);
    const down = Math.sin(angle / 2);
    return across * dx + down * dy < 0 ? [-across, -down] : [across, down];
  };

  const outwards = (x, y) => Math.pow(Math.abs(x) / 0.98, 2.3) + Math.pow(Math.abs(y) / 1.33, y < 0 ? 2.1 : 3)
    + 0.045 * Math.sin(x * 9 + y * 17 + a) + 0.03 * Math.sin(x * 23 - y * 11 + b);

  const squares = new Map();
  const square = (x, y) => Math.floor(x / RIDGE) * 1000 + Math.floor(y / RIDGE);
  const place = (point) => {
    const key = square(point.x, point.y);
    if (!squares.has(key)) squares.set(key, []);
    squares.get(key).push(point);
    return point;
  };
  const free = ({ x, y, ridge, n }, room) => {
    if (outwards(x, y) > 1) return false;
    for (const i of [-RIDGE, 0, RIDGE]) {
      for (const j of [-RIDGE, 0, RIDGE]) {
        for (const p of squares.get(square(x + i, y + j)) ?? []) {
          if (Math.hypot(p.x - x, p.y - y) < room && (p.ridge !== ridge || Math.abs(p.n - n) > 8)) return false;
        }
      }
    }
    return true;
  };

  const ridges = [];
  const grow = (x, y) => {
    const first = place({ x, y, ridge: ridges.length, n: 0 });
    const half = (way) => {
      const points = [];
      let [dx, dy] = follow(x, y, way, 0);
      for (let p = first; ; points.push(place(p))) {
        [dx, dy] = follow(p.x + dx * RIDGE / 6, p.y + dy * RIDGE / 6, dx, dy);
        p = { x: p.x + dx * RIDGE / 3, y: p.y + dy * RIDGE / 3, ridge: first.ridge, n: p.n + way };
        if (!free(p, RIDGE / 2)) return points;
      }
    };
    ridges.push([...half(-1).reverse(), first, ...half(1)]);
  };

  grow(cores[0][0], cores[0][1] - RIDGE);
  for (const line of ridges) {
    const from = Math.floor(random(0, line.length));
    for (let k = 1; k < line.length; k += 2) {
      const i = (from + k) % line.length || 1;
      const dx = (line[i].x - line[i - 1].x) * 3;
      const dy = (line[i].y - line[i - 1].y) * 3;
      for (const side of [1, -1]) {
        const start = { x: line[i].x - dy * side, y: line[i].y + dx * side };
        if (free(start, RIDGE * 0.97)) grow(start.x, start.y);
      }
    }
  }

  for (const line of ridges) {
    for (const [i, p] of line.entries()) {
      const pressure = 1 - Math.pow(clamp(outwards(p.x, p.y), 0, 1), 1.5);
      const end = Math.min(1, 0.25 + Math.min(i, line.length - 1 - i) / 3);
      p.width = RIDGE * end * mix(0.13, 0.42, pressure);
    }
  }
  return ridges.filter((line) => line.length > 7);
}

const finger = {
  box: document.querySelector('.fingerprint > div'),
  ridges: growPrint(),
  scan: calm.matches ? null : 0,
  seen: false,
  sky: null,

  tick(dt) {
    const scanning = this.seen && this.scan !== null;
    if (!scanning && this.sky === lands.end.night) return false;
    if (scanning && (resting() || (this.scan += dt / 2.4) > 1)) this.scan = null;
    this.draw();
    return true;
  },

  draw() {
    const canvas = this.box.firstElementChild;
    const { clientWidth: W, clientHeight: H } = this.box;
    const size = W / 2;
    const line = this.scan === null ? Infinity : mix(-0.02, 1.25, this.scan) * H;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const pen = canvas.getContext('2d');
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    pen.scale(ratio, ratio);
    this.sky = lands.end.night;
    pen.fillStyle = `rgb(${between(INK, 1 - this.sky)})`;

    for (const ridge of this.ridges) {
      const back = [];
      pen.beginPath();
      for (const [i, p] of ridge.entries()) {
        const a = ridge[Math.max(0, i - 1)];
        const b = ridge[Math.min(ridge.length - 1, i + 1)];
        const x = W / 2 + p.x * size;
        const y = H / 2 + p.y * size;
        const drawn = clamp((line - y) / 100, 0, 1);
        const half = p.width / 2 * size * drawn / Math.hypot(b.x - a.x, b.y - a.y);
        pen.lineTo(x - (b.y - a.y) * half, y + (b.x - a.x) * half);
        back.push([x + (b.y - a.y) * half, y - (b.x - a.x) * half]);
      }
      for (const [x, y] of back.reverse()) pen.lineTo(x, y);
      pen.fill();
    }
    if (this.scan === null) return;
    pen.fillStyle = getComputedStyle(this.box).getPropertyValue('--sun');
    pen.fillRect(0, line, W, 2);
  },
};

moving.push(finger);
new ResizeObserver(() => finger.draw()).observe(finger.box);
new IntersectionObserver(([{ isIntersecting }]) => {
  finger.seen = isIntersecting;
  run();
}, { threshold: 0.25 }).observe(finger.box);

const game = document.querySelector('.compare');
const mine = Number(game.dataset.myBooks);
const field = (name) => document.querySelector(`[data-${name}]`);

function fillShelf(name, books, share) {
  const shelf = field(name);
  const count = Math.min(books, 700);
  let d = '';
  let height = 7;
  for (let i = 0; i < count; i++) {
    height = (height * 73 + 41) % 997;
    const x = (i + 0.5) * 1000 / count;
    const lean = i % 41 === 40 ? 3.4 : 0;
    d += `M${x.toFixed(1)} 100L${(x - lean).toFixed(1)} ${8 + height % 48}`;
  }
  shelf.firstElementChild.setAttribute('d', d);
  shelf.style.width = `${share * 100}%`;
}

function compare(yours, verdict) {
  const known = yours !== null;
  const most = known ? Math.max(mine, yours, 1) : mine;
  fillShelf('your-shelf', known ? yours : 0, known ? yours / most : 0);
  fillShelf('my-shelf', mine, mine / most);
  field('your-count').textContent = known ? yours : '—';
  field('my-count').textContent = known ? mine : '???';
  field('verdict').textContent = verdict;
  field('recommend').hidden = !(known && yours > mine);
}

const hello = field('verdict').textContent;
compare(null, hello);
game.addEventListener('input', () => compare(null, hello));
game.addEventListener('submit', (e) => {
  e.preventDefault();
  const yours = parseInt(game.elements.books.value, 10);
  if (!(yours >= 0)) compare(null, "That doesn't look like a number of books.");
  else if (yours > mine) compare(yours, `You win, ${yours} to ${mine}. I'm jealous — send me your best recommendation.`);
  else if (yours === mine) compare(yours, `A dead heat at ${mine}. We should swap a few.`);
  else compare(yours, `I win, ${mine} to ${yours}.`);
});
