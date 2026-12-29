/* Le menu pause : l'image se fige et devient floue. Classement, Géo qui dort, stats, code de la partie et, le 31 decembre, le compte a rebours de minuit.
   Le meme menu s'affiche sur la tele et sur les telephones (sans le code, inutile a un joueur deja la).

   Le maitre ecrit dans la partie (etat) :
     pause   l'instant ou il a mis en pause : tant qu'il est la, le temps est arrete a cet instant
     repart  l'instant ou le jeu reprend, apres « 3, 2, 1 » ; debut et fin sont decales d'autant (voir GEO.heure)

   Pour essayer minuit un autre jour : maitre.html?minuit=30 (minuit arrive 30 s apres l'ouverture de la page). */
window.Pause = (function () {
  const COMPTE = 3000, FETE = 14000, FLOUS = "#v-jeu > *, #v-resultat, #feuille, .annonce, .cadre-cube, .geo:not(.dedans), .geo-sillage, .geo-bulle";      // les memes que dans jeu.css, partie 17
  const VOEUX = "Profitez-en, dans quelques secondes vous redevenez mauvais.", COULEUR = { 1: "bleu", 2: "jaune", 3: "rouge" };      // la suite de la phrase « minuit » de Géo (geo-tele.js)
  /* le classement tel que les joueurs le connaissent : une manche pas encore revelee ne doit pas trahir les points */
  function connus(partie) {
    const etat = partie.etat || {}, res = etat.phase === "revele" ? (partie.resultats || {})["m" + etat.idx] : null;
    return res ? GEO.totaux(res, partie.joueurs).liste : partie.joueurs || {};
  }
  const mode = (etat) => (!etat || !etat.phase ? "" : etat.pause ? "pause" : etat.phase === "manche" && (etat.repart || 0) > FB.maintenant() ? "compte" : "");

  /* les stats, sur les manches entierement revelees seulement ; null tant qu'il n'y en a pas */
  function stats(partie, nomJeu) {
    const etat = partie.etat || {}, joueurs = GEO.valeurs(partie.joueurs), S = {}; let manches = 0; joueurs.forEach((j) => (S[j.id] = { direct: 0, erreurs: 0, p: 0, jeu: null }));
    ((partie.config || {}).ordre || []).forEach((_, i) => {
      const res = (partie.resultats || {})["m" + i]; if (!res || i > etat.idx || (i === etat.idx && !(etat.phase !== "manche" && res.cibleVue && joueurs.every((j) => (res.vus || {})[j.id])))) return; manches++;
      joueurs.forEach((j) => {
        const s = S[j.id], e = ((partie.essais || {})["m" + i] || {})[j.id] || {}, c = e.carte || {}, d = (res.details || {})[j.id] || {}, p = d.place ? (d.ptsPlace || 0) / (d.coef || 1) : 0;
        if (e.ok && e.n === 1) s.direct++; s.erreurs += Math.max(0, (e.n || 0) - (e.ok ? 1 : 0)) + Math.max(0, (c.n || 0) - (c.ok ? 1 : 0)); if (p > s.p) { s.p = p; s.jeu = res.jeu; }
      });
    });
    if (!manches) return null;
    const meilleur = (f) => { const m = Math.max(...joueurs.map((j) => f(S[j.id]))); return m > 0 ? { m, l: joueurs.filter((j) => f(S[j.id]) === m) } : null; };
    const a = meilleur((s) => s.direct), b = meilleur((s) => Math.round(s.p)), c = meilleur((s) => s.erreurs), fois = (n) => n + (n > 1 ? " jeux" : " jeu");
    return [["Le plus de jeux du premier coup", a && a.l, a && fois(a.m)], ["Le point le plus proche", b && b.l, b && b.m + " %" + (b.l.length === 1 && nomJeu ? " sur " + nomJeu(S[b.l[0].id].jeu) : "")], ["Le plus d'erreurs", c && c.l, c && String(c.m)]];
  }
  const duree = (ms) => { const s = Math.ceil(ms / 1000), z = (n) => String(n).padStart(2, "0"), H = Math.floor(s / 3600); return (H ? H + " h " + z(Math.floor(s / 60) % 60) + " min " : Math.floor(s / 60) ? Math.floor(s / 60) + " min " : "") + (s >= 60 ? z(s % 60) : s % 60) + " s"; };

  /* opts : moi (le joueur de ce telephone), reprendre (le bouton du maitre), code (rend le code de la partie), nomJeu(id), surMode(mode), surMinuit() */
  function Ecran(opts) {
    const h = GEO.h, bloc = (cls, ...e) => h("div", { class: cls }, ...e);
    const geoHote = bloc("p-geo", h("span", { class: "p-z", "aria-hidden": "true" }, h("i", {}, "Z"), h("i", {}, "z"), h("i", {}, "z"))), geo = Geo(geoHote, { dedans: true, toujours: true });
    const sous = bloc("p-sous"), scores = bloc("p-scores"), minuitV = h("b"), minuitT = h("span", {}, "Minuit dans"), minuit = bloc("p-carte p-minuit", minuitT, minuitV), eStats = bloc("p-carte p-stats");
    const codeV = h("b"), eCode = opts.code ? bloc("p-carte p-code", h("span", {}, "Déconnecté ? Reviens avec ce code"), codeV, h("span", { class: "p-adresse" }, (location.host + location.pathname).replace(/[^/]*$/, "").replace(/\/$/, ""))) : null;
    const bouton = opts.reprendre ? h("button", { class: "btn primaire", type: "button", onclick: opts.reprendre }, "Reprendre la partie") : bloc("p-attente", "Le maître du jeu va relancer la partie.");
    const gauche = bloc("p-gauche", geoHote, minuit), compte = bloc("p-compte"), voeux = bloc("p-voeux", VOEUX), grand = bloc("p-grand", compte, voeux), confettis = bloc("p-confettis"); compte.setAttribute("aria-live", "assertive");
    const el = h("div", { class: "pause-ecran", role: "dialog", "aria-modal": "true", "aria-label": "Pause" }, confettis, bloc("p-boite", bloc("p-titre", "Pause"), sous, gauche, bloc("p-milieu", scores, bouton), bloc("p-droite", eStats, eCode)), grand), voile = bloc("p-voile"); el.hidden = voile.hidden = true; document.body.append(voile, el);
    const classement = GEO.Classement(scores); let partie = {}, m = "", vue = "", chiffre = "", sortie = 0, attendu = false, fete = 0;

    /* m : "" le jeu, "pause", "compte" (3, 2, 1). vue : "menu", "grand" (des chiffres en plein ecran), "fete" (bonne annee) */
    function changer(n) {
      const avant = m; m = n; const page = document.documentElement; page.classList.toggle("fige", !!m); window.GEO_FIGE = !!m;
      if (!avant !== !m) document.querySelectorAll(FLOUS).forEach((e) => { if (!e.closest("[hidden]") && !e.parentElement.closest(FLOUS)) e.animate([{ filter: "blur(0px)" }, { filter: "blur(24px)" }], { duration: 380, easing: "ease-out", direction: m ? "normal" : "reverse" }); });
      document.querySelectorAll("body > section, #feuille").forEach((s) => (s.inert = !!m));      // rien ne se touche ni ne s'ecrit pendant la pause
      if (m && document.activeElement && !el.contains(document.activeElement)) document.activeElement.blur();
      clearTimeout(sortie);
      if (m) { el.hidden = voile.hidden = false; if (!avant) { GEO_Fond.pause(voile); void el.offsetWidth; el.scrollTop = 0; } el.classList.add("is-open"); voile.classList.add("is-open"); } else { el.classList.remove("is-open"); voile.classList.remove("is-open"); sortie = setTimeout(() => { GEO_Fond.pause(null); el.hidden = voile.hidden = true; confettis.textContent = ""; }, 380); }
      if (m === "pause") { attendu = false; fete = 0; vue = ""; } if (opts.surMode) opts.surMode(m, avant); battre();
    }
    function montrer(v) {
      if (v === vue) return; vue = v; chiffre = ""; el.classList.toggle("grand", v !== "menu"); el.classList.toggle("fete", v === "fete");
      if (v === "menu") { gauche.prepend(geoHote); geo.humeur("dort").regarder(); if (opts.reprendre) bouton.focus({ preventScroll: true }); } else { grand.prepend(geoHote); geo.humeur(v === "fete" ? "fete" : "surprise").sauter(.9); }
      geoHote.classList.toggle("dort", v === "menu");
      if (v === "fete") { compte.textContent = "Bonne année " + GEO.annee() + "\u00a0!"; lancerConfettis(); if (opts.reprendre) { GEO.Son.jouer("cible"); setTimeout(() => GEO.Son.jouer("fin"), 420); } if (opts.surMinuit) opts.surMinuit(); }
    }
    function chiffrer(n) { if (chiffre === n) return; chiffre = n; compte.textContent = ""; compte.append(h("b", {}, String(n))); if (opts.reprendre) GEO.Son.jouer(n <= 3 ? "tac" : "tic"); if (n === 2) geo.humeur("joie"); }
    function lancerConfettis() {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; confettis.textContent = ""; const C = ["#38bdf8", "#2ec4b6", "#e6b84c", "#f1f4f7"], r = Math.random;
      for (let i = 0; i < 90; i++) { const c = h("i", { style: "left:" + (r() * 100).toFixed(1) + "%;background:" + C[i % 4] + ";width:" + (7 + r() * 8).toFixed(0) + "px;height:" + (10 + r() * 12).toFixed(0) + "px" }); confettis.append(c);
        c.animate([{ transform: "translate(0,-8vh) rotate(0deg)" }, { transform: "translate(" + (r() * 24 - 12).toFixed(1) + "vw,112vh) rotate(" + (r() * 1400 - 700).toFixed(0) + "deg)" }], { duration: 3600 + r() * 4200, delay: r() * 4200, easing: "cubic-bezier(.3,.2,.6,.9)", fill: "both" }); }
    }
    /* le battement : le « 3, 2, 1 » de la reprise, et minuit */
    function battre() {
      if (m === "compte") { if (mode(partie.etat) !== "compte") return void maj(); montrer("grand"); return chiffrer(Math.max(1, Math.min(COMPTE / 1000, Math.ceil((partie.etat.repart - FB.maintenant()) / 1000)))); }
      if (m !== "pause") return; const a = GEO.minuit(); if (a > 0) attendu = true; else if (a != null && attendu && !fete) fete = performance.now();
      if (a > 0 && a <= 10000) { montrer("grand"); return chiffrer(Math.ceil(a / 1000)); }
      if (fete && performance.now() - fete < FETE) return montrer("fete");
      montrer("menu"); minuit.hidden = a == null; if (a != null) { const t = a > 0 ? duree(a) : String(GEO.annee()), l = a > 0 ? "Minuit dans" : "Bonne année"; if (minuitV.textContent !== t) minuitV.textContent = t; if (minuitT.textContent !== l) minuitT.textContent = l; }
    }
    setInterval(battre, 60);

    function maj(p) {
      partie = p || partie; const etat = partie.etat, n = mode(etat); if (n !== m) changer(n); if (m !== "pause") return m;
      const ordre = (partie.config || {}).ordre || [], dif = GEO.difficulteDe(partie.config, ordre[etat.idx]), t = GEO.temps(etat, FB.maintenant()), l = ["Manche " + ((etat.idx || 0) + 1) + (ordre.length ? " / " + ordre.length : ""), "Niveau " + dif];
      if (etat.phase === "manche") l.push(t.reste > 0 ? "encore " + t.reste + " s" : "temps écoulé"); sous.textContent = l.join(" · "); geo.couleur(COULEUR[dif] || "bleu");
      classement.rendre(connus(partie), opts.moi); if (eCode) codeV.textContent = opts.code() || "";
      const s = stats(partie, opts.nomJeu); eStats.textContent = ""; eStats.classList.toggle("vide", !s);
      if (!s) eStats.append(h("span", {}, "Les stats arrivent après la première manche."));
      else s.forEach(([titre, qui, combien]) => eStats.append(bloc("p-stat", h("span", {}, titre), h("b", {}, ...(qui ? qui.map((j) => GEO.avatar(j, "mini")) : []), h("em", {}, !qui ? "Personne" : qui.length > 2 ? "Égalité" : qui.map((j) => j.nom).join(" et ")), qui ? h("small", {}, combien) : null))));
      return m;
    }
    return { maj, mode: () => m };
  }
  /* ce que le maitre ecrit pour mettre en pause, puis pour repartir */
  const arret = (etat) => ({ pause: Math.max(FB.maintenant(), etat.repart || 0), repart: null });
  function depart(etat) {
    const t = FB.maintenant(), jeu = etat.phase === "manche", quand = t + (jeu ? COMPTE : 0), d = quand - etat.pause;
    return { pause: null, repart: jeu ? quand : null, debut: (etat.debut || 0) + d, fin: (etat.fin || 0) + d };
  }
  return { Ecran, mode, arret, depart, stats, duree };
})();
