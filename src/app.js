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

// ---- Gerakan kekuatan: gambar (tampak samping) dan cara melakukannya ----
// Tiap pose: garis-garis tubuh [x,y,x,y,...] dan titik kepala. Lantai di y=117.
const MOVES = [
  {
    id: 'squat', lab: [60, 180], name: 'Squat', aka: 'jongkok', otot: 'Paha depan dan bokong', target: '10–15 kali',
    poses: [
      { l: [[67, 112, 55, 112, 55, 86, 55, 60, 55, 26], [55, 28, 70, 28, 85, 28]], h: [55, 13] },
      { l: [[177, 112, 165, 112, 183, 94, 159, 86, 172, 54], [172, 56, 187, 56, 202, 56]], h: [176, 42] },
    ], arrow: [100, 62, 132, 62],
    steps: [
      'Berdiri, kaki selebar bahu, ujung kaki sedikit menghadap keluar.',
      'Dorong pinggul ke belakang lalu turun seperti mau duduk di kursi. Dada tetap tegak, tangan lurus ke depan untuk keseimbangan.',
      'Turun sampai paha kira-kira sejajar lantai (atau senyamannya), lalu dorong lewat tumit untuk berdiri lagi.',
    ],
    avoid: 'lutut masuk ke dalam atau tumit terangkat.',
  },
  {
    id: 'lunge', lab: [60, 166], name: 'Lunge', aka: 'langkah turun', otot: 'Paha, bokong, dan keseimbangan', target: '8–12 kali tiap kaki',
    poses: [
      { l: [[67, 112, 55, 112, 55, 86, 55, 60, 55, 26], [55, 28, 43, 42, 54, 57]], h: [55, 13] },
      { l: [[202, 112, 190, 112, 190, 86, 164, 86, 164, 52], [164, 86, 150, 108, 128, 104, 136, 112], [164, 54, 152, 68, 163, 82]], h: [164, 39] },
    ], arrow: [92, 62, 124, 62],
    steps: [
      'Berdiri tegak, tangan di pinggang.',
      'Langkahkan satu kaki ke depan agak lebar, lalu turunkan badan sampai kedua lutut menekuk sekitar 90°. Lutut belakang hampir menyentuh lantai.',
      'Dorong kaki depan untuk kembali berdiri, lalu ganti kaki. "8/kaki" artinya 8 kali kaki kanan dan 8 kali kaki kiri.',
    ],
    avoid: 'badan membungkuk ke depan atau lutut depan masuk ke dalam.',
  },
  {
    id: 'bridge', lab: [70, 182], name: 'Glute bridge', aka: 'angkat pinggul', otot: 'Bokong, paha belakang, dan punggung bawah', target: '12–15 kali',
    poses: [
      { l: [[116, 112, 104, 112, 94, 88, 76, 108, 42, 108], [42, 108, 58, 111, 74, 112]], h: [30, 104] },
      { l: [[224, 112, 213, 111, 209, 84, 183, 95, 152, 108], [152, 108, 168, 111, 184, 112]], h: [140, 104] },
    ], arrow: [104, 62, 136, 62], up: [183, 84, 66],
    steps: [
      'Berbaring telentang, lutut ditekuk, telapak kaki menapak lantai selebar pinggul, tangan di samping badan.',
      'Kencangkan bokong lalu angkat pinggul sampai bahu, pinggul, dan lutut membentuk garis lurus.',
      'Tahan 1–2 detik di atas, lalu turunkan perlahan.',
    ],
    avoid: 'punggung melengkung berlebihan saat di atas. Yang bekerja bokong, bukan punggung.',
  },
  {
    id: 'calf', lab: [62, 176], name: 'Calf raise', aka: 'jinjit', otot: 'Betis, untuk dorongan kaki saat lari', target: '15–20 kali',
    poses: [
      { l: [[56, 112, 72, 112], [60, 110, 60, 84, 60, 58, 60, 24], [60, 26, 60, 44, 60, 60]], h: [60, 11] },
      { l: [[184, 112, 174, 100], [174, 100, 174, 74, 174, 48, 174, 14], [174, 16, 174, 34, 174, 50]], h: [174, 1] },
    ], arrow: [100, 62, 140, 62], up: [160, 112, 96],
    steps: [
      'Berdiri tegak, kaki selebar pinggul. Boleh berpegangan ke dinding atau kursi.',
      'Jinjit setinggi mungkin, tahan 1 detik.',
      'Turunkan tumit perlahan sampai menapak lagi.',
    ],
    avoid: 'memantul cepat-cepat. Gerakan naik dan turun sama-sama pelan.',
  },
  {
    id: 'plank', lab: [120], tf: 'translate(-70,-41) scale(1.35)', name: 'Plank', aka: 'papan', otot: 'Perut dan punggung (core), menjaga postur saat lari', target: 'tahan 20–40 detik',
    poses: [
      { l: [[191, 114, 188, 107, 163, 101, 138, 96, 105, 88], [105, 88, 105, 109, 122, 109]], h: [93, 85] },
    ], hold: true,
    steps: [
      'Tengkurap, lalu bertumpu pada lengan bawah (siku tepat di bawah bahu) dan ujung jari kaki.',
      'Badan lurus dari kepala sampai tumit. Kencangkan perut dan bokong.',
      'Tahan sesuai waktu sambil tetap bernapas. Pemula boleh bertumpu pada lutut.',
    ],
    avoid: 'pinggul turun melengkung atau terangkat terlalu tinggi.',
  },
  {
    id: 'sideplank', lab: [120], tf: 'translate(-72,-38) scale(1.35)', name: 'Side plank', aka: 'plank menyamping', otot: 'Perut samping dan pinggul', target: 'tahan 15–25 detik tiap sisi',
    poses: [
      { l: [[199, 112, 190, 112, 164, 106, 139, 100, 106, 93], [106, 93, 106, 111, 90, 111], [106, 93, 106, 76, 106, 59]], h: [93, 90] },
    ], hold: true,
    steps: [
      'Berbaring miring, bertumpu pada satu lengan bawah dengan siku di bawah bahu. Kaki lurus dan ditumpuk.',
      'Angkat pinggul sampai badan lurus dari kepala ke kaki. Tangan atas di pinggang atau lurus ke atas.',
      'Tahan, lalu ganti sisi. "15 detik/sisi" artinya 15 detik miring kiri dan 15 detik miring kanan. Pemula boleh bertumpu pada lutut bawah.',
    ],
    avoid: 'pinggul melorot ke lantai.',
  },
];
const moveOf = t => { const s = t.toLowerCase(); return s.startsWith('side plank') ? 'sideplank' : s.startsWith('plank') ? 'plank' : s.startsWith('glute') ? 'bridge' : s.startsWith('calf') ? 'calf' : s.startsWith('lunge') ? 'lunge' : s.startsWith('squat') ? 'squat' : null; };
const pts = a => a.reduce((o, v, i) => o + (i % 2 ? ',' : (i ? ' ' : '')) + v, '');
function drawMove(m) {
  const body = m.poses.map(p => p.l.map(l => '<polyline points="' + pts(l) + '"/>').join('') + '<circle cx="' + p.h[0] + '" cy="' + p.h[1] + '" r="8"/>').join('');
  let arrow = '';
  if (m.arrow) { const [x1, y, x2] = m.arrow; arrow = '<path class="ar" d="M' + x1 + ' ' + y + 'H' + x2 + 'M' + (x2 - 8) + ' ' + (y - 6) + 'L' + x2 + ' ' + y + 'L' + (x2 - 8) + ' ' + (y + 6) + '"/>'; }
  if (m.up) { const [x, y1, y2] = m.up; arrow += '<path class="ar" d="M' + x + ' ' + y1 + 'V' + y2 + 'M' + (x - 6) + ' ' + (y2 + 8) + 'L' + x + ' ' + y2 + 'L' + (x + 6) + ' ' + (y2 + 8) + '"/>'; }
  const lab = m.hold ? [[m.lab[0], 'Tahan posisi ini']] : [[m.lab[0], 'Mulai'], [m.lab[1], 'Lalu']];
  const tag = lab.map(([x, t]) => '<text x="' + x + '" y="134" text-anchor="middle">' + t + '</text>').join('');
  return '<svg viewBox="0 -14 240 154" role="img" aria-label="Gambar gerakan ' + m.name + '"><line class="fl" x1="6" y1="117" x2="234" y2="117"/>' + arrow + '<g class="fig"' + (m.tf ? ' transform="' + m.tf + '"' : '') + '>' + body + '</g>' + tag + '</svg>';
}
function moves() {
  $('moves').innerHTML = MOVES.map(m =>
    '<article class="move" id="gerakan-' + m.id + '">' + drawMove(m) +
    '<h3>' + m.name + ' <span>(' + m.aka + ')</span></h3>' +
    '<p class="musc">' + m.otot + ' · ' + m.target + '</p>' +
    '<ol>' + m.steps.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>' +
    '<p class="avoid"><b>Hindari:</b> ' + esc(m.avoid) + '</p></article>'
  ).join('');
}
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

const exList = p => { const i = p.indexOf(': '); return '<p class="plan">' + esc(p.slice(0, i)) + '</p><ul class="ex">' + p.slice(i + 2).split(' · ').map(e => { const id = moveOf(e); return '<li>' + (id ? '<a href="#gerakan-' + id + '">' + esc(e) + '</a>' : esc(e)) + '</li>'; }).join('') + '</ul><small>Ketuk nama gerakan untuk melihat gambar dan caranya.</small>'; };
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
  box.innerHTML = (tab === 'kekuatan' ? '<p class="howto"><a href="#gerakan">Lihat gambar cara melakukan tiap gerakan</a></p>' : '') + [1, 2, 3, 4, 5, 6, 7, 8].map(w => {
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
moves();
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
