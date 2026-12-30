/* Ecran maitre du jeu */
(async function () {
  const { $, h, lien, valeurs } = GEO;
  const stock = { lire: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, ecrire: (k, v) => { try { localStorage.setItem(k, v); } catch {} }, suppr: (k) => { try { localStorage.removeItem(k); } catch {} } };
  const cle = (i) => "m" + i;
  const vues = ["debut", "lobby", "jeu", "resultat", "fin"];
  const LUEUR = { debut: .85, lobby: .8, jeu: 1.25, resultat: .5, fin: .85 }, montrer = (v) => { vues.forEach((x) => ($("#v-" + x).hidden = x !== v)); GEO_Fond.force(LUEUR[v]); if (v !== "jeu" && v !== "resultat") GEO_Fond.niveau(1); };      // les menus restent bleus ; la manche et sa revelation ont la couleur du niveau
  const toast = (t) => { const e = h("div", { class: "toast" }, t); document.body.append(e); setTimeout(() => e.remove(), 3000); };

  let jeux, manches, solutions = {};
  try { [jeux, manches] = await Promise.all([GEO.lireJSON("jeux.json"), GEO.lireJSON("manches.json")]); }
  catch { document.body.textContent = "Impossible de charger le jeu."; return; }
  await FB.reglerHorloge();
  GEO.suivreVersion(() => !partie.etat || partie.etat.phase === "lobby");
  $("#lien-prep").href = lien("preparer.html");

  let code = stock.lire("geo_maitre_code");
  const racine = () => "parties/" + code;
  const pano = GEO.Pano($("#canvas"));
  const cube = GEO.Cube($("#cube"));
  const hud = GEO.Classement($("#hud-classement"));
  const clRes = GEO.Classement($("#r-classement"));
  /* les outils du maitre : texte sur grand ecran, icone seule sur telephone */
  const outil = (id, texte, coupe) => { const b = $(id); b.querySelector(".txt").textContent = texte; b.setAttribute("aria-label", texte); b.classList.toggle("is-off", !!coupe); };
  const texteCache = (id) => !$(id).querySelector(".txt").offsetWidth;
  const eTexte = h("span"), eFinis = h("span", { class: "dim" }), eNiveau = h("span"), eBonus = h("span", { class: "dim e-bonus" }, "Bonus carte"); $("#etat").append(eTexte, eNiveau, eFinis, eBonus);
  const geoTele = GeoTele();
  Voix.charger();
  const mur = Mur($("#mur"), (tuile, quoi, nom, sait) => geoTele.essai(tuile, quoi, nom, sait));
  const revelation = GEO.Revelation($("#r-carte"), clRes, { son: true });
  /* ---------- menu pause : par le bouton, ou par la touche P ---------- */
  const pause = Pause.Ecran({ reprendre: () => basculerPause(), surMode: (m) => { geoTele.pause(!!m); GEO.Musique.etouffer(m === "pause"); }, surMinuit: () => { geoTele.minuit(); const v = Voix.trouver(geoTele.phrases.minuit[0]); if (v) setTimeout(() => Voix.jouer(v), 900); }, code: () => code, nomJeu: (id) => (jeux.find((j) => j.id === id) || { nom: "?" }).nom });
  let pauseEnCours = false;
  async function basculerPause() {
    const etat = partie.etat; if (!etat || pauseEnCours || (etat.phase !== "manche" && etat.phase !== "revele")) return; pauseEnCours = true;
    if (etat.pause && FB.maintenant() - etat.pause > 120000) geoTele.reprise();      // vraie pause (2 minutes) : Géo salue le retour
    try { await FB.fusion(racine() + "/etat", etat.pause ? Pause.depart(etat) : Pause.arret(etat)); GEO.Son.jouer("pop"); } catch { toast("Connexion impossible, réessaie"); }
    pauseEnCours = false;
  }
  document.querySelectorAll(".va-pause").forEach((b) => b.addEventListener("click", basculerPause));
  addEventListener("keydown", (e) => { if ((e.key === "p" || e.key === "P") && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "")) basculerPause(); });

  /* ---------- mur des joueurs (pour la tele) : ce que chacun regarde dans la vue 360, ses essais restants,
     son etape — mais jamais ce qu'il ecrit ni sa carte, pour que personne ne puisse copier ---------- */
  function Mur(hote, surEssai) {
    const tuiles = new Map(); let vues = {}, idx = -1, url = null, anim = null, couleurGeo = "bleu";
    const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    function tuile(j) {
      let T = tuiles.get(j.id);
      if (!T) {
        T = { el: h("div", { class: "tuile" }), canvas: h("canvas"), haut: h("div", { class: "t-haut" }), essais: h("span", { class: "essais t-essais", role: "img" }),
          statut: h("div", { class: "t-statut" }), voile: h("div", { class: "t-voile" }), flash: h("div", { class: "t-flash" }),
          cur: { y: 0, x: 0, f: 0.9 }, cible: { y: 0, x: 0, f: 0.9 }, prec: null, cle: null, url: null };
        T.el.append(T.canvas, T.voile, T.haut, T.statut, T.flash);
        hote.append(T.el); tuiles.set(j.id, T);
        T.pano = GEO.Pano(T.canvas, { interactif: false });
      }
      const cle = (j.photo || "") + "|" + j.nom + "|" + j.couleur;
      if (T.cle !== cle) {
        T.cle = cle; T.nom = j.nom; T.haut.textContent = "";
        T.haut.append(GEO.avatar(j, "t-av"), h("span", { class: "t-nom" }, j.nom || "?"), T.essais);
        T.el.style.setProperty("--c", GEO.COULEURS[(j.couleur || 0) % GEO.COULEURS.length]);
      }
      if (T.pano && url && T.url !== url) { T.url = url; T.pano.charger(url).catch(() => {}); T.cur = { y: 0, x: 0, f: 0.9 }; T.cible = { y: 0, x: 0, f: 0.9 }; }
      return T;
    }
    function flash(T, cls, son, quoi) { T.flash.className = "t-flash " + cls; void T.flash.offsetWidth; T.flash.classList.add("go"); GEO.Son.jouer(son); surEssai(T.el, quoi, T.nom, T.sait); }
    function boucle() {   // la camera de chaque tuile rejoint en douceur l'orientation envoyee par le telephone
      let bouge = false;
      for (const T of tuiles.values()) {
        const c = T.cur, b = T.cible, dy = angle(b.y - c.y), dx = b.x - c.x, df = b.f - c.f;
        if (Math.abs(dy) + Math.abs(dx) + Math.abs(df) < 1e-4) continue;
        c.y += dy * 0.22; c.x += dx * 0.22; c.f += df * 0.22; bouge = true;
        if (T.pano) T.pano.regler(c);
      }
      anim = requestAnimationFrame(boucle);
      if (!bouge && hote.hidden) { cancelAnimationFrame(anim); anim = null; }
    }
    const relancer = () => { if (!anim) anim = requestAnimationFrame(boucle); };
    return {
      nb: () => tuiles.size,
      manche(i, u, dif) { couleurGeo = ["bleu", "jaune", "rouge"][(dif || 1) - 1]; if (i !== idx) { idx = i; url = u; for (const T of tuiles.values()) { T.prec = null; T.flash.className = "t-flash"; T.texteVoile = null; T.voile.textContent = ""; } } },
      maj(joueurs, essaisM, reponsesM) {
        const liste = valeurs(joueurs), ids = new Set(liste.map((j) => j.id));
        for (const [id, T] of tuiles) if (!ids.has(id)) { T.el.remove(); tuiles.delete(id); }
        const cols = liste.length <= 4 ? Math.max(1, liste.length) : Math.ceil(liste.length / 2);
        hote.style.gridTemplateColumns = "repeat(" + cols + ",1fr)";
        for (const j of liste) {
          const T = tuile(j), e = (essaisM || {})[j.id] || { n: 0 }, c = e.carte || {}, r = (reponsesM || {})[j.id], v = vues[j.id] || {};
          const surCarte = v.i === idx && !!v.c;
          let etat = "", texte = "", voile = "", restants = -1;
          if (e.perdu || (r && !e.ok)) { etat = "perdu"; texte = "✖ Jeu non trouvé"; }
          else if (r && r.fini !== false) { etat = "fini"; texte = "✔ Terminé"; }
          else if (r) { etat = "bonus"; texte = "Bonus : le nom de la carte"; voile = "Cherche le nom de la carte…"; restants = c.aide ? -1 : Math.max(0, 3 - (c.n || 0)); }
          else if (e.ok) { etat = "point"; texte = "✔ Jeu trouvé · place son point"; voile = "Place son point sur la carte…"; }
          else { etat = "cherche"; texte = "Cherche le jeu"; restants = Math.max(0, 3 - (e.n || 0)); }
          T.el.dataset.etat = etat; T.statut.textContent = texte; if (restants < 0) T.essais.textContent = ""; else GEO.essais(restants, 3, T.essais);
          if (T.texteVoile !== voile) { T.texteVoile = voile; T.voile.textContent = ""; if (voile) T.voile.append(GeoLogis(etat === "point" ? "loupe" : "pense", couleurGeo), voile); }   // Géo inspecte la carte avec sa loupe, a la couleur du niveau
          T.voile.hidden = !(surCarte && voile);
          // flash vert ou rouge a chaque essai (sans jamais dire ce qui a ete tape)
          const p = T.prec, autres = liste.filter((k) => k.id !== j.id), eD = (k) => (essaisM || {})[k.id] || {}, rD = (k) => (reponsesM || {})[k.id];
          T.sait = { cherchent: autres.some((k) => !eD(k).ok && !eD(k).perdu && !rD(k)) || null, jouent: autres.some((k) => !eD(k).perdu && !(rD(k) && rD(k).fini !== false)) || null, essai: !c.perdu || null, facile: couleurGeo === "bleu" || null, tous: autres.length > 0 && !!e.ok && autres.every((k) => eD(k).ok) };
          if (p) {
            if ((e.n || 0) > p.n && !e.ok) flash(T, "mal", "faux", e.perdu || e.n >= 3 ? "rate" : "erreur");
            else if (e.ok && !p.ok) flash(T, "bon", "bon", (e.n || 0) <= 1 ? "premierCoup" : e.n >= 3 ? "dernierEssai" : "deuxiemeEssai");
            else if (c.ok && !p.cok) flash(T, "bon", "bon", c.aide ? "bon" : "bonusTrouve");
            else if ((c.n || 0) > p.cn && !c.ok) flash(T, "mal", "faux", c.perdu ? "bonusRate" : "erreur");
            else if (c.aide && !p.aide) surEssai(T.el, "aide", T.nom, T.sait);
          }
          T.prec = { n: e.n || 0, ok: !!e.ok, cok: !!c.ok, cn: c.n || 0, aide: !!c.aide };
        }
        this.vues(vues);
      },
      vues(v) {
        vues = v || {};
        for (const [id, T] of tuiles) { const w = vues[id]; if (w && w.i === idx) { T.cible = { y: +w.y || 0, x: +w.x || 0, f: +w.f || 0.9 }; T.voile.hidden = !(w.c && T.texteVoile); } }
        relancer();
      }
    };
  }
  let arretVues = null, voirMur = true;
  let testSolo = false, partie = {}, arret = null, idxCourant = -1, reveleEn = -1, lobbyPret = false, carteRes = null, resAffiche = -1;
  let duree = 60, selection = new Set(), avecNiveau = new Set(), melange = false, difficultes = {};

  /* ---------- demarrage / reprise ---------- */
  async function demarrer(c) {
    code = c; stock.ecrire("geo_maitre_code", c);
    if (arret) arret();
    arret = FB.ecoute(racine(), (v) => { partie = v || {}; rendre(); }, { ignorer: ["vues"] });
    if (arretVues) arretVues();
    arretVues = FB.ecoute(racine() + "/vues", (v) => mur.vues(v || {}));
  }
  let enCours = false; setInterval(() => { const f = (partie.etat || {}).phase; if (f === "manche" || f === "revele") stock.ecrire("geo_maitre_vu", Date.now()); }, 5000);
  async function init() {
    /* une partie precedente existe : on propose de la continuer, ou d'en demarrer une nouvelle */
    let e = null, cfg = null;
    if (code) { try { [e, cfg] = await Promise.all([FB.lire(racine() + "/etat"), FB.lire(racine() + "/config")]); } catch {} }
    const b = $("#btn-continuer"); enCours = !!e && (e.phase === "manche" || e.phase === "revele");
    if (e && e.phase !== "fin") {
      const n = ((cfg || {}).ordre || []).length;
      b.textContent = "Continuer la partie " + code + (e.phase === "lobby" ? " (salle d'attente)" : " (manche " + ((e.idx || 0) + 1) + (n ? " / " + n : "") + ")");
      b.hidden = false; $("#btn-creer").classList.remove("primaire");
    } else { b.hidden = true; $("#btn-creer").classList.add("primaire"); }
    montrer("debut");
  }
  $("#btn-continuer").addEventListener("click", () => { if (!code) return; if (enCours && Date.now() - (+stock.lire("geo_maitre_vu") || 0) > 120000) geoTele.reprise(); demarrer(code); });      // apres une vraie pause (2 minutes), Géo salue le retour
  $("#btn-creer").addEventListener("click", async () => {
    try {
      let c, essais = 0;
      do { c = GEO.nouveauCode(); essais++; } while ((await FB.lire("parties/" + c + "/etat")) && essais < 20);
      await FB.ecrire("parties/" + c, { config: { duree: 60, ordre: [] }, etat: { phase: "lobby", idx: 0, fin: 0 }, cree: FB.HORODATAGE });
      lobbyPret = false; await demarrer(c);
    } catch { toast("Connexion impossible"); }
  });

  /* ---------- salle d'attente ---------- */
  function lienJoueurs() { return new URL(lien("joueur.html", { code }), location.href).href; }
  async function construireReglages() {
    lobbyPret = true;
    try { solutions = (await FB.lire("solutions")) || {}; } catch { solutions = {}; }
    /* les reglages du salon sont gardes d'une partie a l'autre (manches choisies, niveaux, bonus carte, duree, melange) */
    let sauv = null; try { sauv = JSON.parse(stock.lire("geo_reglages") || "null"); } catch {}
    const connues = new Set((sauv && sauv.connues) || []);
    selection = new Set(manches.filter((m) => solutions[m.id] && (!sauv || (sauv.selection || []).includes(m.id) || !connues.has(m.id))).map((m) => m.id));
    avecNiveau = new Set(((sauv && sauv.carte) || []).filter((id) => solutions[id]));
    difficultes = {}; manches.forEach((m) => (difficultes[m.id] = +((sauv && sauv.difficultes) || {})[m.id] || +m.difficulte || 1));
    if (sauv && sauv.duree) duree = sauv.duree;
    melange = !!(sauv && sauv.melange); $("#l-melange").checked = melange;
    const sauver = () => stock.ecrire("geo_reglages", JSON.stringify({ duree, melange, selection: [...selection], carte: [...avecNiveau], difficultes, connues: manches.map((m) => m.id) }));
    const sl = $("#l-duree"); sl.value = duree; $("#l-duree-v").textContent = duree + " s";
    GEO.glissiere(sl);
    sl.oninput = () => { duree = +sl.value; $("#l-duree-v").textContent = duree + " s"; sauver(); };
    $("#l-melange").onchange = (e) => { melange = e.target.checked; sauver(); };
    /* cocher ou decocher d'un coup : toutes les manches, ou toutes celles d'un niveau. Bouton plein = tout est coche ; un appui coche tout, ou decoche tout si c'etait deja plein */
    const cases = {}, tri = $("#l-tri"); tri.textContent = "";
    const lots = [0, 1, 2, 3].map((n) => {
      const nb = h("small"), b = h("button", { type: "button" }, n ? "Niv. " + n : "Toutes", nb), lot = () => manches.filter((m) => cases[m.id] && (!n || difficultes[m.id] === n)); if (n) b.dataset.niv = n; tri.append(b);
      b.addEventListener("click", () => { const L = lot(), oui = L.some((m) => !selection.has(m.id)); L.forEach((m) => { cases[m.id].checked = oui; oui ? selection.add(m.id) : selection.delete(m.id); }); sauver(); compter(); });
      return () => {
        const L = lot(), k = L.filter((m) => selection.has(m.id)).length, plein = !!L.length && k === L.length; nb.textContent = k + " / " + L.length; b.disabled = !L.length; b.classList.toggle("is-active", plein); b.classList.toggle("is-partiel", !!k && !plein);
        b.setAttribute("aria-label", (plein ? "Décocher" : "Cocher") + " toutes les manches" + (n ? " de niveau " + n : "") + " (" + k + " sur " + L.length + " cochées)");
      };
    }), compter = () => lots.forEach((f) => f());
    const zone = $("#l-manches"); zone.textContent = "";
    manches.forEach((m) => {
      const ok = !!solutions[m.id], jeu = jeux.find((j) => j.id === m.jeu) || {};
      const cb = h("input", { type: "checkbox", disabled: !ok, checked: ok && selection.has(m.id) });
      cb.addEventListener("change", () => { cb.checked ? selection.add(m.id) : selection.delete(m.id); sauver(); compter(); }); if (ok) cases[m.id] = cb;
      const peutNiveau = !!m.niveau && (jeu.niveaux || []).length > 0;
      const cn = peutNiveau ? h("input", { type: "checkbox", disabled: !ok, checked: ok && avecNiveau.has(m.id) }) : null;
      if (cn) cn.addEventListener("change", () => { cn.checked ? avecNiveau.add(m.id) : avecNiveau.delete(m.id); sauver(); });
      const niv = h("div", { class: "choix-niveau", role: "group", title: "Niveau de difficulté : multiplie les points de la manche" });
      const crans = [1, 2, 3].map((n) => h("button", { type: "button", disabled: !ok, onclick: () => { difficultes[m.id] = n; majNiv(); sauver(); compter(); } }, "Niv. " + n));
      const majNiv = () => { niv.dataset.niv = difficultes[m.id]; crans.forEach((b, i) => { const oui = difficultes[m.id] === i + 1; b.classList.toggle("is-active", oui); b.setAttribute("aria-pressed", oui); }); };
      niv.append(...crans); majNiv();
      zone.append(h("div", { class: "manche" + (ok ? "" : " indispo") },
        h("label", { class: "ligne-bascule" }, cb, (m.titre || jeu.nom || m.id) + (ok ? "" : " (réponse à placer dans « Préparer »)")), niv,
        cn ? h("label", { class: "ligne-bascule bonus" }, cn, "Bonus carte (+" + GEO.BAREME.niveau + ")") : null));
    });
    compter();
  }
  $("#btn-copier").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(lienJoueurs()); toast("Lien copié"); } catch { toast(lienJoueurs()); }
  });
  /* ---------- intro animee (bouton a part, avant de lancer la partie) ---------- */
  $("#btn-intro").addEventListener("click", async () => {
    if (!window.GEO_Intro || GEO_Intro.enCours()) return; const bt = $("#btn-intro");
    const melanger = (a) => a.map((x) => [Math.random(), x]).sort((u, v) => u[0] - v[0]).map((x) => x[1]), vue = (m) => m.image || ((GEO.niveauDe(jeux.find((j) => j.id === m.jeu), m) || {}).image) || null;
    const choix = manches.filter((m) => vue(m)), prises = melanger(choix.filter((m) => selection.has(m.id))), images = [...new Set(prises.concat(melanger(choix.filter((m) => !selection.has(m.id)))).map(vue))].slice(0, 14);      // d'abord les manches choisies
    const js = valeurs(partie.joueurs || {}).sort((a, b) => GEO.PRENOMS.findIndex((p) => p.nom === a.nom) - GEO.PRENOMS.findIndex((p) => p.nom === b.nom));
    GEO.Musique.arreter(); apercu = false; geoTele.pause(true); bt.disabled = true;
    try { await GEO_Intro.jouer({ joueurs: js, images, muet: !GEO.Son.actif(), volume: Math.min(1, GEO.Musique.volume() / .6), fin: () => { geoTele.pause(false); bt.disabled = false; } }); } catch { toast("L'intro n'a pas pu démarrer. Vérifie la connexion et réessaie."); }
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
    // les manches s'enchainent du niveau 1 au niveau 3 (melangees a l'interieur de chaque niveau si demande)
    const alea = {}; ordre.forEach((id) => (alea[id] = melange ? Math.random() : 0));
    ordre = ordre.map((id, i) => ({ id, i })).sort((a, b) => (difficultes[a.id] || 1) - (difficultes[b.id] || 1) || alea[a.id] - alea[b.id] || a.i - b.i).map((x) => x.id);
    try { const niveaux = {}, dif = {}; ordre.forEach((id) => { if (avecNiveau.has(id)) niveaux[id] = true; dif[id] = difficultes[id] || 1; });
      const config = { duree, ordre, niveaux, difficultes: dif }; await FB.ecrire(racine() + "/config", config); await lancerManche(0, config); }
    catch { toast("Échec du lancement, réessaie"); }
  });

  /* le chrono ne part (debut) que lorsque la pancarte est finie et que Géo s'est change en chrono, voir pancarte.js */
  async function lancerManche(i, cfg) {
    cfg = cfg || partie.config || {}; const ordre = cfg.ordre || [], dif = GEO.difficulteDe(cfg, ordre[i]), nouveau = (k) => k === 0 || GEO.difficulteDe(cfg, ordre[k - 1]) !== GEO.difficulteDe(cfg, ordre[k]), entree = nouveau(i);
    const demi = ordre.length < 6 ? -1 : ordre.findIndex((_, k) => k >= ordre.length / 2 && k < ordre.length - 1 && !nouveau(k));      // la manche ou Géo annonce la mi-temps (jamais en meme temps qu'un nouveau niveau)
    const dit = geoTele.phraseAnnonce(i, dif, partie.joueurs, ordre.length, entree, i === demi), debut = FB.maintenant() + Pancarte.duree(dit);
    reveleEn = -1;
    await FB.ecrire(racine() + "/etat", { phase: "manche", idx: i, debut, fin: debut + (cfg.duree || 60) * 1000, entree, dit });
  }

  /* ---------- rendu ---------- */
  function rendre() {
    const etat = partie.etat || { phase: "lobby" }, joueurs = partie.joueurs || {};
    pause.maj(partie);
    hud.rendre(joueurs);
    cube.cacher(etat.phase !== "manche"); if (etat.phase !== "lobby") { geoTele.quitterSalon(); geoTele.avance(etat.idx || 0, ((partie.config || {}).ordre || []).length); }
    if (etat.phase === "lobby") {
      montrer("lobby"); geoTele.cacher(); geoTele.salon(code, joueurs); if (!lobbyPret) construireReglages();
      if (!apercu) GEO.Musique.arreter();
      $("#l-code").textContent = code; $("#l-lien").textContent = lienJoueurs();
      const l = $("#l-joueurs"); l.textContent = ""; const arr = valeurs(joueurs); $("#l-nb").textContent = arr.length;
      $("#btn-lancer").classList.toggle("attend", !arr.length);   // le bouton se remplit quand au moins un joueur est la
      if (arr.length) { testSolo = false; $("#l-avert").hidden = true; }
      arr.forEach((j) => l.append(puceJoueur(j)));
    } else if (etat.phase === "manche") {
      montrer("jeu");
      const mc = manches.find((x) => x.id === ((partie.config || {}).ordre || [])[etat.idx]);
      if (idxCourant !== etat.idx) {
        idxCourant = etat.idx;
        GEO.Musique.manche(etat.idx);
        annoncer(etat);
        if (mc && pano) pano.charger(mc.pano).catch(() => toast("Image 360° introuvable"));
      }
      const difM = GEO.difficulteDe(partie.config, ((partie.config || {}).ordre || [])[etat.idx]);
      mur.manche(etat.idx, mc ? mc.pano : null, difM); geoTele.manche(etat.idx, difM);
      const avecMur = voirMur && valeurs(joueurs).length > 0;
      $("#mur").hidden = !avecMur; $("#v-jeu .scene").hidden = avecMur; GEO_Fond.force(avecMur ? LUEUR.jeu : 0); GEO_Fond.niveau(difM);      // derriere les ecrans des joueurs : les capsules, a la couleur du niveau
      $("#hud-classement").hidden = avecMur;
      $("#btn-vue").hidden = !valeurs(joueurs).length; outil("#btn-vue", avecMur ? "Vue 360°" : "Vue des joueurs"); $("#btn-vue").classList.toggle("vers-mur", !avecMur);
      if (avecMur) mur.maj(joueurs, (partie.essais || {})[cle(etat.idx)], (partie.reponses || {})[cle(etat.idx)]);
      const rep = (partie.reponses || {})[cle(etat.idx)] || {}, n = (partie.config.ordre || []).length;
      const idm = (partie.config.ordre || [])[etat.idx];
      eTexte.textContent = "Manche " + (etat.idx + 1) + " / " + n; eFinis.textContent = finis(rep) + " / " + valeurs(joueurs).length + " ont terminé";
      GEO.badge(GEO.difficulteDe(partie.config, idm), GEO.coefDe(partie.config, idm), eNiveau);
      eBonus.hidden = !GEO.demandeNiveau(partie.config, mc);
    } else if (etat.phase === "revele") { $("#mur").hidden = true; montrer("resultat"); GEO_Fond.niveau(GEO.difficulteDe(partie.config, ((partie.config || {}).ordre || [])[etat.idx])); rendreResultat(etat.idx); }
    else if (etat.phase === "fin") {
      if ($("#v-fin").hidden) { GEO.Musique.arreter(); GEO.Son.jouer("fin"); }
      montrer("fin"); const pod = $("#f-podium"); pod.textContent = "";
      valeurs(joueurs).sort((a, b) => (b.total || 0) - (a.total || 0)).forEach((j, i, l) => { const place = 1 + l.filter((x) => (x.total || 0) > (j.total || 0)).length;      // a egalite de points, meme place
        pod.append(h("div", { class: "rang" + (place === 1 ? " premier" : "") }, h("span", { class: "n" }, place === 1 ? "🏆" : String(place)), GEO.avatar(j), h("span", {}, j.nom), h("span", { class: "pts" }, String(j.total || 0)))); });
      geoTele.podium(joueurs);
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
      FB.ecrire(racine() + "/vues/" + j.id, null).catch(() => {});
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
  let finTous = 0;
  setInterval(() => {
    const etat = partie.etat; if (!etat || etat.phase !== "manche") return;
    if (etat.pause) return void cube.valeur(GEO.temps(etat, 0).reste);
    const maintenant = GEO.heure(etat, FB.maintenant());
    const { reste, part } = GEO.temps(etat, maintenant); cube.valeur(reste);
    GEO.Musique.intensite(reste <= 10); geoTele.tic(reste, part, !Object.values((partie.essais || {})[cle(etat.idx)] || {}).some((e) => e && e.ok), valeurs(partie.joueurs).filter((j) => { const r = ((partie.reponses || {})[cle(etat.idx)] || {})[j.id]; return !(r && r.fini !== false); }).map((j) => j.nom), valeurs(partie.joueurs).length);
    if (reste !== dernierTic) { dernierTic = reste; if (reste > 0 && reste <= 10) GEO.Son.jouer(reste <= 3 ? "tac" : "tic"); }
    const nj = valeurs(partie.joueurs).length, nr = finis(((partie.reponses || {})[cle(etat.idx)]) || {});
    // tout le monde a fini, ou le temps est ecoule : on revele, mais Géo finit d'abord sa phrase (5 s de plus au maximum)
    const tous = nj > 0 && nr >= nj; finTous = tous ? finTous || maintenant : 0;
    const depuis = Math.max(tous ? maintenant - finTous : -1, maintenant - etat.fin - 1500); if (depuis >= 0 && (!geoTele.parle() || depuis > 5000)) reveler(etat.idx);
  }, 250);

  /* un joueur a termine quand sa reponse est envoyee et qu'il n'est plus sur l'etape bonus (nom de la carte) */
  function finis(rep) { return Object.values(rep || {}).filter((r) => r && r.fini !== false).length; }

  let dernierTic = null, apercu = false;
  /* ---------- musique : choix dans le salon (avec apercu), changement a tout moment pendant la partie ---------- */
  function majMusique() {
    const c = GEO.Musique.choix(), hote = $("#l-musique");
    if (!hote.children.length) GEO.Musique.AMBIANCES.forEach((a) => hote.append(h("button", { type: "button", class: "btn petit", "data-id": a.id, onclick: () => {
      GEO.Musique.choisir(a.id); majMusique();
      const etat = partie.etat || {};
      if (etat.phase === "manche") GEO.Musique.manche(etat.idx);
      else { apercu = a.id !== "aucune"; if (apercu) GEO.Musique.manche(0); else GEO.Musique.arreter(); }   // apercu dans le salon
    } }, a.nom)));
    [...hote.children].forEach((b) => b.classList.toggle("primaire", b.dataset.id === c));   // les memes boutons : le liquide glisse
    outil("#btn-musique", "Musique : " + GEO.Musique.nom(c), c === "aucune");
  }
  $("#l-volume").value = Math.round(GEO.Musique.volume() * 100);
  GEO.glissiere($("#l-volume"));
  $("#l-volume").addEventListener("input", (e) => GEO.Musique.reglerVolume(e.target.value / 100));
  $("#btn-musique").addEventListener("click", () => {
    const l = GEO.Musique.AMBIANCES.map((a) => a.id), c = l[(l.indexOf(GEO.Musique.choix()) + 1) % l.length];
    GEO.Musique.choisir(c); majMusique(); GEO.Musique.manche((partie.etat || {}).idx);
    if (texteCache("#btn-musique")) { document.querySelectorAll(".toast").forEach((t) => t.remove()); toast("Musique : " + GEO.Musique.nom(c)); }
  });
  majMusique();
  /* « Tout revéler » : les joueurs restants apparaissent un par un, toutes les 1,4 s */
  $("#btn-tout").addEventListener("click", async () => {
    const etat = partie.etat || {}, idx = etat.idx, res = (partie.resultats || {})[cle(idx)] || {};
    $("#btn-tout").disabled = true;
    const restants = valeurs(partie.joueurs).filter((j) => !(res.vus || {})[j.id]);
    for (const j of restants) { while ((partie.etat || {}).pause) await new Promise((r) => setTimeout(r, 200)); if ((partie.etat || {}).idx !== idx) break; await reveler1(idx, j.id); await new Promise((r) => setTimeout(r, 1400)); }
    if ((partie.etat || {}).idx === idx && !res.cibleVue) { await new Promise((r) => setTimeout(r, 600)); await revelerCible(idx); }   // la bonne reponse en dernier
    $("#btn-tout").disabled = false;
  });
  $("#btn-vue").addEventListener("click", () => { voirMur = !voirMur; rendre(); });
  const majBoutonSon = () => outil("#btn-son", "Son : " + (GEO.Son.actif() ? "oui" : "non"), !GEO.Son.actif());
  $("#btn-son").addEventListener("click", () => { GEO.Son.basculer(); majBoutonSon(); }); majBoutonSon();

  $("#btn-plus").addEventListener("click", () => { FB.fusion(racine() + "/etat", { fin: (partie.etat.fin || FB.maintenant()) + 15000 }); geoTele.rallonge(); });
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
        const k = GEO.coefDe(partie.config, manche.id);   // niveau 2 : x2, niveau 3 : x3
        const ptsJeu = (jeuOk ? GEO.BAREME.jeu : 0) * k, ptsNiveau = (niveauOk ? GEO.ptsNiveauPour(!!r.aide) : 0) * k;
        ptsPlace = Math.round(ptsPlace * k);
        details[j.id] = { pts: ptsJeu + ptsPlace + ptsNiveau, ptsJeu, ptsPlace, ptsNiveau, coef: k, d, place: aPlace, x: aPlace ? r.x : null, y: aPlace ? r.y : null, jeu: r.jeu ?? null, texte: r.texte ?? null, essais: r.essais ?? null, niveau: r.niveau ?? null, niveauTexte: r.niveauTexte ?? null, aide: !!r.aide, niveauOk, jeuOk, repondu: true };
      }
      await FB.ecrire(racine() + "/resultats/" + cle(idx), { jeu: manche.jeu, niveau: manche.niveau || null, demande, coef: GEO.coefDe(cfg, manche.id), x: sol ? sol.x : null, y: sol ? sol.y : null, details });
      const tous = (await FB.lire(racine() + "/resultats")) || {}, total = {};
      for (const res of Object.values(tous)) for (const [jid, d] of Object.entries(res.details || {})) total[jid] = (total[jid] || 0) + (d.pts || 0);
      for (const j of valeurs(partie.joueurs)) await FB.fusion(racine() + "/joueurs/" + j.id, { total: total[j.id] || 0 });
      await FB.fusion(racine() + "/etat", { phase: "revele" });
    } catch (e) { console.error(e); reveleEn = -1; toast("Erreur de révélation, nouvel essai…"); }
  }

  let lignesVues = { idx: -1, set: new Set() };
  async function rendreResultat(idx) {
    const res = (partie.resultats || {})[cle(idx)]; if (!res) return;
    const n = (partie.config.ordre || []).length, jeu = jeux.find((j) => j.id === res.jeu) || { nom: "?" };
    const mc = manches.find((x) => x.id === (partie.config.ordre || [])[idx]);
    const carteJ = GEO.carteDe(jeu, mc).carte;
    const niv = GEO.niveauDe(jeu, mc);
    $("#r-num").textContent = "Manche " + (idx + 1) + " / " + n; $("#r-jeu").textContent = jeu.nom + (niv ? " – " + niv.nom : "");
    GEO.vignette($("#r-img"), jeu, niv, mc);
    $("#btn-suivante").textContent = idx + 1 < n ? "Manche suivante" : "Voir le podium";
    /* le maitre revele les joueurs un par un, dans l'ordre qu'il veut (l'ordre d'arrivee ne trahit rien) */
    const vus = res.vus || {}, cibleVue = !!res.cibleVue, det = $("#r-det"); det.textContent = "";
    const restants = valeurs(partie.joueurs).filter((j) => !vus[j.id]);
    if (lignesVues.idx !== idx) lignesVues = { idx, set: new Set() };
    const neuf = (k) => { const n = !lignesVues.set.has(k); lignesVues.set.add(k); return n ? "neuf" : ""; };   // une ligne ne s'anime qu'une fois
    for (const j of valeurs(partie.joueurs)) {
      const d = (res.details || {})[j.id] || {};
      const nivRep = (jeu.niveaux || []).find((x) => x.id === d.niveau), nomRep = nivRep ? nivRep.nom : d.niveauTexte;
      const nom = h("td", {}, h("span", { class: "det-nom" }, GEO.avatar(j, "mini"), j.nom || "?"));
      if (!vus[j.id]) {
        det.append(h("tr", { class: "a-reveler" }, nom, h("td", { class: "dim" }, "?"),
          h("td", {}, h("button", { class: "btn petit", type: "button", onclick: (ev) => { ev.currentTarget.disabled = true; reveler1(idx, j.id); } }, "Révéler"))));
        continue;
      }
      if (!cibleVue) {   // revele mais bonne reponse encore cachee : on ne dit rien qui trahisse sa precision
        det.append(h("tr", { class: neuf("p" + j.id) }, nom, h("td", { class: "dim" }, d.place ? "point posé" : "pas de point"), h("td", { class: "dim" }, "?")));
        continue;
      }
      const note = !d.repondu ? "pas de réponse" : !d.jeuOk ? (d.texte || d.jeu ? "a répondu « " + (d.texte || (jeux.find((x) => x.id === d.jeu) || {}).nom || "?") + " »" : "jeu non trouvé")
        : "jeu ✔ · point " + (d.place ? "+" + (d.ptsPlace || 0) : "non placé") + (res.demande ? (d.niveauOk ? " · carte ✔ (+" + d.ptsNiveau + (d.aide ? ", propositions" : "") + ")" : nomRep ? " · mauvaise carte (« " + nomRep + " »)" : " · pas de bonus carte") : "");
      det.append(h("tr", { class: neuf("c" + j.id) }, nom, h("td", { class: "dim" }, note), h("td", {}, "+" + (d.pts || 0))));
    }
    $("#btn-tout").hidden = !restants.length && cibleVue;
    $("#btn-cible").hidden = cibleVue; $("#btn-suivante").classList.toggle("primaire", cibleVue);   // une seule action principale a la fois
    const rc = $("#r-coef"); rc.hidden = (res.coef || 1) < 2; if (!rc.hidden) { rc.textContent = ""; rc.append(GEO.badge(res.coef, res.coef)); }
    if (revelation.dernier !== idx) { revelation.dernier = idx; GEO.Musique.revelation(); }
    await revelation.maj(idx, res, partie.joueurs, carteJ);
    if ((partie.etat || {}).phase === "revele" && partie.etat.idx === idx) geoTele.resultat(idx, res, partie.joueurs, GEO.difficulteDe(partie.config, (partie.config.ordre || [])[idx]));
  }
  /* grande annonce au debut de chaque manche : numero et niveau (points x2, x3) */
  function annoncer(etat) {
    const cfg = partie.config || {}, n = (cfg.ordre || []).length, dif = GEO.difficulteDe(cfg, (cfg.ordre || [])[etat.idx]), a = $("#annonce");
    clearTimeout(annoncer.t); a.hidden = true; const depart = etat.debut - FB.maintenant() - Pancarte.VOL; if (!(depart > 900)) return;      // page rechargee en cours de manche : pas de pancarte
    Pancarte.afficher(a, { idx: etat.idx, n, dif, visible: depart + 350 }); geoTele.annonce(etat.idx, dif, etat.dit || null, depart, !!etat.entree);
    if (dif > 1) GEO.Son.jouer("cible");
    annoncer.t = setTimeout(() => (a.hidden = true), depart + 350);
  }
  function revelerCible(idx) { return FB.fusion(racine() + "/resultats/" + cle(idx), { cibleVue: FB.maintenant() }).catch(() => toast("Échec, réessaie")); }
  $("#btn-cible").addEventListener("click", () => revelerCible((partie.etat || {}).idx));
  function reveler1(idx, id) { return FB.fusion(racine() + "/resultats/" + cle(idx) + "/vus", { [id]: FB.maintenant() }).catch(() => toast("Échec, réessaie")); }


  $("#btn-suivante").addEventListener("click", async () => {
    const etat = partie.etat, n = (partie.config.ordre || []).length;
    try { if (etat.idx + 1 < n) await lancerManche(etat.idx + 1); else await FB.fusion(racine() + "/etat", { phase: "fin" }); }
    catch { toast("Échec, réessaie"); }
  });
  $("#btn-nouvelle").addEventListener("click", () => { stock.suppr("geo_maitre_code"); location.reload(); });

  init();
})();
