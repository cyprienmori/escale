// Escale — démo : faux Firebase en mémoire (aucune donnée envoyée), avec données d'exemple et parrains qui répondent.
// Imite la petite partie des SDK Auth et Firestore qu'utilise app.js.

/* ---------- Horloge, identifiants ---------- */
export class Timestamp {
  constructor(ms) { this.ms = ms; }
  toDate() { return new Date(this.ms); }
  toMillis() { return this.ms; }
  static now() { return new Timestamp(Date.now()); }
  static fromDate(d) { return new Timestamp(d.getTime()); }
}
const rid = () => Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 8);
const TS = { __ts: true }, isTS = v => v && v.__ts;
export const serverTimestamp = () => TS;
export const arrayUnion = (...v) => ({ __union: v });
export const arrayRemove = (...v) => ({ __remove: v });
const clone = v => v instanceof Timestamp ? v : Array.isArray(v) ? v.map(clone) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)])) : v;

/* ---------- Stockage et écouteurs ---------- */
const store = new Map(); // chemin -> données
const listeners = new Set();
let pending = false;
function changed() {
  if (pending) return; pending = true;
  queueMicrotask(() => { pending = false; listeners.forEach(l => l.fire()); });
}
function resolve(v, prev) {
  if (isTS(v)) return Timestamp.now();
  if (v && v.__union) return [...(prev || []), ...v.__union.filter(x => !(prev || []).includes(x))];
  if (v && v.__remove) return (prev || []).filter(x => !v.__remove.includes(x));
  if (v && typeof v === 'object' && !(v instanceof Timestamp) && !Array.isArray(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolve(x, prev?.[k])]));
  return v;
}
function write(path, data, merge) {
  const prev = store.get(path);
  if (!merge) { store.set(path, resolve(clone(data))); }
  else {
    if (!prev) throw Object.assign(new Error('not-found'), { code: 'not-found' });
    const next = clone(prev);
    for (const [k, v] of Object.entries(data)) {
      const parts = k.split('.'); let o = next;
      for (const p of parts.slice(0, -1)) { o[p] = o[p] && typeof o[p] === 'object' ? o[p] : {}; o = o[p]; }
      const last = parts.at(-1); o[last] = resolve(v, o[last]);
    }
    store.set(path, next);
  }
  changed();
  bot(path);
}

/* ---------- API Firestore ---------- */
export const initializeFirestore = () => ({ db: true });
export const getFirestore = () => ({ db: true });
export const persistentLocalCache = () => ({});
export const persistentMultipleTabManager = () => ({});
export function collection(base, ...segs) { const root = base?.type === 'doc' ? base.path : ''; return { type: 'col', path: [root, ...segs].filter(Boolean).join('/') }; }
export function doc(base, ...segs) {
  if (base?.type === 'col' && !segs.length) { const id = rid(); return { type: 'doc', path: base.path + '/' + id, id }; }
  const root = base?.type === 'col' || base?.type === 'doc' ? base.path : '';
  const path = [root, ...segs].filter(Boolean).join('/');
  return { type: 'doc', path, id: path.split('/').at(-1) };
}
export const where = (f, op, v) => ({ kind: 'where', f, op, v });
export const orderBy = f => ({ kind: 'order', f });
export const limit = n => ({ kind: 'limit', n });
export const query = (col, ...cs) => ({ type: 'query', path: col.path, cs });
const snapDoc = (path, d) => ({ id: path.split('/').at(-1), ref: { type: 'doc', path }, exists: () => d !== undefined, data: () => clone(d) });
const ms = v => v instanceof Timestamp ? v.ms : v;
function runQuery(q) {
  const depth = q.path.split('/').length + 1;
  let rows = [...store.entries()].filter(([p]) => p.startsWith(q.path + '/') && p.split('/').length === depth);
  for (const c of q.cs || []) {
    if (c.kind === 'where') rows = rows.filter(([, d]) => c.op === '==' ? d[c.f] === c.v : (d[c.f] || []).includes(c.v));
    if (c.kind === 'order') rows.sort((a, b) => ms(a[1][c.f]) - ms(b[1][c.f]));
    if (c.kind === 'limit') rows = rows.slice(0, c.n);
  }
  return { docs: rows.map(([p, d]) => snapDoc(p, d)) };
}
export async function getDocs(q) { return runQuery(q.type === 'query' ? q : { path: q.path, cs: [] }); }
export async function getDoc(ref) { return snapDoc(ref.path, store.get(ref.path)); }
export async function setDoc(ref, data) { write(ref.path, data, false); }
export async function updateDoc(ref, data) { write(ref.path, data, true); }
export async function addDoc(col, data) { const r = doc(col); write(r.path, data, false); return r; }
export async function deleteDoc(ref) { store.delete(ref.path); changed(); }
export function writeBatch() {
  const ops = [];
  return { set: (r, d) => ops.push(() => write(r.path, d, false)), update: (r, d) => ops.push(() => write(r.path, d, true)), commit: async () => ops.forEach(f => f()) };
}
export function onSnapshot(target, cb) {
  const l = { fire: () => cb(target.type === 'doc' ? snapDoc(target.path, store.get(target.path)) : runQuery(target)) };
  listeners.add(l); queueMicrotask(l.fire);
  return () => listeners.delete(l);
}

