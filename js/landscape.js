const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
const mix = (a, b, k) => a + (b - a) * k;
const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 4);
const approach = (a, b, left, dt) => (Math.abs(a - b) < 0.002 ? b : mix(a, b, 1 - Math.pow(left, dt)));

const INK = [[22, 24, 28], [226, 231, 242]];
const PAPER = [[252, 252, 251], [11, 13, 19]];
const between = ([day, night], k) => day.map((v, i) => Math.round(mix(v, night[i], k))).join();

const DUNES = [
  { x: -1.2, sway: 2.1, swayRate: 0.34, swayStart: 0.5, wiggle: 0.45, height: 1.5, heightRate: 0.4, heightStart: 1.1, gentle: 5.4, steep: 2.1 },
  { x: 5.9, sway: 1.8, swayRate: 0.29, swayStart: 2.3, wiggle: 0.5, height: 1.3, heightRate: 0.35, heightStart: 2.7, gentle: 4.6, steep: 2 },
  { x: -9.5, sway: 2.3, swayRate: 0.25, swayStart: 4.2, wiggle: 0.6, height: 1.7, heightRate: 0.28, heightStart: 0.3, gentle: 6.2, steep: 2.6 },
  { x: 13.5, sway: 2.3, swayRate: 0.22, swayStart: 1, wiggle: 0.7, height: 1.8, heightRate: 0.31, heightStart: 4.1, gentle: 6.2, steep: 2.6 },
];
const EYE = 2.15;
const SHADES = 14;
const RISEN = 3.6;

class Land {
  constructor(box, place) {
    this.box = box;
    this.width = 0;
    this.canvas = box.querySelector('canvas');
    this.pen = this.canvas.getContext('2d');
    this.time = 0;
    this.speed = 0;
    this.awake = 0;
    this.wind = { x: 0, y: 0, lift: 0, liftTo: 0 };
    this.flat = 0;
    this.flatTo = 0;
    this.ring = null;
    this.scan = null;
    this.seen = false;
    Object.assign(this, place);

    let s = this.seed * 9301 + 7;
    const random = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    this.noise = Float32Array.from({ length: 1024 }, () => random() * 2 - 1);
    this.stars = Array.from({ length: 70 }, () => ({ x: random(), y: Math.pow(random(), 1.4), size: 0.35 + random() * 0.75, light: 0.25 + random() * 0.6 }));
  }

  crestAt(x) {
    const u = this.direction < 0 ? 1 - x / this.width : x / this.width;
    const hill = (height, centre, width) => height * Math.exp(-Math.pow((u - centre) / width, 2));
    const size = this.width < 700 ? 0.62 : 1;
    return this.height - 34 - size * (hill(118, 0.3, 0.24) + hill(74, 0.93, 0.2) + 22 * Math.sin(u * 3.1 + 0.6));
  }

  resize() {
    const W = this.width = this.box.clientWidth;
    const H = this.height = this.box.clientHeight;
    this.ratio = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = W * this.ratio;
    this.canvas.height = H * this.ratio;
    this.horizonY = H * this.horizon;
    this.sunX = W * this.sun;
    this.focal = Math.max(W * 0.62, 560);
    this.step = W < 700 ? 4 : W > 1700 ? 6 : 5;
    this.points = Math.ceil(W / this.step);

    const count = W < 700 ? 92 : 132;
    const reach = (H - this.horizonY) * 2.1 + 120;
    const wave = (x, z) => Math.sin(x * 0.9 + z * 0.5 + this.seed) * 0.5 + Math.sin(x * 0.37 - z * 0.8 + 2) * 0.5;
    this.slices = Array.from({ length: count }, (_, i) => {
      const near = i / (count - 1);
      const below = 2.2 + Math.pow(near, 1.62) * reach;
      const z = EYE * this.focal / below;
      const scale = z / this.focal;
      return {
        near, z, scale,
        haze: Math.pow(clamp(below / 170, 0, 1), 0.55),
        bumps: Float32Array.from({ length: this.points + 1 }, (_, j) => 0.055 * wave((j * this.step - W / 2) * scale, z)),
      };
    });
    this.crest = Float32Array.from({ length: this.points + 1 }, (_, j) => this.crestAt(j * this.step));
    this.draw();
  }

