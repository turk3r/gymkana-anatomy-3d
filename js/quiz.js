import { categories, normalize } from './datos.js';
import { $, escapeHtml, heading } from './ui.js';
import { imagePlate } from './laminas.js';

const modes = {practica:'Práctica',gymkana:'Gymkana',repaso:'Repaso'};
const types = {alternativa:'Alternativas',escrita:'Respuesta escrita',visual:'Selección en lámina'};
const formatter = new Intl.NumberFormat('es-CL',{minimumFractionDigits:1,maximumFractionDigits:1});
export const formatGrade = (grade) => formatter.format(grade);
export function gradeFor(score, total, requirement) {
  const ratio = total ? score/total : 0;
  const threshold = requirement/100;
  const grade = ratio < threshold ? 1+3*ratio/threshold : 4+3*(ratio-threshold)/(1-threshold);
  return Math.round(grade*10)/10;
}
export function shuffle(values, random = Math.random) {
  const result = [...values];
  for (let i=result.length-1; i>0; i--) {
    const j = Math.floor(random()*(i+1));
    [result[i],result[j]] = [result[j],result[i]];
  }
  return result;
}
export function asAnswer(text) {
  return normalize(text).replace(/^(el |la |los |las )/,'').trim();
}
export function summary(questions, responses, data, threshold) {
  const grouped = {};
  const records = questions.map((question,i) => {
    const category = data.byId[question.item].category;
    const row = grouped[category] ||= {correct:0,total:0};
    const correct = responses[i]?.correct || false;
    row.total++;
    row.correct += Number(correct);
    return {question:question.id, answer:responses[i]?.answer || '', correct};
  });
  const correct = records.filter((entry) => entry.correct).length;
  const total = records.length;
  const skipped = records.filter((entry) => !entry.answer).length;
  return {grouped,records,correct,total,skipped, percent:total ? Math.round(correct/total*100) : 0,
    grade:gradeFor(correct,total,threshold),threshold};
}
function pickQuestions(pool, count, mixed) {
  if (!mixed) return shuffle(pool).slice(0,count);
  const queues = Object.keys(types).map((type) => shuffle(pool.filter((question) => question.type === type)));
  const result = [];
  const seen = new Set();
  while (result.length < count && queues.some((queue) => queue.length)) {
    for (const queue of shuffle(queues)) {
      if (result.length >= count) break;
      const index = queue.findIndex((q) => !seen.has(q.item));
      const [entry] = queue.splice(index < 0 ? 0 : index,1);
      if (entry) {result.push(entry); seen.add(entry.item);}
    }
  }
  return shuffle(result);
}
function metrics(result) {
  return `<div class="stat-grid">
    <div class="stat"><b>${result.correct}</b><span>Correctas</span></div>
    <div class="stat"><b>${result.total-result.correct}</b><span>Incorrectas</span></div>
    <div class="stat"><b>${result.percent}%</b><span>Rendimiento</span></div>
    <div class="stat"><b>${formatGrade(result.grade)}</b><span>Nota · exigencia ${result.threshold}%</span></div>
  </div>`;
}
function performance(grouped) {
  return `<div class="table-wrap"><table><thead><tr><th scope="col">Categoría</th><th scope="col">Correctas</th><th scope="col">Rendimiento</th></tr></thead>
  <tbody>${Object.entries(grouped).map(([key,row]) => `<tr><th scope="row">${categories[key]}</th><td>${row.correct} / ${row.total}</td><td>${Math.round(row.correct/row.total*100)}%</td></tr>`).join('')}</tbody></table></div>`;
}
export function renderAttempt(result, data) {
  return `${metrics(result)}${result.skipped ? `<p class="notice">${result.skipped} sin responder, incluidas en las incorrectas.</p>` : ''}
  <h3>Rendimiento por categoría</h3>${performance(result.grouped)}
  <details open><summary>Revisar preguntas y respuestas</summary>${result.records.map((row,i) => {
    const q = data.byQuestion[row.question];
    if (!q) return '';
    const item = data.byId[q.item];
    const userAnswer = !row.answer ? 'Sin responder'
      : q.type === 'visual' ? data.byId[row.answer]?.name || row.answer : row.answer;
    return `<div class="question-review"><h3>${i+1}. ${escapeHtml(q.prompt)}</h3>
      <p><strong class="${row.correct ? '' : 'error'}">${row.correct ? 'Correcta' : 'Incorrecta'}</strong> · ${escapeHtml(userAnswer)}</p>
      <p>Respuesta · ${escapeHtml(q.answer || item.name)}. ${escapeHtml(q.explain || item.description)}</p>
      <a href="#atlas/${item.id}">Abrir ficha</a></div>`;
  }).join('')}</details>`;
}