/* ---------- API Auth ---------- */
let current = null; const authCbs = new Set();
const fireAuth = () => queueMicrotask(() => authCbs.forEach(cb => cb(current)));
export const initializeApp = () => ({});
export const getApp = () => ({});
export const getAuth = () => ({ get currentUser() { return current; }, languageCode: 'fr' });
export function onAuthStateChanged(a, cb) { authCbs.add(cb); queueMicrotask(() => cb(current)); return () => authCbs.delete(cb); }
export async function createUserWithEmailAndPassword(a, email, pw) {
  if (pw.length < 8) throw { code: 'auth/weak-password' };
  current = { uid: 'u-' + rid(), email, displayName: '', delete: async () => {} }; fireAuth(); return { user: current };
}
export async function signInWithEmailAndPassword() { current = { uid: ME, email: 'lea@demo', displayName: 'Léa' }; fireAuth(); return { user: current }; }
export async function sendPasswordResetEmail() {}
export async function signOut() { current = null; fireAuth(); }
export async function updateProfile(u, p) { Object.assign(u, p); }
export const EmailAuthProvider = { credential: (email, pw) => ({ email, pw }) };
export async function reauthenticateWithCredential(u, c) { if (!c.pw) throw { code: 'auth/invalid-credential' }; }
export async function deleteUser() { current = null; fireAuth(); }

/* ---------- Portraits dessinés (pas de vraies personnes) ---------- */
function portrait(bg, skin, hair, shirt, style) {
  const c = document.createElement('canvas'); c.width = c.height = 360; const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 360, 360); grd.addColorStop(0, bg[0]); grd.addColorStop(1, bg[1]);
  g.fillStyle = grd; g.fillRect(0, 0, 360, 360);
  g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(300, 60, 70, 0, 7); g.fill();
  if (style === 'long') { g.fillStyle = hair; g.beginPath(); g.ellipse(180, 190, 92, 120, 0, 0, 7); g.fill(); }
  g.fillStyle = shirt; g.beginPath(); g.ellipse(180, 380, 150, 110, 0, 0, 7); g.fill();
  g.fillStyle = skin; g.fillRect(155, 220, 50, 50);
  g.beginPath(); g.ellipse(180, 165, 66, 78, 0, 0, 7); g.fill();
  g.fillStyle = hair; g.beginPath();
  if (style === 'short') g.ellipse(180, 112, 70, 42, 0, Math.PI, 0);
  else if (style === 'curly') { for (let i = 0; i < 9; i++) { g.moveTo(130 + i * 12 + 22, 105); g.arc(130 + i * 12, 105 + (i % 2) * 8, 22, 0, 7); } }
  else if (style === 'bun') { g.ellipse(180, 112, 70, 40, 0, Math.PI, 0); g.moveTo(205, 60); g.arc(180, 60, 26, 0, 7); }
  else g.ellipse(180, 118, 72, 50, 0, Math.PI, 0);
  g.fill();
  g.fillStyle = 'rgba(42,20,36,.75)'; g.beginPath(); g.arc(156, 170, 5, 0, 7); g.arc(204, 170, 5, 0, 7); g.fill();
  g.strokeStyle = 'rgba(42,20,36,.6)'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.arc(180, 195, 18, 0.2, Math.PI - 0.2); g.stroke();
  return c.toDataURL('image/jpeg', 0.85);
}

