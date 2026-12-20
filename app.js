'use strict';
/* ================= CATALOGHI VOCI ================= */
// Voci orario selezionabili, nell'ordine in cui compaiono nel messaggio.
// def: attiva di default su una giornata nuova. info: campo di testo aggiuntivo (es. numero volo).
// via: voce di viaggio con orario di partenza (t) e di arrivo (t2)
const ORARI = [
  {k:'partenza_casa',     l:'Partenza casa'},
  {k:'entrata_azienda',   l:'Arrivo in azienda'},
  {k:'arrivo_aeroporto',  l:'Arrivo aeroporto'},
  {k:'volo_andata',       l:'Volo andata', via:true, info:'N° volo / tratta (es. AZ1580 Roma-Cagliari)'},
  {k:'treno_andata',      l:'Treno andata', via:true, info:'N° treno / tratta (es. FR 9512 Roma-Napoli)'},
  {k:'traghetto_andata',  l:'Traghetto andata', via:true, info:'Compagnia / tratta (es. Tirrenia Civitavecchia-Olbia)'},
  {k:'transfer',          l:'Transfer / navetta', via:true, info:'Da / a (es. Aeroporto-Hotel)'},
  {k:'arrivo_hotel',      l:'Arrivo hotel'},
  {k:'partenza_hotel',    l:'Partenza hotel'},
  {k:'partenza_mp',       l:'Partenza Movie People'},
  {k:'arrivo_set',        l:'Arrivo sul set'},
  {k:'call',              l:'Call time', def:true},
  {k:'pausa1',            l:'Pausa 1', def:true},
  {k:'fine_pausa1',       l:'Fine pausa 1', def:true},
  {k:'pausa2',            l:'Pausa 2'},
  {k:'fine_pausa2',       l:'Fine pausa 2'},
  {k:'wrap',              l:'Wrap time', def:true},
  {k:'uscita_azienda',    l:'Uscita dall\'azienda'},
  {k:'arrivo_mp',         l:'Arrivo Movie People'},
  {k:'ritorno_hotel',     l:'Ritorno hotel'},
  {k:'checkout',          l:'Check-out hotel'},
  {k:'transfer_ritorno',  l:'Transfer / navetta ritorno', via:true, info:'Da / a (es. Hotel-Aeroporto)'},
  {k:'volo_ritorno',      l:'Volo ritorno', via:true, info:'N° volo / tratta (es. AZ1581 Cagliari-Roma)'},
  {k:'treno_ritorno',     l:'Treno ritorno', via:true, info:'N° treno / tratta'},
  {k:'traghetto_ritorno', l:'Traghetto ritorno', via:true, info:'Compagnia / tratta'},
  {k:'arrivo_casa',       l:'Arrivo casa'},
];
const SPESE = [
  {k:'colazione', l:'Colazione', meal:true},
  {k:'pranzo',    l:'Pranzo', meal:true, def:true},
  {k:'cena',      l:'Cena', meal:true, def:true},
  {k:'taxi',      l:'Taxi / NCC'},
  {k:'carburante',l:'Carburante'},
  {k:'parcheggio',l:'Parcheggio'},
  {k:'pedaggi',   l:'Pedaggi'},
  {k:'bagaglio',  l:'Bagaglio extra'},
  {k:'altro',     l:'Altro'},
];
const OK = Object.fromEntries(ORARI.map(o => [o.k, o]));

/* ================= STATO ================= */
const KEY = 'orari-set-v1';
const S = load();
function load(){
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch(e) {}
  s.days ||= [];
  s.lavori ||= [];
  s.tab ||= 'lavori';
  s.settings = Object.assign({
    nome:'', driveId:'',
    strTariffa:'15', strBonus:'15', strSoglia:'8', strNotte:'22',
    defOrari: ORARI.filter(o => o.def).map(o => o.k),
    defSpese: SPESE.filter(o => o.def).map(o => o.k),
  }, s.settings || {});
  ['webhook', 'autoSync', 'chiave'].forEach(k => delete s.settings[k]); // vecchio collegamento a Google Sheets
  if (!s.deleted || typeof s.deleted !== 'object' || Array.isArray(s.deleted)) s.deleted = {}; // id eliminati → quando (per non farli ricomparire dal cloud)
  if (!s.settings.def2) { // nuove voci predefinite: call, pausa, fine pausa, wrap
    s.settings.defOrari = ORARI.filter(o => o.def).map(o => o.k); s.settings.def2 = true; s.settings.updated = Date.now();
  }
  s.month ||= today().slice(0,7);
  return s;
}
function nuovaChiave(){ return [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); }
let saveT;
function save(){ clearTimeout(saveT); saveT = setTimeout(saveNow, 250); }
function saveNow(){
  clearTimeout(saveT);
  try { localStorage.setItem(KEY, JSON.stringify(S)); cloudChanged(); }
  catch(e) { toast('❌ Memoria del browser piena: i dati non sono stati salvati. Fai un backup ed elimina le giornate vecchie.', 8000); }
}
window.addEventListener('pagehide', saveNow);
document.addEventListener('visibilitychange', () => document.hidden && saveNow());

/* ================= UTIL ================= */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);
function today(){ const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
function addDays(iso, n){ const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
const nowHM = () => { const d = new Date(); return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`; };
const toMin = t => t ? (+t.slice(0,2)) * 60 + (+t.slice(3,5)) : null;
function span(a, b){ const x = toMin(a), y = toMin(b); if (x == null || y == null) return null; let d = y - x; if (d < 0) d += 1440; return d; }
const fmtH = m => m == null ? '—' : `${Math.floor(m/60)}h${String(m%60).padStart(2,'0')}`;
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : 0; };
const eur = v => '€ ' + num(v).toLocaleString('it-IT', {minimumFractionDigits:2, maximumFractionDigits:2});
const fmtDate = (d, o = {weekday:'long', day:'numeric', month:'long', year:'numeric'}) => d ? new Date(d + 'T12:00').toLocaleDateString('it-IT', o) : '';
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const monthLabel = ym => new Date(ym + '-15T12:00').toLocaleDateString('it-IT', {month:'long', year:'numeric'});
const openExt = u => window.open(u, '_blank', 'noopener,noreferrer');
const mapsUrl = l => l?.lat ? `https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lng}` : (l?.addr ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.addr)}` : '');
function toast(msg, ms = 2200){ document.querySelectorAll('.toast').forEach(t => t.remove()); const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), ms); }

const I = {
  back:'<path d="M15 18l-6-6 6-6"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  alarm:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M5 3 2 6M22 6l-3-3"/>',
  cal:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>',
  target:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  pin:'<path d="M12 21s-6-5.6-6-11a6 6 0 1 1 12 0c0 5.4-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/><path d="M7 22h10"/>',
  map:'<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>',
  xc:'<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6M9 9l6 6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  check:'<path d="M20 6 9 17l-5-5"/>',
  dots:'<circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/>',
  copy:'<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  trash:'<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  dl:'<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  up:'<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>',
  sheet:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 3v18"/>',
  chat:'<path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.2A8.5 8.5 0 1 1 21 12z"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  eur:'<path d="M17 6.5A7 7 0 1 0 17 17.5M4 10h9M4 14h9"/>',
  film:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4"/>',
  now:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  dup:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16V5a1 1 0 0 1 1-1h11M14.5 11.5v6M11.5 14.5h6"/>',
  up2:'<path d="m6 15 6-6 6 6"/>', down2:'<path d="m6 9 6 6 6-6"/>', sort:'<path d="M3 6h11M3 12h8M3 18h5M17 4v16M14 17l3 3 3-3"/>',
  clap:'<path d="M3 11h18v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="m3.2 7.6 16.5-4.4.9 3.4L4.1 11z"/><path d="m8 6.3 2.4 3.4M13 5l2.4 3.4"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  home:'<path d="M3 10.5 12 3l9 7.5M5 9v12h14V9M10 21v-6h4v6"/>',
  cloud:'<path d="M7 18a5 5 0 1 1 .9-9.9A6 6 0 0 1 19 10.5 3.8 3.8 0 0 1 18 18z"/>',
  left:'<path d="M15 18l-6-6 6-6"/>', right:'<path d="m9 18 6-6-6-6"/>',
};
const CIAK = '<svg class="ciak" viewBox="0 0 64 56" aria-hidden="true"><g class="top"><path d="M6 14 56 4l2 9L8 23z" fill="#fff" stroke="none"/><path d="M14 12.4l6 9M26 10l6 9M38 7.6l6 9M50 5.2l5 8" stroke="#000" stroke-width="4"/></g><rect x="7" y="25" width="50" height="27" rx="3" fill="#e5161d" stroke="none"/><path d="M7 33h50" stroke="#000" stroke-width="2"/><path d="M15 25l6 8M27 25l6 8M39 25l6 8" stroke="#fff" stroke-width="3.5"/></svg>';
const ic = (n, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}">${I[n]}</svg>`;

/* ================= LAVORI (cartelle produzione/prodotto) ================= */
const getLav = id => S.lavori.find(l => l.id === id);
const lavName = l => l ? ([l.produzione, l.prodotto].filter(Boolean).join(' - ') || 'Senza nome') : 'Nessun lavoro';
const byDate = (a, b) => a.data.localeCompare(b.data) || a.updated - b.updated;
const lavDays = id => S.days.filter(d => d.lavoroId === id).sort(byDate);
function lavRange(days){
  if (!days.length) return 'nessuna giornata';
  const a = days[0].data, b = days.at(-1).data;
  const f = (x, y) => fmtDate(x, y ? {day:'numeric', month:'short', year:'numeric'} : {day:'numeric', month:'short'});
  return a === b ? f(a, 1) : `dal ${f(a, a.slice(0,4) !== b.slice(0,4))} al ${f(b, 1)}`;
}
// Mese di un lavoro = mese della sua ultima giornata (o di creazione se vuoto).
// I lavori dei mesi passati finiscono da soli nell'archivio, raggruppati per mese.
const meseOra = () => today().slice(0, 7);
function lavMese(l){ const ds = lavDays(l.id); if (ds.length) return ds.at(-1).data.slice(0, 7); const c = new Date(l.created || Date.now()); return `${c.getFullYear()}-${String(c.getMonth() + 1).padStart(2, '0')}`; }
const lavAttivo = l => !l.archiviato && lavMese(l) >= meseOra();
function perMese(list){ // [[ym, [lavori]]] dal più recente
  const g = {}; list.forEach(l => (g[lavMese(l)] ??= []).push(l));
  return Object.keys(g).sort().reverse().map(k => [k, g[k].sort(lavSort)]);
}
function newLavoro(produzione, prodotto){
  const l = {id: uid(), produzione: produzione.trim(), prodotto: (prodotto || '').trim(), created: Date.now(), updated: Date.now(), archiviato: false};
  S.lavori.push(l); return l;
}
const isAz = d => d && (d.lavoroId === 'azienda' || getLav(d.lavoroId)?.azienda === true);
function applyLav(d, l){ d.lavoroId = l.id; d.produzione = l.produzione; d.prodotto = l.prodotto; d.updated = Date.now(); }
const tomb = id => { S.deleted[id] = Date.now(); };
function migrate(){ // giornate create prima dei lavori: raggruppate per nome una sola volta
  S.days.forEach(d => {
    const g = d.lavoroId && getLav(d.lavoroId);
    if (g) { if (d.produzione !== g.produzione || d.prodotto !== g.prodotto) { d.produzione = g.produzione; d.prodotto = g.prodotto; } return; } // nome sempre quello del lavoro
    if (d.lavoroId === 'azienda') { lavAzienda(); return; }
    let l = S.lavori.find(x => x._mig && x.produzione === (d.produzione || '') && x.prodotto === (d.prodotto || ''));
    if (!l) { l = newLavoro(d.produzione || '', d.prodotto || ''); l._mig = true; }
    applyLav(d, l);
  });
  saveNow();
}

/* ================= MODELLO GIORNATA ================= */
function newDay(lavoroId){
  const inLav = lavDays(lavoroId);
  const l = getLav(lavoroId);
  const d = {
    id: uid(), data: inLav.length && inLav.at(-1).data >= today() ? addDays(inLav.at(-1).data, 1) : today(),
    lavoroId, produzione: l?.produzione || '', prodotto: l?.prodotto || '',
    ruolo: l?.azienda ? '' : (inLav.filter(z => z.ruolo).at(-1)?.ruolo || [...S.days].filter(z => z.ruolo && !isAz(z)).sort(byDate).at(-1)?.ruolo || ''), loc: inLav.at(-1)?.loc ? {...inLav.at(-1).loc} : {addr:'', lat:null, lng:null},
    orari: {}, custom: [], spese: {}, note: '', updated: Date.now(),
  };
  S.settings.defOrari.forEach(k => d.orari[k] = {on:true, t:''});
  S.settings.defSpese.forEach(k => d.spese[k] = {on:true, v:'', nota:'', fornito:false});
  return d;
}
const getDay = id => S.days.find(d => d.id === id);
const T = (d, k) => d.orari[k]?.on ? (d.orari[k].t || '') : '';
// Inizio e fine giornata: primo e ultimo orario inserito, nell'ordine scelto (per i viaggi conta l'arrivo).
// Le pause non sono né inizio né fine.
function inizioFine(d){
  const PAUSE = ['o:pausa1', 'o:fine_pausa1', 'o:pausa2', 'o:fine_pausa2'];
  const v = ordine(d).filter(k => !PAUSE.includes(k)).map(k => voce(d, k)).filter(x => x.t || x.t2);
  if (!v.length) return null;
  const a = v[0].t || v[0].t2, z = v.at(-1), b = z.via ? (z.t2 || z.t) : z.t;
  return v.length === 1 && !(z.via && z.t && z.t2) ? null : [a, b];
}
function oreLavorate(d){
  const g = inizioFine(d); if (!g) return null;
  let m = span(g[0], g[1]);
  if (m == null) return null;
  const p1 = span(T(d,'pausa1'), T(d,'fine_pausa1')), p2 = span(T(d,'pausa2'), T(d,'fine_pausa2'));
  return m - (p1 || 0) - (p2 || 0);
}
function giornataTot(d){
  const a = T(d,'partenza_hotel') || T(d,'partenza_mp') || T(d,'call');
  const b = T(d,'ritorno_hotel') || T(d,'arrivo_mp') || T(d,'wrap');
  if (a === T(d,'call') && b === T(d,'wrap')) return null;
  return span(a, b);
}
const pause = d => (span(T(d,'pausa1'), T(d,'fine_pausa1')) || 0) + (span(T(d,'pausa2'), T(d,'fine_pausa2')) || 0);
const speseTot = d => isAz(d) ? 0 : SPESE.reduce((s, o) => { const x = d.spese[o.k]; return s + (x?.on && !x.fornito ? num(x.v) : 0); }, 0);
// Ordine degli orari della giornata: d.ordine contiene 'o:<voce>' e 'c:<id personalizzata>'.
// Una voce appena attivata va al suo posto naturale; l'utente può poi spostarla.
function ordine(d){
  d.custom.forEach(c => c.id ||= uid());
  const att = new Set([...ORARI.filter(o => d.orari[o.k]?.on).map(o => 'o:' + o.k), ...d.custom.map(c => 'c:' + c.id)]);
  const ord = (d.ordine || []).filter((k, i, a) => att.has(k) && a.indexOf(k) === i);
  ORARI.forEach((o, i) => {
    const k = 'o:' + o.k; if (!att.has(k) || ord.includes(k)) return;
    const next = ORARI.slice(i + 1).map(x => 'o:' + x.k).find(x => ord.includes(x));
    if (next) ord.splice(ord.indexOf(next), 0, k); else ord.push(k);
  });
  d.custom.forEach(c => { if (!ord.includes('c:' + c.id)) ord.push('c:' + c.id); });
  d.ordine = ord; return ord;
}
function voce(d, k){ // {l, t, info, path, def} per una chiave dell'ordine
  if (k[0] === 'o') { const o = OK[k.slice(2)], x = d.orari[o.k]; return {l: o.l, t: x.t, t2: o.via ? x.t2 : '', via: !!o.via, info: x.info, path: 'orari.' + o.k, ph: o.info}; }
  const i = d.custom.findIndex(c => c.id === k.slice(2)), c = d.custom[i];
  return {l: c.l, t: c.t, t2: c.via ? c.t2 : '', via: !!c.via, info: c.info, path: 'custom.' + i, ph: c.via ? 'N° / tratta (facoltativo)' : 'Dettagli (facoltativo)', custom: true};
}
function mettiAlPosto(d, k){ // sposta una voce tra le altre in base al suo orario, senza toccare il resto
  const ord = ordine(d).filter(x => x !== k), m = toMin(voce(d, k).t); if (m == null) return false;
  const i = ord.findIndex(x => { const y = toMin(voce(d, x).t); return y != null && y > m; });
  if (i >= 0) ord.splice(i, 0, k);
  else { let last = -1; ord.forEach((x, j) => { if (toMin(voce(d, x).t) != null) last = j; }); ord.splice(last + 1, 0, k); }
  d.ordine = ord; return true;
}
function ordinaPerOrario(d){
  const ord = ordine(d), tm = k => toMin(voce(d, k).t);
  const con = ord.filter(k => tm(k) != null).sort((a, b) => tm(a) - tm(b)), senza = ord.filter(k => tm(k) == null);
  if (con.length > 1) { // giornata a cavallo della mezzanotte: si parte dopo il buco più lungo
    // di base la giornata va dal primo orario all'ultimo; si "ruota" solo se dentro c'è un buco più lungo della notte
    let best = 0, gap = tm(con[0]) - tm(con.at(-1)) + 1440;
    con.slice(0, -1).forEach((k, i) => { const g = tm(con[i + 1]) - tm(k); if (g > gap) { gap = g; best = i + 1; } });
    con.push(...con.splice(0, best));
  }
  d.ordine = [...con, ...senza];
}
function orariList(d){ // [{l, t, info}] voci attive con orario, nell'ordine scelto
  return ordine(d).map(k => voce(d, k)).filter(v => v.t || v.t2 || v.info);
}

