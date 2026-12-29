const root = document.documentElement;
const all = (selector) => [...document.querySelectorAll(selector)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');

let night = root.classList.contains('night');
let paused = false;
const resting = () => paused || calm.matches;

const PLACES = {
  hero: { seed: 11, direction: 1, horizon: 0.575, sun: 0.68, cat: 0.335, catHeight: 68 / 64 },
  end: { seed: 5, direction: -1, horizon: 0.34, sun: 0.26, cat: 0.655, catHeight: 40 / 88, time: 60 },
};
const skyOf = (name) => Number(name === 'end' ? !night : night);

const lands = {};
for (const box of all('[data-land]')) {
  const name = box.dataset.land;
  lands[name] = new Land(box, { ...PLACES[name], night: skyOf(name), nightTo: skyOf(name), rise: calm.matches ? RISEN : 0 });
}

const moving = Object.values(lands);

let frame = 0;
function run() {
  if (frame) return;
  let last = 0;
  const step = (now) => {
    const dt = last ? Math.min(0.25, (now - last) / 1000) : 0.016;
    const before = lands.end.night;
    let busy = false;
    last = now;
    for (const thing of moving) if (thing.tick(dt, now)) busy = true;
    if (lands.end.night !== before) drawDusk();
    frame = busy ? requestAnimationFrame(step) : 0;
  };
  frame = requestAnimationFrame(step);
}

function wake(ms) {
  if (resting()) return;
  const until = performance.now() + ms;
  for (const land of Object.values(lands)) land.awake = Math.max(land.awake, until);
  run();
}

for (const land of Object.values(lands)) {
  const { box } = land;
  const head = box.querySelector('.head');
  const within = (e) => {
    const { left, top } = box.getBoundingClientRect();
    return [e.clientX - left, e.clientY - top];
  };

  box.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || resting()) return;
    const [x, y] = within(e);
    Object.assign(land.wind, { x, y, liftTo: y > land.horizonY - 30 ? 15 : 0 });
    wake(2600);
    if (!head) return;
    const catX = land.width * land.cat;
    const dx = x - catX;
    const dy = y - land.crestAt(catX) + 40;
    head.style.transform = `translate(${clamp(dx / 200, -2, 2)}px, ${clamp(dy / 200, -1.5, 1)}px) rotate(${clamp(dx / 40, -13, 13)}deg)`;
  });
  box.addEventListener('pointerleave', () => { land.wind.liftTo = 0; });
  box.addEventListener('click', (e) => {
    const [x, y] = within(e);
    if (y < land.horizonY || resting()) return;
    land.ring = { x, y, radius: 0 };
    wake(2600);
  });
}

function placeCats() {
  for (const land of Object.values(lands)) {
    const cat = land.box.querySelector('.cat');
    const x = land.width * land.cat;
    cat.style.left = `${x - cat.offsetWidth * 0.45}px`;
    cat.style.top = `${land.crestAt(x) - cat.offsetWidth * land.catHeight + 1.5}px`;
  }
}

const duskCanvas = document.querySelector('.dusk canvas');

function drawDusk() {
  const { top, bottom, width: W, height: H } = duskCanvas.getBoundingClientRect();
  if (top > innerHeight || bottom < 0) return;
  const { ratio, night: k } = lands.end;
  const pen = duskCanvas.getContext('2d');
  const small = W < 700;
  const count = Math.round(H / (small ? 9 : 11));
  const gap = (H - 30) / count;
  const near = calm.matches ? 1 : clamp((innerHeight - top) / (innerHeight * 0.95), 0, 1);

  duskCanvas.width = W * ratio;
  duskCanvas.height = H * ratio;
  pen.scale(ratio, ratio);
  pen.strokeStyle = pen.fillStyle = `rgb(${between(PAPER, k)})`;
  for (let i = 0; i < count; i++) {
    const p = i / (count - 1);
    const wave = (small ? 0.6 : 1) * (1 - Math.pow(p, 3));
    const middle = 30 + (i + 0.5) * gap;
    pen.lineWidth = mix(0.7, gap * 1.45, Math.pow(clamp(p - (1 - near) * 0.55, 0, 1), 2.1));
    pen.beginPath();
    for (let x = -20; x <= W + 20; x += 12) {
      pen.lineTo(x, middle + wave * (17 * Math.sin(x / 210 + i * 0.085 + near) + 11 * Math.sin(x / 93 - i * 0.06 + near * 0.7)));
    }
    pen.stroke();
  }
  pen.fillRect(0, H - gap * 1.5, W, gap * 1.5 + 1);
}

let scrolled = 0;
for (const type of ['scroll', 'resize']) {
  addEventListener(type, () => {
    scrolled ||= requestAnimationFrame(() => { scrolled = 0; drawDusk(); });
  }, { passive: true });
}

const suns = all('.sun, .orb');
const nameSuns = () => suns.forEach((sun) => sun.setAttribute('aria-label', night ? 'Switch to day' : 'Switch to night'));

function setNight(on) {
  night = on;
  root.classList.toggle('night', night);
  nameSuns();
  for (const [name, land] of Object.entries(lands)) {
    land.nightTo = skyOf(name);
    if (calm.matches) { land.night = land.nightTo; land.draw(); }
  }
  if (calm.matches) drawDusk();
  run();
}

for (const sun of suns) {
  sun.addEventListener('click', (e) => {
    e.stopPropagation();
    setNight(!night);
    sessionStorage.setItem('sky', night ? 'night' : 'day');
  });
}
nameSuns();

addEventListener('pageshow', (e) => {
  if (e.persisted && (sessionStorage.getItem('sky') === 'night') !== night) setNight(!night);
});

const clips = all('video');
const onScreen = new Set();

function playClips() {
  for (const clip of clips) {
    const play = onScreen.has(clip) && !resting();
    if (play && clip.paused) clip.play().catch(() => {});
    if (!play && !clip.paused) clip.pause();
  }
}
for (const clip of clips) clip.addEventListener('playing', () => clip.classList.add('on'));

const pause = document.querySelector('.pause');
pause?.addEventListener('click', () => {
  paused = !paused;
  pause.textContent = paused ? 'Play motion' : 'Pause motion';
  if (paused) for (const land of Object.values(lands)) land.awake = 0;
  playClips();
});

const landOf = (box) => lands[box.dataset.land];

const sizes = new ResizeObserver((entries) => {
  for (const { target } of entries) landOf(target)?.resize();
  placeCats();
  drawDusk();
});
for (const box of all('[data-land], .dusk')) sizes.observe(box);

const sight = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    const land = landOf(target);
    if (land) land.seen = isIntersecting;
    else if (isIntersecting) onScreen.add(target);
    else onScreen.delete(target);
  }
  run();
  playClips();
}, { threshold: 0.25 });
for (const el of all('[data-land], video')) sight.observe(el);

calm.addEventListener('change', () => {
  if (calm.matches) for (const land of Object.values(lands)) { land.rise = RISEN; land.draw(); }
  playClips();
});

wake(6000);