/* ---------- Données d'exemple ---------- */
const ME = 'demo-lea';
const at = (days, h, m = 0) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); return Timestamp.fromDate(d); };
const ago = min => new Timestamp(Date.now() - min * 60000);
const P = [
  { id: 'tom', name: 'Tom', city: 'angers', gouts: ['Poterie', 'Concerts live', 'Vélo', 'Brunchs', 'Bière craft', 'Jazz'], bio: "À Angers depuis 6 ans. Poterie le mardi, concerts au Chabada le week-end. Je connais tous les bons brunchs du centre.", spot: 'Le Chabada', art: [['#ffd66b', '#ff9f6b'], '#f1c3a0', '#3b2417', '#2e5bff', 'short'], meet: ['Samedi à 15h', 'Café des Bords de Maine'] },
  { id: 'ines', name: 'Inès', city: 'angers', gouts: ['Escalade', 'Jeux de société', 'Indie', 'Chats', 'Séries', 'Quiz'], bio: "Arrivée de Lille il y a 4 ans. Je grimpe trois fois par semaine et j'organise un quiz au bar chaque mois.", spot: 'Place du Ralliement', art: [['#d9d2ff', '#ff8fb3'], '#c58c62', '#1d1210', '#19c39b', 'curly'], meet: ['Jeudi à 19h', 'Bar à jeux, rue Saint-Laud'] },
  { id: 'karim', name: 'Karim', city: 'angers', gouts: ['Course à pied', 'Rap français', 'Marchés', 'Chiens', 'Foot', 'Cuisine'], bio: "Je cours tous les dimanches au lac de Maine avec mon chien Pixel. Toujours partant pour un foot le jeudi.", spot: 'Lac de Maine', art: [['#9fe8d2', '#2e5bff'], '#9a6a48', '#120c0a', '#d6336c', 'short'], meet: ['Dimanche à 10h', 'Lac de Maine, côté plage'] },
  { id: 'margaux', name: 'Margaux', city: 'angers', gouts: ['Expos', 'Photo', 'Brunchs', 'Yoga', 'Musées', 'Lecture', 'Vin'], bio: "Je travaille au musée des Beaux-Arts : j'ai toujours une expo à te conseiller, et un bar à vin pour en parler après.", spot: 'Musée des Beaux-Arts', art: [['#ffe0ea', '#e8457c'], '#f3d2bd', '#a8552d', '#2a1424', 'long'], meet: ['Mercredi à 18h', 'Musée des Beaux-Arts'] },
  { id: 'sacha', name: 'Sacha', city: 'angers', gouts: ['Jeux vidéo', 'Anime', 'Escape game', 'Street food', 'Concerts live', 'Électro'], bio: "Angevin de naissance. Soirées jeux, escape games et festivals l'été : je t'emmène où ça bouge.", spot: 'Quartier Doutre', art: [['#ffd66b', '#19c39b'], '#e9b48f', '#6c4cff', '#2a1424', 'bun'], meet: ['Vendredi à 20h', 'Escape game, place Molière'] },
  { id: 'lucas', name: 'Lucas', city: 'lyon', gouts: ['Escalade', 'Jazz', 'Vélo', 'Apéros'], bio: "Sur les pentes de la Croix-Rousse depuis 8 ans.", spot: 'La Croix-Rousse', art: [['#d9d2ff', '#6c4cff'], '#f1c3a0', '#5a3a22', '#ffd66b', 'short'], meet: ['Samedi à 11h', 'Marché de la Croix-Rousse'] },
  { id: 'chloe', name: 'Chloé', city: 'lyon', gouts: ['Électro', 'Brunchs', 'Cinéma', 'Chats'], bio: "Les meilleurs brunchs de la Guillotière, c'est moi qui te les montre.", spot: 'La Guillotière', art: [['#ffe0ea', '#ffd66b'], '#f3d2bd', '#2a1424', '#19c39b', 'long'], meet: ['Dimanche à 11h', 'Place Mazagran'] },
  { id: 'jeanne', name: 'Jeanne', city: 'paris', gouts: ['Expos', 'Indie', 'Vélo', 'Brunchs'], bio: "Je vis le long du canal Saint-Martin et je fais tout à vélo.", spot: 'Canal Saint-Martin', art: [['#9fe8d2', '#ffd66b'], '#c58c62', '#1d1210', '#d6336c', 'curly'], meet: ['Samedi à 16h', 'Écluse des Récollets'] },
];
const M = [
  { id: 'nina', name: 'Nina', gouts: ['Jeux de société', 'Échecs', 'Café', 'Lecture'], art: [['#d9d2ff', '#9fe8d2'], '#f3d2bd', '#2a1424', '#e8457c', 'bun'], reply: ['Trop bien ! Tu as déjà joué au go ?', 'On se dit mardi 19h devant le club ?'] },
  { id: 'theo', name: 'Théo', gouts: ['Kayak', 'Randonnée', 'Camping', 'Photo'], art: [['#9fe8d2', '#2e5bff'], '#e9b48f', '#5a3a22', '#ffd66b', 'short'], reply: ['Génial ! Tu as déjà fait du kayak ?', 'Je loue deux kayaks, tu n’as rien à prévoir.'] },
  { id: 'yasmine', name: 'Yasmine', gouts: ['Couture', 'Brocantes', 'Mode', 'Bénévolat'], art: [['#ffe0ea', '#ffd66b'], '#9a6a48', '#120c0a', '#19c39b', 'long'], reply: ['Ah super ! Tu couds un peu ?', 'Rendez-vous à l’entrée, je porterai un béret jaune.'] },
  { id: 'malo', name: 'Malo', gouts: ['Jazz', 'Concerts live', 'Vin', 'Cinéma'], art: [['#ffd66b', '#ff8fb3'], '#f1c3a0', '#3b2417', '#2a1424', 'curly'], reply: ['Cool ! Tu connais le Joker’s Pub ?', 'Le concert commence à 21h, on se retrouve 20h45 ?'] },
];
const REPLIES = {
  tom: ["Salut Léa ! Bienvenue à Angers 🙂 Tu es arrivée quand ?", "Top ! Le samedi je suis souvent au Café des Bords de Maine, ça te dit de passer ?"],
  ines: ["Hello ! Je me souviens de mes premières semaines ici. Tu grimpes ?", "On fait un quiz jeudi, viens avec nous !"],
  karim: ["Yo ! Tu cours ? On fait le tour du lac dimanche matin.", "Pixel sera là aussi, il adore les nouveaux."],
  margaux: ["Coucou ! Tu aimes les expos ? Il y en a une super en ce moment.", "Mercredi en fin de journée c'est calme, parfait pour une visite."],
  sacha: ["Salut ! Bienvenue ! Tu es plutôt jeux ou concerts ?", "Vendredi on fait un escape game, il reste une place."],
};
function seed() {
  for (const p of P) {
    const [bg, skin, hair, shirt, style] = p.art;
    store.set('users/' + p.id, { name: p.name, city: p.city, gouts: p.gouts, bio: p.bio, spot: p.spot, motivation: '', photo: portrait(bg, skin, hair, shirt, style), role: 'parrain', parrainStatus: 'approved', createdAt: new Timestamp(Date.now() - (200 + P.indexOf(p) * 40) * 864e5) });
  }
  for (const m of M) {
    const [bg, skin, hair, shirt, style] = m.art;
    store.set('users/' + m.id, { name: m.name, city: 'angers', gouts: m.gouts, bio: '', spot: '', motivation: '', photo: portrait(bg, skin, hair, shirt, style), role: 'membre', parrainStatus: 'none', createdAt: new Timestamp(Date.now() - 30 * 864e5) });
  }
  const rq = [
    ['Tester le club de go de la rue Bressigny', 2, 19, 'Rue Bressigny', 'Jeux de société', 'nina', 'Ils accueillent les débutants le mardi. Je n’ose pas y aller seule !', 2, ['sacha']],
    ['Sortie kayak sur la Maine', 5, 10, 'Base nautique du lac de Maine', 'Kayak', 'theo', 'Balade tranquille de 2h, je loue les kayaks.', 3, []],
    ['Atelier de reliure à la Fabrique', null, null, 'Quartier Saint-Serge', 'Couture', 'yasmine', 'Un atelier de 3h pour fabriquer son carnet. Date à caler ensemble !', 1, []],
    ['Concert de jazz manouche dans un petit bar', 1, 21, 'Joker’s Pub', 'Jazz', 'malo', 'Pas annoncé dans les agendas, c’est un ami qui joue.', 2, ['margaux']],
    ['Brocante du dimanche matin', 6, 8, 'Place Imbach', 'Brocantes', 'yasmine', '', 2, ['nina']],
  ];
  rq.forEach(([title, d, h, where, gout, author, details, spots, joined], i) => store.set('requests/r' + i, { title, at: d === null ? null : at(d, h), where, gout, authorId: author, details, spots, joined, city: 'angers', status: 'open', createdAt: new Timestamp(Date.now() - (i + 1) * 5 * 36e5) }));
  // Actus du coin, comme les écrirait l'IA (fictives ici)
  const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  store.set('news/angers', { updatedAt: new Timestamp(Date.now() - 6 * 36e5), items: [
    { title: 'Marché de créateurs aux Halles', summary: 'Une trentaine d’artisans du coin, du café et de la musique : parfait pour flâner un samedi.', where: 'Place Louis-Imbach', date: day(1), time: '10h00', price: 'Gratuit', category: 'marche', url: 'https://example.com/demo/marche' },
    { title: 'Concert indie pop au Chabada', summary: 'Un groupe nantais qui monte, en ouverture une jeune artiste angevine.', where: 'Le Chabada', date: day(2), time: '20h30', price: '14 €', category: 'concert', url: 'https://example.com/demo/concert' },
    { title: 'Run du lac de Maine', summary: 'Footing collectif de 6 km, tous niveaux, suivi d’un café offert.', where: 'Lac de Maine, parking Nord', date: day(3), time: '09h30', price: 'Gratuit', category: 'sport', url: 'https://example.com/demo/run' },
    { title: 'Expo photo « La Loire en hiver »', summary: 'Des tirages grand format pris au fil du fleuve, entrée libre le week-end.', where: 'Collégiale Saint-Martin', date: day(0), endDate: day(9), time: null, price: 'Gratuit', category: 'expo', url: 'https://example.com/demo/expo' },
    { title: 'Atelier initiation à la céramique', summary: 'Deux heures pour façonner son premier bol, matériel fourni.', where: 'Quartier Doutre', date: day(4), time: '18h30', price: '25 €', category: 'atelier', url: 'https://example.com/demo/ceramique' },
  ] });
  store.set('users/' + ME, { name: 'Léa', city: 'angers', gouts: ['Concerts live', 'Brunchs', 'Escalade', 'Jazz', 'Expos', 'Kitesurf'], bio: 'Arrivée de Rennes en septembre. Je cherche des gens pour grimper et aller à des concerts.', spot: 'Les bords de Maine', motivation: '', photo: portrait(['#ffe0ea', '#d6336c'], '#f3d2bd', '#6b3a1e', '#ffd66b', 'long'), role: 'membre', parrainStatus: 'none', createdAt: new Timestamp(Date.now() - 12 * 864e5) });
  const ev = [
    ['Apéro au bord de la Maine', 0, 19, 'Quai Ligny', 'tom', 'On se retrouve en bas des escaliers, j’apporte de quoi grignoter.', ['karim', 'margaux', 'sacha']],
    ['Soirée jeux de société', 1, 19, 'Bar à jeux, rue Saint-Laud', 'ines', 'Débutants bienvenus, on explique les règles !', ['tom']],
    ['Footing au lac de Maine', 3, 10, 'Lac de Maine, côté plage', 'karim', '7 km tranquilles, on attend tout le monde.', []],
    ['Visite de l’expo du moment', 4, 18, 'Musée des Beaux-Arts', 'margaux', 'Gratuit le premier mercredi du mois.', ['ines']],
    ['Escape game entre nouveaux', 5, 20, 'Place Molière', 'sacha', 'Équipe de 5, il reste 3 places.', ['tom', 'karim']],
    ['Brunch du dimanche', 6, 11, 'Rue Saint-Aubin', 'tom', '', ['margaux']],
  ];
  ev.forEach(([title, d, h, where, host, details, att], i) => store.set('events/e' + i, { title, city: 'angers', at: at(d, h), where, hostId: host, details, attendees: att, createdAt: new Timestamp(Date.now() - (i < 2 ? 3 : 72) * 36e5) }));
  // Une rencontre déjà confirmée avec Tom
  const c1 = ['demo-lea', 'tom'].sort().join('_');
  store.set('conversations/' + c1, { members: ['demo-lea', 'tom'].sort(), lastText: "C'est d'accord pour samedi à 15h !", lastAt: ago(60 * 20), lastFrom: ME, readAt: { [ME]: ago(60 * 20), tom: ago(60 * 19) }, meeting: { when: 'Samedi à 15h', where: 'Café des Bords de Maine', by: 'tom', status: 'accepted' } });
  [[ME, "Salut Tom ! Je viens d'arriver à Angers.", 60 * 26], ['tom', REPLIES.tom[0], 60 * 25.5], [ME, 'Il y a deux semaines, de Rennes !', 60 * 25], ['tom', 'Je te propose de se retrouver : Samedi à 15h, Café des Bords de Maine.', 60 * 21], [ME, "C'est d'accord pour samedi à 15h !", 60 * 20]]
    .forEach(([from, text, m], i) => store.set(`conversations/${c1}/messages/m${i}`, { from, text, createdAt: ago(m) }));
  // Un message non lu d'Inès
  const c2 = ['demo-lea', 'ines'].sort().join('_');
  store.set('conversations/' + c2, { members: ['demo-lea', 'ines'].sort(), lastText: 'On fait un quiz jeudi, viens avec nous !', lastAt: ago(14), lastFrom: 'ines', readAt: { [ME]: ago(90) } });
  [[ME, 'Salut Inès ! Tu grimpes où à Angers ?', 100], ['ines', 'Salut ! À la salle près de la gare, on y va le mardi soir.', 95], ['ines', 'On fait un quiz jeudi, viens avec nous !', 14]]
    .forEach(([from, text, m], i) => store.set(`conversations/${c2}/messages/m${i}`, { from, text, createdAt: ago(m) }));
  current = { uid: ME, email: 'lea@demo', displayName: 'Léa' };
}

