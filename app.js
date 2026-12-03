'use strict';
const API = 'https://oss.exercisedb.dev/api/v1/exercises';
const KEY = 'treino.v1';

// ---------- dados ----------
function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || { workouts: [], logs: [], cur: null }; }
  catch { return { workouts: [], logs: [], cur: null }; }
}
let S = typeof localStorage !== 'undefined' ? load() : { workouts: [], logs: [], cur: null };
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch { alert('Não consegui salvar no celular (armazenamento cheio?).'); }
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// Melhor carga já feita (só séries marcadas) e o último registro do exercício.
function bestOf(logs, exId) {
  let b = 0;
  for (const l of logs) for (const e of l.entries) if (e.exId === exId)
    for (const s of e.sets) if (s.w > b) b = s.w;
  return b;
}
function lastOf(logs, exId) {
  for (let i = logs.length - 1; i >= 0; i--) {
    const e = logs[i].entries.find(x => x.exId === exId && x.sets.length);
    if (e) return { date: logs[i].date, sets: e.sets };
  }
  return null;
}
const fmtW = n => String(+n.toFixed(2)).replace('.', ',');
const fmtSets = sets => sets.map(s => `${fmtW(s.w)}×${s.r}`).join(', ');
const fmtDate = t => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Monta a sessão a partir do treino, já preenchendo com a última carga usada.
function newSession(w, logs) {
  return {
    wid: w.id, wname: w.name, start: Date.now(), idx: 0,
    ex: w.items.map(it => {
      const last = lastOf(logs, it.ex.id);
      return {
        exId: it.ex.id, ex: it.ex, label: it.label, note: it.note, rest: it.rest,
        sets: Array.from({ length: it.sets }, (_, i) => ({
          w: last?.sets[i]?.w ?? last?.sets.at(-1)?.w ?? 0, r: it.reps, done: false
        }))
      };
    })
  };
}
function finishSession(cur) {
  return {
    id: uid(), wid: cur.wid, wname: cur.wname, date: Date.now(), dur: Date.now() - cur.start,
    entries: cur.ex.map(e => ({ exId: e.exId, label: e.label, sets: e.sets.filter(s => s.done).map(({ w, r }) => ({ w, r })) }))
  };
}

// Atalhos em PT para buscar na base (que é em inglês).
const CHIPS = [['Supino', 'bench press'], ['Desenvolvimento', 'shoulder press'], ['Elevação lateral', 'lateral raise'],
  ['Agachamento', 'squat'], ['Leg press', 'leg press'], ['Terra', 'deadlift'], ['Remada', 'row'], ['Puxada', 'pulldown'],
  ['Rosca', 'curl'], ['Tríceps', 'triceps'], ['Panturrilha', 'calf raise'], ['Abdominal', 'crunch'], ['Crucifixo', 'fly'],
  ['Cadeira extensora', 'leg extension'], ['Mesa flexora', 'leg curl'], ['Elevação pélvica', 'hip thrust']];

// ---------- UI ----------
const $ = id => document.getElementById(id);
let view = 'home', editId = null, restT = null;

function setHeader(t, back, extra = '') {
  $('title').textContent = t; $('back').hidden = !back; $('hdr').innerHTML = extra;
}
function foot(html) { $('foot').hidden = !html; $('foot').innerHTML = html || ''; }
function go(v, id) { view = v; editId = id ?? editId; render(); scrollTo(0, 0); }

function render() {
  if (S.cur && view !== 'session' && view !== 'history') view = 'session';
  ({ home, edit, session, history: hist })[view]();
}

