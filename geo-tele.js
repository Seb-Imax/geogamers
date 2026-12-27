/* Géo sur l'ecran du maitre (la tele) : ou il se place, ce qu'il ressent, ce qu'il dit.
   Pendant la manche, il DEVIENT le chrono ; a la revelation, son anneau s'eteint et son visage revient.
   Regles : il ne cache jamais la carte ; il ne donne jamais d'indice avant la revelation (il ne dit jamais ce qui a ete tape) ;
   pendant la manche, seule sa bulle passe quelques secondes sous le chrono, sur un coin de la tele, jamais sur les telephones ;
   sa couleur est toujours celle du niveau en cours (1 bleu, 2 dore, 3 rouge) ; s'il n'a pas la place de parler, il se tait. */
window.GeoTele = function () {
  "use strict";
  /* ---------- ses phrases ----------
     Pour en ajouter : une ligne de plus dans la bonne liste. Il les tire au hasard, sans redire la meme tant qu'il n'a pas fait le tour.
     {nom} un joueur, {manche} le numero de la manche, {gagnants} « le gagnant » ou « les gagnants », {perdants} pareil,
     {egaux} « Lea et Jayson », {autres} le reste. {?ancien} n'ecrit rien : la phrase demande juste qu'il y en ait un. Une barre | coupe en deux bulles ; ce qui n'a pas de sens sur le moment est saute. */
  const PHRASES = {
    niveau1: ["La manche {manche} commence, alors maintenant concentrez-vous et fermez-la !"],   // les trois annonces de niveau : une seule fois chacune, en entrant dans le niveau
    niveau2: ["Points doublés. C'est le moment de se réveiller, {nom}."],                    // {nom} = le dernier du classement
    niveau3: ["Points triplés. Ceux qui sont nuls vont le rester, mais trois fois plus."],
    derniereManche: ["Dernière manche{points} ! {nom}, c'est maintenant ou jamais."],        // {nom} = le dernier du classement
    miPartie: ["Mi-temps ! Pour certains, il est encore temps de sauver l'honneur."],         // au milieu de la partie, sur la pancarte
    reprise: ["De retour ! Voyons voir si la pause vous a rendus plus intelligents."],        // le maitre reprend une partie arretee
    minuit: ["Bonne année ! Profitez-en, dans quelques secondes vous redevenez mauvais."],    // le 1er janvier a minuit, une seule fois
    premierCoup: [                                   // il trouve le jeu au premier essai
      "{nom}, du premier coup ! Contrôle antidopage, s'il vous plaît.",
      "{nom} a trouvé direct. Il sort jamais de chez lui, ça se voit.",
      "{?cherchent}{nom} a déjà trouvé. Et les autres, vous attendez quoi ?",                    // {?cherchent} : seulement si un autre joueur cherche encore
      "Premier essai, {nom} ! Un coup de bol, on est d'accord ?",
      "{nom} trouve direct. Combien d'heures de jeu, sérieusement ?",
      "Quelqu'un surveille l'écran de {nom} ? C'était un peu trop rapide.",
      "{?cherchent}{nom} a trouvé du premier coup. Pas de pression, les autres.",
      "Du premier coup, {nom}. Va falloir arrêter de frimer maintenant."
    ],
    dernierEssai: [                                  // il trouve au troisieme essai
      "{nom}, c'est pas trop tôt.",
      "{nom}, c'était moins une !",
      "C'était vraiment ta dernière chance, {nom}."
    ],
    rate: [                                          // il a rate ses trois essais
      "{nom}, trois essais, trois ratés… T'as maintenant le temps d'aller nous chercher à boire, non ?",
      "On a perdu {nom}. Enfin, il était déjà pas très présent.",
      "Une minute de silence pour {nom}.",
      "{?jouent}Bon, {nom} va regarder les grands jouer maintenant.",                            // {?jouent} : seulement si un autre joueur n'a pas fini
      "Trois essais, {nom}. Trois. Même au hasard, on fait mieux.",
      "La prochaine fois, {nom}, on te mettra un jeu pour enfants.",
      "Trois sur trois à côté. À ce stade, c'est presque un talent."
    ],
    miTemps: [                                       // moitie du temps, et personne n'a trouve
      "Vous jouez ou vous faites la sieste ?",
      "C'est quand vous voulez, hein.",
      "Vous voulez un indice ?… | Et bah non !",
      "{nom}, retire la main de ton slip, t'as besoin de tes deux mains !"
    ],
    aide: [                                          // il ouvre les 6 propositions du bonus
      "{nom} demande de l'aide. On juge pas… enfin si.",
      "{nom} sort les petites roues. C'est mignon.",
      "Oh, {nom} a besoin d'un QCM pour s'en sortir ?"
    ],
    bonusTrouve: ["{nom} a même le nom exact. Je soupçonne un sérieux manque de vie sociale."],      // il trouve le nom de la carte tout seul, sans les propositions
    tousTrouve: ["{?facile}Bravo les génies, vous avez réussi le niveau facile."],            // tous les joueurs ont trouve le jeu ; {?facile} : seulement au niveau 1
    dernierSeul: ["{nom} fait durer le suspense… ou alors il a juste aucune idée."],          // tous les autres ont fini depuis quelques secondes
    rallonge: [                                      // le maitre ajoute 15 s
      "15 secondes de plus. Dites merci, bande d'assistés.",
      "Allez, 15 secondes de rab. Soyez reconnaissants.",
      "Je vous offre 15 secondes, vu la détresse de certains."
    ],
    erreur: [                                        // un joueur se trompe
      "{nom} s'est trompé… Moquez-vous de lui !",
      "{nom}… T'es sérieux, là ?",
      "C'est vraiment la honte, {nom}.",
      "J'aimerais vraiment pas être à ta place, {nom}.",
      "{nom}, même ma grand-mère n'aurait pas mis ça.",
      "{?essai}{nom}, enlève le doigt de ton nez et concentre-toi !"                             // {?essai} : seulement s'il lui reste un essai
    ],
    dixSecondes: [                                   // {nom} = un joueur qui n'a pas encore fini
      "10 secondes ! Mets n'importe quoi, ça changera pas grand-chose.",
      "10 secondes ! C'est le moment de paniquer.",
      "Allez {nom}, 10 secondes. Fais au moins semblant de chercher.",
      "10 secondes ! {nom}, on t'attend… comme d'habitude.",
      "Dernière ligne droite ! Enfin, pour ceux qui savent où ils vont.",
      "Tic, tac, tic, tac… Ça sent le zéro pointé.",
      "10 secondes… Je dis ça, je dis rien.",
      "On se dépêche, j'ai pas toute la nuit !"
    ],
    tempsEcoule: [                                   // le chrono arrive a zero
      "C'est finiiiii !",
      "Allez, on passe aux réponses maintenant.",
      "Chrono terminé ! Si t'as pas trouvé, c'est tant pis.",
      "Allez, on a pas le temps là, on accélère !",
      "Terminé ! Les jeux sont faits, et pour certains c'est moche.",
      "Stop ! On pose les mains."
    ],
    avantReponse: ["Moment de vérité. Préparez vos meilleures excuses."],                     // la page des resultats s'ouvre, la bonne reponse est encore cachee
    bonneReponse: [                                  // la bonne reponse apparait sur la carte
      "Ta daaam !",
      "C'était pas si compliqué, si ?",
      "On peut applaudir {gagnants} !",
      "C'était évident, pourtant !"
    ],
    personne: [                                      // personne ne marque de points
      "Alors là, je suis déçu.",
      "Il n'y en a vraiment pas un pour relever le niveau, là ?",
      "Vous n'êtes vraiment pas des flèches.",
      "N'hésitez pas à huer {perdants} !"
    ],
    pile: [                                          // son point est pile au bon endroit
      "{nom}, pile dessus. Avoue, t'as habité là-bas.",
      "À ce niveau-là, {nom}, c'est plus du talent, c'est un problème.",
      "{nom}, au millimètre près. Tu dors sur cette map ou quoi ?",
      "Pile dessus, {nom}. C'est presque suspect."
    ],
    loin: [                                          // son point est tres loin
      "Même avec un GPS, {nom} se serait perdu.",
      "{nom}, tu veux que je t'installe Waze, peut-être ?",
      "{nom}, t'étais tellement loin que t'as changé de jeu, là.",
      "{nom} a cliqué les yeux fermés, c'est pas possible autrement."
    ],
    passeDevant: [                                   // il prend la premiere place ; {ancien} = celui qui vient de la perdre, {rang} = ou il est tombe
      "{nom} passe devant. Même moi j'y croyais pas.",
      "{?ancien}Et le nouveau premier est… {nom} !",
      "Et {nom} prend la première place !",
      "{ancien} passe de 1er à {rang}. Ça fait mal à l'ego, hein ?",
      "{nom} passe premier. Attention, il va être insupportable toute la soirée.",
      "Si même {nom} est premier, c'est que vous êtes vraiment mauvais.",
      "{nom} en tête ?! Quelqu'un a vérifié s'il triche ?",
      "{nom} est premier. Profite, ça va pas durer.",
      "Pousse-toi {ancien}, {nom} prend ta place.",
      "{ancien} était premier. C'était bien, hein ? Bah c'est fini."
    ],
    remontada: [                                     // pareil, mais il etait 3e (ou plus loin) juste avant : {avant} = sa place d'avant
      "{nom} passe de {avant} à 1er… Personne ne s'attendait à celle-là !",
      "Et à la surprise générale, {nom} passe de la {avant} à la 1re place !"
    ],
    tete: [                                          // deja premier avant la manche
      "{nom} est encore en tête. Vous comptez réagir un jour ?",
      "Toujours {nom} devant. Vous l'avez laissé gagner exprès ou quoi ?",
      "{nom} campe à la première place. Personne ne veut le déloger ?"
    ],
    dernier: [                                       // deja dernier avant la manche
      "{nom} est toujours dernier. Au moins, il est régulier.",
      "Quelqu'un peut vérifier que {nom} a allumé son téléphone ?",
      "{nom} est abonné à la dernière place. Fidèle au poste.",
      "On pourrait presque changer le nom de la dernière place en « place de {nom} »."
    ],
    nouveauDernier: ["Bienvenue tout en bas, {nom}. La vue est sympa ?"],                     // il vient de tomber a la derniere place
    quitteDernier: ["Oh ! {nom} remonte ! Ne t'enflamme pas trop vite non plus."],            // il etait dernier, il ne l'est plus
    vainqueur: ["{nom} remporte la partie.", "{nom} gagne la partie. Les autres, vous pouvez aller faire la vaisselle."],
    raclee: ["{nom} vous a mis une raclée. Fallait que quelqu'un le dise."],                  // victoire avec beaucoup d'avance
    dernierPodium: [                                 // juste apres le vainqueur
      "{nom}, l'important c'est de participer. C'est ce qu'on dit aux perdants.",
      "Une pensée pour {nom}, qui a fait de son mieux. C'est ça le pire."
    ],
    egalite: ["Eh bien, c'est une égalité pour {egaux}, bien joué à vous ! | Par contre, {autres}, je m'attendais à mieux."]
  };
  /* a quelle frequence il parle (1 = toujours). Apres un silence, il a plus de chances de parler la fois suivante. */
  const CHANCES = { erreur: .4, premierCoup: .6, dernierEssai: .75, rate: .8, miTemps: .75, aide: .6, bonusTrouve: .8, tousTrouve: .8, dernierSeul: .7, rallonge: .8, dixSecondes: .5, tempsEcoule: .75,
    avantReponse: .4, bonneReponse: .5, pile: .9, loin: .7, personne: .85, passeDevant: .85, tete: .35, dernier: .35, nouveauDernier: .7, quitteDernier: .7, dernierPodium: .9 };
  const LIMITES = { moqueries: 2, bulles: 4, apresErreur: 8000, apresAutre: 1200, pareil: 4, seul: 5000 };           // par manche : 2 moqueries et 4 bulles sur les joueurs au plus, avec un silence entre deux (en ms) ; pareil : une phrase unique dans son moment ne revient qu'apres 4 manches ; seul : on se moque du dernier a finir au bout de 5 s
  const COULEUR = { 1: "bleu", 2: "jaune", 3: "rouge" };
  const $ = (s) => document.querySelector(s), rect = (e) => e && !e.closest("[hidden]") && e.getClientRects().length ? e.getBoundingClientRect() : null;
  const g = Geo(document.body, { taille: 160, x: innerWidth / 2, y: -300, cache: true });
  let scene = "", niveau = 1, attentes = [], place = null, visible = false, suivi = null, pose = false, bloque = false, temps = [60, 1];   // pose : il est change en chrono
  const plusTard = (ms, f) => { const s = scene + suivi; attentes.push(setTimeout(() => { if (scene + suivi === s) f(); }, ms)); };
  const oublier = () => { attentes.forEach(clearTimeout); attentes = []; };
  /* le tirage : on garde ce qui a deja ete dit (aussi d'une partie a l'autre, sur cet appareil) */
  let dites = {}; const silence = {}; let dernierNom = "", finBulle = -1e9;
  try { dites = JSON.parse(localStorage.getItem("geo_phrases_dites")) || {}; } catch { }
  const melanger = (l) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  let numero = 0; const redite = {};                 // numero : combien de manches depuis l'ouverture de la page
  const envie = (cle) => { if ((PHRASES[cle] || []).length < 2 && numero - (redite[cle] ?? -99) < LIMITES.pareil) return false; const c = CHANCES[cle] ?? 1, ok = Math.random() < c + (silence[cle] || 0); if (ok) redite[cle] = numero; silence[cle] = ok ? 0 : (silence[cle] || 0) + .25; return ok; };
  /* remplit les {mots} ; rend [] si une partie obligatoire n'a pas de sens maintenant */
  const remplir = (t, mots) => { const l = t.split("|").map((x) => x.trim()), ok = (x) => (x.match(/\{\??\w+\}/g) || []).every((k) => mots[k.replace(/\W/g, "")] != null); return ok(l[0]) ? l.filter(ok).map((x) => x.replace(/\{(\??)(\w+)\}/g, (_, q, k) => (q ? "" : mots[k]))) : []; };
  const possible = (cle, mots) => (PHRASES[cle] || []).some((t) => remplir(t, mots).length);
  function tirer(cle, mots, tient) {
    const toutes = PHRASES[cle] || [], bonnes = (l) => melanger(l).map((t) => [t, remplir(t, mots || {})]).find(([, b]) => b.length && b.every(tient || (() => true)));
    const deja = dites[cle] || [], neuve = bonnes(toutes.filter((t) => !deja.includes(t))), choix = neuve || bonnes(toutes.filter((t) => t !== deja[deja.length - 1])) || bonnes(toutes); if (!choix) return null;
    dites[cle] = (neuve ? deja : []).concat(choix[0]); try { localStorage.setItem("geo_phrases_dites", JSON.stringify(dites)); } catch { }
    return choix[1];
  }
  const lecture = Pancarte.lecture;
  const auHasard = (joueurs) => { const l = Object.values(joueurs || {}).map((j) => j.nom).filter(Boolean), m = l.filter((n) => n !== dernierNom); return melanger(m.length ? m : l)[0]; };
  const liste = (l) => l.length > 1 ? l.slice(0, -1).join(", ") + " et " + l[l.length - 1] : l[0] || null;
  /* seul au bout du classement ? (sens : 1 le premier, -1 le dernier) ; null en cas d'egalite */
  const bout = (l, f, sens) => { const t = l.map((j) => [f(j) || 0, j]).sort((a, b) => sens * (b[0] - a[0])); return t.length > 1 && t[0][0] !== t[1][0] ? t[0][1] : null; };
  const quandLibre = (f) => g.enTrainDeParler() ? plusTard(250, () => quandLibre(f)) : f();

  /* ---------- sa place dans chaque scene : { x, y, t (taille), cote, max, haut } ou null s'il n'y a pas de place ---------- */
  const PLACES = {
    annonce: () => Pancarte.place($("#annonce"), !!aDire),
    manche() {                                         // dans le creux du chrono, qu'il remplit exactement ; sa bulle s'ouvre dessous
      const c = rect($("#cube")); if (!c) return null; const grand = innerWidth >= 900;
      return { x: c.left + c.width / 2, y: c.top + c.height / 2, t: c.width * .63, cote: "sous", police: grand ? Math.max(20, Math.min(32, innerHeight * .026)) : 16, max: Math.min(grand ? innerHeight * .4 : 270, innerWidth - 24), haut: innerHeight * .4 };
    },
    resultat() {                                       // dans la marge vide a cote de la carte, sinon sous les boutons
      const z = rect($("#r-carte")), c = rect($("#r-carte .mono")); if (!z) return null; let marge = null;
      if (c && c.width > 10) {
        const dr = z.right - Math.max(c.right, z.left), ga = Math.min(c.left, z.right) - z.left, droite = dr >= ga - 4, l = droite ? dr : ga, t = Math.min(210, l * .56, z.height * .36);
        const y = z.top + Math.max(t * .74, z.height * .27), zb = rect($("#r-carte .zoomb")), zo = zb && zb.left > z.left + z.width / 2 ? zb : null, serre = droite && l > 260 && zo && y + t * .51 + 170 > zo.top ? z.right - zo.left : 0;      // carte basse : on laisse les boutons du zoom
        if (t >= 50) marge = { x: droite ? z.right - serre - (l - serre) / 2 : z.left + l / 2, y, t, cote: "bas", max: l - serre - 24, haut: (zo && droite && !serre ? zo.top : z.bottom) - y - t * .51 - 24 };
        if (marge && marge.max >= 190) return marge;             // marge etroite : la phrase y serait ecrasee, on prefere sous les boutons s'il y a la place
      }
      const col = rect($(".res-droite")), btn = [...document.querySelectorAll(".res-droite > .btn")].filter((b) => !b.hidden).pop(), r = rect(btn); if (!col || !r) return marge;
      const reste = Math.min(innerHeight, col.bottom) - r.bottom, t = Math.min(170, reste * (reste < 150 ? .5 : .4)); return t >= 60 ? { x: col.left + col.width / 2, y: r.bottom + t * .8, t, cote: "bas", max: col.width - 30, haut: innerHeight - r.bottom - t * 1.31 - 22 } : marge;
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
    l.forEach((t, i) => { const n = lecture(t), dis = () => { g.dire(t, Object.assign({ duree: n }, o)); }; if (i) plusTard(d, dis); else dis(); d += n + 350; });
    finBulle = performance.now() + d; return d;
  }
  function entrer(s, qui) { if (scene === s && suivi === qui) return false; oublier(); g.taire(); bloque = attente = false; g.aller(...g.position(), { arrivee: null }); scene = s; suivi = qui; return true; }
  /* il file vers le chrono et s'y change des qu'il arrive */
  function versChrono(elan) {
    scene = "manche"; g.taire(); g.humeur("neutre").regarder(); placer(true); if (!place) return;
    g.aller(place.x, place.y, { raideur: 46, amorti: 12.4, elan, arrivee: () => { pose = true; g.taille(place.t); g.minuteur(temps[1], temps[0]); $("#cube").classList.add("habite"); plusTard(900, reprendre); if (retour) plusTard(1700, () => { if (peut("reprise")) revenir(); }); } });
  }
  /* il quitte le chrono : l'anneau rentre d'abord dans son corps, puis il s'elance */
  function partir(f) {
    $("#cube").classList.remove("habite"); if (!pose) return f();
    pose = false; bloque = true; g.minuteur(null); plusTard(800, () => { bloque = false; f(); });      // le temps de se rouvrir et de rallumer ses reacteurs
  }

  const rare = (quoi) => quoi !== "erreur" && quoi !== "bon";                                 // ces moments-la meritent d'attendre un peu leur tour
  const reprendre = () => { if (!reserve) return; const e = reserve; reserve = null; if (performance.now() - e[4] < 9000) api.essai(...e); };
  const calme = () => { if (!g.presse() && !g.enTrainDeParler() && !attente) g.humeur("neutre").regarder(); };
  const peut = (cle) => temps[0] > 13 && !attente && bulles < LIMITES.bulles && (cle !== "erreur" || moqueries < LIMITES.moqueries) && performance.now() - finBulle > (cle === "erreur" ? LIMITES.apresErreur : LIMITES.apresAutre);
  let aDire = null, dit10 = false, dit0 = false, mi = null, attente = false, reserve = null, moqueries = 0, bulles = 0, vus = new Set(), cible = false, jugee = false;
  const debuter = () => { mi = reserve = null; moqueries = bulles = seul = 0; dernierDit = false; numero++; };
  let seul = 0, dernierDit = false, retour = false, excuses = false;                          // seul : depuis quand un seul joueur n'a pas fini ; retour : partie reprise ; excuses : il parle juste avant la bonne reponse
  const revenir = () => { if (retour && !g.enTrainDeParler() && parler("reprise")) { retour = false; return true; } return false; };
  const api = {
    phrases: PHRASES, chances: CHANCES, parler, geo: g,
    niveau(n) { if (n === niveau) return; niveau = n; g.couleur(COULEUR[n] || "bleu"); },
    cacher() { if (!scene) return; oublier(); g.taire(); g.minuteur(null, 0, true); pose = bloque = false; $("#cube").classList.remove("habite"); scene = ""; suivi = null; visible = false; g.cacher(); },
    /* ce qu'il dira sur la pancarte : une phrase en entrant dans un niveau, une autre au milieu de la partie et a la derniere manche, sinon rien */
    phraseAnnonce(idx, dif, joueurs, nb, entree, moitie) {
      const l = Object.values(joueurs || {}), nom = auHasard(joueurs), traine = bout(l, (j) => j.total, -1), cle = !entree && traine && nb > 1 && idx === nb - 1 ? "derniereManche" : entree ? "niveau" + dif : moitie ? "miPartie" : "";
      const t = cle && tirer(cle, { nom: traine ? traine.nom : nom, manche: idx + 1, points: ["", ", points doublés", ", points triplés"][dif - 1] }); if (t && !traine && nom && t[0].includes(nom)) dernierNom = nom;
      return t ? t[0] : null;
    },
    /* debut de manche : il s'ecrase sur la pancarte, puis (dans « depart » ms) file se changer en chrono */
    annonce(idx, dif, dit, depart, entree) {
      if (!entrer("annonce", idx)) return; dit10 = dit0 = false; debuter(); aDire = dit;
      plusTard(depart, () => versChrono([-520, 300]));
      partir(() => { g.humeur("neutre").regarder(); api.niveau(dif); placer(true); const p = place || { x: innerWidth / 2, y: innerHeight * .3 }; Pancarte.poser(g, dif, entree, p.x, p.y, plusTard, () => { if (dit) parler("", null, [dit]); }); });
    },
    manche(idx, dif) { if ((scene === "annonce" || scene === "manche") && suivi === idx) { placer(); return; } entrer("manche", idx); dit10 = dit0 = false; debuter(); api.niveau(dif); versChrono(); },
    /* le temps : c'est lui qui le porte ; il s'inquiete a 10 s et panique a la fin (geo.js) */
    tic(reste, part, aucun, restants, nb) {           // aucun : personne n'a trouve ; restants : les pseudos de ceux qui n'ont pas fini ; nb : le nombre de joueurs
      temps = [reste, part]; if (scene !== "manche" || !pose) return; g.minuteur(part, reste);
      if (mi === null) mi = part <= .5; else if (!mi && part <= .5) { mi = true; if (aucun && peut("miTemps") && envie("miTemps") && parler("miTemps", { nom: melanger(restants || [])[0] })) { bulles++; g.humeur("etonne").regarder(); plusTard(4000, () => { if (!g.presse() && !g.enTrainDeParler()) g.humeur("neutre"); }); } }
      if (!(nb > 1 && restants.length === 1)) seul = 0; else if (!seul) seul = performance.now(); else if (!dernierDit && performance.now() - seul > LIMITES.seul && peut("dernierSeul") && !g.enTrainDeParler()) { dernierDit = true; if (envie("dernierSeul") && parler("dernierSeul", { nom: restants[0] })) { bulles++; g.ecraser(.5); } }
      if (reste > 10) dit10 = false; else if (!dit10) { dit10 = true; if (reste === 10 && envie("dixSecondes")) parler("dixSecondes", { nom: melanger(restants || [])[0] }); }
      if (reste > 0) dit0 = false; else if (!dit0) { dit0 = true; if (envie("tempsEcoule") && parler("tempsEcoule")) g.humeur("joie").regarder(); }
    },
    parle: () => attente || !!reserve || g.enTrainDeParler(),
    rallonge() { if (scene === "manche" && pose && !g.enTrainDeParler() && envie("rallonge")) plusTard(350, () => parler("rallonge")); },
    /* un joueur vient de faire un essai (deja visible sur sa tuile) : il jette un oeil, content si c'est bon, moqueur de temps en temps si c'est faux */
    essai(tuile, quoi, nom, sait, depuis) {          // quoi : erreur, rate, premierCoup, dernierEssai, bon, bonusTrouve, aide ; sait : { cherchent, jouent, essai, tous, facile }, pour ne rien dire a cote
      if ((scene === "annonce" || scene === "manche") && !pose) { if (rare(quoi)) reserve = [tuile, quoi, nom, sait, depuis || performance.now()]; return; }      // il n'est pas encore chrono : il en parlera en arrivant
      if (scene !== "manche" || g.presse()) return; const r = rect(tuile); if (!r) return; const mal = quoi === "erreur" || quoi === "rate", voir = () => g.regarder(r.left + r.width / 2, r.top + r.height / 2);
      if (nom && rare(quoi) && (attente || performance.now() - finBulle <= LIMITES.apresAutre)) { if (!reserve) { reserve = [tuile, quoi, nom, sait, depuis || performance.now()]; plusTard(800, reprendre); } return; }      // il finit d'abord sa phrase
      if (attente) return; voir(); if (!mal && quoi !== "aide") g.humeur("joie").sauter(.5);
      const mots = Object.assign({ nom }, sait), bon = quoi === "bon" || quoi === "premierCoup" || quoi === "dernierEssai", moment = nom && (bon && mots.tous ? ["tousTrouve", quoi] : [quoi]).find((c) => possible(c, mots) && peut(c) && (c !== "erreur" || nom !== dernierNom || Math.random() < .5) && envie(c));      // le dernier a trouver : il felicite toute la bande
      if (moment) {
        attente = true; bulles++; if (moment === "erreur") { moqueries++; dernierNom = nom; }
        plusTard(450, () => { attente = false; const d = g.presse() ? 0 : parler(moment, mots); if (d) { g.humeur("joie"); voir(); g.ecraser(.5); } plusTard(d + 200, calme); });
      } else plusTard(1700, calme);
    },
    /* resultat : il suit les points qui tombent, s'etonne de la bonne reponse, puis reagit au classement */
    resultat(idx, res, joueurs, dif) {
      const l = Object.keys(joueurs || {}).map((id) => Object.assign({ id }, joueurs[id])), v = res.vus || {};
      if (entrer("resultat", idx)) { api.niveau(dif); vus = new Set(Object.keys(v)); cible = !!res.cibleVue; jugee = cible && l.every((j) => v[j.id]); g.regarder(); excuses = false; partir(() => {
        g.humeur("neutre"); placer(true); if (cible && !retour) return;
        plusTard(1500, () => { if (revenir() || cible || g.enTrainDeParler() || !envie("avantReponse")) return; const d = parler("avantReponse"); if (!d) return; excuses = true; g.humeur("joie"); plusTard(d, () => { excuses = false; if (!cible) g.humeur("neutre"); }); });
      }); return; }
      const det = (j) => (res.details || {})[j.id] || {}, gain = (j) => det(j).pts || 0;
      const voir = (e) => { const r = rect(e); if (r) g.regarder(r.left + r.width / 2, r.top + r.height / 2); }, pin = (id) => $('#r-carte .pin[data-j="' + CSS.escape(id) + '"]');
      /* un point pile dessus ou completement a cote merite une remarque (la bonne reponse est deja la) */
      const remarque = (ids) => melanger(l.filter((j) => ids.includes(j.id) && v[j.id])).map((j) => { const d = det(j), q = d.place && d.d != null ? (d.ptsPlace || 0) / (100 * (d.coef || 1)) : .5; return [q >= .93 ? "pile" : q <= .08 ? "loin" : "", j]; }).find(([n]) => n && envie(n));
      const lancer = (cle, mots, id) => plusTard(550, () => { if (!g.enTrainDeParler() && parler(cle, mots)) { if (cle === "pile") g.humeur("surprise"); else if (cle === "loin") g.humeur("joie"); if (id) voir(pin(id)); } });
      const neufs = Object.keys(v).filter((id) => !vus.has(id)); neufs.forEach((id) => { vus.add(id); voir(pin(id)); });
      if (res.cibleVue && !cible) { cible = true; if (excuses) { excuses = false; g.taire(); } g.humeur("surprise"); voir($("#r-carte .pin.cible"));
        const ont = l.filter((j) => gain(j) > 0).length, tous = l.length && l.every((j) => v[j.id]), m = remarque(Object.keys(v));      // on n'applaudit que si tout est deja devoile
        if (m) lancer(m[0], { nom: m[1].nom }, m[1].id); else if (envie("bonneReponse")) lancer("bonneReponse", { gagnants: tous && ont ? ont > 1 ? "les gagnants" : "le gagnant" : null });
      } else if (cible && neufs.length) { const m = remarque(neufs); if (m) lancer(m[0], { nom: m[1].nom }, m[1].id); }
      if (cible && !jugee && l.length && l.every((j) => v[j.id])) {
        jugee = true; const T = (j) => j.total || 0, A = (j) => T(j) - gain(j), memes = (sens) => { const a = bout(l, A, sens), b = bout(l, T, sens); return a && b && a.id === b.id ? b : null; };
        const avant = l.length > 1 ? bout(l, A, 1) : null, apres = l.length > 1 ? bout(l, T, 1) : null;
        plusTard(2300, () => quandLibre(() => {          // le temps que le classement ait fini de bouger, et lui de parler
          const li = rect($(".res-droite .cl-liste")); if (li) g.regarder(li.left + li.width / 2, li.top + 20); const repos = (d) => plusTard(Math.max(2400, d), () => g.humeur("neutre").regarder());
          if (apres && (!avant || avant.id !== apres.id)) { g.humeur("fete"); const place = (f, j) => 1 + l.filter((x) => f(x) > f(j)).length, de = place(A, apres), mots = { nom: apres.nom, ancien: avant && avant.nom, rang: avant && place(T, avant) + "e", avant: de + "e" };
            const d = envie("passeDevant") ? (de > 2 && Math.random() < .7 && parler("remontada", mots)) || parler("passeDevant", mots) : 0; plusTard(3500, () => g.humeur("joie")); repos(Math.max(5600, d)); }
          else if (!l.some(gain)) { g.humeur("stress").flaque(1); repos(envie("personne") ? parler("personne", { perdants: l.length > 1 ? "les perdants" : "le perdant" }) : 0); }
          else { g.humeur("joie"); const a = bout(l, A, -1), b = bout(l, T, -1);      // la derniere place vient de changer de main, ou rien ne bouge
            const m = a && b && a.id !== b.id ? melanger([["nouveauDernier", b], ["quitteDernier", a]]).find(([n]) => envie(n)) : idx < 2 ? null : melanger([["tete", memes(1)], ["dernier", memes(-1)]]).find(([n, j]) => j && envie(n)); repos(m ? parler(m[0], { nom: m[1].nom }) : 0); }
        }));
      }
    },
    /* le maitre reprend une partie arretee : il le dira des qu'il sera en place */
    reprise() { retour = true; },
    /* podium : la partie est finie, il reprend sa couleur principale */
    podium(joueurs) {
      if (!entrer("podium", 0)) return; partir(() => { g.humeur("etonne").regarder(); api.niveau(1); placer(true); });
      const l = Object.values(joueurs || {}).sort((a, b) => (b.total || 0) - (a.total || 0)), seul = l.length && (l.length < 2 || (l[0].total || 0) > (l[1].total || 0));
      const haut = l.length ? l[0].total || 0 : 0, noms = (f) => liste(l.filter(f).map((j) => j.nom));
      plusTard(1900, () => {
        g.humeur("fete"); const ecart = l.length > 1 ? haut - (l[1].total || 0) : 0, queue = bout(l, (j) => j.total, -1);
        let d = seul ? (ecart >= Math.max(100, haut * .25) && Math.random() < .5 && parler("raclee", { nom: l[0].nom })) || parler("vainqueur", { nom: l[0].nom }) : parler("egalite", { egaux: noms((j) => (j.total || 0) === haut), autres: noms((j) => (j.total || 0) < haut) });
        if (d && seul && queue && envie("dernierPodium")) { plusTard(d + 500, () => { g.humeur("joie"); parler("dernierPodium", { nom: queue.nom }); }); d += 5500; }
        plusTard(Math.max(4700, d), () => g.humeur("joie")); plusTard(Math.max(6300, d + 1500), () => g.clin());
      });
    }
  };
  /* minuit, le 1er janvier : des qu'il est la et qu'il a fini sa phrase, dans les 5 minutes, une seule fois */
  let fetee = 0; try { fetee = +localStorage.getItem("geo_minuit") || 0; } catch { }
  setInterval(() => {
    const d = new Date(FB.maintenant()); if (d.getMonth() || d.getDate() !== 1 || d.getHours() || d.getMinutes() > 4 || fetee === d.getFullYear()) return;
    if (!visible || !scene || scene === "annonce" || (scene === "manche" && (!pose || (temps[0] > 0 && temps[0] < 18))) || bloque || attente || g.enTrainDeParler() || g.presse() || !parler("minuit")) return;
    fetee = d.getFullYear(); try { localStorage.setItem("geo_minuit", fetee); } catch { } if (pose) g.sauter(.8); else { g.humeur("fete").regarder(); plusTard(5200, () => g.humeur("joie")); }
  }, 500);
  return api;
};
