// Runs before the page is drawn, so the saved theme never flashes.
(() => {
  const root = document.documentElement;
  root.classList.add('js');
  let saved = null;
  try {
    saved = localStorage.getItem('theme');
  } catch {
    // Storage can be blocked. Fall back to the system setting.
  }
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  root.classList.toggle('dark', saved ? saved === 'dark' : prefersDark);
})();
