const fit = new ResizeObserver((entries) => {
  for (const { target, contentRect } of entries) target.style.setProperty('--scale', contentRect.width / 1440);
});
for (const box of all('.frame')) fit.observe(box);

const motion = (screen) => screen.getAnimations({ subtree: true });
const arrival = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    motion(target).forEach((animation) => animation.play());
    arrival.unobserve(target);
  }
}, { threshold: 0.4 });
for (const screen of all('.screen')) {
  motion(screen).forEach((animation) => animation.pause());
  arrival.observe(screen);
}
