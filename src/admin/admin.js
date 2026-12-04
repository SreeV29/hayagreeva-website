/* HyperKool admin: products, form-factor queries and customer contacts (Firebase Auth + Firestore). */
import { app, db } from '/assets/backend.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
  collection, query, orderBy, onSnapshot, doc, addDoc, updateDoc, deleteDoc, serverTimestamp, arrayUnion, Timestamp, writeBatch, getDoc, getDocs, limit
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const ADMIN_EMAIL = 'sjulapally@hayagreevaenergy.com';
const auth = getAuth(app);

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toDate = ts => (ts && typeof ts.toDate === 'function') ? ts.toDate() : (ts instanceof Date ? ts : null);
const fmtDate = (ts, withTime = true) => {
  const d = toDate(ts); if (!d) return '—';
  return d.toLocaleString(undefined, withTime ? { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric', year: 'numeric' });
};
const ago = ts => {
  const d = toDate(ts); if (!d) return 'just now';
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + 'm ago';
  if (s < 86400) return Math.floor(s / 3600) + 'h ago'; if (s < 86400 * 7) return Math.floor(s / 86400) + 'd ago';
  return fmtDate(ts, false);
};
const today = () => new Date().toISOString().slice(0, 10);
const ref = id => id.slice(0, 8).toUpperCase();
const ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
const ICON_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const ICON_PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
const ICON_DL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M4 19h16"/></svg>';

const Q_STATUS = [['new', 'New'], ['reviewing', 'Reviewing'], ['cad-sent', 'CAD sent'], ['approved', 'Approved'], ['production', 'In production'], ['shipped', 'Shipped'], ['closed', 'Closed'], ['lost', 'Lost']];
const C_STATUS = [['new', 'New'], ['contacted', 'Contacted'], ['follow-up', 'Follow-up'], ['qualified', 'Qualified'], ['won', 'Won'], ['lost', 'Lost']];
const P_STATUS = [['active', 'Active'], ['draft', 'Draft'], ['discontinued', 'Discontinued']];
const PRIORITY = [['normal', 'Normal'], ['high', 'High'], ['low', 'Low']];
const CHANNELS = ['Website form', 'Phone call', 'Email', 'Meeting', 'LinkedIn', 'Event', 'Referral', 'Other'];
const P_CATEGORIES = ['Cold plate', 'Custom cold plate', 'Heat exchanger', 'Integration', 'Service', 'Other'];
const Q_DONE = ['shipped', 'closed', 'lost'];
const C_DONE = ['won', 'lost'];
const label = (list, v) => (list.find(x => x[0] === v) || [v, v || '—'])[1];
const pill = (list, v) => `<span class="pill pill--${esc(v || 'new')}">${esc(label(list, v))}</span>`;
const options = (list, cur) => list.map(([v, l]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`).join('');
const plainOptions = (list, cur) => list.map(v => `<option${v === cur ? ' selected' : ''}>${esc(v)}</option>`).join('');

function toast(msg, kind = '') {
  const t = document.createElement('div'); t.className = 'toast' + (kind ? ' toast--' + kind : ''); t.textContent = msg;
  $('#toasts').appendChild(t); setTimeout(() => t.remove(), kind === 'error' ? 6000 : 3200);
}
function errText(e) {
  const c = e && e.code || '';
  if (c.includes('permission-denied')) return 'Permission denied. Check you are signed in as the admin.';
  if (c.includes('unavailable')) return 'Network problem. Check your connection and try again.';
  return (e && e.message) || 'Something went wrong.';
}
async function run(btn, fn, okMsg) {
  if (btn) btn.disabled = true;
  try { await fn(); if (okMsg) toast(okMsg, 'ok'); return true; }
  catch (e) { console.error(e); toast(errText(e), 'error'); return false; }
  finally { if (btn) btn.disabled = false; }
}
function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
  a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function csv(rows, cols) {
  const cell = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return [cols.map(c => cell(c[0])).join(','), ...rows.map(r => cols.map(c => cell(c[1](r))).join(','))].join('\n');
}
const updatesText = r => (r.updates || []).map(u => `${fmtDate(u.at)}: ${u.status ? '[' + u.status + '] ' : ''}${u.note || ''}`).join(' | ');

/* ---------- modal + confirm ---------- */
const modal = $('#modal');
function openModal({ title, body, submit = 'Save', small = false, danger = false, onSubmit }) {
  modal.className = 'modal' + (small ? ' modal--sm' : '');
  modal.innerHTML = `<form method="dialog" novalidate>
    <div class="modal__head"><h2>${esc(title)}</h2><button class="iconbtn" type="button" data-x aria-label="Close">${ICON_X}</button></div>
    <div class="modal__body">${body}</div>
    <div class="modal__foot"><button class="btn btn--ghost" type="button" data-x>Cancel</button><button class="btn ${danger ? 'btn--danger-solid' : 'btn--primary'}" type="submit">${esc(submit)}</button></div>
  </form>`;
  const form = $('form', modal);
  $$('[data-x]', modal).forEach(b => b.addEventListener('click', () => modal.close()));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const bad = $$('[required]', form).find(el => !el.value.trim() || !el.checkValidity());
    if (bad) { bad.focus(); bad.reportValidity && bad.reportValidity(); return; }
    const btn = $('[type=submit]', form);
    const ok = await run(btn, () => onSubmit(form));
    if (ok) modal.close();
  });
  modal.showModal();
  const first = $('input,select,textarea', modal); if (first) first.focus();
}
function confirmBox(title, text, okLabel = 'Delete') {
  return new Promise(resolve => {
    let answered = false;
    openModal({ title, small: true, danger: true, submit: okLabel, body: `<p>${esc(text)}</p>`, onSubmit: async () => { answered = true; resolve(true); } });
    modal.addEventListener('close', () => { if (!answered) resolve(false); }, { once: true });
  });
}

/* ---------- auth ---------- */
const authMsg = (t, kind = '') => { const m = $('#authMsg'); m.textContent = t; m.className = 'auth__msg' + (kind ? ' ' + kind : ''); };
function showAuth(mode, user) {
  $('#app').hidden = true; $('#auth').hidden = false;
  $('#authLogin').hidden = mode !== 'login'; $('#authDeny').hidden = mode !== 'deny';
  if (mode === 'deny') $('#denyEmail').textContent = user.email || 'unknown';
  if (mode === 'login') setTimeout(() => $('#lgEmail').focus(), 50);
}
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('#lgEmail').value.trim(), pass = $('#lgPass').value;
  if (!email || !pass) { authMsg('Enter your email and password.', 'err'); return; }
  const btn = $('#lgBtn'); btn.disabled = true; authMsg('Signing in…');
  try { await signInWithEmailAndPassword(auth, email, pass); authMsg(''); $('#lgPass').value = ''; }
  catch (err) {
    const c = err.code || '';
    authMsg(c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found') ? 'Email or password is incorrect.'
      : c.includes('too-many-requests') ? 'Too many attempts. Wait a few minutes or reset your password.'
      : c.includes('operation-not-allowed') || c.includes('configuration-not-found') ? 'Email/password sign-in is not enabled in Firebase yet.'
      : c.includes('network') ? 'Network problem. Check your connection.' : (err.message || 'Sign-in failed.'), 'err');
  } finally { btn.disabled = false; }
});
$('#forgotBtn').addEventListener('click', async () => {
  const email = $('#lgEmail').value.trim();
  if (!email) { authMsg('Enter your email above first, then press "Forgot password?".', 'err'); $('#lgEmail').focus(); return; }
  try { await sendPasswordResetEmail(auth, email); authMsg('If that account exists, a reset link is on its way.', 'ok'); }
  catch (err) { authMsg(err.code && err.code.includes('too-many') ? 'Too many requests. Try again later.' : 'If that account exists, a reset link is on its way.', 'ok'); }
});
document.addEventListener('click', e => { if (e.target.closest('[data-signout]')) signOut(auth); });

let unsubs = [];
onAuthStateChanged(auth, user => {
  $('#boot').hidden = true;
  unsubs.forEach(u => u()); unsubs = []; closeDrawer();
  if (!user) return showAuth('login');
  if ((user.email || '').toLowerCase() !== ADMIN_EMAIL) return showAuth('deny', user);
  start(user);
});

/* ---------- state + data ---------- */
const state = {
  user: null, view: 'dashboard', queries: [], contacts: [], products: [], loaded: {}, errors: {},
  f: { queries: { q: '', status: 'open' }, contacts: { q: '', status: 'open' }, products: { q: '', status: '', where: '' } }
};
function start(user) {
  state.user = user;
  $('#auth').hidden = true; $('#app').hidden = false; authMsg('');
  $('#userEmail').textContent = user.email; $('#userAvatar').textContent = (user.email || '?')[0].toUpperCase();
  const sub = (name, order) => unsubs.push(onSnapshot(query(collection(db, name), order), snap => {
    state[name] = snap.docs.map(d => ({ id: d.id, ...d.data() })); state.loaded[name] = true; state.errors[name] = null; refresh();
  }, err => { console.error(err); state.loaded[name] = true; state.errors[name] = err; refresh(); }));
  sub('queries', orderBy('createdAt', 'desc'));
  sub('contacts', orderBy('createdAt', 'desc'));
  sub('products', orderBy('order', 'asc'));
  /* If the database never answers (e.g. Firestore not created yet), say so instead of spinning forever. */
  setTimeout(() => {
    let stuck = false;
    ['queries', 'contacts', 'products'].forEach(n => { if (!state.loaded[n]) { state.errors[n] = { code: 'timeout' }; stuck = true; } });
    if (stuck) refresh();
  }, 9000);
  route();
  maybeSeed();
}
const byId = (type, id) => state[type].find(r => r.id === id);
const by = () => state.user.email;
const stamp = extra => ({ at: Timestamp.now(), by: by(), ...extra });

/* ---------- routing / layout ---------- */
const VIEWS = {
  dashboard: { title: 'Dashboard', eyebrow: 'Overview' },
  queries: { title: 'Form-factor queries', eyebrow: 'Upload Form Factor' },
  contacts: { title: 'Contacts', eyebrow: 'Customers' },
  products: { title: 'Products', eyebrow: 'Catalogue' }
};
window.addEventListener('hashchange', route);
function route() {
  if (!state.user) return;
  const v = location.hash.slice(1);
  state.view = VIEWS[v] ? v : 'dashboard';
  $$('.side__nav a').forEach(a => a.classList.toggle('is-active', a.dataset.view === state.view));
  $('#viewTitle').textContent = VIEWS[state.view].title; $('#viewEyebrow').textContent = VIEWS[state.view].eyebrow;
  document.title = VIEWS[state.view].title + ' · HyperKool Admin';
  closeMenu(); renderView();
}
const side = $('#side'), scrim = $('#scrim');
function closeMenu() { side.classList.remove('is-open'); scrim.hidden = true; }
$('#menuBtn').addEventListener('click', () => { side.classList.add('is-open'); scrim.hidden = false; });
scrim.addEventListener('click', closeMenu);

function refresh() {
  const newQ = state.queries.filter(r => r.status === 'new').length, newC = state.contacts.filter(r => r.status === 'new').length;
  $('[data-count=queries]').textContent = newQ || ''; $('[data-count=contacts]').textContent = newC || '';
  renderData();
  if (drawer.type) refreshDrawer();
}

/* ---------- views ---------- */
function toolbar(type, statuses, extra = '') {
  const f = state.f[type];
  return `<div class="toolbar">
    <label class="search">${ICON_SEARCH}<input type="search" id="fSearch" placeholder="${type === 'products' ? 'Search products, codes, tags…' : 'Search name, company, email…'}" value="${esc(f.q)}" aria-label="Search"></label>
    ${statuses ? `<select id="fStatus" aria-label="Filter by status">
      <option value="open"${f.status === 'open' ? ' selected' : ''}>Open (not closed)</option>
      <option value=""${f.status === '' ? ' selected' : ''}>All statuses</option>${options(statuses, f.status)}</select>` : ''}
    ${extra}<span class="note" id="fNote"></span></div>`;
}
function bindToolbar(type) {
  const s = $('#fSearch'), st = $('#fStatus');
  s && s.addEventListener('input', () => { state.f[type].q = s.value; renderData(); });
  st && st.addEventListener('change', () => { state.f[type].status = st.value; renderData(); });
}
function filtered(type, fields, doneList) {
  const f = state.f[type], q = f.q.trim().toLowerCase();
  return state[type].filter(r => {
    if (f.status === 'open' && doneList && doneList.includes(r.status)) return false;
    if (f.status && f.status !== 'open' && r.status !== f.status) return false;
    return !q || fields.some(k => String(r[k] || '').toLowerCase().includes(q));
  });
}
function loading(type) {
  if (state.errors[type]) {
    const denied = (state.errors[type].code || '').includes('permission');
    if (state.errors[type].code === 'timeout') return `<div class="card empty"><b>The database isn't responding</b>
      Firestore may not be set up yet. In the <a href="https://console.firebase.google.com/project/free-8aeab/firestore" target="_blank" rel="noopener" style="color:var(--blue)">Firebase console → Firestore Database</a>, click <strong>Create database</strong> (location nam5, production mode), then reload this page.
      <div style="margin-top:1rem"><button class="btn btn--ghost btn--sm" type="button" onclick="location.reload()">Reload</button></div></div>`;
    return `<div class="card empty"><b>Couldn't load ${esc(type)}</b>${denied ? 'Permission denied: check the Firestore rules are deployed and you are signed in as the admin.' : esc(errText(state.errors[type]))}</div>`;
  }
  return state.loaded[type] ? '' : '<div class="card empty"><span class="spinner"></span></div>';
}

function renderView() {
  const actions = $('#viewActions'), view = $('#view');
  actions.innerHTML = ''; view.innerHTML = '';
  if (state.view === 'dashboard') {
    view.innerHTML = '<div id="data"></div>';
  } else if (state.view === 'queries') {
    actions.innerHTML = `<button class="btn btn--ghost" type="button" id="exportBtn">${ICON_DL}<span class="lbl">Export CSV</span></button>`;
    view.innerHTML = toolbar('queries', Q_STATUS) + '<div id="data"></div>';
    bindToolbar('queries'); $('#exportBtn').addEventListener('click', () => exportCsv('queries'));
  } else if (state.view === 'contacts') {
    actions.innerHTML = `<button class="btn btn--ghost" type="button" id="exportBtn">${ICON_DL}<span class="lbl">Export CSV</span></button>
      <button class="btn btn--primary" type="button" id="addBtn">${ICON_PLUS}<span class="lbl">Add contact</span></button>`;
    view.innerHTML = toolbar('contacts', C_STATUS) + '<div id="data"></div>';
    bindToolbar('contacts'); $('#exportBtn').addEventListener('click', () => exportCsv('contacts')); $('#addBtn').addEventListener('click', () => contactForm());
  } else if (state.view === 'products') {
    actions.innerHTML = `<button class="btn btn--primary" type="button" id="addBtn">${ICON_PLUS}<span class="lbl">Add product</span></button>`;
    view.innerHTML = toolbar('products', null, `<select id="fPStatus" aria-label="Filter by status"><option value="">All statuses</option>${options(P_STATUS, state.f.products.status)}</select><select id="fWhere" aria-label="Filter by website page"><option value="">All pages</option>${options(WHERE, state.f.products.where)}</select>`) + '<div id="data"></div>';
    bindToolbar('products');
    $('#fPStatus').addEventListener('change', e => { state.f.products.status = e.target.value; renderData(); });
    $('#fWhere').addEventListener('change', e => { state.f.products.where = e.target.value; renderData(); });
    $('#addBtn').addEventListener('click', () => productForm());
  }
  renderData();
}

function renderData() {
  const box = $('#data'); if (!box) return;
  ({ dashboard: dashData, queries: queryData, contacts: contactData, products: productData })[state.view](box);
}

/* Dashboard */
function dashData(box) {
  const wait = loading('queries') || loading('contacts'); if (wait) { box.innerHTML = wait; return; }
  const Q = state.queries, C = state.contacts, t = today();
  const due = C.filter(c => c.followUp && c.followUp <= t && !C_DONE.includes(c.status))
    .concat(Q.filter(q => q.followUp && q.followUp <= t && !Q_DONE.includes(q.status)));
  const stat = (cls, lbl, n, sub, href) => `<a class="card stat ${cls}" href="${href}"><span>${lbl}</span><b>${n}</b><small>${sub}</small></a>`;
  const item = (type, r) => `<li data-open="${type}" data-id="${r.id}"><div class="mini__main"><b>${esc(r.company || r.name || '—')}</b><span>${esc(type === 'queries' ? (r.device || 'Form factor') + ' · ' + r.name : (r.topic || 'Contact') + ' · ' + r.name)}</span></div>${pill(type === 'queries' ? Q_STATUS : C_STATUS, r.status)}<time>${esc(ago(r.createdAt))}</time></li>`;
  box.innerHTML = `
    <div class="stats">
      ${stat(Q.some(q => q.status === 'new') ? 'is-hot' : '', 'New form-factor queries', Q.filter(q => q.status === 'new').length, Q.filter(q => !Q_DONE.includes(q.status)).length + ' open in total', '#queries')}
      ${stat(C.some(c => c.status === 'new') ? 'is-hot' : '', 'New contact messages', C.filter(c => c.status === 'new').length, C.filter(c => !C_DONE.includes(c.status)).length + ' open in total', '#contacts')}
      ${stat(due.length ? 'is-warn' : '', 'Follow-ups due', due.length, 'today or overdue', due.length ? (due[0].message !== undefined ? '#contacts' : '#queries') : '#contacts')}
      ${stat('', 'Active products', state.products.filter(p => p.status === 'active').length, state.products.length + ' in catalogue', '#products')}
    </div>
    <div class="dash">
      <section class="card panel"><div class="panel__head"><h2>Latest form-factor queries</h2><a href="#queries">View all →</a></div>
        ${Q.length ? `<ul class="mini">${Q.slice(0, 6).map(r => item('queries', r)).join('')}</ul>` : '<div class="empty"><b>No queries yet</b>Submissions from the Upload Form Factor form appear here.</div>'}</section>
      <section class="card panel"><div class="panel__head"><h2>Latest contacts</h2><a href="#contacts">View all →</a></div>
        ${C.length ? `<ul class="mini">${C.slice(0, 6).map(r => item('contacts', r)).join('')}</ul>` : '<div class="empty"><b>No contacts yet</b>Contact Us messages and customers you add appear here.</div>'}</section>
      ${due.length ? `<section class="card panel" style="grid-column:1/-1"><div class="panel__head"><h2>Follow-ups due</h2></div><ul class="mini">${due.slice(0, 10).map(r => item(r.message !== undefined ? 'contacts' : 'queries', r).replace('<time>', `<time class="due">Due ${esc(r.followUp)} · `)).join('')}</ul></section>` : ''}
    </div>`;
  $$('[data-open]', box).forEach(li => li.addEventListener('click', () => openDrawer(li.dataset.open, li.dataset.id)));
}

/* Queries list */
function queryData(box) {
  const wait = loading('queries'); if (wait) { box.innerHTML = wait; return; }
  const rows = filtered('queries', ['name', 'company', 'email', 'device', 'notes', 'owner', 'id'], Q_DONE);
  $('#fNote').textContent = `${rows.length} of ${state.queries.length}`;
  if (!state.queries.length) { box.innerHTML = '<div class="card empty"><b>No form-factor queries yet</b>When someone submits the Upload Form Factor form on the website, it appears here.</div>'; return; }
  if (!rows.length) { box.innerHTML = '<div class="card empty"><b>Nothing matches</b>Try another search or status filter.</div>'; return; }
  box.innerHTML = `<div class="card tablewrap"><table><thead><tr><th>Received</th><th>Customer</th><th class="hide-sm">Device</th><th class="hide-sm">Heat load</th><th class="hide-sm">Quantity</th><th>Status</th><th class="hide-sm">Follow-up</th></tr></thead><tbody>
    ${rows.map(r => `<tr data-id="${r.id}" class="${r.status === 'new' ? 'is-new' : ''}">
      <td class="nowrap">${esc(ago(r.createdAt))}</td>
      <td><div class="cell-main"><b>${esc(r.company)}</b><span>${esc(r.name)} · ${esc(r.email)}</span></div></td>
      <td class="hide-sm">${esc(r.device || '—')}</td>
      <td class="hide-sm nowrap">${r.tdp ? esc(r.tdp) + ' W' : '—'}</td>
      <td class="hide-sm">${esc(r.qty || '—')}</td>
      <td>${pill(Q_STATUS, r.status)} ${r.priority === 'high' ? '<span class="prio prio--high">High</span>' : ''}</td>
      <td class="hide-sm nowrap ${r.followUp && r.followUp <= today() && !Q_DONE.includes(r.status) ? 'due' : ''}">${esc(r.followUp || '—')}</td></tr>`).join('')}
  </tbody></table></div>`;
  $$('tbody tr', box).forEach(tr => tr.addEventListener('click', () => openDrawer('queries', tr.dataset.id)));
}

/* Contacts list */
function contactData(box) {
  const wait = loading('contacts'); if (wait) { box.innerHTML = wait; return; }
  const rows = filtered('contacts', ['name', 'company', 'email', 'phone', 'topic', 'message', 'owner', 'channel'], C_DONE);
  $('#fNote').textContent = `${rows.length} of ${state.contacts.length}`;
  if (!state.contacts.length) { box.innerHTML = '<div class="card empty"><b>No contacts yet</b>Contact Us messages from the website appear here. Use “Add contact” to record customers you reached out to.</div>'; return; }
  if (!rows.length) { box.innerHTML = '<div class="card empty"><b>Nothing matches</b>Try another search or status filter.</div>'; return; }
  box.innerHTML = `<div class="card tablewrap"><table><thead><tr><th>Added</th><th>Customer</th><th class="hide-sm">Phone</th><th class="hide-sm">Topic</th><th class="hide-sm">Source</th><th>Status</th><th class="hide-sm">Follow-up</th></tr></thead><tbody>
    ${rows.map(r => `<tr data-id="${r.id}" class="${r.status === 'new' ? 'is-new' : ''}">
      <td class="nowrap">${esc(ago(r.createdAt))}</td>
      <td><div class="cell-main"><b>${esc(r.company || r.name)}</b><span>${esc(r.company ? r.name + ' · ' : '')}${esc(r.email || '')}</span></div></td>
      <td class="hide-sm nowrap">${esc(r.phone || '—')}</td>
      <td class="hide-sm">${esc(r.topic || '—')}</td>
      <td class="hide-sm">${esc(r.source === 'website' ? 'Website form' : (r.channel || 'Added by team'))}</td>
      <td>${pill(C_STATUS, r.status)}</td>
      <td class="hide-sm nowrap ${r.followUp && r.followUp <= today() && !C_DONE.includes(r.status) ? 'due' : ''}">${esc(r.followUp || '—')}</td></tr>`).join('')}
  </tbody></table></div>`;
  $$('tbody tr', box).forEach(tr => tr.addEventListener('click', () => openDrawer('contacts', tr.dataset.id)));
}

/* Products grid */
const SEED_PRODUCTS = [
  { code: 'Product 01', id: 'hyperkool-5', name: 'HyperKool 5', onHome: true, onProducts: true, category: 'Cold plate', status: 'active', summary: 'All copper, vacuum brazed. The validated Copper Core behind every plate.', image: '/assets/cold-plate.webp', link: '/products', tags: ['5,000 W+ per plate', '≈ 0.009–0.012 °C/W', '80 × 80 mm'], specs: [{ k: 'Thermal envelope', v: '5,000 W+ per plate' }, { k: 'Thermal resistance', v: '≈ 0.009–0.012 °C/W' }, { k: 'Active footprint', v: '80 × 80 mm, custom on request' }, { k: 'Construction', v: 'All copper, vacuum brazed' }, { k: 'Ports', v: 'G1/4 BSPP · QDs on request' }] },
  { code: 'Product 02', id: 'custom-cold-plates', name: 'Custom Cold Plates', onHome: true, onProducts: true, category: 'Custom cold plate', status: 'active', summary: 'Ports, stack height and mounting fitted to your board. CAD in 2 hours, shipped in 4–6 weeks.', image: '/assets/cold-plate.webp', link: '/custom-plates', tags: ['CAD in 2 h', 'Ships in 4–6 wks', 'Samples to 1,000+'], specs: [] },
  { code: 'Product 03', id: 'copper-core', name: 'Copper Core', onHome: true, onProducts: true, category: 'Cold plate', status: 'active', summary: 'Jets feed the whole die at once and flow leaves radially.', image: '/assets/cold-plate.webp', link: '/technology', tags: ['110 PPI foam', '~21× wetted area', '≈ 6,600 m²/m³'], specs: [] },
  { code: 'Product 04', id: 'rack-integration', name: 'Rack Integration', onHome: false, onProducts: true, category: 'Integration', status: 'active', summary: 'Works with standard single-phase water loops, CDUs and manifolds.', image: '/assets/racks.jpg', link: '/products', tags: ['Single-phase water', 'G1/4 BSPP · QDs', 'No loop changes'], specs: [] },
  { code: 'Product 05', id: 'plate-heat-exchanger', name: 'Plate Heat Exchanger', onHome: true, onProducts: true, category: 'Heat exchanger', status: 'active', summary: 'HyperKool 5 PHX: liquid-to-liquid transfer between independent coolant loops, inside the CDU.', image: '/assets/phx-sheet.webp', link: '/technology#phx', tags: ['Dual loops', 'CDU integration', '0 L make-up water*'], specs: [{ k: 'Cooling technology', v: 'Liquid-to-liquid' }, { k: 'Operating principle', v: 'Indirect thermal transfer' }, { k: 'Coolant architecture', v: 'Dual independent loops' }, { k: 'Installation', v: 'CDU / rack-level integration' }, { k: 'Heat rejection', v: 'Compatible with dry cooling' }] }
];
/* Load the website's products into the catalogue: automatically on first sign-in (once), or from the empty state. */
async function seedProducts() {
  const b = writeBatch(db);
  SEED_PRODUCTS.forEach(({ id, ...p }, i) => b.set(doc(db, 'products', id), { ...p, description: '', order: i + 1, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), updatedBy: by() }));
  b.set(doc(db, 'meta', 'products'), { seededAt: serverTimestamp(), by: by() });
  await b.commit();
}
async function maybeSeed() {
  try {
    if ((await getDoc(doc(db, 'meta', 'products'))).exists()) return;
    if (!(await getDocs(query(collection(db, 'products'), limit(1)))).empty) return;
    await seedProducts(); toast('Added the 5 website products to the catalogue', 'ok');
  } catch (e) { console.warn('Product import skipped:', e); }
}
const WHERE = [['home', 'Landing page'], ['products', 'Products page'], ['none', 'Not on website']];

function productData(box) {
  const wait = loading('products'); if (wait) { box.innerHTML = wait; return; }
  const f = state.f.products, q = f.q.trim().toLowerCase();
  const shown = p => f.where === 'home' ? p.onHome : f.where === 'products' ? p.onProducts : f.where === 'none' ? !p.onHome && !p.onProducts : true;
  const rows = state.products.filter(p => (!f.status || p.status === f.status) && shown(p) && (!q || [p.name, p.code, p.category, p.summary, (p.tags || []).join(' ')].join(' ').toLowerCase().includes(q)));
  $('#fNote').textContent = `${rows.length} of ${state.products.length}`;
  if (!state.products.length) {
    box.innerHTML = `<div class="card empty"><b>No products yet</b>Add your first product, or import the five products shown on the website (four of them are on the landing page).<div style="margin-top:1rem;display:flex;gap:.6rem;justify-content:center;flex-wrap:wrap"><button class="btn btn--ghost" type="button" id="seedBtn">Import website products</button><button class="btn btn--primary" type="button" id="addFirst">${ICON_PLUS}Add product</button></div></div>`;
    $('#seedBtn').addEventListener('click', e => run(e.target, seedProducts, 'Imported 5 products'));
    $('#addFirst').addEventListener('click', () => productForm());
    return;
  }
  if (!rows.length) { box.innerHTML = '<div class="card empty"><b>Nothing matches</b>Try another search or status filter.</div>'; return; }
  box.innerHTML = `<div class="pgrid">${rows.map(p => {
    const img = (p.image || '').trim(), sheet = img.includes('phx-sheet');
    const style = img ? `background-image:url('${esc(img)}');${sheet ? 'background-size:244% auto;background-position:48.5% 7%' : ''}` : '';
    return `<article class="card pcard">
      <div class="pcard__img${img ? '' : ' noimg'}" style="${style}">${img ? '' : 'No image'}${pill(P_STATUS, p.status)}</div>
      <div class="pcard__body"><span class="pcard__code">${esc([p.code, p.category].filter(Boolean).join(' · '))}</span><h3>${esc(p.name)}</h3><p>${esc(p.summary || '')}</p>
        ${p.onHome || p.onProducts ? `<div class="where">${p.onHome ? '<span>Landing page</span>' : ''}${p.onProducts ? '<span class="w-prod">Products page</span>' : ''}</div>` : ''}
        ${(p.tags || []).length ? `<div class="tags">${p.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}</div>
      <div class="pcard__foot"><button class="btn btn--ghost btn--sm" type="button" data-edit="${p.id}">Edit</button><button class="btn btn--danger btn--sm" type="button" data-del="${p.id}">Delete</button></div>
    </article>`;
  }).join('')}</div>`;
  $$('[data-edit]', box).forEach(b => b.addEventListener('click', () => productForm(byId('products', b.dataset.edit))));
  $$('[data-del]', box).forEach(b => b.addEventListener('click', async () => {
    const p = byId('products', b.dataset.del);
    if (await confirmBox('Delete product?', `“${p.name}” will be permanently removed from the catalogue. This can't be undone.`)) run(null, () => deleteDoc(doc(db, 'products', p.id)), 'Product deleted');
  }));
}
function productForm(p) {
  const isNew = !p; p = p || { status: 'active', category: 'Cold plate', order: (Math.max(0, ...state.products.map(x => x.order || 0)) + 1) };
  openModal({
    title: isNew ? 'Add product' : 'Edit product', submit: isNew ? 'Add product' : 'Save changes',
    body: `<div class="grid2"><label class="fld"><span>Name <em>*</em></span><input name="name" required maxlength="120" value="${esc(p.name)}"></label>
        <label class="fld"><span>Code</span><input name="code" maxlength="40" placeholder="Product 06" value="${esc(p.code)}"></label></div>
      <div class="grid3"><label class="fld"><span>Category</span><select name="category">${plainOptions(P_CATEGORIES.includes(p.category) || !p.category ? P_CATEGORIES : [p.category, ...P_CATEGORIES], p.category)}</select></label>
        <label class="fld"><span>Status</span><select name="status">${options(P_STATUS, p.status)}</select></label>
        <label class="fld"><span>Sort order</span><input name="order" type="number" min="0" step="1" value="${esc(p.order ?? '')}"></label></div>
      <label class="fld"><span>Summary <em>*</em></span><textarea name="summary" required maxlength="400" style="min-height:70px">${esc(p.summary)}</textarea></label>
      <label class="fld"><span>Description</span><textarea name="description" maxlength="4000">${esc(p.description)}</textarea></label>
      <label class="fld"><span>Specifications</span><textarea name="specs" placeholder="One per line, e.g.&#10;Thermal envelope: 5,000 W+ per plate">${esc((p.specs || []).map(s => s.k + ': ' + s.v).join('\n'))}</textarea><small>One per line as “Label: value”.</small></label>
      <label class="fld"><span>Tags</span><input name="tags" placeholder="Comma separated, e.g. Dual loops, CDU integration" value="${esc((p.tags || []).join(', '))}"></label>
      <div class="grid2"><label class="fld"><span>Image URL</span><input name="image" placeholder="/assets/cold-plate.webp or https://…" value="${esc(p.image)}"></label>
        <label class="fld"><span>Website link</span><input name="link" placeholder="/products" value="${esc(p.link)}"></label></div>
      <div class="fld"><span>Shown on the website</span><div class="checks">
        <label><input type="checkbox" name="onHome"${p.onHome ? ' checked' : ''}> Landing page</label>
        <label><input type="checkbox" name="onProducts"${p.onProducts ? ' checked' : ''}> Products page</label></div>
        <small>For your records only: the website's product reels aren't changed from here.</small></div>`,
    onSubmit: async form => {
      const v = n => form.elements[n].value.trim();
      const data = {
        name: v('name'), code: v('code'), category: v('category'), status: v('status'), order: Number(v('order')) || 0,
        summary: v('summary'), description: v('description'), image: v('image'), link: v('link'),
        onHome: form.elements.onHome.checked, onProducts: form.elements.onProducts.checked,
        tags: v('tags').split(',').map(t => t.trim()).filter(Boolean),
        specs: v('specs').split('\n').map(l => l.trim()).filter(Boolean).map(l => { const i = l.indexOf(':'); return i > 0 ? { k: l.slice(0, i).trim(), v: l.slice(i + 1).trim() } : { k: l, v: '' }; }),
        updatedAt: serverTimestamp(), updatedBy: by()
      };
      if (isNew) await addDoc(collection(db, 'products'), { ...data, createdAt: serverTimestamp() });
      else await updateDoc(doc(db, 'products', p.id), data);
      toast(isNew ? 'Product added' : 'Product saved', 'ok');
    }
  });
}

