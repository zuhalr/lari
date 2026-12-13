// Aplikasi Lari 8 minggu: program lari-jalan + latihan kekuatan, progres di Firestore.
import { createBackend } from './backend.js';

// Hanya akun ini yang bisa membaca dan menyimpan progres (juga dijaga firestore.rules).
const OWNER = 'robbani.zuhal@gmail.com';

const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const fmt = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' }); };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---- Rencana latihan (sama dengan spreadsheet "Jadwal lari pemula 8 minggu") ----
const R = (a, b, n) => 'Lari ' + a + ' menit + jalan ' + b + ' menit, ulangi ' + n + '×';
const RUN = [[R(1, 2, 8), 34], [R(1, 2, 10), 40], [R(2, '1,5', 8), 38], [R(2, '1,5', 8), 38], [R(5, 1, 5), 40], [R(5, 1, 5), 40], [R(10, 1, 3), 43], [R(15, 1, 2), 42]];
const EX = (n, a) => n + ' set: Squat ' + a[0] + ' · Lunge ' + a[1] + '/kaki · Glute bridge ' + a[2] + ' · Calf raise ' + a[3] + ' · Plank ' + a[4] + ' detik · Side plank ' + a[5] + ' detik/sisi';
const A = EX(2, [10, 8, 12, 15, 20, 15]), B = EX(2, [12, 10, 15, 15, 30, 20]), C = EX(3, [12, 10, 15, 15, 30, 20]), D = EX(3, [15, 12, 15, 20, 40, 25]);
const STR = [A, A, B, B, C, C, D, D];
const S = [];
RUN.forEach(([p, m], i) => { for (let s = 1; s <= 3; s++) { const t = i === 7 && s === 3; S.push({ id: 'lari-' + (i + 1) + '-' + s, k: 'lari', w: i + 1, s, plan: t ? 'Target: lari 30 menit tanpa berhenti' : p, min: t ? 40 : m }); } });
STR.forEach((p, i) => { for (let s = 1; s <= 2; s++) S.push({ id: 'kekuatan-' + (i + 1) + '-' + s, k: 'kekuatan', w: i + 1, s, plan: p, min: 0 }); });
const byId = Object.fromEntries(S.map(x => [x.id, x]));
const RUNS = S.filter(x => x.k === 'lari'), STRS = S.filter(x => x.k === 'kekuatan');

// ---- Keadaan ----
let st = {}, be = null, user = null, ready = false, tab = 'lari', open = null, undo = null, tt = null, deferN = false, deferL = false, unsub = null, loadT = null;
const get = id => st[id] || { done: false, date: null, note: '' };
const clean = d => ({ done: d.done === true, date: typeof d.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d.date : null, note: typeof d.note === 'string' ? d.note.slice(0, 500) : '' });
const status = t => { $('status').textContent = t; };
const can = () => ready && !!user && user.ok;
const typing = box => { const a = document.activeElement; return box && box.contains(a) && (a.tagName === 'TEXTAREA' || a.tagName === 'INPUT'); };

// ---- Tampilan ----
const path = $('prog'), dot = $('dot'), L = path.getTotalLength();
function hero() {
  const rd = RUNS.filter(x => get(x.id).done), kd = STRS.filter(x => get(x.id).done).length, p = rd.length / RUNS.length;
  path.setAttribute('visibility', p > 0 ? 'visible' : 'hidden');
  path.style.strokeDasharray = (p * L) + ' ' + L;
  const pt = path.getPointAtLength(p >= 1 ? 0 : p * L);
  dot.setAttribute('cx', pt.x); dot.setAttribute('cy', pt.y);
  $('big').textContent = rd.length;
  $('st-run').textContent = rd.length + '/' + RUNS.length;
  $('st-str').textContent = kd + '/' + STRS.length;
  $('st-min').textContent = rd.reduce((a, x) => a + x.min, 0);
}

