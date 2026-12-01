// ==UserScript==
// @name         Автоотклик hh.ru
// @namespace    d1manych-job-search
// @version      0.24
// @description  Автоотклик на вакансии hh.ru по категориям с письмом из резюме (данные из приложения «Поиск удалённой работы»)
// @match        https://hh.ru/*
// @match        https://*.hh.ru/*
// @match        https://d1manych.github.io/job-search/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addValueChangeListener
// @grant        GM_openInTab
// @run-at       document-idle
// @noframes
// @updateURL    https://raw.githubusercontent.com/D1MANYCH/job-search/main/hh-autoapply.user.js
// @downloadURL  https://raw.githubusercontent.com/D1MANYCH/job-search/main/hh-autoapply.user.js
// ==/UserScript==
(function () {
'use strict';

const DAY_LIMIT = 30, PAUSE_MIN = 5, PAUSE_MAX = 5, SEARCH_PAGES = 2;
const OLD_CATS = `Менеджер по клиентам | 1 | account manager; менеджер по работе с клиентами IT; customer success; клиентский менеджер
Продажи IT/SaaS | 2 | менеджер по продажам SaaS; менеджер по продажам IT-услуг; менеджер Битрикс24; менеджер Яндекс 360
Техподдержка | 1 | специалист технической поддержки; специалист клиентской поддержки
Тендеры | 2 | специалист по тендерам IT; тендерный специалист`;
// фразы ищутся в названии вакансии как точная фраза в кавычках
const CATS_014 = `Менеджер по клиентам | 1 | account manager; менеджер по работе с клиентами; клиентский менеджер; customer success
Продажи IT/SaaS | 2 | менеджер по продажам SaaS; менеджер по продажам IT; менеджер по продажам Битрикс24; менеджер по продажам Яндекс 360
Техподдержка | 1 | специалист технической поддержки; специалист клиентской поддержки
Тендеры | 2 | специалист по тендерам; тендерный специалист; менеджер по тендерам`;
const CATS_021 = `Менеджер по клиентам | 1 | account manager; менеджер по работе с клиентами; клиентский менеджер; customer success
Продажи IT/SaaS | 2 | менеджер по продажам SaaS; менеджер по продажам IT; менеджер по продажам Битрикс24; менеджер по продажам Яндекс 360
Техподдержка | 1 | специалист технической поддержки; специалист клиентской поддержки; специалист службы поддержки; специалист поддержки пользователей
Сопровождение клиентов | 1 | менеджер по сопровождению клиентов; специалист по сопровождению клиентов; менеджер клиентского сервиса; специалист клиентского сервиса; специалист службы заботы
Внедрение и онбординг | 1 | специалист по внедрению; менеджер по внедрению; менеджер по онбордингу
Тендеры | 2 | специалист по тендерам; тендерный специалист; менеджер по тендерам`;
// строка «# Группа» начинает группу категорий
const DEF_CATS = `# Клиентский сервис
Менеджер по клиентам | 1 | account manager; менеджер по работе с клиентами; customer success
Сопровождение клиентов | 1 | менеджер по сопровождению клиентов; специалист по сопровождению клиентов; менеджер клиентского сервиса; специалист клиентского сервиса; специалист службы заботы
Внедрение и онбординг | 1 | специалист по внедрению; менеджер по внедрению; менеджер по онбордингу
Работа с партнёрами | 1 | менеджер по работе с партнерами; менеджер по работе с партнёрами; partner manager
Контроль качества | 1 | специалист по контролю качества; менеджер по качеству обслуживания
# Поддержка
Техподдержка | 1 | специалист технической поддержки; специалист клиентской поддержки; специалист службы поддержки; специалист поддержки пользователей
Чат-поддержка | 1 | оператор чата; специалист чат-поддержки; оператор поддержки; менеджер поддержки
Контакт-центр | 1 | оператор контакт-центра; специалист контактного центра; оператор call-центра
# Офис и администрирование
Ассистент руководителя | 1 | ассистент руководителя; помощник руководителя; персональный ассистент; бизнес-ассистент
Координатор | 1 | координатор проектов; координатор по работе с клиентами; менеджер-координатор
Документооборот | 1 | специалист по документообороту; делопроизводитель; специалист по договорной работе
Ввод данных | 1 | оператор ввода данных; специалист по вводу данных; оператор ПК
Контент и модерация | 1 | модератор; контент-менеджер
# Закупки, тендеры, маркетплейсы
Тендеры | 2 | специалист по тендерам; тендерный специалист; менеджер по тендерам
Закупки | 2 | специалист по закупкам; менеджер по закупкам
Маркетплейсы | 1 | менеджер маркетплейсов; менеджер по работе с маркетплейсами; специалист по маркетплейсам
# Продажи
Продажи IT/SaaS | 2 | менеджер по продажам SaaS; менеджер по продажам IT; менеджер по продажам Битрикс24; менеджер по продажам Яндекс 360
Продажи B2B | 2 | менеджер по продажам B2B; менеджер по развитию бизнеса; business development`;
// какой текст ищем в названии резюме на hh.ru для «Резюме 1/2» приложения
const RES_KEY = { 1: 'account manager', 2: 'продаж' };

const get = (k, d) => GM_getValue(k, d), set = (k, v) => GM_setValue(k, v);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const today = () => new Date().toLocaleDateString('sv');
// прогон ведёт только вкладка, где его запустили: другие вкладки hh.ru с устаревшим состоянием его не подхватывают
// номер хранится в window.name: он общий для hh.ru и поддоменов (perm.hh.ru), а sessionStorage у каждого поддомена свой
const TAB = (/^aaTab:(.+)/.exec(window.name) || [])[1] || (window.name = 'aaTab:' + (sessionStorage.aaTab || String(Date.now() + Math.random()))).slice(6);
const low = s => (s || '').toLowerCase();

// ---------- состояние ----------
const cats = () => { let group = ''; return (get('cats', DEF_CATS)).split('\n').map(l => l.trim()).flatMap(l => {
  if (l.startsWith('#')) { group = l.slice(1).trim(); return []; }
  const [name, res, ph] = l.split('|').map(x => x.trim());
  return name && ph != null ? [{ name, group, res: res === '2' ? 2 : 1, phrases: ph.split(';').map(x => x.trim()).filter(Boolean) }] : [];
}); };
const run = () => get('run', { active: false });
const setRun = r => set('run', r);
function counter() { const c = get('count', { d: today(), n: 0 }); return c.d === today() ? c : { d: today(), n: 0 }; }

// ---------- страница приложения: забираем настройки, резюме и шаблоны ----------
if (location.host === 'd1manych.github.io') {
  try {
    const s = JSON.parse(localStorage.getItem('jobsApp'));
    if (s) {
      set('app', { settings: s.settings, templates: s.templates, facts: s.facts, profile: s.profile, ts: Date.now() });
      const n = document.createElement('div');
      n.textContent = 'Автоотклик: настройки и резюме переданы в скрипт';
      n.style.cssText = 'position:fixed;bottom:16px;left:16px;z-index:99999;background:#2e7d32;color:#fff;padding:8px 12px;border-radius:8px;font:14px sans-serif';
      document.body.append(n); setTimeout(() => n.remove(), 4000);
    }
  } catch (e) {}
  // журнал автооткликов — в приложение (при открытии, по запросу и при каждой новой записи)
  const sendLog = () => window.postMessage({ type: 'hh-aa-log', log: get('log', []), limit: DAY_LIMIT }, location.origin);
  // состояние прогона и категории — для кнопок автоотклика в приложении
  const sendState = () => { const r = run(); window.postMessage({ type: 'hh-aa-state', cats: cats().map(k => ({ name: k.name, group: k.group, res: k.res, phrases: k.phrases })), sel: get('lastSel', []),
    active: !!r.active, dry: !!r.dry, pending: r.owner === 'pending', queue: (r.queue || []).length, nextAt: r.nextAt || 0, n: counter().n, limit: DAY_LIMIT }, location.origin); };
  window.addEventListener('message', e => {
    const d = e.origin === location.origin && e.data;
    if (!d) return;
    if (d.type === 'hh-aa-get') { sendLog(); sendState(); }
    if (d.type === 'hh-aa-sel' && Array.isArray(d.sel)) set('lastSel', d.sel);
    if (d.type === 'hh-aa-start' && Array.isArray(d.sel) && d.sel.length && !run().active) {
      set('lastSel', d.sel);
      // прогон забирает вкладка hh.ru: уже открытая — на ближайшем такте (до 30 с), иначе открываем новую
      setRun({ active: true, id: Date.now(), owner: 'pending', dry: !!d.dry, selected: d.sel, queue: [], nextAt: 0 });
      if (!Object.values(get('tabs', {})).some(t => Date.now() - t < 90e3)) GM_openInTab('https://hh.ru/', { active: true });
    }
    if (d.type === 'hh-aa-stop' && run().active) {
      setRun({ ...run(), active: false, current: null });
      const l = get('log', []); l.push({ t: new Date().toISOString(), status: 'остановлено: из приложения' }); set('log', l.slice(-2000));
    }
  });
  GM_addValueChangeListener('log', sendLog);
  ['run', 'count', 'lastSel'].forEach(k => GM_addValueChangeListener(k, sendState));
  sendLog(); sendState();
  return;
}

// ---------- вкладки hh.ru: прогон только при одной открытой ----------
// фоновые вкладки Chrome тормозит до раза в минуту, поэтому вкладка считается живой 90 с
const TAB_TTL = 90e3;
function beat() { const t = get('tabs', {}), now = Date.now(); for (const k in t) if (now - t[k] > TAB_TTL) delete t[k]; t[TAB] = now; set('tabs', t); }
const otherTabs = () => { const t = get('tabs', {}), now = Date.now(); return Object.keys(t).filter(k => k !== TAB && now - t[k] < TAB_TTL).length; };
beat(); setInterval(beat, 20e3);
addEventListener('pagehide', e => { if (!e.persisted) { const t = get('tabs', {}); delete t[TAB]; set('tabs', t); } });

// ---------- письмо (перенесено из приложения: letter/pickFacts/factDrafts/profSub) ----------
const TPL_PH = ['У меня {опыт_лет} опыта работы с клиентами, последнее место — {последнее_место}.', 'У меня {опыт_лет} опыта в продажах, последнее место — {последнее_место}.'];
const ACH = /\d|увелич|рост|вырос|выполн|привлек|снизи|сократ|запуст|внедр|заключ|удерж|победи|лучш|открыл|налади|построи/i;
const STOPW = new Set(['более', 'менее', 'также', 'около', 'через', 'после', 'всего', 'который', 'которые', 'которых', 'между', 'своих', 'своей', 'своего']);
const stem = w => w.replace(/(ами|ями|ого|его|ому|ему|ыми|ими|ых|их|ах|ях|ов|ев|ей|ий|ый|ой|ая|яя|ое|ее|ые|ие|ам|ям|ом|ем|ую|юю|а|я|о|е|ы|и|у|ю|ь)$/, '');
const plural = (n, a, b, c) => { const m = n % 100, k = n % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };
const textOf = v => `${v.title} ${v.company} ${v.req || ''}`.toLowerCase();

function parseFacts(src) {
  return (src || '').split('\n').map(l => l.split('|')).filter(p => p.length > 1).map(([k, ...t]) => ({
    keys: k.split(',').map(x => x.trim().toLowerCase()).filter(Boolean), text: t.join('|').trim()
  }));
}
function factDrafts(A) {
  const have = low(A.facts), out = [];
  ['r1', 'r2'].forEach((r, n) => (A.profile?.[r]?.jobs || []).forEach(j => (j.text || '').split(/\n|(?<=[.!?])\s+/).forEach(s => {
    s = s.replace(/^[-–—•*\s]+/, '').trim();
    if (s.length < 20 || s.length > 250 || !ACH.test(s) || have.includes(low(s)) || out.some(d => d.endsWith('| ' + s))) return;
    const keys = [...new Set((low(s).match(/[a-zа-яё]{5,}/g) || []).filter(w => !STOPW.has(w)).map(stem))].slice(0, 4);
    out.push(['#' + (n + 1), ...keys].join(', ') + ' | ' + s);
  })));
  return out.slice(0, 12);
}
function pickFacts(A, v, r) {
  const txt = textOf(v), F = [...parseFacts(A.facts), ...parseFacts(factDrafts(A).join('\n')).filter(f => f.keys.includes('#' + r))]
    .filter(f => !f.text.startsWith('['));
  const out = F.map((f, i) => ({ f, i, s: f.keys.filter(k => k[0] !== '#' && txt.includes(k)).length }))
    .filter(x => x.s > 0).sort((a, b) => b.s - a.s || a.i - b.i).slice(0, 2).map(x => x.f.text);
  for (const f of F) {
    if (out.length >= 2) break;
    if (f.keys.includes('#' + r) && !out.includes(f.text)) out.push(f.text);
  }
  return out;
}
function profVals(p = {}) {
  const w = (p.fio || '').split(/\s+/).filter(Boolean), j = p.jobs?.[0];
  const role = j?.role ? (/^[А-ЯЁA-Z][а-яёa-z]/.test(j.role) ? j.role[0].toLowerCase() + j.role.slice(1) : j.role) : '';
  return {
    имя: w.length === 3 ? `${w[1]} ${w[0]}` : w.join(' '),
    о_себе: p.about || '', должность_резюме: p.title || '',
    опыт_лет: p.expYears ? `${p.expYears} ${plural(p.expYears, 'год', 'года', 'лет')}` : '',
    последнее_место: j ? [role, j.company].filter(Boolean).join(' в ') : ''
  };
}
function letter(A, v, r) {
  let t = (A.templates?.['r' + r] || '').replace(/\[Имя Фамилия\]/g, '{имя}').replace(/\[1–2 предложения[^\]]*\]/g, TPL_PH[r - 1])
    .replaceAll('{компания}', v.company || 'вашей компании').replaceAll('{должность}', v.title)
    .replaceAll('{факты}', pickFacts(A, v, r).map(f => '— ' + f).join('\n'));
  const p = A.profile?.['r' + r] || {};
  for (const [k, val] of Object.entries(profVals(p))) t = t.replaceAll(`{${k}}`, val || `[${k}]`);
  // «рад(а)» → по полу: из профиля, иначе по отчеству
  const sx = p.sex || (/[а-яё](вна|чна|кызы)(?=\s|$)/i.test(p.fio || '') ? 'ж' : /[а-яё](ич|оглы)(?=\s|$)/i.test(p.fio || '') ? 'м' : '');
  if (sx) t = t.replace(/([а-яё])\(а\)/gi, (m, c) => c + (sx === 'ж' ? 'а' : ''));
  return t.replace(/\n{3,}/g, '\n\n').trim();
}
// письмо годится, только если не осталось заглушек
const letterOk = t => t && !/\[[^\]]{3,}\]|\{[а-я_]+\}/.test(t);