/* ================= STRAORDINARI (solo app, mai nelle esportazioni) =================
   Stesse formule del foglio Excel "Giugno 2026":
   - fino a 3 tratti di lavoro (dalle-alle) ricavati da call, pause e wrap
   - notturno = ore dopo l'inizio notte (22), anche oltre la mezzanotte
   - lun-ven: ore oltre la soglia (8) + notturne; se le ore diurne sono meno di 8, si toglie la differenza
   - sabato: tutte le ore + notturne;  domenica: tutte le ore x2
   - domenica divisa in due (nel foglio: N spuntata sulle domeniche): metà straordinari, metà punti MP (colonna EXTRA)
   - F (festivo): ore x2 (la domenica resta divisa in due)
   - mese: (somma + bonus ore) x tariffa;  punti MP x tariffa */
const SP = () => ({tar: num(S.settings.strTariffa), bonus: num(S.settings.strBonus), soglia: num(S.settings.strSoglia), notte: num(S.settings.strNotte)});
function tratti(d){
  const g = inizioFine(d); if (!g) return null;
  const [c, w] = g;
  const p1 = T(d,'pausa1'), f1 = T(d,'fine_pausa1'), p2 = T(d,'pausa2'), f2 = T(d,'fine_pausa2');
  const a = [c], b = [];
  if (p1 && f1) { b.push(p1); a.push(f1); }
  if (p2 && f2) { b.push(p2); a.push(f2); }
  b.push(w);
  return a.map((x, i) => [x, b[i]]);
}
function straordinari(d){
  const tr = tratti(d); if (!tr) return null;
  const P = SP(), N = P.notte, sg = P.soglia;
  const h = t => t ? +t.slice(0,2) + (+t.slice(3,5)) / 60 : 0;
  const seg = [0, 1, 2].map(i => tr[i] ? [h(tr[i][0]), h(tr[i][1])] : [0, 0]);
  const dur = ([a, b]) => b >= a ? b - a : 24 - a + b;
  const nott = ([a, b]) => {
    if (a === b) return 0;
    const x = (b > a && b >= N) ? b - N : (b > a && b < N) ? 0 : (24 - N) + b;
    return a < N ? x : x - (a - N);
  };
  const [X, Y, Z] = seg.map(dur);
  const AA = nott(seg[0]);
  const AB = AA > 0 ? Y : (seg[1][0] < seg[0][1] ? Y : nott(seg[1]));
  const AC = AB > 0 ? Z : (seg[2][0] < seg[1][1] ? Z : nott(seg[2]));
  const tot = X + Y + Z, notte = AA + AB + AC, diurno = tot - notte;
  const dow = new Date(d.data + 'T12:00').getDay();
  const F = !!d.str?.f, Nf = dow === 0;
  let K;
  if (F && Nf) K = tot; else if (Nf) K = tot - sg; else if (F) K = tot * 2;
  else if (diurno >= sg) K = tot - sg >= 0 ? tot - sg + notte : 0;
  else K = tot - sg >= 0 ? tot - sg + notte - (sg - diurno) : 0;
  const L = Nf ? tot : F ? tot * 2 : tot + notte;
  const M = Nf ? tot : tot * 2;
  const ore = dow === 6 ? L : dow === 0 ? M : K;
  return {tot, notte, ore, k: K, l: L, m: M, extra: Nf ? ore : 0, euro: ore * P.tar, giorno: dow === 6 ? 'sabato' : dow === 0 ? 'domenica' : 'feriale'};
}
function straordTot(days, conBonus){
  const P = SP(); let ore = 0, extra = 0, notte = 0;
  days.forEach(d => { const x = straordinari(d); if (x) { ore += x.ore; extra += x.extra; notte += x.notte; }});
  const bonus = conBonus ? P.bonus : 0;
  return {ore, bonus, totOre: ore + bonus, euro: (ore + bonus) * P.tar, extra, euroExtra: extra * P.tar, notte};
}
const fmtD = h => { const neg = h < 0, m = Math.round(Math.abs(h) * 60); return (neg ? '-' : '') + fmtH(m); };
function straordBox(t, titolo, nota){
  return `<div class="brk str"><div class="tot"><span>${titolo}</span><b></b></div>
    <div><span>Ore straordinario</span><b>${fmtD(t.ore)}</b></div>
    ${t.bonus ? `<div><span>Bonus ore</span><b>${fmtD(t.bonus)}</b></div><div><span>Totale ore</span><b>${fmtD(t.totOre)}</b></div>` : ''}
    <div><span>Euro straordinari</span><b>${eur(t.euro)}</b></div>
    ${t.extra ? `<div><span>Punti MP (domeniche)</span><b>${fmtD(t.extra)} · ${eur(t.euroExtra)}</b></div>` : ''}
    ${nota ? `<p class="hint" style="margin:6px 0 8px">${nota}</p>` : ''}</div>`;
}

/* ================= MESSAGGIO ================= */
// Testi esportati: elenco semplice, senza icone, senza location e senza nome; ruolo una sola volta
const ruoli = days => [...new Set(days.map(d => (d.ruolo || '').trim()).filter(Boolean))].join(', ');
const AZ_K = ['entrata_azienda', 'uscita_azienda'];
// Giornata mista set + azienda: nei messaggi e nel CSV della produzione si toglie tutta la parte in azienda,
// cioè le voci con orario tra l'entrata e l'uscita dall'azienda (incluse), qualunque sia l'ordine.
// Gli orari si contano dall'inizio della giornata (call), così funziona anche dopo mezzanotte.
function parteAzienda(d){
  const out = new Set(AZ_K.map(k => 'o:' + k)); if (isAz(d)) return new Set();
  const ord = ordine(d), tE = toMin(d.orari.entrata_azienda?.on ? d.orari.entrata_azienda.t : ''), tU = toMin(d.orari.uscita_azienda?.on ? d.orari.uscita_azienda.t : '');
  if (tE == null && tU == null) return out;
  const tm = k => toMin(voce(d, k).t ?? '');
  const s0 = toMin(T(d, 'call')) ?? ord.filter(k => !out.has(k)).map(tm).find(m => m != null) ?? 0;
  const rel = m => (m - s0 + 1440) % 1440, a = tE != null ? rel(tE) : null, b = tU != null ? rel(tU) : null;
  ord.forEach(k => {
    const m = tm(k); if (m == null) return; const r = rel(m);
    if (a != null && b != null ? (a <= b ? r >= a && r <= b : r >= a || r <= b) : r >= (a ?? b)) out.add(k);
  });
  // la produzione paga fino all'arrivo in azienda (o dalla partenza dall'azienda): quell'orario resta nel messaggio
  const set = ord.filter(k => !out.has(k)).map(tm).filter(m => m != null).map(rel);
  // prima set e poi azienda se l'arrivo in azienda è più vicino alla fine del set che l'uscita all'inizio
  const dopo = a != null ? a - (set.length ? Math.max(...set) : 0) : Infinity, prima = b != null ? 1440 - b : Infinity;
  if (a != null && dopo >= 0 && dopo <= prima) out.delete('o:entrata_azienda');
  else if (b != null) out.delete('o:uscita_azienda');
  return out;
}
function corpoGiornata(d, conTotale){ // righe di orari, ore e spese di una giornata (senza intestazione)
  const L = [];
  // nei messaggi di una produzione gli orari dell'azienda non compaiono
  const az = parteAzienda(d), o = ordine(d).filter(k => !az.has(k)).map(k => voce(d, k)).filter(v => v.t || v.t2 || v.info);
  if (o.length) {
    L.push('Orari');
    o.forEach(x => L.push(`${x.l}: ${x.via ? `partenza ${x.t || '-'}, arrivo ${x.t2 || '-'}` : (x.t || '-')}${x.info ? ` (${x.info})` : ''}`));
  }
  const sp = isAz(d) ? [] : SPESE.filter(s => d.spese[s.k]?.on && (d.spese[s.k].v || d.spese[s.k].fornito));
  if (sp.length) {
    L.push('', 'Spese');
    sp.forEach(s => { const x = d.spese[s.k]; L.push(`${s.l}: ${x.fornito ? `fornit${['cena', 'colazione'].includes(s.k) ? 'a' : 'o'} dalla produzione` : eur(x.v)}${x.nota ? ` (${x.nota})` : ''}`); });
    if (conTotale) L.push(`Totale spese: ${eur(speseTot(d))}`);
  }
  if (d.note) L.push('', `Note: ${d.note}`);
  return L;
}
function messaggio(d){
  const L = [[d.produzione, d.prodotto].filter(Boolean).join(' - ') || 'Giornata di set', cap(fmtDate(d.data))];
  if (d.ruolo) L.push(`Ruolo: ${d.ruolo}`);
  L.push('', ...corpoGiornata(d, true));
  return L.join('\n');
}
function intestazione(days, title){
  const L = [title];
  const r = ruoli(days); if (r) L.push(`Ruolo: ${r}`);
  if (days.length) L.push(lavRange(days));
  return L;
}
function dettaglio(days, title){
  const unico = new Set(days.map(d => d.lavoroId)).size === 1;
  const L = intestazione(days, title);
  days.forEach(d => {
    L.push('', '', cap(fmtDate(d.data)) + (unico ? '' : ` - ${lavName(getLav(d.lavoroId))}`), ...corpoGiornata(d));
  });
  L.push('', ...riepilogo(days, title, true).split('\n').slice(intestazione(days, title).length));
  return L.join('\n');
}
const PLUR = {colazione:'Colazioni', pranzo:'Pranzi', cena:'Cene', taxi:'Taxi / NCC', carburante:'Carburante', parcheggio:'Parcheggi', pedaggi:'Pedaggi', bagaglio:'Bagagli extra', altro:'Altro'};
function totali(days){
  const t = {giorni: days.length, ore: 0, spese: 0, voci: {}};
  days.forEach(d => {
    t.ore += oreLavorate(d) || 0; t.spese += speseTot(d);
    if (!isAz(d)) SPESE.forEach(s => {
      const x = d.spese[s.k]; if (!x?.on) return;
      const v = t.voci[s.k] ||= {n: 0, tot: 0, forniti: 0};
      if (x.fornito) v.forniti++;
      else if (x.v !== '' && x.v != null) { v.n++; v.tot += num(x.v); }
    });
  });
  return t;
}
function speseRighe(t){ // [{l, txt}] una riga per voce, con importi sommati
  return SPESE.filter(s => t.voci[s.k] && (t.voci[s.k].n || t.voci[s.k].forniti)).map(s => {
    const v = t.voci[s.k];
    const parts = [];
    if (v.n) parts.push(`${eur(v.tot)} (${v.n})`);
    if (v.forniti) { const f = ['cena', 'colazione'].includes(s.k); parts.push(`${v.forniti} ${v.forniti === 1 ? (f ? 'fornita' : 'fornito') : (f ? 'fornite' : 'forniti')}`); }
    return {l: PLUR[s.k], txt: parts.join(' + ')};
  });
}
function riepilogo(days, title, senzaGiorni){
  const t = totali(days);
  const unico = new Set(days.map(d => d.lavoroId)).size === 1;
  const L = intestazione(days, title);
  if (!senzaGiorni) L.push('');
  if (!senzaGiorni) days.forEach(d => {
    const parts = [];
    // door to door: partenza, call, wrap, ritorno (senza ripetere orari uguali)
    const g = inizioFine(d), c = T(d,'call'), w = T(d,'wrap');
    if (g && g[0] !== c) parts.push(`partenza ${g[0]}`);
    if (c) parts.push(`call ${c}`);
    if (w) parts.push(`wrap ${w}`);
    if (g && g[1] !== w) parts.push(`ritorno ${g[1]}`);
    SPESE.forEach(s => { const x = d.spese[s.k]; if (x?.on && (x.fornito || x.v)) parts.push(`${s.l.toLowerCase()} ${x.fornito ? `fornit${['cena', 'colazione'].includes(s.k) ? 'a' : 'o'}` : eur(x.v)}`); });
    L.push(`${cap(fmtDate(d.data, {weekday:'short', day:'2-digit', month:'2-digit'}))}${unico ? '' : ' ' + lavName(getLav(d.lavoroId))}: ${parts.join(', ') || '-'}`);
  });
  L.push('', `Totale spese: ${eur(t.spese)}`);
  return L.join('\n');
}

