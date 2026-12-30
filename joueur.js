/* Ecran joueur */
(async function () {
  const { $, h, lien, valeurs } = GEO;
  const p = new URLSearchParams(location.search);
  const code = (p.get("code") || "").toUpperCase();
  if (code.length !== 4) { location.replace(lien("index.html")); return; }

  const stock = { lire: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, ecrire: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  let jid = stock.lire("geo_jid_" + code);          // ma place dans la partie : « yann », « theo » ou « jayson »
  let app = stock.lire("geo_app"); if (!app) { app = GEO.aleaId(); stock.ecrire("geo_app", app); }          // ce telephone : une place = un seul telephone a la fois
  const photo = stock.lire("geo_photo") || null;
  const racine = "parties/" + code;
  const cle = (i) => "m" + i;
  const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  const vues = ["qui", "attente", "jeu", "resultat", "fin"];
  const montrer = (v) => { vues.forEach((x) => ($("#v-" + x).hidden = x !== v)); GEO_Fond.force(v === "jeu" ? 0 : v === "resultat" ? .4 : .56); };      // pendant la manche, la vue 360 couvre tout : le fond s'eteint
  function toast(t) { const e = h("div", { class: "toast" }, t); document.body.append(e); setTimeout(() => e.remove(), 2600); }
  function erreurFatale(msg) {
    document.body.textContent = "";
    document.body.append(h("div", { class: "page" }, h("h1", { class: "titre" }, msg), h("a", { class: "btn primaire", href: lien("index.html"), style: "text-align:center;text-decoration:none" }, "Retour")));
  }

  let jeux, manches;
  try { [jeux, manches] = await Promise.all([GEO.lireJSON("jeux.json"), GEO.lireJSON("manches.json")]); }
  catch (e) { return erreurFatale("Impossible de charger le jeu."); }

  await FB.reglerHorloge();
  let etat0;
  try { etat0 = await FB.lire(racine + "/etat"); } catch { return erreurFatale("Connexion impossible."); }
  if (!etat0) return erreurFatale("Cette partie n'existe pas.");

  try {
    const moi = jid ? await FB.lire(racine + "/joueurs/" + jid) : null;
    if (!moi || (moi.app && moi.app !== app)) await choisirPrenom();          // sinon je retrouve ma place tout seul
    else if (photo && moi.photo !== photo) await FB.fusion(racine + "/joueurs/" + jid, { photo });
  } catch { return erreurFatale("Impossible de te faire entrer dans la partie."); }

  /* ---------- « Qui es-tu ? » : trois prenoms, un prenom deja pris est grise ; si c'est bien moi (telephone change, page fermee), je reprends ma place et mes points ---------- */
  function choisirPrenom() {
    return new Promise((fini) => {
      montrer("qui"); $("#q-code").textContent = "Partie " + code;
      let joueurs = {}, demande = null, occupe = false; const conf = $("#q-confirme");
      const boutons = GEO.PRENOMS.map((q) => { const b = h("button", { class: "btn prenom", type: "button", onclick: () => (pris(joueurs[q.id]) ? demander(q) : entrer(q)) }); $("#q-prenoms").append(b); return [q, b]; });
      const pris = (j) => !!j && j.app !== app;
      const demander = (q) => { demande = demande === q ? null : q; rendreQui(); if (demande) conf.scrollIntoView({ block: "nearest", behavior: "smooth" }); };
      function rendreQui() {
        if (demande && !pris(joueurs[demande.id])) demande = null;
        boutons.forEach(([q, b]) => { const j = joueurs[q.id], oui = pris(j), k = (oui && (j.photo || "") + j.couleur) + "|" + oui; b.classList.toggle("pris", oui); b.classList.toggle("choisi", demande === q);
          if (b.dataset.k !== k) { b.dataset.k = k; b.textContent = ""; b.append(GEO.avatar(oui ? j : { nom: q.nom }, "moyen"), h("span", {}, q.nom), ...(oui ? [h("small", {}, "déjà pris")] : [])); } });
        conf.hidden = !demande; if (demande) $("#q-texte").textContent = demande.nom + " est déjà dans la partie. Si c'est toi, tu retrouves ta place et tes points.";
      }
      async function entrer(q, reprise) {
        if (occupe) return; occupe = true;
        try {
          const tous = (await FB.lire(racine + "/joueurs")) || {}, deja = tous[q.id];
          if (pris(deja) && !reprise) { joueurs = tous; demande = q; occupe = false; return rendreQui(); }          // quelqu'un vient de le prendre
          if (deja) await FB.fusion(racine + "/joueurs/" + q.id, Object.assign({ app }, photo && !deja.photo ? { photo } : {}));
          else { const c = couleurLibre(tous, q.id, +(stock.lire("geo_couleur") ?? -1)); await FB.ecrire(racine + "/joueurs/" + q.id, { nom: q.nom, couleur: c, total: 0, photo, app }); }
          jid = q.id; stock.ecrire("geo_jid_" + code, jid); stop(); fini();
        } catch { occupe = false; toast("Ça n'a pas marché, réessaie"); }
      }
      $("#q-oui").onclick = () => demande && entrer(demande, true);
      const stop = FB.ecoute(racine + "/joueurs", (v) => { joueurs = v || {}; rendreQui(); }); rendreQui();
    });
  }
  function couleurLibre(joueurs, moi, voulue) {
    const pris = new Set(Object.entries(joueurs || {}).filter(([id]) => id !== moi).map(([, j]) => j.couleur)), l = GEO.CHOIX_COULEURS.filter((c) => !pris.has(c)); return l.includes(voulue) ? voulue : l[0] ?? 0;
  }

  const pano = GEO.Pano($("#canvas"));
  /* ce que je regarde est montre sur la tele (jamais la carte ni mes reponses) : orientation de la vue + carte ouverte ou non */
  let vueEnvoi = 0, vueMinuteur = null, derniereVue = null;
  function publierVue() {
    const etat = partie.etat; if (!pano || !etat || etat.phase !== "manche") return;
    const v = pano.vue(), obj = { y: +v.y.toFixed(3), x: +v.x.toFixed(3), f: +v.f.toFixed(3), c: !$("#feuille").hidden, i: etat.idx };
    const k = JSON.stringify(obj); if (k === derniereVue) return;
    const att = 160 - (Date.now() - vueEnvoi);
    if (att > 0) { clearTimeout(vueMinuteur); vueMinuteur = setTimeout(publierVue, att); return; }
    derniereVue = k; vueEnvoi = Date.now(); FB.ecrire(racine + "/vues/" + jid, obj).catch(() => {});
  }
  if (pano) pano.surVue(publierVue);
  const cube = GEO.Cube($("#cube"), { geo: true });
  const pancarte = Pancarte.Telephone($("#annonce"), $("#cube"), cube, () => partie.etat);
  const etapes = GEO.Etapes($("#etapes"));
  const eTexte = h("span"), eNiveau = h("span"), eEssais = GEO.essais(3, 3); $("#etat").append(eTexte, eNiveau, eEssais);
  /* « Valider » reste creux tant que rien n'est ecrit, puis se remplit */
  const majValider = () => $("#btn-deviner").classList.toggle("attend", !$("#saisie").value.trim());
  $("#saisie").addEventListener("input", majValider);
  const hud = GEO.Classement($("#hud-classement"));
  /* le classement reste range derriere un petit bouton (qui montre ma place) : la vue 360 garde tout l'ecran */
  function ouvrirClassement(oui) { $("#hud-classement").classList.toggle("is-open", oui); $("#btn-rang").classList.toggle("is-active", oui); $("#btn-rang").setAttribute("aria-expanded", String(oui)); }
  $("#btn-rang").addEventListener("click", () => ouvrirClassement(!$("#hud-classement").classList.contains("is-open")));
  $("#hud-classement").addEventListener("click", () => ouvrirClassement(false));
  $("#canvas").addEventListener("pointerdown", () => ouvrirClassement(false));
  function majRang(joueurs) {
    const l = valeurs(joueurs), moi = (joueurs[jid] || {}).total || 0, r = 1 + l.filter((j) => (j.total || 0) > moi).length;
    $("#rang").textContent = l.some((j) => j.total) ? (r === 1 ? "1er" : r + "e") : "";   // pas de place tant que personne n'a marque
  }
  const clRes = GEO.Classement($("#r-classement"));
  const revelation = GEO.Revelation($("#r-carte"), clRes, { moi: jid });
  const pause = Pause.Ecran({ moi: jid, nomJeu: (id) => (jeux.find((j) => j.id === id) || { nom: "?" }).nom });

  let partie = {}, vuDansLaPartie = false, parti = false, idxCourant = -1, brouillon = { jeu: null, niveau: null, aide: false, x: null, y: null }, envoye = false, carteRes = null, resAffiche = -1;
  const NB_ESSAIS = 3, NB_ESSAIS_CARTE = 3;   // 3 essais pour le jeu, 3 pour la carte ecrite (1 seul avec les propositions)
  const essaisVides = () => ({ n: 0, ok: false, perdu: false, texte: null, jeuId: null });
  const carteVide = () => ({ n: 0, ok: false, perdu: false, aide: false, texte: null, id: null, fin: false });
  let essais = essaisVides(), ec = carteVide(), msgJeu = null, msgCarte = null;

  /* ---------- rendu selon la phase ---------- */
  function rendre() {
    const etat = partie.etat || { phase: "lobby" };
    const joueurs = partie.joueurs || {};
    if (parti) return;
    if (joueurs[jid]) vuDansLaPartie = true;
    else if (vuDansLaPartie) return retireDeLaPartie();
    if (joueurs[jid] && joueurs[jid].app && joueurs[jid].app !== app) return placeReprise(joueurs[jid].nom);
    pause.maj(partie); hud.rendre(joueurs, jid); majRang(joueurs);
    const difE = GEO.difficulteDe(partie.config, ((partie.config || {}).ordre || [])[etat.idx]); GEO_Fond.niveau(etat.phase === "manche" || etat.phase === "revele" ? difE : 1);      // la revelation garde la couleur du niveau
    cube.niveau(difE); cube.cacher(etat.phase !== "manche"); if (etat.phase !== "manche") pancarte.arreter();
    if (etat.phase === "lobby") {
      montrer("attente"); $("#a-code").textContent = code;
      const l = $("#a-joueurs"); l.textContent = "";
      valeurs(joueurs).forEach((j) => l.append(h("span", { class: "puce avec-av", style: "--c:" + GEO.COULEURS[(j.couleur || 0) % GEO.COULEURS.length] }, GEO.avatar(j, "mini"), j.nom)));
      majProfil(joueurs[jid], joueurs);
    } else if (etat.phase === "manche") {
      montrer("jeu");
      if (idxCourant !== etat.idx) nouvelleManche(etat);
      majEtat();
    } else if (etat.phase === "revele") {
      fermerFeuille(); montrer("resultat"); rendreResultat(etat.idx);
    } else if (etat.phase === "fin") {
      fermerFeuille(); montrer("fin");
      const l = valeurs(joueurs).sort((a, b) => (b.total || 0) - (a.total || 0));
      const pod = $("#f-podium"); pod.textContent = "";
      l.forEach((j) => { const place = 1 + l.filter((x) => (x.total || 0) > (j.total || 0)).length;      // a egalite de points, meme place
        pod.append(h("div", { class: "rang" + (place === 1 ? " premier" : "") }, h("span", { class: "n" }, place === 1 ? "🏆" : String(place)), GEO.avatar(j), h("span", {}, j.nom + (j.id === jid ? " (toi)" : "")), h("span", { class: "pts" }, String(j.total || 0)))); });
    }
  }

  function nouvelleManche(etat) {
    idxCourant = etat.idx; brouillon = { jeu: null, niveau: null, aide: false, x: null, y: null }; envoye = false; msgCarte = null;
    essais = essaisVides(); ec = carteVide(); msgJeu = null; $("#saisie").value = ""; majValider(); ouvrirClassement(false);
    fermerFeuille();
    const id = ((partie.config || {}).ordre || [])[etat.idx];
    const m = manches.find((x) => x.id === id);
    pancarte.lancer(etat, ((partie.config || {}).ordre || []).length, GEO.difficulteDe(partie.config, id));
    if (m && pano) pano.charger(m.pano).catch(() => toast("Image 360° introuvable"));
    // a-t-on deja repondu (rechargement de page) ?
    const mes = (((partie.essais || {})[cle(etat.idx)]) || {})[jid];     // essais deja utilises (rechargement)
    if (mes) {
      essais = { n: mes.n || 0, ok: !!mes.ok, perdu: !!mes.perdu, texte: mes.texte || null, jeuId: null };
      if (essais.ok && m) brouillon.jeu = m.jeu;
      const c = mes.carte; if (c) { ec = { n: c.n || 0, ok: !!c.ok, perdu: !!c.perdu, aide: !!c.aide, texte: c.texte || null, id: c.id || null }; if (ec.ok && m) { brouillon.niveau = m.niveau; brouillon.aide = ec.aide; } }
    }
    const rep = ((partie.reponses || {})[cle(etat.idx)] || {})[jid];
    if (rep) {
      envoye = true; brouillon = { jeu: rep.jeu ?? null, niveau: rep.niveau ?? null, aide: !!rep.aide, x: rep.x ?? null, y: rep.y ?? null };
      essais.ok = !!m && rep.jeu === m.jeu; essais.perdu = !essais.ok; essais.n = rep.essais ?? essais.n;
      ec.fin = rep.fini !== false;   // etape 3 (nom de la carte) encore ouverte ?
    }
  }

  const manchePourIdx = (i) => manches.find((x) => x.id === ((partie.config || {}).ordre || [])[i]);
  /* l'etape 3 (nom de la carte) existe si le maitre l'a demandee et si le jeu a une liste de cartes */
  const demandeCarte = (mc) => { const j = mc && jeux.find((x) => x.id === mc.jeu); return GEO.demandeNiveau(partie.config, mc) && !!j && (j.niveaux || []).length > 0; };
  /* niveau de la manche : tous les points sont multiplies (x2 au niveau 2, x3 au niveau 3) */
  const coef = () => GEO.coefDe(partie.config, ((partie.config || {}).ordre || [])[idxCourant]);
  const P = (n) => n * coef();
  const enEtape3 = () => envoye && essais.ok && !!brouillon.jeu && !ec.fin && demandeCarte(manchePourIdx(idxCourant));

  function majEtat() {
    const form = $("#form-jeu"), b = $("#btn-repondre"), fb = $("#fb-jeu");
    const n = ((partie.config || {}).ordre || []).length, mc = manchePourIdx(idxCourant), dem = demandeCarte(mc);
    const dif = GEO.difficulteDe(partie.config, (mc || {}).id);
    const base = "Manche " + ((idxCourant || 0) + 1) + (n ? " / " + n : "");
    GEO.badge(dif, coef(), eNiveau);
    const trouve = essais.ok && !!brouillon.jeu, devine = !envoye && !trouve && !essais.perdu, e3 = enEtape3();
    const total = dem ? 3 : 2;
    etapes.maj(essais.perdu ? 1 : devine ? 1 : trouve && !envoye ? 2 : e3 ? 3 : total + 1, total, essais.perdu || (envoye && !essais.ok));
    GEO.essais(Math.max(0, NB_ESSAIS - essais.n), NB_ESSAIS, eEssais); eEssais.hidden = !devine;
    form.hidden = !devine; b.hidden = !((trouve && !envoye) || e3);
    let msg = null, cls = "";
    if (devine) { eTexte.textContent = base; if (msgJeu) { msg = msgJeu.t; cls = msgJeu.c; } }
    else if (e3) { eTexte.textContent = base + " · point envoyé"; msg = "Bonus : trouve le nom de la carte (+" + P(GEO.BAREME.niveau) + ")."; cls = "ok"; b.textContent = "Trouver le nom de la carte"; }
    else if (envoye) { eTexte.textContent = base + " · envoyé ✔"; msg = essais.perdu ? "✖ Raté, plus d'essais. En attente des autres…" : "En attente des autres…"; cls = essais.perdu ? "mal" : ""; }
    else if (essais.perdu) { eTexte.textContent = base; msg = "✖ Raté, plus d'essais."; cls = "mal"; }
    else {
      eTexte.textContent = base; cls = "ok";
      msg = "✔ Bon jeu : " + ((jeux.find((j) => j.id === brouillon.jeu) || {}).nom || "?") + " (+" + P(GEO.BAREME.jeu) + ")";
      b.textContent = brouillon.x != null ? "Modifier mon point" : "Placer mon point";
    }
    fb.hidden = !msg; fb.textContent = msg || ""; fb.className = "fb-jeu " + cls;
  }

  /* ---------- le joueur ecrit le nom du jeu : 3 essais par manche ---------- */
  async function deviner(texte) {
    if (envoye || essais.ok || essais.perdu) return;
    const mc = manchePourIdx(idxCourant); if (!mc) return;
    const r = GEO.trouverJeu(texte, jeux, mc.jeu);
    if (r.famille) { msgJeu = { t: "Précise le titre exact (ex : « Black Ops 2 »). Cet essai n'est pas compté.", c: "" }; majEtat(); return; }
    essais.n++; essais.texte = texte.slice(0, 40); essais.jeuId = r.id || null;
    const bon = r.id === mc.jeu;
    GEO.Son.jouer(bon ? "bon" : "faux");
    if (bon) { essais.ok = true; brouillon.jeu = mc.jeu; msgJeu = null; }
    else if (essais.n >= NB_ESSAIS) { essais.perdu = true; msgJeu = null; }
    else { const reste = NB_ESSAIS - essais.n; msgJeu = { t: "✖ Ce n'est pas ça. Il te reste " + reste + " essai" + (reste > 1 ? "s" : "") + ".", c: "mal" }; }
    $("#saisie").value = ""; majValider();
    majEtat();
    const idx = idxCourant;
    sauverEssais(idx);
    if (bon) setTimeout(() => { if (!envoye && idxCourant === idx) ouvrirFeuille(); }, 450);
    else if (essais.perdu) envoyerSansPoint(false);
  }
  $("#form-jeu").addEventListener("submit", (ev) => { ev.preventDefault(); const t = $("#saisie").value.trim(); if (t) deviner(t); });

  function sauverEssais(idx) {
    FB.ecrire(racine + "/essais/" + cle(idx) + "/" + jid,
      { n: essais.n, ok: essais.ok, perdu: essais.perdu, texte: essais.texte, carte: { n: ec.n, ok: ec.ok, perdu: ec.perdu, aide: ec.aide, texte: ec.texte, id: ec.id } }).catch(() => {});
  }

  /* ---------- etape 2 : le nom de la carte ---------- */
  /* ecrite de memoire : 3 essais, points pleins | 6 propositions : 1 seul essai, moitie des points */
  function finCarte() {
    const idx = idxCourant, mc = manchePourIdx(idx);
    if ((ec.ok || ec.perdu) && !ec.fin) {
      ec.fin = true; msgCarte = null; GEO.Son.jouer(ec.ok ? "bon" : "faux");
      if (ec.ok) { brouillon.niveau = mc.niveau; brouillon.aide = ec.aide; }
      FB.fusion(racine + "/reponses/" + cle(idx) + "/" + jid, { niveau: ec.ok ? mc.niveau : (ec.id || null), aide: !!ec.aide, essaisCarte: ec.n, niveauTexte: ec.texte ?? null, fini: true }).catch(() => {});
      setTimeout(() => { if (idxCourant === idx) { fermerFeuille(); majEtat(); } }, 1700);
    }
    sauverEssais(idx);
    rendreFeuille(); majEtat();
  }
  function passerCarte() {
    if (!enEtape3()) return;
    ec.fin = true; msgCarte = null;
    FB.fusion(racine + "/reponses/" + cle(idxCourant) + "/" + jid, { fini: true }).catch(() => {});
    sauverEssais(idxCourant); fermerFeuille(); majEtat();
  }
  function devinerCarte(texte) {
    if (!enEtape3() || ec.ok || ec.perdu) return;
    const mc = manchePourIdx(idxCourant), jeu = jeux.find((j) => j.id === brouillon.jeu); if (!mc || !jeu) return;
    const id = GEO.trouverNiveau(texte, jeu.niveaux);
    ec.n++; ec.id = id || ec.id; ec.texte = id ? ((jeu.niveaux.find((n) => n.id === id) || {}).nom || texte) : texte.slice(0, 24);
    const reste = NB_ESSAIS_CARTE - ec.n, fin = reste <= 0;
    if (id === mc.niveau) ec.ok = true;
    else if (fin) ec.perdu = true;
    else msgCarte = { t: (id ? "✖ Ce n'est pas cette carte." : "✖ « " + texte.slice(0, 24) + " » n'est pas une carte de " + jeu.nom + ".") + " Il te reste " + reste + " essai" + (reste > 1 ? "s" : "") + ".", c: "mal" };
    finCarte();
  }
  function choisirProposition(id) {
    if (!enEtape3() || ec.ok || ec.perdu) return;
    const mc = manchePourIdx(idxCourant), jeu = jeux.find((j) => j.id === brouillon.jeu); if (!mc || !jeu) return;
    ec.n++; ec.aide = true; ec.id = id; ec.texte = (jeu.niveaux.find((n) => n.id === id) || {}).nom || null;
    if (id === mc.niveau) ec.ok = true; else ec.perdu = true;
    finCarte();
  }

  /* ---------- decompte et envoi automatique ---------- */
  setInterval(() => {
    const etat = partie.etat; if (!etat || etat.phase !== "manche") return;
    const { reste, part, attend } = GEO.temps(etat, FB.maintenant()); cube.valeur(reste, part, attend);
    if (reste <= 0 && !envoye) { if (brouillon.jeu) envoyer(true); else if (essais.n > 0) envoyerSansPoint(true); }
    else if (reste <= 0 && enEtape3()) { ec.fin = true; FB.fusion(racine + "/reponses/" + cle(etat.idx) + "/" + jid, { fini: true }).catch(() => {}); fermerFeuille(); majEtat(); }
  }, 200);

  async function envoyer(auto) {
    if (envoye || !brouillon.jeu) return;
    const etat = partie.etat, dem = demandeCarte(manchePourIdx(etat.idx));
    envoye = true; if (auto || !dem) ec.fin = true;
    if (auto) fermerFeuille();
    majEtat();
    try {
      await FB.ecrire(racine + "/reponses/" + cle(etat.idx) + "/" + jid,
        { jeu: brouillon.jeu, texte: essais.texte ?? null, essais: essais.n, niveau: null, aide: false, essaisCarte: 0, niveauTexte: null, x: brouillon.x, y: brouillon.y, t: Math.min(FB.maintenant(), etat.fin), fini: ec.fin });
      if (auto) toast("Temps écoulé : réponse envoyée");
    } catch { envoye = false; ec.fin = false; majEtat(); toast("Échec de l'envoi, réessaie"); }
  }

  /* plus d'essais (ou temps ecoule) sans avoir trouve le jeu : reponse vide, 0 point */
  async function envoyerSansPoint(auto) {
    if (envoye) return;
    envoye = true; majEtat();
    const etat = partie.etat;
    try {
      await FB.ecrire(racine + "/reponses/" + cle(etat.idx) + "/" + jid, { jeu: essais.jeuId || null, texte: essais.texte ?? null, essais: essais.n, t: Math.min(FB.maintenant(), etat.fin) });
      if (auto) toast("Temps écoulé");
    } catch { envoye = false; majEtat(); toast("Échec de l'envoi, réessaie"); }
  }

  /* ---------- feuille de reponse ---------- */
  function fermerFeuille() { $("#feuille").hidden = true; $("#feuille").textContent = ""; publierVue(); }
  function ouvrirFeuille() { if (envoye && !enEtape3()) return; ouvrirClassement(false); $("#feuille").hidden = false; rendreFeuille(); publierVue(); }
  $("#btn-repondre").addEventListener("click", ouvrirFeuille);

  function rendreFeuille() {
    const f = $("#feuille"); f.textContent = "";
    const voir = h("button", { class: "btn petit", type: "button", onclick: () => { fermerFeuille(); majEtat(); } }, "Voir la vue 360°");
    if (!brouillon.jeu) { fermerFeuille(); return; }   // le jeu doit d'abord etre trouve (saisie en bas de l'ecran)
    const jeu = jeux.find((j) => j.id === brouillon.jeu) || { nom: "?", carte: null };
    const mc = manchePourIdx((partie.etat || {}).idx), dem = demandeCarte(mc);

    /* etape 2 : placer son point sur la carte */
    if (!envoye) {
      const carteJ = GEO.carteDe(jeu, mc).carte;
      const valider = h("button", { class: "btn primaire", type: "button", disabled: !!carteJ && brouillon.x == null, onclick: async () => {
        await envoyer(false);
        if (enEtape3()) rendreFeuille(); else fermerFeuille();
        majEtat();
      } }, dem ? "Valider mon point" : "Valider ma réponse");
      f.append(h("div", { class: "tete-f" }, h("h2", {}, jeu.nom), voir));
      if (carteJ) {
        const zone = h("div", { class: "zone-carte" }); f.append(zone, h("div", { class: "dim", style: "text-align:center;font-size:14px" }, "Touche la carte pour placer ton point (jusqu'à +" + P(GEO.BAREME.precision) + "). Pince pour zoomer."));
        const carte = GEO.Carte(zone);
        const marque = () => carte.marques(brouillon.x != null ? [{ x: brouillon.x, y: brouillon.y, couleur: GEO.COULEURS[((partie.joueurs || {})[jid] || {}).couleur || 0], type: "moi" }] : []);
        carte.image(carteJ).then(marque);
        carte.surTouche((pt) => { brouillon.x = pt.x; brouillon.y = pt.y; marque(); valider.disabled = false; });
      } else f.append(h("div", { class: "sans-carte" }, "Pas de carte disponible ici : valide simplement ta réponse."));
      if (dem) f.append(h("div", { class: "dim", style: "text-align:center;font-size:14px" }, "Ensuite, bonus de +" + P(GEO.BAREME.niveau) + " si tu trouves le nom de la carte."));
      f.append(valider);
      return;
    }

    /* etape 3 (bonus) : le nom de la carte — de memoire (3 essais) ou parmi 6 propositions (1 essai, moitie du bonus) */
    if (!enEtape3() && !(ec.fin && (ec.ok || ec.perdu))) { fermerFeuille(); return; }
    const plein = P(GEO.ptsNiveauPour(false)), moitie = P(GEO.ptsNiveauPour(true));
    f.append(h("div", { class: "tete-f" }, h("h2", {}, "Bonus : quelle carte ?"), voir));
    if (ec.ok) { f.append(h("div", { class: "fb-jeu ok" }, "✔ Bonne carte : " + (ec.texte || "") + " (+" + P(GEO.ptsNiveauPour(ec.aide)) + ")")); return; }
    if (ec.perdu) {
      f.append(h("div", { class: "fb-jeu mal" }, "✖ Raté" + (ec.texte ? " (« " + ec.texte + " »)" : "") + " : pas de bonus cette fois."),
        h("div", { class: "dim", style: "text-align:center" }, "Le jeu trouvé et ton point sont bien comptés."));
      return;
    }
    const passer = h("button", { class: "btn petit", type: "button", style: "align-self:center", onclick: passerCarte }, "Je ne sais pas, je passe");
    if (!ec.aide) {
      const champ = h("input", { type: "search", placeholder: "Écris le nom de la carte…", autocomplete: "off", autocapitalize: "off", spellcheck: "false" });
      f.append(h("div", { class: "dim", style: "text-align:center" }, "De mémoire : +" + plein + "   ", GEO.essais(NB_ESSAIS_CARTE - ec.n, NB_ESSAIS_CARTE)));
      const ok = h("button", { class: "btn primaire attend", type: "submit" }, "Valider");
      champ.addEventListener("input", () => ok.classList.toggle("attend", !champ.value.trim()));
      f.append(h("form", { class: "saisie", onsubmit: (ev) => { ev.preventDefault(); const t = champ.value.trim(); champ.value = ""; if (t) devinerCarte(t); } },
        champ, ok));
      if (msgCarte) f.append(h("div", { class: "fb-jeu " + msgCarte.c }, msgCarte.t));
      f.append(h("div", { class: "dim", style: "text-align:center" }, "Tu ne connais pas le nom exact ?"),
        h("button", { class: "btn", type: "button", onclick: () => {
          ec.aide = true; msgCarte = null;
          sauverEssais(idxCourant);   // enregistre tout de suite : revenir a l'accueil ne rend pas le bonus plein
          rendreFeuille();
        } }, "Voir 6 propositions (+" + moitie + ", un seul essai)"), passer);
      setTimeout(() => champ.focus(), 50);
    } else {
      f.append(h("div", { class: "dim", style: "text-align:center" }, "6 propositions : +" + moitie + ", et un seul essai. Choisis bien."));
      const liste = h("div", { class: "liste-jeux" });
      GEO.propositions(mc.id, jeu.niveaux, mc.niveau, 6).forEach((n) => liste.append(h("button", { type: "button", onclick: () => choisirProposition(n.id) }, n.nom)));
      f.append(liste, passer);
    }
  }

  /* ---------- resultat de la manche ---------- */
  async function rendreResultat(idx) {
    const res = (partie.resultats || {})[cle(idx)];
    if (!res) return;
    const jeu = jeux.find((j) => j.id === res.jeu) || { nom: "?", carte: null };
    const mc = manchePourIdx(idx), niv = GEO.niveauDe(jeu, mc);
    const carteJ = GEO.carteDe(jeu, mc).carte;
    const moi = (res.details || {})[jid] || {};
    $("#r-jeu").textContent = "C'était : " + jeu.nom + (niv ? " – " + niv.nom : "");
    GEO.vignette($("#r-img"), jeu, niv, mc);
    const pts = $("#r-pts"), vu = !!(res.vus || {})[jid] && !!res.cibleVue;   // mon score n'apparait qu'une fois la bonne reponse revelee
    pts.textContent = vu ? "+" + (moi.pts || 0) : "?"; pts.classList.toggle("zero", vu && !moi.pts); pts.classList.toggle("attente", !vu);
    let d = "";
    if (!moi.repondu) d = "Pas de réponse envoyée.";
    else if (!moi.jeuOk) d = moi.texte || moi.jeu ? "Tu avais répondu : " + (moi.texte || (jeux.find((j) => j.id === moi.jeu) || {}).nom || "?") + "." : "Jeu non trouvé.";
    else {
      d = "Jeu trouvé ✔ (+" + (moi.ptsJeu ?? GEO.BAREME.jeu) + "). ";
      if (moi.place) d += "Point : +" + (moi.ptsPlace || 0) + (moi.d != null ? (moi.d < 0.01 ? " (pile au bon endroit !)" : " (à " + Math.round(moi.d * 100) + " % de la largeur)") : "") + ". ";
      else d += "Pas de point placé. ";
      if (res.demande) {
        const rep = (jeu.niveaux || []).find((n) => n.id === moi.niveau), nomRep = rep ? rep.nom : moi.niveauTexte;
        d += moi.niveauOk ? "Bonus carte ✔ (+" + (moi.ptsNiveau ?? GEO.BAREME.niveau) + (moi.aide ? ", propositions" : "") + ")." : nomRep ? "Mauvaise carte (« " + nomRep + " »)." : "Pas de bonus carte.";
      }
    }
    if (vu && (res.coef || 1) > 1) d += " Niveau " + (res.coef === 2 ? 2 : 3) + " : points ×" + res.coef + ".";
    $("#r-detail").textContent = vu ? d : (res.vus || {})[jid] ? "Ton point est sur la carte… attends la bonne réponse !" : "Le maître révèle les résultats un par un… suspense !";
    await revelation.maj(idx, res, partie.joueurs, carteJ);
  }

  /* ---------- profil : photo et couleur, modifiables dans la salle d'attente ; le prenom est impose ---------- */
  let profilPret = false, pastilles = [], recolore = false;
  async function prendreCouleur(c) {
    try {
      const tous = (await FB.lire(racine + "/joueurs")) || {}; if (couleurLibre(tous, jid, c) !== c) return toast("Couleur déjà prise");
      await FB.fusion(racine + "/joueurs/" + jid, { couleur: c }); stock.ecrire("geo_couleur", c);
    } catch { toast("Couleur non enregistrée, réessaie"); }
  }
  function majProfil(moi, joueurs) {
    if (!moi) return;
    const autres = valeurs(joueurs).filter((j) => j.id !== jid);
    if (!recolore && autres.some((j) => j.couleur === moi.couleur && j.id < jid)) { recolore = true; FB.fusion(racine + "/joueurs/" + jid, { couleur: couleurLibre(joueurs, jid, -1) }).catch(() => {}).then(() => (recolore = false)); }      // deux telephones ont pris la meme au meme instant
    if (!pastilles.length) pastilles = GEO.CHOIX_COULEURS.map((c) => { const b = h("button", { type: "button", role: "radio", class: "pastille", style: "--c:" + GEO.COULEURS[c], "aria-label": GEO.NOMS_COULEURS[c], onclick: () => prendreCouleur(c) }); $("#a-couleurs").append(b); return [c, b]; });
    pastilles.forEach(([c, b]) => { b.setAttribute("aria-checked", String(moi.couleur === c)); b.disabled = moi.couleur !== c && autres.some((j) => j.couleur === c); });
    $("#a-nom").textContent = moi.nom || ""; $("#a-nom").style.color = GEO.COULEURS[(moi.couleur || 0) % GEO.COULEURS.length]; $("#a-changer").textContent = "Je ne suis pas " + (moi.nom || "ce joueur");
    const hote = $("#a-avatar");
    const cleAv = (moi.photo || "") + "|" + moi.nom + "|" + moi.couleur;
    if (hote.dataset.cle !== cleAv) { hote.dataset.cle = cleAv; hote.textContent = ""; hote.append(GEO.avatar(moi, "grand")); }
    if (profilPret) return;
    profilPret = true;
    $("#a-photo-hote").append(GEO.boutonPhoto(async (url) => {
      stock.ecrire("geo_photo", url);
      try { await FB.fusion(racine + "/joueurs/" + jid, { photo: url }); } catch { toast("Photo non enregistrée, réessaie"); }
    }));
    $("#a-changer").addEventListener("click", async () => {          // je me suis trompe de prenom : je libere la place et je recommence
      parti = true; try { await FB.ecrire(racine + "/joueurs/" + jid, null); localStorage.removeItem("geo_jid_" + code); location.reload(); } catch { parti = false; toast("Ça n'a pas marché, réessaie"); }
    });
  }

  /* le clavier du telephone ne doit pas cacher la barre de saisie.
     Chrome sur Android annonce une zone visible un peu trop haute (il oublie la barre de gestes, et parfois sa barre blanche de
     remplissage) : clavier ouvert, on ajoute donc une vraie marge (classe « clavier », voir jeu.css). Sans clavier, rien ne change. */
  if (window.visualViewport) {
    const vv = window.visualViewport, page = document.documentElement;
    const maj = () => {
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop), ouvert = window.innerHeight - vv.height > 120 && vv.scale < 1.05;   // moins de 120 px : c'est la barre d'adresse, pas un clavier
      page.style.setProperty("--kb", kb + "px"); page.style.setProperty("--vh-vue", vv.height + "px"); page.style.setProperty("--vt", (ouvert ? vv.offsetTop : 0) + "px");
      page.classList.toggle("clavier", ouvert);
      const a = document.activeElement, f = ouvert && a && a.closest(".feuille");   // bonus « nom de la carte » : on fait defiler la feuille si le champ est trop bas
      if (f) { const trop = a.getBoundingClientRect().bottom - (vv.offsetTop + vv.height - Math.min(60, vv.height * .22)); if (trop > 0) f.scrollTop += trop; }
    };
    const suivre = () => [0, 120, 350, 700, 1200].forEach((ms) => setTimeout(maj, ms));   // la barre blanche arrive parfois apres le clavier, sans prevenir
    vv.addEventListener("resize", maj); vv.addEventListener("scroll", maj);
    document.addEventListener("focusin", suivre); document.addEventListener("focusout", suivre); maj();
  }

  /* un autre telephone a repris ma place */
  function placeReprise(nom) {
    parti = true; try { localStorage.removeItem("geo_jid_" + code); } catch { }
    document.body.textContent = "";
    document.body.append(h("div", { class: "page" }, h("h1", { class: "titre" }, nom + " joue sur un autre téléphone"),
      h("button", { class: "btn primaire", type: "button", onclick: () => location.reload() }, "Choisir un prénom")));
  }
  /* le maitre du jeu m'a retire de la partie */
  function retireDeLaPartie() {
    try { localStorage.removeItem("geo_jid_" + code); } catch { }
    document.body.textContent = "";
    document.body.append(h("div", { class: "page" },
      h("h1", { class: "titre" }, "Tu as \u00e9t\u00e9 retir\u00e9 de la partie"),
      h("p", { class: "dim", style: "text-align:center" }, "Le ma\u00eetre du jeu t'a sorti de la liste des joueurs."),
      h("a", { class: "btn primaire", href: lien("index.html", { code }), style: "text-align:center;text-decoration:none" }, "Revenir \u00e0 l'accueil")));
  }

  /* ---------- ecoute en direct ---------- */
  FB.ecoute(racine, (v) => { partie = v || {}; rendre(); }, { ignorer: ["vues"] });
  GEO.suivreVersion(() => (partie.etat || {}).phase !== "manche");
})();