// ---------- фильтры ----------
function salaryTop(text) {
  const xs = [...(text || '').matchAll(/(\d[\d\s  ]*\d)(?=[^\d]{0,15}₽)/g)].map(m => +m[1].replace(/\D/g, '')).filter(n => n >= 1000);
  return xs.length ? Math.max(...xs) : 0;
}
function rejectReason(A, v) {
  const t = textOf(v);
  // стоп-слово не действует в категории, чьи фразы поиска его содержат («Продажи» не режет «Продажи IT/SaaS»)
  const ph = low((cats().find(c => c.name === v.cat)?.phrases || []).join(' '));
  const own = w => (low(w).match(/[a-zа-яё]{4,}/g) || []).every(x => ph.includes(x.slice(0, 5)));
  const hits = (A.settings?.stop || []).filter(w => w && t.includes(low(w)) && !own(w))
    .concat((A.settings?.stopTitle || []).filter(w => w && low(v.title).includes(low(w)) && !own(w)));
  if (hits.length) return 'стоп-слова: ' + hits.join(', ');
  // нужна только полная удалёнка: формат работы со страницы вакансии, если hh.ru его показывает
  if (/гибрид|на месте|разъезд/.test(low(v.format))) return 'формат работы: ' + v.format.replace(/^формат работы:?\s*/i, '');
  const top = salaryTop(v.salaryText), min = A.settings?.minSalary || 0;
  if (top && min && top < min) return `зарплата ${top.toLocaleString('ru-RU')} ₽ ниже минимума`;
  return '';
}
function addLog(e) { const l = get('log', []); l.push({ t: new Date().toISOString(), ...e }); set('log', l.slice(-2000)); draw(); }
const done = () => new Set(get('done', []));
function markDone(id) { const d = get('done', []); if (!d.includes(id)) { d.push(id); set('done', d.slice(-5000)); } }
// 0.6 ошибочно пропускала вакансии по тексту «ответить на вопросы» — возвращаем их в очередь
if (!get('fix07')) {
  const bad = new Set(get('log', []).filter(e => e.status === 'пропуск: вопросы работодателя').map(e => e.id));
  set('done', get('done', []).filter(id => !bad.has(id))); set('fix07', 1);
}
// 0.7: тестовую вакансию через минуту помечала «форма не найдена» другая вкладка — возвращаем в очередь
if (!get('fix08')) {
  const log = get('log', []), tested = new Set(log.filter(e => /^тест: форма заполнена/.test(e.status || '')).map(e => e.id));
  const bad = new Set(log.filter(e => e.status === 'пропуск: форма отклика не найдена' && tested.has(e.id)).map(e => e.id));
  set('done', get('done', []).filter(id => !bad.has(id))); set('fix08', 1);
}
// 0.13: очередь, собранная поиском по всему тексту вакансии, сбрасывается — соберётся заново по названию
if (!get('fix13')) { const r = run(); if (r.queue?.length && !r.current) setRun({ ...r, queue: [] }); set('fix13', 1); }
// 0.14: поиск по точной фразе — старая очередь сбрасывается, неизменённые категории по умолчанию заменяются новыми
if (!get('fix14')) {
  const r = run(); if (r.queue?.length && !r.current) setRun({ ...run(), queue: [] });
  const norm = s => (s || '').replace(/\s+/g, ' ').trim();
  if (norm(get('cats', '')) === norm(OLD_CATS)) set('cats', DEF_CATS);
  set('fix14', 1);
}
// 0.16: «продажи» проверяются только в названии — пропущенные только из-за них вакансии проверяются заново
if (!get('fix16')) {
  const bad = new Set(get('log', []).filter(e => /^пропуск: стоп-слова: /.test(e.status || '') && e.status.replace(/^пропуск: стоп-слова: /, '').split(', ').every(w => /продаж/i.test(w))).map(e => e.id));
  set('done', get('done', []).filter(id => !bad.has(id)));
  const r = run(); if (r.queue?.length && !r.current) setRun({ ...r, queue: [] });
  set('fix16', 1);
}
// 0.16 работала со старой копией настроек и резала «Продажи» по тексту — возвращаем вакансии без «продаж» в названии
if (!get('fix17')) {
  const bad = new Set(get('log', []).filter(e => /^пропуск: стоп-слова: /.test(e.status || '') && !/продаж/i.test(e.title || '') && e.status.replace(/^пропуск: стоп-слова: /, '').split(', ').every(w => /продаж/i.test(w))).map(e => e.id));
  set('done', get('done', []).filter(id => !bad.has(id)));
  const r = run(); if (r.queue?.length && !r.current) setRun({ ...r, queue: [] });
  set('fix17', 1);
}
// 0.15: проверка слов фразы в названии — старая очередь сбрасывается
if (!get('fix15')) { const r = run(); if (r.queue?.length && !r.current) setRun({ ...r, queue: [] }); set('fix15', 1); }
// 0.21: новые категории по умолчанию — неизменённый список 0.14 заменяется
if (!get('fix21')) {
  const norm = s => (s || '').replace(/\s+/g, ' ').trim();
  if (norm(get('cats', '')) === norm(CATS_014)) set('cats', DEF_CATS);
  set('fix21', 1);
}
// 0.22: каталог категорий по группам — неизменённые списки 0.14 и 0.21 заменяются
if (!get('fix22')) {
  const norm = s => (s || '').replace(/\s+/g, ' ').trim();
  if ([CATS_014, CATS_021].some(c => norm(get('cats', '')) === norm(c))) set('cats', DEF_CATS);
  set('fix22', 1);
}
// 0.24: «клиентский менеджер» находит продажи — фраза убирается из сохранённых категорий
if (!get('fix24')) {
  const c = get('cats', '');
  if (c) set('cats', c.split('\n').map(l => l.replace(/;\s*клиентский менеджер(?=\s*(;|$))/i, '')).join('\n'));
  set('fix24', 1);
}

