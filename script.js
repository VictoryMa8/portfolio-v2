(() => {
  const root = document.documentElement;
  const STORAGE_KEY = 'theme';

  function readSaved() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'light' || saved === 'dark' ? saved : null;
    } catch {
      return null;
    }
  }

  function save(value) {
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // Storage unavailable (e.g. privacy mode); theme just won't persist.
    }
  }

  // No saved choice: follow the system setting, and keep following it if it changes.
  const systemLight = window.matchMedia('(prefers-color-scheme: light)');
  const systemTheme = () => (systemLight.matches ? 'light' : 'dark');
  let theme = readSaved() || systemTheme();
  root.dataset.theme = theme;

  function render(button) {
    const dark = theme === 'dark';
    root.dataset.theme = theme;
    if (!button) return;
    // The glyph and word are visual only; the label says what a press does.
    button.innerHTML = `<span aria-hidden="true">${dark ? '☼' : '☾'}</span><span aria-hidden="true">${dark ? 'light' : 'dark'}</span>`;
    button.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
  }

  systemLight.addEventListener('change', () => {
    if (readSaved()) return;
    theme = systemTheme();
    render(document.getElementById('theme-toggle'));
  });

  document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('theme-toggle');
    if (!button) return;
    render(button);
    button.addEventListener('click', () => {
      theme = theme === 'dark' ? 'light' : 'dark';
      save(theme);
      render(button);
    });
  });

  // Keep other open tabs in sync.
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY && (e.newValue === 'light' || e.newValue === 'dark')) {
      theme = e.newValue;
      render(document.getElementById('theme-toggle'));
    }
  });
})();


// My Journey timeline: draw the line and reveal entries as the reader scrolls.
document.addEventListener('DOMContentLoaded', () => {
  const list = document.querySelector('[data-timeline]');
  if (!list || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const items = [...list.children];
  const TIP = 0.7; // the line's leading edge sits 70% of the way down the viewport

  // Cheap enough (one rect read, a few class toggles) to run straight from scroll events.
  function update() {
    const rect = list.getBoundingClientRect();
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    // The first entry is always drawn, so the timeline shows something before any scrolling.
    const first = items[0] ? items[0].offsetTop + items[0].offsetHeight : 0;
    const tip = atBottom ? Infinity : Math.max(window.innerHeight * TIP - rect.top, first);
    const progress = Math.min(Math.max(tip / rect.height, 0), 1);
    list.style.setProperty('--timeline-progress', progress);
    for (const item of items) {
      // Reveal once the line reaches the item's marker; stay revealed after that.
      if (item.offsetTop + 10 <= tip) item.classList.add('is-revealed');
    }
  }

  list.classList.add('timeline-armed');
  update();
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
});


// Card lists (projects, essays, blog): fade each card in as it scrolls into view.
document.addEventListener('DOMContentLoaded', () => {
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  for (const list of document.querySelectorAll('[data-reveal]')) {
    const cards = [...list.querySelectorAll(':scope > article')];

    function reveal(card, delay) {
      if (card.classList.contains('is-revealed')) return;
      card.style.transitionDelay = `${delay}ms`;
      card.classList.add('is-revealed');
      observer.unobserve(card);
    }

    const observer = new IntersectionObserver((entries) => {
      let step = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        // A fast scroll or jump link can skip right past cards; reveal anything above too.
        cards.slice(0, cards.indexOf(entry.target)).forEach((card) => reveal(card, 0));
        // Cards that arrive together (e.g. on page load) come in one after another.
        reveal(entry.target, step++ * 90);
      }
    }); // fires as soon as any part of a card is on screen, so cards peeking in at the bottom show

    list.classList.add('reveal-armed');
    cards.forEach((card) => observer.observe(card));
  }
});

// Essay cards: every card gets the same height (the tallest card's) and the same square
// picture pinned to its right edge at full height. The picture's width is reserved beside
// the text, which changes how titles wrap and so the heights, so settle it over a few
// passes. Mobile shows the picture as a banner instead.
document.addEventListener('DOMContentLoaded', () => {
  const cards = [...document.querySelectorAll('[data-essay-card]')];
  if (!cards.length) return;
  const desktop = window.matchMedia('(min-width: 701px)');

  function fit() {
    if (!desktop.matches) {
      for (const card of cards) {
        card.style.removeProperty('--essay-img');
        card.style.minHeight = '';
      }
      return;
    }
    const cap = cards[0].clientWidth * 0.5; // keep at least half the card for text
    let size = parseFloat(cards[0].style.getPropertyValue('--essay-img')) || 180;
    let tallest = 0;
    for (let pass = 0; pass < 6; pass++) {
      for (const card of cards) {
        card.style.minHeight = '';
        card.style.setProperty('--essay-img', `${size}px`);
      }
      tallest = Math.max(...cards.map((card) => card.offsetHeight));
      const next = Math.min(tallest, cap);
      if (Math.abs(next - size) < 1) break;
      size = next;
    }
    for (const card of cards) card.style.minHeight = `${tallest}px`;
  }

  fit();
  window.addEventListener('resize', fit);
  document.fonts?.ready.then(fit); // web fonts change line wrapping
});