/* ================= TABELLA (CSV) ================= */
// Colonne possibili, nell'ordine; nel foglio e nel CSV compaiono solo quelle con almeno un dato.
// Niente location, ore calcolate o straordinari (come nei messaggi).
function colonne(){
  const h = ['Data', 'Giorno', 'Produzione', 'Prodotto', 'Ruolo'];
  ORARI.forEach(o => { if (o.via) h.push(o.l + ' partenza', o.l + ' arrivo'); else h.push(o.l); if (o.info) h.push(o.l + ' (dettagli)'); });
  h.push('Altri orari');
  SPESE.forEach(s => h.push(s.l + ' €'));
  h.push('Totale spese €', 'Note spese', 'Note');
  return h;
}
const MONEY = () => [...SPESE.map(s => s.l + ' €'), 'Totale spese €'];
function record(d){ // {colonna: valore} con i soli campi compilati
  const r = {}, az = parteAzienda(d);
  const put = (k, v) => { if (v !== '' && v != null) r[k] = v; };
  const [y, m, g] = d.data.split('-');
  put('Data', `${g}/${m}/${y}`); put('Giorno', cap(fmtDate(d.data, {weekday:'long'})));
  put('Produzione', d.produzione); put('Prodotto', d.prodotto); put('Ruolo', d.ruolo);
  ORARI.forEach(o => {
    const x = d.orari[o.k]; if (!x?.on || az.has('o:' + o.k)) return;
    if (o.via) { put(o.l + ' partenza', x.t); put(o.l + ' arrivo', x.t2); } else put(o.l, x.t);
    if (o.info) put(o.l + ' (dettagli)', x.info);
  });
  put('Altri orari', d.custom.filter(c => !az.has('c:' + c.id) && (c.t || c.t2 || c.info)).map(c => `${c.l} ${c.t || ''}${c.via && c.t2 ? '-' + c.t2 : ''}${c.info ? ' ' + c.info : ''}`.trim()).join(' | '));
  if (!isAz(d)) SPESE.forEach(s => { const x = d.spese[s.k]; if (!x?.on) return; if (x.fornito) put(s.l + ' €', 'fornito'); else if (x.v !== '' && x.v != null) put(s.l + ' €', Math.round(num(x.v) * 100) / 100); });
  if (!isAz(d) && SPESE.some(s => d.spese[s.k]?.on && !d.spese[s.k].fornito && d.spese[s.k].v !== '' && d.spese[s.k].v != null)) put('Totale spese €', Math.round(speseTot(d) * 100) / 100);
  if (!isAz(d)) put('Note spese', SPESE.filter(s => d.spese[s.k]?.on && d.spese[s.k].nota).map(s => `${s.l}: ${d.spese[s.k].nota}`).join(' | '));
  put('Note', d.note);
  return r;
}
function csv(days){
  const q = v => { v = String(v ?? ''); return /[";\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
  const recs = days.map(record), money = MONEY();
  const h = colonne().filter(c => recs.some(r => r[c] !== undefined));
  const cell = (c, v) => v === undefined ? '' : (money.includes(c) && typeof v === 'number') ? v.toFixed(2).replace('.', ',') : /^[=+\-@\t\r]/.test(String(v)) ? "'" + v : v;
  const rows = [h, ...recs.map(r => h.map(c => cell(c, r[c])))];
  if (days.length > 1 && h.includes('Totale spese €')) { // riga finale: solo le somme delle spese
    rows.push(h.map(c => c === 'Data' ? 'TOTALE' : money.includes(c) && recs.some(r => typeof r[c] === 'number') ? cell(c, recs.reduce((t, r) => t + (typeof r[c] === 'number' ? r[c] : 0), 0)) : ''));
  }
  return '\ufeff' + rows.map(r => r.map(q).join(';')).join('\r\n');
}
function download(name, text, type){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], {type}));
  a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
}
async function shareFile(name, text, type){ return shareBlob(name, new Blob([text], {type})); }
function gcalUrl(d){
  const g = inizioFine(d), o = orariList(d).map(v => v.t || v.t2).filter(Boolean);
  const first = g ? g[0] : o[0], last = g ? g[1] : o[0];
  const ymd = d.data.replace(/-/g, '');
  let dates;
  if (first) {
    const end = last || first;
    const endDay = toMin(end) < toMin(first) ? addDays(d.data, 1).replace(/-/g, '') : ymd;
    dates = `${ymd}T${first.replace(':', '')}00/${endDay}T${end.replace(':', '')}00`;
  } else dates = `${ymd}/${addDays(d.data, 1).replace(/-/g, '')}`;
  const p = new URLSearchParams({action:'TEMPLATE', text:[d.produzione, d.prodotto].filter(Boolean).join(' - ') || 'Set', dates, details: messaggio(d), location: isAz(d) ? '' : d.loc?.addr || (d.loc?.lat ? `${d.loc.lat},${d.loc.lng}` : '')});
  return 'https://calendar.google.com/calendar/render?' + p.toString();
}

/* ================= EXCEL DEL MESE =================
   Stesso foglio del file degli straordinari (modello in mese-tpl.js: colori, colonne e formule identici).
   L'app scrive solo i dati: nome, mese, bonus, tariffa, orari dalle-alle, F, N (domeniche), ore di permesso, note. */
