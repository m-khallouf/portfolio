const { hero } = lands;
const cat = document.querySelector('.sit');

const moves = {
  games() {
    cat.classList.remove('hop');
    cat.getBoundingClientRect();
    cat.classList.add('hop');
  },
  web() { hero.flatTo = 1; },
  attack() { hero.scan ??= 0; },
  feel() { hero.ring = { x: hero.sunX, y: hero.horizonY + 40, radius: 0 }; },
};
for (const word of all('[data-moves]')) {
  const move = () => {
    if (resting()) return;
    moves[word.dataset.moves]();
    wake(2600);
  };
  const settle = () => {
    if (!hero.flatTo) return;
    hero.flatTo = 0;
    wake(2600);
  };
  word.addEventListener('pointerenter', move);
  word.addEventListener('focus', move);
  word.addEventListener('pointerleave', settle);
  word.addEventListener('blur', settle);
}

const previews = all('.preview');
const show = (name) => previews.forEach((picture) => picture.classList.toggle('on', picture.dataset.of === name));
for (const link of all('[data-shows]')) {
  link.addEventListener('pointerenter', () => show(link.dataset.shows));
  link.addEventListener('focus', () => show(link.dataset.shows));
  link.addEventListener('pointerleave', () => show());
  link.addEventListener('blur', () => show());
}