export function quizView(root, data, store, mode) {
  const state = store.get();
  let timer;
  let questions = [];
  let answers = [];
  let index = 0;
  let settings;
  let expires;
  let visualChoice = '';
  let locked = false;
  let inProgress = false;
  let atResults = false;
  const instant = mode !== 'gymkana';
  const eligible = mode === 'repaso'
    ? Object.keys(state.review).map((id) => data.byQuestion[id]).filter(Boolean)
    : data.bank;
  const defaultCount = mode === 'gymkana' ? 15 : 10;

  const html = (title, subtitle, content) => {
    root.innerHTML = `<div class="lesson">${heading('Entrenamiento', title, subtitle)}${content}</div>`;
  };
  function filterPool(form) {
    const category = form.elements.categoria.value;
    const type = form.elements.formato.value;
    return eligible.filter((q) => (category === 'todas' || data.byId[q.item].category === category)
      && (type === 'mixto' || q.type === type));
  }
  function config() {
    const title = modes[mode];
    const subtitles = {
      practica:'Resuelve preguntas y recibe retroalimentación al responder.',
      gymkana:'Resuelve estaciones al azar con un tiempo total configurable.',
      repaso:'Vuelve a intentar las preguntas que dejaste pendientes o respondiste mal.'
    };
    if (mode === 'repaso' && !eligible.length) {
      html(title,subtitles[mode],'<section class="card lesson-card"><h2>No hay preguntas pendientes</h2><p>Las respuestas incorrectas de tus intentos aparecerán aquí.</p><div class="actions"><a class="btn primary" href="#practica">Ir a práctica</a></div></section>');
      return;
    }
    html(title,subtitles[mode],`<form class="card lesson-card" id="config-sesion">
      <h2>Configurar sesión</h2>
      <div class="form-grid">
        <label class="field">Categoría<select name="categoria">${Object.entries(categories).map(([key,name]) => `<option value="${key}">${name}</option>`).join('')}</select></label>
        <label class="field">Formato<select name="formato"><option value="mixto">Mixto</option>${Object.entries(types).map(([key,name]) => `<option value="${key}">${name}</option>`).join('')}</select></label>
        <label class="field">Cantidad de preguntas<input name="cantidad" type="number" min="1" required value="${Math.min(defaultCount,eligible.length)}"><small id="pool-size"></small></label>
        <label class="field">Exigencia para 4,0 (%)<input name="exigencia" type="number" min="1" max="99" required value="${state.preferences.threshold}"></label>
        ${mode === 'gymkana' ? `<label class="field">Tiempo total (segundos)<input name="tiempo" type="number" min="5" max="7200" required value="${state.preferences.seconds}"></label>` : ''}
      </div>
      <button class="btn primary" type="submit">Comenzar ${title.toLowerCase()}</button>
      <p class="form-status" id="config-status" role="status"></p>
    </form>`);
    const form = $('#config-sesion',root);
    const amount = form.elements.cantidad;
    function updateCount() {
      const pool = filterPool(form);
      amount.max = Math.max(1,pool.length);
      if (Number(amount.value) > pool.length) amount.value = String(Math.max(1,pool.length));
      $('#pool-size',form).textContent = `${pool.length} disponibles`;
      form.querySelector('button[type=submit]').disabled = pool.length === 0;
    }
    form.elements.categoria.addEventListener('change',updateCount);
    form.elements.formato.addEventListener('change',updateCount);
    updateCount();
    form.addEventListener('submit',(event) => {
      event.preventDefault();
      const pool = filterPool(form);
      if (!pool.length || !form.reportValidity()) return;
      settings = {threshold:Number(form.elements.exigencia.value),
        seconds:mode === 'gymkana' ? Number(form.elements.tiempo.value) : state.preferences.seconds};
      store.mutate((latest) => { latest.preferences = settings; });
      questions = pickQuestions(pool,Number(amount.value),form.elements.formato.value === 'mixto').map((question) =>
        question.options ? {...question, options:shuffle(question.options)} : question);
      expires = mode === 'gymkana' ? Date.now()+settings.seconds*1000 : 0;
      inProgress = true;
      showQuestion(true);
      if (expires) timer = setInterval(tick,200);
    });
  }
  function tick() {
    const ms = expires-Date.now();
    if (ms <= 0) {finish(true);return false;}
    const secs = Math.ceil(ms/1000);
    const digits = `${String(Math.floor(secs/60)).padStart(2,'0')}:${String(secs%60).padStart(2,'0')}`;
    const clock = $('#reloj',root);
    if (clock) { clock.textContent = digits; clock.classList.toggle('soon',secs <= 15); }
    return true;
  }
  function showQuestion(focusTitle = false) {
    visualChoice = '';
    locked = false;
    const question = questions[index];
    const target = data.byId[question.item];
    const illustrated = question.plate && question.type === 'escrita';
    const markedPlate = illustrated ? data.plates.find((plate) => plate.id === question.plate) : null;
    const options = {
      alternativa: () => `<div class="options" role="group" aria-label="Alternativas">${question.options.map((option,i) =>
        `<label class="option"><input type="radio" name="respuesta" value="${i}" required>${escapeHtml(option)}</label>`).join('')}</div>`,
      escrita: () => `${markedPlate ? `<div class="quiz-plate">${imagePlate(markedPlate,data.byId,{
        quiz:true,fixed:true,visibleIds:[question.item]
      })}</div>` : ''}
      <label class="field">Tu respuesta<input class="write-answer" name="respuesta" type="text" maxlength="180" autocomplete="off" required></label>`,
      visual: () => `<div class="quiz-plate">${imagePlate(data.plates.find((plate) => plate.id === question.plate),data.byId,{quiz:true})}</div>
        <p class="form-status" id="punto-elegido" aria-live="polite">Elige un punto de la lámina.</p>`
    };
    html(modes[mode], mode === 'gymkana' ? 'La corrección aparecerá al finalizar.' : 'Puedes saltar una pregunta y retomarla en Repaso.',
      `<section class="card lesson-card">
        <div class="quiz-meta"><span>Pregunta ${index+1} de ${questions.length} · ${categories[target.category]} · ${types[question.type]}</span>
          ${expires ? '<span id="reloj" class="timer" role="timer" aria-label="Tiempo restante"></span>' : ''}</div>
        <progress aria-label="Avance" value="${index+1}" max="${questions.length}"></progress>
        <h2 class="question" id="enunciado" tabindex="-1">${escapeHtml(question.prompt)}</h2>
        <form id="respuesta-form">${options[question.type]()}
          <div class="actions"><button class="btn primary" id="responder" type="submit" ${question.type === 'visual' ? 'disabled' : ''}>Responder</button>
          <button class="btn" id="saltar" type="button">Saltar</button>
          ${mode === 'gymkana' ? '<button class="link-btn" id="terminar" type="button">Entregar ahora</button>' : ''}</div>
          <p class="form-status" id="respuesta-status" role="status"></p>
        </form><div id="devolucion"></div>
      </section>`);
    const form = $('#respuesta-form',root);
    for (const pin of form.querySelectorAll('[data-pick]')) pin.addEventListener('click',() => {
      visualChoice = pin.dataset.pick;
      form.querySelectorAll('[data-pick]').forEach((button) => button.setAttribute('aria-pressed',button === pin));
      $('#punto-elegido',form).textContent = `Punto ${pin.dataset.pin} seleccionado.`;
      $('#responder',form).disabled = false;
    });
    form.addEventListener('submit',(event) => {
      event.preventDefault();
      if (locked || (expires && !tick())) return;
      const field = form.elements.respuesta;
      const answer = question.type === 'visual' ? visualChoice
        : question.type === 'alternativa' ? question.options[Number(field.value)] : field.value.trim();
      if (!answer) {$('#respuesta-status',form).textContent = 'Ingresa o selecciona una respuesta.';return;}
      const expected = question.answer || target.name;
      const correct = question.type === 'visual' ? answer === target.id
        : question.type === 'alternativa' ? answer === expected
        : [expected,...(question.accept || []),...(question.answer ? [] : target.aliases)].some((value) => asAnswer(value) === asAnswer(answer));
      record(answer,correct);
    });
    $('#saltar',form).addEventListener('click',() => {
      if (!locked && (!expires || tick())) record('',false);
    });
    $('#terminar',form)?.addEventListener('click',() => finish(false));
    if (expires) tick();
    if (focusTitle) $('#enunciado',root)?.focus();
  }
  function record(answer,correct) {
    locked = true;
    answers[index] = {answer,correct};
    if (!instant) { advance();return; }
    const question = questions[index];
    const item = data.byId[question.item];
    for (const el of $('#respuesta-form',root).querySelectorAll('input,button')) el.disabled = true;
    $('#devolucion',root).innerHTML = `<div class="feedback ${correct ? '' : 'bad'}" role="status">
      <strong>${correct ? 'Respuesta correcta' : answer ? 'Respuesta incorrecta' : 'Pregunta omitida'}</strong>
      <p>${escapeHtml(question.answer || item.name)}. ${escapeHtml(question.explain || item.description)}</p>
      <a href="#atlas/${item.id}" target="_blank" rel="noopener">Abrir ficha en otra pestaña</a>
    </div><div class="actions"><button class="btn primary" id="siguiente" type="button">${index+1 === questions.length ? 'Ver resultado' : 'Siguiente pregunta'}</button></div>`;
    $('#siguiente',root).addEventListener('click',advance);
    $('#siguiente',root).focus();
  }
  function advance() {
    index++;
    if (index >= questions.length) finish(false);
    else showQuestion(true);
  }
  function finish(timedOut) {
    if (!inProgress) return;
    inProgress = false;
    atResults = true;
    clearInterval(timer);
    const result = {...summary(questions,answers,data,settings.threshold), mode, timedOut, date:new Date().toISOString()};
    store.mutate((latest) => {
      latest.history.unshift(result);
      latest.history = latest.history.slice(0,200);
      for (const row of result.records) {
        if (row.correct) delete latest.review[row.question];
        else latest.review[row.question] = (latest.review[row.question] || 0)+1;
      }
    });
    html('Resultado', `${modes[mode]} finalizada.${timedOut ? ' Se acabó el tiempo.' : ''}`,
      `<section class="card lesson-card">${renderAttempt(result,data)}
        <div class="actions"><a class="btn primary" href="#repaso">Ir a repaso</a><a class="btn" href="#resultados">Abrir historial</a></div>
      </section>`);
    root.querySelector('h1')?.setAttribute('tabindex','-1');
    root.querySelector('h1')?.focus();
  }
  config();
  return {dispose:() => clearInterval(timer), hasActiveQuiz:() => inProgress, isAtResults:() => atResults};
}