function home() {
  setHeader('Meus treinos', false, `<button class="ghost" onclick="go('history')">Histórico</button>`);
  $('app').innerHTML = (S.workouts.length ? S.workouts.map(w => `
    <div class="card">
      <div class="row"><div class="grow"><b>${esc(w.name)}</b><div class="mute">${w.items.length} exercícios · ${w.items.reduce((a, i) => a + i.sets, 0)} séries</div></div>
      <button onclick="go('edit','${w.id}')">Editar</button></div>
      <button class="pri" style="width:100%;margin-top:10px" onclick="start('${w.id}')" ${w.items.length ? '' : 'disabled'}>Começar treino</button>
    </div>`).join('') : `<div class="empty">Nenhum treino ainda.<br>Crie o primeiro, por exemplo "Treino A · Peito + Tríceps".</div>`)
    + credit();
  foot(`<button class="pri grow" onclick="newWorkout()">+ Novo treino</button>`);
}
const credit = () => `<p class="credit">Exercícios e animações por <a href="https://exercisedb.dev" target="_blank" rel="noopener">AscendAPI (ExerciseDB)</a></p>`;

function newWorkout() {
  ask('Nome do treino', '', name => {
    if (!name) return;
    const w = { id: uid(), name, items: [] }; S.workouts.push(w); save(); go('edit', w.id);
  });
}

function edit() {
  const w = S.workouts.find(x => x.id === editId); if (!w) return go('home');
  setHeader(w.name, true, `<button class="ghost" onclick="renameW()">Renomear</button>`);
  $('app').innerHTML = w.items.map((it, i) => `
    <div class="card"><div class="row">
      <img class="thumb" src="${esc(it.ex.gif)}" alt="" loading="lazy">
      <div class="grow"><b>${esc(it.label)}</b><div class="mute">${it.sets} × ${it.reps} · descanso ${it.rest}s</div></div>
    </div>
    <div class="row" style="margin-top:8px">
      <button class="icon" onclick="mv(${i},-1)" aria-label="Subir">↑</button><button class="icon" onclick="mv(${i},1)" aria-label="Descer">↓</button>
      <span class="grow"></span><button onclick="editItem(${i})">Ajustar</button><button class="danger" onclick="rmItem(${i})">Remover</button>
    </div></div>`).join('')
    + (w.items.length ? '' : `<div class="empty">Adicione exercícios ao treino.</div>`)
    + `<button class="danger" style="width:100%" onclick="delW()">Excluir treino</button>`;
  foot(`<button class="pri grow" onclick="searchDlg()">+ Adicionar exercício</button>`);
}
function curW() { return S.workouts.find(x => x.id === editId); }
function renameW() { const w = curW(); ask('Nome do treino', w.name, n => { if (n) { w.name = n; save(); render(); } }); }
function delW() { confirmDlg('Excluir este treino? O histórico continua salvo.', () => { S.workouts = S.workouts.filter(x => x.id !== editId); save(); go('home'); }); }
function mv(i, d) { const a = curW().items, j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; save(); render(); }
function rmItem(i) { curW().items.splice(i, 1); save(); render(); }

function editItem(i) {
  const it = curW().items[i];
  dlg(`<h3 style="margin-top:0">Ajustar exercício</h3>
    <label class="mute">Nome que aparece no treino</label><input id="f_l" value="${esc(it.label)}">
    <div class="row" style="margin-top:10px">
      <div class="grow"><label class="mute">Séries</label><input id="f_s" type="number" inputmode="numeric" value="${it.sets}"></div>
      <div class="grow"><label class="mute">Reps</label><input id="f_r" type="number" inputmode="numeric" value="${it.reps}"></div>
      <div class="grow"><label class="mute">Descanso (s)</label><input id="f_d" type="number" inputmode="numeric" value="${it.rest}"></div>
    </div>
    <label class="mute" style="display:block;margin-top:10px">Observação</label><input id="f_n" value="${esc(it.note || '')}" placeholder="ex.: não travar os cotovelos">
    <div class="row" style="margin-top:14px"><button class="grow" onclick="closeDlg()">Cancelar</button><button class="pri grow" id="f_ok">Salvar</button></div>`);
  $('f_ok').onclick = () => {
    const n = (id, min, max) => Math.min(max, Math.max(min, parseInt($(id).value) || min));
    it.label = $('f_l').value.trim() || it.label; it.sets = n('f_s', 1, 20); it.reps = n('f_r', 1, 100);
    it.rest = n('f_d', 0, 600); it.note = $('f_n').value.trim(); save(); closeDlg(); render();
  };
}