function xCell(xml, ref, kind, val){
  const re = new RegExp(`<c r="${ref}"([^>]*?)(?:/>|>[\\s\\S]*?</c>)`);
  const m = xml.match(re), sA = m ? (m[1].match(/ s="\d+"/) || [''])[0] : '';
  const xe = v => String(v).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
  const cell = kind === 'n' ? `<c r="${ref}"${sA}><v>${val}</v></c>` : kind === 's' ? `<c r="${ref}"${sA} t="inlineStr"><is><t xml:space="preserve">${xe(val)}</t></is></c>`
    : kind === 'f' ? `<c r="${ref}"${sA}><f>${xe(val)}</f></c>` : `<c r="${ref}"${sA}/>`;
  if (m) return xml.replace(re, () => cell);
  // cella che nel modello non c'è: va inserita nella riga, in ordine di colonna
  const row = ref.match(/\d+$/)[0], cn = c => [...c.match(/^[A-Z]+/)[0]].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0), my = cn(ref);
  const rr = new RegExp(`<row r="${row}"([^>]*?)(?:/>|>([\\s\\S]*?)</row>)`), rm = xml.match(rr);
  if (!rm) return xml;
  const inner = rm[2] || '', cells = [...inner.matchAll(/<c r="([A-Z]+)\d+"/g)];
  const next = cells.find(c => cn(c[1]) > my);
  const ni = next ? inner.slice(0, next.index) + cell + inner.slice(next.index) : inner + cell;
  return xml.replace(rr, () => `<row r="${row}"${rm[1]}>${ni}</row>`);
}
const ferieOre = d => { const m = d.ferie ? span(d.ferieT?.t, d.ferieT?.t2) : null; return m ? Math.round(m / 60 * 100) / 100 : 0; };
const oreTxt = o => `${String(o).replace('.', ',')} ${o === 1 ? 'ORA' : 'ORE'}`;
const permOre = d => { const m = span(d.perm?.t, d.perm?.t2); return m ? Math.round(m / 60 * 100) / 100 : 0; };
function excelMese(ym){
  const [Y, Mo] = ym.split('-').map(Number), nd = new Date(Y, Mo, 0).getDate(), P = SP();
  const serial = (Date.UTC(Y, Mo - 1, 1) - Date.UTC(1899, 11, 30)) / 864e5;
  let x = TPL_MESE['xl/worksheets/sheet1.xml'];
  x = xCell(x, 'A2', 's', S.settings.nome || '');
  x = xCell(x, 'Q2', 'n', serial);
  x = xCell(x, 'H2', 'n', P.bonus);
  x = xCell(x, 'E2', 'f', `(I2)*${P.tar}`);
  x = xCell(x, 'G2', 'f', `SUM(O2)*${P.tar}`);
  const C = ['C', 'D', 'E', 'F', 'G', 'H'];
  for (let g = 1; g <= 31; g++) {
    const r = 5 + g, iso = `${ym}-${String(g).padStart(2, '0')}`, ok = g <= nd;
    const ds = ok ? S.days.filter(d => d.data === iso).sort(byDate) : [], d = ds[0];
    const tr = d ? (tratti(d) || []) : [];
    C.forEach((c, k) => { const v = tr[k >> 1]?.[k & 1]; x = xCell(x, c + r, v ? 'n' : '', v ? toMin(v) / 1440 : ''); });
    x = xCell(x, 'I' + r, ds.some(z => z.str?.f) ? 's' : '', 'x');
    x = xCell(x, 'J' + r, ok && new Date(Y, Mo - 1, g).getDay() === 0 ? 's' : '', 'x');
    x = xCell(x, 'O' + r, 'f', `IF(J${r}="x",N${r},"")`);
    const po = ds.reduce((t, z) => t + permOre(z), 0);
    x = xCell(x, 'P' + r, po ? 'n' : '', po);
    const note = [];
    ds.forEach(z => {
      if (z.ferie) { const f = ferieOre(z); note.push(f ? `FERIE ${oreTxt(f)} (${z.ferieT.t}-${z.ferieT.t2})` : 'FERIE'); }
      const o = permOre(z); if (o) note.push(`PERMESSO ${z.perm.c104 ? '104 ' : ''}${oreTxt(o)} (${z.perm.t}-${z.perm.t2})`);
      const pr = z.lavoroId === 'azienda' || getLav(z.lavoroId)?.azienda ? '' : [z.produzione, z.prodotto].filter(Boolean).join(' - '); if (pr && !note.includes(pr)) note.push(pr);
    });
    x = xCell(x, 'Q' + r, note.length ? 's' : '', note.join(' · '));
  }
  const files = Object.entries({...TPL_MESE, 'xl/worksheets/sheet1.xml': x});
  return makeXlsx.zip(files);
}
// Prima di esportare: nome e cognome (scritti nel foglio e nel nome del file)
function excelSheet(ym){
  const mese = cap(monthLabel(ym));
  const bg = sheet(`<h3>Excel · ${esc(mese)}</h3>
    <div class="fld"><label>Nome e cognome</label><input class="line" id="xn" value="${esc(S.settings.nome || '')}" placeholder="Nome e cognome" autocomplete="name" maxlength="80"></div>
    <p class="hint" style="padding:0 8px" id="xf"></p>
    <div class="row"><button class="btn ghost" data-close>Annulla</button><button class="btn pri" id="xg">${ic('dl')} Esporta Excel</button></div>`);
  const inp = $('#xn', bg), fn = () => `${inp.value.trim().replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()} ${mese}.xlsx`.trim();
  const upd = () => { $('#xf', bg).textContent = 'File: ' + fn(); }; upd(); inp.oninput = upd;
  setTimeout(() => { inp.focus(); inp.select(); }, 50);
  const go = () => {
    const nome = inp.value.trim(); if (!nome) { toast('Scrivi nome e cognome'); inp.focus(); return; }
    if (nome !== S.settings.nome) { S.settings.nome = nome; S.settings.updated = Date.now(); saveNow(); }
    bg.remove(); shareBlob(fn(), excelMese(ym));
  };
  $('#xg', bg).onclick = go; inp.onkeydown = e => e.key === 'Enter' && go();
}
async function shareBlob(name, blob){
  // Condivisione solo su telefono/tablet: su computer (Safari per Mac apre il menu Condividi senza salvare) si scarica il file.
  const mobile = matchMedia('(pointer: coarse)').matches;
  try { const f = new File([blob], name, {type: blob.type}); if (mobile && navigator.canShare?.({files: [f]})) { await navigator.share({files: [f], title: name}); return; } }
  catch(e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
}

/* ================= ROUTER ================= */
let cur = null; // giornata aperta
let lavYm = ''; // mese scelto nella tendina dei lavori: all'apertura dell'app è sempre il mese corrente
let curLav = null; // lavoro aperto
function route(){
  const h = location.hash;
  const m = h.match(/^#\/g\/(.+)$/), ml = h.match(/^#\/l\/(.+)$/);
  curLav = null;
  if (m) { cur = getDay(m[1]); if (!cur) { backTo('#/'); return; } renderEdit(); }
  else if (ml) { cur = null; curLav = getLav(ml[1]); if (!curLav) { backTo('#/'); return; } renderLavoro(); }
  else if (h === '#/impostazioni') { cur = null; renderSettings(); }
  else { cur = null; renderList(); }
  window.scrollTo(0, 0);
  const a = $('#app'); a.classList.remove('enter'); void a.offsetWidth; a.classList.add('enter'); clearTimeout(route.t); route.t = setTimeout(() => a.classList.remove('enter'), 700);
}
// Pila di navigazione: "indietro" torna alla schermata precedente senza accumulare pagine
const nh = h => (h === '#/' || h === '#') ? '' : h;
const stack = [nh(location.hash)];
let replacing = false;
window.addEventListener('hashchange', () => {
  const h = nh(location.hash);
  if (replacing) stack[stack.length - 1] = h;
  else if (stack.at(-2) === h) stack.pop();
  else stack.push(h);
  replacing = false; route();
});
const go = h => { if (nh(location.hash) === nh(h)) route(); else location.hash = h; };
function backTo(h){
  if (stack.at(-2) === nh(h)) history.back();
  else if (nh(location.hash) === nh(h)) route();
  else { replacing = true; location.replace(h || '#/'); }
}

/* ================= LISTA ================= */
function monthDays(){
  return S.days.filter(d => S.month === 'all' || d.data.startsWith(S.month)).sort((a, b) => b.data.localeCompare(a.data) || b.updated - a.updated);
}
function renderList(){
  $('#hdr').innerHTML = `<h1 class="brand"><span class="mk">${CIAK}</span>Wrap <small>Time</small></h1>
    <span class="hb"><button class="ib" data-a="search" aria-label="Cerca">${ic('search')}</button>${cloudBtn()}<button class="ib" data-a="settings" aria-label="Impostazioni">${ic('gear')}</button></span>`;
  const tabs = `<div class="tabs"><button class="tab ${S.tab === 'lavori' ? 'on' : ''}" data-a="tab" data-t="lavori">Lavori</button><button class="tab ${S.tab === 'mese' ? 'on' : ''}" data-a="tab" data-t="mese">Per mese</button></div>`;
  $('#bar').innerHTML = `<button class="fab" data-a="new" aria-label="Nuova giornata">${ic('plus')}</button>`;
  if (S.tab === 'lavori') { $('#app').innerHTML = tabs + lavoriList(); return; }
  const days = monthDays();
  const stT = straordTot(days, S.month !== 'all');
  const perm = days.reduce((s, d) => s + (span(d.perm?.t, d.perm?.t2) || 0), 0);
  const ferieG = days.filter(d => d.ferie && !ferieOre(d)).length, ferieM = days.reduce((s, d) => s + (d.ferie ? span(d.ferieT?.t, d.ferieT?.t2) || 0 : 0), 0);
  const ferieTxt = [ferieG ? `${ferieG} gg` : '', ferieM ? fmtH(ferieM) : ''].filter(Boolean).join(' + ');
  const pf = [perm ? `<small>P</small> ${esc(fmtH(perm))}` : '', ferieTxt ? `<small>F</small> ${esc(ferieTxt)}` : ''].filter(Boolean);
  const tiles = [[esc(days.length - ferieG), 'Giornate'], [esc(fmtD(stT.totOre)), 'Straordinari'], [pf.length ? pf.join('<br>') : '0', 'Perm. e ferie', pf.length > 1],
    ...(stT.extra ? [[esc(eur(stT.euroExtra)), 'Punti MP']] : [])];
  const label = S.month === 'all' ? 'tutte le giornate' : monthLabel(S.month);
  $('#app').innerHTML = tabs + `
    <div class="month">
      <button class="ib" data-a="prevm" aria-label="Mese precedente">${ic('left')}</button>
      <h2>${esc(label)}</h2>
      <button class="ib" data-a="nextm" aria-label="Mese successivo">${ic('right')}</button>
    </div>
    <div class="sumcard multi" style="grid-template-columns:repeat(${tiles.length},1fr)">
      ${tiles.map(([v, l, due]) => `<div><b class="${due ? 'due' : ''}">${v}</b><span>${esc(l)}</span></div>`).join('')}
    </div>
    ${days.length ? straordBox(stT, 'Straordinari del mese (solo app)', S.month === 'all' ? 'Scegli un mese per vedere il bonus ore.' : '') : ''}
    <div class="acts" style="margin-top:12px">
      <button class="btn sm ghost" data-a="sharemonth" ${days.length ? '' : 'disabled'}>${ic('chat')} Messaggio</button>
      <button class="btn sm ghost" data-a="xlsmonth" ${days.length && S.month !== 'all' ? '' : 'disabled'}>${ic('sheet')} Excel</button>
      <button class="btn sm ghost" data-a="csvmonth" ${days.length ? '' : 'disabled'}>${ic('dl')} CSV</button>
      <button class="btn sm ghost" data-a="allmonths">${S.month === 'all' ? 'Mese corrente' : 'Mostra tutte'}</button>
    </div>
    ${days.length ? days.map((d, k) => card(d, false, k)).join('') : `<div class="empty-st">${ic('alarm')}<div>Nessuna giornata in questo periodo.<br>Tocca <b>+</b> per aggiungerne una.</div></div>`}`;
}
function lavCard(l, k = 0){
  const days = lavDays(l.id), t = totali(days);
  const st = [`${t.giorni} ${t.giorni === 1 ? 'giornata' : 'giornate'}`];
  if (t.ore) st.push(fmtH(t.ore));
  return `<button class="card lc ${l.archiviato ? 'arch' : ''}" data-a="openl" data-id="${esc(l.id)}" style="--i:${k}">
    <span class="av">${l.azienda ? ic('home') : ic('clap')}</span>
    <span class="lm">
      <span class="p">${esc(l.produzione || 'Senza produzione')}</span>
      ${l.prodotto ? `<span class="q">${esc(l.prodotto)}</span>` : ''}
      <span class="r">${esc(lavRange(days))}${days.at(-1)?.ruolo ? ' · ' + esc(days.at(-1).ruolo) : ''}</span>
      <span class="st">${st.map(esc).join('<i></i>')}</span>
    </span>
  </button>`;
}
function lavSort(a, b){ const x = lavDays(a.id).at(-1)?.data || '', y = lavDays(b.id).at(-1)?.data || ''; return y.localeCompare(x) || b.created - a.created; }
function lavoriList(){
  if (!S.lavori.length) return `<div class="empty-st hero">${CIAK}<h2>Pronti a girare</h2><div>Nessun lavoro ancora.<br>Tocca <b>+</b> per creare la prima giornata:<br>ti chiederò produzione e prodotto.</div>${cloudOn() ? '' : `<button class="btn sm ghost cbtn" data-a="cloudon">${ic('cloud')} Salva su Google Drive</button>`}</div>`;
  // mesi in cui ogni lavoro ha almeno una giornata (un lavoro a cavallo di due mesi compare in tutti e due)
  const mesi = new Map(S.lavori.map(l => [l.id, new Set()]));
  S.days.forEach(d => mesi.get(d.lavoroId)?.add(d.data.slice(0, 7)));
  S.lavori.forEach(l => { const m = mesi.get(l.id); if (!m.size) { const c = new Date(l.created || Date.now()); m.add(`${c.getFullYear()}-${String(c.getMonth() + 1).padStart(2, '0')}`); } });
  const nel = p => S.lavori.filter(l => [...mesi.get(l.id)].some(m => m.startsWith(p)));
  const ora = meseOra(), anni = new Set([ora.slice(0, 4)]);
  mesi.forEach(m => m.forEach(x => anni.add(x.slice(0, 4))));
  const sel = /^\d{4}(-\d{2})?$/.test(lavYm) && anni.has(lavYm.slice(0, 4)) ? lavYm : ora;
  const opts = [...anni].sort().reverse().map(y => {
    const ms = Array.from({length: 12}, (_, i) => `${y}-${String(12 - i).padStart(2, '0')}`).filter(m => m <= ora || nel(m).length);
    return `<optgroup label="${esc(y)}"><option value="${esc(y)}" ${sel === y ? 'selected' : ''}>Tutto il ${esc(y)}</option>${ms.map(m => `<option value="${esc(m)}" ${sel === m ? 'selected' : ''}>${esc(cap(monthLabel(m)))}</option>`).join('')}</optgroup>`;
  }).join('');
  const list = nel(sel).sort(lavSort);
  return `<div class="box msel">${ic('cal', 'ic')}<select id="lavsel" aria-label="Mese">${opts}</select>${ic('down2', 'ic')}</div>
    ${list.map((l, k) => lavCard(l, k)).join('') || `<p class="hint">Nessun lavoro in ${esc(sel.length === 4 ? sel : monthLabel(sel))}.${sel === ora ? ' Tocca <b>+</b> per iniziare.' : ''}</p>`}`;
}
function renderLavoro(){
  const l = curLav, days = lavDays(l.id), t = totali(days);
  $('#hdr').innerHTML = `<button class="ib" data-a="home" aria-label="Indietro">${ic('back')}</button>
    <h1>${esc(l.produzione || 'Lavoro')}</h1>
    <span class="hb">${cloudBtn()}<button class="ib" data-a="lavmore" aria-label="Altre azioni">${ic('dots')}</button></span>`;
  const righe = speseRighe(t);
  $('#app').innerHTML = `
    <div class="ltitle"><h2>${esc(l.produzione || 'Senza produzione')}</h2><div>${esc(l.prodotto || '')}${l.prodotto ? ' · ' : ''}${esc(lavRange(days))}${l.archiviato ? ' · archiviato' : ''}</div></div>
    ${l.azienda ? `<div class="sumcard two">
      <div><b>${t.giorni}</b><span>Giornate</span></div>
      <div><b>${fmtH(days.reduce((a, z) => a + (span(z.perm?.t, z.perm?.t2) || 0), 0))}</b><span>Permessi</span></div>
    </div>` : `<div class="sumcard two">
      <div><b>${t.giorni}</b><span>Giornate</span></div>
      <div><b>${fmtD(straordTot(days, false).ore)}</b><span>Straordinari</span></div>
    </div>`}
    ${righe.length && !l.azienda ? `<div class="brk">${righe.map(r => `<div><span>${esc(r.l)}</span><b>${esc(r.txt)}</b></div>`).join('')}<div class="tot"><span>Totale spese</span><b>${eur(t.spese)}</b></div></div>` : ''}
    ${days.length ? straordBox(straordTot(days, false), 'Straordinari (solo app)') : ''}
    <div class="acts" style="margin-top:12px">
      <button class="btn sm ghost" data-a="sharelav" ${days.length ? '' : 'disabled'}>${ic('chat')} Messaggio</button>
      <button class="btn sm ghost" data-a="csvlav" ${days.length ? '' : 'disabled'}>${ic('dl')} CSV</button>
    </div>
    ${days.length ? [...days].reverse().map((d, k) => card(d, true, k)).join('') : `<div class="empty-st">${ic('alarm')}<div>Nessuna giornata in questo lavoro.<br>Tocca <b>+</b> per aggiungerne una.</div></div>`}`;
  $('#bar').innerHTML = `<button class="fab" data-a="newin" aria-label="Nuova giornata">${ic('plus')}</button>`;
}
function card(d, inLav, k = 0){
  const ol = oreLavorate(d), sp = speseTot(d), g = inizioFine(d), c = T(d,'call'), w = T(d,'wrap');
  const dt = new Date(d.data + 'T12:00');
  const wd = dt.toLocaleDateString('it-IT', {weekday:'short'}).replace('.', ''), mo = dt.toLocaleDateString('it-IT', {month:'short'}).replace('.', '');
  // linea del tempo door to door: partenza → ritorno, sotto call e wrap
  const pz = [['pausa1', 'fine_pausa1'], ['pausa2', 'fine_pausa2']].map(([x, y]) => T(d, x) && `Pausa <b>${esc(T(d, x))}${T(d, y) ? '-' + esc(T(d, y)) : ''}</b>`);
  const cw = [d.ferie && '<b>Ferie</b>', c && `Call <b>${esc(c)}</b>`, ...pz, w && `Wrap <b>${esc(w)}</b>`, permOre(d) && `Permesso${d.perm.c104 ? ' 104' : ''} <b>${esc(d.perm.t)}-${esc(d.perm.t2)}</b>`].filter(Boolean).join('<i></i>');
  const line = g ? `<span class="tl2"><b>${esc(g[0])}</b><span class="ln"></span><b>${esc(g[1])}</b>${ol != null ? `<em>${fmtH(ol)}</em>` : ''}</span>`
    : (c || w || d.ferie ? '' : '<span class="no">Nessun orario</span>');
  const top = inLav ? (d.ruolo ? esc(d.ruolo) : '') : `${esc(d.produzione || 'Senza produzione')}${d.prodotto ? ` <small>· ${esc(d.prodotto)}</small>` : ''}`;
  return `<button class="card dc ${dt.getDay() === 0 || d.str?.f ? 'fest' : ''}" data-a="open" data-id="${esc(d.id)}" style="--i:${k}">
    <span class="dt"><small>${esc(wd)}</small><b>${dt.getDate() || ''}</b><small>${esc(mo)}</small></span>
    <span class="dm">
      ${top ? `<span class="p">${top}</span>` : ''}
      ${line}
      ${cw ? `<span class="cw">${cw}</span>` : ''}
      ${d.loc?.addr ? `<span class="l">${ic('pin')}${esc(d.loc.addr)}</span>` : ''}
    </span>
  </button>`;
}

/* ================= EDITOR ================= */
function datalist(id, field){
  const vals = [...new Set(S.days.map(d => field(d)).filter(Boolean))].slice(0, 40);
  return `<datalist id="${id}">${vals.map(v => `<option value="${esc(v)}">`).join('')}</datalist>`;
}
function timeBox(path, val, placeholder = 'Orario', tag = ''){
  return `<div class="box">${ic('alarm','ic')}${tag ? `<span class="tl">${tag}</span>` : ''}
    <input type="time" data-f="${esc(path)}" value="${esc(val)}" class="${val ? '' : 'empty'}" aria-label="${esc(placeholder)}">
    ${val ? `<button class="x" data-a="cleart" data-f="${esc(path)}" aria-label="Cancella">${ic('xc')}</button>` : `<button class="mini" data-a="now" data-f="${esc(path)}">Adesso</button>`}
  </div>`;
}
function renderEdit(){
  const d = cur, az = isAz(d);
  $('#hdr').innerHTML = `<button class="ib" data-a="back" aria-label="Indietro">${ic('back')}</button>
    <h1>${esc(cap(fmtDate(d.data, {weekday:'short', day:'numeric', month:'long'})) || 'Giornata')}</h1>
    <button class="ib" data-a="more" aria-label="Altre azioni">${ic('dots')}</button>`;
  const allOrari = ORARI.map(o => `<button class="chip ${d.orari[o.k]?.on ? 'on' : ''}" data-a="togo" data-k="${esc(o.k)}">${d.orari[o.k]?.on ? ic('check') : ''}${esc(o.l)}</button>`).join('');
  const allSpese = SPESE.map(s => `<button class="chip ${d.spese[s.k]?.on ? 'on' : ''}" data-a="togs" data-k="${esc(s.k)}">${d.spese[s.k]?.on ? ic('check') : ''}${esc(s.l)}</button>`).join('');
  const ord = ordine(d);
  const orariHtml = ord.map((k, i) => {
    const v = voce(d, k);
    return `<div class="rowlbl" data-row="${esc(k)}"><span>${esc(v.l)}</span><span class="rb">
        <button class="mv" data-a="mv" data-k="${esc(k)}" data-dir="-1" ${i ? '' : 'disabled'} aria-label="Sposta su">${ic('up2')}</button>
        <button class="mv" data-a="mv" data-k="${esc(k)}" data-dir="1" ${i < ord.length - 1 ? '' : 'disabled'} aria-label="Sposta giù">${ic('down2')}</button>
        <button class="del" data-a="${v.custom ? 'delc' : 'togo'}" data-k="${esc(k.slice(2))}">Rimuovi</button></span></div>
      ${v.via ? timeBox(v.path + '.t', v.t, v.l + ' partenza', 'Partenza') + timeBox(v.path + '.t2', v.t2 || '', v.l + ' arrivo', 'Arrivo') : timeBox(v.path + '.t', v.t, v.l)}
      ${v.ph ? `<div class="box info"><input data-f="${v.path}.info" value="${esc(v.info || '')}" placeholder="${esc(v.ph)}"></div>` : ''}`;
  }).join('') + `<div class="acts" style="margin-top:12px">${ord.length > 1 ? `<button class="btn sm ghost" data-a="sortt">${ic('sort')} Ordina per orario</button>` : ''}${az
    ? `<button class="btn sm ghost" data-a="mixset">${ic('film')} Anche sul set</button>`
    : `<button class="btn sm ghost" data-a="mixaz">${ic('home')} Anche in azienda</button>`}</div>`;
  const speseHtml = SPESE.filter(s => d.spese[s.k]?.on).map(s => {
    const x = d.spese[s.k];
    return `<div class="rowlbl"><span>${esc(s.l)}</span><button class="del" data-a="togs" data-k="${esc(s.k)}">Rimuovi</button></div>
      <div class="box money ${x.fornito ? 'dis' : ''}">${ic('eur','ic')}
        <input type="number" inputmode="decimal" step="0.01" min="0" data-f="spese.${s.k}.v" value="${esc(x.v)}" placeholder="0,00" ${x.fornito ? 'disabled' : ''}>
        ${s.meal ? `<label class="sw"><input type="checkbox" data-f="spese.${s.k}.fornito" ${x.fornito ? 'checked' : ''}>Fornito</label>` : ''}
      </div>
      <div class="box info"><input data-f="spese.${s.k}.nota" value="${esc(x.nota || '')}" placeholder="Nota (es. ristorante, scontrino n°…)"></div>`;
  }).join('');

  $('#app').innerHTML = `
    <div class="lbl"><span>Lavoro · produzione / prodotto</span><span class="req">*</span></div>
    <button class="box lavbox" data-a="chlav">${ic('film','ic')}
      <div style="flex:1;min-width:0"><b>${esc(d.produzione || 'Scegli il lavoro')}</b><span class="sub">${esc(d.prodotto || '')}${d.prodotto ? ' · ' : ''}${esc(lavRange(lavDays(d.lavoroId)))}</span></div>
      <span class="mini">Cambia</span>
    </button>
    ${az ? '' : `<div class="lbl">Location</div>
    <div class="box loc">
      <div style="flex:1;min-width:0">
        <textarea data-f="loc.addr" rows="2" placeholder="Indirizzo del set">${esc(d.loc?.addr)}</textarea>
        ${d.loc?.lat ? `<span class="sub">${esc(d.loc.lat)}, ${esc(d.loc.lng)}</span>` : ''}
      </div>
      ${d.loc?.addr || d.loc?.lat ? `<button class="x" data-a="clearloc" aria-label="Cancella location">${ic('xc')}</button>` : ''}
    </div>
    <div class="box locbtns">
      <button class="ib" data-a="gps" aria-label="Usa la mia posizione">${ic('target')}</button>
      <button class="ib" data-a="maps" aria-label="Apri in Google Maps">${ic('pin')}</button>
      <span class="ph">Posizione</span>
    </div>`}
    <div class="lbl">Data</div>
    <div class="box">${ic('cal','ic')}<input type="date" data-f="data" value="${esc(d.data)}"></div>

    <div class="lbl">Orari</div>
    <details class="pick" ${ORARI.some(o => d.orari[o.k]?.on) ? '' : 'open'}>
      <summary>${ic('plus')} Scegli le voci della giornata</summary>
      <div class="chips">${allOrari}<button class="chip add" data-a="addc">${ic('plus')} Voce personalizzata</button></div>
    </details>
    ${orariHtml}

    ${az ? '' : `<div class="lbl">Ruolo</div>
    <input class="line" data-f="ruolo" value="${esc(d.ruolo)}" list="dl-ruolo" autocomplete="off">

    <div class="lbl">Spese giornaliere</div>
    <details class="pick">
      <summary>${ic('plus')} Scegli le voci di spesa</summary>
      <div class="chips">${allSpese}</div>
    </details>
    ${speseHtml}`}

    <div class="lbl">Note</div>
    <div class="box"><textarea data-f="note" rows="2" placeholder="Es. cambio location, straordinari, trasferta…" style="resize:vertical;padding:14px 0">${esc(d.note)}</textarea></div>

    ${az ? `<div class="lbl"><span>Ferie e permessi</span><span style="font-size:12px">solo app ed Excel</span></div>
    <div class="flags">
      <label><input type="checkbox" data-f="ferie" ${d.ferie ? 'checked' : ''}> Ferie</label>
      <label><input type="checkbox" data-f="str.f" ${d.str?.f ? 'checked' : ''}> F · Festivo</label>
    </div>
    ${d.ferie ? `<div class="rowlbl"><span>Ferie${ferieOre(d) ? ` · ${String(ferieOre(d)).replace('.', ',')} h` : ' · giornata intera o scegli l\'orario'}</span></div>
    ${timeBox('ferieT.t', d.ferieT?.t || '', 'Ferie dalle', 'Dalle')}${timeBox('ferieT.t2', d.ferieT?.t2 || '', 'Ferie alle', 'Alle')}` : ''}
    <div class="rowlbl"><span>Permesso${permOre(d) ? ` · ${String(permOre(d)).replace('.', ',')} h` : ''}</span></div>
    ${timeBox('perm.t', d.perm?.t || '', 'Permesso dalle', 'Dalle')}${timeBox('perm.t2', d.perm?.t2 || '', 'Permesso alle', 'Alle')}
    <div class="flags" style="margin-top:8px"><label><input type="checkbox" data-f="perm.c104" ${d.perm?.c104 ? 'checked' : ''}> Permesso 104</label></div>`
    : `<div class="lbl"><span>Giorno festivo</span><span style="font-size:12px">solo app ed Excel</span></div>
    <div class="flags"><label><input type="checkbox" data-f="str.f" ${d.str?.f ? 'checked' : ''}> F · Festivo</label></div>`}
    <div id="strbox" style="margin-top:8px"></div>

    <div class="calc" id="calc"></div>

    <div class="lbl">Anteprima messaggio</div>
    <pre class="prev" id="prev"></pre>
    ${datalist('dl-ruolo', x => x.ruolo)}`;
  $('#bar').innerHTML = `<div class="bar"><div class="in">
    <button class="btn" data-a="share">${ic('share')} Invia</button>
    <button class="btn" data-a="gcal">${ic('cal')} Calendar</button>
    <button class="btn pri" data-a="done">${ic('check')} Fatto</button>
  </div></div>`;
  refreshCalc();
}
function refreshCalc(){
  if (!cur) return;
  const ol = oreLavorate(cur), gt = giornataTot(cur), p = pause(cur);
  $('#calc').innerHTML = isAz(cur) ? `
    <div class="stat"><b>${fmtH(ol)}</b><span>Durata lavoro</span></div>
    <div class="stat"><b>${p ? fmtH(p) : '—'}</b><span>Pause</span></div>` : `
    <div class="stat"><b>${fmtH(ol)}</b><span>Ore lavorate</span></div>
    <div class="stat"><b>${p ? fmtH(p) : '—'}</b><span>Pause</span></div>
    <div class="stat"><b>${fmtH(gt)}</b><span>Hotel → hotel</span></div>
    <div class="stat"><b>${eur(speseTot(cur))}</b><span>Spese giornata</span></div>`;
  const x = straordinari(cur);
  $('#strbox').innerHTML = x ? straordBox({...straordTot([cur], false)}, `Straordinari · ${x.giorno}${x.notte ? ` · ${fmtD(x.notte)} notturne` : ''}`)
    : '<p class="hint" style="margin-top:8px">Inserisci call time e wrap time per calcolare gli straordinari.</p>';
  $('#prev').textContent = messaggio(cur);
}
function setPath(obj, path, val){
  const ks = path.split('.'); let o = obj;
  for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]] ??= {};
  o[ks.at(-1)] = val;
}
function touch(){ cur.updated = Date.now(); save(); }