// ---------- сбор вакансий ----------
async function fetchDoc(url) {
  const r = await fetch(url, { credentials: 'include' });
  return new DOMParser().parseFromString(await r.text(), 'text/html');
}
async function appliedIds() {
  const ids = new Set();
  for (let p = 0; p < 10; p++) {
    const d = await fetchDoc(`/applicant/negotiations?page=${p}`);
    const items = d.querySelectorAll('[data-qa="negotiations-item"]');
    items.forEach(i => { const m = i.querySelector('a[href*="/vacancy/"]')?.getAttribute('href').match(/vacancy\/(\d+)/); if (m) ids.add(m[1]); });
    if (!items.length || !d.querySelector('[data-qa="pager-next"]')) break;
    await sleep(1500);
  }
  return ids;
}
async function buildQueue(A, selected) {
  status('Собираю вакансии…');
  const skip = done(), applied = await appliedIds(), seen = new Set(), q = [];
  // одна и та же вакансия компании под разными id (РУС КВАНТ) — откликаемся один раз
  const key = (t, c) => low(t + '|' + c).replace(/\s+/g, ' ').trim();
  const twins = new Set(get('log', []).filter(e => /^(отправлен|не подтверждён)/.test(e.status || '') && e.title).map(e => key(e.title, e.company || '')));
  applied.forEach(id => skip.add(id));
  const period = Math.min(A.settings?.period || 3, 7);
  for (const c of cats().filter(c => selected.includes(c.name))) {
    for (const ph of c.phrases) {
      // hh.ru подмешивает синонимы даже к фразе в кавычках — в названии должны быть все слова фразы (по основе)
      const need = (low(ph).match(/[a-zа-яё0-9]{2,}/g) || []).filter(w => !['по', 'на', 'для'].includes(w)).map(w => w.slice(0, 5));
      for (let p = 0; p < SEARCH_PAGES; p++) {
        const d = await fetchDoc(`/search/vacancy?text=${encodeURIComponent(ph.includes('"') ? ph : `"${ph}"`)}&search_field=name&work_format=REMOTE&area=113&search_period=${period}&order_by=publication_time&page=${p}`);
        const cards = [...d.querySelectorAll('[data-qa~="vacancy-serp__vacancy"]')];
        for (const card of cards) {
          const id = card.querySelector('a[data-qa="serp-item__title"]')?.getAttribute('href')?.match(/vacancy\/(\d+)/)?.[1];
          if (!id || seen.has(id) || skip.has(id)) continue;
          const name = low(card.querySelector('[data-qa="serp-item__title-text"]')?.textContent);
          if (!need.every(w => name.includes(w))) continue;
          seen.add(id);
          if (!card.querySelector('[data-qa="vacancy-serp__vacancy_response"]') || /Вы откликнулись/i.test(card.textContent)) continue;
          const title = card.querySelector('[data-qa="serp-item__title-text"]')?.textContent.trim() || '';
          const company = card.querySelector('[data-qa="vacancy-serp__vacancy-employer-text"]')?.textContent.trim() || '';
          if (twins.has(key(title, company))) continue;
          twins.add(key(title, company));
          q.push({ id, cat: c.name, res: c.res, title, company, salaryText: card.textContent });
        }
        if (!cards.length || !d.querySelector('[data-qa="pager-next"]')) break;
        await sleep(2000 + Math.random() * 2000);
      }
    }
  }
  return q;
}

