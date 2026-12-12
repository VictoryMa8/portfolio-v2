// Places I've been, shown on the about page's map. The switch above it flips between the
// world (countries) and the United States (states).
// Keys must match a shape's name in the map's SVG:
//   world: Natural Earth names in assets/world-map.svg, e.g. "United States of America",
//          "United Kingdom", "Czechia", "South Korea".
//   us:    state names in assets/us-map.svg, e.g. "Minnesota", "New York",
//          "District of Columbia".
// Both fields are optional: `label` replaces that name in the tooltip, `note` adds a line under it.
const MAPS = {
  world: {
    src: './assets/world-map.svg',
    label: 'World map of countries I have visited',
    visited: {
      'United States of America': { label: 'United States' },
      Morocco: {},
      Cambodia: {},
      Australia: {},
    },
  },
  us: {
    src: './assets/us-map.svg',
    label: 'Map of U.S. states I have visited',
    visited: {
      Arizona: {},
      California: {},
      Florida: {},
      Hawaii: {},
      Illinois: {},
      Louisiana: {},
      Minnesota: {},
      Nevada: {},
      'North Dakota': {},
      Texas: {},
      Wisconsin: {},
    },
  },
};

// Runs as soon as the page is parsed (the script is deferred), before the browser restores
// the scroll position on reload: the container takes the remembered view's shape right away
// (see the aspect-ratio rules in input.css), so nothing below it moves once the map arrives.
(() => {
  const container = document.getElementById('travel-map');
  if (!container) return;
  const buttons = [...document.querySelectorAll('[data-map-view]')];
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const STORAGE_KEY = 'travel-map';
  const cache = {};

  let view = 'world';
  try {
    if (sessionStorage.getItem(STORAGE_KEY) in MAPS) view = sessionStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage unavailable; start on the world map.
  }

  const tooltip = document.createElement('div');
  tooltip.className = 'travel-tooltip';
  tooltip.setAttribute('role', 'status');
  tooltip.hidden = true;

  let active = null;
  function show(el, entry, name, x, y) {
    active?.classList.remove('is-active');
    active = el;
    el.classList.add('is-active');
    tooltip.innerHTML = '';
    const title = document.createElement('strong');
    title.textContent = entry.label || name;
    tooltip.append(title);
    if (entry.note) {
      const note = document.createElement('span');
      note.textContent = entry.note;
      tooltip.append(note);
    }
    tooltip.hidden = false;
    const bounds = container.getBoundingClientRect();
    const left = Math.min(Math.max(x - bounds.left, 8), bounds.width - tooltip.offsetWidth - 8);
    tooltip.style.left = `${Math.max(left, 0)}px`;
    tooltip.style.top = `${y - bounds.top + 14}px`;
  }
  function hide() {
    active?.classList.remove('is-active');
    active = null;
    tooltip.hidden = true;
  }
  // Tapping anywhere else closes the tooltip on touch screens.
  document.addEventListener('click', hide);

  async function load(name) {
    cache[name] ??= fetch(MAPS[name].src).then((r) => {
      if (!r.ok) throw new Error(r.statusText);
      return r.text();
    });
    try {
      return await cache[name];
    } catch {
      delete cache[name];
      return null;
    }
  }

  function draw(name, markup) {
    const { label, visited } = MAPS[name];
    hide();
    container.innerHTML = markup;
    container.append(tooltip);
    const svg = container.querySelector('svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);

    const targets = [];
    for (const path of svg.querySelectorAll('path')) {
      const entry = visited[path.dataset.name];
      if (!entry) continue;
      path.classList.add('is-visited');
      targets.push([path, entry, path.dataset.name]);
      // Places too small to point at (Singapore, Rhode Island, …) get a dot on top.
      const box = path.getBBox();
      if (box.width < 6 && box.height < 6) {
        const dot = document.createElementNS(SVG_NS, 'circle');
        dot.setAttribute('cx', box.x + box.width / 2);
        dot.setAttribute('cy', box.y + box.height / 2);
        dot.setAttribute('r', 4);
        dot.classList.add('is-visited', 'travel-dot');
        svg.append(dot);
        targets.push([dot, entry, path.dataset.name]);
      }
    }

    for (const [el, entry, placeName] of targets) {
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-label', entry.note ? `${entry.label || placeName}: ${entry.note}` : entry.label || placeName);
      el.addEventListener('pointermove', (e) => show(el, entry, placeName, e.clientX, e.clientY));
      el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
      el.addEventListener('click', (e) => { e.stopPropagation(); show(el, entry, placeName, e.clientX, e.clientY); });
      el.addEventListener('focus', () => {
        const r = el.getBoundingClientRect();
        show(el, entry, placeName, r.left + r.width / 2, r.top + r.height / 2);
      });
      el.addEventListener('blur', hide);
    }
  }

  async function select(name) {
    view = name;
    container.dataset.map = name;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.mapView === name));
    const markup = await load(name);
    if (view !== name) return; // switched again while this one was loading
    if (markup) {
      container.hidden = false;
      draw(name, markup);
    } else {
      // The SVG couldn't load (e.g. opened via file://): drop the empty box and the switch.
      container.hidden = true;
      buttons[0]?.parentElement.setAttribute('hidden', '');
    }
  }

  for (const button of buttons) {
    button.addEventListener('click', () => {
      if (button.dataset.mapView === view) return;
      try {
        sessionStorage.setItem(STORAGE_KEY, button.dataset.mapView);
      } catch {
        // Storage unavailable; the choice just won't survive a reload.
      }
      select(button.dataset.mapView);
    });
  }

  select(view);
})();