  tick(dt, now) {
    if (!this.seen && this.night === this.nightTo) return false;
    const windy = now < this.awake;
    this.speed = approach(this.speed, windy ? 1 : 0, 0.12, dt);
    this.time += dt * this.speed;
    this.rise += dt;
    this.night = approach(this.night, this.nightTo, 0.03, dt);
    this.flat = approach(this.flat, this.flatTo, 0.03, dt);
    this.wind.lift = approach(this.wind.lift, this.wind.liftTo, 0.08, dt);
    if (this.scan !== null && (this.scan += dt / 1.7) > 1) this.scan = null;
    if (this.ring && (this.ring.radius += dt * 620) > this.width * 1.3) this.ring = null;
    this.draw();
    return windy || this.speed > 0.01 || this.rise < RISEN || this.night !== this.nightTo || this.flat !== this.flatTo
      || this.wind.lift !== this.wind.liftTo || this.scan !== null || this.ring !== null;
  }

  draw() {
    const { pen, width: W, height: H, points, step, rise } = this;
    if (!W) return;
    const ink = between(INK, this.night);
    pen.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    pen.clearRect(0, 0, W, H);
    pen.lineJoin = 'round';
    if (this.night > 0.01) this.drawStars(ink);

    const grown = easeOut((rise - 0.2) / 2);
    const crest = this.crest.map((y) => H + 40 - (H + 40 - y) * grown);
    const skyline = Float32Array.from(crest);
    const strengths = this.traceSlices(skyline);

    pen.beginPath();
    pen.moveTo(0, H + 2);
    for (let j = 0; j <= points; j++) pen.lineTo(j * step, skyline[j]);
    pen.lineTo(W, H + 2);
    pen.fillStyle = `rgb(${between(PAPER, this.night)})`;
    pen.fill();

    if (this.flat > 0.02) this.drawGrid(ink, crest);

    for (let i = 1; i < SHADES; i++) {
      const strength = i / (SHADES - 1);
      pen.strokeStyle = `rgba(${ink},${strength.toFixed(3)})`;
      pen.lineWidth = 0.62 + 0.62 * strength;
      pen.stroke(strengths[i]);
    }
    if (this.scan !== null) {
      pen.strokeStyle = getComputedStyle(this.box).getPropertyValue('--sun');
      pen.lineWidth = 1.2;
      pen.stroke(strengths[SHADES]);
    }

    const drawn = easeOut((rise - 0.1) / 1.6) * W * 1.1;
    let started = false;
    pen.beginPath();
    for (let j = 0; j <= points; j++) {
      if (Math.abs(j * step - this.sunX) >= drawn) continue;
      if (started) pen.lineTo(j * step, crest[j]);
      else pen.moveTo(j * step, crest[j]);
      started = true;
    }
    pen.strokeStyle = `rgba(${ink},.85)`;
    pen.lineWidth = 1;
    pen.stroke();
  }

  drawStars(ink) {
    const { pen } = this;
    pen.fillStyle = `rgb(${ink})`;
    for (const { x, y, size, light } of this.stars) {
      pen.globalAlpha = light * this.night;
      pen.fillRect(x * this.width, y * this.horizonY * 0.96, size * 1.5, size * 1.5);
    }
    pen.globalAlpha = 1;
  }

