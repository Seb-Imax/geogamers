/* Les voix de Géo : chaque phrase enregistree est un petit fichier, range dans voix/ ; voix/index.json dit laquelle va avec quel texte.
   index : { "texte exact de la bulle" : { f: fichier, d: duree en s, c: [debut des bulles suivantes, en s], t: [texte de la bulle, s'il differe de ce qui etait prevu],
                                                 p: rang (rien = la vraie voix de Seb ; 1 = copie de sa voix ; 2 = copie moins bien articulee) } }
   Une phrase sans voix reste une simple bulle. Les voix ne sortent que de la tele, et se taisent avec le bouton « Son ». */
window.Voix = (function () {
  const sons = {}; let index = {}, ctx = null, sortie = null, mesure = null, tampon = null, encours = null;
  const pret = (e) => !!e && !!sons[e.f], rang = (e) => (e && e.p) || 0;
  async function charger() {
    try { index = await (await fetch("voix/index.json?v=" + GEO.VERSION)).json(); } catch { return; }
    const file = Object.values(index).sort((a, b) => rang(a) - rang(b)), suite = async () => { for (let e; (e = file.shift());) if (!sons[e.f]) try { const r = await fetch("voix/" + e.f); if (r.ok) sons[e.f] = await r.arrayBuffer(); } catch { } };
    await Promise.all([suite(), suite(), suite()]);                                          // les vraies voix d'abord, trois fichiers a la fois pour ne pas gener le reste
  }
  function init() {
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); sortie = ctx.createGain(); mesure = ctx.createAnalyser(); mesure.fftSize = 1024; tampon = new Float32Array(1024); sortie.connect(mesure).connect(ctx.destination); }
    if (ctx.state === "suspended") ctx.resume(); return ctx;
  }
  document.addEventListener("pointerdown", () => { if (Object.keys(index).length) init(); }, { passive: true });
  const trouver = (texte) => { const e = GEO.Son.actif() ? index[texte] : null; return pret(e) ? e : null; };
  /* lance la voix ; rend { arreter() }. La musique baisse pendant qu'il parle */
  function jouer(e) {
    taire(); if (!pret(e) || !init()) return null; const moi = encours = { source: null, arreter };
    function arreter() { if (encours === moi) { encours = null; GEO.Musique.baisser(false); } const s = moi.source; moi.source = null; if (s) { const t = ctx.currentTime; s.g.gain.setTargetAtTime(0, t, .025); try { s.n.stop(t + .15); } catch { } } }
    GEO.Musique.baisser(true);
    (async () => {
      let b; try { b = await ctx.decodeAudioData(sons[e.f].slice(0)); } catch { return arreter(); }
      if (encours !== moi) return; const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = b; n.connect(g).connect(sortie); n.onended = () => { if (moi.source) arreter(); }; moi.source = { n, g }; n.start();
    })();
    return moi;
  }
  function taire() { if (encours) encours.arreter(); }
  /* la force de sa voix en ce moment, de 0 a 1 : elle ouvre sa bouche */
  function niveau() { if (!encours || !encours.source) return 0; mesure.getFloatTimeDomainData(tampon); let s = 0; for (const v of tampon) s += v * v; return Math.min(1, Math.sqrt(s / tampon.length) * 4.2); }
  return { charger, trouver, rang, jouer, taire, niveau, duree: (texte) => { const e = trouver(texte); return e ? e.d * 1000 : 0; }, enCours: () => !!encours, index: () => index };
})();