// ---------- busca na API ----------
function searchDlg() {
  dlg(`<div class="row"><input id="q" class="grow" placeholder="Buscar (em inglês)" enterkeyhint="search"><button class="icon" onclick="closeDlg()" aria-label="Fechar">✕</button></div>
    <div class="chips" style="margin-top:8px">${CHIPS.map(([pt, en]) => `<button data-q="${en}">${pt}</button>`).join('')}</div>
    <div id="res" style="max-height:60vh;overflow:auto;margin-top:8px"><p class="mute">Toque num atalho ou digite o nome em inglês.</p></div>`);
  const q = $('q');
  q.onkeydown = e => { if (e.key === 'Enter') doSearch(q.value); };
  document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { q.value = b.dataset.q; doSearch(b.dataset.q); });
}
let found = [];
async function doSearch(term, cursor) {
  term = term.trim(); if (!term) return;
  const res = $('res');
  if (!cursor) { found = []; res.innerHTML = '<p class="mute">Buscando…</p>'; }
  try {
    const url = `${API}?name=${encodeURIComponent(term)}&limit=25` + (cursor ? `&after=${encodeURIComponent(cursor)}` : '');
    const r = await fetch(url);
    if (r.status === 429) throw new Error('Limite de buscas da API atingido. Espere um pouco e tente de novo.');
    if (!r.ok) throw new Error('A API respondeu com erro ' + r.status);
    const j = await r.json();
    found = found.concat(j.data || []);
    res.innerHTML = (found.length ? found.map((e, i) => `
      <div class="row" style="padding:6px 0;border-bottom:1px solid var(--line)">
        <img class="thumb" src="${esc(e.gifUrl)}" alt="" loading="lazy">
        <div class="grow"><b>${esc(cap(e.name))}</b><div class="mute">${esc((e.targetMuscles || []).join(', '))} · ${esc((e.equipments || []).join(', '))}</div></div>
        <button class="pri" onclick="addEx(${i})" aria-label="Adicionar">+</button>
      </div>`).join('') : '<p class="mute">Nada encontrado. Tente outro termo em inglês.</p>')
      + (j.meta?.hasNextPage ? `<button id="more" style="width:100%;margin-top:8px">Carregar mais (${found.length} de ${j.meta.total})</button>` : '');
    if (j.meta?.hasNextPage) $('more').onclick = () => doSearch(term, j.meta.nextCursor);
  } catch (err) {
    res.innerHTML = `<p style="color:var(--bad)">${esc(err.message === 'Failed to fetch' ? 'Sem conexão com a API de exercícios.' : err.message)}</p>`;
  }
}
function addEx(i) {
  const e = found[i];
  curW().items.push({
    ex: { id: e.exerciseId, name: e.name, gif: e.gifUrl, target: e.targetMuscles || [], equip: e.equipments || [], steps: e.instructions || [] },
    label: cap(e.name), sets: 4, reps: 10, rest: 90, note: ''
  });
  save(); closeDlg(); render();
}

// ---------- execução do treino ----------
function start(id) { S.cur = newSession(S.workouts.find(w => w.id === id), S.logs); save(); go('session'); }

