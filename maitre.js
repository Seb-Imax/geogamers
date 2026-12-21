/* Ecran maitre du jeu */
(async function () {
  const { $, h, lien, valeurs } = GEO;
  const stock = { lire: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, ecrire: (k, v) => { try { localStorage.setItem(k, v); } catch {} }, suppr: (k) => { try { localStorage.removeItem(k); } catch {} } };
  const cle = (i) => "m" + i;
  const vues = ["debut", "lobby", "jeu", "resultat", "fin"];
  const montrer = (v) => vues.forEach((x) => ($("#v-" + x).hidden = x !== v));
  const toast = (t) => { const e = h("div", { class: "toast" }, t); document.body.append(e); setTimeout(() => e.remove(), 3000); };

  let jeux, manches, solutions = {};
  try { [jeux, manches] = await Promise.all([GEO.lireJSON("jeux.json"), GEO.lireJSON("manches.json")]); }
  catch { document.body.textContent = "Impossible de charger le jeu."; return; }
  await FB.reglerHorloge();
  $("#lien-prep").href = lien("preparer.html");

  let code = stock.lire("geo_maitre_code");
  const racine = () => "parties/" + code;
  const pano = GEO.Pano($("#canvas"));
  const cube = GEO.Cube($("#cube"));
  const hud = GEO.Classement($("#hud-classement"));
  const clRes = GEO.Classement($("#r-classement"));
  let testSolo = false, partie = {}, arret = null, idxCourant = -1, reveleEn = -1, lobbyPret = false, carteRes = null, resAffiche = -1;
  let duree = 60, selection = new Set(), avecNiveau = new Set(), melange = false;

  /* ---------- demarrage / reprise ---------- */
  async function demarrer(c) {
    code = c; stock.ecrire("geo_maitre_code", c);
    if (arret) arret();
    arret = FB.ecoute(racine(), (v) => { partie = v || {}; rendre(); });
  }
  async function init() {
    if (code) { try { const e = await FB.lire(racine() + "/etat"); if (e) return demarrer(code); } catch {} }
    montrer("debut");
  }
  $("#btn-creer").addEventListener("click", async () => {
    try {
      let c, essais = 0;
      do { c = GEO.nouveauCode(); essais++; } while ((await FB.lire("parties/" + c + "/etat")) && essais < 20);
      await FB.ecrire("parties/" + c, { config: { duree: 60, ordre: [] }, etat: { phase: "lobby", idx: 0, fin: 0 }, cree: FB.HORODATAGE });
      lobbyPret = false; await demarrer(c);
    } catch { toast("Connexion impossible"); }
  });

  /* ---------- salle d'attente ---------- */
  function lienJoueurs() { return new URL(lien("index.html", { code }), location.href).href; }
  async function construireReglages() {
    lobbyPret = true;
    try { solutions = (await FB.lire("solutions")) || {}; } catch { solutions = {}; }
    selection = new Set(manches.filter((m) => solutions[m.id]).map((m) => m.id)); avecNiveau = new Set();
    const sl = $("#l-duree"); sl.value = duree; $("#l-duree-v").textContent = duree + " s";
    sl.oninput = () => { duree = +sl.value; $("#l-duree-v").textContent = duree + " s"; };
    $("#l-melange").onchange = (e) => (melange = e.target.checked);
    const zone = $("#l-manches"); zone.textContent = "";
    manches.forEach((m) => {
      const ok = !!solutions[m.id], jeu = jeux.find((j) => j.id === m.jeu) || {};
      const cb = h("input", { type: "checkbox", disabled: !ok, checked: ok });
      cb.addEventListener("change", () => (cb.checked ? selection.add(m.id) : selection.delete(m.id)));
      const peutNiveau = !!m.niveau && (jeu.niveaux || []).length > 0;
      const cn = peutNiveau ? h("input", { type: "checkbox", disabled: !ok }) : null;
      if (cn) cn.addEventListener("change", () => (cn.checked ? avecNiveau.add(m.id) : avecNiveau.delete(m.id)));
      zone.append(h("div", { style: "display:flex;gap:6px 16px;align-items:center;flex-wrap:wrap;" + (ok ? "" : "opacity:.6") },
        h("label", { style: "display:flex;gap:8px;align-items:center;flex:1;min-width:220px" }, cb, (m.titre || jeu.nom || m.id) + (ok ? "" : " (réponse à placer dans « Préparer »)")),
        cn ? h("label", { class: "dim", style: "display:flex;gap:6px;align-items:center" }, cn, "+ bonus nom de la carte (+" + GEO.BAREME.niveau + " pts)") : null));
    });
  }
  $("#btn-copier").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(lienJoueurs()); toast("Lien copié"); } catch { toast(lienJoueurs()); }
  });
  $("#btn-lancer").addEventListener("click", async () => {
    const av = $("#l-avert"); av.hidden = true;
    let ordre = manches.filter((m) => selection.has(m.id)).map((m) => m.id);
    if (!ordre.length) { av.textContent = "Choisis au moins une manche."; av.hidden = false; return; }
    if (!valeurs(partie.joueurs).length && !testSolo) {   // partie de test : on previent une fois, puis on laisse lancer
      testSolo = true;
      av.textContent = "Aucun joueur n'est connecté. Reclique sur « Lancer la partie » pour jouer seul, en test.";
      av.hidden = false; return;
    }
    if (melange) ordre.sort(() => Math.random() - 0.5);
    try { const niveaux = {}; ordre.forEach((id) => { if (avecNiveau.has(id)) niveaux[id] = true; });
      await FB.ecrire(racine() + "/config", { duree, ordre, niveaux }); await lancerManche(0, duree); }
    catch { toast("Échec du lancement, réessaie"); }
  });

  async function lancerManche(i, d) {
    const ms = (d || (partie.config || {}).duree || 60) * 1000, now = FB.maintenant();
    reveleEn = -1;
    await FB.ecrire(racine() + "/etat", { phase: "manche", idx: i, debut: now, fin: now + ms });
  }

  /* ---------- rendu ---------- */
  function rendre() {
    const etat = partie.etat || { phase: "lobby" }, joueurs = partie.joueurs || {};
    hud.rendre(joueurs);
    cube.cacher(etat.phase !== "manche");
    if (etat.phase === "lobby") {
      montrer("lobby"); if (!lobbyPret) construireReglages();
      $("#l-code").textContent = code; $("#l-lien").textContent = lienJoueurs();
      const l = $("#l-joueurs"); l.textContent = ""; const arr = valeurs(joueurs); $("#l-nb").textContent = arr.length;
      if (arr.length) { testSolo = false; $("#l-avert").hidden = true; }
      arr.forEach((j) => l.append(puceJoueur(j)));
    } else if (etat.phase === "manche") {
      montrer("jeu");
      if (idxCourant !== etat.idx) {
        idxCourant = etat.idx;
        const m = manches.find((x) => x.id === ((partie.config || {}).ordre || [])[etat.idx]);
        if (m && pano) pano.charger(m.pano).catch(() => toast("Image 360° introuvable"));
      }
      const rep = (partie.reponses || {})[cle(etat.idx)] || {}, n = (partie.config.ordre || []).length;
      $("#etat").textContent = "Manche " + (etat.idx + 1) + "/" + n + " : " + finis(rep) + "/" + valeurs(joueurs).length + " ont terminé" + (GEO.demandeNiveau(partie.config, manches.find((x) => x.id === (partie.config.ordre || [])[etat.idx])) ? " · bonus carte" : "");
    } else if (etat.phase === "revele") { montrer("resultat"); rendreResultat(etat.idx); }
    else if (etat.phase === "fin") {
      montrer("fin"); const pod = $("#f-podium"); pod.textContent = "";
      valeurs(joueurs).sort((a, b) => (b.total || 0) - (a.total || 0)).forEach((j, i) =>
        pod.append(h("div", { class: "rang" }, h("span", { class: "n" }, i === 0 ? "🏆" : String(i + 1)), GEO.avatar(j), h("span", {}, j.nom), h("span", { class: "pts" }, String(j.total || 0)))));
    }
  }

  /* ---------- retirer un joueur de la partie (depuis la salle d'attente) ---------- */
  let aRetirer = null, minuteurRetrait = null;
  function demanderRetrait(id) {
    clearTimeout(minuteurRetrait);
    aRetirer = id;
    minuteurRetrait = setTimeout(() => { aRetirer = null; rendre(); }, 5000);   // la demande s'annule toute seule
    rendre();
  }
  function annulerRetrait() { clearTimeout(minuteurRetrait); aRetirer = null; rendre(); }
  async function retirer(j) {
    clearTimeout(minuteurRetrait); aRetirer = null;
    try {
      await FB.ecrire(racine() + "/joueurs/" + j.id, null);
      for (const n of ["reponses", "essais"]) {          // on efface aussi ce qu'il avait envoye
        const tout = (await FB.lire(racine() + "/" + n)) || {};
        for (const m of Object.keys(tout)) if (tout[m] && tout[m][j.id]) await FB.ecrire(racine() + "/" + n + "/" + m + "/" + j.id, null);
      }
    } catch { }
    rendre();
  }
  function puceJoueur(j) {
    const couleur = "--c:" + GEO.COULEURS[(j.couleur || 0) % GEO.COULEURS.length];
    if (aRetirer === j.id) {
      return h("span", { class: "puce confirme avec-av", style: couleur }, GEO.avatar(j, "mini"), "Retirer " + j.nom + " ?",
        h("button", { class: "croix oui", type: "button", title: "Confirmer", onclick: () => retirer(j) }, "\u2714"),
        h("button", { class: "croix", type: "button", title: "Annuler", onclick: annulerRetrait }, "\u2715"));
    }
    return h("span", { class: "puce avec-av", style: couleur }, GEO.avatar(j, "mini"), j.nom,
      h("button", { class: "croix", type: "button", title: "Retirer " + j.nom, onclick: () => demanderRetrait(j.id) }, "\u2715"));
  }

  /* ---------- boucle : decompte, revelation automatique ---------- */
  setInterval(() => {
    const etat = partie.etat; if (!etat || etat.phase !== "manche") return;
    const maintenant = FB.maintenant();
    cube.valeur(Math.max(0, Math.ceil((etat.fin - maintenant) / 1000)));
    const nj = valeurs(partie.joueurs).length, nr = finis(((partie.reponses || {})[cle(etat.idx)]) || {});
    if (maintenant > etat.fin + 1500 || (nj > 0 && nr >= nj)) reveler(etat.idx);
  }, 250);

  /* un joueur a termine quand sa reponse est envoyee et qu'il n'est plus sur l'etape bonus (nom de la carte) */
  function finis(rep) { return Object.values(rep || {}).filter((r) => r && r.fini !== false).length; }

  $("#btn-plus").addEventListener("click", () => FB.fusion(racine() + "/etat", { fin: (partie.etat.fin || FB.maintenant()) + 15000 }));
  $("#btn-reveler").addEventListener("click", () => FB.fusion(racine() + "/etat", { fin: FB.maintenant() }));

  async function reveler(idx) {
    if (reveleEn === idx) return; reveleEn = idx;
    try {
      const etat = partie.etat, cfg = partie.config || {};
      const manche = manches.find((x) => x.id === (cfg.ordre || [])[idx]);
      if (!manche) throw new Error("manche inconnue");
      try { solutions = (await FB.lire("solutions")) || solutions; } catch {}
      const sol = solutions[manche.id] || null, jeu = jeux.find((j) => j.id === manche.jeu) || {};
      const rep = (await FB.lire(racine() + "/reponses/" + cle(idx))) || {};
      let ratio = 1;
      const cj = GEO.carteDe(jeu, manche), demande = GEO.demandeNiveau(cfg, manche);
      if (cj.carte) { const im = await GEO.charger(cj.carte); ratio = im.naturalHeight / im.naturalWidth; }
      const dureeMs = (cfg.duree || 60) * 1000, details = {};
      for (const j of valeurs(partie.joueurs)) {
        const r = rep[j.id];
        if (!r) { details[j.id] = { pts: 0, place: false, repondu: false, jeuOk: false }; continue; }
        // etape 1 : le jeu | etape 2 : le point (seulement si le jeu est trouve) | etape 3 : bonus du nom de la carte
        const jeuOk = r.jeu === manche.jeu, aPlace = jeuOk && r.x != null && r.y != null;
        const niveauOk = demande ? jeuOk && r.niveau === manche.niveau : null;
        let ptsPlace = 0, d = null;
        if (aPlace && sol) {
          d = Math.hypot(r.x - sol.x, (r.y - sol.y) * ratio);
          ptsPlace = GEO.points({ jeuOk, d, echelle: cj.echelle, reste: (etat.fin - r.t) / dureeMs }).pts;
        }
        const ptsJeu = jeuOk ? GEO.BAREME.jeu : 0, ptsNiveau = niveauOk ? GEO.ptsNiveauPour(!!r.aide) : 0;
        details[j.id] = { pts: ptsJeu + ptsPlace + ptsNiveau, ptsJeu, ptsPlace, ptsNiveau, d, place: aPlace, x: aPlace ? r.x : null, y: aPlace ? r.y : null, jeu: r.jeu ?? null, texte: r.texte ?? null, essais: r.essais ?? null, niveau: r.niveau ?? null, niveauTexte: r.niveauTexte ?? null, aide: !!r.aide, niveauOk, jeuOk, repondu: true };
      }
      await FB.ecrire(racine() + "/resultats/" + cle(idx), { jeu: manche.jeu, niveau: manche.niveau || null, demande, x: sol ? sol.x : null, y: sol ? sol.y : null, details });
      const tous = (await FB.lire(racine() + "/resultats")) || {}, total = {};
      for (const res of Object.values(tous)) for (const [jid, d] of Object.entries(res.details || {})) total[jid] = (total[jid] || 0) + (d.pts || 0);
      for (const j of valeurs(partie.joueurs)) await FB.fusion(racine() + "/joueurs/" + j.id, { total: total[j.id] || 0 });
      await FB.fusion(racine() + "/etat", { phase: "revele" });
    } catch (e) { console.error(e); reveleEn = -1; toast("Erreur de révélation, nouvel essai…"); }
  }

  async function rendreResultat(idx) {
    const res = (partie.resultats || {})[cle(idx)]; if (!res) return;
    const n = (partie.config.ordre || []).length, jeu = jeux.find((j) => j.id === res.jeu) || { nom: "?" };
    const mc = manches.find((x) => x.id === (partie.config.ordre || [])[idx]);
    const carteJ = GEO.carteDe(jeu, mc).carte;
    const niv = GEO.niveauDe(jeu, mc);
    $("#r-num").textContent = "Manche " + (idx + 1) + " / " + n; $("#r-jeu").textContent = jeu.nom + (niv ? " – " + niv.nom : "");
    GEO.vignette($("#r-img"), jeu, niv, mc);
    $("#btn-suivante").textContent = idx + 1 < n ? "Manche suivante" : "Voir le podium";
    if (resAffiche !== idx) {   // premiere fois : le classement part des scores d'avant la manche et s'anime
      const depuis = {}; valeurs(partie.joueurs).forEach((j) => (depuis[j.id] = (j.total || 0) - (((res.details || {})[j.id] || {}).pts || 0)));
      clRes.rendre(partie.joueurs, null, depuis);
    } else clRes.rendre(partie.joueurs);
    const det = $("#r-det"); det.textContent = "";
    valeurs(res.details).sort((a, b) => (b.pts || 0) - (a.pts || 0)).forEach((d) => {
      const j = (partie.joueurs || {})[d.id] || {};
      const nivRep = (jeu.niveaux || []).find((x) => x.id === d.niveau), nomRep = nivRep ? nivRep.nom : d.niveauTexte;
      const note = !d.repondu ? "pas de réponse" : !d.jeuOk ? (d.texte || d.jeu ? "a répondu « " + (d.texte || (jeux.find((x) => x.id === d.jeu) || {}).nom || "?") + " »" : "jeu non trouvé")
        : "jeu ✔ · point " + (d.place ? "+" + (d.ptsPlace || 0) : "non placé") + (res.demande ? (d.niveauOk ? " · carte ✔ (+" + d.ptsNiveau + (d.aide ? ", propositions" : "") + ")" : nomRep ? " · mauvaise carte (« " + nomRep + " »)" : " · pas de bonus carte") : "");
      det.append(h("tr", {}, h("td", {}, j.nom || "?"), h("td", { class: "dim" }, note), h("td", {}, "+" + (d.pts || 0))));
    });
    if (resAffiche === idx && carteRes) { const m = GEO.marquesResultat(res, partie.joueurs, null, true); carteRes.marques(m.m, m.liens); return; }
    resAffiche = idx; const zone = $("#r-carte"); zone.textContent = "";
    if (carteJ) { carteRes = GEO.Carte(zone); await carteRes.image(carteJ); const m = GEO.marquesResultat(res, partie.joueurs, null, true); carteRes.marques(m.m, m.liens); }
    else { carteRes = null; zone.append(h("div", { class: "sans-carte" }, "Pas de carte pour ce jeu.")); }
  }

  $("#btn-suivante").addEventListener("click", async () => {
    const etat = partie.etat, n = (partie.config.ordre || []).length;
    try { if (etat.idx + 1 < n) await lancerManche(etat.idx + 1); else await FB.fusion(racine() + "/etat", { phase: "fin" }); }
    catch { toast("Échec, réessaie"); }
  });
  $("#btn-nouvelle").addEventListener("click", () => { stock.suppr("geo_maitre_code"); location.reload(); });

  init();
})();