export function resultsView(root,data,store) {
  const state = store.get();
  const all = state.history;
  const grouped = {};
  for (const attempt of all) for (const [key,row] of Object.entries(attempt.grouped)) {
    const aggregate = grouped[key] ||= {correct:0,total:0};
    aggregate.correct += row.correct;
    aggregate.total += row.total;
  }
  root.innerHTML = `<div class="lesson">${heading('Progreso','Mis resultados','Consulta tus intentos y revisa en qué categorías necesitas practicar.')}
    ${store.isAvailable() ? '' : '<p class="notice">Este navegador bloquea el almacenamiento permanente. El progreso se conserva durante esta visita.</p>'}
    <section class="card lesson-card"><h2>Historial local</h2>
    ${all.length ? `<p class="muted">${all.length} ${all.length === 1 ? 'intento guardado' : 'intentos guardados'}</p>
      <div class="table-wrap"><table><thead><tr><th>Fecha (Chile)</th><th>Modo</th><th>Aciertos</th><th>Rendimiento</th><th>Nota</th><th>Exigencia</th><th></th></tr></thead>
      <tbody>${all.map((entry,i) => `<tr>
        <td>${new Date(entry.date).toLocaleString('es-CL',{dateStyle:'short',timeStyle:'short',timeZone:'America/Santiago'})}</td>
        <td>${modes[entry.mode]}</td><td>${entry.correct}/${entry.total}</td><td>${entry.percent}%</td>
        <td>${formatGrade(entry.grade)}</td><td>${entry.threshold}%</td>
        <td><button class="link-btn" data-attempt="${i}" type="button">Ver intento</button></td></tr>`).join('')}</tbody></table></div>`
      : '<p>Completa una práctica o una gymkana para registrar tu primer intento.</p>'}</section>
    ${all.length ? `<section class="card lesson-card"><h2>Rendimiento acumulado</h2>${performance(grouped)}</section>` : ''}
    <section class="card lesson-card" id="intento" hidden></section></div>`;
  root.querySelectorAll('[data-attempt]').forEach((button) => button.addEventListener('click',() => {
    const host = $('#intento',root);
    host.innerHTML = `<h2 tabindex="-1">Detalle del intento</h2>${renderAttempt(all[Number(button.dataset.attempt)],data)}`;
    host.hidden = false;
    $('h2',host).focus();
  }));
}
