/* Géo sur l'ecran du maitre (la tele) : ou il se place, ce qu'il ressent, ce qu'il dit.
   Pendant la manche, il DEVIENT le chrono ; a la revelation, son anneau s'eteint et son visage revient.
   Regles : il ne cache jamais la carte ; il ne donne jamais d'indice avant la revelation (il ne dit jamais ce qui a ete tape) ;
   pendant la manche, seule sa bulle passe quelques secondes sous le chrono, sur un coin de la tele, jamais sur les telephones ;
   sa couleur est toujours celle du niveau en cours (1 bleu, 2 dore, 3 rouge) ; s'il n'a pas la place de parler, il se tait. */
window.GeoTele = function () {
  "use strict";
  /* ---------- ses phrases ----------
     Pour en ajouter : une ligne de plus dans la bonne liste. Il les tire au hasard ; une fois dite, une phrase ne revient plus de la partie (s'il n'en a plus pour un moment, il se tait).
     {nom} un joueur, {manche} le numero de la manche, {gagnants} « le gagnant » ou « les gagnants », {perdants} pareil,
     {egaux} « Lea et Jayson », {autres} le reste. {?ancien} n'ecrit rien : la phrase demande juste qu'il y en ait un. Une barre | coupe en deux bulles ; ce qui n'a pas de sens sur le moment est saute. */
  const PHRASES = {
    niveau1: ["La manche {manche} commence, voyons voir de quoi vous êtes capables !"],   // les trois annonces de niveau : une seule fois chacune, en entrant dans le niveau
    niveau2: ["Points doublés. C'est le moment de se réveiller, {nom}."],                    // {nom} = le dernier du classement
    niveau3: ["Points triplés. Ceux qui sont nuls vont le rester, mais trois fois plus."],
    derniereManche: ["Dernière manche{points} ! {nom}, c'est maintenant ou jamais."],        // {nom} = le dernier du classement
    miPartie: ["Mi-temps ! Pour certains, il est encore temps de sauver l'honneur."],         // au milieu de la partie, sur la pancarte
    reprise: [                                   // le maitre reprend une partie arretee
      "De retour ! Voyons voir si la pause vous a rendus plus intelligents.",
      "Vous revoilà. Bon, j'en étais où ? Ah oui, vous êtes nuls.",
      "On reprend ! J'ai même eu le temps de recharger ma batterie. | Je vous laisse deviner où est mon port de recharge. | Indice : ce n'est pas très loin de la prostate.",
      "La pause est finie. Vos mauvaises réponses m'avaient manqué."
    ],
    minuit: ["Bonne année ! Profitez-en, dans quelques secondes vous redevenez mauvais."],    // le 1er janvier a minuit, une seule fois
    arrivee: [                                       // un joueur arrive dans le salon
      "{nom} est là. Le niveau vient de baisser d'un coup.",
      "Ah, {nom}. J'avais demandé des bons joueurs, pourtant."
    ],
    tousLa: ["Tout le monde est là ? Bon… on fera avec ce qu'on a."],                         // les trois sont dans le salon, juste avant de lancer
    merci: ["Merci d'avoir joué. Enfin, merci à ceux qui savaient jouer."],                   // tout a la fin, apres le podium
    premierCoup: [                                   // il trouve le jeu au premier essai
      "{nom}, du premier coup ! Quelqu'un lui a fait un contrôle antidopage avant ?",
      "{nom} a trouvé direct. Il sort jamais de chez lui, ça se voit.",
      "{?cherchent}{nom} a déjà trouvé. Et les autres, vous attendez quoi ?",                    // {?cherchent} : seulement si un autre joueur cherche encore
      "Premier essai, {nom} ! Un coup de bol, on est d'accord ?",
      "{nom} qui trouve direct. Mais t'as combien d'heures de jeu, sérieusement ?",
      "Quelqu'un surveille l'écran de {nom} ? C'était un peu trop rapide.",
      "{?cherchent}{nom} a trouvé du premier coup. Pas de pression, les autres.",
      "Du premier coup, {nom}. Va falloir arrêter de frimer maintenant.",
      "{nom} a déjà trouvé. Même moi, j'avais pas fini de regarder l'image.",
      "Un seul essai pour {nom}. Qui lui a donné les réponses ?",
      "{nom} a trouvé avant que j'aie le temps de me moquer. C'est vexant."
    ],
    deuxiemeEssai: ["{nom} a trouvé. Comme quoi, tout arrive."],                              // il trouve au deuxieme essai
    dernierEssai: [                                  // il trouve au troisieme essai
      "{nom}, c'est pas trop tôt.",
      "{nom}, c'était moins une !",
      "C'était vraiment ta dernière chance, {nom}.",
      "Troisième essai, {nom}. J'allais appeler les secours.",
      "Ouf, {nom} ! J'avais déjà préparé ma blague sur ton échec.",
      "{nom} trouve au dernier moment. On va dire que c'était calculé.",
      "{nom} a trouvé. Lentement, mais il a trouvé."
    ],
    rate: [                                          // il a rate ses trois essais
      "{nom}, trois essais, trois ratés… T'as maintenant le temps d'aller nous chercher à boire, non ?",
      "On a perdu {nom}. Enfin, il était déjà pas très présent.",
      "Une minute de silence pour {nom}.",
      "{?jouent}Bon, {nom} va regarder les grands jouer maintenant.",                            // {?jouent} : seulement si un autre joueur n'a pas fini
      "Trois essais, {nom}. Trois. Même au hasard, on fait mieux.",
      "La prochaine fois, {nom}, on te mettra un jeu pour enfants.",
      "Trois sur trois à côté. À ce stade, c'est presque un talent.",
      "{nom}, retire la main de ton slip, t'as besoin de tes deux mains !",
      "{nom} a grillé ses trois essais. Il peut poser son téléphone, et sa fierté.",
      "{nom}, c'est terminé. Tu peux regarder, mais touche à rien.",
      "Et {nom} est éliminé. On l'applaudit quand même, pour l'effort."
    ],
    miTemps: [                                       // moitie du temps, et personne n'a trouve
      "Vous jouez ou vous faites la sieste ?",
      "C'est quand vous voulez, hein.",
      "Vous voulez un indice ?… | Jamais de la vie !"
    ],
    aide: [                                          // il ouvre les 6 propositions du bonus
      "{nom} demande de l'aide. On juge pas… enfin si.",
      "{nom} a besoin des 6 propositions. C'est mignon.",
      "Oh, {nom} a besoin d'un QCM pour s'en sortir ?",
      "{nom} prend le joker de la honte.",
      "{nom} appelle un ami. L'ami, c'est moi.",
      "Voilà tes six propositions, {nom}. Tu veux que je te les lise aussi ?",
      "{nom} triche… Ah non, c'est autorisé. Tant pis pour sa dignité."
    ],
    bonusTrouve: [                                   // il trouve le nom de la carte tout seul, sans les propositions
      "{nom} a même le nom exact. Je soupçonne un sérieux manque de vie sociale.",
      "{nom} connaît même le nom de la map. Faut sortir un peu, des fois.",
      "Le nom exact, {nom} ! Ça te servira jamais dans la vie, mais bravo.",
      "{nom} a même la map. Les autres, prenez des notes."
    ],
    bonusRate: ["Le nom de la map, {nom}… Presque. Enfin non, même pas."],                    // il rate le nom de la carte
    tousTrouve: ["{?facile}Bravo les génies, vous avez réussi le niveau facile."],            // tous les joueurs ont trouve le jeu ; {?facile} : seulement au niveau 1
    dernierSeul: [                                   // tous les autres ont fini depuis quelques secondes
      "{nom} fait durer le suspense… ou alors il a juste aucune idée.",
      "Tout le monde a fini, sauf {nom}. Qui est surpris ?",
      "{nom}, on attend plus que toi. Prends ton temps… Non, je rigole, dépêche-toi !",
      "Tout le monde regarde {nom}. Mais aucun stress, hein.",
      "Chut… {nom} réfléchit. C'est rare, profitez.",
      "Si {nom} s'est endormi, quelqu'un peut le réveiller ?"
    ],
    rallonge: [                                      // le maitre ajoute 15 s
      "15 secondes de plus. Dites pas merci, surtout !",
      "Allez, 15 secondes de rab. Soyez reconnaissants.",
      "Je vous offre 15 secondes, vu la détresse de certains.",
      "15 secondes en plus. C'est pas le temps qui vous manque, c'est le talent.",
      "15 secondes de plus pour vous tromper plus lentement.",
      "Encore 15 secondes ? Le maître du jeu est trop gentil avec vous.",
      "Cadeau : 15 secondes. C'est Noël, avec une semaine de retard.",
      "On rallonge de 15 secondes. À ce niveau-là, c'est de la charité."
    ],
    erreur: [                                        // un joueur se trompe
      "{nom} s'est trompé… Moquez-vous de lui !",
      "{nom}… T'es sérieux, là ?",
      "C'est vraiment la honte, {nom}.",
      "J'aimerais vraiment pas être à ta place, {nom}.",
      "{nom}, même ma grand-mère n'aurait pas osé mettre ça.",
      "{?essai}{nom}, enlève le doigt de ton nez et concentre-toi !",                             // {?essai} : seulement s'il lui reste un essai
      "Non, {nom}. Juste… non.",
      "{nom} a répondu avec beaucoup d'assurance. Et c'est faux.",
      "Raté, {nom}. Mais j'ai bien rigolé, merci.",
      "{nom} vient d'inventer une nouvelle façon de se tromper."
    ],
    dixSecondes: [                                   // {nom} = un joueur qui n'a pas encore fini
      "10 secondes ! Mettez n'importe quoi, ça changera pas grand-chose.",
      "10 secondes ! C'est le moment de paniquer.",
      "Allez {nom}, 10 secondes. Fais au moins semblant de chercher.",
      "10 secondes ! {nom}, on t'attend… comme d'habitude.",
      "Dernière ligne droite ! Enfin, pour ceux qui savent où ils vont.",
      "Tic, tac, tic, tac… Ça sent le zéro pointé.",
      "10 secondes… Je dis ça, je dis rien.",
      "On se dépêche, j'ai pas toute la nuit !",
      "10 secondes, {nom} ! Même ma batterie réfléchit plus vite que toi.",
      "10 secondes ! {nom} transpire, ça se voit d'ici.",
      "Dans 10 secondes, je me moque. Préparez-vous."
    ],
    tempsEcoule: [                                   // le chrono arrive a zero
      "C'est finiiiii !",
      "Allez, on passe aux réponses maintenant.",
      "Chrono terminé ! Si t'as pas trouvé, c'est tant pis.",
      "Allez, on a pas le temps là, on accélère !",
      "Terminé ! Les jeux sont faits, et pour certains c'est moche.",
      "Stop ! On pose les mains.",
      "À ce rythme-là, on sera arrivés en 2028 avant la fin du jeu.",
      "Stop ! On lâche les téléphones !",
      "Trop tard. C'est bête, hein ?",
      "Temps écoulé ! Respirez, le pire est passé… ou pas.",
      "Driiing ! La récré est finie.",
      "C'est terminé. J'ai vu des escargots plus rapides."
    ],
    avantReponse: ["Moment de vérité. Préparez vos meilleures excuses.", "Roulement de tambour…", "Accrochez-vous, y'en a qui vont pleurer."],      // la page des resultats s'ouvre, la bonne reponse est encore cachee
    bonneReponse: [                                  // la bonne reponse apparait sur la carte
      "Ta daaam !",
      "C'était pas si compliqué, si ?",
      "On peut applaudir {gagnants} !",
      "C'était évident, pourtant !",
      "C'était là. Juste là. Sous votre nez.",
      "Et maintenant, tout le monde va dire « je le savais ».",
      "Regardez bien, ça vous servira… ou pas.",
      "Surprise ! Enfin, surtout pour vous.",
      "Eh oui, c'était là. Gardez vos excuses pour plus tard.",
      "Maintenant que vous le savez, ça a l'air facile, hein ?"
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
      "Pile dessus, {nom}. C'est presque suspect.",
      "En plein dans le mille, {nom}. C'est presque énervant.",
      "Dans le mille, {nom}. Je dis bravo parce que je suis obligé.",
      "{nom} connaît cette map mieux que sa poche."
    ],
    loin: [                                          // son point est tres loin
      "Même avec un GPS, {nom} se serait perdu.",
      "{nom}, t'as besoin de Waze, peut-être ?",
      "{nom}, t'étais tellement loin que t'as changé de jeu, là.",
      "{nom} a cliqué les yeux fermés, c'est pas possible autrement.",
      "{nom} était plus près du frigo que de la bonne réponse.",
      "{nom} a visé la map d'à côté.",
      "{nom} a visé… bah on sait pas trop quoi, en fait.",
      "{nom}, à cette distance, il faut prendre l'avion.",
      "Si on cherchait l'endroit le plus loin, {nom} aurait gagné.",
      "{nom}, la prochaine fois, tourne la carte dans le bon sens.",
      "Quelqu'un peut aller chercher {nom} ? Il est vraiment loin, là."
    ],
    passeDevant: [                                   // il prend la premiere place ; {ancien} = celui qui vient de la perdre, {rang} = ou il est tombe
      "{nom} passe devant. Même moi j'y croyais pas.",
      "{?ancien}Et le nouveau premier est… {nom} !",
      "Et {nom} prend la première place !",
      "{ancien} passe de 1er à {rang}. Ça fait mal à l'ego, hein ?",
      "{nom} passe premier. Attention, il risque d'être insupportable.",
      "Si même {nom} est premier, c'est que les autres sont vraiment mauvais.",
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
      "{nom} campe à la première place. Personne ne veut le déloger ?",
      "Encore {nom} en tête. Les autres, vous faites de la figuration ?",
      "{nom} est toujours devant. Ça commence à devenir ennuyeux.",
      "{nom} reste premier. Quelqu'un peut lui couper le wifi ?",
      "{nom} garde la tête… et bientôt, elle passera plus la porte.",
      "Toujours {nom}. Les autres, mettez-vous à deux, ça ira peut-être mieux."
    ],
    dernier: [                                       // deja dernier avant la manche
      "{nom} est toujours dernier. Au moins, il est régulier.",
      "Quelqu'un peut vérifier que {nom} a allumé son téléphone ?",
      "{nom} est abonné à la dernière place. Fidèle au poste.",
      "On pourrait presque changer le nom de la dernière place en « place de {nom} ».",
      "{nom} garde sa dernière place. Faut dire que personne n'en veut."
    ],
    nouveauDernier: [                                   // il vient de tomber a la derniere place
      "Bienvenue tout en bas, {nom}. La vue est sympa ?",
      "{nom} est le nouveau dernier. Installe-toi, t'es là pour un moment.",
      "Et {nom} touche le fond. Il paraît qu'après, on peut que remonter.",
      "{nom} découvre la dernière place. Fais comme chez toi.",
      "Chute libre pour {nom}. C'était beau à voir.",
      "{nom} passe dernier. C'est lui qui fait le service, maintenant."
    ],
    quitteDernier: ["Oh ! {nom} remonte ! Ne t'enflamme pas trop vite non plus.", "{nom} n'est plus dernier ! Sortez le champagne !"],      // il etait dernier, il ne l'est plus
    vainqueur: ["{nom} remporte la partie.", "{nom} gagne la partie. Les autres, vous pouvez aller faire la vaisselle."],
    raclee: ["{nom} vous a mis une raclée. Fallait que quelqu'un le dise."],                  // victoire avec beaucoup d'avance
    dernierPodium: [                                 // juste apres le vainqueur
      "{nom}, l'important c'est de participer. C'est ce qu'on dit aux perdants.",
      "Une pensée pour {nom}, qui a fait de son mieux. C'est ça le pire."
    ],
    egalite: ["Eh bien, c'est une égalité pour {egaux}, bien joué à vous ! | Par contre, {autres}, je m'attendais à mieux."]
  };
  /* a quelle frequence il parle (1 = toujours). Apres un silence, il a plus de chances de parler la fois suivante. */
  const CHANCES = { erreur: .4, premierCoup: .6, deuxiemeEssai: .6, dernierEssai: .75, rate: .8, miTemps: .75, aide: .6, bonusTrouve: .8, bonusRate: .8, tousTrouve: .8, dernierSeul: .7, rallonge: .8, dixSecondes: .5, tempsEcoule: .75,
    avantReponse: .4, bonneReponse: .5, pile: .9, loin: .7, personne: .85, passeDevant: .85, tete: .35, dernier: .35, nouveauDernier: .7, quitteDernier: .7, dernierPodium: .9 };
  /* silence : apres chaque phrase, il se tait 7 s, et ce qui arrive pendant ce temps est perdu (il n'enchaine jamais) ; par manche : 2 moqueries et 3 phrases sur les joueurs au plus ;
     seul : on se moque du dernier a finir au bout de 5 s ; patience : une phrase sur le classement peut attendre son tour jusqu'a 12 s */
  const LIMITES = { silence: 7000, moqueries: 2, bulles: 3, seul: 5000, patience: 12000 };
  const FREQUENTS = { erreur: 2, premierCoup: 1.5, loin: 1.5 };                               // combien de fois par manche ces moments arrivent a peu pres (1 pour les autres)
  const COULEUR = { 1: "bleu", 2: "jaune", 3: "rouge" };
  const $ = (s) => document.querySelector(s), rect = (e) => e && !e.closest("[hidden]") && e.getClientRects().length ? e.getBoundingClientRect() : null;
  const g = Geo(document.body, { taille: 160, x: innerWidth / 2, y: -300, cache: true });
  let salon = null, scene = "", niveau = 1, attentes = [], place = null, visible = false, suivi = null, pose = false, bloque = false, temps = [60, 1];   // pose : il est change en chrono
  const plusTard = (ms, f) => { const s = scene + suivi; attentes.push(setTimeout(() => { if (scene + suivi === s) f(); }, ms)); };
  const oublier = () => { attentes.forEach(clearTimeout); attentes = []; };
  /* le tirage : ce qui a ete dit pendant cette partie ne revient plus (garde sur cet appareil, meme si la page est rechargee) ; ce qui a ete dit aux parties d'avant passe en dernier */
  const silence = {}; let memoire = { dites: [], avant: [] }, dernierNom = "", finBulle = -1e9, manches = 1;      // manches : combien il en reste, celle-ci comprise
  try { const m = JSON.parse(localStorage.getItem("geo_repliques")); if (m && Array.isArray(m.dites) && Array.isArray(m.avant)) memoire = m; } catch { }
  const retenir = () => { try { localStorage.setItem("geo_repliques", JSON.stringify(memoire)); } catch { } };
  const nouvellePartie = () => { memoire = { dites: [], avant: [...new Set(memoire.dites.concat(memoire.avant))].slice(0, 400) }; retenir(); };
  const melanger = (l) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const reste = (cle) => (PHRASES[cle] || []).filter((x) => !memoire.dites.includes(x));      // ce qu'il n'a pas encore dit
  const libre = () => !attente && !enPause && !g.enTrainDeParler() && !(salon && salon.enTrainDeParler()) && performance.now() - finBulle >= LIMITES.silence;
  /* a-t-il envie de parler ? Il etale ses phrases : plus il reste de manches, moins il en depense a chaque fois */
  const envie = (cle) => { const n = reste(cle).length; if (!n || !libre()) return false; const b = CHANCES[cle], c = b == null ? 1 : b <= 0 ? b : Math.min(b, Math.max(b * .35, n / (manches * (FREQUENTS[cle] || 1)))), ok = Math.random() < c + (silence[cle] || 0); silence[cle] = ok ? 0 : (silence[cle] || 0) + Math.max(0, c) * .4; return ok; };
  /* remplit les {mots} ; rend [] si une partie obligatoire n'a pas de sens maintenant */
  const remplir = (t, mots) => { const l = t.split("|").map((x) => x.trim()), ok = (x) => (x.match(/\{\??\w+\}/g) || []).every((k) => mots[k.replace(/\W/g, "")] != null); return ok(l[0]) ? l.filter(ok).map((x) => x.replace(/\{(\??)(\w+)\}/g, (_, q, k) => (q ? "" : mots[k]))) : []; };
  const possible = (cle, mots) => reste(cle).some((t) => remplir(t, mots).length);
  const voix = (l) => (l.length ? Voix.trouver(l.join(" | ")) : null);      // l'enregistrement qui va avec ces bulles, s'il y en a un
  const rang = (l) => { const v = voix(l); return v ? Voix.rang(v) : 9; };               // la vraie voix de Seb d'abord, puis les copies, puis les bulles sans voix
  /* une ou deux bulles, avec la voix : chacune a sa duree. Rend la duree totale */
  function prononcer(qui, l, o) {
    const v = voix(l), t = (v && v.t) || l, c = v ? [0, ...(v.c || []), v.d + .35] : null, durees = t.map((x, i) => c && c.length === t.length + 1 ? (c[i + 1] - c[i]) * 1000 - (i < t.length - 1 ? 60 : 0) : lecture(x)), ecart = v ? 60 : 350, total = durees.reduce((a, b) => a + b, 0) + ecart * (t.length - 1);
    let d = 0, son = null; const debut = performance.now(), d0 = t.map((_, i) => durees.slice(0, i).reduce((a, b) => a + b + ecart, 0));
    t.forEach((x, i) => { const n = durees[i], dis = () => qui.dire(x, Object.assign({ duree: n, bouche: v ? Voix.niveau : null }, o)).then(() => { if (son && performance.now() < debut + d0[i] + n - 150) son.arreter(); if (i === t.length - 1) finBulle = Math.min(finBulle, performance.now()); }); if (i) plusTard(d, dis); else dis(); d += n + ecart; });
    if (v) son = Voix.jouer(v); finBulle = performance.now() + total; return total;
  }
  function tirer(cle, mots, tient, couper) {
    const bonnes = (l, va) => melanger(l).map((t) => [t, remplir(t, mots || {})]).sort((a, b) => rang(a[1]) - rang(b[1])).find(([, b]) => b.length && b.every(va || (() => true))), l = reste(cle), neuves = l.filter((t) => !memoire.avant.includes(t));
    const choix = bonnes(neuves, tient) || (couper && bonnes(neuves, couper)) || bonnes(l, tient) || (couper && bonnes(l, couper)); if (!choix) return null;      // d'abord celles qui tiennent en entier, sinon une phrase qui finira par « … » dans la bulle
    memoire.dites.push(choix[0]); retenir(); return choix[1];
  }
  const lecture = Pancarte.lecture;
  const auHasard = (joueurs) => { const l = Object.values(joueurs || {}).map((j) => j.nom).filter(Boolean), m = l.filter((n) => n !== dernierNom); return melanger(m.length ? m : l)[0]; };
  const liste = (l) => l.length > 1 ? l.slice(0, -1).join(", ") + " et " + l[l.length - 1] : l[0] || null;
  /* seul au bout du classement ? (sens : 1 le premier, -1 le dernier) ; null en cas d'egalite */
  const bout = (l, f, sens) => { const t = l.map((j) => [f(j) || 0, j]).sort((a, b) => sens * (b[0] - a[0])); return t.length > 1 && t[0][0] !== t[1][0] ? t[0][1] : null; };
  const quandLibre = (f, limite) => { if (libre()) return f(); if (enPause) return plusTard(250, () => quandLibre(f, limite)); if (limite == null || limite > 0) plusTard(250, () => quandLibre(f, limite == null ? null : limite - 250)); };      // attend la fin de son silence (au plus « limite » ms)

  /* ---------- sa place dans chaque scene : { x, y, t (taille), cote, max, haut } ou null s'il n'y a pas de place ---------- */
  const PLACES = {
    annonce: () => Pancarte.place($("#annonce"), !!aDire),
    manche() {                                         // dans le creux du chrono, qu'il remplit exactement ; sa bulle s'ouvre dessous
      const c = rect($("#cube")); if (!c) return null; const grand = innerWidth >= 900;
      return { x: c.left + c.width / 2, y: c.top + c.height / 2, t: c.width * .63, cote: "sous", police: grand ? Math.max(20, Math.min(32, innerHeight * .026)) : 16, max: Math.min(grand ? innerHeight * .4 : 270, innerWidth - 24), haut: innerHeight * .4 };
    },
    resultat() {                                       // dans la marge vide a cote de la carte, sinon sous les boutons
      const z = rect($("#r-carte")), c = rect($("#r-carte .repere")); if (!z) return null; let marge = null;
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
  /* il choisit une phrase qui tient dans la place, et la dit (en deux bulles s'il le faut). Rend sa duree, 0 s'il se tait : pas la place, plus rien a dire, ou moins de 7 s depuis la derniere.
     deja : la phrase de la pancarte, choisie au lancement de la manche ; c'est la seule qui n'attend pas */
  function parler(cle, mots, deja) {
    const p = place, o = p && { cote: p.cote, max: p.max, haut: p.haut, police: p.police }; if (!p || !(p.max > 60) || (!deja && !libre())) return 0;
    const l = deja || tirer(cle, mots, (t) => g.tient(t, o), (t) => g.tient(t, o) || g.couper(t, o)); return l ? prononcer(g, l, o) : 0;
  }
  function entrer(s, qui) { if (scene === s && suivi === qui) return false; oublier(); g.taire(); bloque = attente = false; g.aller(...g.position(), { arrivee: null }); scene = s; suivi = qui; return true; }
  /* il file vers le chrono et s'y change des qu'il arrive */
  function versChrono(elan) {
    scene = "manche"; g.taire(); g.humeur("neutre").regarder(); placer(true); if (!place) return;
    g.aller(place.x, place.y, { raideur: 46, amorti: 12.4, elan, arrivee: () => { pose = true; g.taille(place.t); g.minuteur(temps[1], temps[0]); $("#cube").classList.add("habite"); if (retour) plusTard(1700, () => { if (peut("reprise")) revenir(); }); } });
  }
  /* il quitte le chrono : l'anneau rentre d'abord dans son corps, puis il s'elance */
  function partir(f) {
    $("#cube").classList.remove("habite"); if (!pose) return f();
    pose = false; bloque = true; g.minuteur(null); plusTard(800, () => { bloque = false; f(); });      // le temps de se rouvrir et de rallumer ses reacteurs
  }

  const calme = () => { if (!g.presse() && !g.enTrainDeParler() && !attente) g.humeur("neutre").regarder(); };
  const peut = (cle) => temps[0] > 13 && libre() && bulles < LIMITES.bulles && (cle !== "erreur" || moqueries < LIMITES.moqueries);
  let aDire = null, dit10 = false, dit0 = false, mi = null, attente = false, enPause = false, moqueries = 0, bulles = 0, vus = new Set(), cible = false, jugee = false;
  const debuter = () => { mi = null; moqueries = bulles = seul = 0; dernierDit = false; };
  let salonCode = null, presents = new Set(), complet = false, veilleSalon = 0;
  let seul = 0, dernierDit = false, retour = false, excuses = false;                          // seul : depuis quand un seul joueur n'a pas fini ; retour : partie reprise ; excuses : il parle juste avant la bonne reponse
  const revenir = () => { if (retour && parler("reprise")) { retour = false; return true; } return false; };
  const api = {
    phrases: PHRASES, chances: CHANCES, parler, geo: g,
    /* ou en est la partie : il garde des phrases pour la suite */
    avance(idx, nb) { manches = Math.max(1, (nb || 1) - idx); },
    niveau(n) { if (n === niveau) return; niveau = n; g.couleur(COULEUR[n] || "bleu"); },
    cacher() { if (!scene) return; oublier(); g.taire(); g.minuteur(null, 0, true); pose = bloque = false; $("#cube").classList.remove("habite"); scene = ""; suivi = null; visible = false; g.cacher(); },
    /* ce qu'il dira sur la pancarte : une phrase en entrant dans un niveau, une autre au milieu de la partie et a la derniere manche, sinon rien */
    phraseAnnonce(idx, dif, joueurs, nb, entree, moitie) {
      if (!idx) nouvellePartie();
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
      if (!(nb > 1 && restants.length === 1)) seul = 0; else if (!seul) seul = performance.now(); else if (!dernierDit && performance.now() - seul > LIMITES.seul && peut("dernierSeul")) { dernierDit = true; if (envie("dernierSeul") && parler("dernierSeul", { nom: restants[0] })) { bulles++; g.ecraser(.5); } }
      if (reste > 10) dit10 = false; else if (!dit10) { dit10 = true; if (reste === 10 && envie("dixSecondes")) parler("dixSecondes", { nom: melanger(restants || [])[0] }); }
      if (reste > 0) dit0 = false; else if (!dit0) { dit0 = true; if (envie("tempsEcoule") && parler("tempsEcoule")) g.humeur("joie").regarder(); }
    },
    parle: () => attente || g.enTrainDeParler(),
    rallonge() { if (scene === "manche" && pose && envie("rallonge")) plusTard(350, () => parler("rallonge")); },
    /* un joueur vient de faire un essai (deja visible sur sa tuile) : il jette un oeil, content si c'est bon, moqueur de temps en temps si c'est faux */
    essai(tuile, quoi, nom, sait) {                  // quoi : erreur, rate, premierCoup, deuxiemeEssai, dernierEssai, bon, bonusTrouve, bonusRate, aide ; sait : { cherchent, jouent, essai, tous, facile }, pour ne rien dire a cote
      if (enPause || scene !== "manche" || !pose || g.presse()) return; const r = rect(tuile); if (!r) return; const mal = quoi === "erreur" || quoi === "rate" || quoi === "bonusRate", voir = () => g.regarder(r.left + r.width / 2, r.top + r.height / 2);
      if (attente) return; voir(); if (!mal && quoi !== "aide") g.humeur("joie").sauter(.5);
      const mots = Object.assign({ nom }, sait), bon = quoi === "bon" || quoi === "premierCoup" || quoi === "deuxiemeEssai" || quoi === "dernierEssai", moment = nom && (bon && mots.tous ? ["tousTrouve", quoi] : [quoi]).find((c) => possible(c, mots) && peut(c) && (c !== "erreur" || nom !== dernierNom || Math.random() < .5) && envie(c));      // le dernier a trouver : il felicite toute la bande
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
        plusTard(1500, () => { if (revenir() || cible || !envie("avantReponse")) return; const d = parler("avantReponse"); if (!d) return; excuses = true; g.humeur("joie"); plusTard(d, () => { excuses = false; if (!cible) g.humeur("neutre"); }); });
      }); return; }
      const det = (j) => (res.details || {})[j.id] || {}, gain = (j) => det(j).pts || 0;
      const voir = (e) => { const r = rect(e); if (r) g.regarder(r.left + r.width / 2, r.top + r.height / 2); }, pin = (id) => $('#r-carte .pin[data-j="' + CSS.escape(id) + '"]');
      /* un point pile dessus ou completement a cote merite une remarque (la bonne reponse est deja la) */
      const remarque = (ids) => melanger(l.filter((j) => ids.includes(j.id) && v[j.id])).map((j) => { const d = det(j), q = d.place && d.d != null ? (d.ptsPlace || 0) / (100 * (d.coef || 1)) : .5; return [q >= .93 ? "pile" : q <= .08 ? "loin" : "", j]; }).find(([n]) => n && envie(n));
      const lancer = (cle, mots, id) => plusTard(550, () => { if (parler(cle, mots)) { if (cle === "pile") g.humeur("surprise"); else if (cle === "loin") g.humeur("joie"); if (id) voir(pin(id)); } });
      const neufs = Object.keys(v).filter((id) => !vus.has(id)); neufs.forEach((id) => { vus.add(id); voir(pin(id)); });
      if (res.cibleVue && !cible) { cible = true; if (excuses) { excuses = false; g.taire(); } g.humeur("surprise"); voir($("#r-carte .pin.cible"));
        const ont = l.filter((j) => gain(j) > 0).length, tous = l.length && l.every((j) => v[j.id]), m = remarque(Object.keys(v));      // on n'applaudit que si tout est deja devoile
        if (m) lancer(m[0], { nom: m[1].nom }, m[1].id); else if (envie("bonneReponse")) lancer("bonneReponse", { gagnants: tous && ont ? ont > 1 ? "les gagnants" : "le gagnant" : null });
      } else if (cible && neufs.length) { const m = remarque(neufs); if (m) lancer(m[0], { nom: m[1].nom }, m[1].id); }
      if (cible && !jugee && l.length && l.every((j) => v[j.id])) {
        jugee = true; const T = (j) => j.total || 0, A = (j) => T(j) - gain(j), memes = (sens) => { const a = bout(l, A, sens), b = bout(l, T, sens); return a && b && a.id === b.id ? b : null; };
        const avant = l.length > 1 ? bout(l, A, 1) : null, apres = l.length > 1 ? bout(l, T, 1) : null;
        plusTard(2300, () => {                           // le temps que le classement ait fini de bouger ; il reagit tout de suite, et parle quand son silence est fini
          const li = rect($(".res-droite .cl-liste")); if (li) g.regarder(li.left + li.width / 2, li.top + 20); let calmeA = performance.now() + 2400;
          const repos = () => { const d = calmeA - performance.now(); if (d > 0) plusTard(d, repos); else g.humeur("neutre").regarder(); }, dire = (cles, limite) => quandLibre(() => { const c = cles.find(([n]) => envie(n)), d = c ? parler(c[0], c[1]) : 0; if (d) calmeA = Math.max(calmeA, performance.now() + d); }, limite);
          const a = bout(l, A, -1), b = bout(l, T, -1);      // la derniere place vient de changer de main, ou rien ne bouge
          if (apres && (!avant || avant.id !== apres.id)) { g.humeur("fete"); const place = (f, j) => 1 + l.filter((x) => f(x) > f(j)).length, de = place(A, apres), mots = { nom: apres.nom, ancien: avant && avant.nom, rang: avant && place(T, avant) + "e", avant: de + "e" };
            calmeA += 3200; plusTard(3500, () => g.humeur("joie")); dire((de > 2 && Math.random() < .7 ? [["remontada", mots]] : []).concat([["passeDevant", mots]]), LIMITES.patience); }
          else if (!l.some(gain)) { g.humeur("stress").flaque(1); dire([["personne", { perdants: l.length > 1 ? "les perdants" : "le perdant" }]], LIMITES.patience); }
          else { g.humeur("joie"); if (a && b && a.id !== b.id) dire(melanger([["nouveauDernier", { nom: b.nom }], ["quitteDernier", { nom: a.nom }]]), LIMITES.patience);
            else if (idx > 1) dire(melanger([["tete", memes(1)], ["dernier", memes(-1)]]).filter(([, j]) => j).map(([n, j]) => [n, { nom: j.nom }]), 0); }
          repos();
        });
      }
    },
    /* le maitre reprend une partie arretee : il le dira des qu'il sera en place */
    reprise() { retour = true; },
    /* menu pause : il se tait ; au retour, il a peut-etre un mot a dire (voir reprise) */
    pause(oui) { if (enPause === oui) return; enPause = oui; if (oui) Voix.taire(); if (!oui && retour && scene !== "annonce") plusTard(900, revenir); },
    /* podium : la partie est finie, il reprend sa couleur principale */
    podium(joueurs) {
      if (!entrer("podium", 0)) return; partir(() => { g.humeur("etonne").regarder(); api.niveau(1); placer(true); });
      const l = Object.values(joueurs || {}).sort((a, b) => (b.total || 0) - (a.total || 0)), seul = l.length && (l.length < 2 || (l[0].total || 0) > (l[1].total || 0));
      const haut = l.length ? l[0].total || 0 : 0, noms = (f) => liste(l.filter(f).map((j) => j.nom));
      plusTard(1900, () => {
        g.humeur("fete"); const ecart = l.length > 1 ? haut - (l[1].total || 0) : 0, queue = bout(l, (j) => j.total, -1); plusTard(6000, () => g.clin());
        quandLibre(() => {
          const d = seul ? (ecart >= Math.max(100, haut * .25) && Math.random() < .5 && parler("raclee", { nom: l[0].nom })) || parler("vainqueur", { nom: l[0].nom }) : parler("egalite", { egaux: noms((j) => (j.total || 0) === haut), autres: noms((j) => (j.total || 0) < haut) });
          plusTard(Math.max(4700, d), () => g.humeur("joie")); const merci = () => quandLibre(() => { if (parler("merci")) g.clin(); });
          if (!d) return; quandLibre(() => { if (seul && queue && envie("dernierPodium")) parler("dernierPodium", { nom: queue.nom }); merci(); });
        });
      });
    },
    /* salon : le petit Géo du haut de la page accueille ceux qui arrivent, puis tout le monde quand ils sont tous la */
    salon(code, joueurs) {
      const l = Object.keys(joueurs || {}).map((id) => Object.assign({ id }, joueurs[id])), e = $("#v-lobby .logis"); salon = e && e.geo;
      if (code !== salonCode) { salonCode = code; if (!l.length) nouvellePartie(); presents = new Set(l.map((j) => j.id)); complet = false; clearInterval(veilleSalon); veilleSalon = setInterval(accueillir, 400); return; }
      const neufs = l.filter((j) => !presents.has(j.id) && j.nom); presents = new Set(l.map((j) => j.id)); if (!neufs.length) { if (l.length < GEO.PRENOMS.length) complet = false; return; }
      if (l.length >= GEO.PRENOMS.length) complet = performance.now(); else if (libre()) saluer("arrivee", { nom: neufs[neufs.length - 1].nom });
    },
    quitterSalon() { if (!salonCode) return; salonCode = null; complet = false; clearInterval(veilleSalon); if (salon) { salon.taire(); salon.humeur("neutre"); } }
  };
  function saluer(cle, mots) {
    const e = $("#v-lobby .logis"), z = rect(e), ti = rect($("#v-lobby .titre")); if (!z || !ti || z.top < 0 || !salon) return false; const grand = innerWidth >= 900;
    const o = { cote: "gauche", max: Math.min(grand ? 460 : 260, z.left - ti.right - 44), haut: z.height * 1.5, police: grand ? 23 : 15 }, x = o.max > 90 && tirer(cle, mots, (t) => salon.tient(t, o), (t) => salon.couper(t, o)); if (!x) return false;
    salon.humeur("joie"); const d = prononcer(salon, x, o); setTimeout(() => { if (salon) salon.humeur("neutre"); }, d); return true;
  }
  const accueillir = () => { if (complet && performance.now() - complet > 1500 && libre() && !document.querySelector(".iv")) { complet = false; saluer("tousLa"); } };
  /* minuit, le 1er janvier : des qu'il est la et qu'il a fini sa phrase, dans les 5 minutes, une seule fois */
  let fetee = 0; try { fetee = +localStorage.getItem("geo_minuit") || 0; } catch { } if (GEO.essaiMinuit) fetee = 0;
  api.minuit = () => { fetee = GEO.annee(); memoire.dites.push(...PHRASES.minuit); retenir(); if (!GEO.essaiMinuit) try { localStorage.setItem("geo_minuit", fetee); } catch { } };      // aussi appele par le menu pause, quand c'est lui qui a fete minuit
  setInterval(() => {
    const a = GEO.minuit(); if (a == null || a > 0 || a < -300000 || fetee === GEO.annee()) return;
    if (!visible || !scene || scene === "annonce" || (scene === "manche" && (!pose || (temps[0] > 0 && temps[0] < 18))) || bloque || g.presse() || !parler("minuit")) return;
    api.minuit(); if (pose) g.sauter(.8); else { g.humeur("fete").regarder(); plusTard(5200, () => g.humeur("joie")); }
  }, 500);
  return api;
};