document.addEventListener('input', e => {
  const t = e.target, f = t.dataset.f; if (!f) return;
  const v = t.type === 'checkbox' ? t.checked : t.value;
  if (f.startsWith('set.')) { S.settings[f.slice(4)] = v; S.settings.updated = Date.now(); save(); return; }
  if (!cur) return;
  if (f === 'data' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) { t.value = cur.data; return; }
  setPath(cur, f, v);
  if (f === 'loc.addr') { cur.loc.lat = null; cur.loc.lng = null; t.parentElement.querySelector('.sub')?.remove(); }
  touch();
  if (t.type === 'checkbox') { renderEditKeep(); return; }
  if (t.type === 'time') timeBtn(t);
  if (t.type === 'time' && /^orari\.(entrata|uscita)_azienda\.t$/.test(f)) {
    const k = 'o:' + f.split('.')[1], d = cur;
    const fai = () => { if (cur === d && mettiAlPosto(d, k)) { save(); renderEditKeep(); } };
    if (matchMedia('(pointer: coarse)').matches) { if (mettiAlPosto(d, k)) { save(); renderEditKeep(); return; } }
    else t.onblur = () => { t.onblur = null; setTimeout(fai, 200); }; // sul computer: quando hai finito di scrivere
  }
  if (f === 'data') $('#hdr h1').textContent = cap(fmtDate(cur.data, {weekday:'short', day:'numeric', month:'long'}));
  refreshCalc();
});
function timeBtn(inp){ // aggiorna "Adesso" / "✕" senza ridisegnare (così il campo non perde il focus)
  const v = inp.value; inp.classList.toggle('empty', !v);
  inp.parentElement.querySelector('.x,.mini')?.remove();
  inp.insertAdjacentHTML('afterend', v
    ? `<button class="x" data-a="cleart" data-f="${esc(inp.dataset.f)}" aria-label="Cancella">${ic('xc')}</button>`
    : `<button class="mini" data-a="now" data-f="${esc(inp.dataset.f)}">Adesso</button>`);
}
function renderEditKeep(){ const y = window.scrollY; const open = [...document.querySelectorAll('details.pick')].map(x => x.open); renderEdit(); document.querySelectorAll('details.pick').forEach((x, i) => x.open = open[i]); window.scrollTo(0, y); }

/* ================= AZIONI ================= */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a;
  const d = cur;
  switch (a) {
    case 'settings': go('#/impostazioni'); break;
    case 'back': if (cur) leaveEditor(); else backTo('#/'); break;
    case 'home': backTo('#/'); break;
    case 'tab': S.tab = b.dataset.t; save(); renderList(); break;
    case 'new': pickLavoro(l => newDayIn(l.id), null, 'In quale lavoro?'); break;
    case 'newin': newDayIn(curLav.id); break;
    case 'open': go('#/g/' + b.dataset.id); break;
    case 'openl': go('#/l/' + b.dataset.id); break;
    case 'search': cerca(); break;
    case 'sharelav': exportSheet(lavDays(curLav.id), lavName(curLav), slug(lavName(curLav))); break;
    case 'csvlav': shareFile(`orari-${slug(lavName(curLav))}.csv`, csv(lavDays(curLav.id)), 'text/csv'); break;
    case 'lavmore': lavMore(curLav); break;
    case 'chlav': pickLavoro(l => { applyLav(d, l); touch(); renderEditKeep(); }, d.lavoroId, 'Sposta la giornata nel lavoro…'); break;
    case 'prevm': case 'nextm': {
      const base = S.month === 'all' ? today().slice(0,7) : S.month;
      const dt = new Date(base + '-15T12:00'); dt.setMonth(dt.getMonth() + (a === 'prevm' ? -1 : 1));
      S.month = `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}`; save(); renderList(); break;
    }
    case 'allmonths': S.month = S.month === 'all' ? today().slice(0,7) : 'all'; save(); renderList(); break;
    case 'sharemonth': exportSheet(monthDays().reverse(), S.month === 'all' ? 'Tutte le giornate' : cap(monthLabel(S.month)), S.month === 'all' ? 'tutte' : S.month); break;
    case 'xlsmonth': if (S.month !== 'all') excelSheet(S.month); break;
    case 'csvmonth': shareFile(`orari-${S.month === 'all' ? 'tutti' : S.month}.csv`, csv(monthDays().reverse()), 'text/csv'); break;

    // editor
    case 'togo': {
      const k = b.dataset.k; d.orari[k] ??= {on:false, t:''}; d.orari[k].on = !d.orari[k].on; touch(); renderEditKeep(); break;
    }
    case 'togs': {
      const k = b.dataset.k; d.spese[k] ??= {on:false, v:'', nota:'', fornito:false}; d.spese[k].on = !d.spese[k].on; touch(); renderEditKeep(); break;
    }
    case 'addc': {
      const bg = sheet(`<h3>Nuova voce orario</h3><div class="row"><input class="line" placeholder="Es. Arrivo stazione, Trucco, Bus…" maxlength="40"></div>
        <label class="chk" style="padding:0 8px"><input type="checkbox" id="cvia"> Viaggio: orario di partenza e di arrivo</label>
        <div class="row" style="margin-top:8px"><button class="btn ghost" data-close>Annulla</button><button class="btn pri" data-ok>Aggiungi</button></div>`);
      const inp = $('input.line', bg); setTimeout(() => inp.focus(), 50);
      const ok = () => { const l = inp.value.trim(); if (!l) return; bg.remove(); d.custom.push({id: uid(), l, t:'', t2:'', info:'', via: $('#cvia', bg).checked}); touch(); renderEditKeep(); };
      $('[data-ok]', bg).onclick = ok; inp.onkeydown = e => e.key === 'Enter' && ok();
      break;
    }
    case 'delc': d.custom = d.custom.filter(c => c.id !== b.dataset.k); touch(); renderEditKeep(); break;
    case 'mv': {
      const ord = ordine(d), k = b.dataset.k, i = ord.indexOf(k), j = i + (+b.dataset.dir);
      if (j < 0 || j >= ord.length) break;
      const before = document.querySelector(`[data-row="${CSS.escape(k)}"]`).getBoundingClientRect().top;
      [ord[i], ord[j]] = [ord[j], ord[i]]; d.ordine = ord; touch(); renderEditKeep();
      const row = document.querySelector(`[data-row="${CSS.escape(k)}"]`); window.scrollBy(0, row.getBoundingClientRect().top - before);
      break;
    }
    case 'mixaz': ['entrata_azienda', 'uscita_azienda'].forEach(k => { d.orari[k] ??= {on:false, t:''}; d.orari[k].on = true; }); touch(); renderEditKeep(); toast('Aggiunti arrivo e uscita dall\'azienda: si mettono in ordine da soli'); break;
    case 'mixset': pickLavoro(l => { applyLav(d, l); ['entrata_azienda', 'uscita_azienda'].forEach(k => { d.orari[k] ??= {on:false, t:''}; d.orari[k].on = true; }); touch(); renderEditKeep(); toast('Giornata spostata sulla produzione, con arrivo e uscita dall\'azienda'); }, d.lavoroId, 'Su quale produzione?', 'azienda'); break;
    case 'sortt': ordinaPerOrario(d); touch(); renderEditKeep(); toast('Orari messi in ordine'); break;
    case 'now': setPath(d, b.dataset.f, nowHM()); touch(); renderEditKeep(); break;
    case 'cleart': setPath(d, b.dataset.f, ''); touch(); renderEditKeep(); break;
    case 'clearloc': d.loc = {addr:'', lat:null, lng:null}; touch(); renderEditKeep(); break;
    case 'gps': gps(); break;
    case 'maps': { const u = mapsUrl(d.loc); if (u) openExt(u); else toast('Inserisci un indirizzo o usa la posizione'); break; }
    case 'share': shareSheet(d); break;
    case 'gcal': openExt(gcalUrl(d)); break;
    case 'done': {
      if (!getLav(d.lavoroId)) { toast('Scegli il lavoro'); break; }
      saveNow();
      S.month = d.data.slice(0,7); saveNow();
      leaveEditor(); cloudAfterDone(); break;
    }
    case 'more': moreSheet(d); break;

    // impostazioni
    case 'cloudbtn': cloudTap(); break;
    case 'cloudon': cloudConnect(); break;
    case 'cloudsync': cloudSync(false); break;
    case 'cloudoff': if (confirm('Scollegare Google Drive? I dati restano sul telefono e nel tuo Drive.')) cloudOff(); break;
    case 'csvall': shareFile('orari-tutti.csv', csv([...S.days].sort((x, y) => x.data.localeCompare(y.data))), 'text/csv'); break;
    case 'backup': download(`wrap-time-backup-${today()}.json`, JSON.stringify({app:'orari-set', v:3, lavori:S.lavori, days:S.days, deleted:S.deleted, settings:S.settings}, null, 1), 'application/json'); break;
    case 'restore': $('#restoreFile').click(); break;
    case 'impold': $('#impFile').click(); break;
    case 'strtar': case 'strbon': {
      if (a === 'strtar') S.settings.strTariffa = b.dataset.v;
      else S.settings.strBonus = String(Math.max(0, Math.round(num(S.settings.strBonus) / 5) * 5 + (+b.dataset.d)));
      S.settings.updated = Date.now(); saveNow(); const y = window.scrollY; renderSettings(); window.scrollTo(0, y); break;
    }
    case 'resetdef': S.settings.defOrari = ORARI.filter(o => o.def).map(o => o.k); S.settings.defSpese = SPESE.filter(o => o.def).map(o => o.k); S.settings.updated = Date.now(); saveNow(); toast('Voci predefinite ripristinate'); renderSettings(); break;
  }
});
// Il ruolo scritto in una giornata viene copiato nelle altre giornate della stessa produzione che non ce l'hanno
document.addEventListener('change', e => { if (e.target.id === 'lavsel') { lavYm = e.target.value; renderList(); } });
document.addEventListener('change', e => {
  const t = e.target; if (t.dataset.f !== 'ruolo' || !cur || isAz(cur) || !cur.ruolo.trim()) return;
  const vuote = lavDays(cur.lavoroId).filter(z => z !== cur && !z.ruolo.trim());
  if (!vuote.length) return;
  vuote.forEach(z => { z.ruolo = cur.ruolo; z.updated = Date.now(); }); save();
  toast(`Ruolo copiato in ${vuote.length} ${vuote.length === 1 ? 'altra giornata' : 'altre giornate'}`);
});
/* ===== IMPORTAZIONE TEMPORANEA dalla vecchia app (file LAVORI .csv o .xlsx) — da togliere dopo l'uso =====
   Legge il file sul dispositivo (niente rete), crea le giornate e salta i doppioni:
   stessa giornata già importata, oppure stessa data con la stessa produzione o con gli stessi call e wrap. */
