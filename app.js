const word = document.querySelector('.rotating-word');
const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (word && !prefersReducedMotion) {
  const words = ['designer', 'developer', 'maker'];
  let index = 0;
  window.setInterval(() => {
    word.classList.add('is-changing');
    window.setTimeout(() => {
      index = (index + 1) % words.length;
      word.textContent = words[index];
      word.classList.remove('is-changing');
    }, 220);
  }, 3200);
}