// ---------- цикл ----------
async function start(dry) {
  const A = get('app');
  if (!A?.templates) return alert('Сначала откройте приложение d1manych.github.io/job-search с установленным скриптом — оттуда берутся резюме и шаблоны.');
  const selected = [...document.querySelectorAll('#aaCats input:checked')].map(i => i.value);
  if (!selected.length) return alert('Отметьте хотя бы одну категорию.');
  if (otherTabs()) return alert('Открыто несколько вкладок hh.ru. Закройте все, кроме этой, и запустите снова (закрытая вкладка перестаёт учитываться через минуту-полторы).');
  if (run().active) return;
  setRun({ active: true, id: Date.now(), owner: TAB, dry, selected, queue: [], nextAt: 0 });
  draw(); tick();
}
function stop(why) { setRun({ ...run(), active: false, current: null }); if (why) addLog({ status: 'остановлено: ' + why }); draw(); }

let busy = false;
async function tick() {
  const r = run();
  // прогон, запущенный из приложения, забирает первая вкладка hh.ru
  if (r.active && r.owner === 'pending') { r.owner = TAB; setRun({ ...run(), owner: TAB }); }
  if (!r.active || busy || r.owner !== TAB) return;
  if (otherTabs()) return stop('открыта ещё одна вкладка hh.ru — закройте её и запустите снова');
  if (r.current) return handleForm(); // на странице отклика — продолжаем
  if (Date.now() < r.nextAt || Date.now() - get('lastSent', 0) < PAUSE_MIN * 60e3) return draw();
  if (counter().n >= DAY_LIMIT) { draw(); return status(`Лимит ${DAY_LIMIT} на сегодня. Продолжу завтра.`); }
  busy = true;
  // состояние перечитываем перед каждой записью: «Стоп», пауза и новый запуск не должны затираться устаревшей копией
  const alive = () => { const x = run(); return x.active && x.id === r.id && !x.current; };
  const save = patch => { if (alive()) setRun({ ...run(), ...patch }); };
  try {
    const A = get('app');
    if (!r.queue.length) {
      r.queue = await buildQueue(A, r.selected);
      save({ queue: r.queue });
      if (!r.queue.length) { save({ nextAt: Date.now() + 60 * 60e3 }); return status('Новых вакансий нет, проверю через час.'); }
    }
    while (r.queue.length) {
      if (!alive()) return;
      const v = r.queue.shift();
      const d = await fetchDoc(`/vacancy/${v.id}`);
      v.req = d.querySelector('[data-qa="vacancy-description"]')?.textContent || '';
      v.salaryText = d.querySelector('[data-qa="vacancy-salary"]')?.textContent || '';
      v.format = d.querySelector('[data-qa="work-formats-text"]')?.textContent || '';
      const why = rejectReason(A, v);
      if (why) { markDone(v.id); addLog({ id: v.id, title: v.title, company: v.company, cat: v.cat, status: 'пропуск: ' + why }); save({ queue: r.queue }); await sleep(1500); continue; }
      v.letter = letter(A, v, v.res);
      if (!letterOk(v.letter)) { stop('в письме остались заглушки — заполните профиль резюме в приложении'); return; }
      if (!alive()) return;
      setRun({ ...run(), queue: r.queue, current: v });
      location.href = `/applicant/vacancy_response?vacancyId=${v.id}`;
      return;
    }
    save({ queue: [] });
  } catch (e) { addLog({ status: 'ошибка: ' + e.message }); save({ nextAt: Date.now() + 5 * 60e3 }); }
  finally { busy = false; draw(); }
}

