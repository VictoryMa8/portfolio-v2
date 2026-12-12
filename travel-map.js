// Countries I've been to, shown on the about page's map.
// Keys must match a country's name in assets/world-map.svg (Natural Earth names, e.g.
// "United States of America", "United Kingdom", "Czechia", "South Korea").
// Both fields are optional: `label` replaces that name in the tooltip, `note` adds a line under it.
const VISITED = {
  'United States of America': { label: 'United States' },
  Morocco: {},
  Cambodia: {},
  Australia: {},
};

document.addEventListener('DOMContentLoaded', async () => {
  const container = document.getElementById('travel-map');
  if (!container) return;

  let markup;
  try {
    markup = await (await fetch('./assets/world-map.svg')).text();
  } catch {
    return; // Map stays hidden if the SVG can't load (e.g. opened via file://).
  }
  container.insertAdjacentHTML('afterbegin', markup);
  const svg = container.querySelector('svg');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'World map of countries I have visited');

  const tooltip = document.createElement('div');
  tooltip.className = 'travel-tooltip';
  tooltip.setAttribute('role', 'status');
  tooltip.hidden = true;
  container.append(tooltip);

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const targets = [];
  for (const path of svg.querySelectorAll('path')) {
    const entry = VISITED[path.dataset.name];
    if (!entry) continue;
    path.classList.add('is-visited');
    targets.push([path, entry]);
    // Countries too small to point at (Singapore, Malta, …) get a dot on top.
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

  for (const [el, entry, nameOverride] of targets) {
    const name = nameOverride || el.dataset.name;
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', entry.note ? `${entry.label || name}: ${entry.note}` : entry.label || name);
    el.addEventListener('pointermove', (e) => show(el, entry, name, e.clientX, e.clientY));
    el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
    el.addEventListener('click', (e) => { e.stopPropagation(); show(el, entry, name, e.clientX, e.clientY); });
    el.addEventListener('focus', () => {
      const r = el.getBoundingClientRect();
      show(el, entry, name, r.left + r.width / 2, r.top + r.height / 2);
    });
    el.addEventListener('blur', hide);
  }
  // Tapping anywhere else closes the tooltip on touch screens.
  document.addEventListener('click', hide);
});
