/* Le menu pause : l'image se fige et devient floue, le classement s'affiche, sur la tele et sur les telephones.

   Le maitre ecrit dans la partie (etat) :
     pause   l'instant ou il a mis en pause : tant qu'il est la, le temps est arrete a cet instant
     repart  l'instant ou le jeu reprend, apres « 3, 2, 1 » ; debut et fin sont decales d'autant (voir GEO.heure) */
window.Pause = (function () {
  const COMPTE = 3000, FLOUS = "#v-jeu > *, #v-resultat, #feuille, .annonce, .cadre-cube, .geo:not(.dedans), .geo-sillage, .geo-bulle";      // les memes que dans jeu.css, partie 17
  /* le classement tel que les joueurs le connaissent : une manche pas encore revelee ne doit pas trahir les points */
  function connus(partie) {
    const etat = partie.etat || {}, res = etat.phase === "revele" ? (partie.resultats || {})["m" + etat.idx] : null;
    return res ? GEO.totaux(res, partie.joueurs).liste : partie.joueurs || {};
  }
  const mode = (etat) => (!etat || !etat.phase ? "" : etat.pause ? "pause" : etat.phase === "manche" && (etat.repart || 0) > FB.maintenant() ? "compte" : "");

  /* opts : moi (le joueur de ce telephone), reprendre (le bouton du maitre), surMode(mode) */
  function Ecran(opts) {
    const h = GEO.h, sous = h("div", { class: "p-sous" }), scores = h("div", { class: "p-scores" }), compte = h("div", { class: "p-compte", "aria-live": "assertive" });
    const bouton = opts.reprendre ? h("button", { class: "btn primaire", type: "button", onclick: opts.reprendre }, "Reprendre la partie") : h("div", { class: "p-attente" }, "Le maître du jeu va relancer la partie.");
    const el = h("div", { class: "pause-ecran", role: "dialog", "aria-modal": "true", "aria-label": "Pause" }, h("div", { class: "p-boite" }, h("div", { class: "p-titre" }, "Pause"), sous, scores, bouton), compte), voile = h("div", { class: "p-voile" }); el.hidden = voile.hidden = true; document.body.append(voile, el);
    const classement = GEO.Classement(scores); let partie = {}, m = "", chiffre = 0, sortie = 0;
    function changer(n) {
      const avant = m; m = n; const page = document.documentElement; page.classList.toggle("fige", !!m); window.GEO_FIGE = !!m;
      if (!avant !== !m) document.querySelectorAll(FLOUS).forEach((e) => { if (!e.closest("[hidden]") && !e.parentElement.closest(FLOUS)) e.animate([{ filter: "blur(0px)" }, { filter: "blur(24px)" }], { duration: 380, easing: "ease-out", direction: m ? "normal" : "reverse" }); });
      document.querySelectorAll("body > section, #feuille").forEach((s) => (s.inert = !!m));      // rien ne se touche ni ne s'ecrit pendant la pause
      if (m && document.activeElement && !el.contains(document.activeElement)) document.activeElement.blur();
      clearTimeout(sortie); el.classList.toggle("compte", m === "compte");
      if (m) { el.hidden = voile.hidden = false; if (!avant) { void el.offsetWidth; el.scrollTop = 0; } el.classList.add("is-open"); voile.classList.add("is-open"); } else { el.classList.remove("is-open"); voile.classList.remove("is-open"); sortie = setTimeout(() => (el.hidden = voile.hidden = true), 380); }
      if (m === "pause") { chiffre = 0; if (opts.reprendre) bouton.focus({ preventScroll: true }); }
      if (opts.surMode) opts.surMode(m, avant);
    }
    function maj(p) {
      partie = p || partie; const etat = partie.etat, n = mode(etat); if (n !== m) changer(n); if (m !== "pause") return m;
      const ordre = (partie.config || {}).ordre || [], t = GEO.temps(etat, FB.maintenant()), l = ["Manche " + ((etat.idx || 0) + 1) + (ordre.length ? " / " + ordre.length : ""), "Niveau " + GEO.difficulteDe(partie.config, ordre[etat.idx])];
      if (etat.phase === "manche") l.push(t.reste > 0 ? "encore " + t.reste + " s" : "temps écoulé"); sous.textContent = l.join(" · ");
      classement.rendre(connus(partie), opts.moi); return m;
    }
    setInterval(() => {                               // « 3, 2, 1 », le meme sur tous les ecrans
      if (m !== "compte") return; if (mode(partie.etat) !== "compte") return void maj();
      const n = Math.max(1, Math.min(COMPTE / 1000, Math.ceil((partie.etat.repart - FB.maintenant()) / 1000))); if (n === chiffre) return;
      chiffre = n; compte.textContent = ""; compte.append(h("b", {}, String(n))); if (opts.reprendre) GEO.Son.jouer("tic");
    }, 60);
    return { maj, mode: () => m };
  }
  /* ce que le maitre ecrit pour mettre en pause, puis pour repartir */
  const arret = (etat) => ({ pause: Math.max(FB.maintenant(), etat.repart || 0), repart: null });
  function depart(etat) {
    const t = FB.maintenant(), jeu = etat.phase === "manche", quand = t + (jeu ? COMPTE : 0), d = quand - etat.pause;
    return { pause: null, repart: jeu ? quand : null, debut: (etat.debut || 0) + d, fin: (etat.fin || 0) + d };
  }
  return { Ecran, mode, arret, depart };
})();
