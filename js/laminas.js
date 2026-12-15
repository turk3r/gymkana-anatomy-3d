import { escapeHtml, $ } from './ui.js';

export function imagePlate(plate, byId, options = {}) {
  const { selected, visibleIds, quiz = false, fixed = false, maxWidth } = options;
  const points = visibleIds ? plate.points.filter((point) => visibleIds.includes(point.id)) : plate.points;
  const width = maxWidth || plate.width || 600;
  return `<div class="plate-image" style="--plate-width:${width}px">
    <img src="./assets/${plate.asset}" alt="${escapeHtml(plate.alt || plate.name)}" draggable="false">
    ${points.map(({id,x,y},i) => fixed
      ? `<span class="pin fixed-pin" style="left:${x}%;top:${y}%" role="img" aria-label="Punto señalado">1</span>`
      : `<button class="pin" type="button" data-pick="${id}" data-pin="${i+1}"
      style="left:${x}%;top:${y}%" aria-pressed="${selected === id}"
      aria-label="${quiz ? `Punto ${i+1}` : escapeHtml(byId[id].name)}"
      ${quiz ? '' : `title="${escapeHtml(byId[id].name)}"`}>${i+1}</button>`).join('')}
  </div>`;
}

export function relationMap(map, byId, selected) {
  return `<div class="relation"><svg class="relation-lines" aria-hidden="true"></svg>
    ${map.rows.map((row) => `<div class="relation-row">${row.map((id) => byId[id]
      ? `<button class="btn" type="button" data-pick="${id}" aria-pressed="${id === selected}">${escapeHtml(byId[id].name)}</button>`
      : `<span class="relation-label">${escapeHtml(id)}</span>`).join('')}</div>`).join('')}
  </div>`;
}
export function drawRelations(host, map) {
  const panel = $('.relation',host);
  if (!panel) return;
  const parent = panel.getBoundingClientRect();
  const svg = $('.relation-lines',panel);
  svg.replaceChildren();
  for (const [from,to] of map.edges) {
    const a = panel.querySelector(`[data-pick="${from}"]`)?.getBoundingClientRect();
    const b = panel.querySelector(`[data-pick="${to}"]`)?.getBoundingClientRect();
    if (!a || !b) continue;
    const line = document.createElementNS('http://www.w3.org/2000/svg','line');
    line.setAttribute('x1',a.left+a.width/2-parent.left);
    line.setAttribute('y1',a.bottom-parent.top);
    line.setAttribute('x2',b.left+b.width/2-parent.left);
    line.setAttribute('y2',b.top-parent.top);
    svg.append(line);
  }
}