const exList = p => { const i = p.indexOf(': '); return '<p class="plan">' + esc(p.slice(0, i)) + '</p><ul class="ex">' + p.slice(i + 2).split(' · ').map(e => '<li>' + esc(e) + '</li>').join('') + '</ul>'; };
function next() {
  const box = $('next');
  if (typing(box)) { deferN = true; return; }
  deferN = false;
  const keep = {};
  box.querySelectorAll('textarea').forEach(t => { keep[t.dataset.id] = t.value; });
  box.innerHTML = ['lari', 'kekuatan'].map(k => {
    const x = S.find(y => y.k === k && !get(y.id).done), kc = k === 'kekuatan' ? ' k' : '', lab = k === 'lari' ? 'Lari' : 'Kekuatan';
    if (!x) return '<article class="card"><span class="pill' + kc + '">' + lab + '</span><h3>Program selesai</h3><p class="fin">Semua sesi ' + k + ' sudah dicentang. Hebat!</p></article>';
    const body = k === 'lari'
      ? '<p class="plan">' + esc(x.plan) + '</p><small>' + x.min + ' menit, termasuk pemanasan jalan cepat 5 menit dan pendinginan jalan santai 5 menit</small>'
      : exList(x.plan) + '<small>Istirahat 30–60 detik antar set, gerakan pelan dan terkontrol</small>';
    return '<article class="card"><span class="pill' + kc + '">' + lab + ' berikutnya</span><h3>Minggu ' + x.w + ' · Sesi ' + x.s + '</h3>' + body +
      '<textarea id="note-' + k + '" data-id="' + x.id + '" rows="1" placeholder="Catatan (opsional), misalnya: betis agak pegal" aria-label="Catatan untuk sesi ini"></textarea>' +
      '<button class="go' + kc + '" data-act="done" data-id="' + x.id + '"' + (can() ? '' : ' disabled') + '>Selesai hari ini</button></article>';
  }).join('');
  box.querySelectorAll('textarea').forEach(t => { if (keep[t.dataset.id]) t.value = keep[t.dataset.id]; });
}

function row(x, kc) {
  const v = get(x.id), side = v.done ? (v.date ? fmt(v.date) : 'Selesai') : (x.min ? x.min + ' menit' : '');
  let h = '<li class="row' + (v.done ? ' done' : '') + '"><button class="tick" data-act="toggle" data-id="' + x.id + '" aria-pressed="' + v.done + '" aria-label="Minggu ' + x.w + ' sesi ' + x.s + ' selesai"' + (can() ? '' : ' disabled') + '><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>' +
    '<div class="info"><b>Sesi ' + x.s + '</b><span>' + esc(x.plan) + '</span>' + (v.note ? '<em>Catatan: ' + esc(v.note) + '</em>' : '') + '</div>' +
    '<div class="side"><span>' + esc(side) + '</span><button data-act="edit" data-id="' + x.id + '"' + (can() ? '' : ' disabled') + '>Ubah</button></div>';
  if (open === x.id) h += '<div class="editor" data-id="' + x.id + '"><label>Tanggal selesai<input type="date" id="ed-date" value="' + (v.date || '') + '" max="' + today() + '"></label>' +
    '<label>Catatan<textarea id="ed-note" rows="2">' + esc(v.note) + '</textarea></label>' +
    '<div class="btns"><button class="go' + kc + '" data-act="save" data-id="' + x.id + '">Simpan</button><button class="ghost" data-act="cancel">Batal</button></div></div>';
  return h + '</li>';
}
function list() {
  const box = $('list'), ed = box.querySelector('.editor');
  if (typing(ed)) { deferL = true; return; }
  deferL = false;
  const keep = ed && $('ed-note') ? { id: ed.dataset.id, d: $('ed-date').value, n: $('ed-note').value } : null;
  const items = S.filter(x => x.k === tab), kc = tab === 'kekuatan' ? ' k' : '';
  box.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8].map(w => {
    const ws = items.filter(x => x.w === w), n = ws.filter(x => get(x.id).done).length;
    return '<div class="week"><h3>Minggu ' + w + '<span>' + n + '/' + ws.length + ' selesai</span></h3><ul class="rows' + kc + '">' + ws.map(x => row(x, kc)).join('') + '</ul></div>';
  }).join('');
  if (keep && keep.id === open && $('ed-note')) { $('ed-date').value = keep.d; $('ed-note').value = keep.n; }
}
function all() { hero(); next(); list(); }

function account() {
  $('login').hidden = !!user;
  $('logout').hidden = !user;
  $('who').textContent = user ? 'Masuk sebagai ' + user.email : '';
}