async function waitFor(fn, ms = 15000) {
  for (let t = 0; t < ms; t += 300) { const x = fn(); if (x) return x; await sleep(300); }
  return null;
}
function setValue(el, val) {
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, val);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
const isCaptcha = () => /captcha|капч/i.test(document.body.innerText.replace(document.getElementById('aaPanel')?.innerText || '', '').slice(0, 5000)) || document.querySelector('[data-qa*="captcha"], iframe[src*="captcha"]');

async function handleForm() {
  const r = run(), v = r.current;
  if (busy || r.owner !== TAB) return;
  // защита от устаревшего состояния после перехода между страницами
  if (done().has(v.id) || Date.now() - get('lastSent', 0) < PAUSE_MIN * 60e3) { setRun({ ...r, current: null }); return draw(); }
  busy = true;
  const finish = (status, ok) => {
    markDone(v.id);
    addLog({ id: v.id, title: v.title, company: v.company, cat: v.cat, resume: v.res, status });
    if (ok) { const c = counter(); c.n++; set('count', c); set('lastSent', Date.now()); }
    const nr = run();
    nr.current = null;
    nr.nextAt = ok ? Date.now() + (PAUSE_MIN + Math.random() * (PAUSE_MAX - PAUSE_MIN)) * 60e3 : Date.now() + 20e3;
    setRun(nr);
  };
  try {
    if (!location.pathname.startsWith('/applicant/vacancy_response') && !location.pathname.startsWith('/vacancy/')) {
      location.href = `/applicant/vacancy_response?vacancyId=${v.id}`; return;
    }
    if (isCaptcha()) return stop('hh.ru показал капчу — решите её вручную и запустите снова');
    // форма на странице или модальное окно
    const findRoot = () => document.querySelector('[role="dialog"] [data-qa="vacancy-response-submit-popup"]')?.closest('[role="dialog"]')
      || document.querySelector('main form [data-qa="vacancy-response-submit-popup"]')?.closest('form');
    let root = await waitFor(findRoot);
    // hh.ru через ~0,6 с заменяет форму из исходной разметки новой — работаем с живой
    const live = () => (root.isConnected ? root : (root = findRoot() || root));
    if (!root && location.pathname.startsWith('/vacancy/')) {
      document.querySelector('[data-qa="vacancy-response-link-top"]')?.click();
      root = await waitFor(() => document.querySelector('[data-qa="vacancy-response-submit-popup"]')?.closest('[role="dialog"], form'));
    }
    if (!root) {
      if (/Вы откликнулись|отклик отправлен/i.test(document.body.innerText)) return finish('уже был отклик', false);
      return finish('пропуск: форма отклика не найдена', false);
    }
    if (/Вы откликнулись/i.test(document.body.innerText) || /повторно/i.test(root.querySelector('[data-qa="vacancy-response-submit-popup"]')?.textContent || '')) return finish('уже был отклик', false);
    if (root.querySelector('[data-qa="employer-asking-for-test"]')) return finish('пропуск: анкета работодателя', false);
    const page = (document.querySelector('main') || root).innerText;
    if (/может получить отказ/i.test(page)) return finish('пропуск: hh.ru предупреждает об отказе', false);
    const relocate = document.querySelector('[data-qa="relocation-warning-confirm"]');
    if (relocate) { relocate.click(); await sleep(1000); }

    // резюме
    const key = RES_KEY[v.res];
    const cur = live().querySelector('[data-qa="resume-title"]');
    if (cur && !low(cur.textContent).includes(key)) {
      // клик по карточке открывает выпадающий список резюме (drop-base) с вариантами-радиокнопками
      // первый клик может прийтись до готовности страницы — повторяем
      let opt = null;
      for (let i = 0; i < 4 && !opt; i++) {
        (live().querySelector('[data-qa="resume-title"]')?.closest('[role="button"]') || cur).click();
        opt = await waitFor(() => [...document.querySelectorAll('[data-qa="drop-base"] label[role="option"]')]
          .find(e => low(e.textContent).includes(key)), 2500);
      }
      if (!opt) return finish('пропуск: не удалось выбрать резюме', false);
      opt.click(); await sleep(1000);
      if (!low(live().querySelector('[data-qa="resume-title"]')?.textContent || '').includes(key)) return finish('пропуск: резюме не переключилось', false);
    }
    // блок предупреждения есть в каждой форме, но виден (высота > 0) только при ограниченной видимости
    if (live().querySelector('[data-qa="hidden-resume-warning"]')?.offsetHeight > 0) return stop('видимость резюме ограничена — поменяйте на «Видно всем работодателям» в «Мои резюме»');
    // письмо
    const ta0 = () => [...(root.isConnected ? root : document).querySelectorAll('textarea')].find(t => !(t.name || '').startsWith('task_'));
    if (!ta0()) { root.querySelector('[data-qa="vacancy-response-letter-toggle"]')?.click(); }
    const ta = await waitFor(ta0, 5000);
    if (!ta) return finish('пропуск: нет поля для письма', false);
    setValue(ta, v.letter);
    await sleep(800);

    const btn = (root.isConnected ? root : document).querySelector('[data-qa="vacancy-response-submit-popup"]');
    if (r.dry) {
      btn.style.outline = '4px solid #e53935';
      ta.style.outline = '4px solid #2e7d32';
      const nr = run(); nr.current = null; nr.active = false; setRun(nr);
      addLog({ id: v.id, title: v.title, company: v.company, cat: v.cat, resume: v.res, status: 'тест: форма заполнена, не отправлено' });
      return status('Тест: форма заполнена и подсвечена. Ничего не отправлено.');
    }
    // последняя проверка перед отправкой: запуск не остановлен, это та же вакансия, пауза выдержана
    const now = run();
    if (!now.active || now.current?.id !== v.id || Date.now() - get('lastSent', 0) < PAUSE_MIN * 60e3) {
      busy = false; setRun({ ...now, current: null }); return draw();
    }
    btn.click();
    const res = await waitFor(() => {
      const t = document.body.innerText;
      if (/не более \d+ откликов|лимит откликов|превышен/i.test(t)) return 'limit';
      if (isCaptcha()) return 'captcha';
      if (!document.querySelector('[data-qa="vacancy-response-submit-popup"]') || /отклик отправлен|резюме доставлено|вы откликнулись/i.test(t)) return 'ok';
      return null;
    }, 20000);
    if (res === 'limit') { finish('не отправлен: дневной лимит hh.ru', false); return stop('hh.ru сообщил о лимите откликов'); }
    if (res === 'ok') return finish('отправлен', true);
    // окно отклика иногда не закрывается или выходит капча — ищем вакансию в списке откликов
    let found = false;
    try {
      const d = await fetchDoc('/applicant/negotiations');
      found = [...d.querySelectorAll('[data-qa="negotiations-item"] a[href*="/vacancy/"]')].some(a => (a.getAttribute('href').match(/vacancy\/(\d+)/) || [])[1] === String(v.id));
    } catch (e) {}
    if (res === 'captcha') {
      finish(found ? 'отправлен' : 'не подтверждён: капча — проверьте вручную', found);
      return stop('капча после отправки — решите её на hh.ru и запустите снова');
    }
    if (found) return finish('отправлен', true);
    finish('не подтверждён: проверьте вручную', false);
  } catch (e) { finish('ошибка: ' + e.message, false); }
  finally { busy = false; draw(); }
}

