export const $ = (selector, scope = document) => scope.querySelector(selector);

const paths = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  vasos: '<path d="M12 21V7m0 7 6-5V3M12 12 6 8V3"/>',
  mas: '<path d="m4 18 4 2 11-8 1-7-6 1-9 8zM8 15l6-6m-3 9 6-6"/>',
  fac: '<path d="M12 22c3 0 7-4 7-9V8c0-4-3-6-7-6S5 4 5 8v5c0 5 4 9 7 9ZM8 10h1m6 0h1m-7 6c2 1 4 1 6 0"/>',
  ner: '<path d="m13 2-8 12h6l-1 8 9-12h-7z"/>',
  for: '<path d="M5 20V8l7-5 7 5v12z"/><circle cx="12" cy="12" r="3"/>',
  hue: '<path d="M7 16 16 7a2 2 0 1 1 4 1 2 2 0 1 1-1 4l-7 7a2 2 0 1 1-4 1 2 2 0 1 1-1-4Z"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
  arrow: '<path d="M4 12h15m-6-5 5 5-5 5"/>',
  reset: '<path d="M3 12a9 9 0 1 1 2 6M3 5v7h7"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  minus: '<path d="M4 12h16"/>',
  focus: '<circle cx="12" cy="12" r="4"/><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  rotate: '<path d="M4 12h16m-4-4 4 4-4 4M8 8l-4 4 4 4"/>'
};
export function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.grid}</svg>`;
}

export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => (
  {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]
));

export function heading(kicker, title, description, action = '') {
  return `<div class="hero"><div><p class="kicker">${kicker}</p><h1>${title}</h1><p>${description}</p></div>${action}</div>`;
}
