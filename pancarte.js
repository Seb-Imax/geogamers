/* La pancarte de debut de manche (« Manche 4 / 9, Niveau 2 »), avec Géo pose dessus.
   Sur la tele : a chaque manche. Sur les telephones : a la premiere manche de chaque niveau.

   Le maitre ecrit dans la partie, au lancement de la manche :
     debut   l'instant ou le chrono part (il est dans le futur : tant qu'on n'y est pas, le chrono reste plein)
     entree  premiere manche de ce niveau ?
     dit     la phrase de Géo, choisie une seule fois pour que tous les ecrans aient la meme
   Tous les ecrans se calent sur « debut » : Géo quitte la pancarte VOL ms avant, file vers le chrono, y allume son anneau, et le temps part. */
window.Pancarte = (function () {
  const POSE = 1200, MUETTE = 2550, VOL = 2050, FUSION = 1450;      // il se pose et parle ; pancarte sans phrase ; vol + fusion ; fusion seule
  const COULEUR = { 1: "bleu", 2: "jaune", 3: "rouge" };
  const lecture = (t) => Math.max(1500, Math.min(5200, 900 + t.split(" ").length * 85 + t.length * 33), window.Voix ? Voix.duree(t) + 300 : 0);      // le temps de lire
  const duree = (texte) => (texte ? POSE + lecture(texte) : MUETTE) + VOL;

  /* la carte ; visible = combien de temps elle reste (ms) */
  function afficher(el, { idx, n, dif, visible }) {
    const h = GEO.h; el.textContent = ""; el.className = "annonce niv" + dif;
    el.append(h("div", { class: "a-num" }, "Manche " + (idx + 1) + " / " + n), h("div", { class: "a-niv" }, "Niveau " + dif), h("div", { class: "a-jauge" }, h("i")));   // « points doubles », c'est Géo qui le dit
    el.style.setProperty("--fin", visible - 500 + "ms"); el.hidden = false; void el.offsetWidth; el.classList.add("go");
  }
  /* ou Géo se pose : sur le bord haut de la carte, a gauche s'il a quelque chose a dire */
  function place(el, parle) {
    const ht = el.offsetHeight || 260, t = Math.max(74, Math.min(210, innerHeight * .2, innerWidth * .34)), x = innerWidth / 2 - (parle ? t * (innerWidth > 700 ? .95 : .62) : 0);
    return { x, y: innerHeight / 2 - ht / 2 - t * .45, t, cote: "droite", max: Math.min(innerWidth - x - t * .59 - 26, Math.max(270, t * 2.35)) };
  }
  /* il tombe sur la carte, s'ecrase, puis reagit au niveau et parle */
  function poser(g, dif, entree, x, y, plusTard, dire) {
    g.aller(x, y, { raideur: 80, amorti: 12.5, arrivee: () => {
      g.ecraser(.55).flaque(.34);
      plusTard(400, () => { g.humeur(dif === 3 ? "surprise" : dif === 2 ? "etonne" : "joie").forme(entree ? "losange" : dif === 3 ? "etoile" : "oreilles"); dire(); });      // nouveau niveau : il fait un looping
    } });
  }

  /* sur un telephone : la meme scene, jouee par un Géo de passage ; quand le temps part, celui du chrono prend sa place */
  function Telephone(el, chrono, cube, etatCourant) {
    let g = null, minuteurs = [], scene = "", dit = null, parle = false, tourne = 0;
    const plusTard = (ms, f) => minuteurs.push(setTimeout(f, ms)), page = document.documentElement;
    const creux = () => { const c = chrono.getBoundingClientRect(); return { x: c.left + c.width / 2, y: c.top + c.height / 2, t: c.width * .63 }; };
    function arreter() {
      minuteurs.forEach(clearTimeout); clearTimeout(tourne); minuteurs = []; scene = ""; parle = false; el.hidden = true; page.classList.remove("pancarte");
      if (g) { g.detruire(); g = null; cube.tenir(false); }
    }
    const dire = () => { if (!dit) return; parle = true; const q = place(el, true); g.dire(dit, { cote: q.cote, max: q.max, duree: lecture(dit) }); };      // le depart coupe la bulle de toute facon
    function lancer(etat, n, dif) {
      arreter(); const reste = etat.debut - FB.maintenant(), depart = reste - VOL; if (!etat.entree || !(depart > 900)) return;      // arrive en cours de route : directement le jeu
      dit = etat.dit || null; scene = "carte"; page.classList.add("pancarte"); cube.tenir(true); afficher(el, { idx: etat.idx, n, dif, visible: depart + 350 });
      const p = place(el, !!dit); g = Geo(document.body, { taille: p.t, x: p.x, y: -p.t, couleur: COULEUR[dif], cache: true }); g.montrer();
      poser(g, dif, true, p.x, p.y, plusTard, dire);
      plusTard(depart, () => {
        scene = "chrono"; page.classList.remove("pancarte"); g.taire(); g.humeur("neutre").regarder(); const c = creux(); g.taille(c.t * 1.5);
        g.aller(c.x, c.y, { raideur: 46, amorti: 12.4, elan: [-innerWidth * .27, innerHeight * .2], arrivee: () => { const q = creux(), e = etatCourant() || etat; g.taille(q.t); g.minuteur(1, Math.round((e.fin - e.debut) / 1000)); chrono.classList.add("habite"); } });
      });
      plusTard(depart + 350, () => (el.hidden = true));
      plusTard(reste, () => { cube.tenir(false); plusTard(750, arreter); });
    }
    addEventListener("resize", () => {                // telephone tourne pendant la pancarte
      if (!g) return; const p = scene === "carte" ? place(el, !!dit) : creux(); g.aller(p.x, p.y); if (scene !== "carte") return; g.taille(p.t);
      if (parle) { clearTimeout(tourne); tourne = setTimeout(() => { if (g && scene === "carte") { g.taire(); dire(); } }, 160); }      // la bulle se recale sur la nouvelle largeur
    });
    return { lancer, arreter };
  }
  return { VOL, FUSION, lecture, duree, afficher, place, poser, Telephone };
})();
