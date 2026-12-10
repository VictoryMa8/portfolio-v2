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

  let theme = readSaved() || 'dark';
  root.dataset.theme = theme;

  document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('theme-toggle');
    if (!button) return;
    function update() {
      const dark = theme === 'dark';
      root.dataset.theme = theme;
      button.innerHTML = `<span>${dark ? '☼' : '☾'}</span><span>${dark ? 'light' : 'dark'}</span>`;
    }
    update();
    button.addEventListener('click', () => {
      theme = theme === 'dark' ? 'light' : 'dark';
      save(theme);
      update();
    });
  });

  // Keep other open tabs in sync.
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY && (e.newValue === 'light' || e.newValue === 'dark')) {
      theme = e.newValue;
      root.dataset.theme = theme;
      const button = document.getElementById('theme-toggle');
      if (button) {
        const dark = theme === 'dark';
        button.innerHTML = `<span>${dark ? '☼' : '☾'}</span><span>${dark ? 'light' : 'dark'}</span>`;
      }
    }
  });
})();
