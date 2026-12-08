// Escale v2 — appli web (Firebase Auth + Firestore)
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  sendPasswordResetEmail, signOut, updateProfile, deleteUser, reauthenticateWithCredential, EmailAuthProvider,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, getDoc, setDoc, updateDoc, addDoc, deleteDoc, collection,
  query, where, onSnapshot, orderBy, limit, serverTimestamp, arrayUnion, arrayRemove, Timestamp, writeBatch, getDocs,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const fb = initializeApp({
  apiKey: 'AIzaSyCu8qSHSCpAW2SXBBdiBBnhrE_glZur4U0',
  authDomain: 'escale-app-2026.firebaseapp.com',
  projectId: 'escale-app-2026',
  storageBucket: 'escale-app-2026.firebasestorage.app',
  messagingSenderId: '171996424383',
  appId: '1:171996424383:web:e578ee96e194925c933e0a',
});
const auth = getAuth(fb);
auth.languageCode = 'fr';
let db;
try { db = initializeFirestore(fb, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
catch (e) { db = initializeFirestore(fb, {}); }

/* ---------- Référentiels ---------- */
const CITIES = [
  { id: 'angers', name: 'Angers', open: true, note: 'Ville test' },
  { id: 'lyon', name: 'Lyon', open: true, note: '' },
  { id: 'paris', name: 'Paris', open: true, note: '10e, 11e et 20e' },
  { id: 'nantes', name: 'Nantes', open: false },
  { id: 'bordeaux', name: 'Bordeaux', open: false },
  { id: 'lille', name: 'Lille', open: false },
  { id: 'autre', name: 'Une autre ville', open: false, note: 'Dis-nous laquelle' },
];
const GOUTS = {
  'Musique': ['Électro', 'Jazz', 'Rap français', 'Indie', 'Rock', 'Pop', 'Classique', 'Reggae', 'Metal', 'Chanson française', 'Concerts live', 'Festivals', 'Karaoké', 'Jouer d’un instrument'],
  'Art & culture': ['Poterie', 'Expos', 'Photo', 'Dessin', 'Peinture', 'Théâtre', 'Danse', 'Street art', 'Musées', 'Lecture', 'Écriture', 'Couture', 'Mode', 'Design'],
  'Écrans': ['Cinéma', 'Séries', 'Anime', 'Jeux vidéo', 'Podcasts', 'YouTube'],
  'Sport': ['Course à pied', 'Escalade', 'Vélo', 'Yoga', 'Foot', 'Basket', 'Tennis', 'Padel', 'Natation', 'Muscu', 'Boxe', 'Randonnée', 'Surf', 'Ski', 'Roller', 'Volley', 'Pilates'],
  'Sorties': ['Apéros', 'Brunchs', 'Bars', 'Soirées', 'Marchés', 'Brocantes', 'Stand-up', 'Quiz', 'Afterwork'],
  'Food': ['Cuisine', 'Pâtisserie', 'Vin', 'Bière craft', 'Café', 'Street food', 'Végétarien', 'Restos'],
  'Jeux': ['Jeux de société', 'Jeux de rôle', 'Escape game', 'Échecs', 'Cartes'],
  'Nature': ['Jardinage', 'Pique-nique', 'Balades', 'Camping', 'Écologie'],
  'Animaux': ['Chiens', 'Chats', 'Chevaux'],
  'Ailleurs': ['Voyages', 'Langues', 'Échanges linguistiques', 'Road trips'],
  'Engagement': ['Bénévolat', 'Associations', 'Politique', 'Féminisme', 'Solidarité'],
  'Bien-être': ['Méditation', 'Spa', 'Développement perso', 'Astrologie'],
  'Tech & idées': ['Tech', 'Entrepreneuriat', 'Sciences', 'Histoire', 'Philo', 'Bricolage'],
};
const ALL_GOUTS = Object.values(GOUTS).flat();
const MAX_GOUTS = 30;

/* ---------- État ---------- */
const S = {
  ready: false, user: null, me: null, isAdmin: false,
  screen: 'welcome',          // welcome | signup | login | reset | city | gouts | photo | wait | app
  tab: 'accueil', view: null,
  ob: { city: '', waitCity: '', gouts: [] },
  f: {}, open: {}, filter: 'tous',
  err: '', busy: false, toast: '',
  parrains: [], events: [], requests: [], news: [], convos: [], messages: [], hosts: {}, pending: [], reports: [],
  rfilter: 'toutes',
};
const subs = {};
const unsub = k => { if (typeof subs[k] === 'function') subs[k](); delete subs[k]; };
const unsubAll = () => Object.keys(subs).forEach(unsub);

/* ---------- Utilitaires ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const P = {
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  msg: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  user: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  check: '<path d="M5 12l5 5L20 7"/>',
  verif: '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m9 12 2 2 4-4"/>',
  group: '<circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  duo: '<circle cx="8.5" cy="12" r="6"/><circle cx="15.5" cy="12" r="6"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
};
const ico = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
const tick = `<svg class="tick" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>`;
const cityName = id => CITIES.find(c => c.id === id)?.name || '';
const val = id => esc(S.f[id] ?? '');
const colorOf = uid => { let h = 0; for (const ch of String(uid)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 4; };
const safePhoto = p => typeof p === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p) ? p : '';
const av = (u, size = '') => {
  const ph = safePhoto(u.photo);
  return `<span class="av c${colorOf(u.id)}${size ? ' ' + size : ''}${u.role === 'parrain' ? ' p' : ''}" aria-hidden="true">${ph ? `<img src="${ph}" alt="">` : esc((u.name || '?')[0])}</span>`;
};
const verif = `<span class="verif">${ico('verif')}Parrain vérifié</span>`;
const toDate = t => t?.toDate ? t.toDate() : (t instanceof Date ? t : null);
const hm = d => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':00', 'h').replace(':', 'h');
function when(d) {
  if (!d) return '';
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const day = new Date(d); day.setHours(0, 0, 0, 0);
  const diff = Math.round((day - today) / 864e5);
  if (diff === 0) return (d.getHours() >= 18 ? 'Ce soir, ' : "Aujourd'hui, ") + hm(d);
  if (diff === 1) return 'Demain, ' + hm(d);
  const s = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' });
  return s[0].toUpperCase() + s.slice(1) + ', ' + hm(d);
}
const msgTime = t => { const d = toDate(t); return d ? hm(d) : ''; };
const myGouts = () => (S.screen === 'app' ? S.me?.gouts : S.ob.gouts) || [];
const has = (list, g) => list.some(x => norm(x) === norm(g));
const common = u => (u.gouts || []).filter(g => has(S.me?.gouts || [], g));
const convId = (a, b) => [a, b].sort().join('_');
const other = c => c.members.find(m => m !== S.user.uid);
const unread = c => c.lastFrom && c.lastFrom !== S.user.uid && (!c.readAt?.[S.user.uid] || toDate(c.lastAt) > toDate(c.readAt[S.user.uid]));

// Illustration légère : une conversation qui démarre
const art = (cls = 'welcome-art') => `<svg class="${cls}" viewBox="0 0 340 250" aria-hidden="true">
  <circle cx="300" cy="40" r="22" fill="var(--soleil)"/>
  <circle cx="34" cy="214" r="10" fill="var(--menthe)"/>
  <circle cx="318" cy="200" r="6" fill="var(--framboise-vif)"/>
  <g><circle cx="46" cy="62" r="24" fill="var(--framboise-soft)"/><circle cx="46" cy="56" r="8" fill="var(--framboise-vif)"/><path d="M32 78a14 12 0 0 1 28 0" fill="var(--framboise-vif)"/>
    <rect x="80" y="34" width="180" height="56" rx="24" fill="var(--surface-raised)" stroke="var(--line)" stroke-width="1.5"/>
    <rect x="102" y="52" width="104" height="8" rx="4" fill="var(--ink)" opacity=".85"/><rect x="102" y="66" width="70" height="8" rx="4" fill="var(--ink-muted)" opacity=".5"/></g>
  <g><circle cx="294" cy="140" r="24" fill="#d9d2ff"/><circle cx="294" cy="134" r="8" fill="#6c4cff"/><path d="M280 156a14 12 0 0 1 28 0" fill="#6c4cff"/>
    <rect x="92" y="112" width="176" height="56" rx="24" fill="var(--framboise)"/>
    <rect x="114" y="130" width="120" height="8" rx="4" fill="var(--on-framboise)" opacity=".95"/><rect x="114" y="144" width="80" height="8" rx="4" fill="var(--on-framboise)" opacity=".6"/></g>
  <g><rect x="80" y="190" width="150" height="44" rx="22" fill="var(--surface-raised)" stroke="var(--menthe)" stroke-width="2"/>
    <circle cx="104" cy="212" r="10" fill="var(--menthe)"/><path d="m99 212 4 4 7-7" stroke="var(--on-accent)" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="124" y="207" width="84" height="10" rx="5" fill="var(--ink)" opacity=".8"/></g>
</svg>`;
let toastT;
function toast(msg) { S.toast = msg; clearTimeout(toastT); toastT = setTimeout(() => { S.toast = ''; render(); }, 2800); render(); }
const errFr = e => ({
  'auth/email-already-in-use': 'Un compte existe déjà avec cet e-mail. Connecte-toi plutôt.',
  'auth/invalid-email': "Cet e-mail n'a pas l'air valide.",
  'auth/weak-password': 'Choisis un mot de passe d’au moins 8 caractères.',
  'auth/invalid-credential': 'E-mail ou mot de passe incorrect.',
  'auth/wrong-password': 'E-mail ou mot de passe incorrect.',
  'auth/user-not-found': 'Aucun compte avec cet e-mail.',
  'auth/too-many-requests': 'Trop d’essais. Réessaie dans quelques minutes.',
  'auth/network-request-failed': 'Pas de connexion. Vérifie ton réseau.',
  'permission-denied': "Cette action n'est pas autorisée.",
  'terms': 'Coche la case pour accepter les conditions d’utilisation.',
  'auth/requires-recent-login': 'Par sécurité, reconnecte-toi puis recommence.',
  'photo': "Cette image n'a pas pu être lue. Essaie une photo JPEG ou PNG.",
}[e?.code] || 'Oups, quelque chose a coincé. Réessaie.');
async function act(fn) {
  if (S.busy) return;
  S.busy = true; S.err = ''; render();
  try { await fn(); } catch (e) { console.error(e); S.err = errFr(e); }
  S.busy = false; render();
}

// Photo : recadrée en carré, réduite à 360 px, JPEG (~30 Ko), stockée dans le profil.
function resizePhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) return reject({ code: 'photo' });
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(img.width, img.height), N = 360;
      const c = document.createElement('canvas'); c.width = c.height = N;
      c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, N, N);
      URL.revokeObjectURL(url);
      let q = 0.82, out = c.toDataURL('image/jpeg', q);
      while (out.length > 90000 && q > 0.4) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
      resolve(out);
    };
    img.onerror = () => reject({ code: 'photo' });
    img.src = url;
  });
}

/* ---------- Installation sur le téléphone ---------- */
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; render(); });
addEventListener('appinstalled', () => { installEvt = null; toast('Escale est installée !'); });
if ('serviceWorker' in navigator && !location.pathname.startsWith('/demo/')) navigator.serviceWorker.register('/sw.js').catch(() => {});
const canInstall = () => !isStandalone() && (installEvt || isIOS());
function installCard(compact) {
  if (!canInstall()) return '';
  if (compact && localStorage.getItem('escale-install-hide')) return '';
  const how = installEvt
    ? `<button class="es-btn es-btn-primary sm" data-act="install">${ico('plus')}Installer Escale</button>`
    : `<p class="small">Sur iPhone : touche <b>Partager</b> (le carré avec une flèche) en bas de Safari, puis <b>« Sur l'écran d'accueil »</b>.</p>`;
  return `<section class="card install">
    <div class="row"><img src="/icons/icon-192.png" alt="" width="44" height="44" style="border-radius:12px"><div class="grow"><p class="body-strong">Installe Escale sur ton téléphone</p>
      <p class="small muted">Une icône sur ton écran d'accueil, en plein écran, comme une vraie appli.</p></div>
      ${compact ? `<button class="iconbtn" data-act="install-hide" aria-label="Masquer">${ico('x')}</button>` : ''}</div>
    ${how}</section>`;
}

