// Blog page: switch between the full list of posts and a grid of tiles (picture with the
// title underneath) that open each post in a dialog. The articles in blog.html stay the
// only copy of each post; the grid and the dialog are built from them.
//
// Loaded in <head> without defer, so the saved view is on <html> before anything renders:
// the right view shows from the first paint and a reload lands back in the same place.
(() => {
  const root = document.documentElement;
  const STORAGE_KEY = 'blog-view';
  const HINT_KEY = 'blog-grid-hint-shown';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function readSaved() {
    try {
      // Grid unless the reader picked the list.
      return localStorage.getItem(STORAGE_KEY) === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  }
  root.dataset.blogView = readSaved();

  document.addEventListener('DOMContentLoaded', () => {
    const main = document.getElementById('main');
    const articles = [...main.querySelectorAll(':scope > article')];
    const buttons = [...document.querySelectorAll('[data-blog-view-button]')];

    // The dialog that shows one post.
    const dialog = document.createElement('dialog');
    dialog.className = 'blog-dialog';
    dialog.setAttribute('aria-labelledby', 'blog-dialog-title');
    dialog.innerHTML = `
      <div class="blog-dialog-inner">
        <div class="blog-dialog-bar">
          <button class="blog-dialog-close" type="button"><span aria-hidden="true">✕</span>close</button>
        </div>
        <div class="blog-dialog-body" tabindex="-1" autofocus></div>
      </div>`;
    // Opening focuses the post itself rather than the close button: no focus ring on the button,
    // screen readers start at the post, arrow keys scroll it, and Tab still reaches close.
    const body = dialog.querySelector('.blog-dialog-body');
    document.body.append(dialog);

    let opener = null;
    function open(article, tile) {
      opener = tile;
      body.replaceChildren(...[...article.children].map((child) => child.cloneNode(true)));
      body.querySelector('h2').id = 'blog-dialog-title';
      dialog.showModal();
      body.scrollTop = 0;
    }
    dialog.querySelector('.blog-dialog-close').addEventListener('click', () => dialog.close());
    // A click on the backdrop lands on the <dialog> itself; clicks inside land on its content.
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => opener?.focus());

    // The grid: one tile per post, in the same order.
    const grid = document.createElement('ul');
    grid.className = 'blog-grid';
    grid.setAttribute('aria-label', 'Posts');
    grid.dataset.blogGrid = '';
    for (const article of articles) {
      const img = article.querySelector('img');
      const title = article.querySelector('h2').textContent.trim();
      const item = document.createElement('li');
      item.innerHTML = `
        <button class="blog-tile" type="button" aria-haspopup="dialog">
          <span class="blog-tile-media">
            <img alt="" loading="lazy" decoding="async">
            <span class="blog-tile-hint" aria-hidden="true"><span>⤢</span><span class="blog-tile-hint-word">read</span></span>
          </span>
          <span class="blog-tile-title"></span>
        </button>`;
      const tile = item.querySelector('button');
      tile.querySelector('img').src = img.getAttribute('src');
      tile.querySelector('.blog-tile-title').textContent = title;
      tile.addEventListener('click', () => open(article, tile));
      item.append(tile);
      grid.append(item);
    }
    main.append(grid);

    // A pointer glides onto the first tile and clicks it (without opening it), so it's clear
    // the tiles open. Once per visit, the first time the grid shows; never with reduced motion.
    function playHint() {
      const tile = grid.querySelector('.blog-tile');
      if (!tile || reducedMotion.matches) return;
      try {
        if (sessionStorage.getItem(HINT_KEY)) return;
        sessionStorage.setItem(HINT_KEY, '1');
      } catch {
        // Storage unavailable: play it anyway.
      }
      const cursor = document.createElement('span');
      cursor.className = 'blog-cursor-hint';
      cursor.setAttribute('aria-hidden', 'true');
      cursor.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 2.5v17.2l4.6-4.4 2.9 6.6 3.1-1.4-2.9-6.5h6.4z" fill="var(--text)" stroke="var(--bg)" stroke-width="1.5" stroke-linejoin="round"/></svg>';
      tile.querySelector('.blog-tile-media').append(cursor);
      // Light the tile up as the pointer "clicks" (about halfway through the animation).
      const press = setTimeout(() => tile.classList.add('is-hinting'), 1200);
      const done = () => {
        clearTimeout(press);
        cursor.remove();
        tile.classList.remove('is-hinting');
      };
      cursor.addEventListener('animationend', (e) => { if (e.target === cursor) done(); });
      // Stop right away if the reader gets there first.
      grid.addEventListener('pointerdown', done, { once: true });
      grid.addEventListener('keydown', done, { once: true });
    }

    function render(view) {
      root.dataset.blogView = view;
      for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.blogViewButton === view));
      if (view === 'grid') whenVisible(grid.querySelector('.blog-tile'), playHint);
    }

    // Wait until the reader can actually see the first tile (e.g. a reload part-way down).
    function whenVisible(el, fn) {
      if (!el || !('IntersectionObserver' in window)) return;
      const observer = new IntersectionObserver((entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        setTimeout(fn, 400); // let the page settle first
      }, { threshold: 0.6 });
      observer.observe(el);
    }

    for (const button of buttons) {
      button.addEventListener('click', () => {
        const view = button.dataset.blogViewButton;
        if (view === root.dataset.blogView) return;
        try {
          localStorage.setItem(STORAGE_KEY, view);
        } catch {
          // Storage unavailable; the choice just won't be remembered.
        }
        render(view);
      });
    }

    render(root.dataset.blogView);
  });
})();
