/* Géo sur l'ecran du maitre (la tele) : ou il se place, ce qu'il ressent, ce qu'il dit.
   Regles : il ne cache jamais la vue d'un joueur ni la carte ; il ne donne jamais d'indice avant la revelation ;
   sa couleur est toujours celle du niveau en cours (1 bleu, 2 dore, 3 rouge) ; s'il n'a pas la place de parler, il se tait. */
window.GeoTele = function () {
  "use strict";
  /* ---------- ses phrases : une au hasard dans chaque liste. {nom} = le pseudo du joueur ---------- */
  const PHRASES = {
    niveau1: [],
    niveau2: ["Points doublés."],
    niveau3: ["Points triplés."],
    dixSecondes: ["Plus que 10 secondes."],
    passeDevant: ["{nom} passe devant."],
    vainqueur: ["{nom} remporte la partie."]
  };
  const COULEUR = { 1: "bleu", 2: "jaune", 3: "rouge" };
  const $ = (s) => document.querySelector(s), rect = (e) => e && !e.closest("[hidden]") && e.getClientRects().length ? e.getBoundingClientRect() : null;
  const g = Geo(document.body, { taille: 160, x: innerWidth / 2, y: -300, cache: true });
  let scene = "", niveau = 1, attentes = [], place = null, visible = false, suivi = null;
  const plusTard = (ms, f) => { const s = scene + suivi; attentes.push(setTimeout(() => { if (scene + suivi === s) f(); }, ms)); };
  const oublier = () => { attentes.forEach(clearTimeout); attentes = []; };
  const phrase = (cle, nom) => { const l = PHRASES[cle] || []; return l.length ? l[Math.floor(Math.random() * l.length)].replace("{nom}", nom || "") : ""; };

  /* ---------- sa place dans chaque scene : { x, y, t (taille), cote, max, haut } ou null s'il n'y a pas de place ---------- */
  const PLACES = {
    annonce() {
      const a = $("#annonce"), h = a.offsetHeight || 260, t = Math.max(74, Math.min(210, innerHeight * .2, innerWidth * .34)), x = innerWidth / 2 - (PHRASES["niveau" + niveau].length ? t * .62 : 0);
      return { x, y: innerHeight / 2 - h / 2 - t * .36, t, cote: "droite", max: innerWidth - x - t * .59 - 26 };
    },
    manche() {
      const e = rect($("#etat")), b = rect($(".boutons-maitre")); if (!e || !b) return null;
      const y = e.top + e.height / 2, ligne = Math.abs(y - (b.top + b.height / 2)) < 24;
      if (!ligne) return { x: 14 + 26, y, t: 52, cote: "droite", max: 0 };            // telephone en portrait : a gauche de l'etat, et il se tait (sa bulle cacherait l'etat)
      const t = Math.min(104, Math.max(46, e.height * 1.9)), trou = b.left - e.right; if (trou < t + 22) return null;
      const x = e.right + 14 + t / 2; return { x, y: y - 3, t, cote: "droite", max: b.left - (x + t * .59) - 26, haut: 84 };
    },
    resultat() {                                       // dans la marge vide a cote de la carte, sinon sous les boutons
      const z = rect($("#r-carte")), c = rect($("#r-carte .mono")); if (!z) return null;
      if (c && c.width > 10) {
        const dr = z.right - Math.max(c.right, z.left), ga = Math.min(c.left, z.right) - z.left, droite = dr >= ga - 4, l = droite ? dr : ga, t = Math.min(210, l * .56, z.height * .36);
        const y = z.top + Math.max(t * .74, z.height * .27), zo = rect($("#r-carte .zoomb")), serre = droite && l > 260 && zo && y + t * .51 + 90 > zo.top ? z.right - zo.left : 0;      // carte basse : on laisse les boutons du zoom
        if (t >= 50) return { x: droite ? z.right - serre - (l - serre) / 2 : z.left + l / 2, y, t, cote: "bas", max: l - serre - 24 };
      }
      const col = rect($(".res-droite")), btn = [...document.querySelectorAll(".res-droite > .btn")].filter((b) => !b.hidden).pop(), r = rect(btn); if (!col || !r) return null;
      const reste = Math.min(innerHeight, col.bottom) - r.bottom, t = Math.min(170, reste * .5); return t >= 60 ? { x: col.left + col.width / 2, y: r.bottom + t * .8, t, cote: "bas", max: col.width - 30 } : null;
    },
    podium() {
      const p = rect($("#f-podium .rang")), ti = rect($("#v-fin .titre")); if (!p) return null;
      if (p.left >= 170) { const t = Math.min(230, p.left * .6); return { x: p.left - t * .66, y: p.top + p.height / 2 - 6, t, cote: "bas", max: Math.min(2 * t * .66 - 16, 2 * (p.left - t * .66) - 24) }; }
      return ti ? { x: p.right - 48, y: ti.top + ti.height / 2 - 4, t: 84, cote: "gauche", max: 0 } : null;
    }
  };
  function placer(force) {
    if (!scene) return; const p = PLACES[scene](); place = p;
    if (!p) { if (visible) { visible = false; g.cacher(); } return; }
    const [x, y] = g.position(), loin = Math.hypot(p.x - x, p.y - y);
    if (!visible) { visible = true; g.aller(p.x, scene === "annonce" ? -p.t : p.y, { direct: true }).montrer(); }          // la premiere fois, il tombe du ciel
    if (force || loin > 3) g.aller(p.x, p.y, scene === "annonce" ? { raideur: 80, amorti: 10.5 } : { raideur: 48, amorti: 11 });
    g.taille(p.t);
  }
  setInterval(placer, 200); addEventListener("resize", () => placer());
  $("#v-resultat").addEventListener("scroll", () => { if (scene !== "resultat" || !visible) return; const p = PLACES.resultat(); if (p) { place = p; g.aller(p.x, p.y, { direct: true }); } }, { passive: true });   // sur telephone, il defile avec la carte
  function parler(cle, nom, duree) { const t = phrase(cle, nom), p = place; if (t && p && p.max > 60) g.dire(t, { cote: p.cote, max: p.max, haut: p.haut, duree }); }
  function entrer(s, qui) { if (scene === s && suivi === qui) return false; oublier(); g.taire(); scene = s; suivi = qui; return true; }

  let dit10 = false, humeurTemps = "", vus = new Set(), cible = false, jugee = false;
  const api = {
    phrases: PHRASES, geo: g,
    niveau(n) { if (n === niveau) return; niveau = n; g.couleur(COULEUR[n] || "bleu"); },
    cacher() { if (!scene) return; oublier(); g.taire(); scene = ""; suivi = null; visible = false; g.cacher(); },
    /* debut de manche : il se pose sur l'annonce, puis file se ranger en bas */
    annonce(idx, dif) {
      if (!entrer("annonce", idx)) return; dit10 = false; humeurTemps = "";
      api.niveau(dif); g.humeur("neutre").regarder(); placer(true);
      plusTard(420, () => { g.ecraser(.5).humeur(dif === 3 ? "surprise" : dif === 2 ? "etonne" : "joie"); parler("niveau" + dif, "", 2050); });
      plusTard(2550, () => { scene = "manche"; g.humeur("neutre"); placer(true); });
    },
    manche(idx, dif) { if (scene === "annonce" && suivi === idx) return; if (entrer("manche", idx)) { dit10 = false; humeurTemps = ""; g.humeur("neutre").regarder(); } api.niveau(dif); placer(); },
    /* le temps : il surveille le chrono, s'inquiete a 10 s et panique a la fin */
    tic(reste) {
      if (scene !== "manche") return;
      const h = reste > 10 ? "" : reste > 6 ? "stress" : reste > 0 ? "panique" : "fini"; if (h === humeurTemps) return; humeurTemps = h;
      if (!h || h === "fini") { if (!h) dit10 = false; g.humeur("neutre").regarder(); return; }
      const c = rect($("#cube")) || { left: innerWidth - 60, top: 10, width: 50, height: 50 }; g.regarder(c.left + c.width / 2, c.top + c.height / 2).humeur(h);
      if (!dit10 && reste >= 10) { dit10 = true; parler("dixSecondes"); }
    },
    /* un joueur vient de faire un essai (deja visible sur sa tuile) : il jette un oeil, content si c'est bon */
    essai(tuile, bon) {
      if (scene !== "manche" || humeurTemps) return; const r = rect(tuile); if (!r) return; g.regarder(r.left + r.width / 2, r.top + r.height / 2); if (bon) g.humeur("joie").sauter(.6);
      plusTard(1700, () => { if (!humeurTemps) g.humeur("neutre").regarder(); });
    },
    /* resultat : il suit les points qui tombent, s'etonne de la bonne reponse, puis reagit au classement */
    resultat(idx, res, joueurs, dif) {
      const l = Object.keys(joueurs || {}).map((id) => Object.assign({ id }, joueurs[id])), v = res.vus || {};
      if (entrer("resultat", idx)) { api.niveau(dif); g.humeur("neutre").regarder(); vus = new Set(Object.keys(v)); cible = !!res.cibleVue; jugee = cible && l.every((j) => v[j.id]); placer(true); return; }
      const voir = (e) => { const r = rect(e); if (r) g.regarder(r.left + r.width / 2, r.top + r.height / 2); };
      Object.keys(v).filter((id) => !vus.has(id)).forEach((id) => { vus.add(id); voir($('#r-carte .pin[data-j="' + CSS.escape(id) + '"]')); });
      if (res.cibleVue && !cible) { cible = true; g.humeur("surprise"); voir($("#r-carte .pin.cible")); }
      if (cible && !jugee && l.length && l.every((j) => v[j.id])) {
        jugee = true; const gain = (j) => (((res.details || {})[j.id] || {}).pts) || 0;
        const tete = (f) => { const t = l.map((j) => [f(j), j]).sort((a, b) => b[0] - a[0]); return t[0][0] > 0 && (t.length < 2 || t[0][0] > t[1][0]) ? t[0][1] : null; };
        const avant = tete((j) => (j.total || 0) - gain(j)), apres = tete((j) => j.total || 0);
        plusTard(2300, () => {                          // le temps que le classement ait fini de bouger
          const li = rect($(".res-droite .cl-liste")); if (li) g.regarder(li.left + li.width / 2, li.top + 20);
          if (apres && l.length > 1 && (!avant || avant.id !== apres.id)) { g.humeur("fete"); parler("passeDevant", apres.nom, 3300); plusTard(3500, () => g.humeur("joie")); plusTard(5600, () => g.humeur("neutre").regarder()); }
          else { g.humeur(l.some(gain) ? "joie" : "stress"); plusTard(2400, () => g.humeur("neutre").regarder()); }
        });
      }
    },
    /* podium : la partie est finie, il reprend sa couleur principale */
    podium(joueurs) {
      if (!entrer("podium", 0)) return; api.niveau(1); g.humeur("etonne").regarder(); placer(true);
      const l = Object.values(joueurs || {}).sort((a, b) => (b.total || 0) - (a.total || 0)), seul = l.length && (l.length < 2 || (l[0].total || 0) > (l[1].total || 0));
      plusTard(1900, () => { g.humeur("fete"); if (seul) parler("vainqueur", l[0].nom, 4200); }); plusTard(6600, () => g.humeur("joie")); plusTard(8200, () => g.clin());
    }
  };
  return api;
};