/* ---------- Parrains qui répondent, candidature validée ---------- */
function bot(path) {
  const parts = path.split('/');
  if (parts[0] === 'conversations' && parts[2] === 'messages') {
    const m = store.get(path); if (!current || m.from !== current.uid) return;
    const cid = parts[1], conv = store.get('conversations/' + cid), other = conv.members.find(x => x !== current.uid);
    const mem = M.find(x => x.id === other);
    const p = P.find(x => x.id === other) || (mem && { id: mem.id, meet: null }); if (!p) return;
    const mine = [...store.keys()].filter(k => k.startsWith(`conversations/${cid}/messages/`)).map(k => store.get(k)).filter(x => x.from === current.uid).length;
    const lines = mem ? mem.reply : REPLIES[p.id] || ['Avec plaisir !', 'À très vite !'];
    setTimeout(() => {
      const say = text => { write(`conversations/${cid}/messages/${rid()}`, { from: p.id, text, createdAt: TS }, false); write('conversations/' + cid, { lastText: text, lastAt: TS, lastFrom: p.id }, true); };
      if (mine === 1) say(lines[0]);
      else if (mine === 2 && !conv.meeting && !p.meet) say(lines[1]);
      else if (mine === 2 && !conv.meeting) {
        say(lines[1]);
        setTimeout(() => { write('conversations/' + cid, { meeting: { when: p.meet[0], where: p.meet[1], by: p.id, status: 'proposed' } }, true); say(`Je te propose de se retrouver : ${p.meet[0]}, ${p.meet[1]}.`); }, 1200);
      } else say(['Super !', 'Avec plaisir 🙂', 'Ça marche, à très vite !', 'Hâte de te rencontrer !'][mine % 4]);
    }, 1400);
  }
  if (parts[0] === 'users' && current && parts[1] === current.uid) {
    const u = store.get(path);
    if (u?.parrainStatus === 'pending') setTimeout(() => { const v = store.get(path); if (v?.parrainStatus === 'pending') write(path, { role: 'parrain', parrainStatus: 'approved' }, true); }, 2500);
  }
}

seed();