/* Contacts: add manually */
function contactForm() {
  openModal({
    title: 'Add contact', submit: 'Add contact',
    body: `<div class="grid2"><label class="fld"><span>Name <em>*</em></span><input name="name" required maxlength="120"></label>
        <label class="fld"><span>Company</span><input name="company" maxlength="160"></label></div>
      <div class="grid2"><label class="fld"><span>Email</span><input name="email" type="email" maxlength="200"></label>
        <label class="fld"><span>Phone</span><input name="phone" type="tel" maxlength="40"></label></div>
      <div class="grid3"><label class="fld"><span>How you connected</span><select name="channel">${plainOptions(CHANNELS.slice(1), 'Phone call')}</select></label>
        <label class="fld"><span>Status</span><select name="status">${options(C_STATUS, 'contacted')}</select></label>
        <label class="fld"><span>Follow-up date</span><input name="followUp" type="date"></label></div>
      <label class="fld"><span>Topic</span><input name="topic" maxlength="60" placeholder="e.g. Custom cold plates"></label>
      <label class="fld"><span>Notes</span><textarea name="message" maxlength="4000" placeholder="What was discussed, next steps…"></textarea></label>`,
    onSubmit: async form => {
      const v = n => form.elements[n].value.trim();
      if (!v('email') && !v('phone')) { const e = new Error('Add an email or a phone number.'); throw e; }
      const note = v('message');
      const r = await addDoc(collection(db, 'contacts'), {
        name: v('name'), company: v('company'), email: v('email'), phone: v('phone'), topic: v('topic'), message: note,
        channel: v('channel'), status: v('status'), followUp: v('followUp'), owner: by(), priority: 'normal',
        source: 'admin', createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
        updates: [stamp({ note: `Contact recorded (${v('channel')}).`, status: v('status') })]
      });
      toast('Contact added', 'ok'); setTimeout(() => openDrawer('contacts', r.id), 400);
    }
  });
}

