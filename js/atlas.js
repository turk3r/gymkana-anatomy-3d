import { categories, groupLabels, normalize } from './datos.js';
import { $, icon, escapeHtml, heading } from './ui.js';
import { imagePlate, relationMap, drawRelations } from './laminas.js';

const labelLayers = { hue:'Huesos', mus:'Músculos', art:'Arterias', ven:'Venas', ner:'Nervios' };
const initialLayers = ['hue','mas','fac'];
const layersByCategory = {
  vasos:['hue','art','ven'], mas:['hue','mas'], fac:['hue','fac'],
  ner:['ner'], hue:['hue'], for:['hue'], todas:initialLayers
};
const byLayer = (key) => key === 'mus' ? ['mas','fac'] : [key];

export function atlasView(root, data, initialId) {
  const {items, byId, sources, relations, plates, maps} = data;
  const controller = new AbortController();
  let currentCategory = byId[initialId]?.category || 'todas';
  let selected = byId[initialId] || byId['masetero'];
  let layerSet = new Set(layersByCategory[currentCategory]);
  const hasModel = (item) => item.meshes.length > 0;
  let mode = initialId && !hasModel(selected) ? '2d' : '3d';
  let isolated = false;
  let viewer;
  let loadingModel;
  let modelError = '';
  let plateKey = '';
  let deferredResize;
  const passageMaps = Object.entries(relations).map(([id,[principal,related]]) => {
    const rows = [[id]];
    const edges = [];
    for (const [label, keys] of [['Paso principal',principal],['Relaciones o variantes',related]]) {
      if (!keys.length) continue;
      rows.push([label]);
      for (let i=0;i<keys.length;i+=3) rows.push(keys.slice(i,i+3));
    }
    return {id:`paso-${id}`, name:`Relaciones · ${byId[id].name}`, category:'for', rows, edges,
      note:'Esquema de relaciones. La geometría de la abertura se consulta en las láminas de la base craneal.'};
  });
  const resources = [...plates.map((p) => ({...p,kind:'image'})),
    ...[...maps,...passageMaps].map((p) => ({...p,kind:'map'}))];

  root.innerHTML = `${heading('Atlas de cabeza y cuello','Atlas anatómico',
    'Explora las estructuras de tu gymkana por región y por capas.',
    '<a class="btn primary quick" href="#practica">Iniciar práctica '+icon('arrow')+'</a>')}
  <div class="atlas-grid">
    <aside class="card catalog" aria-label="Catálogo de estructuras">
      <h2>Catálogo</h2>
      <label class="search">${icon('search')}<input id="buscar" type="search" aria-label="Buscar estructura" placeholder="Buscar estructura…" autocomplete="off"></label>
      <div class="categories" id="categorias"></div>
      <div class="structure-list" id="estructuras" aria-label="Estructuras de la categoría"></div>
    </aside>
    <section class="card viewer" aria-label="Visor anatómico">
      <div class="viewer-head">
        <div><h2 id="visor-titulo">Explorador anatómico</h2><p id="visor-subtitulo">Vista de cabeza y cuello</p></div>
        <div class="segment" aria-label="Formato del visor">
          <button type="button" data-view="3d">Atlas 3D</button>
          <button type="button" data-view="2d">Láminas 2D</button>
        </div>
      </div>
      <div class="stage">
        <div id="webgl" role="img" aria-label="Modelo interactivo de cabeza y cuello. Usa el catálogo para seleccionar con teclado."></div>
        <p id="estado-modelo" class="stage-status" role="status"></p>
        <div id="control-modelo" class="view-actions">
          <button class="btn" data-camera="front" title="Vista frontal" aria-label="Vista frontal">F</button>
          <button class="btn" data-camera="side" title="Vista lateral" aria-label="Vista lateral">L</button>
          <button class="btn" data-camera="closer" title="Acercar" aria-label="Acercar">${icon('plus')}</button>
          <button class="btn" data-camera="farther" title="Alejar" aria-label="Alejar">${icon('minus')}</button>
          <button class="btn" data-camera="reset" title="Restablecer vista" aria-label="Restablecer vista">${icon('reset')}</button>
        </div>
        <div id="two-d-controls" class="twod-controls">
          <label for="lamina">Lámina</label><select id="lamina"></select>
        </div>
        <div id="plate" aria-label="Lámina interactiva"></div>
      </div>
      <p id="ayuda-visor" class="stage-caption"></p>
    </section>
    <div class="info">
      <article class="card detail" id="ficha" aria-label="Ficha de estructura"></article>
      <section class="card layers" id="capas-panel" aria-label="Capas del modelo">
        <div class="layer-head"><h3>Capas del modelo</h3><button class="link-btn" id="restaurar-capas" type="button">Restablecer</button></div>
        ${Object.entries(labelLayers).map(([key,label]) => `<label class="layer" data-group="${key === 'mus' ? 'fac' : key}"><span class="dot"></span>${label}<input type="checkbox" data-layer="${key}"></label>`).join('')}
      </section>
    </div>
  </div>`;

  const catalog = $('#estructuras',root);
  const categoriesHost = $('#categorias',root);
  const plate = $('#plate',root);
  const plateSelect = $('#lamina',root);
  const webgl = $('#webgl',root);
  const stageStatus = $('#estado-modelo',root);
  const filter = $('#buscar',root);
  const details = $('#ficha',root);

  function contains(resource, id) {
    return resource.kind === 'image' ? resource.points.some((point) => point.id === id)
      : resource.rows.some((row) => row.includes(id));
  }
  function preferredPlate() {
    const exact = resources.find((p) => p.category === selected.category && contains(p,selected.id))
      || resources.find((p) => contains(p,selected.id));
    return exact?.id || resources.find((p) => p.category === selected.category)?.id || resources[0]?.id;
  }
  function setCategory(category) {
    currentCategory = category;
    layerSet = new Set(layersByCategory[category]);
    isolated = false;
    if (category !== 'todas') selected = items.find((entry) => entry.category === category && hasModel(entry))
      || items.find((entry) => entry.category === category);
    plateKey = preferredPlate();
    if (category === 'for' || modelError) mode = '2d';
    viewer?.reset();
    render();
  }
  function choose(id, origin) {
    const item = byId[id];
    if (!item) return;
    if (isolated && id !== selected.id) isolated = false;
    selected = item;
    if (!hasModel(item) && mode === '3d') mode = '2d';
    if (currentCategory !== 'todas' && item.category !== currentCategory && origin !== 'plate') currentCategory = 'todas';
    if (origin !== 'plate') plateKey = preferredPlate();
    if (mode === '3d') layerSet.add(item.group);
    render();
  }
  function modelFailure(reason) {
    if (controller.signal.aborted) return;
    modelError = reason;
    viewer = undefined;
    mode = '2d';
    isolated = false;
    render();
  }
  function startModel() {
    if (viewer || loadingModel || modelError) return;
    loadingModel = import('./visor3d.js')
      .then((module) => {
        if (controller.signal.aborted) return undefined;
        return module.openViewer(webgl,(id) => choose(id,'mesh'),modelFailure,controller.signal);
      }).then((instance) => {
        if (!instance || controller.signal.aborted) return;
        viewer = instance;
        renderDetail();
        updateModel();
      }).catch((error) => {
        if (error.name !== 'AbortError') modelFailure('Vista 3D no disponible. Puedes continuar con las láminas.');
      });
  }
  function updateModel() {
    stageStatus.textContent = mode === '3d' && !viewer ? 'Cargando modelo anatómico…'
      : mode === '3d' && isolated ? 'Estructura aislada' : '';
    stageStatus.hidden = mode !== '3d';
    if (viewer && mode === '3d') viewer.setView(layerSet,(id) => byId[id]?.group,selected.id,isolated);
    root.querySelectorAll('[data-camera]').forEach((button) => {button.disabled = !viewer;});
    root.querySelectorAll('[data-layer]').forEach((input) => {
      input.checked = byLayer(input.dataset.layer).some((group) => layerSet.has(group));
      input.disabled = isolated || mode !== '3d';
    });
    $('#restaurar-capas',root).disabled = mode !== '3d';
  }
  function renderCatalog() {
    const search = normalize(filter.value);
    root.querySelectorAll('[data-cat]').forEach((button) => button.setAttribute('aria-pressed',button.dataset.cat === currentCategory));
    const visible = items.filter((item) => (currentCategory === 'todas' || currentCategory === item.category)
      && (!search || search.split(' ').every((term) => item.search.includes(term))));
    catalog.innerHTML = visible.length ? visible.map((item) => `<button class="structure-item" type="button" data-structure="${item.id}"
      data-group="${item.group}" aria-pressed="${item.id === selected.id}"><span class="dot"></span>${escapeHtml(item.name)}</button>`).join('')
      : '<p class="muted">No hay coincidencias en esta categoría.</p>';
  }
  function renderPlate() {
    const entry = resources.find((p) => p.id === plateKey) || resources[0];
    if (!entry) return;
    plateSelect.value = entry.id;
    const fallback = !contains(entry,selected.id);
    const note = entry.note || 'Selecciona un punto para abrir su ficha.';
    plate.innerHTML = entry.kind === 'image'
      ? imagePlate(entry,byId,{selected:selected.id}) +
        (entry.points.length ? `<div class="plate-alts" aria-label="Índice de puntos">${entry.points.map(({id},i) => `<button class="btn" data-pick="${id}" type="button">${i+1} · ${escapeHtml(byId[id].name)}</button>`).join('')}</div>` : '')
      : relationMap(entry,byId,selected.id);
    plate.insertAdjacentHTML('beforeend',`<p id="plate-help">${escapeHtml(note)}${fallback ? ' Esta lámina sirve de contexto para la ficha abierta.' : ''}</p>`);
    if (entry.kind === 'map') requestAnimationFrame(() => drawRelations(plate,entry));
  }
  function renderDetail() {
    const {name,id,pages,description,group,refs} = selected;
    const relation = relations[id];
    function links(ids,title) {
      if (!ids.length) return '';
      return `<div class="related-group"><h3>${title}</h3>${ids.map((key) => `<button class="link-btn" type="button" data-related="${key}">${escapeHtml(byId[key].name)}</button>`).join('')}</div>`;
    }
    const reverse = Object.keys(relations).filter((key) => relations[key].flat().includes(id));
    const available = hasModel(selected);
    details.innerHTML = `<p class="eyebrow" data-group="${group}"><span class="dot"></span>${groupLabels[group]}</p>
      <h2>${escapeHtml(name)}</h2><p>${escapeHtml(description)}</p>
      <span class="pages">${pages.length ? `Rotulado · p. ${pages.join(', ')}` : 'Referencia de apoyo'}</span>
      <div class="detail-actions">${available && !modelError
        ? mode === '3d'
          ? `<button class="btn" type="button" id="aislar">${icon('focus')}${isolated ? 'Quitar aislamiento' : 'Aislar'}</button>
              <button class="btn" type="button" id="enfocar">Centrar</button>`
          : '<button class="btn" type="button" id="ver-en-3d">Ver en 3D</button>'
        : '<span class="pages">Ficha y recursos 2D</span>'}</div>
      ${relation ? links(relation[0],'Elementos principales') + links(relation[1],'Relaciones o trayectos variables') : links(reverse,'Aberturas relacionadas')}
      <details><summary>Fuentes de esta ficha</summary>
        ${refs.map((key) => `<a href="${sources[key][1]}" target="_blank" rel="noopener">${escapeHtml(sources[key][0])}</a>`).join('')}
      </details>`;
    const isolateButton = $('#aislar',details);
    if (isolateButton) isolateButton.disabled = !viewer;
    const focusButton = $('#enfocar',details);
    if (focusButton) focusButton.disabled = !viewer;
  }
  function render() {
    renderCatalog();
    const is3d = mode === '3d';
    webgl.hidden = !is3d;
    $('#control-modelo',root).hidden = !is3d;
    $('#two-d-controls',root).hidden = is3d;
    plate.hidden = is3d;
    $('#capas-panel',root).hidden = !is3d;
    root.querySelectorAll('[data-view]').forEach((button) => {
      const three = button.dataset.view === '3d';
      button.disabled = three && Boolean(modelError);
      button.setAttribute('aria-pressed',three === is3d);
    });
    $('#visor-subtitulo',root).textContent = is3d ? 'Cabeza y cuello · Z-Anatomy' : 'Láminas y relaciones anatómicas';
    $('#ayuda-visor',root).textContent = is3d
      ? 'Arrastra para rotar. Rueda o pellizca para acercar. Dos dedos o arrastre secundario para desplazar.'
      : modelError || 'Selecciona puntos o nodos para identificar la estructura.';
    renderDetail();
    if (is3d) startModel(); else renderPlate();
    updateModel();
  }
  function click(event) {
    const button = event.target.closest('button');
    if (!button) return;
    const {cat,view,structure,camera,pick,related} = button.dataset;
    if (cat) setCategory(cat);
    if (view) {mode = view; if (mode === '2d') isolated = false; render();}
    if (structure || pick || related) {
      choose(structure || pick || related,pick ? 'plate' : 'catalog');
      if (event.detail === 0) {
        const selector = structure ? `[data-structure="${structure}"]`
          : pick ? `[data-pick="${pick}"]` : '#ficha h2';
        const next = $(selector,root);
        if (related) next?.setAttribute('tabindex','-1');
        next?.focus({preventScroll:true});
      }
    }
    if (camera && viewer) {
      if (camera === 'closer') viewer.zoom(.82);
      else if (camera === 'farther') viewer.zoom(1.22);
      else viewer[camera]();
    }
    if (button.id === 'aislar' && viewer) {
      isolated = !isolated;
      render();
      if (isolated) viewer.focus(selected.id);
      else viewer.reset();
      $('#aislar',details)?.focus();
    }
    if (button.id === 'enfocar') {
      layerSet.add(selected.group); updateModel(); viewer?.focus(selected.id);
    }
    if (button.id === 'ver-en-3d') {
      mode = '3d'; layerSet.add(selected.group); render(); viewer?.focus(selected.id);
    }
    if (button.id === 'restaurar-capas') {
      layerSet = new Set(layersByCategory[currentCategory]);
      isolated = false; render();
    }
  }
  categoriesHost.innerHTML = Object.entries(categories).map(([key,label]) => `<button class="category" type="button" data-cat="${key}">
    ${icon(key === 'todas' ? 'grid' : key)}<span>${label}</span>
    <small>${key === 'todas' ? items.length : items.filter((item) => item.category === key).length}</small></button>`).join('');
  plateSelect.innerHTML = resources.map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join('');
  plateKey = preferredPlate();
  plateSelect.addEventListener('change',() => {plateKey = plateSelect.value; renderPlate();});
  filter.addEventListener('input',() => {
    if (filter.value && currentCategory !== 'todas') currentCategory = 'todas';
    renderCatalog();
  });
  root.querySelectorAll('[data-layer]').forEach((input) => input.addEventListener('change',() => {
    for (const group of byLayer(input.dataset.layer)) {
      if (input.checked) layerSet.add(group); else layerSet.delete(group);
    }
    updateModel();
  }));
  root.addEventListener('click',click);
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(deferredResize);
    deferredResize = requestAnimationFrame(() => {
      const map = resources.find((entry) => entry.kind === 'map' && entry.id === plateKey);
      if (mode === '2d' && map) drawRelations(plate,map);
    });
  });
  observer.observe(plate);
  render();
  return () => { controller.abort(); observer.disconnect(); cancelAnimationFrame(deferredResize); root.removeEventListener('click',click); };
}
