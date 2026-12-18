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

  let partie = {}, idxCourant = -1, brouillon = { jeu: null, x: null, y: null }, envoye = false, carteRes = null, resAffiche = -1;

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
    idxCourant = etat.idx; brouillon = { jeu: null, x: null, y: null }; envoye = false;
    fermerFeuille();
    const id = ((partie.config || {}).ordre || [])[etat.idx];
    const m = manches.find((x) => x.id === id);
    if (m && pano) pano.charger(m.pano).catch(() => toast("Image 360° introuvable"));
    // a-t-on deja repondu (rechargement de page) ?
    const rep = ((partie.reponses || {})[cle(etat.idx)] || {})[jid];
    if (rep) { envoye = true; brouillon = { jeu: rep.jeu, x: rep.x ?? null, y: rep.y ?? null }; }
  }

  function majEtat() {
    const b = $("#btn-repondre"), e = $("#etat");
    if (envoye) { b.disabled = true; b.textContent = "Réponse envoyée ✔"; e.textContent = "En attente des autres…"; }
    else {
      b.disabled = false; b.textContent = brouillon.jeu ? "Modifier ma réponse" : "Répondre";
      const n = ((partie.config || {}).ordre || []).length;
      e.textContent = "Manche " + ((idxCourant || 0) + 1) + (n ? " / " + n : "");
    }
  }

  /* ---------- decompte et envoi automatique ---------- */
  setInterval(() => {
    const etat = partie.etat; if (!etat || etat.phase !== "manche") return;
    const reste = Math.ceil((etat.fin - FB.maintenant()) / 1000);
    cube.valeur(Math.max(0, reste));
    if (reste <= 0 && !envoye && brouillon.jeu) envoyer(true);
  }, 200);

  async function envoyer(auto) {
    if (envoye || !brouillon.jeu) return;
    envoye = true; majEtat();
    const etat = partie.etat;
    try {
      await FB.ecrire(racine + "/reponses/" + cle(etat.idx) + "/" + jid,
        { jeu: brouillon.jeu, x: brouillon.x, y: brouillon.y, t: Math.min(FB.maintenant(), etat.fin) });
      if (auto) toast("Temps écoulé : réponse envoyée");
    } catch { envoye = false; majEtat(); toast("Échec de l'envoi, réessaie"); }
  }

  /* ---------- feuille de reponse ---------- */
  function fermerFeuille() { $("#feuille").hidden = true; $("#feuille").textContent = ""; }
  function ouvrirFeuille() { if (envoye) return; $("#feuille").hidden = false; rendreFeuille(); }
  $("#btn-repondre").addEventListener("click", ouvrirFeuille);

  function rendreFeuille() {
    const f = $("#feuille"); f.textContent = "";
    if (!brouillon.jeu) {
      const champ = h("input", { type: "text", placeholder: "Chercher un jeu…", autocomplete: "off" });
      const liste = h("div", { class: "liste-jeux" });
      const filtrer = () => {
        const q = norm(champ.value); liste.textContent = "";
        jeux.filter((j) => norm(j.nom).includes(q)).forEach((j) =>
          liste.append(h("button", { type: "button", onclick: () => { brouillon = { jeu: j.id, x: null, y: null }; rendreFeuille(); } }, j.nom)));
      };
      champ.addEventListener("input", filtrer); filtrer();
      f.append(h("div", { class: "tete-f" }, h("h2", {}, "Quel est ce jeu ?"), h("button", { class: "btn petit", type: "button", onclick: () => { fermerFeuille(); majEtat(); } }, "Voir la vue 360°")), champ, liste);
      return;
    }
    const jeu = jeux.find((j) => j.id === brouillon.jeu) || { nom: "?", carte: null };
    const mc = manches.find((x) => x.id === ((partie.config || {}).ordre || [])[(partie.etat || {}).idx]);
    const carteJ = GEO.carteDe(jeu, mc).carte;
    const valider = h("button", { class: "btn primaire", type: "button", disabled: !!carteJ && brouillon.x == null, onclick: async () => { await envoyer(false); fermerFeuille(); } }, "Valider ma réponse");
    f.append(h("div", { class: "tete-f" }, h("h2", {}, jeu.nom),
      h("button", { class: "btn petit", type: "button", onclick: () => { brouillon = { jeu: null, x: null, y: null }; rendreFeuille(); } }, "Changer de jeu"),
      h("button", { class: "btn petit", type: "button", onclick: () => { fermerFeuille(); majEtat(); } }, "Voir la vue 360°")));
    if (carteJ) {
      const zone = h("div", { class: "zone-carte" }); f.append(zone, h("div", { class: "dim", style: "text-align:center;font-size:14px" }, "Touche la carte pour placer ton point. Pince pour zoomer."));
      const carte = GEO.Carte(zone);
      const marque = () => carte.marques(brouillon.x != null ? [{ x: brouillon.x, y: brouillon.y, couleur: GEO.COULEURS[((partie.joueurs || {})[jid] || {}).couleur || 0], type: "moi" }] : []);
      carte.image(carteJ).then(marque);
      carte.surTouche((pt) => { brouillon.x = pt.x; brouillon.y = pt.y; marque(); valider.disabled = false; });
    } else f.append(h("div", { class: "sans-carte" }, "Pas de carte pour ce jeu : valide simplement ta réponse."));
    f.append(valider);
  }

  /* ---------- resultat de la manche ---------- */
  async function rendreResultat(idx) {
    const res = (partie.resultats || {})[cle(idx)];
    if (!res) return;
    const jeu = jeux.find((j) => j.id === res.jeu) || { nom: "?", carte: null };
    const carteJ = GEO.carteDe(jeu, manches.find((x) => x.id === ((partie.config || {}).ordre || [])[idx])).carte;
    const moi = (res.details || {})[jid] || {};
    $("#r-jeu").textContent = "C'était : " + jeu.nom;
    const pts = $("#r-pts"); pts.textContent = "+" + (moi.pts || 0); pts.classList.toggle("zero", !moi.pts);
    let d = "";
    if (!moi.repondu) d = "Pas de réponse envoyée.";
    else if (!moi.jeuOk) d = "Tu avais répondu : " + ((jeux.find((j) => j.id === moi.jeu) || {}).nom || "?") + ".";
    else if (moi.d != null) d = moi.d < 0.01 ? "Pile au bon endroit !" : "À " + Math.round(moi.d * 100) + " % de la largeur de la carte.";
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

  /* ---------- ecoute en direct ---------- */
  FB.ecoute(racine, (v) => { partie = v || {}; rendre(); });
})();