/* ---------- detail drawer (queries + contacts) ---------- */
const drawerWrap = $('#drawerWrap'), drawerEl = $('#drawer');
const drawer = { type: null, id: null, dirty: false };
drawerWrap.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeDrawer(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && drawer.type && !modal.open) closeDrawer(); });
function closeDrawer() { drawer.type = drawer.id = null; drawer.dirty = false; drawerWrap.hidden = true; drawerEl.innerHTML = ''; }

function openDrawer(type, id) {
  const r = byId(type, id); if (!r) return;
  drawer.type = type; drawer.id = id; drawer.dirty = false;
  const isQ = type === 'queries', S = isQ ? Q_STATUS : C_STATUS;
  const kv = pairs => `<dl class="kv">${pairs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  const mail = r.email ? `<a href="mailto:${esc(r.email)}">${esc(r.email)}</a>` : '—';
  const tel = r.phone ? `<a href="tel:${esc(r.phone.replace(/[^\d+]/g, ''))}">${esc(r.phone)}</a>` : '—';
  const info = isQ ? `
      <section class="dsec"><h3>Customer</h3>${kv([['Name', esc(r.name)], ['Company', esc(r.company)], ['Email', mail], ['Received', esc(fmtDate(r.createdAt))]])}</section>
      <section class="dsec"><h3>Requirements</h3>${kv([['Device / package', esc(r.device || '—')], ['Heat load per plate', r.tdp ? esc(r.tdp) + ' W' : '—'], ['Coolant inlet', r.inlet ? esc(r.inlet) + ' °C' : '—'], ['Flow per plate', r.flow ? esc(r.flow) + ' LPM' : '—'], ['Quantity', esc(r.qty || '—')], ['Form factor file', esc(r.fileName || 'Not attached') + (r.fileName ? ' <small class="muted">(sent by email)</small>' : '')]])}</section>
      <section class="dsec"><h3>Notes from customer</h3><p class="pre">${esc(r.notes || '—')}</p></section>`
    : `
      <section class="dsec"><h3>Contact details</h3>
        <div class="manage" id="cInfo">
          <div class="grid2"><label class="fld"><span>Name</span><input name="name" maxlength="120" value="${esc(r.name)}"></label><label class="fld"><span>Company</span><input name="company" maxlength="160" value="${esc(r.company)}"></label></div>
          <div class="grid2"><label class="fld"><span>Email</span><input name="email" type="email" maxlength="200" value="${esc(r.email)}"></label><label class="fld"><span>Phone</span><input name="phone" maxlength="40" value="${esc(r.phone)}"></label></div>
          <div class="grid2"><label class="fld"><span>Topic</span><input name="topic" maxlength="60" value="${esc(r.topic)}"></label><label class="fld"><span>Source</span><input value="${esc(r.source === 'website' ? 'Website contact form' : (r.channel || 'Added by team'))}" disabled></label></div>
        </div></section>
      <section class="dsec"><h3>${r.source === 'website' ? 'Message' : 'Notes'}</h3><p class="pre">${esc(r.message || '—')}</p>${kv([['Email', mail], ['Phone', tel]])}</section>`;
  drawerEl.innerHTML = `
    <div class="drawer__head"><div>
        <p class="drawer__eyebrow">${isQ ? 'Form-factor query' : 'Contact'} · ${esc(ref(r.id))}</p>
        <h2 id="drawerTitle">${esc(r.company || r.name)}</h2>
        <p class="drawer__sub" id="dSub"></p></div>
      <button class="iconbtn" type="button" data-close aria-label="Close">${ICON_X}</button></div>
    <div class="drawer__body">
      ${info}
      <section class="dsec"><h3>Manage</h3>
        <div class="manage" id="manage">
          <div class="grid2"><label class="fld"><span>Status</span><select name="status">${options(S, r.status)}</select></label>
            <label class="fld"><span>Priority</span><select name="priority">${options(PRIORITY, r.priority || 'normal')}</select></label></div>
          <div class="grid2"><label class="fld"><span>Owner</span><input name="owner" maxlength="120" placeholder="Who is handling this" value="${esc(r.owner)}"></label>
            <label class="fld"><span>Next follow-up</span><input name="followUp" type="date" value="${esc(r.followUp)}"></label></div>
          <div class="manage__save"><button class="btn btn--primary btn--sm" type="button" id="saveBtn">Save changes</button><small id="saveNote"></small></div>
        </div></section>
      <section class="dsec"><h3>Updates</h3>
        <div class="addupd"><label class="fld"><span>Add an update</span><textarea id="updNote" maxlength="4000" placeholder="Call notes, CAD sent, quote details, next steps…"></textarea></label>
          <div class="row"><button class="btn btn--ghost btn--sm" type="button" id="updBtn">${ICON_PLUS}Add update</button></div></div>
        <ol class="timeline" id="timeline"></ol></section>
    </div>
    <div class="drawer__foot">
      ${r.email ? `<a class="btn btn--ghost btn--sm" href="mailto:${esc(r.email)}?subject=${encodeURIComponent(isQ ? 'Your HyperKool form factor request (' + ref(r.id) + ')' : 'Re: your HyperKool enquiry')}">Email customer</a>` : ''}
      ${r.phone ? `<a class="btn btn--ghost btn--sm" href="tel:${esc(r.phone.replace(/[^\d+]/g, ''))}">Call</a>` : ''}
      <button class="btn btn--danger btn--sm" type="button" id="delBtn">Delete</button></div>`;
  drawerWrap.hidden = false; drawerEl.focus();
  $$('#manage input, #manage select, #cInfo input', drawerEl).forEach(el => el.addEventListener('input', () => { drawer.dirty = true; $('#saveNote').textContent = 'Unsaved changes'; }));
  $('#saveBtn').addEventListener('click', e => saveDrawer(e.target));
  $('#updBtn').addEventListener('click', e => {
    const ta = $('#updNote'), note = ta.value.trim(); if (!note) { ta.focus(); return; }
    run(e.target, async () => { await updateDoc(doc(db, type, id), { updates: arrayUnion(stamp({ note })), updatedAt: serverTimestamp() }); ta.value = ''; }, 'Update added');
  });
  $('#delBtn').addEventListener('click', async () => {
    const cur = byId(type, id);
    if (await confirmBox(isQ ? 'Delete this query?' : 'Delete this contact?', `${cur.company || cur.name} and all its updates will be permanently deleted. This can't be undone.`)) {
      if (await run(null, () => deleteDoc(doc(db, type, id)), isQ ? 'Query deleted' : 'Contact deleted')) closeDrawer();
    }
  });
  refreshDrawer();
}
function refreshDrawer() {
  const r = byId(drawer.type, drawer.id);
  if (!r) { closeDrawer(); return; }
  const S = drawer.type === 'queries' ? Q_STATUS : C_STATUS;
  $('#dSub').innerHTML = `${pill(S, r.status)} &nbsp;${esc(drawer.type === 'queries' ? r.name : (r.company ? r.name : ''))}${r.updatedAt ? ' · updated ' + esc(ago(r.updatedAt)) : ''}`;
  if (!drawer.dirty) { const st = $('#manage [name=status]'); if (st) st.value = r.status; }
  const ups = [...(r.updates || [])].sort((a, b) => (toDate(b.at) || 0) - (toDate(a.at) || 0));
  if (r.source === 'website') ups.push({ at: r.createdAt, by: 'Website', note: 'Submitted on the website.' });
  $('#timeline').innerHTML = ups.map(u => `<li class="${u.status ? 'is-status' : ''}">
      <div class="meta">${esc(fmtDate(u.at))}${u.by ? ' · ' + esc(u.by) : ''}</div>
      ${u.status ? `<div class="chg">Status ${u.from ? `${pill(S, u.from)} → ` : 'set to '}${pill(S, u.status)}</div>` : ''}
      ${u.note ? `<p>${esc(u.note)}</p>` : ''}</li>`).join('');
}
async function saveDrawer(btn) {
  const { type, id } = drawer, r = byId(type, id), m = $('#manage');
  const get = (box, n) => $(`[name=${n}]`, box).value.trim();
  const data = { status: get(m, 'status'), priority: get(m, 'priority'), owner: get(m, 'owner'), followUp: get(m, 'followUp'), updatedAt: serverTimestamp() };
  if (type === 'contacts') {
    const c = $('#cInfo');
    const email = $('[name=email]', c);
    if (!get(c, 'name')) { $('[name=name]', c).focus(); toast('Name is required.', 'error'); return; }
    if (email.value && !email.checkValidity()) { email.focus(); toast('Enter a valid email address.', 'error'); return; }
    ['name', 'company', 'email', 'phone', 'topic'].forEach(n => { data[n] = get(c, n); });
  }
  if (data.status !== r.status) data.updates = arrayUnion(stamp({ status: data.status, from: r.status || 'new', note: '' }));
  const ok = await run(btn, () => updateDoc(doc(db, type, id), data), 'Saved');
  if (ok) { drawer.dirty = false; $('#saveNote').textContent = ''; $('#drawerTitle').textContent = data.company || r.company || data.name || r.name; }
}