function session() {
  const c = S.cur; if (!c) return go('home');
  const e = c.ex[c.idx], all = c.ex.flatMap(x => x.sets), done = all.filter(s => s.done).length;
  const best = bestOf(S.logs, e.exId), last = lastOf(S.logs, e.exId);
  setHeader(c.wname, false, `<button class="danger" onclick="cancelS()">Sair</button>`);
  $('app').innerHTML = `
    <div class="row mute"><span class="grow">Exercício ${c.idx + 1}/${c.ex.length}</span><span id="clk">${clock(c.start)}</span><span>· ${done}/${all.length} séries</span></div>
    <div class="bar"><i style="width:${all.length ? done / all.length * 100 : 0}%"></i></div>
    <img class="gif" src="${esc(e.ex.gif)}" alt="Animação de ${esc(e.label)}">
    <h2 style="margin:12px 0 4px;font-size:20px">${esc(e.label)}</h2>
    <div class="tags">${e.ex.target.map(t => `<span class="tag">${esc(t)}</span>`).join('')}${e.ex.equip.map(t => `<span class="tag">${esc(t)}</span>`).join('')}${best ? `<span class="tag">Melhor: ${fmtW(best)} kg</span>` : ''}</div>
    <div class="card"><div>${e.sets.length} × ${e.sets[0]?.r ?? ''} · descanso ${e.rest}s${e.note ? ' · ' + esc(e.note) : ''}</div>
      ${last ? `<div class="mute">Da última vez (${fmtDate(last.date)}): ${fmtSets(last.sets)}</div>` : ''}</div>
    <table><thead><tr><th></th><th>Peso (kg)</th><th>Reps</th><th></th></tr></thead><tbody>
    ${e.sets.map((s, i) => `<tr class="${s.done ? 'done' : ''}"><td class="mute">${i + 1}</td>
      <td><div class="step"><button onclick="bump(${i},'w',-2.5)" aria-label="Menos peso">−</button><input inputmode="decimal" value="${fmtW(s.w)}" onchange="setV(${i},'w',this.value)" aria-label="Peso série ${i + 1}"><button onclick="bump(${i},'w',2.5)" aria-label="Mais peso">+</button></div></td>
      <td><div class="step"><button onclick="bump(${i},'r',-1)" aria-label="Menos reps">−</button><input inputmode="numeric" value="${s.r}" onchange="setV(${i},'r',this.value)" aria-label="Reps série ${i + 1}"><button onclick="bump(${i},'r',1)" aria-label="Mais reps">+</button></div></td>
      <td><button class="chk ${s.done ? 'on' : ''}" onclick="tick(${i})" aria-label="Série ${i + 1} feita">${s.done ? '✓' : ''}</button></td></tr>`).join('')}
    </tbody></table>
    <div class="row" style="margin-top:6px"><button class="ghost" onclick="addSet()">+ Adicionar série</button><span class="grow"></span>${e.sets.length > 1 ? `<button class="danger" onclick="rmSet()">− Série</button>` : ''}</div>
    ${e.ex.steps.length ? `<details class="card" style="margin-top:12px"><summary>Como fazer</summary><ol class="mute">${e.ex.steps.map(s => `<li>${esc(s.replace(/^Step:\d+\s*/, ''))}</li>`).join('')}</ol></details>` : ''}`;
  const lastEx = c.idx === c.ex.length - 1;
  foot(`<button class="grow" onclick="nav(-1)" ${c.idx ? '' : 'disabled'}>‹ Anterior</button>` +
    (lastEx ? `<button class="pri grow" onclick="finish()">Finalizar</button>` : `<button class="pri grow" onclick="nav(1)">Próximo ›</button>`));
}
function clock(t) { const s = Math.floor((Date.now() - t) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }

const curE = () => S.cur.ex[S.cur.idx];
function setV(i, k, v) { const n = parseFloat(String(v).replace(',', '.')); curE().sets[i][k] = isNaN(n) || n < 0 ? 0 : (k === 'r' ? Math.round(n) : n); save(); render(); }
function bump(i, k, d) { const s = curE().sets[i]; s[k] = Math.max(0, +(s[k] + d).toFixed(2)); save(); render(); }
function tick(i) { const s = curE().sets[i]; s.done = !s.done; save(); render(); if (s.done && curE().rest) restTimer(curE().rest); }
function addSet() { const a = curE().sets, l = a.at(-1); a.push({ w: l.w, r: l.r, done: false }); save(); render(); }
function rmSet() { curE().sets.pop(); save(); render(); }
function nav(d) { S.cur.idx += d; save(); render(); scrollTo(0, 0); }
function finish() {
  const n = S.cur.ex.flatMap(x => x.sets).filter(s => s.done).length;
  confirmDlg(n ? `Finalizar e salvar ${n} séries?` : 'Nenhuma série marcada. Finalizar mesmo assim (nada será salvo)?', () => {
    if (n) S.logs.push(finishSession(S.cur));
    S.cur = null; save(); stopRest(); go(n ? 'history' : 'home');
  });
}
function cancelS() { confirmDlg('Sair do treino sem salvar?', () => { S.cur = null; save(); stopRest(); go('home'); }); }

function restTimer(sec) {
  stopRest(); const end = Date.now() + sec * 1000, el = $('rest');
  const tickR = () => {
    const left = Math.ceil((end - Date.now()) / 1000);
    if (left <= 0) { el.innerHTML = 'Descanso acabou! Bora 💪'; navigator.vibrate?.(400); restT = setTimeout(stopRest, 3000); return; }
    el.innerHTML = `<span class="grow">Descanso</span><span class="big">${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</span><button onclick="stopRest()" style="background:#0002">Pular</button>`;
    restT = setTimeout(tickR, 250);
  };
  el.hidden = false; tickR();
}
function stopRest() { clearTimeout(restT); const el = $('rest'); if (el) el.hidden = true; }

// ---------- histórico ----------
function hist() {
  setHeader('Histórico', true);
  $('app').innerHTML = S.logs.length ? S.logs.slice().reverse().map(l => `
    <div class="card"><div class="row"><b class="grow">${esc(l.wname)}</b><span class="mute">${fmtDate(l.date)} · ${Math.round(l.dur / 60000)} min</span></div>
    ${l.entries.filter(e => e.sets.length).map(e => `<div class="mute"><b style="color:var(--ink)">${esc(e.label)}</b>: ${fmtSets(e.sets)}</div>`).join('')}
    <div class="mute" style="margin-top:6px">Volume: ${fmtW(l.entries.reduce((a, e) => a + e.sets.reduce((b, s) => b + s.w * s.r, 0), 0))} kg</div></div>`).join('')
    : `<div class="empty">Nenhum treino finalizado ainda.</div>`;
  foot(S.cur ? `<button class="pri grow" onclick="go('session')">Voltar ao treino</button>` : '');
}

// ---------- diálogos (alert/prompt nativos travam PWA no iOS) ----------
function dlg(html) { const d = $('dlg'); d.innerHTML = html; if (!d.open) d.showModal(); }
function closeDlg() { $('dlg').close(); }
function ask(label, val, cb) {
  dlg(`<label class="mute">${esc(label)}</label><input id="a_v" value="${esc(val)}">
    <div class="row" style="margin-top:12px"><button class="grow" onclick="closeDlg()">Cancelar</button><button class="pri grow" id="a_ok">OK</button></div>`);
  const v = $('a_v'); v.focus();
  const ok = () => { closeDlg(); cb(v.value.trim()); };
  $('a_ok').onclick = ok; v.onkeydown = e => { if (e.key === 'Enter') ok(); };
}
function confirmDlg(msg, cb) {
  dlg(`<p style="margin-top:0">${esc(msg)}</p><div class="row"><button class="grow" onclick="closeDlg()">Cancelar</button><button class="pri grow" id="c_ok">Confirmar</button></div>`);
  $('c_ok').onclick = () => { closeDlg(); cb(); };
}

if (typeof document !== 'undefined') {
  $('back').onclick = () => go(S.cur ? 'session' : 'home');
  render();
  setInterval(() => { const k = $('clk'); if (k && S.cur) k.textContent = clock(S.cur.start); }, 1000);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.storage?.persist?.();
}
if (typeof module !== 'undefined') module.exports = { bestOf, lastOf, newSession, finishSession, fmtSets };