  traceSlices(skyline) {
    const { width: W, points, step, direction, horizonY, sunX, rise, wind, ring, noise } = this;
    const strengths = Array.from({ length: SHADES + 1 }, () => new Path2D());
    const scanX = this.scan === null ? -1e4 : mix(-0.15, 1.15, this.scan) * W;
    const jitter = Math.floor(performance.now() / 55) * 7;
    const ground = new Float32Array(points + 1);
    const line = new Float32Array(points + 1);

    const crossing = (j) => {
      const before = skyline[j - 1] - line[j - 1];
      const after = skyline[j] - line[j];
      const k = clamp(before / (before - after), 0, 1);
      return [(j - 1 + k) * step, mix(line[j - 1], line[j], k)];
    };

    for (let i = this.slices.length - 1; i >= 0; i--) {
      const { near, z, scale, haze, bumps } = this.slices[i];
      const up = easeOut((rise - 0.45 - 0.7 * near) / 2.1) * (1 - 0.97 * this.flat);
      const drawn = easeOut((rise - 0.55 * (1 - near)) / 1.5) * W * 1.1;
      if (drawn < 2) continue;
      const dunes = this.dunesAt(z);

      for (let j = 0; j <= points; j++) {
        const x = j * step;
        const worldX = (x - W / 2) * scale * direction;
        let height = 0;
        for (const dune of dunes) {
          const u = worldX - dune.x;
          const q = u < 0 ? 1 + u / dune.gentle : 1 - u / dune.steep;
          if (q > 0) height = Math.max(height, (q * q * (3 - 2 * q) * 0.38 + q * 0.62) * dune.height);
        }
        ground[j] = height += bumps[j];

        let y = horizonY + (EYE - height * up) / scale;
        if (wind.lift > 0.2) {
          const e = Math.pow((x - wind.x) / 150, 2) + Math.pow((y - wind.y) / 70, 2);
          if (e < 6) y -= wind.lift * Math.exp(-e);
        }
        if (ring) {
          const e = (Math.hypot(x - ring.x, (y - ring.y) * 2.6) - ring.radius) / 60;
          if (e * e < 6) y -= 20 * haze * Math.exp(-e * e) * Math.max(0, 1 - ring.radius / (W * 1.3));
        }
        const e = (x - scanX) / 120;
        if (e * e < 6) y += noise[(i * 37 + (j >> 1) * 11 + jitter) & 1023] * 15 * haze * Math.exp(-e * e);
        line[j] = y;
      }

      let path = null;
      for (let j = 0; j <= points; j++) {
        const x = j * step;
        const clear = skyline[j] - line[j];
        const reached = Math.abs(x - sunX) < drawn;
        if (clear <= 0.05 || !reached) {
          if (path && reached) path.lineTo(...crossing(j));
          path = null;
          continue;
        }

        const a = Math.max(0, j - 1);
        const b = Math.min(points, j + 1);
        const slope = direction * (ground[b] - ground[a]) / ((b - a) * step * scale);
        const shade = mix(0.3, clamp(0.3 + slope * 0.95, 0, 1), up);
        const strength = (0.17 + 0.66 * shade) * (0.34 + 0.66 * haze) * clamp(clear / 3.2, 0.2, 1);
        const scrambled = Math.pow((x - scanX) / 120, 2) < 1.1;
        const next = strengths[scrambled ? SHADES : clamp(Math.round(strength * (SHADES - 1)), 0, SHADES - 1)];

        if (path) {
          path.lineTo(x, line[j]);
          if (next !== path) next.moveTo(x, line[j]);
        } else if (j && line[j - 1] >= skyline[j - 1]) {
          next.moveTo(...crossing(j));
          next.lineTo(x, line[j]);
        } else {
          next.moveTo(x, line[j]);
        }
        path = next;
      }

      for (let j = 0; j <= points; j++) {
        if (line[j] < skyline[j] && Math.abs(j * step - sunX) < drawn) skyline[j] = line[j];
      }
    }
    return strengths;
  }

  dunesAt(z) {
    const t = this.time;
    return DUNES.map((d) => ({
      x: d.x + d.sway * Math.sin(z * d.swayRate + d.swayStart + t * 0.03) + d.wiggle * Math.sin(z * d.swayRate * 2.3 + d.swayStart * 1.7 - t * 0.024),
      height: d.height * (0.55 + 0.45 * Math.sin(z * d.heightRate + d.heightStart + t * 0.018)) * (z > 26 ? Math.max(0.25, 1 - (z - 26) / 60) : 1),
      gentle: d.gentle,
      steep: d.steep,
    }));
  }

  drawGrid(ink, crest) {
    const { pen, width: W, horizonY, focal } = this;
    pen.save();
    pen.beginPath();
    pen.moveTo(0, horizonY);
    for (let j = 0; j <= this.points; j++) pen.lineTo(j * this.step, crest[j]);
    pen.lineTo(W, horizonY);
    pen.clip();
    pen.beginPath();
    for (let x = -60; x <= 60; x += 1.1) {
      pen.moveTo(W / 2 + x * 9, horizonY + EYE * 9);
      pen.lineTo(W / 2 + x * focal / 2, horizonY + EYE * focal / 2);
    }
    const fade = pen.createLinearGradient(0, horizonY + 24, 0, horizonY + 170);
    fade.addColorStop(0, `rgba(${ink},0)`);
    fade.addColorStop(1, `rgba(${ink},${0.42 * this.flat})`);
    pen.strokeStyle = fade;
    pen.lineWidth = 0.8;
    pen.stroke();
    pen.restore();
  }
}