/* ---------- CSV export ---------- */
function exportCsv(type) {
  const isQ = type === 'queries';
  const rows = isQ ? filtered('queries', ['name', 'company', 'email', 'device', 'notes', 'owner', 'id'], Q_DONE) : filtered('contacts', ['name', 'company', 'email', 'phone', 'topic', 'message', 'owner', 'channel'], C_DONE);
  const common = [['Reference', r => ref(r.id)], ['Received', r => fmtDate(r.createdAt)], ['Name', r => r.name], ['Company', r => r.company], ['Email', r => r.email]];
  const cols = isQ
    ? [...common, ['Device', r => r.device], ['Heat load (W)', r => r.tdp], ['Inlet (°C)', r => r.inlet], ['Flow (LPM)', r => r.flow], ['Quantity', r => r.qty], ['File', r => r.fileName], ['Notes', r => r.notes]]
    : [...common, ['Phone', r => r.phone], ['Topic', r => r.topic], ['Source', r => r.source === 'website' ? 'Website form' : r.channel], ['Message / notes', r => r.message]];
  cols.push(['Status', r => label(isQ ? Q_STATUS : C_STATUS, r.status)], ['Priority', r => r.priority || 'normal'], ['Owner', r => r.owner], ['Follow-up', r => r.followUp], ['Updates', updatesText]);
  download(`hyperkool-${type}-${today()}.csv`, csv(rows, cols));
}