// ---- Menyimpan ----
function toast(msg, id, prev) {
  undo = { id, prev }; $('toast-t').textContent = msg; $('toast').hidden = false;
  clearTimeout(tt); tt = setTimeout(() => { $('toast').hidden = true; undo = null; }, 6000);
}
function save(id, body, msg) {
  if (!can()) return;
  const prev = get(id);
  st = { ...st, [id]: body }; all();
  be.save(id, body).catch(e => {
    const c = e && e.code;
    status(c === 'permission-denied' ? 'Akun ini tidak bisa menyimpan progres.' : 'Gagal menyimpan. Periksa koneksi lalu coba lagi.');
    st = { ...st, [id]: prev }; all();
  });
  if (msg) toast(msg, id, prev);
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act],[data-tab]');
  if (!b) return;
  if (b.dataset.tab) {
    tab = b.dataset.tab; open = null;
    document.querySelectorAll('[data-tab]').forEach(t => t.setAttribute('aria-selected', String(t === b)));
    list(); return;
  }
  const a = b.dataset.act, id = b.dataset.id, x = byId[id], v = id ? get(id) : null;
  if (a === 'toggle') {
    if (v.done) save(id, { ...v, done: false, date: null }, 'Minggu ' + x.w + ' · Sesi ' + x.s + ' batal dicentang.');
    else save(id, { ...v, done: true, date: today() }, 'Minggu ' + x.w + ' · Sesi ' + x.s + ' selesai. Mantap!');
  } else if (a === 'done') {
    const t = $('note-' + x.k), note = t ? t.value.trim().slice(0, 500) : '';
    if (t) t.value = '';
    save(id, { done: true, date: today(), note: note || v.note }, 'Minggu ' + x.w + ' · Sesi ' + x.s + ' ' + x.k + ' selesai. Mantap!');
  } else if (a === 'edit') {
    open = open === id ? null : id; list();
    const d = $('ed-date'); if (d) d.focus();
  } else if (a === 'cancel') {
    open = null; list();
  } else if (a === 'save') {
    const d = $('ed-date').value, n = $('ed-note').value.trim().slice(0, 500), ok = /^\d{4}-\d{2}-\d{2}$/.test(d);
    open = null;
    if (document.activeElement) document.activeElement.blur();
    const body = { done: v.done || ok, date: ok ? d : null, note: n };
    if (body.done === v.done && body.date === v.date && body.note === v.note) list();
    else save(id, body);
  }
});
$('undo').addEventListener('click', () => {
  if (!undo) return;
  const u = undo; undo = null; $('toast').hidden = true; clearTimeout(tt);
  save(u.id, u.prev);
});
document.addEventListener('focusout', () => setTimeout(() => { if (deferN) next(); if (deferL) list(); }, 0));

$('login').addEventListener('click', () => {
  be.signIn().catch(e => {
    const c = e && e.code;
    if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request') return;
    if (c === 'auth/popup-blocked') status('Pop-up diblokir browser. Izinkan pop-up untuk situs ini lalu tekan Masuk lagi.');
    else status('Gagal masuk (' + (c || 'tidak diketahui') + '). Coba lagi.');
  });
});
$('logout').addEventListener('click', () => { be.signOut(); });

// ---- Mulai ----
all();
try { be = createBackend(); } catch (e) { be = null; }
if (!be) status('Aplikasi tidak bisa dimuat. Muat ulang halaman.');
else be.onAuth(u => {
  user = u ? { email: u.email, ok: u.email === OWNER && u.emailVerified } : null;
  account();
  if (unsub) { unsub(); unsub = null; }
  clearTimeout(loadT);
  ready = false; st = {};
  if (!user) { status('Masuk dengan Google untuk melihat dan menyimpan progres.'); all(); return; }
  if (!user.ok) { status('Akun ini tidak punya akses. Keluar, lalu masuk dengan akun pemilik.'); all(); return; }
  status('Memuat progres…'); all();
  let fresh = false;
  loadT = setTimeout(() => { if (!fresh) status(ready ? 'Offline: menampilkan data yang tersimpan di perangkat ini.' : 'Belum bisa terhubung. Masih mencoba…'); }, 10000);
  unsub = be.watch(s => {
    const n = {};
    s.docs.forEach(d => { if (byId[d.id]) n[d.id] = clean(d.data || {}); });
    st = n; ready = true;
    if (!s.fromCache) { fresh = true; clearTimeout(loadT); }
    status(s.pending ? 'Menunggu sinyal untuk mengirim perubahan…' : s.fromCache ? 'Offline: menampilkan data yang tersimpan di perangkat ini.' : 'Tersimpan otomatis');
    all();
  }, e => {
    clearTimeout(loadT); ready = false;
    status(e && e.code === 'permission-denied' ? 'Akun ini tidak punya akses ke progres.' : 'Koneksi ke data terputus. Muat ulang halaman untuk mencoba lagi.');
    all();
  });
});