/* ---------- Écrans : accueil & compte ---------- */
const logo = `<div class="lockup"><svg aria-hidden="true"><use href="#mark"/></svg><span class="word">escale</span></div>`;
const errBox = () => S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : '';
const busy = label => S.busy ? 'Un instant…' : label;
const field = (id, label, type = 'text', extra = '') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" type="${type}" value="${val(id)}" ${extra}></div>`;
const TERMS_VERSION = '2026-12';
const legalLinks = `<p class="small muted legal-links"><a href="/legal/cgu.html" target="_blank">Conditions</a> · <a href="/legal/confidentialite.html" target="_blank">Confidentialité</a> · <a href="/legal/mentions.html" target="_blank">Mentions légales</a></p>`;
const waitName = () => S.ob.waitCity === 'autre' ? (S.f['wl-city'] || '').trim().replace(/\s+/g, ' ').slice(0, 40) : cityName(S.ob.waitCity);
const steps = n => `<div class="steps" aria-label="Étape ${n} sur 4">${[1, 2, 3, 4].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div>`;

function welcome() {
  return `<main><div class="ob">
    ${logo}${art()}
    <h1 class="display">Nouvelle ville, nouvelles têtes.</h1>
    <p class="body muted">Des parrains qui vivent déjà dans ta ville t'aident à rencontrer du monde. Angers, Lyon et Paris pour commencer.</p>
    <p class="small muted">Gratuit · Made in France <span class="fr-flag" aria-hidden="true"></span></p>
    <p class="punch">Les autres applis t'aident à sortir avec tes amis.<br><strong>Escale t'aide à t'en faire.</strong></p>
  </div></main>
  <div class="foot">
    <button class="es-btn es-btn-primary block" data-act="go" data-to="signup">Créer mon compte</button>
    <button class="es-btn es-btn-ghost" data-act="go" data-to="login">J'ai déjà un compte</button>
    ${legalLinks}
  </div>`;
}
function signup() {
  return `<form data-form="signup" class="contents"><main><div class="ob">
    ${steps(1)}
    <h1 class="h1">Faisons connaissance</h1>
    ${field('name', 'Ton prénom', 'text', 'autocomplete="given-name" maxlength="30" required')}
    ${field('email', 'Ton e-mail', 'email', 'autocomplete="email" required')}
    ${field('password', 'Ton mot de passe', 'password', 'autocomplete="new-password" minlength="8" required')}
    <p class="hint">8 caractères minimum.</p>
    <label class="check"><input type="checkbox" id="terms" ${S.f.terms ? 'checked' : ''} required>
      <span class="small">J'ai 18 ans ou plus et j'accepte les <a href="/legal/cgu.html" target="_blank">conditions d'utilisation</a>. J'ai lu la <a href="/legal/confidentialite.html" target="_blank">politique de confidentialité</a>.</span></label>
    ${errBox()}
  </div></main>
  <div class="foot"><button class="es-btn es-btn-primary block" type="submit">${busy('Continuer')}</button>
    <button class="es-btn es-btn-ghost" type="button" data-act="go" data-to="welcome">Retour</button></div></form>`;
}
function login() {
  return `<form data-form="login" class="contents"><main><div class="ob">
    ${logo}
    <h1 class="h1">Content de te revoir</h1>
    ${field('email', 'Ton e-mail', 'email', 'autocomplete="email" required')}
    ${field('password', 'Ton mot de passe', 'password', 'autocomplete="current-password" required')}
    ${errBox()}
    <button class="es-btn es-btn-ghost" type="button" data-act="go" data-to="reset" style="justify-self:start;padding:0">Mot de passe oublié ?</button>
  </div></main>
  <div class="foot"><button class="es-btn es-btn-primary block" type="submit">${busy('Me connecter')}</button>
    <button class="es-btn es-btn-ghost" type="button" data-act="go" data-to="welcome">Retour</button></div></form>`;
}
function reset() {
  return `<form data-form="reset" class="contents"><main><div class="ob">
    <h1 class="h1">Nouveau mot de passe</h1>
    <p class="body muted">Donne ton e-mail : on t'envoie un lien pour en choisir un nouveau.</p>
    ${field('email', 'Ton e-mail', 'email', 'autocomplete="email" required')}
    ${errBox()}
  </div></main>
  <div class="foot"><button class="es-btn es-btn-primary block" type="submit">${busy('Recevoir le lien')}</button>
    <button class="es-btn es-btn-ghost" type="button" data-act="go" data-to="login">Retour</button></div></form>`;
}
function pickCity() {
  const wait = S.ob.waitCity && CITIES.find(c => c.id === S.ob.waitCity);
  return `<main><div class="ob">
    ${S.me ? '' : steps(2)}
    <h1 class="h1">Ta nouvelle ville</h1>
    <div class="cities" role="group" aria-label="Villes">
      ${CITIES.map(c => `<button class="city" aria-pressed="${S.ob.city === c.id || S.ob.waitCity === c.id}" data-city="${c.id}">
        <span><span class="body-strong">${c.name}</span><br><span class="small muted">${c.open ? (c.note || 'Ouvert') : (c.note || 'Bientôt')}</span></span>
        <svg class="ico tick" viewBox="0 0 24 24" aria-hidden="true">${P.check}</svg></button>`).join('')}
    </div>
    ${wait?.id === 'autre' ? `<div class="hint-box"><p class="body-strong">Escale veut ouvrir partout en France.</p><p class="body">Dis-nous ta ville : on te prévient dès qu'elle ouvre.</p>
      <div class="field" style="margin-top:var(--space-3)"><label for="wl-city">Ta ville</label><input id="wl-city" type="text" maxlength="40" placeholder="Tours, Rennes, Bruxelles…" value="${val('wl-city')}"></div></div>`
    : wait ? `<div class="hint-box"><p class="body-strong">Escale arrive bientôt à ${wait.name}.</p><p class="body">On te prévient en premier.</p></div>` : ''}
    ${errBox()}
  </div></main>
  <div class="foot">
    ${wait ? `<button class="es-btn es-btn-primary block" data-act="waitlist">${busy("M'inscrire sur la liste")}</button>`
           : `<button class="es-btn es-btn-primary block" data-act="city-next">Continuer</button>`}
    ${S.me ? `<button class="es-btn es-btn-ghost" data-act="go" data-to="app">Annuler</button>` : `<button class="es-btn es-btn-ghost" data-act="logout">Me déconnecter</button>`}
  </div>`;
}
// Sélecteur de goûts : recherche, catégories repliables, goûts perso.
function goutsPicker(sel) {
  const q = norm(S.f['g-search'] || '');
  const custom = sel.filter(g => !has(ALL_GOUTS, g));
  const chip = g => `<button class="es-chip" type="button" aria-pressed="${has(sel, g)}" data-gout="${esc(g)}">${tick}${esc(g)}</button>`;
  const cats = Object.entries(GOUTS).map(([cat, list]) => {
    const shown = q ? list.filter(g => norm(g).includes(q)) : list;
    if (!shown.length) return '';
    const n = list.filter(g => has(sel, g)).length;
    const open = q || S.open[cat] ? 'open' : '';
    return `<details class="cat" data-cat="${esc(cat)}" ${open}><summary><span class="label">${esc(cat)}</span>${n ? `<span class="n">${n} choisi${n > 1 ? 's' : ''}</span>` : ''}</summary>
      <div class="chips">${shown.map(chip).join('')}</div></details>`;
  }).join('');
  const exact = q && ALL_GOUTS.concat(sel).some(g => norm(g) === q);
  return `<div class="stack" style="gap:var(--space-3)">
    <p class="small muted">${sel.length} goût${sel.length > 1 ? 's' : ''} choisi${sel.length > 1 ? 's' : ''}${sel.length >= MAX_GOUTS ? ' (maximum atteint)' : ''}</p>
    ${sel.length ? `<div class="chips">${sel.map(g => `<button class="es-chip mini" type="button" aria-pressed="true" data-gout="${esc(g)}" aria-label="Retirer ${esc(g)}">${esc(g)}<svg class="x ico" viewBox="0 0 24 24" aria-hidden="true">${P.x}</svg></button>`).join('')}</div>` : ''}
    <div class="search"><label for="g-search" class="sr">Chercher ou ajouter un goût</label>${ico('search')}
      <input id="g-search" type="search" maxlength="30" placeholder="Chercher ou ajouter un goût" value="${val('g-search')}" autocomplete="off"></div>
    ${q && !exact ? `<button class="es-btn es-btn-secondary sm" type="button" data-act="gout-add" style="justify-self:start">${ico('plus')}Ajouter « ${esc(S.f['g-search'].trim())} »</button>` : ''}
    ${custom.length && !q ? `<div class="cat"><p class="label">Tes goûts perso</p><div class="chips">${custom.map(chip).join('')}</div></div>` : ''}
    <div class="stack" style="gap:0">${cats || (q ? '<p class="body muted">Pas encore dans la liste : ajoute-le !</p>' : '')}</div>
  </div>`;
}
function pickGouts() {
  return `<main><div class="ob">
    ${steps(3)}
    <div><h1 class="h1">Ce qui te fait vibrer</h1>
    <p class="body muted">Coche au moins trois goûts, ou ajoute les tiens. On te présente les parrains qui les partagent.</p></div>
    ${goutsPicker(S.ob.gouts)}${errBox()}
  </div></main>
  <div class="foot">
    <button class="es-btn es-btn-primary block" data-act="finish">${busy(S.ob.gouts.length >= 3 ? 'Continuer' : `Encore ${3 - S.ob.gouts.length} à choisir`)}</button>
    <button class="es-btn es-btn-ghost" data-act="go" data-to="city">Retour</button>
  </div>`;
}
function pickPhoto() {
  const me = S.me ? { ...S.me, id: S.user.uid } : { id: S.user.uid, name: S.user.displayName };
  const ready = !!S.me && !S.busy;
  return `<main><div class="ob">
    ${steps(4)}
    <div><h1 class="h1">Une photo de toi</h1>
    <p class="body muted">Un visage, c'est plus facile pour se reconnaître au premier rendez-vous.</p></div>
    <div class="photo-pick">${av(me)}
      <label class="es-btn es-btn-secondary filebtn">${ico('camera')}${!ready ? 'Un instant…' : me.photo ? 'Changer de photo' : 'Choisir une photo'}<input type="file" accept="image/*" data-photo="1" ${ready ? '' : 'disabled'}></label>
      <p class="hint">Visible par les membres d'Escale uniquement.</p></div>
    ${errBox()}
  </div></main>
  <div class="foot">
    <button class="es-btn es-btn-primary block" data-act="photo-done">${me.photo ? 'C’est parti' : busy('Plus tard')}</button>
  </div>`;
}
function waitDone() {
  return `<main><div class="empty">${art('')}
    <h1 class="h1">C'est noté !</h1>
    <p class="body">Escale arrive bientôt à ${esc(waitName())}. On te prévient en premier.</p>
  </div></main>
  <div class="foot"><button class="es-btn es-btn-secondary block" data-act="go" data-to="city">Choisir une autre ville</button>
    <button class="es-btn es-btn-ghost" data-act="logout">Me déconnecter</button></div>`;
}

