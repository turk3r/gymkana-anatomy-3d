import { loadData } from './datos.js';
import { $, escapeHtml, heading } from './ui.js';
import { atlasView } from './atlas.js';
import { quizView, resultsView } from './quiz.js';

const storageKey = 'gymkana-anatomy-progress-v1';
const empty = () => ({history:[],review:{},preferences:{threshold:60,seconds:600}});
let memory = empty();
let permanent = true;
const store = {
  get() {
    if (!permanent) return memory;
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) || 'null');
      if (stored && Array.isArray(stored.history) && stored.review && stored.preferences) memory = stored;
    } catch {permanent = false;}
    return memory;
  },
  mutate(change) {
    const latest = store.get();
    change(latest);
    memory = latest;
    try {localStorage.setItem(storageKey,JSON.stringify(memory));}
    catch {permanent = false;}
  },
  isAvailable:() => permanent
};

const root = $('#vista');
let current = '';
let dispose;
let hasActiveQuiz;
let isAtResults;
const routes = new Set(['atlas','practica','gymkana','repaso','resultados','fuentes']);
function showSources(data) {
  root.innerHTML = `<div class="lesson">${heading('Material y procedencia','Fuentes y créditos','Las fichas se contrastaron con referencias académicas.')}
    <section class="card lesson-card"><h2>Atlas e ilustraciones</h2>
      <p>El modelo 3D y sus láminas renderizadas se adaptaron de <a href="https://github.com/Z-Anatomy/Models-of-human-anatomy" target="_blank" rel="noopener">Z-Anatomy</a> y se distribuyen con licencia <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>. El atlas se basa en BodyParts3D, © The Database Center for Life Science.</p>
      <p>Las láminas históricas derivan de las figuras de Henry Vandyke Carter en <cite>Anatomy of the Human Body</cite> (Gray, edición de 1918), de dominio público. Incluyen nomenclatura histórica en inglés. La ficha en español contiene la denominación actual.</p>
      <p class="notice">Las páginas de origen corresponden al material docente Rotulado Gymkana 2. Las fotografías de disección del PDF se consultaron para preparar las fichas.</p>
    </section>
    <section class="card lesson-card"><h2>Referencias anatómicas</h2><ul class="sources">
      ${Object.values(data.sources).map(([name,url]) => `<li><a href="${url}" target="_blank" rel="noopener">${escapeHtml(name)}</a></li>`).join('')}
    </ul></section></div>`;
}
function navigate(data,event,force = false) {
  const requested = location.hash.slice(1) || 'atlas';
  const [key,id] = requested.split('/');
  const route = routes.has(key) ? key : 'atlas';
  if (current === requested && !force) return;
  if (hasActiveQuiz?.() && !window.confirm('Hay un intento en curso. Si sales, perderás las respuestas de este intento. ¿Salir?')) {
    history.replaceState(null,'',`#${current}`);
    return;
  }
  dispose?.();
  dispose = undefined;
  hasActiveQuiz = undefined;
  isAtResults = undefined;
  current = requested;
  for (const link of document.querySelectorAll('#nav [data-route]')) {
    if (link.dataset.route === route) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  if (route === 'atlas') dispose = atlasView(root,data,id);
  else if (route === 'fuentes') showSources(data);
  else if (route === 'resultados') resultsView(root,data,store);
  else ({dispose,hasActiveQuiz,isAtResults} = quizView(root,data,store,route));
  if (event) { window.scrollTo(0,0);root.focus({preventScroll:true}); }
}

loadData().then((data) => {
  navigate(data);
  window.addEventListener('hashchange',(event) => navigate(data,event));
  document.addEventListener('click',(event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || link.target || link.hash !== location.hash || !isAtResults?.()) return;
    event.preventDefault();
    navigate(data,event,true);
  });
}).catch((error) => {
  root.innerHTML = `<p class="startup error" role="alert">No se pudieron cargar los datos. Abre el programa con el iniciador de Windows o desde su dirección HTTPS. ${escapeHtml(error.message)}</p>`;
});

const status = $('#offline');
async function showOffline() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    status.textContent = 'Caché PWA no disponible';
    return;
  }
  status.textContent = 'Preparando modo sin conexión…';
  try {
    const registration = await navigator.serviceWorker.register('./sw.js');
    const worker = registration.installing || registration.waiting || registration.active;
    function failed() {
      status.textContent = 'Caché sin preparar';
    }
    if (worker) worker.addEventListener('statechange',() => {
      if (worker.state === 'redundant' && !registration.active) failed();
    });
    await navigator.serviceWorker.ready;
    status.textContent = 'Listo sin conexión';
    status.dataset.ready = '1';
  } catch {
    status.textContent = 'Caché sin preparar';
  }
}
showOffline();
