/* Géo sur l'ecran du maitre (la tele) : ou il se place, ce qu'il ressent, ce qu'il dit.
   Pendant la manche, il DEVIENT le chrono ; a la revelation, il ravale son anneau et redevient lui-meme.
   Regles : il ne cache jamais la carte ; il ne donne jamais d'indice avant la revelation (il ne dit jamais ce qui a ete tape) ;
   pendant la manche, seule sa bulle passe quelques secondes sous le chrono, sur un coin de la tele, jamais sur les telephones ;
   sa couleur est toujours celle du niveau en cours (1 bleu, 2 dore, 3 rouge) ; s'il n'a pas la place de parler, il se tait. */
window.GeoTele = function () {
  "use strict";
  /* ---------- ses phrases ----------
     Pour en ajouter : une ligne de plus dans la bonne liste. Il les tire au hasard, sans redire la meme tant qu'il n'a pas fait le tour.
     {nom} un joueur, {manche} le numero de la manche, {gagnants} « le gagnant » ou « les gagnants », {perdants} pareil,
     {egaux} « Lea et Jayson », {autres} le reste. Une barre | coupe en deux bulles ; ce qui n'a pas de sens sur le moment est saute. */
  const PHRASES = {
    niveau1: [                                       // annonce d'une manche de niveau 1
      "La manche {manche} commence, alors maintenant concentrez-vous et fermez-la !",
      "{nom}, enlève le doigt de ton nez, ça va commencer !",
      "{nom}, retire la main de ton slip, t'as besoin de tes deux mains !"
    ],
    niveau2: ["Points doublés."],
    niveau3: ["Points triplés."],
    erreur: [                                        // un joueur se trompe
      "{nom} s'est trompé… Moquez-vous de lui !",
      "{nom}… T'es sérieux, là ?",
      "C'est vraiment la honte, {nom}.",
      "J'aimerais vraiment pas être à ta place, {nom}.",
      "{nom}, même ma grand-mère n'aurait pas mis ça."
    ],
    dixSecondes: ["Plus que 10 secondes."],
    tempsEcoule: [                                   // le chrono arrive a zero
      "C'est finiiiii !",
      "Allez, on passe aux réponses maintenant.",
      "Chrono terminé ! Si t'as pas trouvé, c'est tant pis.",
      "Allez, on a pas le temps là, on accélère !"
    ],
    bonneReponse: [                                  // la bonne reponse apparait sur la carte
      "Ta daaam !",
      "C'était pas si compliqué, si ?",
      "On peut applaudir {gagnants} !"
    ],
    personne: [                                      // personne ne marque de points
      "Alors là, je suis déçu.",
      "Il n'y en a vraiment pas un pour relever le niveau, là ?",
      "Vous n'êtes vraiment pas des flèches.",
      "N'hésitez pas à huer {perdants} !"
    ],
    passeDevant: ["{nom} passe devant."],
    vainqueur: ["{nom} remporte la partie."],
    egalite: ["Eh bien, c'est une égalité pour {egaux}, bien joué à vous ! | Par contre, {autres}, je m'attendais à mieux."]
  };
  /* a quelle frequence il parle (1 = toujours). Apres un silence, il a plus de chances de parler la fois suivante. */
  const CHANCES = { niveau1: .65, erreur: .4, dixSecondes: .5, tempsEcoule: .75, bonneReponse: .5, personne: .85, passeDevant: .85 };
  const ERREURS = { ecart: 9000, max: 2 };           // moqueries : 9 s au moins entre deux bulles, 2 au plus par manche
  const COULEUR = { 1: "bleu", 2: "jaune", 3: "rouge" };
  const $ = (s) => document.querySelector(s), rect = (e) => e && !e.closest("[hidden]") && e.getClientRects().length ? e.getBoundingClientRect() : null;
  const g = Geo(document.body, { taille: 160, x: innerWidth / 2, y: -300, cache: true });
  let scene = "", niveau = 1, attentes = [], place = null, visible = false, suivi = null, pose = false, bloque = false, temps = [60, 1];   // pose : il est change en chrono
  const plusTard = (ms, f) => { const s = scene + suivi; attentes.push(setTimeout(() => { if (scene + suivi === s) f(); }, ms)); };
  const oublier = () => { attentes.forEach(clearTimeout); attentes = []; };
  /* le tirage : on garde ce qui a deja ete dit (aussi d'une partie a l'autre, sur cet appareil) */
  let dites = {}; const silence = {}; let dernierNom = "", derniereBulle = -1e9;
  try { dites = JSON.parse(localStorage.getItem("geo_phrases_dites")) || {}; } catch { }
  const melanger = (l) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const envie = (cle) => { const c = CHANCES[cle] ?? 1, ok = Math.random() < c + (silence[cle] || 0); silence[cle] = ok ? 0 : (silence[cle] || 0) + .25; return ok; };
  /* remplit les {mots} ; rend [] si une partie obligatoire n'a pas de sens maintenant */
  const remplir = (t, mots) => { const l = t.split("|").map((x) => x.trim()), ok = (x) => (x.match(/\{(\w+)\}/g) || []).every((k) => mots[k.slice(1, -1)]); return ok(l[0]) ? l.filter(ok).map((x) => x.replace(/\{(\w+)\}/g, (_, k) => mots[k])) : []; };
  function tirer(cle, mots, tient) {
    const toutes = PHRASES[cle] || [], bonnes = (l) => melanger(l).map((t) => [t, remplir(t, mots || {})]).find(([, b]) => b.length && b.every(tient || (() => true)));
    const deja = dites[cle] || [], neuve = bonnes(toutes.filter((t) => !deja.includes(t))), choix = neuve || bonnes(toutes.filter((t) => t !== deja[deja.length - 1])) || bonnes(toutes); if (!choix) return null;
    dites[cle] = (neuve ? deja : []).concat(choix[0]); try { localStorage.setItem("geo_phrases_dites", JSON.stringify(dites)); } catch { }
    return choix[1];
  }
  const lecture = (t) => Math.max(1500, Math.min(5200, 900 + t.split(" ").length * 85 + t.length * 33));      // le temps de lire
  const auHasard = (joueurs) => { const l = Object.values(joueurs || {}).map((j) => j.nom).filter(Boolean), m = l.filter((n) => n !== dernierNom); return melanger(m.length ? m : l)[0]; };
  const liste = (l) => l.length > 1 ? l.slice(0, -1).join(", ") + " et " + l[l.length - 1] : l[0] || "";

  /* ---------- sa place dans chaque scene : { x, y, t (taille), cote, max, haut } ou null s'il n'y a pas de place ---------- */
  const PLACES = {
    annonce() {
      const a = $("#annonce"), h = a.offsetHeight || 260, t = Math.max(74, Math.min(210, innerHeight * .2, innerWidth * .34)), x = innerWidth / 2 - (aDire ? t * (innerWidth > 700 ? .95 : .62) : 0);
      return { x, y: innerHeight / 2 - h / 2 - t * .36, t, cote: "droite", max: Math.min(innerWidth - x - t * .59 - 26, Math.max(270, t * 2.35)) };
    },
    manche() {                                         // dans le creux du chrono, qu'il remplit exactement ; sa bulle s'ouvre dessous
      const c = rect($("#cube")); if (!c) return null; const grand = innerWidth >= 900;
      return { x: c.left + c.width / 2, y: c.top + c.height / 2, t: c.width * .63, cote: "sous", police: grand ? Math.max(20, Math.min(32, innerHeight * .026)) : 16, max: Math.min(grand ? innerHeight * .4 : 270, innerWidth - 24), haut: innerHeight * .4 };
    },
    resultat() {                                       // dans la marge vide a cote de la carte, sinon sous les boutons
      const z = rect($("#r-carte")), c = rect($("#r-carte .mono")); if (!z) return null;
      if (c && c.width > 10) {
        const dr = z.right - Math.max(c.right, z.left), ga = Math.min(c.left, z.right) - z.left, droite = dr >= ga - 4, l = droite ? dr : ga, t = Math.min(210, l * .56, z.height * .36);
        const y = z.top + Math.max(t * .74, z.height * .27), zo = rect($("#r-carte .zoomb")), serre = droite && l > 260 && zo && y + t * .51 + 170 > zo.top ? z.right - zo.left : 0;      // carte basse : on laisse les boutons du zoom
        if (t >= 50) return { x: droite ? z.right - serre - (l - serre) / 2 : z.left + l / 2, y, t, cote: "bas", max: l - serre - 24, haut: (zo && droite && !serre ? zo.top : z.bottom) - y - t * .51 - 24 };
      }
      const col = rect($(".res-droite")), btn = [...document.querySelectorAll(".res-droite > .btn")].filter((b) => !b.hidden).pop(), r = rect(btn); if (!col || !r) return null;
      const reste = Math.min(innerHeight, col.bottom) - r.bottom, t = Math.min(170, reste * .5); return t >= 60 ? { x: col.left + col.width / 2, y: r.bottom + t * .8, t, cote: "bas", max: col.width - 30, haut: innerHeight - r.bottom - t * 1.31 - 22 } : null;
    },
    podium() {
      const p = rect($("#f-podium .rang")), ti = rect($("#v-fin .titre")); if (!p) return null;
      if (p.left >= 170) { const t = Math.min(230, p.left * .6); return { x: p.left - t * .66, y: p.top + p.height / 2 - 6, t, cote: "bas", max: Math.min(2 * t * .66 - 16, 2 * (p.left - t * .66) - 24) }; }
      return ti ? { x: p.right - 48, y: ti.top + ti.height / 2 - 4, t: 84, cote: "gauche", max: 0 } : null;
    }
  };
  function placer(force) {
    if (!scene || bloque) return; const p = PLACES[scene](); place = p;
    if (!p) { if (visible) { visible = false; g.cacher(); } return; }
    const [x, y] = g.position(), loin = Math.hypot(p.x - x, p.y - y);
    if (!visible) { visible = true; g.aller(p.x, scene === "annonce" ? -p.t : p.y, { direct: true }).montrer(); }          // la premiere fois, il tombe du ciel
    if (force || loin > 3) g.aller(p.x, p.y, scene === "annonce" ? { raideur: 80, amorti: 12.5 } : { raideur: 46, amorti: 12.4 });
    g.taille(scene === "manche" && !pose ? p.t * 1.5 : p.t);      // en vol il reste bien visible ; il ne retrecit qu'en versant son anneau
  }
  setInterval(placer, 200); addEventListener("resize", () => placer());
  $("#v-resultat").addEventListener("scroll", () => { if (scene !== "resultat" || !visible) return; const p = PLACES.resultat(); if (p) { place = p; g.aller(p.x, p.y, { direct: true }); } }, { passive: true });   // sur telephone, il defile avec la carte
  /* il choisit une phrase qui tient dans la place, et la dit (en deux bulles s'il le faut). Rend sa duree, 0 s'il se tait. */
  function parler(cle, mots, deja) {
    const p = place, o = p && { cote: p.cote, max: p.max, haut: p.haut, police: p.police }; if (!p || !(p.max > 60)) return 0;
    const l = deja || tirer(cle, mots, (t) => g.tient(t, o)); if (!l) return 0; let d = 0;
    l.forEach((t, i) => { const n = lecture(t), dis = () => { derniereBulle = performance.now(); g.dire(t, Object.assign({ duree: n }, o)); }; if (i) plusTard(d, dis); else dis(); d += n + 350; });
    derniereBulle = performance.now(); return d;
  }
  function entrer(s, qui) { if (scene === s && suivi === qui) return false; oublier(); g.taire(); bloque = false; g.aller(...g.position(), { arrivee: null }); scene = s; suivi = qui; return true; }
  /* il file vers le chrono et s'y change des qu'il arrive */
  function versChrono(elan) {
    scene = "manche"; g.taire(); g.humeur("neutre").regarder(); placer(true); if (!place) return;
    g.aller(place.x, place.y, { raideur: 46, amorti: 12.4, elan, arrivee: () => { pose = true; g.taille(place.t); g.minuteur(temps[1], temps[0]); $("#cube").classList.add("habite"); } });
  }
  /* il quitte le chrono : l'anneau rentre d'abord dans son corps, puis il s'elance */
  function partir(f) {
    $("#cube").classList.remove("habite"); if (!pose) return f();
    pose = false; bloque = true; g.minuteur(null); plusTard(580, () => { bloque = false; f(); });
  }

  let aDire = null, dit10 = false, dit0 = false, moqueries = 0, vus = new Set(), cible = false, jugee = false;
  const api = {
    phrases: PHRASES, chances: CHANCES, parler, geo: g,
    niveau(n) { if (n === niveau) return; niveau = n; g.couleur(COULEUR[n] || "bleu"); },
    cacher() { if (!scene) return; oublier(); g.taire(); g.minuteur(null, 0, true); pose = bloque = false; $("#cube").classList.remove("habite"); scene = ""; suivi = null; visible = false; g.cacher(); },
    /* debut de manche : il s'ecrase sur l'annonce, puis file se changer en chrono */
    annonce(idx, dif, joueurs) {
      if (!entrer("annonce", idx)) return 0; dit10 = dit0 = false; moqueries = 0; temps = [60, 1]; const attente = pose ? 580 : 0, cle = "niveau" + dif, nom = auHasard(joueurs);
      aDire = idx === 0 || envie(cle) ? tirer(cle, { nom, manche: idx + 1 }) : null; if (aDire && aDire.join().includes(nom)) dernierNom = nom;
      const depart = aDire ? 1200 + lecture(aDire[0]) : 2550;
      partir(() => {
        g.humeur("neutre").regarder(); api.niveau(dif); placer(true);
        const [x, y] = g.position(); g.aller(place ? place.x : x, place ? place.y : y, { raideur: 80, amorti: 12.5, arrivee: () => {
          g.ecraser(.55).flaque(.34);
          plusTard(400, () => { g.humeur(dif === 3 ? "surprise" : dif === 2 ? "etonne" : "joie").forme(dif === 3 ? "etoile" : dif === 2 ? "oreilles" : "losange", .3); if (aDire) parler(cle, null, aDire.slice(0, 1)); });
        } });
        plusTard(depart, () => versChrono([-520, 300]));
      });
      return attente + depart + 350;                   // la carte reste affichee jusque-la
    },
    manche(idx, dif) { if ((scene === "annonce" || scene === "manche") && suivi === idx) { placer(); return; } entrer("manche", idx); dit10 = dit0 = false; moqueries = 0; api.niveau(dif); versChrono(); },
    /* le temps : c'est lui qui le porte ; il s'inquiete a 10 s et panique a la fin (geo.js) */
    tic(reste, part) {
      temps = [reste, part]; if (scene !== "manche" || !pose) return; g.minuteur(part, reste);
      if (reste > 10) dit10 = false; else if (!dit10) { dit10 = true; if (reste === 10 && envie("dixSecondes")) parler("dixSecondes"); }
      if (reste > 0) dit0 = false; else if (!dit0) { dit0 = true; if (envie("tempsEcoule") && parler("tempsEcoule")) g.humeur("joie").regarder(); }
    },
    parle: () => g.enTrainDeParler(),
    /* un joueur vient de faire un essai (deja visible sur sa tuile) : il jette un oeil, content si c'est bon, moqueur de temps en temps si c'est faux */
    essai(tuile, bon, nom) {
      if (scene !== "manche" || !pose || g.presse()) return; const r = rect(tuile); if (!r) return; const voir = () => g.regarder(r.left + r.width / 2, r.top + r.height / 2); voir(); let d = 1700; if (bon) g.humeur("joie").sauter(.5);
      else if (nom && temps[0] > 14 && moqueries < ERREURS.max && performance.now() - derniereBulle > ERREURS.ecart && (nom !== dernierNom || Math.random() < .5) && envie("erreur")) {
        moqueries++; dernierNom = nom; d = 4600; plusTard(450, () => { if (!g.presse() && parler("erreur", { nom })) { g.humeur("joie"); voir(); g.ecraser(.5); } });
      }
      plusTard(d, () => { if (!g.presse() && !g.enTrainDeParler()) g.humeur("neutre").regarder(); });
    },
    /* resultat : il suit les points qui tombent, s'etonne de la bonne reponse, puis reagit au classement */
    resultat(idx, res, joueurs, dif) {
      const l = Object.keys(joueurs || {}).map((id) => Object.assign({ id }, joueurs[id])), v = res.vus || {};
      if (entrer("resultat", idx)) { api.niveau(dif); vus = new Set(Object.keys(v)); cible = !!res.cibleVue; jugee = cible && l.every((j) => v[j.id]); g.regarder(); partir(() => { g.humeur("neutre"); placer(true); }); return; }
      const gain = (j) => (((res.details || {})[j.id] || {}).pts) || 0; let suite = 0;
      const voir = (e) => { const r = rect(e); if (r) g.regarder(r.left + r.width / 2, r.top + r.height / 2); };
      Object.keys(v).filter((id) => !vus.has(id)).forEach((id) => { vus.add(id); voir($('#r-carte .pin[data-j="' + CSS.escape(id) + '"]')); });
      if (res.cibleVue && !cible) { cible = true; g.humeur("surprise"); voir($("#r-carte .pin.cible"));
        const ont = l.filter((j) => gain(j) > 0).length, tous = l.length && l.every((j) => v[j.id]);      // on n'applaudit que si tout est deja devoile
        if (envie("bonneReponse")) { suite = 700 + lecture("C'était pas si compliqué, si ?"); plusTard(550, () => { parler("bonneReponse", { gagnants: tous && ont ? ont > 1 ? "les gagnants" : "le gagnant" : "" }); }); }
      }
      if (cible && !jugee && l.length && l.every((j) => v[j.id])) {
        jugee = true;
        const tete = (f) => { const t = l.map((j) => [f(j), j]).sort((a, b) => b[0] - a[0]); return t[0][0] > 0 && (t.length < 2 || t[0][0] > t[1][0]) ? t[0][1] : null; };
        const avant = tete((j) => (j.total || 0) - gain(j)), apres = tete((j) => j.total || 0);
        plusTard(Math.max(2300, suite), () => {         // le temps que le classement ait fini de bouger, et lui de parler
          const li = rect($(".res-droite .cl-liste")); if (li) g.regarder(li.left + li.width / 2, li.top + 20);
          if (apres && l.length > 1 && (!avant || avant.id !== apres.id)) { g.humeur("fete"); if (envie("passeDevant")) parler("passeDevant", { nom: apres.nom }); plusTard(3500, () => g.humeur("joie")); plusTard(5600, () => g.humeur("neutre").regarder()); }
          else if (!l.some(gain)) { g.humeur("stress").flaque(1); const d = envie("personne") ? parler("personne", { perdants: l.length > 1 ? "les perdants" : "le perdant" }) : 0; plusTard(Math.max(2400, d), () => g.humeur("neutre").regarder()); }
          else { g.humeur("joie"); plusTard(2400, () => g.humeur("neutre").regarder()); }
        });
      }
    },
    /* podium : la partie est finie, il reprend sa couleur principale */
    podium(joueurs) {
      if (!entrer("podium", 0)) return; partir(() => { g.humeur("etonne").regarder(); api.niveau(1); placer(true); });
      const l = Object.values(joueurs || {}).sort((a, b) => (b.total || 0) - (a.total || 0)), seul = l.length && (l.length < 2 || (l[0].total || 0) > (l[1].total || 0));
      const haut = l.length ? l[0].total || 0 : 0, noms = (f) => liste(l.filter(f).map((j) => j.nom));
      plusTard(1900, () => {
        g.humeur("fete"); const d = seul ? parler("vainqueur", { nom: l[0].nom }) : parler("egalite", { egaux: noms((j) => (j.total || 0) === haut), autres: noms((j) => (j.total || 0) < haut) });
        plusTard(Math.max(4700, d), () => g.humeur("joie")); plusTard(Math.max(6300, d + 1500), () => g.clin());
      });
    }
  };
  return api;
};