async function unzipXlsx(buf){
  const v = new DataView(buf), u8 = new Uint8Array(buf), out = {};
  let e = -1; for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('zip');
  let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true);
  for (let k = 0; k < n; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('zip');
    const meth = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    if (!/^xl\/(sharedStrings\.xml|worksheets\/sheet1\.xml)$/.test(name)) continue;
    const d0 = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), data = u8.subarray(d0, d0 + csize);
    if (csize > 30e6) throw new Error('zip');
    out[name] = meth === 0 ? new TextDecoder().decode(data) : meth === 8 ? await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : '';
  }
  return out;
}
function righeCsv(txt){ // CSV con virgolette (separatore , o ;)
  txt = txt.replace(/^\ufeff/, '');
  const sep = (txt.split('\n')[0].match(/;/g) || []).length > (txt.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  const out = []; let row = [], f = '', q = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) { if (c === '"') { if (txt[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(f); out.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); out.push(row); }
  return out.filter(r => r.some(x => x.trim()));
}
async function leggiVecchiaApp(file){
  const csv = /\.csv$/i.test(file.name) || /csv/.test(file.type);
  return righeVecchiaApp(csv ? righeCsv(await file.text()) : xlsxRows(await unzipXlsx(await file.arrayBuffer()), new DOMParser()));
}
function xlsxRows(z, P){
  const ss = z['xl/sharedStrings.xml'] ? [...P.parseFromString(z['xl/sharedStrings.xml'], 'application/xml').getElementsByTagName('si')].map(si => [...si.getElementsByTagName('t')].map(t => t.textContent).join('')) : [];
  const sh = P.parseFromString(z['xl/worksheets/sheet1.xml'] || '', 'application/xml');
  const col = r => [...r.replace(/\d+$/, '')].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;
  return [...sh.getElementsByTagName('row')].map(r => { const a = []; [...r.getElementsByTagName('c')].forEach(c => {
    const t = c.getAttribute('t'), vv = c.getElementsByTagName('v')[0]?.textContent ?? '', is = [...c.getElementsByTagName('t')].map(x => x.textContent).join('');
    a[col(c.getAttribute('r') || 'A1')] = t === 's' ? (ss[+vv] ?? '') : t === 'inlineStr' ? is : t === 'str' || t === 'b' || t === 'e' ? vv : (vv === '' ? '' : +vv); }); return a; });
}
function righeVecchiaApp(rows){
  const H = (rows.shift() || []).map(h => String(h ?? '').trim().toUpperCase()), ix = k => H.indexOf(k);
  if (ix('PRODUZIONE') < 0 || ix('DATA') < 0) throw new Error('formato');
  const s1 = x => String(x ?? '').trim();
  const ymd = x => { if (typeof x === 'number' && x > 20000 && x < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(x) * 864e5); return d.toISOString().slice(0, 10); }
    const m = s1(x).match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})$/); return m ? `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : RX_YMD.test(s1(x)) ? s1(x) : ''; };
  const hm = x => { if (typeof x === 'number' && x >= 0) { const m = Math.round((x % 1) * 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
    const m = s1(x).match(/^(\d{1,2})[:.](\d{2})/); return m && +m[1] < 24 && +m[2] < 60 ? `${m[1].padStart(2, '0')}:${m[2]}` : ''; };
  const MAP = {'PARTENZA MOVIE PEOPLE':'partenza_mp', 'CALL TIME':'call', 'PAUSA 1':'pausa1', 'FINE PAUSA 1':'fine_pausa1', 'PAUSA 2':'pausa2', 'FINE PAUSA 2':'fine_pausa2', 'WRAP TIME':'wrap', 'ARRIVO MOVIE PEOPLE':'arrivo_mp'};
  const hash = t => { let h = 2166136261; for (const c of t) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };
  return rows.map(r => {
    const data = ymd(r[ix('DATA')]); if (!RX_YMD.test(data)) return null;
    const orari = {}; Object.entries(MAP).forEach(([h, k]) => { const t = ix(h) >= 0 ? hm(r[ix(h)]) : ''; if (t) orari[k] = {on: true, t}; });
    const loc = s1(r[ix('LOCATION')]), ll = loc.match(/^(-?\d{1,3}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)$/);
    const pr = s1(r[ix('PRODUZIONE')]), pd = s1(r[ix('PRODOTTO')]), ru = s1(r[ix('RUOLO')]), oid = s1(r[ix('__ID')]);
    return {id: 'v' + hash(oid || [data, pr, pd, orari.call?.t].join('|')), data, produzione: pr, prodotto: pd, ruolo: ru, orari,
      loc: ll ? {addr: '', lat: +ll[1], lng: +ll[2]} : {addr: loc, lat: null, lng: null}};
  }).filter(Boolean);
}
async function importaVecchiaApp(file){
  let righe; try { if (file.size > 20e6) throw 0; righe = await leggiVecchiaApp(file); } catch(e) { toast('File non riconosciuto: serve il file LAVORI (CSV o Excel) della vecchia app', 5000); return; }
  const norm2 = t => String(t || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const doppio = (x, lista) => lista.some(d => d.id === x.id || (d.data === x.data && (norm2(d.produzione) === norm2(x.produzione) || (T(d, 'call') && T(d, 'call') === x.orari.call?.t && T(d, 'wrap') === x.orari.wrap?.t))));
  const nuove = [];
  righe.forEach(x => { if (!S.deleted[x.id] && !doppio(x, S.days) && !doppio(x, nuove.map(n => ({...n, orari: n.orari})))) nuove.push(x); });
  const salt = righe.length - nuove.length;
  const bg = sheet(`<h3>Importa dalla vecchia app</h3>
    <p style="padding:0 8px">Trovate <b>${righe.length}</b> giornate: <b>${nuove.length}</b> nuove${salt ? `, <b>${salt}</b> già presenti (saltate)` : ''}.</p>
    <div class="row"><button class="btn ghost" data-close>Annulla</button><button class="btn pri" id="impok" ${nuove.length ? '' : 'disabled'}>${ic('check')} Importa ${nuove.length}</button></div>`);
  $('#impok', bg).onclick = () => {
    const now = Date.now(), creati = new Set();
    nuove.forEach(x => {
      let l = S.lavori.find(l => !l.azienda && norm2(l.produzione) === norm2(x.produzione) && norm2(l.prodotto) === norm2(x.prodotto));
      if (!l) { l = newLavoro(x.produzione || 'Senza nome', x.prodotto); creati.add(l.id); }
      const d = cleanDay({...x, lavoroId: l.id, produzione: l.produzione, prodotto: l.prodotto, custom: [], spese: {}, note: '', updated: now});
      if (d) S.days.push(d);
    });
    saveNow(); bg.remove(); toast(`Importate ${nuove.length} giornate${creati.size ? ` in ${creati.size} lavori nuovi` : ''}`, 4000); renderSettings();
  };
}
document.addEventListener('change', e => { if (e.target.id !== 'impFile') return; const f = e.target.files[0]; e.target.value = ''; if (f) importaVecchiaApp(f); });

document.addEventListener('change', async e => {
  if (e.target.id !== 'restoreFile') return;
  const f = e.target.files[0]; if (!f) return;
  try {
    if (f.size > 20e6) throw 0;
    const j = JSON.parse(await f.text());
    if (!j || !Array.isArray(j.days)) throw 0;
    const days = j.days.map(cleanDay).filter(Boolean), lav = (Array.isArray(j.lavori) ? j.lavori : []).map(cleanLav).filter(Boolean);
    if (j.days.length && !days.length) throw 0;
    [...days, ...lav].forEach(x => { if (S.deleted[x.id]) { delete S.deleted[x.id]; x.updated = Date.now(); } });
    days.forEach(d => { const i = S.days.findIndex(x => x.id === d.id); if (i >= 0) S.days[i] = d; else S.days.push(d); });
    lav.forEach(l => { const i = S.lavori.findIndex(x => x.id === l.id); if (i >= 0) S.lavori[i] = l; else S.lavori.push(l); });
    cleanSettings(j.settings);
    migrate(); toast(`Ripristinate ${days.length} giornate`); renderSettings();
  } catch(err) { toast('File di backup non valido'); }
  e.target.value = '';
});

// Controllo del file di backup: si tengono solo i campi previsti, con il formato giusto
// (un file modificato o rovinato non può inserire codice o valori strani nell'app).
const RX_ID = /^[A-Za-z0-9_-]{1,40}$/, RX_HM = /^([01]\d|2[0-3]):[0-5]\d$/, RX_YMD = /^\d{4}-\d{2}-\d{2}$/;
const cStr = (v, max) => (typeof v === 'string' ? v : typeof v === 'number' && isFinite(v) ? String(v) : '').slice(0, max);
const cHM = v => typeof v === 'string' && RX_HM.test(v) ? v : '';
const cNum = (v, lim) => typeof v === 'number' && isFinite(v) && Math.abs(v) <= lim ? v : null;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const cObj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
function cleanLav(l){
  if (!l || typeof l !== 'object' || !RX_ID.test(l.id)) return null;
  const created = cNum(l.created, 1e15) || Date.now();
  return {id: l.id, produzione: cStr(l.produzione, 200), prodotto: cStr(l.prodotto, 200), created, updated: cNum(l.updated, 1e15) || created, archiviato: l.archiviato === true, ...(l.azienda === true ? {azienda: true} : {})};
}
function cleanDay(d){
  if (!d || typeof d !== 'object' || !RX_ID.test(d.id)) return null;
  const loc = cObj(d.loc), orari = cObj(d.orari), spese = cObj(d.spese);
  const n = {
    id: d.id, data: RX_YMD.test(d.data) && !isNaN(new Date(d.data + 'T12:00')) ? d.data : today(),
    lavoroId: RX_ID.test(d.lavoroId) ? d.lavoroId : '', produzione: cStr(d.produzione, 200), prodotto: cStr(d.prodotto, 200), ruolo: cStr(d.ruolo, 200),
    loc: {addr: cStr(loc.addr, 500), lat: cNum(loc.lat, 90), lng: cNum(loc.lng, 180)},
    orari: {}, custom: [], ordine: [], spese: {}, str: {f: cObj(d.str).f === true}, perm: {t: cHM(cObj(d.perm).t), t2: cHM(cObj(d.perm).t2), ...(cObj(d.perm).c104 === true ? {c104: true} : {})}, ferie: d.ferie === true, ferieT: {t: cHM(cObj(d.ferieT).t), t2: cHM(cObj(d.ferieT).t2)}, note: cStr(d.note, 5000), updated: cNum(d.updated, 1e15) || Date.now(),
  };
  if (n.loc.lat == null || n.loc.lng == null) n.loc.lat = n.loc.lng = null;
  ORARI.forEach(o => {
    if (!own(orari, o.k)) return;
    const x = cObj(orari[o.k]), y = n.orari[o.k] = {on: x.on === true, t: cHM(x.t)};
    if (o.via) y.t2 = cHM(x.t2);
    if (o.info) y.info = cStr(x.info, 200);
  });
  const ids = new Set();
  (Array.isArray(d.custom) ? d.custom : []).slice(0, 50).forEach(c => {
    c = cObj(c); let id = RX_ID.test(c.id) && !ids.has(c.id) ? c.id : uid(); ids.add(id);
    n.custom.push({id, l: cStr(c.l, 60) || 'Voce', t: cHM(c.t), t2: cHM(c.t2), info: cStr(c.info, 200), via: c.via === true});
  });
  n.ordine = (Array.isArray(d.ordine) ? d.ordine : []).filter(k => typeof k === 'string' && /^[oc]:[A-Za-z0-9_-]{1,40}$/.test(k));
  SPESE.forEach(s => {
    if (!own(spese, s.k)) return;
    const x = cObj(spese[s.k]), v = cStr(x.v, 20);
    n.spese[s.k] = {on: x.on === true, v: v.trim() && isFinite(parseFloat(v.replace(',', '.'))) ? v : '', nota: cStr(x.nota, 200), fornito: x.fornito === true};
  });
  return n;
}
function cleanSettings(st){
  st = cObj(st); const T0 = S.settings;
  ['strTariffa', 'strBonus', 'strSoglia', 'strNotte'].forEach(k => { const v = cStr(st[k], 10); if (v && isFinite(parseFloat(v.replace(',', '.')))) T0[k] = v; });
  if (Array.isArray(st.defOrari)) T0.defOrari = st.defOrari.filter(k => typeof k === 'string' && own(OK, k));
  if (Array.isArray(st.defSpese)) T0.defSpese = st.defSpese.filter(k => SPESE.some(s => s.k === k));
  if (typeof st.nome === 'string') T0.nome = st.nome.slice(0, 80);
  if (!T0.driveId && RX_CLIENT.test(st.driveId || '')) T0.driveId = st.driveId;
}

function gps(){
  if (!navigator.geolocation) { toast('Posizione non disponibile su questo dispositivo'); return; }
  toast('Rilevo la posizione…', 8000);
  const d = cur;
  navigator.geolocation.getCurrentPosition(async p => {
    d.loc.lat = +p.coords.latitude.toFixed(7); d.loc.lng = +p.coords.longitude.toFixed(7);
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=it&lat=${d.loc.lat}&lon=${d.loc.lng}`);
      const j = await r.json(); const a = j.address || {};
      const via = [a.road || a.pedestrian || a.square || a.hamlet, a.house_number].filter(Boolean).join(', ');
      const citta = [a.postcode, a.city || a.town || a.village || a.municipality, a.county_code || ''].filter(Boolean).join(' ');
      d.loc.addr = [via, citta].filter(Boolean).join(', ') || j.display_name || d.loc.addr;
    } catch(e) {}
    touch(); if (cur === d) renderEditKeep(); toast('📍 Posizione inserita');
  }, err => toast(err.code === 1 ? 'Permesso posizione negato' : 'Posizione non trovata, riprova'), {enableHighAccuracy:true, timeout:15000, maximumAge:60000});
}
async function copy(text, msg = 'Copiato'){
  try { await navigator.clipboard.writeText(text); }
  catch(e) { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
  toast(msg);
}
async function shareText(text, title){
  if (navigator.share) { try { await navigator.share({title, text}); return; } catch(e) { if (e.name === 'AbortError') return; } }
  copy(text, 'Testo copiato: incollalo dove vuoi');
}

/* ================= FOGLI A COMPARSA ================= */
function sheet(html){
  const bg = document.createElement('div'); bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet">${html}</div>`;
  bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-close]')) bg.remove(); });
  document.body.appendChild(bg); return bg;
}
// Ricerca in tutta la memoria: lavori e giornate (produzione, prodotto, ruolo, note, location, data)
const norm = v => String(v ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function cerca(){
  const bg = sheet(`<h3>Cerca</h3>
    <div class="box srch">${ic('search', 'ic')}<input id="q" type="search" placeholder="Lavoro, data, ruolo, location…" autocomplete="off" enterkeyhint="search"></div>
    <div class="scroll tall" id="qr"><p class="hint" style="padding:0 8px">Scrivi il nome di una produzione o di un prodotto, oppure una data (es. 12/11, novembre 2026).</p></div>`);
  const q = $('#q', bg), out = $('#qr', bg);
  const testoDay = d => { const [y, m, g] = d.data.split('-'); return norm([d.produzione, d.prodotto, d.ruolo, d.note, d.loc?.addr, fmtDate(d.data), `${g}/${m}/${y}`, `${+g}/${+m}/${y}`, `${g}/${m}`, `${+g}/${+m}`, `${g}.${m}`, d.data, ...d.custom.map(c => c.l)].join(' | ')); };
  q.oninput = () => {
    const w = norm(q.value).split(/\s+/).filter(Boolean);
    if (!w.length) { out.innerHTML = ''; return; }
    const ok = t => w.every(x => t.includes(x));
    const ls = S.lavori.filter(l => ok(norm(lavName(l)) + ' | ' + norm(cap(monthLabel(lavMese(l)))))).sort(lavSort).slice(0, 30);
    const ds = S.days.filter(d => ok(testoDay(d))).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 60);
    out.innerHTML = (ls.length ? `<div class="mh">Lavori</div>${ls.map(l => { const d = lavDays(l.id); return `<button class="it" data-ql="${esc(l.id)}">${ic(l.azienda ? 'home' : 'clap')}<div>${esc(lavName(l))}<small>${d.length} ${d.length === 1 ? 'giornata' : 'giornate'} · ${esc(lavRange(d))}</small></div></button>`; }).join('')}` : '')
      + (ds.length ? `<div class="mh">Giornate</div>${ds.map(d => `<button class="it" data-qd="${esc(d.id)}">${ic('cal')}<div>${esc(cap(fmtDate(d.data)))}<small>${esc(lavName(getLav(d.lavoroId)))}${d.ruolo ? ' · ' + esc(d.ruolo) : ''}</small></div></button>`).join('')}` : '')
      || '<p class="hint" style="padding:0 8px">Nessun risultato.</p>';
  };
  bg.addEventListener('click', e => {
    const a = e.target.closest('[data-ql],[data-qd]'); if (!a) return;
    bg.remove(); go(a.dataset.ql ? '#/l/' + a.dataset.ql : '#/g/' + a.dataset.qd);
  });
  setTimeout(() => q.focus(), 50);
}
function shareSheet(d){
  const msg = messaggio(d), subj = `Orari ${fmtDate(d.data, {day:'numeric', month:'long'})} – ${d.produzione}`;
  const bg = sheet(`<h3>Invia gli orari</h3>
    <button class="it" data-close data-x="show">${ic('copy')} Messaggio da copiare</button>
    <button class="it" data-close data-x="wa">${ic('chat')} WhatsApp</button>
    <button class="it" data-close data-x="mail">${ic('mail')} Email</button>
    <button class="it" data-close data-x="native">${ic('share')} Altre app…</button>
    <button class="it" data-close data-x="gcal">${ic('cal')} Aggiungi a Google Calendar</button>`);
  bg.addEventListener('click', e => {
    const x = e.target.closest('[data-x]')?.dataset.x; if (!x) return;
    if (x === 'wa') openExt('https://wa.me/?text=' + encodeURIComponent(msg));
    if (x === 'mail') location.href = `mailto:?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(msg)}`;
    if (x === 'native') shareText(msg, subj);
    if (x === 'show') showMsg(`${cap(fmtDate(d.data, {weekday:'short', day:'numeric', month:'short'}))} · ${d.produzione}`, msg);
    if (x === 'gcal') openExt(gcalUrl(d));
  });
}
const slug = s => String(s || 'set').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'set';
// Schermata con il messaggio pronto: si può ritoccare e poi copiare per WhatsApp
function showMsg(title, text){
  const v = document.createElement('div'); v.className = 'msgv';
  v.innerHTML = `<header><button class="ib" data-m="close" aria-label="Chiudi">${ic('back')}</button><h2>${esc(title)}</h2></header>
    <div class="body"><textarea spellcheck="false"></textarea></div>
    <div class="foot"><div class="in">
      <button class="btn" data-m="wa">${ic('chat')} WhatsApp</button>
      <button class="btn pri" data-m="copy">${ic('copy')} Copia</button>
    </div></div>`;
  const ta = $('textarea', v); ta.value = text;
  v.addEventListener('click', e => {
    const m = e.target.closest('[data-m]')?.dataset.m; if (!m) return;
    if (m === 'close') v.remove();
    if (m === 'copy') copy(ta.value, '✅ Copiato: incollalo su WhatsApp');
    if (m === 'wa') openExt('https://wa.me/?text=' + encodeURIComponent(ta.value));
  });
  document.body.appendChild(v);
}
function exportSheet(days, title, fname){
  const riep = riepilogo(days, title);
  const det = dettaglio(days, title);
  const bg = sheet(`<h3>${esc(title)} · ${days.length} ${days.length === 1 ? 'giornata' : 'giornate'}</h3>
    <button class="it" data-close data-x="show-r">${ic('copy')} Messaggio da copiare · riepilogo e scontrini</button>
    <button class="it" data-close data-x="show-d">${ic('copy')} Messaggio da copiare · tutte le giornate</button>
    <button class="it" data-close data-x="wa-r">${ic('chat')} WhatsApp · riepilogo e scontrini</button>
    <button class="it" data-close data-x="wa-d">${ic('chat')} WhatsApp · tutte le giornate</button>`);
  bg.addEventListener('click', e => {
    const x = e.target.closest('[data-x]')?.dataset.x; if (!x) return;
    if (x === 'wa-r') openExt('https://wa.me/?text=' + encodeURIComponent(riep));
    if (x === 'wa-d') openExt('https://wa.me/?text=' + encodeURIComponent(det));
    if (x === 'show-r') showMsg(`Riepilogo · ${title}`, riep);
    if (x === 'show-d') showMsg(`Tutte le giornate · ${title}`, det);
  });
}
function newDayIn(lavoroId){ const n = newDay(lavoroId); S.days.push(n); saveNow(); go('#/g/' + n.id); }
function leaveEditor(){
  const id = cur?.lavoroId;
  backTo(getLav(id) ? '#/l/' + id : '#/');
}
// Scelta del lavoro: elenco dei lavori esistenti + creazione di uno nuovo (mai uniti in automatico)
// Giornate in azienda: un unico "lavoro" Azienda, senza produzione né prodotto (stesso id su tutti i dispositivi)
function lavAzienda(){
  let l = getLav('azienda');
  if (!l) { l = {id: 'azienda', produzione: 'Azienda', prodotto: '', created: Date.now(), updated: Date.now(), archiviato: false, azienda: true}; S.lavori.push(l); }
  else if (l.archiviato) { l.archiviato = false; l.updated = Date.now(); }
  return l;
}
function pickLavoro(cb, currentId, title, excludeId){
  const list = S.lavori.filter(l => l.id !== excludeId && !l.azienda && (lavAttivo(l) || l.id === currentId)).sort(lavSort);
  const old = S.lavori.filter(l => l.id !== excludeId && !l.azienda && !list.includes(l)).sort(lavSort);
  const itm = l => { const ds = lavDays(l.id); return `<button class="it ${l.id === currentId ? 'cur' : ''}" data-lid="${esc(l.id)}">${ic('clap')}<div>${esc(lavName(l))}<small>${ds.length} ${ds.length === 1 ? 'giornata' : 'giornate'} · ${esc(lavRange(ds))}</small></div></button>`; };
  const bg = sheet(`<h3>${esc(title)}</h3>
    ${excludeId === 'azienda' ? '' : `<button class="it az ${currentId === 'azienda' ? 'cur' : ''}" data-az="1">${ic('home')}<div>Azienda</div></button>`}
    <div class="scroll">${list.map(itm).join('')
      || `<p class="hint" style="padding:0 8px">Nessun lavoro in ${esc(monthLabel(meseOra()))}: creane uno qui sotto${old.length ? ' o riaprine uno passato' : ''}.</p>`}</div>
    <h3>Nuovo lavoro</h3>
    <div class="fld"><label>Produzione *</label><input class="line" id="np" list="dl-np" autocomplete="off">
      <label>Prodotto</label><input class="line" id="nq" list="dl-nq" autocomplete="off"></div>
    <div class="warn" id="nw"></div>
    <div class="row"><button class="btn ghost" data-close>Annulla</button><button class="btn pri" id="nc">${ic('plus')} Crea lavoro</button></div>
    ${old.length ? `<label class="chk reopen"><input type="checkbox" id="ro"> Riapri un lavoro di un mese passato</label>
    <div class="scroll" id="rol" hidden>${perMese(old).map(([ym, ls]) => `<div class="mh">${esc(cap(monthLabel(ym)))}</div>${ls.map(itm).join('')}`).join('')}</div>` : ''}
    <datalist id="dl-np">${[...new Set(S.lavori.map(l => l.produzione).filter(Boolean))].map(v => `<option value="${esc(v)}">`).join('')}</datalist>
    <datalist id="dl-nq">${[...new Set(S.lavori.map(l => l.prodotto).filter(Boolean))].map(v => `<option value="${esc(v)}">`).join('')}</datalist>`);
  const np = $('#np', bg), nq = $('#nq', bg), nw = $('#nw', bg);
  const check = () => {
    const same = S.lavori.filter(l => l.produzione.toLowerCase() === np.value.trim().toLowerCase() && l.prodotto.toLowerCase() === nq.value.trim().toLowerCase());
    nw.textContent = np.value.trim() && same.length ? `Esiste già un lavoro con questo nome: ne verrà creato uno nuovo separato. Per usare quello esistente toccalo nell'elenco sopra.` : '';
  };
  np.oninput = nq.oninput = check;
  const ro = $('#ro', bg); if (ro) ro.onchange = () => { $('#rol', bg).hidden = !ro.checked; if (ro.checked) $('#rol', bg).scrollIntoView({block:'nearest', behavior:'smooth'}); };
  bg.addEventListener('click', e => {
    if (e.target.closest('[data-az]')) { const l = lavAzienda(); saveNow(); bg.remove(); cb(l); return; }
    const it = e.target.closest('[data-lid]');
    if (it) { const l = getLav(it.dataset.lid); if (l.archiviato) { l.archiviato = false; l.updated = Date.now(); } bg.remove(); cb(l); }
  });
  $('#nc', bg).onclick = () => {
    if (!np.value.trim()) { np.focus(); toast('Inserisci la produzione'); return; }
    const l = newLavoro(np.value, nq.value); saveNow(); bg.remove(); cb(l);
  };
  if (!list.length) setTimeout(() => np.focus(), 50);
}
function lavMore(l){
  const n = lavDays(l.id).length;
  const bg = sheet(`<h3>${esc(lavName(l))}</h3>
    <button class="it" data-close data-x="ren">${ic('film')} Modifica produzione / prodotto</button>
    <button class="it" data-close data-x="merge">${ic('dup')} Unisci con un altro lavoro</button>
    ${l.archiviato ? `<button class="it" data-close data-x="arch">${ic('check')} Riattiva lavoro</button>` : ''}
    <button class="it red" data-close data-x="del">${ic('trash')} Elimina lavoro e ${n} ${n === 1 ? 'giornata' : 'giornate'}</button>`);
  bg.addEventListener('click', e => {
    const x = e.target.closest('[data-x]')?.dataset.x; if (!x) return;
    if (x === 'ren') {
      const b2 = sheet(`<h3>Modifica lavoro</h3>
        <div class="fld"><label>Produzione *</label><input class="line" id="rp" value="${esc(l.produzione)}"><label>Prodotto</label><input class="line" id="rq" value="${esc(l.prodotto)}"></div>
        <div class="row"><button class="btn ghost" data-close>Annulla</button><button class="btn pri" id="rs">Salva</button></div>`);
      $('#rs', b2).onclick = () => {
        const p = $('#rp', b2).value.trim(); if (!p) { toast('Inserisci la produzione'); return; }
        l.produzione = p; l.prodotto = $('#rq', b2).value.trim(); l.updated = Date.now();
        lavDays(l.id).forEach(d => applyLav(d, l)); saveNow(); b2.remove(); renderLavoro(); toast('Lavoro aggiornato');
      };
    }
    if (x === 'merge') pickLavoro(dest => {
      if (!confirm(`Spostare ${n} ${n === 1 ? 'giornata' : 'giornate'} in "${lavName(dest)}" ed eliminare questo lavoro?`)) return;
      lavDays(l.id).forEach(d => applyLav(d, dest));
      S.lavori = S.lavori.filter(y => y.id !== l.id); tomb(l.id); saveNow(); toast('Lavori uniti'); backTo('#/l/' + dest.id);
    }, null, 'Unisci in quale lavoro?', l.id);
    if (x === 'arch') { l.archiviato = !l.archiviato; l.updated = Date.now(); saveNow(); renderLavoro(); toast(l.archiviato ? 'Lavoro archiviato' : 'Lavoro riattivato'); }
    if (x === 'del' && confirm(`Eliminare "${lavName(l)}" e ${n} ${n === 1 ? 'giornata' : 'giornate'}? Non si può annullare.`)) {
      lavDays(l.id).forEach(d => tomb(d.id)); tomb(l.id);
      S.days = S.days.filter(d => d.lavoroId !== l.id); S.lavori = S.lavori.filter(y => y.id !== l.id); saveNow(); toast('Lavoro eliminato'); backTo('#/');
    }
  });
}
function moreSheet(d){
  const bg = sheet(`<h3>Giornata</h3>
    <button class="it" data-close data-x="dup">${ic('dup')} Duplica per il giorno dopo</button>
    <button class="it" data-close data-x="def">${ic('check')} Usa queste voci come predefinite</button>
    <button class="it" data-close data-x="csv">${ic('dl')} Esporta CSV di questa giornata</button>
    <button class="it red" data-close data-x="del">${ic('trash')} Elimina giornata</button>`);
  bg.addEventListener('click', e => {
    const x = e.target.closest('[data-x]')?.dataset.x; if (!x) return;
    if (x === 'dup') {
      const n = JSON.parse(JSON.stringify(d)); n.id = uid(); n.data = addDays(d.data, 1); n.updated = Date.now(); n.note = '';
      Object.values(n.spese).forEach(s => { s.v = ''; s.nota = ''; });
      S.days.push(n); saveNow(); toast('Giornata duplicata: controlla gli orari'); go('#/g/' + n.id);
    }
    if (x === 'def') {
      S.settings.defOrari = Object.keys(d.orari).filter(k => d.orari[k].on && OK[k]);
      S.settings.defSpese = Object.keys(d.spese).filter(k => d.spese[k].on); S.settings.updated = Date.now();
      saveNow(); toast('Le nuove giornate useranno queste voci');
    }
    if (x === 'csv') shareFile(`orari-${d.data}.csv`, csv([d]), 'text/csv');
    if (x === 'del' && confirm('Eliminare questa giornata?')) { S.days = S.days.filter(y => y.id !== d.id); tomb(d.id); saveNow(); toast('Giornata eliminata'); cur = null; backTo(getLav(d.lavoroId) ? '#/l/' + d.lavoroId : '#/'); }
  });
}
function ask(title, ph, cb){
  const bg = sheet(`<h3>${esc(title)}</h3><div class="row"><input class="line" placeholder="${esc(ph)}" maxlength="40"></div>
    <div class="row"><button class="btn ghost" data-close>Annulla</button><button class="btn pri" data-ok>Aggiungi</button></div>`);
  const inp = $('input', bg); setTimeout(() => inp.focus(), 50);
  const ok = () => { const v = inp.value.trim(); if (v) { bg.remove(); cb(v); } };
  $('[data-ok]', bg).onclick = ok; inp.onkeydown = e => e.key === 'Enter' && ok();
}