// ---------- панель ----------
let statusText = '';
function status(t) { statusText = t; draw(); }
function draw() {
  let p = document.getElementById('aaPanel');
  if (!p) {
    p = document.createElement('div'); p.id = 'aaPanel';
    p.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:99999;width:320px;max-height:70vh;overflow:auto;background:#fff;color:#222;border:1px solid #ccc;border-radius:10px;box-shadow:0 4px 16px rgba(0,0,0,.2);font:13px/1.4 sans-serif;padding:10px';
    document.body.append(p);
    p.addEventListener('click', e => {
      const a = e.target.dataset.aa;
      if (a === 'start') start(false);
      if (a === 'dry') start(true);
      if (a === 'stop') stop('вручную');
      if (a === 'min') { set('min', !get('min', false)); draw(); }
      if (a === 'cats') { const t = prompt('Категории: «Название | резюме 1 или 2 | фраза; фраза»', get('cats', DEF_CATS).replace(/\n/g, ' ¶ ')); if (t != null) { set('cats', t.split('¶').map(x => x.trim()).join('\n')); draw(); } }
      if (a === 'export') {
        const b = new Blob([JSON.stringify(get('log', []), null, 1)], { type: 'application/json' });
        const l = document.createElement('a'); l.href = URL.createObjectURL(b); l.download = `hh-autoapply-log-${today()}.json`; l.click();
      }
    });
  }
  const r = run(), c = counter(), A = get('app'), log = get('log', []);
  if (get('min', false)) { p.innerHTML = `<b>Автоотклик</b> ${r.active ? '▶' : '■'} ${c.n}/${DAY_LIMIT} <button data-aa="min">▢</button>`; return; }
  const left = r.nextAt > Date.now() ? Math.ceil((r.nextAt - Date.now()) / 60e3) : 0;
  const sel = r.selected || get('lastSel', []);
  p.innerHTML = `<div style="display:flex;justify-content:space-between"><b>Автоотклик hh.ru</b><button data-aa="min">_</button></div>
    ${A?.templates ? '' : '<div style="color:#c62828">Нет данных из приложения — откройте d1manych.github.io/job-search</div>'}
    <div id="aaCats" style="margin:6px 0">${cats().map((k, i, a) => `${k.group && k.group !== a[i - 1]?.group ? `<div style="margin-top:6px;font-weight:600">${k.group}</div>` : ''}<label style="display:block"><input type="checkbox" value="${k.name}" ${sel.includes(k.name) ? 'checked' : ''} ${r.active ? 'disabled' : ''}> ${k.name} <span style="color:#888">· резюме ${k.res}</span></label>`).join('')}</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap">
      ${r.active ? '<button data-aa="stop">Стоп</button>' : '<button data-aa="start">Автоотклик</button><button data-aa="dry">Тест (не отправлять)</button><button data-aa="cats">Категории</button>'}
      <button data-aa="export">Журнал</button>
    </div>
    <div style="margin-top:6px">Сегодня: ${c.n}/${DAY_LIMIT}${r.active ? ` · в очереди ${r.queue?.length || 0}${left ? ` · следующий через ${left} мин` : ''}` : ''}</div>
    ${statusText ? `<div style="color:#555">${statusText}</div>` : ''}
    <div style="margin-top:6px;border-top:1px solid #eee;padding-top:4px">${log.slice(-6).reverse().map(e => `<div style="color:${/^отправлен/.test(e.status) ? '#2e7d32' : '#666'}">${new Date(e.t).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })} ${e.title ? (e.title.slice(0, 40) + ' — ') : ''}${e.status}</div>`).join('')}</div>`;
  p.querySelectorAll('#aaCats input').forEach(i => i.onchange = () => set('lastSel', [...p.querySelectorAll('#aaCats input:checked')].map(x => x.value)));
}

draw();
if (run().current) handleForm();
setInterval(tick, 30e3);
tick();
})();