/* ---------- Écrans : appli ---------- */
function accueil() {
  const me = S.me, c = cityName(me.city);
  const meetings = S.convos.filter(x => x.meeting?.status === 'accepted');
  const now = Date.now() - 3 * 36e5;
  const evs = S.events.filter(e => toDate(e.at)?.getTime() > now).sort((a, b) => toDate(a.at) - toDate(b.at));
  const ps = S.parrains.filter(p => p.id !== S.user.uid).map(p => ({ ...p, n: common(p).length })).sort((a, b) => b.n - a.n);
  const best = ps[0];
  const meet = meetings.map(m => {
    const o = S.hosts[other(m)] || { id: other(m) };
    return `<div class="ok"><p class="label">${ico('check')}Rencontre confirmée</p>
      <div class="row">${av(o, 'sm')}<div class="grow"><p class="h2">${esc(m.meeting.when)}</p><p class="body">avec ${esc(o.name || '…')} · ${esc(m.meeting.where)}</p></div></div></div>`;
  }).join('');
  const hero = me.role === 'parrain'
    ? `<div class="hero"><p class="h2">Merci d'accueillir les nouveaux à ${c}.</p>
        <p class="body">Propose une sortie : c'est le plus simple pour briser la glace.</p>
        <button class="es-btn es-btn-primary sm" data-act="view" data-type="event-new">${ico('plus')}Proposer une sortie</button></div>`
    : meetings.length ? '' : `<div class="hero">
      ${ps.length ? `<div class="stackav">${ps.slice(0, 5).map(p => av(p, 'xs')).join('')}</div>` : ''}
      <p class="h2">${ps.length ? `${ps.length} parrain${ps.length > 1 ? 's' : ''} t'attende${ps.length > 1 ? 'nt' : ''} à ${c}` : `Les premiers parrains arrivent à ${c}`}</p>
      <p class="body">${best && best.n ? `${esc(best.name)} partage ${best.n} de tes goûts.` : 'On te présente ceux qui partagent tes goûts.'}</p>
      <button class="es-btn es-btn-primary sm" data-act="tab" data-tab="parrains">Voir les parrains</button></div>`;
  return `<main><div class="stack">
    <div class="row">${av({ ...me, id: S.user.uid }, 'sm')}<div class="grow"><p class="small muted">Salut ${esc(me.name)} !</p><h1 class="h1">${c} t'attend.</h1></div></div>
    ${meet}${hero}
    ${installCard(true)}
    ${newsSection()}
    <section class="stack" style="gap:var(--space-3)">
      <div class="sectionhead"><h2 class="h2">Bientôt à ${c}</h2>
        ${me.role === 'parrain' ? `<button class="es-btn es-btn-ghost sm" data-act="view" data-type="event-new">${ico('plus')}Proposer</button>` : ''}</div>
      ${evs.length ? `<div class="cards">${evs.map(eventCard).join('')}</div>` : `<p class="body muted">Pas encore de sortie prévue. Les parrains en proposent chaque semaine.</p>`}
    </section>
    <section class="stack" style="gap:var(--space-3)">
      <div class="sectionhead"><h2 class="h2">Ils cherchent un partenaire</h2><button class="es-btn es-btn-ghost sm" data-act="tab" data-tab="partenaires">Tout voir</button></div>
      ${(() => { const rs = openRequests().filter(r => r.authorId !== S.user.uid).sort((a, b) => (b.gout && has(S.me.gouts || [], b.gout) ? 1 : 0) - (a.gout && has(S.me.gouts || [], a.gout) ? 1 : 0)).slice(0, 2);
        return rs.length ? `<div class="cards">${rs.map(requestCard).join('')}</div>` : `<div class="hint-box"><p class="body">Une expo confidentielle, un club de go, une sortie kayak ? Publie une demande et trouve quelqu'un avec qui y aller.</p>
          <button class="es-btn es-btn-primary sm" data-act="view" data-type="request-new" style="margin-top:var(--space-3)">${ico('plus')}Publier une demande</button></div>`; })()}
    </section>
  </div></main>`;
}
/* ---------- Actus du coin (IA) ---------- */
const NEWS_CAT = { concert: 'Concert', expo: 'Expo', sport: 'Sport', fete: 'Fête', marche: 'Marché', atelier: 'Atelier', theatre: 'Théâtre', nature: 'Nature', autre: 'Sortie' };
const newsDay = it => new Date(`${it.date}T12:00`);
function upcomingNews() {
  const today = new Date().toISOString().slice(0, 10);
  return (S.news || []).map((it, i) => ({ ...it, i })).filter(it => (it.endDate || it.date) >= today);
}
function newsSection() {
  const items = upcomingNews();
  if (!items.length) return '';
  const c = cityName(S.me.city);
  return `<section class="stack" style="gap:var(--space-3)">
    <div class="sectionhead"><h2 class="h2">Cette semaine à ${c}</h2></div>
    <div class="scroller-x news-row">${items.map(it => {
      const d = newsDay(it), safeUrl = /^https?:\/\//.test(it.url) ? it.url : '';
      return `<article class="card news">
        <p class="small" style="color:var(--framboise-text);font-weight:700">${esc(NEWS_CAT[it.category] || 'Sortie')} · ${esc(d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }))}${it.time ? ' · ' + esc(it.time) : ''}</p>
        <h3 class="h2">${esc(it.title)}</h3>
        <div class="meta small"><span>${ico('pin')}${esc(it.where)}</span>${it.price ? `<span>${esc(it.price)}</span>` : ''}</div>
        <p class="body muted">${esc(it.summary)}</p>
        <div class="row" style="margin-top:auto;flex-wrap:wrap">
          <button class="es-btn es-btn-primary sm" data-act="news-partner" data-i="${it.i}">${ico('duo')}Chercher un partenaire</button>
          ${safeUrl ? `<a class="small muted" href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer">Source</a>` : ''}
        </div>
      </article>`; }).join('')}</div>
    <p class="small muted">Trouvé automatiquement sur le web : vérifie les infos sur la source avant d'y aller.</p>
  </section>`;
}

function eventCard(e) {
  const h = S.hosts[e.hostId], mine = e.hostId === S.user.uid, att = e.attendees || [], j = att.includes(S.user.uid);
  const d = toDate(e.at), isNew = e.createdAt && Date.now() - toDate(e.createdAt) < 2 * 864e5;
  return `<article class="card">
    <div class="row"><p class="small" style="color:var(--framboise-text);font-weight:700" >${esc(when(d))}</p>${isNew ? '<span class="label badge" style="margin-left:auto">Nouveau</span>' : ''}</div>
    <h3 class="h2">${esc(e.title)}</h3>
    <div class="meta small"><span>${ico('pin')}${esc(e.where)}</span><span>${ico('group')}${att.length} inscrit${att.length > 1 ? 's' : ''}</span></div>
    ${e.details ? `<p class="body">${esc(e.details)}</p>` : ''}
    <div class="row" style="margin-top:4px">${h ? av(h, 'xs') : ''}<p class="small muted grow">${mine ? 'Proposée par toi' : `Proposée par ${esc(h?.name || 'un parrain')}`}</p>
      ${mine ? `<button class="es-btn es-btn-ghost sm" data-act="event-del" data-id="${e.id}">Annuler</button>`
      : j ? `<span class="joined">${ico('check')}Tu y vas</span><button class="es-btn es-btn-ghost sm" data-act="leave" data-id="${e.id}" aria-label="Je ne viens plus">Annuler</button>`
      : `<button class="es-btn es-btn-primary sm" data-act="join" data-id="${e.id}">Je viens</button>`}</div>
  </article>`;
}
/* ---------- Partenaires ---------- */
const openRequests = () => S.requests.filter(r => r.status === 'open' && (!r.at || toDate(r.at).getTime() > Date.now() - 6 * 36e5));
function requestCard(r) {
  const a = S.hosts[r.authorId] || { id: r.authorId, name: '…' }, mine = r.authorId === S.user.uid;
  const joined = r.joined || [], j = joined.includes(S.user.uid), full = joined.length >= r.spots;
  const d = toDate(r.at);
  return `<article class="card">
    <div class="row">${av(a, 'sm')}<div class="grow"><p class="body-strong">${mine ? 'Toi' : esc(a.name)}</p><p class="small muted">cherche ${r.spots > 1 ? `${r.spots} partenaires` : 'un partenaire'}</p></div>
      ${r.status === 'closed' ? '<span class="label badge" style="background:var(--line)">Fermée</span>' : full ? '<span class="label badge">Complet</span>' : ''}</div>
    <h3 class="h2">${esc(r.title)}</h3>
    <div class="meta small"><span>${ico('calendar')}${d ? esc(when(d)) : 'Date à définir'}</span>${r.where ? `<span>${ico('pin')}${esc(r.where)}</span>` : ''}</div>
    ${r.details ? `<p class="body">${esc(r.details)}</p>` : ''}
    ${r.gout ? `<div class="chips"><span class="es-chip mini ro" aria-pressed="${has(S.me.gouts || [], r.gout)}">${esc(r.gout)}</span></div>` : ''}
    <div class="row" style="margin-top:4px">
      ${joined.length ? `<div class="stackav">${joined.slice(0, 4).map(id => av(S.hosts[id] || { id, name: '?' }, 'xs')).join('')}</div>` : ''}
      <p class="small muted grow">${joined.length ? `${joined.length}/${r.spots} partant${joined.length > 1 ? 's' : ''}` : 'Personne pour l’instant'}</p>
      ${mine ? (r.status === 'open' ? `<button class="es-btn es-btn-ghost sm" data-act="req-close" data-id="${r.id}">Fermer</button>` : `<button class="es-btn es-btn-ghost sm" data-act="req-open" data-id="${r.id}">Rouvrir</button>`)
        : j ? `<button class="es-btn es-btn-secondary sm" data-act="req-chat" data-id="${r.id}">Écrire</button><button class="es-btn es-btn-ghost sm" data-act="req-leave" data-id="${r.id}" aria-label="Me retirer">Me retirer</button>`
        : full || r.status !== 'open' ? '' : `<button class="es-btn es-btn-primary sm" data-act="req-join" data-id="${r.id}">${busy('Je suis partant·e')}</button>`}
    </div>
  </article>`;
}
function requestsList() {
  const c = cityName(S.me.city), F = S.rfilter;
  const all = openRequests().sort((a, b) => (toDate(a.at)?.getTime() ?? Infinity) - (toDate(b.at)?.getTime() ?? Infinity));
  const mine = S.requests.filter(r => r.authorId === S.user.uid);
  const others = all.filter(r => r.authorId !== S.user.uid);
  const pool = [...new Set(others.map(r => r.gout).filter(Boolean))];
  const shown = F === 'toutes' ? others : F === 'gouts' ? others.filter(r => r.gout && has(S.me.gouts || [], r.gout)) : others.filter(r => r.gout && norm(r.gout) === norm(F));
  const fchip = (id, label) => `<button class="es-chip mini" type="button" aria-pressed="${F === id}" data-rfilter="${esc(id)}">${esc(label)}</button>`;
  return `<main><div class="stack" style="gap:var(--space-4)">
    <div><h1 class="h1">Partenaires à ${c}</h1><p class="body muted">Pour tout ce qui ne passe pas dans les agendas : trouve quelqu'un avec qui y aller.</p></div>
    <button class="es-btn es-btn-primary" data-act="view" data-type="request-new" style="justify-self:start">${ico('plus')}Publier une demande</button>
    ${others.length ? `<div class="scroller-x" role="group" aria-label="Filtrer">${fchip('toutes', 'Toutes')}${fchip('gouts', 'Mes goûts')}${pool.map(g => fchip(g, g)).join('')}</div>` : ''}
    ${shown.length ? `<div class="cards">${shown.map(requestCard).join('')}</div>` : others.length ? '<p class="body muted">Aucune demande avec ce filtre pour l’instant.</p>'
      : `<div class="empty">${art('')}<h2 class="h2">Pas encore de demande</h2><p class="body muted">Sois le premier ou la première : publie ce que tu as envie de faire.</p></div>`}
    ${mine.length ? `<section class="stack" style="gap:var(--space-3)"><h2 class="h2">Tes demandes</h2><div class="cards">${mine.map(requestCard).join('')}</div></section>` : ''}
  </div></main>`;
}
function requestNew() {
  const gouts = S.me.gouts || [];
  return `<header class="top"><button class="iconbtn" data-act="back" aria-label="Retour">${ico('back')}</button><h1 class="grow">Chercher un partenaire</h1></header>
  <form data-form="request" class="contents"><main><div class="stack" style="gap:var(--space-4)">
    ${field('rq-title', 'Tu as envie de…', 'text', 'maxlength="80" placeholder="Tester le club de go de la rue Bressigny" required')}
    <div class="field"><label for="rq-details">Quelques détails</label><textarea id="rq-details" class="area" maxlength="400" placeholder="Débutant·e bienvenu·e, je n'y connais rien non plus !">${val('rq-details')}</textarea></div>
    <div class="two">${field('rq-date', 'Le (facultatif)', 'date')}${field('rq-time', 'À', 'time')}</div>
    <p class="hint" style="margin-top:-8px">Laisse vide si la date est à définir ensemble.</p>
    ${field('rq-where', 'Où ? (facultatif)', 'text', 'maxlength="80" placeholder="Rue Bressigny"')}
    <div class="field"><label for="rq-gout">C'est plutôt…</label><input id="rq-gout" type="text" maxlength="30" list="rq-gouts" placeholder="Jeux de société" value="${val('rq-gout')}">
      <datalist id="rq-gouts">${[...new Set(gouts.concat(ALL_GOUTS))].map(g => `<option value="${esc(g)}">`).join('')}</datalist></div>
    <div class="field"><label for="rq-spots">Combien de personnes tu cherches ?</label>
      <select id="rq-spots">${[1, 2, 3, 4, 5, 6, 8, 10].map(n => `<option value="${n}" ${String(S.f['rq-spots'] || '1') === String(n) ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    ${errBox()}
  </div></main>
  <div class="foot"><button class="es-btn es-btn-primary block" type="submit">${busy('Publier la demande')}</button></div></form>`;
}
async function openConv(otherId, req, draft) {
  const uid = S.user.uid, cid = convId(uid, otherId), ref = doc(db, 'conversations', cid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, { members: [uid, otherId].sort(), lastText: '', lastAt: serverTimestamp(), lastFrom: '', readAt: {}, ...(req ? { req } : {}) });
    if (draft) S.f.msg = draft;
  }
  S.tab = 'messages'; S.view = { type: 'chat', id: cid }; openChat(cid);
}

function eventNew() {
  return `<header class="top"><button class="iconbtn" data-act="back" aria-label="Retour">${ico('back')}</button><h1 class="grow">Proposer une sortie</h1></header>
  <form data-form="event" class="contents"><main><div class="stack" style="gap:var(--space-4)">
    ${field('ev-title', 'Quoi ?', 'text', 'maxlength="80" placeholder="Apéro au bord de la Maine" required')}
    <div class="two">${field('ev-date', 'Le', 'date', 'required')}${field('ev-time', 'À', 'time', 'required')}</div>
    ${field('ev-where', 'Où ?', 'text', 'maxlength="80" placeholder="Quai Ligny" required')}
    <div class="field"><label for="ev-details">Un mot pour les nouveaux</label><textarea id="ev-details" class="area" maxlength="400">${val('ev-details')}</textarea></div>
    ${errBox()}
  </div></main>
  <div class="foot"><button class="es-btn es-btn-primary block" type="submit">${busy('Publier la sortie')}</button></div></form>`;
}
function parrainsList() {
  const c = cityName(S.me.city);
  const all = S.parrains.filter(p => p.id !== S.user.uid).map(p => ({ ...p, cm: common(p) })).sort((a, b) => b.cm.length - a.cm.length);
  // Filtres : tous, en commun, puis les goûts présents chez les parrains (les miens d'abord).
  const pool = [...new Set(all.flatMap(p => p.gouts || []))];
  const mine = pool.filter(g => has(S.me.gouts || [], g)), rest = pool.filter(g => !has(S.me.gouts || [], g)).sort((a, b) => a.localeCompare(b, 'fr'));
  const F = S.filter;
  const ps = F === 'tous' ? all : F === 'commun' ? all.filter(p => p.cm.length) : all.filter(p => has(p.gouts || [], F));
  const fchip = (id, label) => `<button class="es-chip mini" type="button" aria-pressed="${F === id}" data-filter="${esc(id)}">${esc(label)}</button>`;
  return `<main><div class="stack" style="gap:var(--space-4)">
    <div><h1 class="h1">${S.me.role === 'parrain' ? 'Les parrains' : 'Tes parrains'}</h1><p class="body muted">Ils vivent à ${c} et ont envie de te faire découvrir leur ville.</p></div>
    ${all.length ? `<div class="scroller-x" role="group" aria-label="Filtrer par goût">${fchip('tous', 'Tous')}${fchip('commun', 'En commun')}${mine.concat(rest).map(g => fchip(g, g)).join('')}</div>` : ''}
    ${ps.length ? '<div class="cards cards-3">' + ps.map(p => `<button class="card" style="padding:0;overflow:hidden;gap:0" data-act="view" data-type="parrain" data-id="${p.id}">
      <div class="photo-card" style="border-radius:0">${safePhoto(p.photo) ? `<img src="${safePhoto(p.photo)}" alt="">` : av(p)}</div>
      <div style="padding:var(--space-4);display:grid;gap:var(--space-2)">
        <div class="row"><p class="h2 grow">${esc(p.name)}</p>${verif}</div>
        ${p.bio ? `<p class="body muted">${esc(p.bio.length > 120 ? p.bio.slice(0, 117) + '…' : p.bio)}</p>` : ''}
        ${p.cm.length ? `<div class="chips">${p.cm.slice(0, 4).map(g => `<span class="es-chip mini ro" aria-pressed="true">${esc(g)}</span>`).join('')}${p.cm.length > 4 ? `<span class="small muted" style="align-self:center">+${p.cm.length - 4}</span>` : ''}</div>`
          : `<p class="small muted">Pas encore de goût en commun</p>`}
      </div></button>`).join('') + '</div>'
    : all.length ? `<p class="body muted">Aucun parrain avec ce goût pour l'instant.</p>`
    : `<div class="empty">${art('')}<h2 class="h2">Les premiers parrains arrivent</h2><p class="body muted">On vérifie chaque parrain avant de te le présenter. Repasse vite !</p></div>`}
    ${S.me.role !== 'parrain' ? `<div class="card"><h2 class="h2">Tu connais déjà bien ${c} ?</h2><p class="body muted">Deviens parrain à ton tour.</p>
      <button class="es-btn es-btn-parrain sm" data-act="tab" data-tab="profil" style="justify-self:start">Devenir parrain</button></div>` : ''}
  </div></main>`;
}
function parrainDetail(p) {
  if (!p) return `<header class="top"><button class="iconbtn" data-act="back" aria-label="Retour">${ico('back')}</button></header><main><p class="body">Profil introuvable.</p></main>`;
  const cm = common(p), since = toDate(p.createdAt), ph = safePhoto(p.photo);
  return `<header class="top"><button class="iconbtn" data-act="back" aria-label="Retour">${ico('back')}</button><h1 class="grow">${esc(p.name)}</h1></header>
  <main style="padding-top:0"><div class="stack" style="gap:var(--space-4)">
    <div class="photo-card" style="aspect-ratio:1/1">${ph ? `<img src="${ph}" alt="Photo de ${esc(p.name)}">` : av(p)}</div>
    <div><p class="h1">${esc(p.name)}</p>
      <div class="row" style="gap:var(--space-2);flex-wrap:wrap">${p.role === 'parrain' ? verif : ''}
      ${since ? `<span class="small muted">Sur Escale depuis ${since.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</span>` : ''}</div></div>
    ${p.bio ? `<p class="body">${esc(p.bio)}</p>` : ''}
    ${p.spot ? `<div class="hint-box"><p class="label muted">Son coin préféré</p><p class="body-strong">${esc(p.spot)}</p></div>` : ''}
    <div class="cat"><p class="label muted">Ses goûts${cm.length ? ` · ${cm.length} en commun` : ''}</p>
      <div class="chips">${(p.gouts || []).slice().sort((a, b) => has(cm, b) - has(cm, a)).map(g => `<span class="es-chip ro" aria-pressed="${has(cm, g)}">${tick}${esc(g)}${has(cm, g) ? '<span class="sr"> (en commun)</span>' : ''}</span>`).join('')}</div></div>
    ${errBox()}
  </div></main>
  ${p.id === S.user.uid ? '' : `<div class="foot"><button class="es-btn es-btn-primary block" data-act="hello" data-id="${p.id}">${busy(`Dire bonjour à ${esc(p.name)}`)}</button></div>`}`;
}
function messagesList() {
  const cs = [...S.convos].sort((a, b) => (toDate(b.lastAt) || 0) - (toDate(a.lastAt) || 0));
  if (!cs.length) return `<main><div class="empty">${art('')}
    <h1 class="h2">Pas encore de message</h1>
    <p class="body muted">${S.me.role === 'parrain' ? 'Les nouveaux t’écriront ici.' : 'Choisis un parrain et dis-lui bonjour.'}</p>
    ${S.me.role === 'parrain' ? '' : `<button class="es-btn es-btn-primary" data-act="tab" data-tab="parrains">Trouver mon parrain</button>`}</div></main>`;
  return `<main><div class="stack" style="gap:var(--space-2)"><h1 class="h1" style="margin-bottom:var(--space-2)">Messages</h1>
    ${cs.map(c => { const o = S.hosts[other(c)] || { id: other(c), name: '…' }; const u = unread(c); return `
    <button class="card" data-act="view" data-type="chat" data-id="${c.id}"><div class="row">${av(o)}<div class="grow">
      <p class="body-strong">${esc(o.name)}</p>
      <p class="small ${u ? '' : 'muted'}" style="${u ? 'font-weight:700' : ''}">${esc((c.lastText || 'Nouvelle conversation').slice(0, 70))}</p></div>
      <div style="display:grid;justify-items:end;gap:4px"><span class="small muted">${esc(msgTime(c.lastAt))}</span>${u ? '<span class="label badge">Nouveau</span>' : ''}</div></div></button>`; }).join('')}
  </div></main>`;
}
function chat(c) {
  if (!c) return `<header class="top"><button class="iconbtn" data-act="back" aria-label="Retour">${ico('back')}</button></header><main><p class="body">Chargement…</p></main>`;
  const o = S.hosts[other(c)] || { id: other(c), name: '…' };
  const iAmParrain = S.me.role === 'parrain' || !!c.req, m = c.meeting;
  const meetingCard = m ? `<div class="prop">
      <p class="label" style="color:var(--menthe-text)">${m.by === S.user.uid ? 'Tu proposes une rencontre' : `${esc(o.name)} propose une rencontre`}</p>
      <p class="h2">${esc(m.when)}</p><div class="meta small"><span>${ico('pin')}${esc(m.where)}</span></div>
      ${m.status === 'accepted' ? `<span class="joined">${ico('check')}Rencontre confirmée</span>`
        : m.by === S.user.uid ? `<p class="small muted">En attente de réponse.</p>`
        : `<button class="es-btn es-btn-parrain" data-act="accept">Accepter la rencontre</button>`}</div>` : '';
  const propose = iAmParrain && S.view.propose ? `<form data-form="meet" class="sheet">
      <p class="h2">Proposer une rencontre</p>
      ${field('m-when', 'Quand ?', 'text', 'maxlength="60" placeholder="Samedi à 15h" required')}
      ${field('m-where', 'Où ?', 'text', 'maxlength="80" placeholder="Café des Bords de Maine" required')}
      <div class="actions"><button class="es-btn es-btn-parrain" type="submit">Proposer</button><button class="es-btn es-btn-ghost" type="button" data-act="propose-off">Annuler</button></div></form>` : '';
  const report = S.view.report ? `<form data-form="report" class="sheet">
      <p class="h2">Signaler ${esc(o.name)}</p>
      <div class="field"><label for="r-reason">Que s'est-il passé ?</label><textarea id="r-reason" class="area" maxlength="600" required>${val('r-reason')}</textarea></div>
      <p class="hint">Notre équipe lit chaque signalement. Ton interlocuteur n'est pas prévenu.</p>
      <div class="actions"><button class="es-btn es-btn-secondary" type="submit">Envoyer le signalement</button><button class="es-btn es-btn-ghost" type="button" data-act="report-off">Annuler</button></div></form>` : '';
  return `<header class="top" style="border-bottom:1px solid var(--line)"><button class="iconbtn" data-act="back" aria-label="Retour">${ico('back')}</button>
    <button data-act="view" data-type="parrain" data-id="${o.id}" class="row grow" style="background:none;border:0;padding:0;font:inherit;color:inherit;cursor:pointer;text-align:left;gap:var(--space-3)">${av(o, 'sm')}
      <span style="display:grid"><span class="body-strong">${esc(o.name)}</span>${o.role === 'parrain' ? '<span class="verif" style="font-size:12px">Parrain vérifié</span>' : ''}</span></button>
    <button class="iconbtn" data-act="report-on" aria-label="Signaler">${ico('flag')}</button></header>
  <main id="scroller"><div class="chat">
    ${S.messages.length ? '' : `<p class="small day">Dis bonjour à ${esc(o.name)} !</p>`}
    ${S.messages.map(x => `<div class="bub ${x.from === S.user.uid ? 'out' : 'in'}"><span>${esc(x.text)}</span><span class="small">${esc(msgTime(x.createdAt))}</span></div>`).join('')}
    ${meetingCard}${propose}${report}
    ${iAmParrain && !S.view.propose && m?.status !== 'accepted' ? `<button class="es-btn es-btn-ghost sm" data-act="propose-on" style="justify-self:center">${ico('plus')}Proposer une rencontre</button>` : ''}
    ${errBox()}
  </div></main>
  <form class="composer" data-form="send">
    <label for="msg" class="sr">Ton message</label>
    <textarea id="msg" rows="1" maxlength="1000" placeholder="Écris à ${esc(o.name)}…">${val('msg')}</textarea>
    <button class="send" type="submit" aria-label="Envoyer">${ico('send')}</button></form>`;
}
function profil() {
  const me = S.me, c = cityName(me.city), st = me.parrainStatus;
  const parrainBox = me.role === 'parrain'
    ? `<section class="card"><h2 class="h2">Tu es parrain</h2>${verif}<p class="body muted">Merci ! Ta photo, ta bio et ton coin préféré donnent envie de te dire bonjour.</p></section>`
    : st === 'pending' ? `<section class="card"><h2 class="h2">Candidature envoyée</h2>
        <span class="pill-status" style="color:var(--menthe-text)">${ico('check')}On te recontacte sous une semaine.</span>
        <button class="es-btn es-btn-ghost sm" data-act="parrain-cancel" style="justify-self:start;padding:0">Retirer ma candidature</button></section>`
    : `<section class="card"><h2 class="h2">Devenir parrain</h2>
        <p class="body muted">Tu connais ${c} comme ta poche ? Aide les nouveaux à s'y sentir chez eux.</p>
        ${st === 'refused' ? '<p class="small muted">Ta dernière candidature n’a pas été retenue. Tu peux en refaire une.</p>' : ''}
        <div class="field"><label for="p-motiv">Pourquoi toi ?</label><textarea id="p-motiv" class="area" maxlength="600" placeholder="Depuis combien de temps tu vis ici, ce que tu aimes y faire…">${val('p-motiv')}</textarea></div>
        <button class="es-btn es-btn-parrain sm" data-act="parrain-apply" style="justify-self:start">Devenir parrain</button></section>`;
  return `<main><div class="stack">
    <div class="photo-pick">${av({ ...me, id: S.user.uid }, 'lg')}
      <div><h1 class="h1">${esc(me.name)}</h1><p class="small muted">À ${c}${me.role === 'parrain' ? ' · parrain' : ''}</p></div>
      <label class="es-btn es-btn-secondary sm filebtn">${ico('camera')}${me.photo ? 'Changer de photo' : 'Ajouter une photo'}<input type="file" accept="image/*" data-photo="1"></label>
      ${me.photo ? `<button class="es-btn es-btn-ghost sm" data-act="photo-del">Retirer la photo</button>` : ''}</div>
    <section class="card" style="gap:var(--space-4)"><h2 class="h2">Toi en quelques mots</h2>
      ${field('p-name', 'Ton prénom', 'text', 'maxlength="30" autocomplete="given-name"')}
      <div class="field"><label for="p-bio">Ta bio</label><textarea id="p-bio" class="area" maxlength="400" placeholder="Arrivée de Rennes en septembre, je cherche des gens pour grimper.">${val('p-bio')}</textarea></div>
      ${field('p-spot', 'Ton coin préféré', 'text', 'maxlength="80" placeholder="Les bords de Maine"')}
      <button class="es-btn es-btn-secondary sm" data-act="save-bio" style="justify-self:start">${busy('Enregistrer')}</button></section>
    <section class="stack" style="gap:var(--space-3)"><h2 class="h2">Tes goûts</h2>${goutsPicker(me.gouts || [])}</section>
    ${parrainBox}
    ${S.isAdmin ? `<section class="card"><h2 class="h2">Équipe Escale</h2><p class="body muted">${S.pending.length} candidature${S.pending.length > 1 ? 's' : ''} à examiner, ${S.reports.length} signalement${S.reports.length > 1 ? 's' : ''}.</p>
      <button class="es-btn es-btn-secondary sm" data-act="view" data-type="admin" style="justify-self:start">Ouvrir l'espace équipe</button></section>` : ''}
    ${installCard(false)}
    <section class="card"><h2 class="h2">Ta ville</h2><p class="body">${c}</p>
      <button class="es-btn es-btn-secondary sm" data-act="go" data-to="city" style="justify-self:start">Changer de ville</button></section>
    ${errBox()}
    <div class="actions" style="justify-content:center"><button class="es-btn es-btn-ghost" data-act="logout">Me déconnecter</button></div>
    <div class="actions" style="justify-content:center"><button class="es-btn es-btn-ghost sm danger-text" data-act="view" data-type="delete-account">Supprimer mon compte</button></div>
    ${legalLinks}
  </div></main>`;
}
function deleteAccount() {
  return `<header class="top"><button class="iconbtn" data-act="back" aria-label="Retour">${ico('back')}</button><h1 class="grow">Supprimer mon compte</h1></header>
  <form data-form="delete-account" class="contents"><main><div class="stack" style="gap:var(--space-4)">
    <p class="body">C'est définitif. On efface :</p>
    <ul class="body" style="margin:0;padding-left:1.2em;display:grid;gap:4px">
      <li>ton profil, ta photo et tes goûts ;</li>
      <li>tes demandes de partenaire et les sorties que tu as proposées ;</li>
      <li>tes conversations et les messages que tu as envoyés ;</li>
      <li>ton inscription aux sorties et aux demandes des autres.</li>
    </ul>
    <p class="small muted">Les signalements déjà envoyés à l'équipe sont gardés un an au plus, pour la sécurité de la communauté.</p>
    ${field('del-password', 'Ton mot de passe, pour confirmer', 'password', 'autocomplete="current-password" required')}
    ${errBox()}
  </div></main>
  <div class="foot"><button class="es-btn es-btn-primary block danger-bg" type="submit">${busy('Supprimer définitivement')}</button>
    <button class="es-btn es-btn-ghost" type="button" data-act="back">Annuler</button></div></form>`;
}
async function wipeAccount(uid) {
  const all = async q => (await getDocs(q)).docs;
  // Ses demandes et ses sorties ; on se retire de celles des autres.
  for (const d of await all(query(collection(db, 'requests'), where('authorId', '==', uid)))) await deleteDoc(d.ref);
  for (const d of await all(query(collection(db, 'requests'), where('joined', 'array-contains', uid)))) await updateDoc(d.ref, { joined: arrayRemove(uid) });
  for (const d of await all(query(collection(db, 'events'), where('hostId', '==', uid)))) await deleteDoc(d.ref);
  for (const d of await all(query(collection(db, 'events'), where('attendees', 'array-contains', uid)))) await updateDoc(d.ref, { attendees: arrayRemove(uid) });
  // Ses messages, puis les conversations.
  for (const c of await all(query(collection(db, 'conversations'), where('members', 'array-contains', uid)))) {
    for (const m of await all(query(collection(db, 'conversations', c.id, 'messages'), where('from', '==', uid)))) await deleteDoc(m.ref);
    await deleteDoc(c.ref);
  }
  await deleteDoc(doc(db, 'waitlist', uid)).catch(() => {});
  await deleteDoc(doc(db, 'users', uid));
}
function admin() {
  return `<header class="top"><button class="iconbtn" data-act="back" aria-label="Retour">${ico('back')}</button><h1 class="grow">Espace équipe</h1></header>
  <main><div class="stack">
    <section class="stack" style="gap:var(--space-3)"><h2 class="h2">Candidatures parrain</h2>
      ${S.pending.length ? S.pending.map(u => `<article class="card">
        <div class="row">${av(u)}<div class="grow"><p class="body-strong">${esc(u.name)}</p><p class="small muted">${esc(cityName(u.city))}</p></div></div>
        ${u.motivation ? `<p class="body">${esc(u.motivation)}</p>` : '<p class="small muted">Pas de motivation écrite.</p>'}
        <div class="actions"><button class="es-btn es-btn-parrain sm" data-act="approve" data-id="${u.id}">Valider le parrain</button>
        <button class="es-btn es-btn-ghost sm" data-act="refuse" data-id="${u.id}">Refuser</button></div></article>`).join('')
      : '<p class="body muted">Aucune candidature en attente.</p>'}</section>
    <section class="stack" style="gap:var(--space-3)"><h2 class="h2">Signalements</h2>
      ${S.reports.length ? S.reports.map(r => `<article class="card">
        <p class="small muted">${esc(toDate(r.createdAt)?.toLocaleString('fr-FR') || '')} · conversation ${esc(r.convId)}</p>
        <p class="body">${esc(r.reason)}</p>
        <p class="small">Signalé : ${esc(S.hosts[r.target]?.name || r.target)} · par ${esc(S.hosts[r.by]?.name || r.by)}</p>
        <button class="es-btn es-btn-ghost sm" data-act="report-done" data-id="${r.id}" style="justify-self:start;padding:0">Marquer comme traité</button></article>`).join('')
      : '<p class="body muted">Aucun signalement.</p>'}</section>
    ${errBox()}
  </div></main>`;
}
function tabs() {
  const n = S.convos.filter(unread).length;
  const T = [['accueil', 'home', 'Accueil'], ['parrains', 'users', 'Parrains'], ['partenaires', 'duo', 'Partenaires'], ['messages', 'msg', 'Messages'], ['profil', 'user', 'Profil']];
  return `<nav class="tabs" aria-label="Navigation">${T.map(([id, ic, l]) => `<button data-act="tab" data-tab="${id}" ${S.tab === id ? 'aria-current="page"' : ''}>${ico(ic)}${l}${id === 'messages' && n ? `<span class="dot">${n}<span class="sr"> non lus</span></span>` : ''}</button>`).join('')}</nav>`;
}
const appHeader = () => `<header class="top">${logo}<span class="grow"></span><span class="small muted">${ico('pin').replace('class="ico"', 'class="ico" style="width:16px;height:16px;vertical-align:-3px"')} ${esc(cityName(S.me.city))}</span></header>`;

/* ---------- Rendu ---------- */
const app = document.getElementById('app');
let lastMsgCount = 0;
function render() {
  if (!S.ready) return;
  let html, rows = '1fr auto';
  const v = S.view;
  if (S.screen !== 'app') html = ({ welcome, signup, login, reset, city: pickCity, gouts: pickGouts, photo: pickPhoto, wait: waitDone })[S.screen]();
  else if (v?.type === 'parrain') { rows = 'auto 1fr auto'; html = parrainDetail(S.hosts[v.id]); }
  else if (v?.type === 'chat') { rows = 'auto 1fr auto'; html = chat(S.convos.find(c => c.id === v.id)); }
  else if (v?.type === 'event-new') { rows = 'auto 1fr auto'; html = eventNew(); }
  else if (v?.type === 'request-new') { rows = 'auto 1fr auto'; html = requestNew(); }
  else if (v?.type === 'delete-account') { rows = 'auto 1fr auto'; html = deleteAccount(); }
  else if (v?.type === 'admin') { rows = 'auto 1fr'; html = admin(); }
  else { rows = 'auto 1fr auto'; html = appHeader() + ({ accueil, parrains: parrainsList, partenaires: requestsList, messages: messagesList, profil })[S.tab]() + tabs(); }
  const a = document.activeElement, focusId = a?.id, selStart = a?.selectionStart;
  const mainEl = app.querySelector('main'), scrolled = mainEl?.scrollTop || 0, key = S.screen + S.tab + JSON.stringify(v), sameView = render.key === key;
  const sx = app.querySelector('.scroller-x')?.scrollLeft || 0;
  app.style.gridTemplateRows = rows;
  app.className = S.screen !== 'app' ? 'v-ob' : v?.type === 'chat' ? 'v-chat' : v?.type === 'admin' ? 'v-admin' : v ? 'v-sub' : 'v-tabs';
  app.innerHTML = html + (S.toast ? `<div class="toast" role="status">${esc(S.toast)}</div>` : '');
  app.querySelectorAll('form.contents').forEach(f => { f.style.display = 'contents'; });
  const sc = document.getElementById('scroller');
  if (sc) { if (!sameView || S.messages.length !== lastMsgCount) sc.scrollTop = sc.scrollHeight; else sc.scrollTop = scrolled; lastMsgCount = S.messages.length; }
  else if (sameView && app.querySelector('main')) app.querySelector('main').scrollTop = scrolled;
  if (sameView && app.querySelector('.scroller-x')) app.querySelector('.scroller-x').scrollLeft = sx;
  render.key = key;
  if (focusId) { const el = document.getElementById(focusId); if (el && el !== document.activeElement) { el.focus({ preventScroll: true }); try { if (selStart != null) el.setSelectionRange(selStart, selStart); } catch (e) {} } }
}
function go(patch) { Object.assign(S, patch); S.err = ''; render(); }

/* ---------- Données temps réel ---------- */
const hostWatch = new Set();
function watchUser(uid) {
  if (!uid || hostWatch.has(uid)) return;
  hostWatch.add(uid);
  subs['u-' + uid] = onSnapshot(doc(db, 'users', uid), s => { if (s.exists()) { S.hosts[uid] = { id: uid, ...s.data() }; render(); } }, () => {});
}
function startApp() {
  const uid = S.user.uid, city = S.me.city;
  if (subs.city !== city) {
    ['parrains', 'events', 'requests', 'news'].forEach(unsub);
    // Actus du coin, écrites par l'IA (fonction refreshNews). Section cachée tant que le doc n'existe pas.
    S.news = [];
    subs.news = onSnapshot(doc(db, 'news', city), s => { S.news = s.exists() ? (s.data().items || []) : []; render(); }, () => {});
    subs.requests = onSnapshot(query(collection(db, 'requests'), where('city', '==', city)), s => {
      S.requests = s.docs.map(d => ({ id: d.id, ...d.data() }));
      S.requests.forEach(r => { watchUser(r.authorId); (r.joined || []).forEach(watchUser); });
      render();
    }, e => console.error(e));
    subs.parrains = onSnapshot(query(collection(db, 'users'), where('city', '==', city), where('role', '==', 'parrain')), s => {
      S.parrains = s.docs.map(d => ({ id: d.id, ...d.data() }));
      S.parrains.forEach(p => { S.hosts[p.id] = p; });
      render();
    }, e => console.error(e));
    subs.events = onSnapshot(query(collection(db, 'events'), where('city', '==', city)), s => {
      S.events = s.docs.map(d => ({ id: d.id, ...d.data() }));
      S.events.forEach(e => watchUser(e.hostId));
      render();
    }, e => console.error(e));
    subs.city = city;
  }
  if (!subs.convos) subs.convos = onSnapshot(query(collection(db, 'conversations'), where('members', 'array-contains', uid)), s => {
    S.convos = s.docs.map(d => ({ id: d.id, ...d.data() }));
    S.convos.forEach(c => watchUser(other(c)));
    if (S.view?.type === 'chat') markRead(S.view.id);
    render();
  }, e => console.error(e));
}
function watchAdmin() {
  if (subs.pending) return;
  subs.pending = onSnapshot(query(collection(db, 'users'), where('parrainStatus', '==', 'pending')), s => { S.pending = s.docs.map(d => ({ id: d.id, ...d.data() })); render(); }, () => {});
  subs.reports = onSnapshot(query(collection(db, 'reports'), where('status', '==', 'open')), s => {
    S.reports = s.docs.map(d => ({ id: d.id, ...d.data() })); S.reports.forEach(r => { watchUser(r.target); watchUser(r.by); }); render();
  }, () => {});
}
function openChat(id) {
  unsub('messages'); S.messages = []; lastMsgCount = -1;
  subs.messages = onSnapshot(query(collection(db, 'conversations', id, 'messages'), orderBy('createdAt'), limit(500)), s => {
    S.messages = s.docs.map(d => ({ id: d.id, ...d.data() })); render();
  }, e => console.error(e));
  markRead(id);
}
function markRead(id) {
  const c = S.convos.find(x => x.id === id);
  if (c && unread(c)) updateDoc(doc(db, 'conversations', id), { [`readAt.${S.user.uid}`]: serverTimestamp() }).catch(() => {});
}
async function sendMessage(cid, text) {
  const b = writeBatch(db);
  b.set(doc(collection(db, 'conversations', cid, 'messages')), { from: S.user.uid, text, createdAt: serverTimestamp() });
  b.update(doc(db, 'conversations', cid), { lastText: text, lastAt: serverTimestamp(), lastFrom: S.user.uid, [`readAt.${S.user.uid}`]: serverTimestamp() });
  await b.commit();
}

/* ---------- Session ---------- */
onAuthStateChanged(auth, async u => {
  unsubAll(); hostWatch.clear();
  Object.assign(S, { user: u, me: null, isAdmin: false, view: null, convos: [], events: [], requests: [], news: [], parrains: [], messages: [], hosts: {}, pending: [], reports: [] });
  if (!u) {
    // Lien direct depuis la page d'accueil : /app/#inscription ou /app/#connexion (une seule fois).
    const h = location.hash; if (h) history.replaceState(null, '', location.pathname);
    S.ready = true; S.screen = h === '#inscription' ? 'signup' : h === '#connexion' ? 'login' : 'welcome'; render(); return;
  }
  try { S.isAdmin = (await getDoc(doc(db, 'admins', u.uid))).exists(); } catch (e) { S.isAdmin = false; }
  let first = true;
  subs.me = onSnapshot(doc(db, 'users', u.uid), s => {
    S.ready = true;
    if (!s.exists()) {
      if (S.screen === 'app' || first) S.screen = ['wait', 'gouts'].includes(S.screen) ? S.screen : 'city';
      first = false; render(); return;
    }
    const wasRole = S.me?.role;
    S.me = s.data(); S.hosts[u.uid] = { id: u.uid, ...S.me };
    if (first) { S.f['p-bio'] = S.me.bio || ''; S.f['p-spot'] = S.me.spot || ''; S.f['p-name'] = S.me.name || ''; }
    if (wasRole === 'membre' && S.me.role === 'parrain') toast('Bienvenue parmi les parrains !');
    if (!['city', 'photo'].includes(S.screen)) S.screen = 'app';
    first = false;
    startApp(); if (S.isAdmin) watchAdmin();
    render();
  }, e => { console.error(e); S.ready = true; S.err = errFr(e); render(); });
});

/* ---------- Goûts ---------- */
function setGouts(next) {
  if (S.screen === 'app') {
    if (!next.length) return;
    updateDoc(doc(db, 'users', S.user.uid), { gouts: next }).catch(err => { S.err = errFr(err); render(); });
    S.me.gouts = next;
  } else S.ob.gouts = next;
  S.err = ''; render();
}
function toggleGout(g) {
  const sel = myGouts();
  if (has(sel, g)) return setGouts(sel.filter(x => norm(x) !== norm(g)));
  if (sel.length >= MAX_GOUTS) { S.err = `${MAX_GOUTS} goûts maximum.`; render(); return; }
  setGouts([...sel, g]);
}
function addCustomGout() {
  const raw = (S.f['g-search'] || '').trim().replace(/\s+/g, ' ').slice(0, 30);
  if (raw.length < 2) return;
  const g = ALL_GOUTS.find(x => norm(x) === norm(raw)) || raw[0].toUpperCase() + raw.slice(1);
  S.f['g-search'] = '';
  if (!has(myGouts(), g)) toggleGout(g); else render();
}

/* ---------- Événements ---------- */
app.addEventListener('input', e => {
  const t = e.target;
  if (t.id) S.f[t.id] = t.type === 'checkbox' ? t.checked : t.value;
  if (t.id === 'g-search') render();
  if (t.id === 'msg') { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 120) + 'px'; }
});
app.addEventListener('toggle', e => {
  const d = e.target; if (d.dataset?.cat) S.open[d.dataset.cat] = d.open;
}, true);
app.addEventListener('keydown', e => {
  if (e.target.id === 'msg' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.target.form.requestSubmit(); }
  if (e.target.id === 'g-search' && e.key === 'Enter') { e.preventDefault(); addCustomGout(); }
});
app.addEventListener('change', e => {
  const t = e.target; if (!t.dataset.photo || !t.files?.[0]) return;
  act(async () => {
    const photo = await resizePhoto(t.files[0]);
    if (!S.me) throw { code: 'x' };
    await updateDoc(doc(db, 'users', S.user.uid), { photo });
    toast('Photo enregistrée');
  });
});
app.addEventListener('submit', e => {
  e.preventDefault();
  const kind = e.target.dataset.form, f = S.f;
  if (kind === 'signup') act(async () => {
    const name = (f.name || '').trim();
    if ((f.password || '').length < 8) throw { code: 'auth/weak-password' };
    if (!f.terms) throw { code: 'terms' };
    S.pendingName = name;
    const cred = await createUserWithEmailAndPassword(auth, (f.email || '').trim(), f.password);
    await updateProfile(cred.user, { displayName: name });
    S.f.password = '';
  });
  if (kind === 'delete-account') act(async () => {
    const u = auth.currentUser;
    await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, f['del-password'] || ''));
    S.f['del-password'] = '';
    unsubAll();
    await wipeAccount(u.uid);
    await deleteUser(u);
    S.f = {}; S.ob = { city: '', waitCity: '', gouts: [] }; S.view = null;
    toast('Ton compte a été supprimé. Bonne continuation !');
  });
  if (kind === 'login') act(async () => { await signInWithEmailAndPassword(auth, (f.email || '').trim(), f.password || ''); S.f.password = ''; });
  if (kind === 'reset') act(async () => { await sendPasswordResetEmail(auth, (f.email || '').trim()); S.screen = 'login'; toast('Lien envoyé. Regarde ta boîte mail.'); });
  if (kind === 'send') {
    const text = (f.msg || '').trim(); if (!text) return;
    S.f.msg = ''; render();
    sendMessage(S.view.id, text.slice(0, 1000)).catch(err => { S.f.msg = text; S.err = errFr(err); render(); });
  }
  if (kind === 'meet') act(async () => {
    const w = (f['m-when'] || '').trim(), p = (f['m-where'] || '').trim(); if (!w || !p) return;
    await updateDoc(doc(db, 'conversations', S.view.id), { meeting: { when: w, where: p, by: S.user.uid, status: 'proposed' } });
    await sendMessage(S.view.id, `Je te propose de se retrouver : ${w}, ${p}.`);
    S.view = { ...S.view, propose: false };
  });
  if (kind === 'report') act(async () => {
    const c = S.convos.find(x => x.id === S.view.id);
    await addDoc(collection(db, 'reports'), { by: S.user.uid, target: other(c), convId: c.id, reason: (f['r-reason'] || '').trim(), status: 'open', createdAt: serverTimestamp() });
    S.f['r-reason'] = ''; S.view = { ...S.view, report: false }; toast('Merci, on regarde ça vite.');
  });
  if (kind === 'request') act(async () => {
    const title = (f['rq-title'] || '').trim();
    if (title.length < 3) { S.err = 'Dis-nous ce que tu as envie de faire.'; return; }
    let at = null;
    if (f['rq-date']) {
      const d = new Date(`${f['rq-date']}T${f['rq-time'] || '12:00'}`);
      if (isNaN(d)) throw { code: 'x' };
      if (d < new Date(Date.now() - 36e5)) { S.err = 'Choisis une date à venir.'; return; }
      at = Timestamp.fromDate(d);
    }
    const g = (f['rq-gout'] || '').trim().slice(0, 30);
    await addDoc(collection(db, 'requests'), {
      title, details: (f['rq-details'] || '').trim().slice(0, 400), where: (f['rq-where'] || '').trim().slice(0, 80),
      gout: ALL_GOUTS.find(x => norm(x) === norm(g)) || g, at, spots: Number(f['rq-spots'] || 1),
      city: S.me.city, authorId: S.user.uid, joined: [], status: 'open', createdAt: serverTimestamp(),
    });
    ['rq-title', 'rq-details', 'rq-date', 'rq-time', 'rq-where', 'rq-gout', 'rq-spots'].forEach(k => delete S.f[k]);
    S.view = null; S.tab = 'partenaires'; toast('Demande publiée !');
  });
  if (kind === 'event') act(async () => {
    const at = new Date(`${f['ev-date']}T${f['ev-time']}`);
    if (isNaN(at)) throw { code: 'x' };
    if (at < new Date()) { S.err = 'Choisis une date à venir.'; return; }
    await addDoc(collection(db, 'events'), {
      title: (f['ev-title'] || '').trim(), where: (f['ev-where'] || '').trim(), details: (f['ev-details'] || '').trim().slice(0, 400),
      city: S.me.city, at: Timestamp.fromDate(at), hostId: S.user.uid, attendees: [], createdAt: serverTimestamp(),
    });
    ['ev-title', 'ev-where', 'ev-details', 'ev-date', 'ev-time'].forEach(k => delete S.f[k]);
    S.view = null; S.tab = 'accueil'; toast('Sortie publiée !');
  });
});
app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.getAttribute('type') === 'submit') return;
  const d = b.dataset;
  if (d.city) {
    const c = CITIES.find(x => x.id === d.city); S.err = '';
    if (c.open) { S.ob.city = c.id; S.ob.waitCity = ''; } else { S.ob.waitCity = c.id; S.ob.city = ''; }
    render(); return;
  }
  if (d.gout) { toggleGout(d.gout); return; }
  if (d.filter) { S.filter = d.filter; render(); return; }
  if (d.rfilter) { S.rfilter = d.rfilter; render(); return; }
  const uid = S.user?.uid;
  switch (d.act) {
    case 'go':
      if (d.to === 'city' && S.me) S.ob.city = S.me.city;
      if (d.to === 'app') { S.screen = 'app'; render(); return; }
      go({ screen: d.to }); break;
    case 'city-next':
      if (!S.ob.city) { S.err = 'Choisis ta ville pour continuer.'; render(); return; }
      if (S.me) act(async () => {
        await updateDoc(doc(db, 'users', uid), { city: S.ob.city });
        S.screen = 'app'; S.tab = 'accueil'; S.filter = 'tous';
      });
      else go({ screen: 'gouts' });
      break;
    case 'waitlist':
      if (waitName().length < 2) { S.err = 'Écris le nom de ta ville.'; render(); return; }
      act(async () => {
      await setDoc(doc(db, 'waitlist', uid), { city: waitName(), name: S.user.displayName || '', createdAt: serverTimestamp() });
      S.screen = 'wait';
    }); break;
    case 'gout-add': addCustomGout(); break;
    case 'finish':
      if (S.ob.gouts.length < 3) { const n = 3 - S.ob.gouts.length; S.err = `Encore ${n} goût${n > 1 ? 's' : ''} à choisir.`; render(); return; }
      act(async () => {
        const name = (S.user.displayName || S.pendingName || 'Toi').slice(0, 30);
        S.screen = 'photo'; // avant l'écriture : l'instantané du profil ne doit pas basculer sur l'appli
        try {
          await setDoc(doc(db, 'users', uid), { name, city: S.ob.city, gouts: S.ob.gouts, bio: '', spot: '', motivation: '', photo: '', role: 'membre', parrainStatus: 'none', createdAt: serverTimestamp(), termsVersion: TERMS_VERSION, termsAt: serverTimestamp() });
        } catch (e) { S.screen = 'gouts'; throw e; }
        S.f['g-search'] = '';
      }); break;
    case 'photo-done': S.screen = 'app'; S.tab = 'parrains'; toast(`Bienvenue à ${cityName(S.me?.city)}, ${S.me?.name || ''} !`); break;
    case 'photo-del': act(() => updateDoc(doc(db, 'users', uid), { photo: '' })); break;
    case 'logout': unsubAll(); signOut(auth); S.f = {}; S.ob = { city: '', waitCity: '', gouts: [] }; break;
    case 'tab': S.view = null; unsub('messages'); S.f['g-search'] = ''; go({ tab: d.tab }); break;
    case 'install':
      if (installEvt) { const ev = installEvt; installEvt = null; ev.prompt(); ev.userChoice.finally(render); }
      break;
    case 'install-hide': localStorage.setItem('escale-install-hide', '1'); render(); break;
    case 'news-partner': {
      // Pré-remplit une demande de partenaire à partir d'une actu.
      const it = S.news[+d.i]; if (!it) return;
      const m = /^(\d{1,2})\s*h\s*(\d{2})?/i.exec(it.time || '');
      Object.assign(S.f, {
        'rq-title': `Aller à : ${it.title}`.slice(0, 80),
        'rq-details': `Quelqu'un pour y aller avec moi ? ${it.url}`.slice(0, 400),
        'rq-where': (it.where || '').slice(0, 80),
        'rq-date': it.date >= new Date().toISOString().slice(0, 10) ? it.date : '',
        'rq-time': m ? `${m[1].padStart(2, '0')}:${m[2] || '00'}` : '',
        'rq-gout': '', 'rq-spots': '1',
      });
      S.err = ''; go({ view: { type: 'request-new' } }); break;
    }
    case 'view':
      S.err = '';
      if (d.type === 'chat') openChat(d.id);
      if (d.type === 'parrain') watchUser(d.id);
      go({ view: { type: d.type, id: d.id } }); break;
    case 'back': unsub('messages'); go({ view: null }); break;
    case 'req-join': act(async () => {
      const r = S.requests.find(x => x.id === d.id);
      await updateDoc(doc(db, 'requests', r.id), { joined: arrayUnion(uid) });
      await openConv(r.authorId, r.id, `Salut ${S.hosts[r.authorId]?.name || ''} ! Partant·e pour « ${r.title} ».`);
    }); break;
    case 'req-chat': act(async () => { const r = S.requests.find(x => x.id === d.id); await openConv(r.authorId, r.id); }); break;
    case 'req-leave': act(() => updateDoc(doc(db, 'requests', d.id), { joined: arrayRemove(uid) })); break;
    case 'req-close': act(() => updateDoc(doc(db, 'requests', d.id), { status: 'closed' })); break;
    case 'req-open': act(() => updateDoc(doc(db, 'requests', d.id), { status: 'open' })); break;
    case 'hello': act(async () => {
      const cid = convId(uid, d.id);
      const ref = doc(db, 'conversations', cid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, { members: [uid, d.id].sort(), lastText: '', lastAt: serverTimestamp(), lastFrom: '', readAt: {} });
        S.f.msg = `Salut ${S.hosts[d.id]?.name || ''} ! Je viens d'arriver à ${cityName(S.me.city)}.`;
      }
      S.tab = 'messages'; S.view = { type: 'chat', id: cid }; openChat(cid);
    }); break;
    case 'join': updateDoc(doc(db, 'events', d.id), { attendees: arrayUnion(uid) }).then(() => toast("C'est noté, à bientôt !")).catch(err => { S.err = errFr(err); render(); }); break;
    case 'leave': updateDoc(doc(db, 'events', d.id), { attendees: arrayRemove(uid) }).catch(err => { S.err = errFr(err); render(); }); break;
    case 'event-del': act(() => deleteDoc(doc(db, 'events', d.id))); break;
    case 'accept': act(async () => {
      const c = S.convos.find(x => x.id === S.view.id);
      await updateDoc(doc(db, 'conversations', c.id), { 'meeting.status': 'accepted' });
      await sendMessage(c.id, `C'est d'accord pour ${c.meeting.when} !`);
      toast('Rencontre confirmée');
    }); break;
    case 'propose-on': S.view = { ...S.view, propose: true, report: false }; render(); document.getElementById('m-when')?.focus(); break;
    case 'propose-off': S.view = { ...S.view, propose: false }; render(); break;
    case 'report-on': S.view = { ...S.view, report: true, propose: false }; render(); document.getElementById('r-reason')?.focus(); break;
    case 'report-off': S.view = { ...S.view, report: false }; render(); break;
    case 'save-bio': act(async () => {
      const name = (S.f['p-name'] || '').trim().replace(/\s+/g, ' ').slice(0, 30);
      if (!name) { S.err = 'Ton prénom ne peut pas être vide.'; return; }
      S.f['p-name'] = name;
      await updateDoc(doc(db, 'users', uid), { name, bio: (S.f['p-bio'] || '').trim().slice(0, 400), spot: (S.f['p-spot'] || '').trim().slice(0, 80) });
      toast('Profil enregistré');
    }); break;
    case 'parrain-apply': act(async () => {
      await updateDoc(doc(db, 'users', uid), { parrainStatus: 'pending', motivation: (S.f['p-motiv'] || '').trim().slice(0, 600) });
      toast('Candidature envoyée');
    }); break;
    case 'parrain-cancel': act(() => updateDoc(doc(db, 'users', uid), { parrainStatus: 'none' })); break;
    case 'approve': act(() => updateDoc(doc(db, 'users', d.id), { role: 'parrain', parrainStatus: 'approved' })); break;
    case 'refuse': act(() => updateDoc(doc(db, 'users', d.id), { parrainStatus: 'refused' })); break;
    case 'report-done': act(() => updateDoc(doc(db, 'reports', d.id), { status: 'done' })); break;
  }
});
