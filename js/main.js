// Page behaviour: theme switch, menu, scroll effects and contact form.

const EMAIL = 'tazeen.sayed.1503@gmail.com';

function setUpThemeToggle() {
  const root = document.documentElement;
  document.getElementById('theme-toggle').addEventListener('click', () => {
    const isDark = root.classList.toggle('dark');
    try {
      localStorage.setItem('theme', isDark ? 'dark' : 'light');
    } catch {
      // Storage can be blocked. The theme still changes for this visit.
    }
  });
}

function setUpMenu() {
  const header = document.getElementById('header');
  const button = document.getElementById('menu-button');
  const setOpen = (isOpen) => {
    header.classList.toggle('is-open', isOpen);
    button.setAttribute('aria-expanded', isOpen);
  };
  button.addEventListener('click', () => setOpen(!header.classList.contains('is-open')));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setOpen(false);
  });
  document
    .querySelectorAll('#menu a')
    .forEach((link) => link.addEventListener('click', () => setOpen(false)));
}

// Updates the header background, progress bar and highlighted menu link.
function setUpScrollEffects() {
  const header = document.getElementById('header');
  const progress = document.getElementById('scroll-progress');
  const links = [...document.querySelectorAll('#menu a')];
  const sections = links.map((link) => document.querySelector(link.hash));
  let isWaiting = false;

  const refresh = () => {
    isWaiting = false;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const isAtEnd = window.scrollY >= scrollable - 60;
    let current = sections.findLastIndex((section) => section.getBoundingClientRect().top < 140);
    if (isAtEnd) current = links.length - 1;

    header.classList.toggle('is-scrolled', window.scrollY > 20);
    progress.style.transform = `scaleX(${scrollable > 0 ? window.scrollY / scrollable : 0})`;
    links.forEach((link, index) => link.classList.toggle('is-current', index === current));
  };

  const requestRefresh = () => {
    if (isWaiting) return;
    isWaiting = true;
    requestAnimationFrame(refresh);
  };
  window.addEventListener('scroll', requestRefresh, { passive: true });
  window.addEventListener('resize', requestRefresh);
  requestRefresh();
}

function setUpReveal() {
  const observer = new IntersectionObserver(
    (entries) => {
      entries
        .filter((entry) => entry.isIntersecting)
        .forEach((entry) => {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
    },
    { threshold: 0.05 },
  );
  document.querySelectorAll('.reveal').forEach((element) => observer.observe(element));
}

// Moving dots only run while they are on screen.
function pauseHiddenAnimations() {
  const observer = new IntersectionObserver((entries) =>
    entries.forEach((entry) => entry.target.classList.toggle('is-paused', !entry.isIntersecting)),
  );
  observer.observe(document.querySelector('.lab'));
}

// There is no server, so the form hands the message to the visitor's email app.
function setUpContactForm() {
  const form = document.getElementById('message-form');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const { name, email, subject, message } = Object.fromEntries(new FormData(form));
    const title = subject.trim() || 'Message from your portfolio';
    const body = [message.trim(), '', name.trim(), email.trim()].join('\n').replace(/\r?\n/g, '\r\n');
    window.location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
    document.getElementById('form-note').textContent =
      `Your email app should now be open. Press send there to finish. If it did not open, write to ${EMAIL}.`;
  });
}

setUpThemeToggle();
setUpMenu();
setUpScrollEffects();
setUpReveal();
pauseHiddenAnimations();
setUpContactForm();
document.getElementById('year').textContent = new Date().getFullYear();
