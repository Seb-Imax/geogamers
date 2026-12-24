/* GeoGamers : intro animee de la partie (environ 30 s), jouee sur l'ecran du maitre.
   Elle s'adapte toute seule aux joueurs connectes (photo, pseudo, couleur).
   Voix off : synthese vocale du navigateur (voix francaise feminine si disponible).
   Musique et bruitages : generes en direct (Web Audio), aucun fichier. */
window.GEO_Intro = (function () {
  "use strict";
  const h = (tag, at, ...enf) => { const e = document.createElement(tag); for (const k in at || {}) if (at[k] != null) e.setAttribute(k, at[k]); enf.flat().forEach((c) => c != null && e.append(c)); return e; };
  const attendre = (ms, sig) => new Promise((r) => { const t = setTimeout(r, ms); sig && sig.push(() => { clearTimeout(t); r(); }); });

  /* ---------- voix off ---------- */
  const FEMMES = ["denise", "vivienne", "eloise", "éloise", "julie", "hortense", "amélie", "amelie", "audrey", "aurélie", "aurelie", "marie", "céline", "celine", "léa", "lea", "virginie", "chantal", "sylvie", "brigitte", "coralie", "yvette", "charline", "josephine", "joséphine"];
  const HOMMES = ["henri", "paul", "claude", "thomas", "rémy", "remy", "antoine", "jean", "mathieu", "nicolas", "alain", "jérôme", "jerome", "maxime", "yves", "guillaume", "fabrice", "gerard"];
  async function voixFeminine() {
    const s = window.speechSynthesis; if (!s) return null;
    let v = s.getVoices();
    if (!v.length) { await new Promise((r) => { s.onvoiceschanged = r; setTimeout(r, 1200); }); v = s.getVoices(); }
    const fr = v.filter((x) => /^fr/i.test(x.lang));
    const nom = (x) => x.name.toLowerCase();
    const note = (x) => (FEMMES.some((n) => nom(x).includes(n)) ? 10 : 0) + (/natural|neural|online/.test(nom(x)) ? 5 : 0) + (/google/.test(nom(x)) ? 3 : 0)
      + (/fr-fr/i.test(x.lang) ? 1 : 0) - (HOMMES.some((n) => nom(x).includes(n)) ? 20 : 0);
    return fr.sort((a, b) => note(b) - note(a))[0] || null;
  }

  /* ---------- son : musique epique + bruitages ---------- */
  function Studio() {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    const ctx = new C(), sortie = ctx.createGain(), musique = ctx.createGain();
    sortie.gain.value = 0.9; musique.gain.value = 0.55; musique.connect(sortie); sortie.connect(ctx.destination);
    const bruit = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); { const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const T = () => ctx.currentTime;
    const env = (g, t, a, v, r) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + r); };
    function boom(fort) {
      const t = T(), o = ctx.createOscillator(), g = ctx.createGain(); o.type = "sine";
      o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(32, t + 0.9); env(g, t, 0.01, 0.9 * (fort || 1), 1.4);
      o.connect(g).connect(sortie); o.start(t); o.stop(t + 1.6);
      const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), gn = ctx.createGain(); n.buffer = bruit; f.type = "lowpass"; f.frequency.value = 900;
      env(gn, t, 0.005, 0.35 * (fort || 1), 0.5); n.connect(f).connect(gn).connect(sortie); n.start(t); n.stop(t + 0.7);
    }
    function ping(freq) {
      const t = T(); [1, 2.01, 3.03].forEach((m, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "triangle"; o.frequency.value = freq * m;
        env(g, t, 0.005, 0.12 / (i + 1), 1.2); o.connect(g).connect(sortie); o.start(t); o.stop(t + 1.4); });
    }
    function souffle(dur) {
      const t = T(), n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = bruit; n.loop = true;
      f.type = "bandpass"; f.Q.value = 3; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(5000, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + dur * 0.95); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
      n.connect(f).connect(g).connect(sortie); n.start(t); n.stop(t + dur + 0.1);
    }
    function bip(aigu) { const t = T(), o = ctx.createOscillator(), g = ctx.createGain(); o.type = "square"; o.frequency.value = aigu ? 1320 : 660; env(g, t, 0.005, 0.12, 0.25); o.connect(g).connect(sortie); o.start(t); o.stop(t + 0.35); }
    // nappe grave + pulsation, de plus en plus intense
    let pulse = null, nappes = [];
    function nappe() {
      const t = T(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = "lowpass"; f.frequency.value = 500; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 3);
      [55, 55.4, 82.4, 110.3].forEach((fr) => { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = fr; o.connect(f); o.start(t); nappes.push(o); });
      f.connect(g).connect(musique); nappes.filtre = f; nappes.gain = g;
    }
    function ouvrir(freq, dur) { if (nappes.filtre) nappes.filtre.frequency.linearRampToValueAtTime(freq, T() + dur); }
    function battre(bpm) {
      clearInterval(pulse); let n = 0;
      pulse = setInterval(() => { const t = T(), o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.25);
        env(g, t, 0.005, n % 4 === 0 ? 0.55 : 0.32, 0.3); o.connect(g).connect(musique); o.start(t); o.stop(t + 0.4);
        if (n % 2 === 1) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), gs = ctx.createGain(); s.buffer = bruit; f.type = "highpass"; f.frequency.value = 7000; env(gs, t, 0.002, 0.08, 0.06); s.connect(f).connect(gs).connect(musique); s.start(t); s.stop(t + 0.1); }
        n++; }, 60000 / bpm);
    }
    function baisser(oui) { musique.gain.setTargetAtTime(oui ? 0.28 : 0.55, T(), 0.15); }
    function couper() { clearInterval(pulse); const t = T(); sortie.gain.setTargetAtTime(0.0001, t, 0.25); setTimeout(() => { try { nappes.forEach((o) => o.stop()); ctx.close(); } catch {} }, 1500); }
    return { ctx, boom, ping, souffle, bip, nappe, ouvrir, battre, baisser, couper };
  }

  /* ---------- intro ---------- */
  async function jouer(opts) {
    const joueurs = (opts.joueurs || []).slice(0, 8), images = (opts.images || []).slice(0, 6), carte = opts.carte, COUL = (window.GEO && GEO.COULEURS) || ["#fff"];
    const annul = []; let fini = false;
    const scene = h("div", { class: "intro" }), voile = h("div", { class: "in-fond" }), calque = h("div", { class: "in-calque" });
    const passer = h("button", { class: "btn petit in-passer" }, "Passer");
    const st = h("div", { class: "in-sous" });
    scene.append(voile, calque, st, passer); document.body.append(scene);
    requestAnimationFrame(() => scene.classList.add("on"));
    const son = Studio(), voix = await voixFeminine(), synth = window.speechSynthesis;
    const vider = () => (calque.textContent = "");
    const sous = (t) => { st.textContent = t || ""; st.classList.toggle("on", !!t); };
    // la voix : la scene attend la fin de la phrase (avec une limite si le navigateur ne previent pas)
    const dire = (texte, o) => new Promise((r) => {
      o = o || {}; sous(o.sous === false ? "" : texte);
      if (fini || !synth || !voix) return attendre(Math.max(1400, texte.length * 52), annul).then(r);
      const u = new SpeechSynthesisUtterance(texte); u.voice = voix; u.lang = voix.lang; u.rate = (o.vitesse || 1.04) * 1.08; u.pitch = o.hauteur || 1.02; u.volume = 1;
      let ok = false; const fin = () => { if (ok) return; ok = true; son && son.baisser(false); r(); };
      u.onend = fin; u.onerror = fin; setTimeout(fin, texte.length * 95 + 2500); annul.push(fin);
      son && son.baisser(true); synth.speak(u);
    });
    const fin = () => { if (fini) return; fini = true; annul.forEach((f) => f()); try { synth && synth.cancel(); } catch {} son && son.couper(); scene.classList.remove("on"); setTimeout(() => scene.remove(), 700); opts.fin && opts.fin(); };
    passer.onclick = fin; const touche = (e) => e.key === "Escape" && fin(); document.addEventListener("keydown", touche);
    const enCours = () => !fini;

    try {
      /* 1. le logo se forme */
      son && son.nappe();
      const logo = h("div", { class: "in-logo" });
      "GEOGAMERS".split("").forEach((l, i) => { const s = h("span", { style: `--i:${i};--dx:${(Math.random() * 2 - 1) * 60}vw;--dy:${(Math.random() * 2 - 1) * 50}vh;--r:${(Math.random() * 2 - 1) * 200}deg` }, l); logo.append(s); });
      calque.append(logo); son && son.souffle(1.6);
      await attendre(1500, annul); if (!enCours()) return;
      son && son.boom(1.2); logo.classList.add("pose"); scene.classList.add("secoue");
      await dire("Bienvenue dans GéoGamers.", { vitesse: 0.92, hauteur: 0.95 }); await attendre(200, annul); if (!enCours()) return;
      scene.classList.remove("secoue");

      /* 2. des mondes qui defilent, des points qui tombent */
      vider(); son && son.battre(112); son && son.ouvrir(1400, 6);
      const cadre = h("div", { class: "in-montage" }); calque.append(cadre);
      const phrase = dire("Des mondes que vous croyez connaître... Mais saurez-vous dire où vous êtes ?");
      for (let i = 0; i < images.length && enCours(); i++) {
        const im = h("div", { class: "in-img", style: `background-image:url("${images[i]}");--rx:${i % 2 ? -1 : 1}` }); cadre.append(im);
        requestAnimationFrame(() => im.classList.add("on")); son && son.ping(330 + i * 55);
        await attendre(700, annul); setTimeout(() => im.remove(), 1200);
      }
      if (carte && enCours()) {
        const c = h("div", { class: "in-carte", style: `background-image:url("${carte}")` }); cadre.append(c); requestAnimationFrame(() => c.classList.add("on"));
        const pins = joueurs.length ? joueurs : [{}, {}, {}];
        for (let i = 0; i < pins.length && enCours(); i++) {
          await attendre(260, annul);
          const p = h("i", { class: "in-pin", style: `left:${22 + Math.random() * 56}%;top:${25 + Math.random() * 45}%;--c:${COUL[(pins[i].couleur ?? i) % COUL.length]}` }); c.append(p); son && son.ping(880);
        }
      }
      await phrase; if (!enCours()) return;

      /* 3. les joueurs entrent en scene */
      vider(); son && son.souffle(0.6); await attendre(600, annul); son && son.boom(); if (!enCours()) return;
      const n = joueurs.length, mots = ["", "un joueur", "deux joueurs", "trois joueurs", "quatre joueurs", "cinq joueurs", "six joueurs", "sept joueurs", "huit joueurs"];
      const titre = h("div", { class: "in-titre" }, n ? `Ce soir, ${n} joueur${n > 1 ? "s" : ""} s'affrontent` : "Ce soir, vous vous affrontez");
      const rang = h("div", { class: "in-joueurs" }); calque.append(titre, rang);
      await dire(n ? `Ce soir, ${mots[n] || n + " joueurs"} s'affrontent.` : "Ce soir, vous allez vous affronter.", { sous: false }); if (!enCours()) return;
      for (let i = 0; i < n && enCours(); i++) {
        const j = joueurs[i], c = h("div", { class: "in-joueur", style: `--c:${COUL[(j.couleur || 0) % COUL.length]}` }, window.GEO ? GEO.avatar(j, "in-av") : "", h("b", {}, j.nom || "?"));
        rang.append(c); requestAnimationFrame(() => c.classList.add("on")); son && son.boom(0.8); son && son.ping(440 + i * 110);
        scene.classList.add("secoue"); setTimeout(() => scene.classList.remove("secoue"), 400);
        await Promise.all([dire((j.nom || "Joueur mystère") + " !", { sous: false, vitesse: 1, hauteur: 1.08 }), attendre(650, annul)]);
      }
      if (enCours()) await dire(n > 1 ? "Un seul repartira avec la couronne." : "Qui repartira avec la couronne ?"); if (!enCours()) return;

      /* 4. les regles en trois flashs */
      son && son.battre(126); son && son.ouvrir(2600, 4);
      const regles = [
        ["1", "Devine le jeu", "Un : devinez le jeu. Raté ? La manche s'arrête là !"],
        ["2", "Place ton point", "Deux : placez votre point. Plus vous êtes précis, plus vous marquez !"],
        ["3", "Trouve la carte", "Trois : trouvez le nom de la carte pour le bonus !"]
      ];
      for (const [num, txt, voixTxt] of regles) {
        if (!enCours()) return; vider(); son && son.boom(0.9);
        const r = h("div", { class: "in-regle" }, h("span", { class: "in-num" }, num), h("span", {}, txt)); calque.append(r); requestAnimationFrame(() => r.classList.add("on"));
        await dire(voixTxt, { sous: false, vitesse: 1.07 });
      }
      if (!enCours()) return;
      vider(); const x = h("div", { class: "in-regle in-coef" }, h("span", {}, "Niveau 2 : ×2"), h("span", {}, "Niveau 3 : ×3")); calque.append(x); requestAnimationFrame(() => x.classList.add("on"));
      son && son.souffle(2);
      await dire("Niveau deux, points doublés. Niveau trois, points triplés !", { vitesse: 1.08 });
      if (!enCours()) return;

      /* 5. compte a rebours */
      vider(); son && son.boom(1.1);
      const t2 = h("div", { class: "in-titre gros" }, "Que le meilleur gagne !"); calque.append(t2);
      await dire("Que le meilleur gagne !", { sous: false, vitesse: 0.95, hauteur: 1.05 }); if (!enCours()) return;
      for (const k of ["3", "2", "1"]) {
        if (!enCours()) return; vider(); const c = h("div", { class: "in-compte" }, k); calque.append(c); son && son.bip(false);
        await Promise.all([dire(["trois", "deux", "un"][3 - +k], { sous: false, vitesse: 1.1 }), attendre(650, annul)]);
      }
      if (!enCours()) return;
      vider(); son && son.boom(1.4); son && son.bip(true); scene.classList.add("flash", "secoue");
      calque.append(h("div", { class: "in-compte go" }, "Prêts ?")); sous("");
      await attendre(1500, annul);
    } finally {
      document.removeEventListener("keydown", touche); fin();
    }
  }
  return { jouer, voixFeminine };
})();
