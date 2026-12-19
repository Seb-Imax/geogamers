/* Ecran joueur */
(async function () {
  const { $, h, lien, valeurs } = GEO;
  const p = new URLSearchParams(location.search);
  const code = (p.get("code") || "").toUpperCase();
  if (code.length !== 4) { location.replace(lien("index.html")); return; }

  const stock = { lire: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, ecrire: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  let jid = stock.lire("geo_jid_" + code);
  if (!jid) { jid = GEO.aleaId(); stock.ecrire("geo_jid_" + code, jid); }
  const nom = (p.get("nom") || stock.lire("geo_nom") || "").trim().slice(0, 12);
  const racine = "parties/" + code;
  const cle = (i) => "m" + i;
  const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  const vues = ["attente", "jeu", "resultat", "fin"];
  const montrer = (v) => vues.forEach((x) => ($("#v-" + x).hidden = x !== v));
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
    const moi = await FB.lire(racine + "/joueurs/" + jid);
    if (!moi) {
      if (!nom) { location.replace(lien("index.html", { code })); return; }
      const tous = (await FB.lire(racine + "/joueurs")) || {};
      const pris = new Set(Object.values(tous).map((j) => j.couleur));
      let c = 0; while (pris.has(c)) c++;
      await FB.ecrire(racine + "/joueurs/" + jid, { nom, couleur: c, total: 0 });
    } else if (nom && moi.nom !== nom) await FB.fusion(racine + "/joueurs/" + jid, { nom });
  } catch { return erreurFatale("Impossible de te faire entrer dans la partie."); }

  const pano = GEO.Pano($("#canvas"));
  const cube = GEO.Cube($("#cube"));
  const hud = GEO.Classement($("#hud-classement"));
  const clRes = GEO.Classement($("#r-classement"));

  let partie = {}, idxCourant = -1, brouillon = { jeu: null, niveau: null, aide: false, x: null, y: null }, envoye = false, carteRes = null, resAffiche = -1;
  const NB_ESSAIS = 3;
  let essais = { n: 0, ok: false, perdu: false, texte: null, jeuId: null }, msgJeu = null, msgCarte = null;

  /* ---------- rendu selon la phase ---------- */
  function rendre() {
    const etat = partie.etat || { phase: "lobby" };
    const joueurs = partie.joueurs || {};
    hud.rendre(joueurs, jid);
    cube.cacher(etat.phase !== "manche");
    if (etat.phase === "lobby") {
      montrer("attente"); $("#a-code").textContent = code;
      const l = $("#a-joueurs"); l.textContent = "";
      valeurs(joueurs).forEach((j) => l.append(h("span", { class: "puce", style: "--c:" + GEO.COULEURS[(j.couleur || 0) % GEO.COULEURS.length] }, j.nom)));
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
      l.forEach((j, i) => pod.append(h("div", { class: "rang" }, h("span", { class: "n" }, i === 0 ? "🏆" : String(i + 1)), h("span", {}, j.nom + (j.id === jid ? " (toi)" : "")), h("span", { class: "pts" }, String(j.total || 0)))));
    }
  }

  function nouvelleManche(etat) {
    idxCourant = etat.idx; brouillon = { jeu: null, niveau: null, aide: false, x: null, y: null }; envoye = false; msgCarte = null;
    essais = { n: 0, ok: false, perdu: false, texte: null, jeuId: null }; msgJeu = null; $("#saisie").value = "";
    fermerFeuille();
    const id = ((partie.config || {}).ordre || [])[etat.idx];
    const m = manches.find((x) => x.id === id);
    if (m && pano) pano.charger(m.pano).catch(() => toast("Image 360° introuvable"));
    // a-t-on deja repondu (rechargement de page) ?
    const mes = (((partie.essais || {})[cle(etat.idx)]) || {})[jid];     // essais deja utilises (rechargement)
    if (mes) { essais = { n: mes.n || 0, ok: !!mes.ok, perdu: !!mes.perdu, texte: mes.texte || null, jeuId: null }; if (essais.ok && m) brouillon.jeu = m.jeu; }
    const rep = ((partie.reponses || {})[cle(etat.idx)] || {})[jid];
    if (rep) {
      envoye = true; brouillon = { jeu: rep.jeu ?? null, niveau: rep.niveau ?? null, aide: !!rep.aide, x: rep.x ?? null, y: rep.y ?? null };
      essais.ok = !!m && rep.jeu === m.jeu; essais.perdu = !essais.ok; essais.n = rep.essais ?? essais.n;
    }
  }

  const manchePourIdx = (i) => manches.find((x) => x.id === ((partie.config || {}).ordre || [])[i]);

  const points_essais = () => "●".repeat(NB_ESSAIS - essais.n) + "○".repeat(essais.n);
  function majEtat() {
    const e = $("#etat"), form = $("#form-jeu"), b = $("#btn-repondre"), fb = $("#fb-jeu");
    const n = ((partie.config || {}).ordre || []).length, mc = manchePourIdx(idxCourant);
    const base = "Manche " + ((idxCourant || 0) + 1) + (n ? " / " + n : "") + (GEO.demandeNiveau(partie.config, mc) ? " · trouve aussi la carte (+" + GEO.BAREME.niveau + ")" : "");
    const trouve = essais.ok && !!brouillon.jeu, devine = !envoye && !trouve && !essais.perdu;
    form.hidden = !devine; b.hidden = envoye || !trouve;
    let msg = null, cls = "";
    if (devine) { e.textContent = base; e.append(" · essais "); e.append(h("span", { class: "essais" }, points_essais())); if (msgJeu) { msg = msgJeu.t; cls = msgJeu.c; } }
    else if (envoye) { e.textContent = base + " · réponse envoyée ✔"; msg = essais.perdu ? "✖ Raté, plus d'essais. En attente des autres…" : "En attente des autres…"; cls = essais.perdu ? "mal" : ""; }
    else if (essais.perdu) { e.textContent = base; msg = "✖ Raté, plus d'essais."; cls = "mal"; }
    else { e.textContent = base; msg = "✔ Bon jeu : " + ((jeux.find((j) => j.id === brouillon.jeu) || {}).nom || "?"); cls = "ok"; b.textContent = brouillon.x != null || brouillon.niveau ? "Modifier ma réponse" : "Choisir sur la carte"; }
    fb.hidden = !msg; fb.textContent = msg || ""; fb.className = "fb-jeu " + cls;
  }

  /* ---------- le joueur ecrit le nom du jeu : 3 essais par manche ---------- */
  async function deviner(texte) {
    if (envoye || essais.ok || essais.perdu) return;
    const mc = manchePourIdx(idxCourant); if (!mc) return;
    const r = GEO.trouverJeu(texte, jeux);
    if (r.famille) { msgJeu = { t: "Précise le titre exact (ex : « Black Ops 2 »). Cet essai n'est pas compté.", c: "" }; majEtat(); return; }
    essais.n++; essais.texte = texte.slice(0, 40); essais.jeuId = r.id || null;
    const bon = r.id === mc.jeu;
    if (bon) { essais.ok = true; brouillon.jeu = mc.jeu; msgJeu = null; }
    else if (essais.n >= NB_ESSAIS) { essais.perdu = true; msgJeu = null; }
    else { const reste = NB_ESSAIS - essais.n; msgJeu = { t: "✖ Ce n'est pas ça. Il te reste " + reste + " essai" + (reste > 1 ? "s" : "") + ".", c: "mal" }; }
    $("#saisie").value = "";
    majEtat();
    const idx = idxCourant;
    FB.ecrire(racine + "/essais/" + cle(idx) + "/" + jid, { n: essais.n, ok: essais.ok, perdu: essais.perdu, texte: essais.texte }).catch(() => {});
    if (bon) setTimeout(() => { if (!envoye && idxCourant === idx) ouvrirFeuille(); }, 450);
    else if (essais.perdu) envoyerSansPoint(false);
  }
  $("#form-jeu").addEventListener("submit", (ev) => { ev.preventDefault(); const t = $("#saisie").value.trim(); if (t) deviner(t); });

  /* ---------- decompte et envoi automatique ---------- */
  setInterval(() => {
    const etat = partie.etat; if (!etat || etat.phase !== "manche") return;
    const reste = Math.ceil((etat.fin - FB.maintenant()) / 1000);
    cube.valeur(Math.max(0, reste));
    if (reste <= 0 && !envoye) { if (brouillon.jeu) envoyer(true); else if (essais.n > 0) envoyerSansPoint(true); }
  }, 200);

  async function envoyer(auto) {
    if (envoye || !brouillon.jeu) return;
    envoye = true; majEtat();
    const etat = partie.etat;
    try {
      await FB.ecrire(racine + "/reponses/" + cle(etat.idx) + "/" + jid,
        { jeu: brouillon.jeu, texte: essais.texte ?? null, essais: essais.n, niveau: brouillon.niveau ?? null, aide: !!brouillon.aide, x: brouillon.x, y: brouillon.y, t: Math.min(FB.maintenant(), etat.fin) });
      if (auto) toast("Temps écoulé : réponse envoyée");
    } catch { envoye = false; majEtat(); toast("Échec de l'envoi, réessaie"); }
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
  function fermerFeuille() { $("#feuille").hidden = true; $("#feuille").textContent = ""; }
  function ouvrirFeuille() { if (envoye) return; $("#feuille").hidden = false; rendreFeuille(); }
  $("#btn-repondre").addEventListener("click", ouvrirFeuille);

  function rendreFeuille() {
    const f = $("#feuille"); f.textContent = "";
    const voir = h("button", { class: "btn petit", type: "button", onclick: () => { fermerFeuille(); majEtat(); } }, "Voir la vue 360°");
    if (!brouillon.jeu) { fermerFeuille(); return; }   // le jeu doit d'abord etre trouve (saisie en bas de l'ecran)
    const jeu = jeux.find((j) => j.id === brouillon.jeu) || { nom: "?", carte: null };
    const mc = manchePourIdx((partie.etat || {}).idx);
    // la manche demande aussi le nom de la carte (seulement si le jeu choisi a une liste de cartes)
    const demande = GEO.demandeNiveau(partie.config, mc) && (jeu.niveaux || []).length > 0;
    if (demande && !brouillon.niveau) {
      const plein = GEO.ptsNiveauPour(false), moitie = GEO.ptsNiveauPour(true);
      const choisir = (id, aide) => { brouillon.niveau = id; brouillon.aide = !!aide; brouillon.x = null; brouillon.y = null; msgCarte = null; rendreFeuille(); };
      f.append(h("div", { class: "tete-f" }, h("h2", {}, "Quelle carte ? (+" + plein + ")"), voir));
      if (!brouillon.aide) {
        // 1) le joueur ecrit le nom de la carte : points pleins
        const champ = h("input", { type: "text", placeholder: "Écris le nom de la carte…", autocomplete: "off", autocapitalize: "off", spellcheck: "false" });
        const envoi = () => {
          const t = champ.value.trim(); if (!t) return;
          const id = GEO.trouverNiveau(t, jeu.niveaux);
          if (id) choisir(id, false);
          else { msgCarte = "« " + t + " » n'est pas une carte de " + jeu.nom + ". Réessaie ou demande les propositions."; rendreFeuille(); }
        };
        const form = h("form", { class: "saisie", onsubmit: (ev) => { ev.preventDefault(); envoi(); } }, champ, h("button", { class: "btn primaire", type: "submit" }, "Valider"));
        f.append(form);
        if (msgCarte) f.append(h("div", { class: "fb-jeu mal" }, msgCarte));
        f.append(h("div", { class: "dim", style: "text-align:center" }, "Tu ne connais pas le nom exact ?"),
          h("button", { class: "btn", type: "button", onclick: () => { brouillon.aide = true; msgCarte = null; rendreFeuille(); } }, "Voir 6 propositions (+" + moitie + " seulement)"));
        setTimeout(() => champ.focus(), 50);
      } else {
        // 2) propositions cliquables : moitie des points
        f.append(h("div", { class: "dim", style: "text-align:center" }, "6 propositions : +" + moitie + " si tu trouves."));
        const liste = h("div", { class: "liste-jeux" });
        GEO.propositions(mc.id, jeu.niveaux, mc.niveau, 6).forEach((n) => liste.append(h("button", { type: "button", onclick: () => choisir(n.id, true) }, n.nom)));
        f.append(liste);
      }
      return;
    }
    const niv = demande ? jeu.niveaux.find((n) => n.id === brouillon.niveau) : null;
    const carteJ = GEO.carteDe(jeu, mc).carte;   // toujours la carte de la manche : le nom devine ne change pas l'image
    const valider = h("button", { class: "btn primaire", type: "button", disabled: !!carteJ && brouillon.x == null, onclick: async () => { await envoyer(false); fermerFeuille(); } }, "Valider ma réponse");
    const boutons = [];
    if (demande) boutons.push(h("button", { class: "btn petit", type: "button", onclick: () => { brouillon.niveau = null; brouillon.x = null; brouillon.y = null; msgCarte = null; rendreFeuille(); } }, "Changer de carte"));
    f.append(h("div", { class: "tete-f" }, h("h2", {}, jeu.nom + (niv ? " – " + niv.nom + (brouillon.aide ? " (proposition)" : "") : "")), ...boutons, voir));
    if (carteJ) {
      const zone = h("div", { class: "zone-carte" }); f.append(zone, h("div", { class: "dim", style: "text-align:center;font-size:14px" }, "Touche la carte pour placer ton point. Pince pour zoomer."));
      const carte = GEO.Carte(zone);
      const marque = () => carte.marques(brouillon.x != null ? [{ x: brouillon.x, y: brouillon.y, couleur: GEO.COULEURS[((partie.joueurs || {})[jid] || {}).couleur || 0], type: "moi" }] : []);
      carte.image(carteJ).then(marque);
      carte.surTouche((pt) => { brouillon.x = pt.x; brouillon.y = pt.y; marque(); valider.disabled = false; });
    } else f.append(h("div", { class: "sans-carte" }, "Pas de carte disponible ici : valide simplement ta réponse."));
    f.append(valider);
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
    const pts = $("#r-pts"); pts.textContent = "+" + (moi.pts || 0); pts.classList.toggle("zero", !moi.pts);
    let d = "";
    if (!moi.repondu) d = "Pas de réponse envoyée.";
    else if (!moi.jeuOk) d = moi.texte || moi.jeu ? "Tu avais répondu : " + (moi.texte || (jeux.find((j) => j.id === moi.jeu) || {}).nom || "?") + "." : "Jeu non trouvé.";
    else {
      if (res.demande) {
        const rep = (jeu.niveaux || []).find((n) => n.id === moi.niveau);
        d = moi.niveauOk ? "Carte trouvée ✔ (+" + (moi.ptsNiveau ?? GEO.BAREME.niveau) + (moi.aide ? ", propositions" : "") + "). " : "Mauvaise carte" + (rep ? " (« " + rep.nom + " »)" : " (pas de réponse)") + ". ";
      }
      if (moi.d != null) d += moi.d < 0.01 ? "Pile au bon endroit !" : "À " + Math.round(moi.d * 100) + " % de la largeur de la carte.";
    }
    $("#r-detail").textContent = d;
    clRes.rendre(partie.joueurs, jid);
    if (resAffiche === idx && carteRes) { const m = GEO.marquesResultat(res, partie.joueurs, jid, true); carteRes.marques(m.m, m.liens); return; }
    resAffiche = idx;
    const zone = $("#r-carte"); zone.textContent = "";
    if (carteJ) {
      carteRes = GEO.Carte(zone); await carteRes.image(carteJ);
      const m = GEO.marquesResultat(res, partie.joueurs, jid, true); carteRes.marques(m.m, m.liens);
    } else { carteRes = null; zone.append(h("div", { class: "sans-carte" }, "Pas de carte pour ce jeu.")); }
  }

  /* le clavier du telephone ne doit pas cacher la barre de saisie */
  if (window.visualViewport) {
    const vv = window.visualViewport;
    const maj = () => document.documentElement.style.setProperty("--kb", Math.max(0, window.innerHeight - vv.height - vv.offsetTop) + "px");
    vv.addEventListener("resize", maj); vv.addEventListener("scroll", maj); maj();
  }

  /* ---------- ecoute en direct ---------- */
  FB.ecoute(racine, (v) => { partie = v || {}; rendre(); });
})();