/* ================= CLOUD: GOOGLE DRIVE =================
   Tutti i dati in un file privato nella cartella nascosta dell'app su Google Drive (appDataFolder):
   l'app vede solo quel file, e il file non compare tra i documenti del Drive.
   Accesso con il tuo account Google (token di 1 ora, solo sul telefono, mai nel backup).
   Più dispositivi: le giornate si uniscono, per ognuna vince la modifica più recente;
   le eliminazioni sono ricordate così non ricompaiono. */
const RX_CLIENT = /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/;
// ID client OAuth dell'app Wrap Time (pubblico, non è un segreto): chi usa l'app collega solo il proprio account Google.
const DEF_CLIENT = '134136608230-3q60flbcl27eo7q754qr26tjngp4t861.apps.googleusercontent.com';
const clientId = () => RX_CLIENT.test(S.settings.driveId || '') ? S.settings.driveId : DEF_CLIENT;
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const DRIVE_FILE = 'orari-set.json';
const CK = 'orari-set-cloud', TK = 'orari-set-token', OK_STATE = 'orari-set-oauth';
const SYNC_SET = ['nome', 'strTariffa', 'strBonus', 'strSoglia', 'strNotte', 'defOrari', 'defSpese', 'updated'];
// stato del cloud su questo dispositivo (fuori dai dati e dal backup)
function cloudSt(){ let c = {}; try { c = JSON.parse(localStorage.getItem(CK)) || {}; } catch(e) {} return c; }
function cloudSet(o){ localStorage.setItem(CK, JSON.stringify(Object.assign(cloudSt(), o))); }
const cloudOn = () => !!cloudSt().on;
function token(){ try { const t = JSON.parse(localStorage.getItem(TK)); return t && t.exp > Date.now() + 60000 ? t.t : null; } catch(e) { return null; } }
function hashStr(str){ let h = 5381; for (let i = 0; i < str.length; i++) h = (h * 33 ^ str.charCodeAt(i)) >>> 0; return h.toString(36) + str.length; }
function cloudDoc(){ return {app:'orari-set', v:3, days:S.days, lavori:S.lavori, deleted:S.deleted, settings:Object.fromEntries(SYNC_SET.map(k => [k, S.settings[k]]))}; }
const docHash = () => hashStr(JSON.stringify([S.days, S.lavori, S.deleted, SYNC_SET.map(k => S.settings[k])]));
let cloudBusy = false, cloudT;
const cloudPending = () => cloudOn() && docHash() !== cloudSt().hash;
function cloudChanged(){ // dopo ogni salvataggio: invio automatico qualche secondo dopo l'ultima modifica
  if (!cloudOn() || cloudBusy) return;
  clearTimeout(cloudT);
  if (!cloudPending()) { cloudPaint(); return; }
  if (token() && navigator.onLine !== false) cloudT = setTimeout(() => cloudSync(true), 3000);
  cloudPaint();
}
// pulsante nell'intestazione: nuvola bianca = tutto salvato, puntino rosso = da salvare / da collegare
function cloudBtn(){
  if (!cloudOn()) return '';
  const p = cloudPending() || !token();
  return `<button class="ib cl ${cloudBusy ? 'busy' : ''}" data-a="cloudbtn" aria-label="Google Drive">${ic('cloud')}${p ? '<i></i>' : ''}</button>`;
}
function cloudPaint(){ const b = $('#hdr [data-a=cloudbtn]'); if (b) b.outerHTML = cloudBtn(); const t = $('#cloudstato'); if (t) t.textContent = cloudStato(); }
function cloudStato(){
  const c = cloudSt();
  if (cloudBusy) return 'Sincronizzazione in corso…';
  const ult = c.last ? `Ultimo salvataggio: ${new Date(c.last).toLocaleString('it-IT', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'})}.` : 'Mai sincronizzato.';
  return ult + (cloudPending() ? ' Ci sono modifiche da salvare.' : ' Tutto salvato.') + (token() ? '' : ' Accesso a Google da rinnovare: tocca la nuvola.');
}
function cloudTap(){
  if (!token()) { cloudLogin(false); return; }
  cloudSync(false);
}
// Accesso a Google: la pagina va su Google e torna (oauth.html). Con "silenzioso" non chiede nulla se hai già dato il permesso.
function cloudLogin(silent, back){
  if (navigator.onLine === false) { toast('Sei offline: il cloud si aggiornerà quando torna la rete'); return; }
  saveNow();
  const st = nuovaChiave();
  localStorage.setItem(OK_STATE, JSON.stringify({s: st, back: back ?? location.hash, silent: !!silent, t: Date.now()}));
  const p = new URLSearchParams({client_id: clientId(), redirect_uri: new URL('oauth.html', location.href).href,
    response_type: 'token', scope: DRIVE_SCOPE, state: st, include_granted_scopes: 'true'});
  if (silent) p.set('prompt', 'none');
  location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + p;
}
function cloudConnect(){
  const id = ($('#driveid')?.value || '').trim();
  if (id && !RX_CLIENT.test(id)) { toast('ID client non valido: deve finire con .apps.googleusercontent.com', 5000); return; }
  S.settings.driveId = id === DEF_CLIENT ? '' : id; cloudSet({on: true, silentFail: false}); saveNow(); cloudLogin(false, '#/impostazioni');
}
function cloudOff(){ clearTimeout(cloudT); localStorage.removeItem(TK); localStorage.removeItem(CK); toast('Google Drive scollegato'); route(); }
// all'avvio: risultato dell'accesso, poi sincronizzazione (o accesso veloce automatico)
function cloudStart(){
  const err = localStorage.getItem('orari-set-oauth-err');
  if (err) {
    localStorage.removeItem('orari-set-oauth-err');
    if (err === 'silent') cloudSet({silentFail: true});
    else toast(err === 'access_denied' ? 'Accesso a Google annullato' : err === 'scope' ? 'Serve il permesso per i dati dell\'app su Drive: riprova e lascia la spunta' : 'Accesso a Google non riuscito: riprova', 5000);
  }
  if (!cloudOn()) return;
  if (token()) { if (localStorage.getItem('orari-set-oauth-ok')) { localStorage.removeItem('orari-set-oauth-ok'); cloudSet({silentFail: false}); } cloudSync(true); return; }
  const c = cloudSt();
  // accesso veloce (1 secondo, senza domande) al massimo ogni 10 minuti; se Google chiede qualcosa, si aspetta il tocco sulla nuvola
  if (!c.silentFail && navigator.onLine !== false && Date.now() - (c.bounce || 0) > 600000) { cloudSet({bounce: Date.now()}); setTimeout(() => cloudLogin(true), splashT); }
}
function cloudAfterDone(){
  if (cloudOn() && !token() && cloudPending() && !cloudSt().silentFail && navigator.onLine !== false && Date.now() - (cloudSt().bounce || 0) > 60000) {
    cloudSet({bounce: Date.now()}); setTimeout(() => cloudLogin(true), 300);
  }
}
window.addEventListener('online', () => cloudOn() && token() && cloudSync(true));
document.addEventListener('visibilitychange', () => { if (!document.hidden && cloudOn() && token()) cloudSync(true); });

async function gapi(method, url, body, type){
  const r = await fetch(url, {method, headers: Object.assign({Authorization: 'Bearer ' + token()}, type ? {'Content-Type': type} : {}), body});
  if (r.status === 401) { localStorage.removeItem(TK); throw new Error('login'); }
  if (!r.ok) {
    let why = ''; try { const j = await r.json(); why = [j.error?.message, ...(j.error?.errors || []).map(e => e.reason), ...(j.error?.details || []).map(d => d.reason)].filter(Boolean).join(' '); } catch(e) {}
    const err = new Error('drive ' + r.status); err.why = why; throw err;
  }
  return r;
}
// unisce i dati del cloud con quelli del telefono; vince la modifica più recente
function cloudMerge(R){
  R = cObj(R);
  const del = {...S.deleted};
  Object.entries(cObj(R.deleted)).forEach(([k, v]) => { if (RX_ID.test(k) && typeof v === 'number' && isFinite(v)) del[k] = Math.max(del[k] || 0, v); });
  const join = (loc, rem, clean) => {
    const m = new Map(loc.map(x => [x.id, x]));
    (Array.isArray(rem) ? rem : []).map(clean).filter(Boolean).forEach(x => { const l = m.get(x.id); if (!l || (x.updated || 0) > (l.updated || 0)) m.set(x.id, x); });
    return [...m.values()].filter(x => !(del[x.id] >= (x.updated || 0)));
  };
  S.days = join(S.days, R.days, cleanDay);
  S.lavori = join(S.lavori, R.lavori, cleanLav);
  S.deleted = del;
  const rs = cObj(R.settings);
  if (typeof rs.updated === 'number' && rs.updated > (S.settings.updated || 0)) { cleanSettings(rs); S.settings.updated = rs.updated; }
  migrate(); // giornate di un lavoro che non c'è più: nuovo lavoro, mai perse
}
async function cloudSync(quiet){
  if (!cloudOn() || cloudBusy) return;
  if (!token()) { if (!quiet) cloudLogin(false); return; }
  clearTimeout(cloudT); cloudBusy = true; cloudPaint();
  try {
    let id = cloudSt().fileId, remote = null;
    if (!id) {
      const r = await gapi('GET', 'https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&fields=files(id,modifiedTime)&q=' + encodeURIComponent(`name='${DRIVE_FILE}' and trashed=false`));
      id = (await r.json()).files?.[0]?.id || null;
    }
    if (id) {
      try { remote = await (await gapi('GET', `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media`)).json(); }
      catch(e) { if (e.message !== 'drive 404') throw e; id = null; }
    }
    const before = docHash(), curId = cur?.id;
    if (remote) cloudMerge(remote);
    const body = JSON.stringify(cloudDoc());
    const remoteHash = remote ? hashStr(JSON.stringify(cObj(remote).days ? [remote.days, remote.lavori, remote.deleted, SYNC_SET.map(k => cObj(remote.settings)[k])] : 0)) : '';
    if (!id) {
      const b = 'orari' + nuovaChiave();
      const multi = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name: DRIVE_FILE, parents: ['appDataFolder']})}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--`;
      id = (await (await gapi('POST', 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', multi, 'multipart/related; boundary=' + b)).json()).id;
    } else if (docHash() !== remoteHash) {
      await gapi('PATCH', `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(id)}?uploadType=media`, body, 'application/json');
    }
    cloudBusy = false;
    localStorage.setItem(KEY, JSON.stringify(S));
    cloudSet({fileId: id, last: Date.now(), hash: docHash()});
    if (docHash() !== before) { // arrivate modifiche da un altro dispositivo
      if (curId) { cur = getDay(curId); if (!cur) { toast('Questa giornata è stata eliminata su un altro dispositivo'); backTo('#/'); } else if (!document.activeElement?.dataset?.f) renderEditKeep(); }
      else route();
    }
    if (!quiet) toast('Salvato su Google Drive');
  } catch(e) {
    cloudBusy = false;
    if (e.message === 'login') { if (!quiet) cloudLogin(false); }
    else if (/accessNotConfigured|SERVICE_DISABLED|has not been used|is disabled/i.test(e.why || '')) toast('❌ La Google Drive API non è abilitata nel progetto: apri console.cloud.google.com, scegli il progetto Wrap Time, cerca "Google Drive API" e premi Abilita. Poi aspetta 2-3 minuti e tocca la nuvola.', 12000);
    else if (/insufficient|scope/i.test(e.why || '')) { toast('Serve il permesso per Google Drive: accedi di nuovo e lascia la spunta', 6000); localStorage.removeItem(TK); cloudPaint(); }
    else if (!quiet) toast(navigator.onLine === false ? 'Sei offline: salverò su Drive quando torna la rete' : `❌ Google Drive ha risposto con un errore${e.message.startsWith('drive') ? ' (' + e.message.slice(6) + ')' : ''}${e.why ? ': ' + e.why.slice(0, 160) : ''}`, 9000);
  }
  cloudPaint();
}
function cloudCard(){
  const on = cloudOn(), id = S.settings.driveId || '';
  const origin = location.origin, redirect = new URL('oauth.html', location.href).href;
  return `<div class="card2">
      <h3>${ic('cloud','').replace('<svg','<svg style="width:18px;height:18px;vertical-align:-3px;color:var(--acc)"')} Cloud · Google Drive</h3>
      ${on ? `<p id="cloudstato">${esc(cloudStato())}</p>
      <p style="color:var(--muted)">Ogni modifica viene salvata da sola sul tuo Google Drive, in un file privato che vede solo questa app. Sull'altro telefono o sul computer apri l'app, collega lo stesso account e ritrovi tutto.</p>
      <div class="acts"><button class="btn sm" data-a="cloudsync">${ic('cloud')} Sincronizza ora</button><button class="btn sm ghost" data-a="cloudoff">Scollega</button></div>`
      : `<p>Salva tutti i dati (lavori, giornate, spese, impostazioni) sul tuo Google Drive, in automatico. Premi il tasto, scegli il tuo account Google e consenti l'accesso: i dati vanno in una cartella privata del tuo Drive che vede solo Wrap Time.</p>
      <p style="color:var(--muted)">Se compare "Google non ha verificato questa app": tocca <b>Avanzate → Vai a Wrap Time</b>.</p>
      <details class="pick"><summary>Avanzate: usa un tuo progetto Google</summary>
        <p style="color:var(--muted)">Non serve. Solo se vuoi usare un tuo ID client OAuth (origine <code>${esc(origin)}</code>, reindirizzamento <code>${esc(redirect)}</code>):</p>
        <div class="box"><input id="driveid" value="${esc(id === DEF_CLIENT ? '' : id)}" placeholder="vuoto = ID di Wrap Time" autocomplete="off" spellcheck="false"></div>
      </details>
      <div class="acts" style="margin-top:12px"><button class="btn sm pri" data-a="cloudon">${ic('cloud')} Collega Google Drive</button></div>`}
    </div>`;
}

/* ================= IMPOSTAZIONI ================= */
function renderSettings(){
  $('#hdr').innerHTML = `<button class="ib" data-a="back" aria-label="Indietro">${ic('back')}</button><h1>Impostazioni</h1>`;
  $('#bar').innerHTML = '';
  const st = S.settings;
  $('#app').innerHTML = `
    <div class="card2">
      <h3>Straordinari</h3>
      <label class="sub">Nome (nel foglio Excel)</label>
      <div class="box"><input data-f="set.nome" value="${esc(st.nome || '')}" placeholder="Nome e cognome" autocomplete="name"></div>
      <label class="sub" style="margin-top:14px">Tariffa oraria</label>
      <div class="seg">${['10', '15'].map(v => `<button class="${num(st.strTariffa) === +v ? 'on' : ''}" data-a="strtar" data-v="${v}">${v} €</button>`).join('')}</div>
      <label class="sub" style="margin-top:14px">Bonus ore al mese</label>
      <div class="step"><button data-a="strbon" data-d="-5" aria-label="Meno 5" ${num(st.strBonus) <= 0 ? 'disabled' : ''}>−</button><b>${esc(fmtD(num(st.strBonus)))}</b><button data-a="strbon" data-d="5" aria-label="Più 5">+</button></div>
    </div>

    <div class="card2">
      <h3>Voci predefinite</h3>
      <p>Orari: ${st.defOrari.map(k => esc(OK[k]?.l)).filter(Boolean).join(', ') || '—'}</p>
      <p>Spese: ${st.defSpese.map(k => esc(SPESE.find(s => s.k === k)?.l)).filter(Boolean).join(', ') || '—'}</p>
      <p style="color:var(--muted)">Per cambiarle: apri una giornata, scegli le voci e tocca ⋮ → <i>Usa queste voci come predefinite</i>.</p>
      <button class="btn sm ghost" data-a="resetdef">Ripristina voci di fabbrica</button>
    </div>

${cloudCard()}

    <div class="card2">
      <h3>Esporta e backup</h3>
      <p>Il CSV si apre con Google Sheets (File → Importa) o Excel. Il backup serve per spostare i dati su un altro telefono.</p>
      <div class="acts">
        <button class="btn sm" data-a="csvall">${ic('dl')} CSV di tutto (${S.days.length})</button>
        <button class="btn sm" data-a="backup">${ic('dl')} Backup</button>
        <button class="btn sm" data-a="restore">${ic('up')} Ripristina</button>
      </div>
      <input type="file" id="restoreFile" accept="application/json,.json" hidden>
      <button class="btn sm ghost" data-a="impold" style="margin-top:10px;width:100%">${ic('up')} Importa dalla vecchia app (CSV o Excel)</button>
      <input type="file" id="impFile" accept=".csv,text/csv,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>
      <p style="color:var(--muted)">Senza cloud i dati sono salvati solo nel browser di questo dispositivo: collega Google Drive (qui sopra) o fai un backup per non perderli.</p>
    </div>`;
}

/* ================= AVVIO ================= */
// pagina di caricamento: completa solo alla prima apertura (non al ritorno dall'accesso Google)
const splash = document.getElementById('splash');
let splashT = 0;
if (splash) {
  if (sessionStorage.getItem('orari-splash') || matchMedia('(prefers-reduced-motion: reduce)').matches) splash.remove();
  else { sessionStorage.setItem('orari-splash', '1'); splashT = 1500; setTimeout(() => { splash.classList.add('out'); setTimeout(() => splash.remove(), 500); }, 1500); }
}
migrate();
route();
cloudStart();
if ('serviceWorker' in navigator) {
  // quando arriva una versione nuova dell'app, la pagina si ricarica da sola (una volta)
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !window.__ricaricata) { window.__ricaricata = true; saveNow(); location.reload(); } });
  navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});
}
